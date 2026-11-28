"""FastAPI app for Accountable.

Started as a factory (`uvicorn backend.app.main:create_app --factory`), so importing
this module never opens a database. That keeps tests away from real data.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI

from . import errors, rules
from .db import create_schema, db_path_from_env, make_engine
from .routers import activities, contacts, dashboard, deals, organizations
from .seed import seed


def create_app(db_path: Path | None = None) -> FastAPI:
    path = Path(db_path) if db_path else db_path_from_env()
    is_new = not path.exists()
    engine = make_engine(path)
    create_schema(engine)
    if is_new:
        seed(engine)  # First start only. Existing data is never overwritten (G2).

    app = FastAPI(title="Accountable", docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.state.engine = engine
    app.state.db_path = path
    errors.install(app)

    @app.get("/api/meta")
    def get_meta() -> dict:
        """Stage order and defaults, statuses and activity types. One source for the frontend."""
        return {
            "stages": [
                {"name": name, "default_probability": rules.default_probability(name), "open": rules.is_open(name)}
                for name in rules.STAGES
            ],
            "contact_statuses": rules.CONTACT_STATUSES,
            "activity_types": rules.ACTIVITY_TYPES,
            "user_activity_types": rules.USER_ACTIVITY_TYPES,
        }

    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router)
    return app
