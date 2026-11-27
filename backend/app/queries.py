"""Shared queries and serializers (SQLAlchemy Core)."""

from __future__ import annotations

from datetime import date
from typing import Any

import sqlalchemy as sa
from sqlalchemy.engine import Connection, RowMapping

from . import clock, rules
from .db import activities, contacts, deals, organizations
from .errors import not_found


# ---------- serializers ----------

def _iso(value: Any) -> Any:
    return value.isoformat() if isinstance(value, date) else value


def serialize(row: RowMapping) -> dict[str, Any]:
    return {key: _iso(value) for key, value in row.items()}


def serialize_deal(row: RowMapping, today: date) -> dict[str, Any]:
    data = serialize(row)
    close = row["close_date"]
    data["is_open"] = rules.is_open(row["stage"])
    data["is_late"] = rules.is_late(row["stage"], close, today)
    data["days_late"] = rules.days_late(row["stage"], close, today)
    data["expected_revenue_cents"] = rules.expected_revenue_cents(row["value_cents"], row["probability"])
    return data


# ---------- organizations ----------

def get_organization_row(conn: Connection, org_id: int) -> RowMapping:
    row = conn.execute(sa.select(organizations).where(organizations.c.id == org_id)).mappings().first()
    if row is None:
        raise not_found("Organization")
    return row


def organization_list(conn: Connection) -> list[dict[str, Any]]:
    contact_counts = (
        sa.select(contacts.c.organization_id, sa.func.count().label("n"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        sa.select(
            deals.c.organization_id,
            sa.func.count().label("n"),
            sa.func.sum(deals.c.value_cents).label("value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        sa.select(
            organizations,
            sa.func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            sa.func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            sa.func.coalesce(open_deals.c.value, 0).label("open_value_cents"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .order_by(organizations.c.name)
    )
    return [serialize(row) for row in conn.execute(query).mappings()]


def organization_name_taken(conn: Connection, name: str, exclude_id: int | None = None) -> bool:
    query = sa.select(organizations.c.id).where(sa.func.lower(organizations.c.name) == name.lower())
    if exclude_id is not None:
        query = query.where(organizations.c.id != exclude_id)
    return conn.execute(query).first() is not None


# ---------- contacts ----------

def contact_select() -> sa.Select:
    return sa.select(contacts, organizations.c.name.label("organization_name")).join(
        organizations, organizations.c.id == contacts.c.organization_id
    )


def get_contact_row(conn: Connection, contact_id: int) -> RowMapping:
    row = conn.execute(contact_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise not_found("Contact")
    return row


def contact_list(conn: Connection, organization_id: int | None = None) -> list[dict[str, Any]]:
    query = contact_select().order_by(contacts.c.name)
    if organization_id is not None:
        query = query.where(contacts.c.organization_id == organization_id)
    return [serialize(row) for row in conn.execute(query).mappings()]


# ---------- deals ----------

def deal_select() -> sa.Select:
    return (
        sa.select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .join(contacts, contacts.c.id == deals.c.contact_id)
    )


def get_deal_row(conn: Connection, deal_id: int) -> RowMapping:
    row = conn.execute(deal_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise not_found("Deal")
    return row


def deal_list(conn: Connection, *conditions: Any) -> list[dict[str, Any]]:
    today = clock.today()
    query = deal_select().where(*conditions).order_by(deals.c.stage, deals.c.position, deals.c.id)
    return [serialize_deal(row, today) for row in conn.execute(query).mappings()]


def deal_names(conn: Connection, *conditions: Any) -> list[str]:
    query = sa.select(deals.c.name).where(*conditions).order_by(deals.c.name)
    return list(conn.execute(query).scalars())


def stage_ids(conn: Connection, stage: str, exclude_id: int | None = None) -> list[int]:
    """Deal ids in a column, top to bottom."""
    query = sa.select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude_id is not None:
        query = query.where(deals.c.id != exclude_id)
    return list(conn.execute(query).scalars())


def renumber(conn: Connection, ordered_ids: list[int]) -> None:
    """Set positions 0, 1, 2, ... in the given order."""
    for position, deal_id in enumerate(ordered_ids):
        conn.execute(sa.update(deals).where(deals.c.id == deal_id).values(position=position))


# ---------- activities ----------

def activity_select() -> sa.Select:
    deal_contacts = contacts.alias("activity_contact")
    return (
        sa.select(
            activities,
            deal_contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .outerjoin(deal_contacts, deal_contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
    )


def serialize_activity(row: RowMapping, today: date) -> dict[str, Any]:
    data = serialize(row)
    data["done"] = bool(row["done"])
    follow_up = row["follow_up_date"]
    overdue = follow_up is not None and not row["done"] and follow_up < today
    data["is_overdue"] = overdue
    data["days_overdue"] = (today - follow_up).days if overdue else 0
    return data


def activity_list(conn: Connection, *conditions: Any, limit: int | None = None) -> list[dict[str, Any]]:
    today = clock.today()
    query = (
        activity_select()
        .where(*conditions)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )
    if limit is not None:
        query = query.limit(limit)
    return [serialize_activity(row, today) for row in conn.execute(query).mappings()]


def get_activity_row(conn: Connection, activity_id: int) -> RowMapping:
    row = conn.execute(activity_select().where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise not_found("Activity")
    return row


def add_stage_change(conn: Connection, deal_id: int, old_stage: str, new_stage: str) -> None:
    now = clock.iso_utc(clock.now_utc())
    conn.execute(
        sa.insert(activities).values(
            deal_id=deal_id,
            contact_id=None,
            type="stage_change",
            description=rules.stage_change_description(old_stage, new_stage),
            occurred_at=now,
            follow_up_date=None,
            done=False,
            created_at=now,
        )
    )
