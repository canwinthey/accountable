import pytest

from .conftest import TODAY


@pytest.fixture
def board(make):
    """Proposal: P0, P1, P2 (top to bottom). Negotiation: N0, N1."""
    org, contact = make.basics()
    ids = {}
    for stage, names in (("Proposal", ["P2", "P1", "P0"]), ("Negotiation", ["N1", "N0"])):
        for name in names:  # each new deal goes on top, so create bottom first
            ids[name] = make.deal(org["id"], contact["id"], name=name, stage=stage)["id"]
    return make, ids


def column(client, stage):
    deals = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    return [d["name"] for d in sorted(deals, key=lambda d: d["position"])]


def positions(client, stage):
    return sorted(d["position"] for d in client.get("/api/deals").json() if d["stage"] == stage)


def move(client, deal_id, stage, position):
    response = client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "position": position})
    assert response.status_code == 200, response.text
    return response.json()


def test_move_down_within_a_column(board):
    make, ids = board
    move(make.client, ids["P0"], "Proposal", 2)
    assert column(make.client, "Proposal") == ["P1", "P2", "P0"]
    assert positions(make.client, "Proposal") == [0, 1, 2]


def test_move_up_within_a_column(board):
    make, ids = board
    move(make.client, ids["P2"], "Proposal", 0)
    assert column(make.client, "Proposal") == ["P2", "P0", "P1"]


def test_move_within_a_column_creates_no_entry_and_keeps_probability(board):
    make, ids = board
    make.client.patch(f"/api/deals/{ids['P1']}", json={"probability": 60})
    move(make.client, ids["P1"], "Proposal", 0)
    deal = make.client.get(f"/api/deals/{ids['P1']}").json()
    assert deal["probability"] == 60
    assert [a for a in deal["activities"] if a["type"] == "stage_change"] == []


def test_move_between_columns_to_the_middle(board):
    make, ids = board
    result = move(make.client, ids["P1"], "Negotiation", 1)
    assert column(make.client, "Negotiation") == ["N0", "P1", "N1"]
    assert column(make.client, "Proposal") == ["P0", "P2"]
    assert positions(make.client, "Proposal") == [0, 1]
    assert positions(make.client, "Negotiation") == [0, 1, 2]
    returned = {d["name"] for d in result["deals"]}
    assert returned == {"P0", "P2", "N0", "P1", "N1"}  # both affected columns


def test_move_between_columns_to_top_and_bottom(board):
    make, ids = board
    move(make.client, ids["P0"], "Negotiation", 0)
    move(make.client, ids["P2"], "Negotiation", 99)  # past the end goes to the bottom
    assert column(make.client, "Negotiation") == ["P0", "N0", "N1", "P2"]


def test_move_to_an_empty_column(board):
    make, ids = board
    move(make.client, ids["N0"], "Won", 0)
    assert column(make.client, "Won") == ["N0"]


def test_stage_change_rules_apply_on_move(board):
    make, ids = board
    make.client.patch(f"/api/deals/{ids['N0']}", json={"probability": 90})
    move(make.client, ids["N0"], "Won", 0)
    deal = make.client.get(f"/api/deals/{ids['N0']}").json()
    assert deal["stage"] == "Won"
    assert deal["probability"] == 100
    assert deal["close_date"] == TODAY.isoformat()
    assert [a["description"] for a in deal["activities"] if a["type"] == "stage_change"] == [
        "Moved from Negotiation to Won"
    ]


def test_invalid_move_changes_nothing(board):
    make, ids = board
    response = make.client.post(f"/api/deals/{ids['P0']}/move", json={"stage": "Maybe", "position": 0})
    assert response.status_code == 422
    response = make.client.post(f"/api/deals/{ids['P0']}/move", json={"stage": "Won", "position": -1})
    assert response.status_code == 422
    assert make.client.post("/api/deals/999/move", json={"stage": "Won", "position": 0}).status_code == 404
    assert column(make.client, "Proposal") == ["P0", "P1", "P2"]


def test_failure_inside_the_move_rolls_back(board, monkeypatch):
    """The move runs in one transaction: a failure part way leaves the board as it was."""
    make, ids = board
    from backend.app import queries

    def broken(*_args, **_kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(queries, "add_stage_change", broken)
    from fastapi.testclient import TestClient

    client = TestClient(make.client.app, raise_server_exceptions=False)
    response = client.post(f"/api/deals/{ids['P0']}/move", json={"stage": "Negotiation", "position": 0})
    assert response.status_code == 500
    assert column(make.client, "Proposal") == ["P0", "P1", "P2"]
    assert column(make.client, "Negotiation") == ["N0", "N1"]
