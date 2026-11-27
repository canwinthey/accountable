def test_meta_lists_stages_in_order(empty_client):
    data = empty_client.get("/api/meta").json()
    names = [s["name"] for s in data["stages"]]
    assert names == ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
    assert [s["default_probability"] for s in data["stages"]] == [10, 25, 50, 75, 100, 0]
    assert data["contact_statuses"] == ["lead", "qualified", "customer"]
