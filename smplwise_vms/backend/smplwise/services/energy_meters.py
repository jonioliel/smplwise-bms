"""CR-023 P1: the electricity meter registry (main DB `energy_meters`, `energy_meter_epochs`) and the meter validation
(CR-023 section 5: kWh versus kW).

A meter is an entity of the system infrastructure that reports a cumulative energy counter. Validation reads the state
mirror (`ha_entities`, kept by services/ha_sync.py) - it never calls the infrastructure. Accepted units: kWh, Wh, MWh
(converted to Wh by `unit_factor`); power units (W, kW...) and instantaneous sensors are refused with the operator
messages of the CR. The same check runs on the server when a meter is saved, so a client cannot register a non-energy
sensor by crafting a request. Messages never name the platform (copy rule)."""
from __future__ import annotations

import json
import re
import sqlite3
from dataclasses import dataclass
from typing import Any

from ..db import new_id, now_iso
from ..errors import ApiError, conflict, not_found
from .natural_name import by_name, name_key
from .timeutil import iso_from_epoch_or_none

UNITS = {"kwh": ("kWh", 1000), "wh": ("Wh", 1), "mwh": ("MWh", 1_000_000)}
POWER_UNITS = {"w", "kw", "mw", "gw", "va", "kva", "var", "kvar"}
REJECTED_CLASSES = {"power", "apparent_power", "reactive_power", "current", "voltage", "energy_storage", "gas", "water", "monetary"}
RETURNED_RE = re.compile(r"(returned|export|injected|feed_?in|to_grid)", re.I)
NOT_NUMERIC_STATES = {None, "", "unavailable", "unknown", "none"}

MSG = {
    "domain_rejected": "אפשר לבחור רק חיישן שמודד צריכת חשמל מצטברת.",
    "power_unit": "החיישן מודד הספק רגעי (קילוואט), לא צריכה מצטברת. לחשבון חשמל צריך מונה שמציג קוט״ש.",
    "unit_rejected": "יחידת המידה היא {unit}. אפשר לבחור רק מונה שמודד קוט״ש, וואט־שעה או מגוואט־שעה.",
    "unit_missing": "לחיישן אין יחידת מידה. אפשר לבחור רק מונה שמודד קוט״ש, וואט־שעה או מגוואט־שעה.",
    "device_class_rejected": "החיישן אינו מונה צריכת חשמל. בחרו מונה שמציג קוט״ש.",
    "measurement": "החיישן מציג ערך רגעי ולא מונה מצטבר. בחרו מונה צריכה.",
    "state_not_numeric": "החיישן אינו מציג מספר. בחרו מונה שמציג קוט״ש.",
    "state_negative": "המונה מציג ערך שלילי. בחרו מונה צריכה.",
    "returned_energy": "מונה של אנרגיה מוחזרת לרשת. לא נתמך בחשבון צריכה.",
    "warn_total": "המונה מתאפס כל יום. מתאים, אבל מונה מצטבר עדיף.",
    "warn_no_device_class": "סוג החיישן לא מוגדר; היחידה מתאימה.",
    "warn_unavailable": "המונה לא מדווח כרגע. אפשר לשמור; הוא יוצג כלא מדווח עד שיחזור.",
    "warn_same_device": "כבר נבחר מונה מאותו מכשיר. ודאו שהצריכה לא תיספר פעמיים.",
    "ok": "",
}


@dataclass(frozen=True)
class Verdict:
    verdict: str          # ok | warning | rejected
    code: str
    message: str
    unit: str | None      # canonical unit when accepted
    unit_factor: int | None


def _attrs(row: Any) -> dict[str, Any]:
    try:
        a = json.loads(row["attributes_json"] or "{}")
    except (ValueError, TypeError, KeyError, IndexError):
        return {}
    return a if isinstance(a, dict) else {}


def unit_of(unit: str | None) -> tuple[str, int] | None:
    """(canonical unit, Wh per unit) of an energy unit in any letter case. METERS-EASY-CONNECT-2780: a milliwatt-hour (`mWh`, a battery
    gauge) is not a megawatt-hour, although the two differ only by the case of a letter."""
    text = (unit or "").strip()
    return None if text.startswith("mW") else UNITS.get(text.lower())


def _returned(row: Any) -> bool:
    """A counter of energy given back to the grid. METERS-EASY-CONNECT-2780: a unique id that says the direction decides
    (`...:energy_import` / `...:energy_export`); without one the names do."""
    uid = str(row["unique_id"] or "") if "unique_id" in row.keys() else ""
    if uid.endswith((":energy_import", ":energy_export")):
        return uid.endswith("export")
    return bool(RETURNED_RE.search(row["entity_id"] or "") or RETURNED_RE.search(str(row["name"] or "")))


def judge(row: Any, *, same_device_meter: bool = False) -> Verdict:
    """The validation verdict of one mirror row (CR-023 section 5)."""
    domain = (row["domain"] or "").lower()
    unit_raw = (row["unit"] or "").strip()
    unit = unit_raw.lower()
    dclass = (row["device_class"] or "").lower() or None
    attrs = _attrs(row)
    sclass = str(attrs.get("state_class") or "").lower() or None

    def rej(code: str) -> Verdict:
        return Verdict("rejected", code, MSG[code].format(unit=unit_raw or "-"), None, None)

    if domain != "sensor":
        return rej("domain_rejected")
    if unit in POWER_UNITS or dclass in {"power", "apparent_power"}:
        return rej("power_unit")
    if _returned(row):
        return rej("returned_energy")
    if not unit:
        return rej("unit_missing")
    if unit_of(unit_raw) is None:
        return rej("unit_rejected")
    if dclass in REJECTED_CLASSES:
        return rej("device_class_rejected")
    if sclass == "measurement":
        return rej("measurement")
    canon, factor = UNITS[unit]
    state = row["state"]
    warn: str | None = None
    if state is None or str(state).strip().lower() in NOT_NUMERIC_STATES:
        warn = "warn_unavailable"
    else:
        try:
            v = float(state)
        except (TypeError, ValueError):
            return rej("state_not_numeric")
        if v != v or v in (float("inf"), float("-inf")):
            return rej("state_not_numeric")
        if v < 0:
            return rej("state_negative")
    if warn is None and sclass == "total":
        warn = "warn_total"
    if warn is None and dclass is None:
        warn = "warn_no_device_class"
    if warn is None and same_device_meter:
        warn = "warn_same_device"
    if warn:
        return Verdict("warning", warn, MSG[warn], canon, factor)
    return Verdict("ok", "ok", "", canon, factor)


def numeric_wh(state: Any, factor: int, ratio: float = 1.0) -> int | None:
    """The counter value in Wh, or None when the state is not a usable number (unavailable, text, negative, NaN). `ratio`: the
    transformer ratio of a meter that counts on the secondary side."""
    if state is None:
        return None
    text = str(state).strip()
    if text.lower() in NOT_NUMERIC_STATES:
        return None
    try:
        v = float(text)
    except ValueError:
        return None
    if v != v or v < 0 or v in (float("inf"),):
        return None
    return int(round(v * factor * ratio))


# ---------------------------------------------------------------- candidates

# The device's name as the platform shows it: the user's own name when set, else the device's own (same rule as media_store / automation_scope).
DEVICE_NAME_SQL = "COALESCE(NULLIF(d.name_by_user, ''), NULLIF(d.name, ''))"

def candidates(conn: sqlite3.Connection, q: str | None, area_id: str | None, include_rejected: bool, limit: int) -> list[dict[str, Any]]:
    """Mirror sensors that could be meters, with their verdict. Searched by name (and entity id); energy-like sensors
    first. Names and the verdict only - never raw attributes."""
    where = ["e.removed_at IS NULL", "e.disabled = 0", "e.domain = 'sensor'"]
    args: list[Any] = []
    if q:
        where.append("(e.name LIKE ? OR e.original_name LIKE ? OR e.entity_id LIKE ? OR d.name LIKE ? OR d.name_by_user LIKE ?)")
        like = f"%{q.strip()}%"
        args += [like, like, like, like, like]
    if area_id:
        where.append("e.area_id = ?")
        args.append(area_id)
    rows = conn.execute(
        f"""SELECT e.entity_id, e.unique_id, e.name, e.original_name, e.domain, e.device_class, e.unit, e.state, e.attributes_json, e.area_id, e.area_name, e.device_id,
                   e.ha_floor_id, e.ha_floor_name, {DEVICE_NAME_SQL} AS device_name,
                   CASE WHEN lower(COALESCE(e.unit, '')) IN ('kwh', 'wh', 'mwh') THEN 0 WHEN e.device_class = 'energy' THEN 1 ELSE 2 END AS likely
            FROM ha_entities e LEFT JOIN ha_devices d ON d.device_id = e.device_id AND d.removed_at IS NULL
            WHERE {' AND '.join(where)}""",
        args,
    ).fetchall()
    rows = sorted(rows, key=lambda r: (r["likely"], name_key(r["name"]), r["entity_id"]))[:max(limit * 4, limit)]
    live = {r["source_ref"]: r["id"] for r in conn.execute("SELECT id, source_ref FROM energy_meters WHERE status <> 'retired'").fetchall()}
    devices = _live_devices(conn)
    out: list[dict[str, Any]] = []
    for r in rows:
        v = judge(r, same_device_meter=bool(r["device_id"]) and r["device_id"] in devices and r["entity_id"] not in live)
        if v.verdict == "rejected" and not include_rejected:
            continue
        attrs = _attrs(r)
        out.append({
            "ref": r["entity_id"], "name": r["name"] or r["original_name"] or r["entity_id"], "device_id": r["device_id"] or None, "device_name": r["device_name"],
            "entity_name": r["name"] or r["original_name"] or None, "area_id": r["area_id"], "area_name": r["area_name"],
            "floor_id": r["ha_floor_id"], "floor_name": r["ha_floor_name"],
            "unit": r["unit"], "device_class": r["device_class"], "state_class": attrs.get("state_class"), "state": r["state"],
            "verdict": v.verdict, "code": v.code, "message": v.message, "already_meter_id": live.get(r["entity_id"]),
        })
        if len(out) >= limit:
            break
    return out


def _live_devices(conn: sqlite3.Connection) -> set[str]:
    return {r[0] for r in conn.execute(
        "SELECT e.device_id FROM energy_meters m JOIN ha_entities e ON e.entity_id = m.source_ref WHERE m.status <> 'retired' AND e.device_id IS NOT NULL").fetchall()}


# ---------------------------------------------------------------- registry

COLUMNS = ("m.id, m.source_kind, m.source_ref, m.display_name, m.unit, m.unit_factor, m.area_id, m.status, m.status_reason, m.max_kw, m.measured_kw, m.measured_at, m.revision, m.created_at, m.created_by, m.updated_at, m.retired_at, "
           "m.ratio, m.is_main, m.floor_id AS place_floor_id, m.unit_id AS place_unit_id, "  # METERS-EASY-CONNECT-2780 (0261)
           "m.stale_after_minutes")  # METER-SETTINGS-2790
AREA_SQL = f"""SELECT {COLUMNS}, e.device_id AS device_id, {DEVICE_NAME_SQL} AS device_name, COALESCE(e.name, e.original_name) AS entity_name,
                      COALESCE(a.name, e.area_name) AS area_name, COALESCE(m.area_id, e.area_id) AS eff_area_id,
                      CASE WHEN a.area_id IS NOT NULL THEN a.floor_id ELSE e.ha_floor_id END AS floor_id,
                      CASE WHEN a.area_id IS NOT NULL THEN f.name ELSE e.ha_floor_name END AS floor_name
               FROM energy_meters m LEFT JOIN ha_entities e ON e.entity_id = m.source_ref
               LEFT JOIN ha_devices d ON d.device_id = e.device_id AND d.removed_at IS NULL
               LEFT JOIN ha_areas a ON a.area_id = COALESCE(m.area_id, e.area_id)
               LEFT JOIN ha_floors f ON f.floor_id = a.floor_id"""


def silent_minutes(row: sqlite3.Row | None, general: int) -> int:
    """How long this meter may be quiet until it is not reporting: its own time, or the one of all the meters (METER-SETTINGS-2790)."""
    own = row["stale_after_minutes"] if row is not None else None
    return general if own is None else int(own)


def get(conn: sqlite3.Connection, meter_id: str) -> sqlite3.Row | None:
    return conn.execute(f"{AREA_SQL} WHERE m.id = ?", (meter_id,)).fetchone()


def list_rows(conn: sqlite3.Connection, include_retired: bool = False) -> list[sqlite3.Row]:
    where = "" if include_retired else " WHERE m.status <> 'retired'"
    return by_name(conn.execute(f"{AREA_SQL}{where}").fetchall())


def require(conn: sqlite3.Connection, meter_id: str) -> sqlite3.Row:
    row = get(conn, meter_id)
    if row is None:
        raise not_found("המונה לא נמצא.")
    return row


def _mirror(conn: sqlite3.Connection, ref: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM ha_entities WHERE entity_id = ? AND removed_at IS NULL", (ref,)).fetchone()


def shown_wh(conn: sqlite3.Connection, ref: str) -> int | None:
    """What a source shows now, in Wh as the meter itself counts them (no transformer ratio); None when there is no usable number."""
    row = _mirror(conn, ref)
    factor = None if row is None else judge(row).unit_factor
    return None if row is None or factor is None else numeric_wh(row["state"], factor)


def _check_source(conn: sqlite3.Connection, ref: str, *, ignore_meter: str | None = None) -> Verdict:
    row = _mirror(conn, ref)
    if row is None:
        raise ApiError(422, "meter_unit_rejected", "החיישן לא נמצא בתשתית המערכת.", details={"code": "source_missing"})
    dup = conn.execute("SELECT id FROM energy_meters WHERE source_ref = ? AND status <> 'retired' AND id IS NOT ?", (ref, ignore_meter)).fetchone()
    if dup:
        raise conflict("meter_duplicate", "החיישן כבר רשום כמונה.", meter_id=dup["id"])
    v = judge(row)
    if v.verdict == "rejected":
        raise ApiError(422, "meter_unit_rejected", v.message, details={"code": v.code})
    return v


NAME_TAKEN_MESSAGE = "קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם"


def check_name_free(conn: sqlite3.Connection, name: str, exclude_id: str | None = None) -> None:
    """A meter name must be unique among the meters that are not retired (active and paused ones count) and the virtual meters; trimmed, case-insensitive.
    Only the NEW name is checked: duplicates that already exist in the data never break a read or another edit."""
    key = name.strip().casefold()
    for r in conn.execute("SELECT id, display_name FROM energy_meters WHERE status != 'retired'").fetchall():
        if r["id"] != exclude_id and (r["display_name"] or "").strip().casefold() == key:
            raise conflict("meter_name_taken", NAME_TAKEN_MESSAGE, fields=["display_name"])
    if " ".join(key.split()) in {" ".join(r["name"].split()).casefold() for r in conn.execute("SELECT name FROM energy_virtual_meters").fetchall()}:
        raise conflict("meter_name_taken", NAME_TAKEN_MESSAGE, fields=["display_name"])


def create(conn: sqlite3.Connection, *, source_ref: str, display_name: str | None, area_id: str | None, max_kw: float | None, actor: str | None,
           ratio: float = 1.0, is_main: bool = False, floor_id: str | None = None, unit_id: str | None = None) -> tuple[str, Verdict]:
    v = _check_source(conn, source_ref)
    row = _mirror(conn, source_ref)
    name = (display_name or "").strip() or (row["name"] if row is not None else "") or source_ref
    name = name[:120]
    check_name_free(conn, name)
    mid, now = new_id(), now_iso()
    conn.execute(
        """INSERT INTO energy_meters(id, source_kind, source_ref, display_name, unit, unit_factor, area_id, status, max_kw, revision, created_at, created_by, updated_at,
                                     ratio, is_main, floor_id, unit_id)
           VALUES (?, 'ha_entity', ?, ?, ?, ?, ?, 'active', ?, 1, ?, ?, ?, ?, ?, ?, ?)""",
        (mid, source_ref, name[:120], v.unit, v.unit_factor, area_id, float(max_kw) if max_kw else 100.0, now, actor, now, float(ratio), int(is_main), floor_id, unit_id),
    )
    conn.execute("INSERT INTO energy_meter_epochs(id, meter_id, started_at, reason, source_ref, created_by, created_at) VALUES (?, ?, ?, 'first', ?, ?, ?)",
                 (new_id(), mid, now, source_ref, actor, now))
    return mid, v


def _check_revision(row: sqlite3.Row, revision: int) -> None:
    if row["revision"] != revision:
        raise conflict("revision_conflict", "המונה השתנה בינתיים. רעננו ונסו שוב.", current_revision=row["revision"])


def update(conn: sqlite3.Connection, meter_id: str, revision: int, fields: dict[str, Any]) -> list[str]:
    row = require(conn, meter_id)
    _check_revision(row, revision)
    if row["status"] == "retired":
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    sets: list[str] = []
    args: list[Any] = []
    changed: list[str] = []
    if "display_name" in fields and fields["display_name"] is not None:
        name = str(fields["display_name"]).strip()
        if not name:
            raise ApiError(422, "validation", "שם המונה חסר.", details={"fields": ["display_name"]})
        if name[:120].casefold() != (row["display_name"] or "").strip().casefold():  # an unchanged name never trips over an old duplicate
            check_name_free(conn, name[:120], meter_id)
        sets.append("display_name = ?"); args.append(name[:120]); changed.append("display_name")
    if "area_id" in fields:
        sets.append("area_id = ?"); args.append(fields["area_id"] or None); changed.append("area_id")
    if "max_kw" in fields and fields["max_kw"] is not None:
        sets.append("max_kw = ?"); args.append(float(fields["max_kw"])); changed.append("max_kw")
        sets += ["measured_kw = NULL", "measured_at = NULL"]  # METER-LEVEL-MEMORY-2800: a person decided, and what is measured from now on is asked again
    if "stale_after_minutes" in fields and fields["stale_after_minutes"] != row["stale_after_minutes"]:  # null = as all the meters
        sets.append("stale_after_minutes = ?"); args.append(fields["stale_after_minutes"]); changed.append("stale_after_minutes")
    if "is_main" in fields and fields["is_main"] is not None and bool(fields["is_main"]) != bool(row["is_main"]):
        sets.append("is_main = ?"); args.append(int(fields["is_main"])); changed.append("is_main")
    if "floor_id" in fields and (fields["floor_id"], fields["unit_id"]) != (row["place_floor_id"], row["place_unit_id"]):  # the two together (meter_places.patch)
        sets.append("floor_id = ?"); args.append(fields["floor_id"])
        sets.append("unit_id = ?"); args.append(fields["unit_id"]); changed.append("place")
    if "status" in fields and fields["status"] is not None and fields["status"] != row["status"]:
        status = fields["status"]
        if status == "active":
            row_m = _mirror(conn, row["source_ref"])
            if row_m is not None and (row_m["unit"] or "").strip().lower() != row["unit"].lower():
                raise ApiError(422, "meter_unit_rejected", "יחידת המדידה של המונה השתנתה. אי אפשר להפעיל אותו מחדש; החליפו מונה.", details={"code": "unit_changed"})
        sets.append("status = ?"); args.append(status)
        sets.append("status_reason = ?"); args.append("manual" if status == "paused" else None)
        changed.append("status")
    if not sets:
        return []
    sets.append("revision = revision + 1"); sets.append("updated_at = ?"); args.append(now_iso())
    conn.execute(f"UPDATE energy_meters SET {', '.join(sets)} WHERE id = ?", (*args, meter_id))
    return changed


def accounts_using(conn: sqlite3.Connection, meter_id: str) -> list[dict[str, Any]]:
    """Accounts whose formula uses the meter (contract section 2.3). An account is 'active' or 'paused' (migration 0055 has
    no 'closed'); a paused account still uses its meters, so only a deleted account (deleted_at set) releases them."""
    rows = conn.execute("SELECT DISTINCT a.id, a.name FROM energy_account_meters am JOIN energy_accounts a ON a.id = am.account_id "
                        "WHERE am.meter_id = ? AND a.deleted_at IS NULL ORDER BY a.name", (meter_id,)).fetchall()
    return [{"account_id": r[0], "name": r[1]} for r in rows]


def accounts_counts(conn: sqlite3.Connection, meter_ids: list[str]) -> dict[str, int]:
    """{meter id: number of active accounts using it} for the meters list (same rule as accounts_using)."""
    return {m: len(accounts_using(conn, m)) for m in meter_ids}


def retire(conn: sqlite3.Connection, meter_id: str, revision: int) -> None:
    row = require(conn, meter_id)
    _check_revision(row, revision)
    if row["status"] == "retired":
        raise conflict("meter_retired", "המונה כבר הוצא משימוש.")
    used = accounts_using(conn, meter_id)
    if used:
        raise conflict("meter_in_use", "המונה משמש בחשבונות פעילים. הסירו אותו מהנוסחה קודם.", accounts=used)
    now = now_iso()
    conn.execute("UPDATE energy_meters SET status = 'retired', status_reason = NULL, retired_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?", (now, now, meter_id))
    conn.execute("UPDATE energy_meter_epochs SET ended_at = ? WHERE meter_id = ? AND ended_at IS NULL", (now, meter_id))


def current_epoch(conn: sqlite3.Connection, meter_id: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1", (meter_id,)).fetchone()


def epochs(conn: sqlite3.Connection, meter_id: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM energy_meter_epochs WHERE meter_id = ? ORDER BY started_at, created_at", (meter_id,)).fetchall()


def replace(conn: sqlite3.Connection, meter_id: str, revision: int, *, at: str, final_wh: int | None, start_wh: int | None,
            new_ref: str | None, note: str | None, actor: str | None, ratio: float | None = None, max_kw: float | None = None,
            life: tuple[float | None, float | None] = (None, None)) -> tuple[str, str]:
    """Close the current epoch and open a new one in the main DB (the store side is energy_store.start_epoch). Returns
    (new epoch id, reason). `ratio`: the transformer ratio of the new meter, `max_kw`: its power limit (None = as it was),
    `life`: what the new life is counted with where that is not its ratio (meter_ratio.next_life)."""
    row = require(conn, meter_id)
    _check_revision(row, revision)
    if row["status"] == "retired":
        raise conflict("meter_retired", "המונה הוצא משימוש.")
    reason = "replaced"
    unit, factor = row["unit"], row["unit_factor"]
    ref = row["source_ref"]
    if new_ref and new_ref != row["source_ref"]:
        v = _check_source(conn, new_ref, ignore_meter=meter_id)
        reason, ref, unit, factor = "source_changed", new_ref, v.unit, v.unit_factor
    last = current_epoch(conn, meter_id)
    if last is not None and last["started_at"] >= at:
        raise ApiError(422, "validation", "מועד ההחלפה חייב להיות אחרי תחילת המונה הנוכחי.", details={"fields": ["at"]})
    conn.execute("UPDATE energy_meter_epochs SET ended_at = ?, end_reading_wh = ?, ratio = COALESCE(ratio, ?) WHERE meter_id = ? AND ended_at IS NULL",
                 (at, final_wh, row["ratio"], meter_id))
    eid = new_id()
    conn.execute("""INSERT INTO energy_meter_epochs(id, meter_id, started_at, start_reading_wh, reason, source_ref, note, created_by, created_at, ratio, counted)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", (eid, meter_id, at, start_wh, reason, ref, (note or None) and note[:500], actor, now_iso(), *life))
    status, sreason = row["status"], row["status_reason"]
    if status == "paused" and sreason == "unit_changed":
        status, sreason = "active", None  # a new device with a valid unit resumes the meter
    conn.execute("UPDATE energy_meters SET measured_kw = NULL, measured_at = NULL, source_ref = ?, unit = ?, unit_factor = ?, ratio = ?, max_kw = ?, status = ?, status_reason = ?, revision = revision + 1, updated_at = ? WHERE id = ?",
                 (ref, unit, factor, float(ratio) if ratio else row["ratio"], max_kw or row["max_kw"], status, sreason, now_iso(), meter_id))
    return eid, reason


def set_before(conn: sqlite3.Connection, epoch_id: str, quarter_wh: int, day_wh: int, estimated: bool = False) -> None:
    """METERS-RATIO-2790: what the quarter hour and the local day a counter life begins in held until then (meter_ratio.Before)."""
    conn.execute("UPDATE energy_meter_epochs SET before_quarter_wh = ?, before_day_wh = ?, before_estimated = ? WHERE id = ?",
                 (quarter_wh, day_wh, int(estimated), epoch_id))


def pause_for_unit_change(conn: sqlite3.Connection, meter_id: str) -> None:
    conn.execute("UPDATE energy_meters SET status = 'paused', status_reason = 'unit_changed', revision = revision + 1, updated_at = ? WHERE id = ? AND status = 'active'",
                 (now_iso(), meter_id))


epoch_to_iso = iso_from_epoch_or_none  # CR-BE-TWINS-2440: the same text for every input (tests/test_be_twins_2440.py)
