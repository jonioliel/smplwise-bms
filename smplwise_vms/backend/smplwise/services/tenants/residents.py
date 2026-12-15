"""TENANTS-RESIDENTS-2690: the reads of the residents screen that the core does not answer (CR-TENANTS-2690 sections 8.1, 12, 13 "Cards").

* `overview(conn, viewer, building)`: the residents picture of one building - per unit how its current residents can be reached
  (`app` = a paired phone, `wa` = WhatsApp only: a number with consent and no paired phone, `none` = neither, `empty` = no current
  resident), the live and former residents, how many distinct numbers the unit holds (the same count the core's per-apartment limit
  checks), the counts of the screen and the building's effective limits X and Y.
* `search(conn, viewer, building, ...)`: one paged list of the building's cards, filtered by a search text, floor, unit, role, channel,
  consent and status (current residents by default; `former` = removed tombstones, purged ones included, and cards whose "lives
  until" date has passed; `all`).

Rules held here:
* the building decides: only rows of the asked building, never of another one (the router checks `tenants.view` on it first);
* a list never carries a full number - the router draws a live card with the core's own card view (`phone_masked` per the committee
  settings) and a former card without any number;
* a search finds a number only as a WHOLE number (normalised, compared by its keyed hash) and only for a caller who sees numbers on the
  building; partial digits never match, so a search cannot uncover a masked number digit by digit;
* reads only: nothing is written (a list is not a reveal);
* the paired-phone count comes from the core's device-counter registry (0 until the gate row registers its counter).
"Today" is the installation's local date (CR section 5.1: "lives from / until" are local calendar dates)."""
from __future__ import annotations

import datetime as dt
import re
import sqlite3
from typing import Any

from ..timeutil import site_zone
from . import store
from .access import Viewer
from .model import CARD_ROLES, COMMITTEE, COMMITTEE_ROLES, MANAGE, FieldInvalid, clean_text, normalise_phone
from .registry import device_counts

STATUS_FILTERS: tuple[str, ...] = ("current", "former", "all")
CHANNELS: tuple[str, ...] = ("app", "wa", "none")
ROLE_FILTERS: tuple[str, ...] = (*CARD_ROLES, "committee_any")
Q_MAX = 80
LIMIT_DEFAULT = 20
LIMIT_MAX = 100
_PHONE_LIKE = re.compile(r"^\+?\d{9,15}$")
_PHONE_SEP = re.compile(r"[\s\-.()‎‏]")
_NATURAL = re.compile(r"\d+|\D+")

_CARDS_SQL = (
    "SELECT c.*, u.label AS unit_label, u.sort_order AS unit_sort, u.floor_id AS floor_id, u.kind AS unit_kind, f.name AS floor_name, "
    "f.level AS floor_level, f.sort_order AS floor_sort, f.building_id AS building_id FROM tenant_cards c "
    "JOIN tenant_units u ON u.id = c.unit_id JOIN floors f ON f.id = u.floor_id "
    "WHERE f.building_id = ? AND f.deleted_at IS NULL AND u.deleted_at IS NULL")


def today(conn: sqlite3.Connection) -> str:
    """The installation's local calendar date, `YYYY-MM-DD`."""
    return dt.datetime.now(site_zone(conn)).date().isoformat()


def status_of(card: dict[str, Any], on: str) -> str:
    """`former` (removed, or "lives until" before today), `incoming` ("lives from" after today), `leaving` (a "lives until" date that
    has not passed), else `current`."""
    if card["removed_at"]:
        return "former"
    until, since = card["lives_until"], card["lives_from"]
    if until and until < on:
        return "former"
    if since and since > on:
        return "incoming"
    if until:
        return "leaving"
    return "current"


def channel_of(card: dict[str, Any], devices: int) -> str:
    """How the card is reached: `app` with a paired phone, `wa` with a number and WhatsApp consent, else `none` (a removed card: none)."""
    if card["removed_at"]:
        return "none"
    if devices > 0:
        return "app"
    if card["phone"] and card["wa_consent"] == "yes":
        return "wa"
    return "none"


def natural_key(label: str) -> list[tuple[int, Any]]:
    """"2א" < "5" < "12": digit runs compare as numbers."""
    return [(0, int(t)) if t.isdigit() else (1, t.casefold()) for t in _NATURAL.findall(label or "")]


def _order(c: dict[str, Any]) -> tuple[Any, ...]:
    # the top floor first (the building picture reads from the roof down), then the unit's order and its label, then the card's age
    return (-int(c["floor_level"] or 0), c["floor_sort"] or 0, c["unit_sort"] or 0, natural_key(c["unit_label"]), c["created_at"], c["id"])


def _building_cards(conn: sqlite3.Connection, building_id: str, *, removed: bool) -> list[dict[str, Any]]:
    sql = _CARDS_SQL + ("" if removed else " AND c.removed_at IS NULL")
    return [dict(r) for r in conn.execute(sql, (building_id,))]


def phone_query(q: str) -> str | None:
    """The search text as a whole number in international digits, or None when it does not look like one (9-15 digits, a leading '+'
    allowed, separators ignored). Fewer digits are not a number: they match nothing as a number."""
    s = _PHONE_SEP.sub("", q)
    if not _PHONE_LIKE.match(s):
        return None
    try:
        return normalise_phone(q) or None
    except FieldInvalid:
        return None


# ---------------------------------------------------------------- the residents picture

def overview(conn: sqlite3.Connection, v: Viewer, building_id: str) -> dict[str, Any]:
    on = today(conn)
    s = store.structure(conn, building_id)
    units = [u for f in s["floors"] for u in f["units"]]
    all_cards = _building_cards(conn, building_id, removed=True)
    live = [c for c in all_cards if not c["removed_at"]]
    devices = device_counts(conn, [c["id"] for c in live])
    per: dict[str, dict[str, Any]] = {u["id"]: {"current": [], "keys": set(), "former": 0} for u in units}
    counts = {"units": len(units), "cards": 0, "app": 0, "wa": 0, "none": 0, "link_sent": 0, "former": 0}
    for c in all_cards:
        slot = per.get(c["unit_id"])
        if slot is None:
            continue
        if not c["removed_at"] and c["phone_key"]:
            slot["keys"].add(c["phone_key"])  # the core's per-apartment limit counts every live card's number
        if status_of(c, on) == "former":
            slot["former"] += 1
            counts["former"] += 1
            continue
        channel = channel_of(c, devices.get(c["id"], 0))
        slot["current"].append(channel)
        counts["cards"] += 1
        counts[channel] += 1
        if channel != "app" and c["link_sent_at"]:
            counts["link_sent"] += 1
    out_units = []
    for u in units:
        slot = per[u["id"]]
        cur = slot["current"]
        reach = "app" if "app" in cur else "wa" if "wa" in cur else "none" if cur else "empty"
        out_units.append({"id": u["id"], "reach": reach, "cards": len(cur), "phones": len(slot["keys"]), "former": slot["former"]})
    return {"building_id": building_id,
            "limits": {"phones_per_unit": int(v.setting("pairing.phones_per_unit", building_id)),
                       "devices_per_phone": int(v.setting("pairing.devices_per_phone", building_id))},
            "sees_phones": v.sees_phones(building_id), "can_manage": v.holds(MANAGE, building_id), "committee": v.holds(COMMITTEE, building_id),
            "counts": counts, "units": out_units}


# ---------------------------------------------------------------- the list

def search(conn: sqlite3.Connection, v: Viewer, building_id: str, *, q: str = "", floor_id: str | None = None, unit_id: str | None = None,
           role: str | None = None, channel: str | None = None, consent: str | None = None, status: str = "current", offset: int = 0,
           limit: int = LIMIT_DEFAULT) -> dict[str, Any]:
    """{total, offset, limit, rows: [(card row, devices, status, channel)]} - the router draws each row."""
    on = today(conn)
    rows = _building_cards(conn, building_id, removed=status != "current")
    devices = device_counts(conn, [c["id"] for c in rows if not c["removed_at"]])
    text = clean_text(q or "", "q", max_len=Q_MAX)
    digits = phone_query(text) if text else None
    key = ""
    if digits:
        key = store.phone_key(conn, digits) if v.sees_phones(building_id) else ""
    needle = text.casefold()
    picked: list[tuple[dict[str, Any], int, str, str]] = []
    for c in rows:
        st = status_of(c, on)
        if (status == "current" and st == "former") or (status == "former" and st != "former"):
            continue
        n = devices.get(c["id"], 0)
        ch = channel_of(c, n)
        if floor_id and c["floor_id"] != floor_id:
            continue
        if unit_id and c["unit_id"] != unit_id:
            continue
        if role and not (c["role"] in COMMITTEE_ROLES if role == "committee_any" else c["role"] == role):
            continue
        if channel and ch != channel:
            continue
        if consent and c["wa_consent"] != consent:
            continue
        if text:
            if digits:
                if not key or c["removed_at"] or c["phone_key"] != key:
                    continue
            else:
                name = "" if c["purged_at"] else (c["name"] or "")
                if needle not in name.casefold() and (c["unit_label"] or "").casefold() != needle:
                    continue
        picked.append((c, n, st, ch))
    picked.sort(key=lambda t: _order(t[0]))
    return {"total": len(picked), "offset": offset, "limit": limit, "rows": picked[offset:offset + limit]}
