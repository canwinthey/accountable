"""Activities: create on a contact or deal, edit, tick done, delete."""

from __future__ import annotations

from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, Request, Response

from .. import clock, queries
from ..db import activities, contacts, deals
from ..errors import ApiError, field_error
from ..schemas import ActivityIn, ActivityPatch

router = APIRouter(prefix="/api/activities", tags=["activities"])


def _engine(request: Request) -> sa.Engine:
    return request.app.state.engine


@router.post("", status_code=201)
def create_activity(body: ActivityIn, request: Request) -> dict[str, Any]:
    if (body.contact_id is None) == (body.deal_id is None):
        raise ApiError(422, "An activity belongs to one contact or one deal.")
    now = clock.now_utc()
    with _engine(request).begin() as conn:
        if body.contact_id is not None:
            if conn.execute(sa.select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None:
                raise field_error("contact_id", "Contact not found.")
        elif conn.execute(sa.select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None:
            raise field_error("deal_id", "Deal not found.")
        result = conn.execute(
            sa.insert(activities).values(
                contact_id=body.contact_id,
                deal_id=body.deal_id,
                type=body.type,
                description=body.description,
                occurred_at=clock.iso_utc(body.occurred_at or now),
                follow_up_date=body.follow_up_date,
                done=body.done and body.follow_up_date is not None,
                created_at=clock.iso_utc(now),
            )
        )
        return queries.serialize_activity(
            queries.get_activity_row(conn, result.inserted_primary_key[0]), clock.today()
        )


@router.patch("/{activity_id}")
def update_activity(activity_id: int, body: ActivityPatch, request: Request) -> dict[str, Any]:
    changes = body.model_dump(exclude_unset=True)
    with _engine(request).begin() as conn:
        current = queries.get_activity_row(conn, activity_id)
        if current["type"] == "stage_change":
            raise ApiError(400, "Stage changes are recorded by the app and can't be edited.")
        for field in ("type", "description", "occurred_at", "done"):
            if field in changes and changes[field] is None:
                raise field_error(field, "This field can't be empty.")
        if "occurred_at" in changes:
            changes["occurred_at"] = clock.iso_utc(changes["occurred_at"])
        follow_up = changes.get("follow_up_date", current["follow_up_date"])
        if follow_up is None:
            changes["done"] = False  # Done only applies when there is a follow-up date.
        if changes:
            conn.execute(sa.update(activities).where(activities.c.id == activity_id).values(**changes))
        return queries.serialize_activity(queries.get_activity_row(conn, activity_id), clock.today())


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, request: Request) -> Response:
    with _engine(request).begin() as conn:
        queries.get_activity_row(conn, activity_id)
        conn.execute(sa.delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
