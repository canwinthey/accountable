from .conftest import TODAY


def stage_entries(deal):
    return [a["description"] for a in deal["activities"] if a["type"] == "stage_change"]


def test_create_takes_stage_default_probability(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Proposal")
    assert deal["probability"] == 50
    assert deal["expected_revenue_cents"] == 500_000
    assert deal["organization_name"] == "Harbour Spa"
    assert deal["contact_name"] == "Maya Lindqvist"
    assert stage_entries(deal) == []  # a new deal has no previous stage (D8)


def test_create_with_hand_set_probability(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Proposal", probability=60)
    assert deal["probability"] == 60


def test_new_deal_goes_to_the_top_of_its_column(make):
    org, contact = make.basics()
    first = make.deal(org["id"], contact["id"], name="First")
    second = make.deal(org["id"], contact["id"], name="Second")
    listing = {d["id"]: d for d in make.client.get("/api/deals").json()}
    assert listing[second["id"]]["position"] == 0
    assert listing[first["id"]]["position"] == 1


def test_validation_errors_name_the_field(make):
    org, contact = make.basics()
    base = {"name": "X", "organization_id": org["id"], "contact_id": contact["id"], "close_date": "2026-12-01"}
    cases = [
        ({**base, "value_cents": -1}, "value_cents"),
        ({**base, "value_cents": 100, "probability": 101}, "probability"),
        ({**base, "value_cents": 100, "stage": "Maybe"}, "stage"),
        ({**base, "value_cents": 100, "name": ""}, "name"),
        ({k: v for k, v in base.items() if k != "close_date"} | {"value_cents": 100}, "close_date"),
    ]
    for body, field in cases:
        response = make.client.post("/api/deals", json=body)
        assert response.status_code == 422, body
        assert field in response.json()["fields"], response.json()


def test_contact_must_belong_to_the_organization(make):
    org, contact = make.basics()
    other = make.org("Other Co")
    response = make.client.post(
        "/api/deals",
        json={"name": "X", "organization_id": other["id"], "contact_id": contact["id"],
              "value_cents": 100, "close_date": "2026-12-01"},
    )
    assert response.status_code == 422
    assert response.json()["fields"]["contact_id"] == "Choose a contact from Other Co."

    deal = make.deal(org["id"], contact["id"])
    patch = make.client.patch(f"/api/deals/{deal['id']}", json={"organization_id": other["id"]})
    assert patch.status_code == 422


def test_stage_change_resets_hand_set_probability(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Proposal", probability=60)
    moved = make.client.patch(f"/api/deals/{deal['id']}", json={"stage": "Negotiation"}).json()
    assert moved["probability"] == 75
    assert stage_entries(moved) == ["Moved from Proposal to Negotiation"]


def test_hand_set_probability_kept_when_stage_unchanged(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Proposal")
    edited = make.client.patch(f"/api/deals/{deal['id']}", json={"probability": 65}).json()
    assert edited["probability"] == 65
    renamed = make.client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Renamed", "stage": "Proposal", "probability": 65}
    ).json()
    assert renamed["probability"] == 65
    assert stage_entries(renamed) == []  # other edits create no entries (D9)


def test_edit_form_sending_the_old_probability_still_resets_it(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Proposal", probability=60)
    moved = make.client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "Qualified", "probability": 60}
    ).json()
    assert moved["probability"] == 25


def test_won_and_lost_set_close_date_to_today(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Negotiation", close_date="2027-02-01")
    won = make.client.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"}).json()
    assert won["close_date"] == TODAY.isoformat()
    assert won["probability"] == 100
    assert won["is_late"] is False

    other = make.deal(org["id"], contact["id"], name="Other", close_date="2027-02-01")
    lost = make.client.patch(f"/api/deals/{other['id']}", json={"stage": "Lost"}).json()
    assert lost["close_date"] == TODAY.isoformat()
    assert lost["probability"] == 0


def test_moving_out_of_won_keeps_close_date(make):
    org, contact = make.basics()
    deal = make.deal(org["id"], contact["id"], stage="Won", close_date="2026-10-01")
    reopened = make.client.patch(f"/api/deals/{deal['id']}", json={"stage": "Negotiation"}).json()
    assert reopened["close_date"] == "2026-10-01"
    assert reopened["probability"] == 75
    assert reopened["is_late"] is True  # kept past close date makes it late straight away


def test_late_flag(make):
    org, contact = make.basics()
    late = make.deal(org["id"], contact["id"], close_date="2026-11-20")
    assert late["is_late"] is True and late["days_late"] == 7
    on_time = make.deal(org["id"], contact["id"], name="On time", close_date=TODAY.isoformat())
    assert on_time["is_late"] is False


def test_stage_change_moves_deal_to_top_of_new_column(make):
    org, contact = make.basics()
    a = make.deal(org["id"], contact["id"], name="A", stage="Proposal")
    make.deal(org["id"], contact["id"], name="B", stage="Proposal")
    make.deal(org["id"], contact["id"], name="C", stage="Negotiation")
    make.client.patch(f"/api/deals/{a['id']}", json={"stage": "Negotiation"})
    deals = make.client.get("/api/deals").json()
    columns = {}
    for d in sorted(deals, key=lambda d: d["position"]):
        columns.setdefault(d["stage"], []).append((d["name"], d["position"]))
    assert columns["Negotiation"] == [("A", 0), ("C", 1)]
    assert columns["Proposal"] == [("B", 0)]


def test_delete_removes_activities_and_renumbers(make):
    org, contact = make.basics()
    a = make.deal(org["id"], contact["id"], name="A")
    b = make.deal(org["id"], contact["id"], name="B")  # on top
    note = make.activity(deal_id=a["id"])
    assert make.client.delete(f"/api/deals/{b['id']}").status_code == 204
    assert make.client.get(f"/api/deals/{b['id']}").status_code == 404
    assert make.client.get(f"/api/deals/{a['id']}").json()["position"] == 0
    assert make.client.delete(f"/api/deals/{a['id']}").status_code == 204
    assert make.client.patch(f"/api/activities/{note['id']}", json={"done": True}).status_code == 404
