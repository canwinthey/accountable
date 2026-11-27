from datetime import date

import pytest

from backend.app import rules

TODAY = date(2026, 11, 27)


@pytest.mark.parametrize(
    ("stage", "expected"),
    [("New", 10), ("Qualified", 25), ("Proposal", 50), ("Negotiation", 75), ("Won", 100), ("Lost", 0)],
)
def test_stage_defaults(stage, expected):
    assert rules.default_probability(stage) == expected


@pytest.mark.parametrize("stage", ["New", "Qualified", "Proposal", "Negotiation"])
def test_open_deal_before_today_is_late(stage):
    assert rules.is_late(stage, date(2026, 11, 26), TODAY)
    assert rules.days_late(stage, date(2026, 11, 20), TODAY) == 7


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closed_deal_is_never_late(stage):
    assert not rules.is_late(stage, date(2026, 1, 1), TODAY)
    assert rules.days_late(stage, date(2026, 1, 1), TODAY) == 0


def test_close_date_today_is_not_late():
    assert not rules.is_late("Proposal", TODAY, TODAY)


def test_stage_change_description():
    assert rules.stage_change_description("Proposal", "Negotiation") == "Moved from Proposal to Negotiation"


def test_expected_revenue_rounds_to_cents():
    assert rules.expected_revenue_cents(1_240_000, 75) == 930_000
    assert rules.expected_revenue_cents(333, 50) == 166 or rules.expected_revenue_cents(333, 50) == 167


def test_stage_change_updates_reset_probability():
    assert rules.stage_change_updates("New", "Proposal", TODAY) == {"stage": "Proposal", "probability": 50}


def test_stage_change_into_won_or_lost_sets_close_date_today():
    assert rules.stage_change_updates("Negotiation", "Won", TODAY)["close_date"] == TODAY
    assert rules.stage_change_updates("New", "Lost", TODAY)["close_date"] == TODAY


def test_stage_change_out_of_won_keeps_close_date():
    assert "close_date" not in rules.stage_change_updates("Won", "Negotiation", TODAY)


def test_same_stage_changes_nothing():
    assert rules.stage_change_updates("Proposal", "Proposal", TODAY) == {}


def test_name_list():
    assert rules.name_list(["A"]) == "A"
    assert rules.name_list(["A", "B", "C"]) == "A, B and C"
    assert rules.name_list(list("ABCDEFG")) == "A, B, C, D, E and 2 more"


def test_delete_block_messages():
    assert rules.organization_delete_block("Harbour Spa", [], []) is None
    message = rules.organization_delete_block("Harbour Spa", ["Maya"], ["Gift sets", "Restock"])
    assert message == (
        "Harbour Spa still has 1 contact (Maya) and 2 deals (Gift sets and Restock). Delete or reassign them first."
    )
    assert rules.contact_delete_block("Maya", []) is None
    assert "main contact on 1 deal (Gift sets)" in rules.contact_delete_block("Maya", ["Gift sets"])
