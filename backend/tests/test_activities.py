import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from backend.app.db import activities


def test_log_on_contact_and_deal(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"])
    on_contact = make.activity(contact_id=contact["id"], type="call", description="Intro call")
    on_deal = make.activity(deal_id=deal["id"], type="email", description="Sent proposal",
                            follow_up_date="2026-12-01")
    assert on_contact["contact_name"] == "Maya Lindqvist" and on_contact["deal_id"] is None
    assert on_deal["deal_name"] == "Gift sets" and on_deal["follow_up_date"] == "2026-12-01"
    assert on_deal["done"] is False

    contact_detail = make.client.get(f"/api/contacts/{contact['id']}").json()
    assert [a["description"] for a in contact_detail["activities"]] == ["Intro call"]
    deal_detail = make.client.get(f"/api/deals/{deal['id']}").json()
    assert [a["description"] for a in deal_detail["activities"]] == ["Sent proposal"]


def test_timeline_is_newest_first(make):
    org = make.org()
    contact = make.contact(org["id"])
    make.activity(contact_id=contact["id"], description="Older", occurred_at="2026-11-01T10:00:00Z")
    make.activity(contact_id=contact["id"], description="Newest", occurred_at="2026-11-20T10:00:00Z")
    make.activity(contact_id=contact["id"], description="Middle", occurred_at="2026-11-10T10:00:00Z")
    detail = make.client.get(f"/api/contacts/{contact['id']}").json()
    assert [a["description"] for a in detail["activities"]] == ["Newest", "Middle", "Older"]


def test_belongs_to_exactly_one_parent(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"])
    both = make.client.post("/api/activities", json={
        "type": "note", "description": "x", "contact_id": contact["id"], "deal_id": deal["id"]})
    neither = make.client.post("/api/activities", json={"type": "note", "description": "x"})
    assert both.status_code == 422 and neither.status_code == 422


def test_database_enforces_one_parent(make):
    engine = make.client.app.state.engine
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(sa.insert(activities).values(
            type="note", description="x", occurred_at="2026-11-01T00:00:00Z",
            created_at="2026-11-01T00:00:00Z", done=False))


def test_users_cannot_create_stage_change_entries(make):
    org = make.org()
    contact = make.contact(org["id"])
    response = make.client.post("/api/activities", json={
        "type": "stage_change", "description": "Moved from A to B", "contact_id": contact["id"]})
    assert response.status_code == 422


def test_stage_change_entries_cannot_be_edited_but_can_be_deleted(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"])
    moved = make.client.patch(f"/api/deals/{deal['id']}", json={"stage": "Qualified"}).json()
    entry = moved["activities"][0]
    assert entry["type"] == "stage_change"
    assert make.client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 400
    assert make.client.delete(f"/api/activities/{entry['id']}").status_code == 204


def test_edit_and_done_toggle(make):
    org = make.org()
    contact = make.contact(org["id"])
    activity = make.activity(contact_id=contact["id"], follow_up_date="2026-11-20")
    assert activity["is_overdue"] is True and activity["days_overdue"] == 7

    done = make.client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert done["done"] is True and done["is_overdue"] is False
    undone = make.client.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()
    assert undone["done"] is False

    edited = make.client.patch(f"/api/activities/{activity['id']}",
                               json={"type": "call", "description": "Called back"}).json()
    assert edited["type"] == "call" and edited["description"] == "Called back"


def test_done_needs_a_follow_up_date(make):
    org = make.org()
    contact = make.contact(org["id"])
    plain = make.activity(contact_id=contact["id"], done=True)
    assert plain["done"] is False

    with_follow_up = make.activity(contact_id=contact["id"], follow_up_date="2026-12-01", done=True)
    cleared = make.client.patch(f"/api/activities/{with_follow_up['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None and cleared["done"] is False


def test_description_is_required(make):
    org = make.org()
    contact = make.contact(org["id"])
    response = make.client.post("/api/activities",
                                json={"type": "note", "description": " ", "contact_id": contact["id"]})
    assert response.status_code == 422 and "description" in response.json()["fields"]


def test_delete(make):
    org = make.org()
    contact = make.contact(org["id"])
    activity = make.activity(contact_id=contact["id"])
    assert make.client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert make.client.get(f"/api/contacts/{contact['id']}").json()["activities"] == []


def test_deleting_a_deal_removes_its_activities(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"])
    make.client.patch(f"/api/deals/{deal['id']}", json={"stage": "Qualified"})
    make.activity(deal_id=deal["id"])
    make.client.delete(f"/api/deals/{deal['id']}")
    with make.client.app.state.engine.connect() as conn:
        left = conn.execute(sa.select(activities).where(activities.c.deal_id == deal["id"])).all()
    assert left == []
