"""Contacts: list, create, detail, edit, delete (blocked while main contact on a deal)."""

from __future__ import annotations

from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, Request, Response

from .. import clock, queries, rules
from ..db import activities, contacts, deals
from ..errors import ApiError, field_error
from ..schemas import ContactIn, ContactPatch

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


def _engine(request: Request) -> sa.Engine:
    return request.app.state.engine


def _check_organization(conn: sa.Connection, org_id: int) -> None:
    try:
        queries.get_organization_row(conn, org_id)
    except ApiError:
        raise field_error("organization_id", "Choose an organization.") from None


@router.get("")
def list_contacts(request: Request) -> list[dict[str, Any]]:
    with _engine(request).connect() as conn:
        return queries.contact_list(conn)


@router.post("", status_code=201)
def create_contact(body: ContactIn, request: Request) -> dict[str, Any]:
    with _engine(request).begin() as conn:
        _check_organization(conn, body.organization_id)
        result = conn.execute(
            sa.insert(contacts).values(**body.model_dump(), created_at=clock.iso_utc(clock.now_utc()))
        )
        return _detail(conn, result.inserted_primary_key[0])


@router.get("/{contact_id}")
def get_contact(contact_id: int, request: Request) -> dict[str, Any]:
    with _engine(request).connect() as conn:
        return _detail(conn, contact_id)


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactPatch, request: Request) -> dict[str, Any]:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    with _engine(request).begin() as conn:
        current = queries.get_contact_row(conn, contact_id)
        new_org = changes.get("organization_id")
        if new_org is not None and new_org != current["organization_id"]:
            _check_organization(conn, new_org)
            # A deal's main contact must belong to the deal's organization (spec concern 6).
            names = queries.deal_names(conn, deals.c.contact_id == contact_id)
            if names:
                raise field_error(
                    "organization_id",
                    f"{current['name']} is the main contact on {rules.name_list(names)}. "
                    "Change the contact on those deals before moving them to another organization.",
                )
        if changes:
            conn.execute(sa.update(contacts).where(contacts.c.id == contact_id).values(**changes))
        return _detail(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, request: Request) -> Response:
    with _engine(request).begin() as conn:
        contact = queries.get_contact_row(conn, contact_id)
        names = queries.deal_names(conn, deals.c.contact_id == contact_id)
        block = rules.contact_delete_block(contact["name"], names)
        if block:
            raise ApiError(409, block, extra={"blockers": {"deals": names}})
        conn.execute(sa.delete(activities).where(activities.c.contact_id == contact_id))
        conn.execute(sa.delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


def _detail(conn: sa.Connection, contact_id: int) -> dict[str, Any]:
    contact = queries.serialize(queries.get_contact_row(conn, contact_id))
    contact["deals"] = queries.deal_list(conn, deals.c.contact_id == contact_id)
    contact["activities"] = queries.activity_list(conn, activities.c.contact_id == contact_id)
    return contact
