def test_create_with_defaults(make):
    org = make.org()
    contact = make.contact(org["id"], email="maya@harbourspa.example.com")
    assert contact["status"] == "lead"
    assert contact["organization_name"] == "Harbour Spa"
    assert contact["deals"] == [] and contact["activities"] == []


def test_required_fields_and_status_values(make):
    org = make.org()
    missing = make.client.post("/api/contacts", json={"name": "", "organization_id": org["id"]})
    assert missing.status_code == 422 and "name" in missing.json()["fields"]

    no_org = make.client.post("/api/contacts", json={"name": "Maya"})
    assert no_org.status_code == 422 and "organization_id" in no_org.json()["fields"]

    bad_org = make.client.post("/api/contacts", json={"name": "Maya", "organization_id": 999})
    assert bad_org.status_code == 422 and "organization_id" in bad_org.json()["fields"]

    bad_status = make.client.post(
        "/api/contacts", json={"name": "Maya", "organization_id": org["id"], "status": "vip"}
    )
    assert bad_status.status_code == 422 and "status" in bad_status.json()["fields"]

    bad_email = make.client.post(
        "/api/contacts", json={"name": "Maya", "organization_id": org["id"], "email": "not-an-email"}
    )
    assert bad_email.status_code == 422 and "email" in bad_email.json()["fields"]


def test_list_includes_organization_name(make):
    org = make.org()
    make.contact(org["id"], status="customer")
    listing = make.client.get("/api/contacts").json()
    assert listing[0]["organization_name"] == "Harbour Spa"
    assert listing[0]["status"] == "customer"


def test_edit_status(make):
    org = make.org()
    contact = make.contact(org["id"])
    response = make.client.patch(f"/api/contacts/{contact['id']}", json={"status": "qualified"})
    assert response.json()["status"] == "qualified"


def test_cannot_move_to_another_organization_while_main_contact_on_its_deals(make):
    org, contact = make.basics()
    other = make.org("Other Co")
    make.deal(org["id"], contact["id"])
    response = make.client.patch(f"/api/contacts/{contact['id']}", json={"organization_id": other["id"]})
    assert response.status_code == 422
    assert "organization_id" in response.json()["fields"]


def test_delete_blocked_when_main_contact_on_a_deal(make):
    org, contact = make.basics()
    make.deal(org["id"], contact["id"])
    response = make.client.delete(f"/api/contacts/{contact['id']}")
    assert response.status_code == 409
    assert response.json()["blockers"] == {"deals": ["Gift sets"]}
    assert "Change their contact first" in response.json()["detail"]


def test_delete_removes_the_contact_activities(make):
    org = make.org()
    contact = make.contact(org["id"])
    activity = make.activity(contact_id=contact["id"])
    assert make.client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert make.client.get(f"/api/contacts/{contact['id']}").status_code == 404
    assert make.client.delete(f"/api/activities/{activity['id']}").status_code == 404
