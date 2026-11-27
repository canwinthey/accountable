"""Deals: list, create, detail, edit, delete and move on the pipeline."""

from __future__ import annotations

from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, Request, Response

from .. import clock, queries, rules
from ..db import activities, contacts, deals
from ..errors import ApiError, field_error
from ..schemas import DealIn, DealPatch, MoveIn

router = APIRouter(prefix="/api/deals", tags=["deals"])


def _engine(request: Request) -> sa.Engine:
    return request.app.state.engine


def _check_links(conn: sa.Connection, organization_id: int, contact_id: int) -> None:
    """The organization exists and the main contact belongs to it (spec concern 6)."""
    try:
        org = queries.get_organization_row(conn, organization_id)
    except ApiError:
        raise field_error("organization_id", "Choose an organization.") from None
    contact = conn.execute(sa.select(contacts).where(contacts.c.id == contact_id)).mappings().first()
    if contact is None:
        raise field_error("contact_id", "Choose a main contact.")
    if contact["organization_id"] != organization_id:
        raise field_error("contact_id", f"Choose a contact from {org['name']}.")


def _put_on_top(conn: sa.Connection, stage: str) -> None:
    """Make room at position 0 of a column."""
    conn.execute(sa.update(deals).where(deals.c.stage == stage).values(position=deals.c.position + 1))


@router.get("")
def list_deals(request: Request) -> list[dict[str, Any]]:
    with _engine(request).connect() as conn:
        return queries.deal_list(conn)


@router.post("", status_code=201)
def create_deal(body: DealIn, request: Request) -> dict[str, Any]:
    data = body.model_dump()
    if data["probability"] is None:
        data["probability"] = rules.default_probability(data["stage"])
    now = clock.iso_utc(clock.now_utc())
    with _engine(request).begin() as conn:
        _check_links(conn, data["organization_id"], data["contact_id"])
        _put_on_top(conn, data["stage"])
        result = conn.execute(sa.insert(deals).values(**data, position=0, created_at=now, updated_at=now))
        return _detail(conn, result.inserted_primary_key[0])


@router.get("/{deal_id}")
def get_deal(deal_id: int, request: Request) -> dict[str, Any]:
    with _engine(request).connect() as conn:
        return _detail(conn, deal_id)


@router.patch("/{deal_id}")
def update_deal(deal_id: int, body: DealPatch, request: Request) -> dict[str, Any]:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    with _engine(request).begin() as conn:
        current = queries.get_deal_row(conn, deal_id)
        org_id = changes.get("organization_id", current["organization_id"])
        contact_id = changes.get("contact_id", current["contact_id"])
        if org_id != current["organization_id"] or contact_id != current["contact_id"]:
            _check_links(conn, org_id, contact_id)

        old_stage = current["stage"]
        new_stage = changes.get("stage", old_stage)
        if new_stage != old_stage:
            updates = rules.stage_change_updates(old_stage, new_stage, clock.today())
            # The stage default wins, unless the same save also sets a different value by hand.
            for field in ("probability", "close_date"):
                if field in updates and not (field in changes and changes[field] != current[field]):
                    changes[field] = updates[field]
            _put_on_top(conn, new_stage)
            changes["position"] = 0
        else:
            changes.pop("stage", None)

        if changes:
            changes["updated_at"] = clock.iso_utc(clock.now_utc())
            conn.execute(sa.update(deals).where(deals.c.id == deal_id).values(**changes))
        if new_stage != old_stage:
            queries.renumber(conn, queries.stage_ids(conn, old_stage))
            queries.renumber(conn, queries.stage_ids(conn, new_stage))
            queries.add_stage_change(conn, deal_id, old_stage, new_stage)
        return _detail(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: MoveIn, request: Request) -> dict[str, Any]:
    """Move a deal within or between columns. Returns the deals of the affected columns."""
    with _engine(request).begin() as conn:
        current = queries.get_deal_row(conn, deal_id)
        old_stage, new_stage = current["stage"], body.stage

        target = queries.stage_ids(conn, new_stage, exclude_id=deal_id)
        position = min(body.position, len(target))
        target.insert(position, deal_id)

        updates = rules.stage_change_updates(old_stage, new_stage, clock.today())
        if updates:
            updates["updated_at"] = clock.iso_utc(clock.now_utc())
            conn.execute(sa.update(deals).where(deals.c.id == deal_id).values(**updates))
            queries.renumber(conn, queries.stage_ids(conn, old_stage))
            queries.add_stage_change(conn, deal_id, old_stage, new_stage)
        queries.renumber(conn, target)

        return {"deals": queries.deal_list(conn, deals.c.stage.in_({old_stage, new_stage}))}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, request: Request) -> Response:
    with _engine(request).begin() as conn:
        current = queries.get_deal_row(conn, deal_id)
        conn.execute(sa.delete(activities).where(activities.c.deal_id == deal_id))
        conn.execute(sa.delete(deals).where(deals.c.id == deal_id))
        queries.renumber(conn, queries.stage_ids(conn, current["stage"]))
    return Response(status_code=204)


def _detail(conn: sa.Connection, deal_id: int) -> dict[str, Any]:
    deal = queries.serialize_deal(queries.get_deal_row(conn, deal_id), clock.today())
    deal["activities"] = queries.activity_list(conn, activities.c.deal_id == deal_id)
    return deal
