"""Today and now, in one place so tests can fix them.

"Today" is the computer's local date (spec concern 11). Timestamps are stored in UTC.
"""

from __future__ import annotations

from datetime import UTC, date, datetime


def today() -> date:
    return date.today()


def now_utc() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def iso_utc(moment: datetime) -> str:
    """UTC ISO string ending in Z, so text order matches time order."""
    return moment.astimezone(UTC).replace(microsecond=0, tzinfo=None).isoformat() + "Z"


def parse_utc(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00")).astimezone(UTC)
