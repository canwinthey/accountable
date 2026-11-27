"""Test setup: every test gets its own temporary database file (G7)."""

from __future__ import annotations

from datetime import UTC, date, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import clock
from backend.app.db import DEFAULT_DB_PATH, create_schema, make_engine
from backend.app.main import create_app

# Fixed clock, so date rules are testable. A Friday in late November.
TODAY = date(2026, 11, 27)
NOW = datetime(2026, 11, 27, 14, 0, tzinfo=UTC)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(clock, "today", lambda: TODAY)
    monkeypatch.setattr(clock, "now_utc", lambda: NOW)


@pytest.fixture(autouse=True)
def never_real_data(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Point ACCOUNTABLE_DB at a temporary file and refuse to touch the real one."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "env-default.db"))
    yield
    assert tmp_path.exists()


def _safe(path: Path) -> Path:
    assert path.resolve() != DEFAULT_DB_PATH.resolve(), "Tests must not use data/accountable.db"
    return path


@pytest.fixture
def seeded_client(tmp_path: Path) -> TestClient:
    """App on a new database file, seeded with the sample data on start."""
    app = create_app(_safe(tmp_path / "seeded.db"))
    with TestClient(app) as client:
        yield client
    app.state.engine.dispose()


@pytest.fixture
def empty_client(tmp_path: Path) -> TestClient:
    """App on an existing but empty database, so tests build exactly the data they need."""
    path = _safe(tmp_path / "empty.db")
    engine = make_engine(path)
    create_schema(engine)
    engine.dispose()
    app = create_app(path)
    with TestClient(app) as client:
        yield client
    app.state.engine.dispose()


class Factory:
    """Small helpers to create records through the API."""

    def __init__(self, client: TestClient) -> None:
        self.client = client

    def org(self, name: str = "Harbour Spa", **extra) -> dict:
        response = self.client.post("/api/organizations", json={"name": name, **extra})
        assert response.status_code == 201, response.text
        return response.json()

    def contact(self, org_id: int, name: str = "Maya Lindqvist", **extra) -> dict:
        response = self.client.post("/api/contacts", json={"name": name, "organization_id": org_id, **extra})
        assert response.status_code == 201, response.text
        return response.json()

    def deal(self, org_id: int, contact_id: int, name: str = "Gift sets", **extra) -> dict:
        body = {
            "name": name,
            "organization_id": org_id,
            "contact_id": contact_id,
            "value_cents": 1_000_000,
            "close_date": "2026-12-15",
            **extra,
        }
        response = self.client.post("/api/deals", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def activity(self, **body) -> dict:
        body.setdefault("type", "note")
        body.setdefault("description", "Spoke about the order.")
        response = self.client.post("/api/activities", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def basics(self) -> tuple[dict, dict]:
        org = self.org()
        contact = self.contact(org["id"])
        return org, contact


@pytest.fixture
def make(empty_client: TestClient) -> Factory:
    return Factory(empty_client)
