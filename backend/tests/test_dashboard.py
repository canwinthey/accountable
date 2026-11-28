"""Dashboard figures against a small data set whose answers are worked out by hand.

The clock is fixed at Friday 27 November 2026 (see conftest).
"""

import pytest


@pytest.fixture
def data(make):
    org = make.org()
    contact = make.contact(org["id"])

    def deal(name, stage, value_dollars, close, probability=None):
        body = {"stage": stage, "value_cents": value_dollars * 100, "close_date": close}
        if probability is not None:
            body["probability"] = probability
        return make.deal(org["id"], contact["id"], name, **body)

    # Open: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%.
    deal("New late", "New", 1000, "2026-10-15")  # late, before this month -> Late bucket
    deal("New today-ish", "New", 2000, "2026-11-10")  # late (this month, already past) -> Nov bucket
    deal("Qualified Dec", "Qualified", 4000, "2026-12-20")
    deal("Proposal Jan", "Proposal", 10000, "2027-01-05")
    deal("Negotiation May", "Negotiation", 8000, "2027-04-30")  # month 6 (Apr) is the last shown
    deal("Negotiation far", "Negotiation", 9000, "2027-06-01")  # beyond the chart
    # Won, with close date in each of two months of the window and one outside it.
    # (Won deals get their close date from the create request.)
    deal("Won Nov", "Won", 5000, "2026-11-02")
    deal("Won Nov 2", "Won", 3000, "2026-11-20")
    deal("Won Jun", "Won", 7000, "2026-06-01")
    deal("Won old", "Won", 99999, "2026-05-31")  # before the window
    deal("Lost", "Lost", 6000, "2026-11-01")
    return make


def test_summary_figures(data):
    summary = data.client.get("/api/dashboard").json()["summary"]
    assert summary["open_deals"] == 6
    assert summary["open_value_cents"] == (1000 + 2000 + 4000 + 10000 + 8000 + 9000) * 100
    # 10% of 1000 + 10% of 2000 + 25% of 4000 + 50% of 10000 + 75% of 8000 + 75% of 9000
    assert summary["expected_cents"] == (100 + 200 + 1000 + 5000 + 6000 + 6750) * 100
    assert summary["won_deals"] == 3
    assert summary["won_value_cents"] == (5000 + 3000 + 7000) * 100
    assert summary["late_deals"] == 2


def test_months_are_six_oldest_first_with_zeros(data):
    months = data.client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months] == ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
    by_month = {m["month"]: m for m in months}
    assert by_month["2026-06"] == {"month": "2026-06", "revenue_cents": 700000, "deals": 1}
    assert by_month["2026-11"]["revenue_cents"] == 800000 and by_month["2026-11"]["deals"] == 2
    for empty in ("2026-07", "2026-08", "2026-09", "2026-10"):
        assert by_month[empty]["revenue_cents"] == 0 and by_month[empty]["deals"] == 0


def test_funnel_counts_this_stage_or_later_and_leaves_lost_out(data):
    funnel = {step["stage"]: step for step in data.client.get("/api/dashboard").json()["funnel"]}
    assert list(funnel) == ["New", "Qualified", "Proposal", "Negotiation", "Won"]
    assert funnel["Won"]["deals"] == 4 and funnel["Won"]["value_cents"] == (5000 + 3000 + 7000 + 99999) * 100
    assert funnel["Negotiation"]["deals"] == 2 + 4
    assert funnel["Proposal"]["deals"] == 1 + 2 + 4
    assert funnel["Qualified"]["deals"] == 1 + 1 + 2 + 4
    assert funnel["New"]["deals"] == 2 + 1 + 1 + 2 + 4  # every deal except the Lost one
    assert funnel["New"]["value_cents"] == (1000 + 2000 + 4000 + 10000 + 8000 + 9000 + 5000 + 3000 + 7000 + 99999) * 100


def test_expected_revenue_by_close_month_with_late_bucket(data):
    body = data.client.get("/api/dashboard").json()
    buckets = body["expected_by_month"]
    assert [b["key"] for b in buckets] == ["late", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]
    by_key = {b["key"]: b for b in buckets}
    assert by_key["late"]["late"] is True and by_key["late"]["label"] == "Late"
    assert by_key["late"]["expected_cents"] == 100 * 100 and by_key["late"]["deals"] == 1
    assert by_key["2026-11"]["expected_cents"] == 200 * 100 and by_key["2026-11"]["label"] == "Nov"
    assert by_key["2026-12"]["expected_cents"] == 1000 * 100
    assert by_key["2027-01"]["expected_cents"] == 5000 * 100
    assert by_key["2027-04"]["expected_cents"] == 6000 * 100
    assert by_key["2027-02"]["expected_cents"] == 0
    assert body["expected_beyond_deals"] == 1


def test_follow_ups_overdue_first_then_upcoming_and_done_ones_excluded(make):
    org = make.org()
    contact = make.contact(org["id"])
    cid = contact["id"]
    make.activity(contact_id=cid, description="Upcoming later", follow_up_date="2026-12-10")
    make.activity(contact_id=cid, description="Overdue a lot", follow_up_date="2026-11-17")
    make.activity(contact_id=cid, description="Upcoming soon", follow_up_date="2026-11-30")
    make.activity(contact_id=cid, description="Overdue a little", follow_up_date="2026-11-26")
    make.activity(contact_id=cid, description="Finished", follow_up_date="2026-11-20", done=True)
    make.activity(contact_id=cid, description="No follow-up")

    follow_ups = make.client.get("/api/dashboard").json()["follow_ups"]
    assert [f["description"] for f in follow_ups] == [
        "Overdue a lot",
        "Overdue a little",
        "Upcoming soon",
        "Upcoming later",
    ]
    assert [f["days_overdue"] for f in follow_ups] == [10, 1, 0, 0]
    assert [f["is_overdue"] for f in follow_ups] == [True, True, False, False]
    assert follow_ups[0]["contact_name"] == "Maya Lindqvist"


def test_ticking_done_removes_it_from_follow_ups(make):
    org = make.org()
    contact = make.contact(org["id"])
    activity = make.activity(contact_id=contact["id"], follow_up_date="2026-11-30")
    assert len(make.client.get("/api/dashboard").json()["follow_ups"]) == 1
    make.client.patch(f"/api/activities/{activity['id']}", json={"done": True})
    assert make.client.get("/api/dashboard").json()["follow_ups"] == []


def test_recent_activity_is_the_newest_ten_including_stage_changes(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"])
    for day in range(1, 13):
        make.activity(contact_id=contact["id"], description=f"Note {day}", occurred_at=f"2026-11-{day:02d}T09:00:00Z")
    make.client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "position": 0})

    recent = make.client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change" and recent[0]["description"] == "Moved from New to Qualified"
    assert recent[0]["deal_name"] == "Gift sets"
    assert [r["description"] for r in recent[1:3]] == ["Note 12", "Note 11"]


def test_marking_a_deal_won_changes_the_figures(data):
    before = data.client.get("/api/dashboard").json()["summary"]
    deal_id = next(d["id"] for d in data.client.get("/api/deals").json() if d["name"] == "Proposal Jan")
    data.client.patch(f"/api/deals/{deal_id}", json={"stage": "Won"})
    after = data.client.get("/api/dashboard").json()["summary"]
    assert after["won_deals"] == before["won_deals"] + 1
    assert after["won_value_cents"] == before["won_value_cents"] + 10000 * 100  # close date becomes today
    assert after["open_deals"] == before["open_deals"] - 1


def test_empty_database(empty_client):
    body = empty_client.get("/api/dashboard").json()
    assert body["summary"]["open_deals"] == 0 and body["summary"]["won_value_cents"] == 0
    assert len(body["months"]) == 6 and all(m["deals"] == 0 for m in body["months"])
    assert body["follow_ups"] == [] and body["recent"] == []


def test_seeded_dashboard_has_something_on_every_panel(seeded_client):
    body = seeded_client.get("/api/dashboard").json()
    assert body["summary"]["open_deals"] > 0 and body["summary"]["late_deals"] >= 4
    assert sum(1 for m in body["months"] if m["deals"] > 0) == 6
    assert body["follow_ups"] and body["recent"]
    assert any(b["late"] and b["deals"] > 0 for b in body["expected_by_month"])
