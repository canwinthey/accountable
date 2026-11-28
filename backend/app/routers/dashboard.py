"""Dashboard: every figure and chart series in one call, computed from the database each time."""

from __future__ import annotations

from datetime import date
from typing import Any

import sqlalchemy as sa
from fastapi import APIRouter, Request

from .. import clock, queries, rules
from ..db import activities

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

MONTHS_BACK = 5  # The current month and the 5 before it.
MONTHS_AHEAD = 5  # The current month and the next 5.
RECENT_LIMIT = 10
MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def add_months(year: int, month: int, delta: int) -> tuple[int, int]:
    index = year * 12 + (month - 1) + delta
    return index // 12, index % 12 + 1


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def build_dashboard(conn: sa.Connection, today: date) -> dict[str, Any]:
    all_deals = queries.deal_list(conn)
    open_deals = [d for d in all_deals if d["is_open"]]

    # Revenue and deals won per month, oldest first. Months with nothing show 0.
    past = [add_months(today.year, today.month, -offset) for offset in range(MONTHS_BACK, -1, -1)]
    won_by_month = {month_key(y, m): [0, 0] for y, m in past}
    for deal in all_deals:
        if deal["stage"] == "Won":
            key = deal["close_date"][:7]
            if key in won_by_month:
                won_by_month[key][0] += deal["value_cents"]
                won_by_month[key][1] += 1
    months = [
        {"month": key, "revenue_cents": revenue, "deals": count} for key, (revenue, count) in won_by_month.items()
    ]

    # Funnel: deals in this stage or a later one, Lost left out.
    funnel = []
    for index, stage in enumerate(rules.FUNNEL_STAGES):
        reached = [d for d in all_deals if d["stage"] in rules.FUNNEL_STAGES[index:]]
        funnel.append({"stage": stage, "deals": len(reached), "value_cents": sum(d["value_cents"] for d in reached)})

    # Expected revenue of open deals by close month, with a Late bucket for earlier months.
    ahead = [add_months(today.year, today.month, offset) for offset in range(MONTHS_AHEAD + 1)]
    first_key = month_key(*ahead[0])
    last_key = month_key(*ahead[-1])
    buckets: dict[str, dict[str, Any]] = {
        "late": {"key": "late", "label": "Late", "expected_cents": 0, "deals": 0, "late": True}
    }
    for y, m in ahead:
        key = month_key(y, m)
        buckets[key] = {"key": key, "label": MONTH_NAMES[m - 1], "expected_cents": 0, "deals": 0, "late": False}
    beyond = 0
    for deal in open_deals:
        key = deal["close_date"][:7]
        if key < first_key:
            key = "late"
        elif key > last_key:
            beyond += 1
            continue
        buckets[key]["expected_cents"] += deal["expected_revenue_cents"]
        buckets[key]["deals"] += 1

    follow_ups = queries.activity_list(
        conn, activities.c.follow_up_date.is_not(None), activities.c.done.is_(False)
    )
    follow_ups.sort(key=lambda a: (a["follow_up_date"], a["id"]))

    return {
        "today": today.isoformat(),
        "summary": {
            "open_value_cents": sum(d["value_cents"] for d in open_deals),
            "open_deals": len(open_deals),
            "expected_cents": sum(d["expected_revenue_cents"] for d in open_deals),
            "won_value_cents": sum(m["revenue_cents"] for m in months),
            "won_deals": sum(m["deals"] for m in months),
            "late_deals": sum(1 for d in open_deals if d["is_late"]),
        },
        "months": months,
        "funnel": funnel,
        "expected_by_month": list(buckets.values()),
        "expected_beyond_deals": beyond,
        "follow_ups": follow_ups,
        "recent": queries.activity_list(conn, limit=RECENT_LIMIT),
    }


@router.get("")
def get_dashboard(request: Request) -> dict[str, Any]:
    with request.app.state.engine.connect() as conn:
        return build_dashboard(conn, clock.today())
