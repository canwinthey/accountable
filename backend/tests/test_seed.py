"""The sample data obeys every rule in the spec (S1 to S6)."""

from collections import Counter
from datetime import date, timedelta

import pytest
import sqlalchemy as sa

from backend.app import clock, rules
from backend.app.db import activities, contacts, deals, make_engine, organizations
from backend.app.main import create_app
from backend.app.seed import seed

from .conftest import NOW, TODAY


@pytest.fixture
def conn(tmp_path):
    engine = make_engine(tmp_path / "seed.db")
    seed(engine, TODAY, NOW)
    with engine.connect() as connection:
        yield connection
    engine.dispose()


def rows(conn, table):
    return list(conn.execute(sa.select(table)).mappings())


def months_back(today: date, n: int) -> list[tuple[int, int]]:
    result = []
    year, month = today.year, today.month
    for _ in range(n):
        result.append((year, month))
        month -= 1
        if month == 0:
            month, year = 12, year - 1
    return result


def test_counts(conn):
    assert len(rows(conn, organizations)) == 14
    assert len(rows(conn, contacts)) == 32
    assert len(rows(conn, deals)) == 50
    assert 100 <= len(rows(conn, activities)) <= 120


def test_stage_spread(conn):
    stages = Counter(d["stage"] for d in rows(conn, deals))
    assert stages == {"New": 7, "Qualified": 8, "Proposal": 8, "Negotiation": 7, "Won": 13, "Lost": 7}


def test_every_organization_has_a_contact_and_statuses_are_spread(conn):
    all_contacts = rows(conn, contacts)
    assert {c["organization_id"] for c in all_contacts} == {o["id"] for o in rows(conn, organizations)}
    assert set(Counter(c["status"] for c in all_contacts)) == {"lead", "qualified", "customer"}
    assert all(c["email"].endswith(".example.com") for c in all_contacts)
    assert len({o["industry"] for o in rows(conn, organizations)}) >= 6


def test_won_deals_cover_each_of_the_last_six_months(conn):
    won = [d for d in rows(conn, deals) if d["stage"] == "Won"]
    six = months_back(TODAY, 6)
    recent = [d for d in won if (d["close_date"].year, d["close_date"].month) in six]
    assert len(recent) >= 12
    assert {(d["close_date"].year, d["close_date"].month) for d in recent} == set(six)


def test_closed_deals_are_not_in_the_future(conn):
    for deal in rows(conn, deals):
        if deal["stage"] in rules.CLOSED_STAGES:
            assert deal["close_date"] <= TODAY


def test_late_and_upcoming_open_deals(conn):
    open_deals = [d for d in rows(conn, deals) if rules.is_open(d["stage"])]
    late = [d for d in open_deals if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert len(late) >= 4
    future = [d for d in open_deals if d["close_date"] >= TODAY]
    assert all(d["close_date"] <= TODAY + timedelta(days=186) for d in future)


def test_probabilities_follow_the_stage_defaults(conn):
    off_default = [d for d in rows(conn, deals) if d["probability"] != rules.default_probability(d["stage"])]
    assert 0 < len(off_default) <= 3  # a few hand-set values, all on open deals
    assert all(rules.is_open(d["stage"]) for d in off_default)
    for deal in rows(conn, deals):
        if deal["stage"] in rules.CLOSED_STAGES:
            assert deal["probability"] == rules.default_probability(deal["stage"])


def test_main_contact_belongs_to_the_deal_organization(conn):
    org_of = {c["id"]: c["organization_id"] for c in rows(conn, contacts)}
    for deal in rows(conn, deals):
        assert org_of[deal["contact_id"]] == deal["organization_id"]


def test_positions_are_numbered_from_zero_in_each_column(conn):
    by_stage: dict[str, list[int]] = {}
    for deal in rows(conn, deals):
        by_stage.setdefault(deal["stage"], []).append(deal["position"])
    for positions in by_stage.values():
        assert sorted(positions) == list(range(len(positions)))


def test_stage_change_entries_match_the_deal_stage(conn):
    stage_of = {d["id"]: d["stage"] for d in rows(conn, deals)}
    entries = [a for a in rows(conn, activities) if a["type"] == "stage_change"]
    assert entries
    for entry in entries:
        assert entry["deal_id"] is not None
        assert entry["description"].endswith(f"to {stage_of[entry['deal_id']]}")


def test_activity_types_and_follow_ups(conn):
    all_activities = rows(conn, activities)
    assert {a["type"] for a in all_activities} == {"note", "call", "email", "stage_change"}
    assert any(a["contact_id"] for a in all_activities) and any(a["deal_id"] for a in all_activities)
    pending = [a for a in all_activities if a["follow_up_date"] and not a["done"]]
    overdue = [a for a in pending if a["follow_up_date"] < TODAY]
    upcoming = [a for a in pending if TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=14)]
    assert len(overdue) >= 4
    assert len(upcoming) >= 6
    assert any(a["done"] for a in all_activities)
    assert all(clock.parse_utc(a["occurred_at"]) <= NOW for a in all_activities)
    assert all(a["done"] is False or a["follow_up_date"] for a in all_activities)


def test_seed_is_deterministic(tmp_path):
    def snapshot(path):
        engine = make_engine(path)
        seed(engine, TODAY, NOW)
        with engine.connect() as c:
            data = [tuple(r) for r in c.execute(sa.select(deals).order_by(deals.c.id))]
        engine.dispose()
        return data

    assert snapshot(tmp_path / "a.db") == snapshot(tmp_path / "b.db")


def test_reseeding_replaces_all_data(tmp_path):
    engine = make_engine(tmp_path / "reseed.db")
    seed(engine, TODAY, NOW)
    with engine.begin() as c:
        c.execute(sa.insert(organizations).values(name="Extra Ltd", created_at="2026-01-01T00:00:00Z"))
    seed(engine, TODAY, NOW)
    with engine.connect() as c:
        names = list(c.execute(sa.select(organizations.c.name)).scalars())
    engine.dispose()
    assert "Extra Ltd" not in names
    assert len(names) == 14


def test_startup_seeds_only_a_new_database(tmp_path):
    path = tmp_path / "startup.db"
    app = create_app(path)
    with app.state.engine.begin() as c:
        c.execute(sa.delete(activities))
        c.execute(sa.delete(deals))
    app.state.engine.dispose()

    again = create_app(path)  # existing file: data must be kept as it is
    with again.state.engine.connect() as c:
        assert c.execute(sa.select(sa.func.count()).select_from(deals)).scalar() == 0
        assert c.execute(sa.select(sa.func.count()).select_from(organizations)).scalar() == 14
    again.state.engine.dispose()
