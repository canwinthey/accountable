"""Database: engine and table definitions (SQLAlchemy Core, no raw SQL queries)."""

from __future__ import annotations

import os
from pathlib import Path

import sqlalchemy as sa
from sqlalchemy.engine import Engine

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = ROOT / "data" / "accountable.db"

metadata = sa.MetaData()

organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("website", sa.String(300), nullable=False, default=""),
    sa.Column("industry", sa.String(100), nullable=False, default=""),
    sa.Column("notes", sa.Text, nullable=False, default=""),
    sa.Column("created_at", sa.String(25), nullable=False),
)
sa.Index("ux_organizations_name_lower", sa.func.lower(organizations.c.name), unique=True)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), nullable=False, index=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("email", sa.String(200), nullable=False, default=""),
    sa.Column("phone", sa.String(50), nullable=False, default=""),
    sa.Column("job_title", sa.String(200), nullable=False, default=""),
    sa.Column("status", sa.String(20), nullable=False, default="lead"),
    sa.Column("created_at", sa.String(25), nullable=False),
    sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id"), nullable=False, index=True),
    sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), nullable=False, index=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("stage", sa.String(20), nullable=False),
    sa.Column("value_cents", sa.Integer, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date, nullable=False),
    sa.Column("position", sa.Integer, nullable=False, default=0),
    sa.Column("created_at", sa.String(25), nullable=False),
    sa.Column("updated_at", sa.String(25), nullable=False),
    sa.CheckConstraint(
        "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')", name="ck_deals_stage"
    ),
    sa.CheckConstraint("value_cents >= 0", name="ck_deals_value"),
    sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
)
sa.Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
sa.Index("ix_deals_close_date", deals.c.close_date)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id"), nullable=True),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), nullable=True),
    sa.Column("type", sa.String(20), nullable=False),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_at", sa.String(25), nullable=False),
    sa.Column("follow_up_date", sa.Date, nullable=True),
    sa.Column("done", sa.Boolean, nullable=False, default=False),
    sa.Column("created_at", sa.String(25), nullable=False),
    sa.CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activities_one_parent"),
    sa.CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="ck_activities_type"),
)
sa.Index("ix_activities_deal", activities.c.deal_id, activities.c.occurred_at)
sa.Index("ix_activities_contact", activities.c.contact_id, activities.c.occurred_at)
sa.Index("ix_activities_follow_up", activities.c.follow_up_date)


def db_path_from_env() -> Path:
    """The database file: ACCOUNTABLE_DB if set, otherwise data/accountable.db."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value).resolve() if value else DEFAULT_DB_PATH


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = sa.create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False, "timeout": 10})

    @sa.event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record):  # noqa: ANN001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=10000")
        cursor.close()

    return engine


def create_schema(engine: Engine) -> None:
    metadata.create_all(engine)
