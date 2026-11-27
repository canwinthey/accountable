def test_create_and_list_with_counts(make):
    org, contact = make.basics()
    make.deal(org["id"], contact["id"], value_cents=500_000)
    make.deal(org["id"], contact["id"], name="Won one", stage="Won", value_cents=900_000)
    make.org("Empty Co")

    listing = {o["name"]: o for o in make.client.get("/api/organizations").json()}
    assert listing["Harbour Spa"]["contact_count"] == 1
    assert listing["Harbour Spa"]["open_deal_count"] == 1
    assert listing["Harbour Spa"]["open_value_cents"] == 500_000
    assert listing["Empty Co"]["contact_count"] == 0
    assert listing["Empty Co"]["open_value_cents"] == 0


def test_name_is_required(make):
    response = make.client.post("/api/organizations", json={"name": "   "})
    assert response.status_code == 422
    assert "name" in response.json()["fields"]


def test_name_is_unique_ignoring_case(make):
    make.org("Harbour Spa")
    response = make.client.post("/api/organizations", json={"name": "harbour spa"})
    assert response.status_code == 422
    assert response.json()["fields"]["name"] == "An organization with this name already exists."

    other = make.org("Other Co")
    clash = make.client.patch(f"/api/organizations/{other['id']}", json={"name": "HARBOUR SPA"})
    assert clash.status_code == 422


def test_edit(make):
    org = make.org()
    response = make.client.patch(f"/api/organizations/{org['id']}", json={"industry": "Hotels and spas"})
    assert response.status_code == 200
    assert response.json()["industry"] == "Hotels and spas"
    assert response.json()["name"] == "Harbour Spa"


def test_detail_includes_contacts_and_deals(make):
    org, contact = make.basics()
    make.deal(org["id"], contact["id"], close_date="2026-11-01")
    detail = make.client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Maya Lindqvist"]
    assert detail["deals"][0]["name"] == "Gift sets"
    assert detail["deals"][0]["is_late"] is True


def test_delete_blocked_while_it_has_contacts_or_deals(make):
    org, contact = make.basics()
    make.deal(org["id"], contact["id"])
    response = make.client.delete(f"/api/organizations/{org['id']}")
    assert response.status_code == 409
    body = response.json()
    assert body["blockers"] == {"contacts": ["Maya Lindqvist"], "deals": ["Gift sets"]}
    assert "Delete or reassign them first" in body["detail"]
    assert make.client.get(f"/api/organizations/{org['id']}").status_code == 200


def test_delete_allowed_when_empty(make):
    org = make.org()
    assert make.client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert make.client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_missing_organization_is_404(make):
    assert make.client.get("/api/organizations/999").status_code == 404
    assert make.client.delete("/api/organizations/999").status_code == 404
