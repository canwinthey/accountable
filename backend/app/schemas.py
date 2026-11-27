"""Request models. Responses are plain dicts built in queries.py."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]

RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
RequiredLongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _check_email(value: str | None) -> str | None:
    if value and not EMAIL_PATTERN.match(value):
        raise ValueError("Enter a valid email address.")
    return value


class OrganizationIn(Model):
    name: RequiredText
    website: OptionalText = ""
    industry: OptionalText = ""
    notes: LongText = ""


class OrganizationPatch(Model):
    name: RequiredText | None = None
    website: OptionalText | None = None
    industry: OptionalText | None = None
    notes: LongText | None = None


class ContactIn(Model):
    name: RequiredText
    organization_id: int
    email: OptionalText = ""
    phone: OptionalText = ""
    job_title: OptionalText = ""
    status: Status = "lead"

    _email = field_validator("email")(_check_email)


class ContactPatch(Model):
    name: RequiredText | None = None
    organization_id: int | None = None
    email: OptionalText | None = None
    phone: OptionalText | None = None
    job_title: OptionalText | None = None
    status: Status | None = None

    _email = field_validator("email")(_check_email)


class DealIn(Model):
    name: RequiredText
    organization_id: int
    contact_id: int
    stage: Stage = "New"
    value_cents: int = Field(ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date


class DealPatch(Model):
    name: RequiredText | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = Field(default=None, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None


class MoveIn(Model):
    stage: Stage
    position: int = Field(ge=0)


class ActivityIn(Model):
    type: UserActivityType
    description: RequiredLongText
    contact_id: int | None = None
    deal_id: int | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(Model):
    type: UserActivityType | None = None
    description: RequiredLongText | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None
