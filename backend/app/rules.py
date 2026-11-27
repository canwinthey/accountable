"""Business rules. One place for stage order, defaults, the late test and delete checks."""

from __future__ import annotations

from datetime import date
from typing import Any

STAGES: list[str] = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]

STAGE_DEFAULT_PROBABILITY: dict[str, int] = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}

OPEN_STAGES: list[str] = ["New", "Qualified", "Proposal", "Negotiation"]
CLOSED_STAGES: list[str] = ["Won", "Lost"]
FUNNEL_STAGES: list[str] = ["New", "Qualified", "Proposal", "Negotiation", "Won"]

CONTACT_STATUSES: list[str] = ["lead", "qualified", "customer"]
ACTIVITY_TYPES: list[str] = ["note", "call", "email", "stage_change"]
USER_ACTIVITY_TYPES: list[str] = ["note", "call", "email"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def default_probability(stage: str) -> int:
    return STAGE_DEFAULT_PROBABILITY[stage]


def is_late(stage: str, close_date: date, today: date) -> bool:
    """A deal is late when it is still open and its close date is before today."""
    return is_open(stage) and close_date < today


def days_late(stage: str, close_date: date, today: date) -> int:
    return (today - close_date).days if is_late(stage, close_date, today) else 0


def stage_change_description(old_stage: str, new_stage: str) -> str:
    return f"Moved from {old_stage} to {new_stage}"


def expected_revenue_cents(value_cents: int, probability: int) -> int:
    """Value times probability, rounded to whole cents."""
    return round(value_cents * probability / 100)


def stage_change_updates(old_stage: str, new_stage: str, today: date) -> dict[str, Any]:
    """Field changes when a deal moves stage (D3, D4). Empty if the stage is the same.

    The probability resets to the new stage's default, even if it was set by hand.
    Moving into Won or Lost sets the close date to today. Moving out leaves it as it was.
    """
    if old_stage == new_stage:
        return {}
    updates: dict[str, Any] = {"stage": new_stage, "probability": default_probability(new_stage)}
    if new_stage in CLOSED_STAGES:
        updates["close_date"] = today
    return updates


def name_list(names: list[str], limit: int = 5) -> str:
    """'A, B and C', or 'A, B, C, D, E and 3 more' past the limit."""
    if not names:
        return ""
    if len(names) > limit:
        return ", ".join(names[:limit]) + f" and {len(names) - limit} more"
    if len(names) == 1:
        return names[0]
    return ", ".join(names[:-1]) + f" and {names[-1]}"


def _plural(n: int, word: str) -> str:
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def organization_delete_block(name: str, contact_names: list[str], deal_names: list[str]) -> str | None:
    """Why an organization can't be deleted, or None if it can."""
    if not contact_names and not deal_names:
        return None
    parts = []
    if contact_names:
        parts.append(f"{_plural(len(contact_names), 'contact')} ({name_list(contact_names)})")
    if deal_names:
        parts.append(f"{_plural(len(deal_names), 'deal')} ({name_list(deal_names)})")
    return f"{name} still has {' and '.join(parts)}. Delete or reassign them first."


def contact_delete_block(name: str, deal_names: list[str]) -> str | None:
    """Why a contact can't be deleted, or None if it can."""
    if not deal_names:
        return None
    return (
        f"{name} is the main contact on {_plural(len(deal_names), 'deal')} ({name_list(deal_names)}). "
        "Change their contact first."
    )
