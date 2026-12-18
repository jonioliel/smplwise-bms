"""TENANTS-DEMO-2730: the Tenant Relations data of demo mode (services/demo_mode.py calls `seed` from its own `_seed`).

Only on the separate demo file, so "the demo data resets with the demo" is the demo file's own life: it is deleted when the demo stops,
expires or the process restarts. Nothing here touches the real database.

What a demo holds: three buildings (the demo site's main building and two more) with floors and units, residents with a phone number of
the fictional test range only (`model.TEST_PHONE_PREFIX`; no real number can be typed in a demo either - `store` refuses it), a few
inquiries with replies, payment requests with paid / reported / unpaid rows, and sent messages that reached the in-app inbox only.
Hebrew and English: residents, messages and inquiries are written in both languages (`lang` of the card follows its name).

Nothing goes out: no card is paired, no message or request has a WhatsApp state, no payment request carries a link, and while the handle
is in demo mode `wa.send_message` / `wa.send_code` end `not_sent` before any sender is reached.

The seed goes through the module's own writers (`store`, `structure`, `payments`) where they exist, so every row is one the product itself
would have made (keyed phone hash, activity log, revisions); the inquiry thread and the sent messages have no operator-side writer (the
residents' gate writes them) and are inserted directly. Every name says it is an example; nothing is random, so a demo is the same each time."""
from __future__ import annotations

import datetime as dt
import json
import sqlite3
from typing import Any

from ...db import new_id, set_setting
from ..timeutil import iso_utc
from . import payments, store, structure
from .activity import SYSTEM
from .model import MODULE_KEY, TEST_PHONE_PREFIX

# (building name, floor names) of the two buildings added to the demo site; the main building keeps its own floors
_EXTRA_BUILDINGS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("בניין צפון (לדוגמה)", ("צפון - קומה 1", "צפון - קומה 2", "צפון - קומה 3")),  # floor names are unique in the whole demo tree (the camera room editor groups by name)
    ("South Building (example)", ("South - Floor 1", "South - Floor 2")),
)
_UNIT_KIND = {"residential": "apartment", "office": "office", "retail": "shop"}
_UNITS_PER_FLOOR = 3
_NAMES: tuple[tuple[str, str], ...] = (  # (name, language)
    ("דנה לדוגמה", "he"), ("Alex Example", "en"), ("יוסי לדוגמה", "he"), ("Maya Sample", "en"), ("נועה לדוגמה", "he"),
    ("Daniel Demo", "en"), ("רונית לדוגמה", "he"), ("Sam Placeholder", "en"), ("אבי לדוגמה", "he"), ("Lior Example", "he"),
    ("Tamar Sample", "en"), ("משה לדוגמה", "he"), ("Kim Demo", "en"), ("שירה לדוגמה", "he"), ("Omer Example", "he"),
)
_CHARGES: tuple[tuple[str, int, str, int], ...] = (  # (title, amount in agorot, recurrence, due in days from now)
    ("ועד בית - חודשי", 25000, "monthly", -12),
    ("Roof repair share", 150000, "once", 9),
    ("תחזוקת מעלית", 4000, "monthly", 14),
)
_INQUIRIES: tuple[tuple[str, str, str, str, str], ...] = (  # (subject, state, addressed to, first message, reply)
    ("נזילה בחדר המדרגות", "new", "management", "יש נזילה ליד הדלת בקומה השנייה.", ""),
    ("Broken light in the lobby", "open", "management", "The lobby light has been out for two days.", ""),
    ("שאלה על אסיפת הדיירים", "answered", "committee", "מתי תתקיים האסיפה הבאה?", "האסיפה הבאה תתקיים בתחילת החודש הבא. תודה על הפנייה."),
    ("Parking spot question", "answered", "committee", "Can I swap my parking spot with a neighbour?", "Yes - please send the neighbour's unit number to the committee."),
    ("תיקון שער החניון", "closed", "management", "השער נתקע בבוקר.", "השער תוקן. תודה."),
)
_MESSAGES: tuple[tuple[str, str, str], ...] = (  # (title, body, urgency)
    ("עבודות בגג", "ביום ראשון הקרוב יתבצעו עבודות איטום בגג. ייתכן רעש בין 9:00 ל-14:00.", "normal"),
    ("Water shut-off tomorrow", "Water will be off between 10:00 and 12:00 for pipe maintenance.", "urgent"),
    ("שעות פעילות הלובי", "הלובי פתוח מ-7:00 עד 22:00. הודעה זו נוצרה לדוגמה.", "normal"),
)


def _stamp(now: dt.datetime, **delta: float) -> str:
    return iso_utc(now + dt.timedelta(**delta))


def _phone(n: int) -> str:
    """The n-th number of the test range: `TEST_PHONE_PREFIX` + 01 + two digits (100 numbers)."""
    return f"+{TEST_PHONE_PREFIX}01{n % 100:02d}"


def _extra_buildings(conn: sqlite3.Connection, site_id: str, stamp: str) -> None:
    for i, (name, floors) in enumerate(_EXTRA_BUILDINGS, start=1):
        bid = f"demo-tenants-bld-{i}"
        conn.execute("INSERT OR IGNORE INTO buildings(id, site_id, name, sort_order, created_at, updated_at) VALUES (?,?,?,?,?,?)", (bid, site_id, name, i, stamp, stamp))
        for level, floor_name in enumerate(floors, start=1):
            conn.execute("INSERT OR IGNORE INTO floors(id, building_id, name, level, sort_order, created_at, updated_at) VALUES (?,?,?,?,?,?,?)",
                         (f"demo-tenants-floor-{i}-{level}", bid, floor_name, level, level, stamp, stamp))


def seed(conn: sqlite3.Connection, dataset: str, now: dt.datetime) -> None:
    """Fill the module on the (empty-of-tenants) demo file `conn`. A second call finds the units there and changes nothing."""
    set_setting(conn, MODULE_KEY, "true")  # the module's own switch, on the demo file only
    if conn.execute("SELECT 1 FROM tenant_units LIMIT 1").fetchone():
        return
    site = conn.execute("SELECT id FROM sites ORDER BY created_at, id LIMIT 1").fetchone()
    if site is None:
        return
    stamp = iso_utc(now)
    _extra_buildings(conn, site[0], stamp)
    kind = _UNIT_KIND.get(dataset, "apartment")
    buildings = [r[0] for r in conn.execute("SELECT id FROM buildings WHERE site_id = ? AND deleted_at IS NULL ORDER BY sort_order, id", (site[0],))]
    cards: list[dict[str, Any]] = []
    n = 0
    for bid in buildings:
        floors = [r[0] for r in conn.execute("SELECT id FROM floors WHERE building_id = ? AND deleted_at IS NULL ORDER BY level, id", (bid,))]
        for fi, fid in enumerate(floors, start=1):
            for ui in range(1, _UNITS_PER_FLOOR + 1):
                label = f"{fi}{ui:02d}"
                last = fi == len(floors) and ui == _UNITS_PER_FLOOR
                unit = structure.add_unit(conn, floor_id=fid, label=label, kind="vacant" if last else kind, actor=SYSTEM)
                if last:
                    continue  # one vacant unit per building
                name, lang = _NAMES[n % len(_NAMES)]
                role = "committee_chair" if (ui == 1 and fi == 1) else "committee_treasurer" if (ui == 2 and fi == 1) else "owner" if ui == 3 else "tenant"
                card = store.create_card(conn, unit_id=unit["id"], actor=SYSTEM, fields={
                    "name": name, "role": role, "phone": _phone(n), "lang": lang, "wa_consent": "yes" if n % 3 else "unknown",
                    "note": "Demo resident" if lang == "en" else "דייר לדוגמה"})
                cards.append(card)
                n += 1
    _inquiries(conn, cards, now)
    _messages(conn, cards, now)
    _charges(conn, buildings, cards, now)


def _inquiries(conn: sqlite3.Connection, cards: list[dict[str, Any]], now: dt.datetime) -> None:
    for i, (subject, state, to, first, reply) in enumerate(_INQUIRIES):
        card = cards[(i * 3) % len(cards)]
        iid, made = new_id(), _stamp(now, days=-(6 - i), hours=-2)
        answered = bool(reply)
        conn.execute(
            "INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, created_at, updated_at, opened_at, opened_by, "
            "last_resident_at, last_user_at, replies, replies_seen, closed_at, closed_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (iid, card["id"], card["unit_id"], card["building_id"], to, subject, state, made, made if state == "new" else _stamp(now, days=-(5 - i)),
             None if state == "new" else made, None if state == "new" else "demo", made, _stamp(now, days=-(5 - i)) if answered else None,
             1 if answered else 0, 1 if answered else 0, _stamp(now, days=-1) if state == "closed" else None, "demo" if state == "closed" else None))
        conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, author_ref, author_name, body, created_at) VALUES (?,?,?,?,?,?,?)",
                     (new_id(), iid, "resident", "demo-device", card["name"], first, made))
        if answered:
            conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, author_ref, author_name, body, created_at) VALUES (?,?,?,?,?,?,?)",
                         (new_id(), iid, "user", "demo", "Management", reply, _stamp(now, days=-(5 - i))))


def _messages(conn: sqlite3.Connection, cards: list[dict[str, Any]], now: dt.datetime) -> None:
    by_building: dict[str, list[dict[str, Any]]] = {}
    for c in cards:
        by_building.setdefault(c["building_id"], []).append(c)
    for i, (title, body, urgency) in enumerate(_MESSAGES):
        bid = list(by_building)[i % len(by_building)]
        people = by_building[bid]
        mid, sent = new_id(), _stamp(now, days=-(4 - i))
        conn.execute(
            "INSERT INTO tenant_messages(id, building_id, title, body, urgency, audience_json, channels_json, author_id, state, people, in_app, "
            "by_whatsapp, on_board, created_at, sent_at, updated_at) VALUES (?,?,?,?,?,?,?,?,'sent',?,?,0,0,?,?,?)",
            (mid, bid, title, body, urgency, "{}", json.dumps({"app": True, "board": False, "whatsapp": False}), "demo", len(people), len(people), sent, sent, sent))
        for j, c in enumerate(people):  # the in-app inbox only; a third of the people have read it
            conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach, read_at) VALUES (?,?,?,?,?,'app',?)",
                         (new_id(), mid, c["id"], c["unit_id"], bid, _stamp(now, days=-(4 - i), hours=1) if j % 3 == 0 else None))


def _charges(conn: sqlite3.Connection, buildings: list[str], cards: list[dict[str, Any]], now: dt.datetime) -> None:
    today = now.date()
    bid = buildings[0]
    for title, amount, recurrence, days in _CHARGES:
        charge = payments.create_charge(conn, bid, {"title": title, "amount_minor": amount, "currency": "ILS", "recurrence": recurrence,
                                                    "due_date": (today + dt.timedelta(days=days)).isoformat(), "audience": {}}, SYSTEM, today.isoformat())
        rows = payments.unit_rows(conn, charge["id"], payments.latest_period(conn, charge))
        for k, row in enumerate(rows):
            if k % 3 == 0:
                payments.mark(conn, charge, row["unit_id"], row["period"], "paid", revision=row["revision"], means="transfer", reference=f"demo-{k:03d}",
                              actor=SYSTEM, on=today.isoformat())
            elif k % 3 == 1:  # "I paid" reported by a resident of the unit, waiting for the treasurer
                holder = next((c for c in cards if c["unit_id"] == row["unit_id"]), None)
                if holder is None:
                    continue
                at = _stamp(now, hours=-5)
                conn.execute("UPDATE tenant_charge_units SET state = 'reported', reported_at = ?, means = 'transfer', updated_at = ?, revision = revision + 1 WHERE id = ?",
                             (at, at, row["id"]))
                conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, means, reported_at, note) VALUES (?,?,?,?,?,?)",
                             (new_id(), row["id"], holder["id"], "transfer", at, ""))
