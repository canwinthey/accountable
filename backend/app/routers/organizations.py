"""Organizations: list, create, detail, edit, delete (blocked while it has contacts or deals)."""

from __future__ import annotations

from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, Request, Response

from .. import clock, queries, rules
from ..db import contacts, deals, organizations
from ..errors import ApiError, field_error
from ..schemas import OrganizationIn, OrganizationPatch

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _engine(request: Request) -> sa.Engine:
    return request.app.state.engine


@router.get("")
def list_organizations(request: Request) -> list[dict[str, Any]]:
    with _engine(request).connect() as conn:
        return queries.organization_list(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, request: Request) -> dict[str, Any]:
    with _engine(request).begin() as conn:
        if queries.organization_name_taken(conn, body.name):
            raise field_error("name", "An organization with this name already exists.")
        result = conn.execute(
            sa.insert(organizations).values(**body.model_dump(), created_at=clock.iso_utc(clock.now_utc()))
        )
        return _detail(conn, result.inserted_primary_key[0])


@router.get("/{org_id}")
def get_organization(org_id: int, request: Request) -> dict[str, Any]:
    with _engine(request).connect() as conn:
        return _detail(conn, org_id)


@router.patch("/{org_id}")
def update_organization(org_id: int, body: OrganizationPatch, request: Request) -> dict[str, Any]:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    with _engine(request).begin() as conn:
        queries.get_organization_row(conn, org_id)
        if "name" in changes and queries.organization_name_taken(conn, changes["name"], exclude_id=org_id):
            raise field_error("name", "An organization with this name already exists.")
        if changes:
            conn.execute(sa.update(organizations).where(organizations.c.id == org_id).values(**changes))
        return _detail(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, request: Request) -> Response:
    with _engine(request).begin() as conn:
        org = queries.get_organization_row(conn, org_id)
        contact_names = list(
            conn.execute(
                sa.select(contacts.c.name).where(contacts.c.organization_id == org_id).order_by(contacts.c.name)
            ).scalars()
        )
        deal_names = queries.deal_names(conn, deals.c.organization_id == org_id)
        block = rules.organization_delete_block(org["name"], contact_names, deal_names)
        if block:
            raise ApiError(409, block, extra={"blockers": {"contacts": contact_names, "deals": deal_names}})
        conn.execute(sa.delete(organizations).where(organizations.c.id == org_id))
    return Response(status_code=204)


def _detail(conn: sa.Connection, org_id: int) -> dict[str, Any]:
    org = queries.serialize(queries.get_organization_row(conn, org_id))
    org["contacts"] = queries.contact_list(conn, organization_id=org_id)
    org["deals"] = queries.deal_list(conn, deals.c.organization_id == org_id)
    return org
