"""Sample data for a small soap manufacturer.

Deterministic apart from dates, which are relative to the day it runs (spec S5).
Run `python -m backend.app.seed` (or `npm run seed`) to reset the database.
"""

from __future__ import annotations

import calendar
import random
from datetime import UTC, date, datetime, time, timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection, Engine

from . import clock, rules
from .db import activities, contacts, create_schema, db_path_from_env, deals, make_engine, organizations

# key, name, website, industry, notes
ORGANIZATIONS: list[tuple[str, str, str, str, str]] = [
    ("harbour", "Harbour Spa", "harbourspa.example.com", "Hotels and spas",
     "Day spa on the waterfront. Uses our lavender and sea salt bars in treatment rooms."),
    ("linden", "Linden & Co Gifts", "lindenandco.example.com", "Boutiques and gift shops",
     "Two gift shops in the old town. Strong Christmas trade."),
    ("meadow", "Meadow Grocers", "meadowgrocers.example.com", "Grocers and delis",
     "Independent grocer with three branches. Wants plastic-free packaging."),
    ("northwind", "Northwind Wholesale", "northwind.example.com", "Wholesalers",
     "Regional wholesaler supplying about 200 shops. Price-sensitive, large volumes."),
    ("pebble", "Pebble Online", "pebble.example.com", "Online retailers",
     "Online shop for natural skincare. Ships nationally."),
    ("stillwater", "Stillwater Yoga", "stillwateryoga.example.com", "Wellness studios",
     "Yoga studio chain, four sites. Sells retail at the front desk."),
    ("copper", "Copper Kettle Café", "copperkettle.example.com", "Cafés and restaurants",
     "Busy café. Buys liquid hand soap refills for customer washrooms."),
    ("alder", "Alder Hotel Group", "alderhotels.example.com", "Hotels and spas",
     "Group of five boutique hotels. Interested in private-label guest soaps."),
    ("fern", "Fern & Fig Boutique", "fernandfig.example.com", "Boutiques and gift shops",
     "Lifestyle boutique. Likes small seasonal runs."),
    ("markethall", "Market Hall Deli", "markethall.example.com", "Grocers and delis",
     "Deli and food hall. Stocks a small range by the till."),
    ("bramble", "Bramble Home Supply", "bramblehome.example.com", "Wholesalers",
     "Supplies homeware stores across the region."),
    ("tidepool", "Tidepool Market", "tidepool.example.com", "Online retailers",
     "Marketplace for small makers. Takes a commission per sale."),
    ("juniper", "Juniper Wellness Clinic", "juniperclinic.example.com", "Wellness studios",
     "Physio and massage clinic. Needs unscented options."),
    ("orchard", "Orchard Office Services", "orchardoffice.example.com", "Other",
     "Facilities company for offices. Possible washroom contract."),
]

# org key, name, job title, status
CONTACTS: list[tuple[str, str, str, str]] = [
    ("harbour", "Maya Lindqvist", "Spa Manager", "customer"),
    ("harbour", "Tom Becker", "Purchasing Lead", "qualified"),
    ("linden", "Clara Okafor", "Owner", "customer"),
    ("linden", "Jonas Weller", "Store Manager", "lead"),
    ("meadow", "Priya Raman", "Category Buyer", "customer"),
    ("meadow", "Liam Doyle", "Operations Manager", "qualified"),
    ("meadow", "Hana Sato", "Store Manager", "lead"),
    ("northwind", "Victor Hale", "Head of Buying", "qualified"),
    ("northwind", "Grace Mbeki", "Account Manager", "customer"),
    ("northwind", "Daniel Ortiz", "Logistics Coordinator", "lead"),
    ("pebble", "Ella Fontaine", "Founder", "customer"),
    ("pebble", "Ravi Kapoor", "E-commerce Manager", "qualified"),
    ("stillwater", "Sofia Marin", "Studio Director", "qualified"),
    ("stillwater", "Ben Archer", "Retail Coordinator", "lead"),
    ("copper", "Nora Quinn", "Owner", "customer"),
    ("copper", "Felix Grant", "Head Chef", "lead"),
    ("alder", "Isabel Moreau", "Procurement Director", "qualified"),
    ("alder", "Owen Price", "Guest Experience Manager", "qualified"),
    ("alder", "Leah Novak", "Housekeeping Manager", "lead"),
    ("fern", "Amelia Hart", "Owner", "customer"),
    ("fern", "Marco Bianchi", "Visual Merchandiser", "lead"),
    ("markethall", "Ruth Adeyemi", "General Manager", "qualified"),
    ("markethall", "Sam Fletcher", "Buyer", "lead"),
    ("bramble", "Henrik Dahl", "Commercial Director", "customer"),
    ("bramble", "Zoe Turner", "Buyer", "qualified"),
    ("tidepool", "Lucas Ferreira", "Partnerships Lead", "lead"),
    ("tidepool", "Mia Kowalski", "Seller Success Manager", "qualified"),
    ("juniper", "Dr. Alan Reed", "Clinic Director", "qualified"),
    ("juniper", "Chloe Evans", "Practice Manager", "lead"),
    ("orchard", "Patrick Moore", "Facilities Manager", "lead"),
    ("orchard", "Aisha Khan", "Procurement Officer", "lead"),
    ("orchard", "George Wills", "Account Director", "qualified"),
]

# org key, contact index within that org, deal name, stage, value in dollars, close offset
# Close offset for open deals: days from today (negative = late).
# For Won and Lost: (months ago, day of month).
DEALS: list[tuple[str, int, str, str, int, object]] = [
    # New (7)
    ("orchard", 0, "Washroom soap contract", "New", 18500, 120),
    ("tidepool", 0, "Marketplace launch range", "New", 4200, 75),
    ("juniper", 1, "Unscented clinic bars", "New", 2800, 48),
    ("markethall", 1, "Till-side mini soaps", "New", 1900, 33),
    ("stillwater", 1, "Front-desk retail range", "New", 3600, 95),
    ("copper", 1, "Kitchen hand wash refills", "New", 1500, 22),
    ("alder", 2, "Housekeeping bulk refills", "New", 9800, 140),
    # Qualified (8)
    ("alder", 1, "Guest amenity trial", "Qualified", 6400, 41),
    ("northwind", 2, "Spring wholesale order", "Qualified", 22000, 66),
    ("meadow", 2, "Plastic-free shelf range", "Qualified", 7300, 54),
    ("fern", 1, "Valentine's gift boxes", "Qualified", 3100, -11),
    ("pebble", 1, "Subscription box soaps", "Qualified", 8900, 88),
    ("juniper", 0, "Massage oil and soap kit", "Qualified", 4700, 110),
    ("orchard", 2, "Head office pilot", "Qualified", 5200, 29),
    ("tidepool", 1, "Featured maker bundle", "Qualified", 2600, 150),
    # Proposal (8)
    ("alder", 0, "Private-label guest soaps", "Proposal", 41000, 37),
    ("bramble", 1, "Homeware store range", "Proposal", 15800, 19),
    ("harbour", 1, "Treatment room restock", "Proposal", 5900, -4),
    ("stillwater", 0, "Studio-branded soap bars", "Proposal", 7800, 58),
    ("markethall", 0, "Christmas hamper soaps", "Proposal", 3400, 12),
    ("meadow", 1, "Three-branch restock", "Proposal", 12600, 81),
    ("northwind", 0, "Summer catalogue listing", "Proposal", 28500, 102),
    ("linden", 1, "Second shop opening stock", "Proposal", 4900, 26),
    # Negotiation (7)
    ("northwind", 1, "Annual wholesale agreement", "Negotiation", 64000, 15),
    ("pebble", 0, "Exclusive scent collaboration", "Negotiation", 18200, 44),
    ("bramble", 0, "Regional distribution deal", "Negotiation", 36500, -19),
    ("alder", 1, "Spa suite amenity upgrade", "Negotiation", 12400, 63),
    ("copper", 0, "Washroom refill contract", "Negotiation", 3900, 8),
    ("linden", 0, "Seasonal gift set run", "Negotiation", 8600, -33),
    ("harbour", 0, "Private-label spa range", "Negotiation", 21500, 135),
    # Won (13)
    ("harbour", 0, "Lavender bar restock", "Won", 4800, (0, 3)),
    ("pebble", 0, "Autumn launch order", "Won", 9600, (0, 1)),
    ("linden", 0, "Christmas gift sets", "Won", 12400, (1, 21)),
    ("meadow", 0, "Unwrapped bar range", "Won", 7200, (1, 8)),
    ("northwind", 1, "Autumn wholesale order", "Won", 26800, (2, 17)),
    ("copper", 0, "Hand soap refills", "Won", 2100, (2, 4)),
    ("bramble", 0, "Store launch stock", "Won", 14300, (3, 25)),
    ("fern", 0, "Summer gift boxes", "Won", 3800, (3, 9)),
    ("alder", 0, "Hotel trial order", "Won", 6900, (4, 28)),
    ("pebble", 1, "Bestseller restock", "Won", 5400, (4, 14)),
    ("harbour", 0, "Sea salt scrub bars", "Won", 3300, (4, 2)),
    ("meadow", 0, "Spring shelf restock", "Won", 8100, (5, 19)),
    ("northwind", 1, "Spring wholesale order", "Won", 19700, (5, 6)),
    # Lost (7)
    ("tidepool", 1, "Holiday marketplace push", "Lost", 3900, (1, 14)),
    ("juniper", 0, "Clinic retail shelf", "Lost", 2400, (2, 22)),
    ("stillwater", 0, "Yoga mat cleaner add-on", "Lost", 1800, (3, 3)),
    ("orchard", 2, "Office kitchen refills", "Lost", 6200, (3, 18)),
    ("markethall", 0, "Own-brand deli soaps", "Lost", 4500, (4, 11)),
    ("bramble", 1, "Bath bomb line", "Lost", 9100, (5, 24)),
    ("alder", 1, "Minibar toiletries", "Lost", 7600, (5, 9)),
]

# Hand-set probabilities kept on a few deals (kept until the stage changes).
HAND_SET_PROBABILITY: dict[str, int] = {
    "Private-label guest soaps": 60,
    "Annual wholesale agreement": 85,
}

# Stage a Lost deal was lost from, in turn.
LOST_FROM = ["Proposal", "Negotiation", "Qualified"]

NOTE_TEXTS = [
    "Prefers recycled card packaging over tissue wrap.",
    "Asked for an updated price list with volume breaks.",
    "Mentioned a competitor quoted 8% lower on bars.",
    "Happy with the last delivery. Wants the same lead time.",
    "Interested in an unscented line for sensitive skin.",
    "Budget for next quarter gets signed off at month end.",
    "Shared photos of the shelf display. Looks good.",
    "Wants samples of the new rosemary and mint bar.",
]
CALL_TEXTS = [
    "Call to talk through quantities and delivery dates.",
    "Quick call about the invoice. All sorted.",
    "Discussed private-label artwork and the proof timeline.",
    "Walked through the seasonal range and pricing.",
    "Check-in call. Stock is selling well.",
    "Call about minimum order sizes for refills.",
]
EMAIL_TEXTS = [
    "Sent the proposal with three pricing options.",
    "Emailed samples tracking number.",
    "Sent product sheets and ingredient lists.",
    "Followed up on the quote from last week.",
    "Sent the revised delivery schedule.",
    "Emailed the order confirmation and payment terms.",
]
FOLLOW_UP_TEXTS = [
    "Chase the signed order form.",
    "Send revised quote with volume discount.",
    "Book a tasting of the new scents.",
    "Confirm delivery slot for the next order.",
    "Check whether samples arrived.",
    "Ask for feedback on the proposal.",
]

USER_ACTIVITY_COUNT = 67
# Follow-up plan for the first user activities: (days from today, done).
FOLLOW_UPS: list[tuple[int, bool]] = [
    (-1, False), (-3, False), (-6, False), (-9, False), (-12, False),  # overdue
    (1, False), (2, False), (4, False), (6, False), (8, False), (11, False), (13, False),  # within 14 days
    (21, False), (35, False),  # later
    (-2, True), (-5, True), (-10, True), (-15, True), (-20, True), (-30, True),  # done
]


def _month_day(today: date, months_ago: int, day: int) -> date:
    year, month = today.year, today.month - months_ago
    while month < 1:
        month += 12
        year -= 1
    last = calendar.monthrange(year, month)[1]
    result = date(year, month, min(day, last))
    return min(result, today)


def _local_at(day: date, hour: int, now: datetime) -> datetime:
    """A moment on a local date at the given hour, never later than now."""
    moment = datetime.combine(day, time(hour, 0)).astimezone(UTC)
    return min(moment, now - timedelta(minutes=1))


def seed(engine: Engine, today: date | None = None, now: datetime | None = None) -> dict[str, int]:
    """Replace all data with the sample data, in one transaction."""
    today = today or clock.today()
    now = now or clock.now_utc()
    create_schema(engine)
    with engine.begin() as conn:
        _clear(conn)
        counts = _insert(conn, today, now)
    return counts


def _clear(conn: Connection) -> None:
    for table in (activities, deals, contacts, organizations):
        conn.execute(sa.delete(table))


def _insert(conn: Connection, today: date, now: datetime) -> dict[str, int]:
    rng = random.Random(20261127)
    long_ago = clock.iso_utc(now - timedelta(days=200))

    org_ids: dict[str, int] = {}
    for key, name, website, industry, notes in ORGANIZATIONS:
        result = conn.execute(
            sa.insert(organizations).values(
                name=name, website=website, industry=industry, notes=notes, created_at=long_ago
            )
        )
        org_ids[key] = result.inserted_primary_key[0]

    contact_ids: dict[str, list[int]] = {key: [] for key in org_ids}
    contact_rows: list[tuple[int, str]] = []
    for n, (key, name, title, status) in enumerate(CONTACTS):
        local = name.lower().replace("dr. ", "").split()
        email = f"{local[0]}.{local[-1]}@{ORGANIZATIONS[[o[0] for o in ORGANIZATIONS].index(key)][2]}"
        phone = f"+1 555 01{n:02d}"
        result = conn.execute(
            sa.insert(contacts).values(
                organization_id=org_ids[key], name=name, email=email, phone=phone,
                job_title=title, status=status, created_at=long_ago,
            )
        )
        cid = result.inserted_primary_key[0]
        contact_ids[key].append(cid)
        contact_rows.append((cid, name))

    positions: dict[str, int] = {stage: 0 for stage in rules.STAGES}
    deal_rows: list[tuple[int, str, str]] = []
    stage_entries: list[dict] = []
    lost_count = 0
    for key, contact_index, name, stage, dollars, offset in DEALS:
        if stage in rules.CLOSED_STAGES:
            months_ago, day = offset  # type: ignore[misc]
            close = _month_day(today, months_ago, day)
            created = _local_at(close - timedelta(days=30 + rng.randint(0, 30)), 10, now)
            changed = _local_at(close, 15, now)
        else:
            close = today + timedelta(days=int(offset))  # type: ignore[arg-type]
            created = now - timedelta(days=rng.randint(20, 120), hours=rng.randint(0, 6))
            changed = created + (now - created) / 2
        probability = HAND_SET_PROBABILITY.get(name, rules.default_probability(stage))
        result = conn.execute(
            sa.insert(deals).values(
                organization_id=org_ids[key], contact_id=contact_ids[key][contact_index], name=name,
                stage=stage, value_cents=dollars * 100, probability=probability, close_date=close,
                position=positions[stage], created_at=clock.iso_utc(created),
                updated_at=clock.iso_utc(changed if stage != "New" else created),
            )
        )
        positions[stage] += 1
        deal_id = result.inserted_primary_key[0]
        deal_rows.append((deal_id, name, stage))

        if stage != "New":
            if stage == "Lost":
                previous = LOST_FROM[lost_count % len(LOST_FROM)]
                lost_count += 1
            else:
                previous = rules.STAGES[rules.STAGES.index(stage) - 1]
            stage_entries.append(
                dict(contact_id=None, deal_id=deal_id, type="stage_change",
                     description=rules.stage_change_description(previous, stage),
                     occurred_at=clock.iso_utc(changed), follow_up_date=None, done=False,
                     created_at=clock.iso_utc(changed))
            )

    user_entries: list[dict] = []
    texts = {"note": NOTE_TEXTS, "call": CALL_TEXTS, "email": EMAIL_TEXTS}
    types = ["note", "call", "email"]
    for i in range(USER_ACTIVITY_COUNT):
        kind = types[i % 3]
        on_deal = i % 2 == 0
        if on_deal:
            deal_id, _, _ = deal_rows[(i * 7) % len(deal_rows)]
            parent = {"contact_id": None, "deal_id": deal_id}
        else:
            contact_id, _ = contact_rows[(i * 5) % len(contact_rows)]
            parent = {"contact_id": contact_id, "deal_id": None}

        follow_up: date | None = None
        done = False
        if i < len(FOLLOW_UPS):
            offset, done = FOLLOW_UPS[i]
            follow_up = today + timedelta(days=offset)
            description = FOLLOW_UP_TEXTS[i % len(FOLLOW_UP_TEXTS)]
            # Logged a few days before a past follow-up date, or recently for a future one.
            days_ago = -offset + 3 if offset < 0 else rng.randint(1, 5)
        else:
            description = texts[kind][rng.randrange(len(texts[kind]))]
            days_ago = rng.randint(1, 150)
        occurred = now - timedelta(days=days_ago, hours=rng.randint(0, 8), minutes=rng.randint(0, 59))
        user_entries.append(
            dict(**parent, type=kind, description=description, occurred_at=clock.iso_utc(occurred),
                 follow_up_date=follow_up, done=done, created_at=clock.iso_utc(occurred))
        )

    conn.execute(sa.insert(activities), stage_entries + user_entries)
    return {
        "organizations": len(ORGANIZATIONS),
        "contacts": len(CONTACTS),
        "deals": len(DEALS),
        "activities": len(stage_entries) + len(user_entries),
    }


def reset(path=None) -> dict[str, int]:  # noqa: ANN001
    engine = make_engine(path or db_path_from_env())
    try:
        return seed(engine)
    finally:
        engine.dispose()


if __name__ == "__main__":
    target = db_path_from_env()
    counts = reset(target)
    print(
        f"Reset {target} to the sample data: {counts['organizations']} organizations, "
        f"{counts['contacts']} contacts, {counts['deals']} deals, {counts['activities']} activities."
    )
