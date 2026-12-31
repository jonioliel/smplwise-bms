"""HANDOVER-FIX-2641: the "open issues" of the site handover report (services/site_handover.py) and the two privacy rules of its texts.

    collect(conn, ready, lang)   every open issue, in the document's language: the readiness checks that are not done, then the open device
                                 and system notifications. The same fault on many cameras / devices is ONE issue with its list ("16 cameras,
                                 6.8-8 days kept of the 14 required"), so a full disk is one line and not sixteen
    mask_names(model)            the report model without a hardware address in any free-text name (both copies)
    issue_text(issue, lang)      an issue as one plain text (the fallback engine, the tests)

PRIVACY RULE 1 - hardware addresses. Arx stores no hardware address, but a device's NAME may hold one (relays and radio sensors are often
named after it). Wherever the report prints a name or a text, a hardware address in any common spelling is replaced by "…". The serial
number and the network address have columns and switches of their own and are not touched.

PRIVACY RULE 2 - whose device it is. A faulty device is printed by name only when it is the SITE's equipment:
  a. a device of a person's own kind - what a phone app, a watch, a health or a location service, or a vehicle brings in, and every
     "person" / "device tracker" - is never in the report, wherever it stands (PERSONAL_KINDS, PERSONAL_DOMAINS: kinds of device, never
     names);
  b. any other device is named when Arx knows where it stands: it has a room, or it is on a plan;
  c. a device that is neither is counted in one line without its name: nobody tied it to the site, so the report cannot tell whose it is.
"""
from __future__ import annotations

import logging
import re
import sqlite3
from typing import Any

from ..count_form import fmt
from .. import sysnote
from . import notify, notify_policy, notify_shared
from .closed_names import ClosedNames
from .notify_delivery_lang import note_in

log = logging.getLogger("smplwise.site_handover")

MAX_NAMES = 24                  # the cameras / devices one issue lists by name; the rest is counted
ROW_CAP = 5000                  # open notifications read for one report (a bound, not a page size)
GROUPED_SUBJECTS = ("camera", "entity")
RANGE_PARAMS = frozenset({"days"})  # numbers of a note that may differ between the cameras of one issue ("6.8-8 days")
SEVERITY_ORDER = {"critical": 0, "alert": 1, "info": 2}

# the kinds of integration that bring in a person's own things: the phone app, watches and health services, location services, vehicles
PERSONAL_KINDS = frozenset({
    "mobile_app", "fitbit", "garmin_connect", "withings", "oura", "whoop", "strava", "polar", "google_fit", "samsung_health",
    "icloud", "icloud3", "life360", "google_maps", "googlefindmy", "owntracks", "gpslogger", "traccar", "traccar_server", "geofency", "locative", "tile",
    "tesla_fleet", "teslemetry", "tessie", "tesla_custom", "bmw_connected_drive", "mbapi2020", "audiconnect", "volkswagencarnet", "myskoda",
    "renault", "volvo", "volvooncall", "kia_uvo", "fordpass", "toyota", "mazda", "subaru", "polestar_api", "stellantis_vehicles",
    "psa_car_controller", "nissan_carwings", "smartcar", "starline",
})
PERSONAL_DOMAINS = frozenset({"person", "device_tracker"})


# ---------------------------------------------------------------- rule 1: hardware addresses

HIDDEN = "…"
_H = "[0-9A-Fa-f]"
_OCTETS = re.compile(rf"{_H}{{2}}([:\-]){_H}{{2}}(?:\1{_H}{{2}}){{4,}}")               # 00:00:5e:…, 00-00-5E-… (6 octets or more)
_LOOSE = re.compile(rf"{_H}{{2}}([._ ]){_H}{{2}}(?:\1{_H}{{2}}){{4,}}")                # the same with a dot, an underscore or a space
_QUADS = re.compile(rf"(?<![0-9A-Za-z]){_H}{{4}}([.:\-]){_H}{{4}}(?:\1{_H}{{4}}){{1,2}}(?![0-9A-Za-z])")  # 0000.5e00.…
_HALVES = re.compile(rf"(?<![0-9A-Za-z]){_H}{{6}}[.:\-]{_H}{{6}}(?![0-9A-Za-z])")      # 00005e-…
_RUN = re.compile(rf"{_H}{{12,}}")                                                     # 00005e…, the 16 digits of a radio address


def _if_hex(m: re.Match[str]) -> str:
    """A run that could be an ordinary number or a word is an address only when it mixes digits and the letters a-f."""
    got = m.group(0)
    return HIDDEN if any(c.isdigit() for c in got) and any(c.isalpha() for c in got) else got


def mask_hardware(text: str, *, numbers: bool = False) -> str:
    """`text` with every hardware address replaced by "…". `numbers`: also a run of exactly 12 or 16 decimal digits (a device's name; in
    a text somebody typed, such as "invoice 202612140001", it is a number and stays)."""
    out = _OCTETS.sub(HIDDEN, text)
    for rx in (_LOOSE, _QUADS, _HALVES, _RUN):
        out = rx.sub(_if_hex, out)
    return re.sub(r"(?<!\d)(?:\d{12}|\d{16})(?!\d)", HIDDEN, out) if numbers else out


# not names: ids and references (never printed), and the two values with a switch of their own
_AS_IS = frozenset({"id", "device_id", "ref", "sha256", "digest", "serial", "serial_source", "address", "zone", "kind", "state", "lang", "copy"})
_TYPED = frozenset({"site", "supplier_note", "readiness"})  # texts people type for the report, and the report's own sentences
# what the maker writes: a build number may be 12 characters that look like an address ("1.4.12.79765B250627.N0W"), so only an address
# written with its separators is one here
_MAKER = frozenset({"model", "firmware"})


def mask_names(value: Any, *, numbers: bool = True) -> Any:
    """The report model with every text masked except `_AS_IS`: a text added to the model later is masked without anybody remembering to."""
    if isinstance(value, dict):
        return {k: v if k in _AS_IS else _OCTETS.sub(HIDDEN, v) if k in _MAKER and isinstance(v, str)
                else mask_names(v, numbers=numbers and k not in _TYPED) for k, v in value.items()}
    if isinstance(value, list):
        return [mask_names(v, numbers=numbers) for v in value]
    return mask_hardware(value, numbers=numbers) if isinstance(value, str) else value


# ---------------------------------------------------------------- rule 2: the site's own equipment

def _rows(conn: sqlite3.Connection, sql: str, args: tuple[Any, ...] = ()) -> list[sqlite3.Row]:
    try:
        return conn.execute(sql, args).fetchall()
    except sqlite3.OperationalError:  # an older schema in a test
        return []


class _Entities:
    """Where the faulty devices stand and what kind they are (the registry copy Arx keeps and the live plans)."""

    def __init__(self, conn: sqlite3.Connection):
        self.known = {r["entity_id"]: r for r in _rows(conn, (
            "SELECT e.entity_id, e.platform, e.domain, e.area_id, e.area_name, d.area_id AS device_area FROM ha_entities e "
            "LEFT JOIN ha_devices d ON d.device_id = e.device_id WHERE e.entity_id IN "
            "(SELECT subject_id FROM notifications WHERE state != 'resolved' AND subject_kind = 'entity')"))}
        self.on_plan = {r["resource_id"] for r in _rows(conn, (
            "SELECT DISTINCT a.resource_id FROM map_anchors a JOIN floors f ON f.id = a.floor_id "
            "WHERE a.resource_type = 'ha_entity' AND a.effective_to IS NULL AND f.deleted_at IS NULL"))}

    def whose(self, row: dict[str, Any]) -> str:
        """personal (rule a) | site (rule b) | unplaced (rule c)."""
        eid = str(row.get("subject_id") or "")
        ent = self.known.get(eid)
        domain = (ent["domain"] if ent is not None else None) or eid.split(".", 1)[0]
        if domain in PERSONAL_DOMAINS or (ent is not None and ent["platform"] in PERSONAL_KINDS):
            return "personal"
        placed = row.get("area_id") or eid in self.on_plan or (ent is not None and (ent["area_id"] or ent["device_area"]))
        return "site" if placed else "unplaced"

    def place(self, row: dict[str, Any], lang: str) -> str:
        shown = notify_policy.place_in(row["source"], row["params"], row.get("place"), lang)
        ent = self.known.get(str(row.get("subject_id") or ""))
        return str(shown or (ent["area_name"] if ent is not None else None) or "").strip()


# ---------------------------------------------------------------- one notification in the document's language

def _value(row: dict[str, Any], slot: str, lang: str) -> str:
    """One param of a notification in `lang` (a camera's name as it is, a system note in the language)."""
    return notify_policy.render(row["source"], {**row["params"], "_template": "{" + slot + "}"}, lang)[1].strip()


def _shown(row: dict[str, Any], lang: str) -> tuple[str, str]:
    """(title, body) in `lang`. A row whose stored Hebrew is not what its params give (an older version wrote it) keeps its body, but
    its title - the kind of fault - is still the language's own."""
    got = note_in(row, lang)
    title, body = str(got.get("title") or ""), str(got.get("body") or "")
    if lang != "he" and title == row.get("title"):
        try:
            title = notify_policy.render(row["source"], row["params"], lang)[0] or title
        except Exception:  # noqa: BLE001 - the stored title rather than none
            log.warning("handover: the title of %s has no %s text", row["source"], lang)
    return title, body


def _wording(row: dict[str, Any]) -> str | None:
    """The slot of the source's template that says WHAT is wrong (besides the name), or None."""
    body = notify_policy.BY_KEY[row["source"]].body
    return next((s for s in ("detail", "level") if "{" + s + "}" in body), None)


def _packed(row: dict[str, Any], slot: str | None) -> dict[str, Any]:
    over = row["params"].get(notify_policy.I18N_PARAM)
    keys = over.get("keys") if isinstance(over, dict) else None
    got = keys.get(slot) if isinstance(keys, dict) and slot else None
    return got if isinstance(got, dict) else {}


def _number(v: Any) -> float | None:
    try:
        return None if isinstance(v, bool) else float(v)
    except (TypeError, ValueError):
        return None


def _common(rows: list[dict[str, Any]], slot: str, lang: str) -> str | None:
    """One sentence for all the rows: the same text, or the same note whose numbers differ ("6.8-8 days kept of the 14 required").
    None when the rows say different things - each keeps its own words then."""
    texts = {_value(r, slot, lang) for r in rows}
    if len(texts) == 1:
        return texts.pop()
    notes = [_packed(r, slot) for r in rows]
    key = notes[0].get("k")
    if not key or any(n.get("k") != key for n in notes):
        return None
    params: dict[str, Any] = {}
    for name in notes[0].get("p") or {}:
        values = [(n.get("p") or {}).get(name) for n in notes]
        if all(v == values[0] for v in values):
            params[name] = values[0]
        elif name in RANGE_PARAMS and all(_number(v) is not None for v in values):
            params[name] = f"{min(values, key=float)}-{max(values, key=float)}"
        else:
            return None
    try:
        return str(sysnote.unpack({"k": key, "p": params}).render(lang))
    except (KeyError, AttributeError):
        return None


# ---------------------------------------------------------------- the issues

def _issue(kind: str, title: str, detail: str, since: str | None, *, count: int = 1, subject: str = "", names: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """`subject`: the name inside `detail` (the document isolates its direction); `names`: {name, note} of the cameras / devices."""
    names = names or []
    return {"kind": kind, "title": title[:200], "detail": detail[:300], "since": since, "count": count, "subject": subject,
            "names": names[:MAX_NAMES], "more": sum(n["times"] for n in names[MAX_NAMES:])}


def count_text(kind: str, n: int, lang: str) -> str:
    from .site_handover import LABELS

    return LABELS[lang][f"one_{kind}" if n == 1 else f"n_{kind}s"].format(n=n)


def _natural(name: str) -> list[tuple[int, int, str]]:
    """Camera 2 before camera 10."""
    return [(0, int(x), "") if x.isdecimal() else (1, 0, x.casefold()) for x in re.split(r"(\d+)", name) if x]


def _group(rows: list[dict[str, Any]], lang: str, entities: _Entities, recorder: str) -> dict[str, Any]:
    first = rows[0]
    title, body = _shown(first, lang)
    since = min(r["first_at"] for r in rows)
    is_camera = first["subject_kind"] == "camera"
    labels = []
    for r in rows:
        name, place = _value(r, "name", lang), "" if is_camera else entities.place(r, lang)
        labels.append(mask_hardware(f"{name} ({place})" if place and place not in name else name, numbers=True))
    if len(rows) == 1:
        place = "" if is_camera else entities.place(first, lang)
        return _issue("device", title, f"{body.rstrip('.')} · {place}" if place and place not in body else body, since, subject=_value(first, "name", lang))
    slot = _wording(first)
    sentence = _common(rows, slot, lang) if slot else ""
    names: dict[tuple[str, str], dict[str, Any]] = {}
    for label, r in zip(labels, rows):
        own = _value(r, slot, lang) if slot and sentence is None else ""
        item = names.setdefault((label, own), {"name": label, "note": own, "times": 0})  # two names that read the same once masked
        item["times"] += 1
    detail = " · ".join(x for x in (count_text("camera" if is_camera else "device", len(rows), lang), recorder, sentence) if x)
    return _issue("device", title, detail, since, count=len(rows), subject=recorder, names=sorted(names.values(), key=lambda n: _natural(n["name"])))


def _notifications(conn: sqlite3.Connection, hidden: frozenset[str]) -> list[dict[str, Any]]:
    """The open installation-wide faults, the most severe first, then the oldest, without the ones that name a `hidden` camera; one about
    several cameras is told about the others (services/notify_shared). The report itself needs an installation-level permission
    (routers/site_handover.py)."""
    rows = [notify._row_note(r) for r in _rows(conn, (  # noqa: SLF001 - the row's own decoder: the language edge reads its `params`
        "SELECT * FROM notifications WHERE state != 'resolved' AND (category IN ('device_faults', 'system') OR source IN ('sensor.offline', 'sensor.link_lost', 'alarm.offline')) "
        "AND source NOT IN ('notify.morning', 'system.was_down') ORDER BY first_at, id LIMIT ?"), (ROW_CAP,))]
    if hidden:
        closed = ClosedNames(conn, hidden)
        rows = [notify_shared.shown(conn, r, hidden) for r in rows if notify_shared.left(r, hidden)]
        rows = [r for r in rows if not (closed.is_source(r["subject_id"]) or closed.said_in([r["params"], r["origin"]]) or closed.said_in([r["title"], r["body"]], closed.places_in(r["params"])))]
    return sorted(rows, key=lambda r: SEVERITY_ORDER.get(r["severity"], 3))


def collect(conn: sqlite3.Connection, ready: dict[str, Any], lang: str, hidden: frozenset[str] = frozenset()) -> list[dict[str, Any]]:
    from .camera_sources import STANDALONE
    from .site_handover import LABELS

    out = [_issue("readiness", x["title"], x["summary"], None) for x in ready["checks"] if x["status"] in ("attention", "blocked", "pending")]
    entities = _Entities(conn)
    recorder_of = {r["id"]: r["recorder_id"] for r in _rows(conn, "SELECT id, recorder_id FROM cameras")}
    recorder_name = {r["id"]: r["name"] for r in _rows(conn, "SELECT id, name FROM recorders") if r["id"] != STANDALONE}
    groups: dict[tuple[Any, ...], list[dict[str, Any]]] = {}
    unplaced: list[dict[str, Any]] = []
    for row in _notifications(conn, hidden):
        if row["subject_kind"] == "entity":
            whose = entities.whose(row)
            if whose != "site":
                if whose == "unplaced":
                    unplaced.append(row)
                continue
        together = row["subject_kind"] in GROUPED_SUBJECTS and row["source"] in notify_policy.BY_KEY and row["params"].get("name")
        recorder = recorder_of.get(row["subject_id"]) if row["subject_kind"] == "camera" else None
        key = (row["source"], _packed(row, _wording(row)).get("k"), recorder) if together else (row["id"],)
        groups.setdefault(key, []).append(row)

    def recorder_text(key: tuple[Any, ...]) -> str:
        return str(recorder_name.get(key[-1]) or "") if len(key) > 1 else ""

    # the most severe first, then the oldest; of those that began in the same second (one disk, many cameras) the widest, never by a random id
    for key, rows in sorted(groups.items(), key=lambda g: (SEVERITY_ORDER.get(g[1][0]["severity"], 3), g[1][0]["first_at"], -len(g[1]), g[1][0]["source"], recorder_text(g[0]))):
        try:
            out.append(_group(rows, lang, entities, recorder_text(key)))
        except Exception:  # noqa: BLE001 - these faults read as stored rather than not at all
            log.warning("handover: the issue %s could not be put together", rows[0]["source"], exc_info=True)
            out += [_issue("device", str(r["title"] or ""), str(r["body"] or ""), r["first_at"]) for r in rows]
    if unplaced:
        L = LABELS[lang]
        out.append(_issue("unplaced", L["unplaced"], L["unplaced_detail"].format(count=count_text("device", len(unplaced), lang)),
                          min(r["first_at"] for r in unplaced), count=len(unplaced)))
    return out


def label_of(n: dict[str, Any]) -> str:
    return f'{n["name"]} (×{n["times"]})' if n["times"] > 1 else n["name"]


def isolated(name: str) -> str:
    """A name with its own direction marked (FSI ... PDI): it never pulls the numbers and words around it."""
    return f"\u2068{name}\u2069" if name else ""


def issue_text(issue: dict[str, Any], lang: str) -> str:
    """An issue's details as one text: what, then the cameras / devices it is about (names isolated; the engine drops the marks)."""
    from .site_handover import LABELS

    names = [isolated(label_of(n)) + (f': {n["note"]}' if n["note"] else "") for n in issue["names"]]
    if issue["more"]:
        names.append(fmt(LABELS[lang]["and_more"], n=issue["more"]))
    detail, subject = issue["detail"], issue.get("subject") or ""
    if subject:
        detail = detail.replace(subject, isolated(subject), 1)
    return detail + (": " + ", ".join(names) if names else "")
