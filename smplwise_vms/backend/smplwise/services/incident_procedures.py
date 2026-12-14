"""ALARM-PROCEDURE-2660 (idea 4 "alarm procedure for the operator", stage 1): a short procedure per incident type, ticked by the operator
inside the live incident page; the incident assigned to one person; every closing classified (real / false alarm / test / technical
fault) with a reason. Statistics and a priority queue are stage 2.

Behind the setting `incident.procedures.enabled` (services/incidents.py SETTINGS, OFF by default) inside the live incident module (also
OFF by default). While it is off the incident page works exactly as before: no checklist, no assignment, closing without a class.

Model:
* Built-in procedures, one per incident type (TYPES), live in code (BUILTIN) and render in the reader's language. An administrator may
  edit one: the edit is stored as an override row (`incident_procedures.builtin_key` = the type) in the words the administrator wrote;
  "back to the default" marks the row `is_default` (the row stays, so its revision only grows). Custom procedures (no type) are chosen
  by hand on the incident page.
* When an incident opens, its type is decided from the trigger (type_for) or chosen by the person who opened it, and the effective
  procedure of that type is COPIED into `incident_checklist`. A later template edit never changes an open incident. A second trigger
  merged into the incident (incidents.merge_window_s) keeps the ticked steps; when it is MORE severe (SEVERITY) it raises the incident's
  type and appends the required steps of that type the list does not have yet (raise_type; chain and audit).
* A step is ticked (or unticked) by a holder of events.ack at the incident's floor - who and when are stored (UTC) and shown in the
  chain (incident_log). Assignment: to one active user who holds events.ack at that floor (self or another); reassignment and
  unassignment are logged. Changing the procedure while REQUIRED steps are open needs a reason. Closing: a class is required and the
  reason (the close note) too; open REQUIRED steps need an explicit override reason. Everything is audited (the close record carries the
  procedure changes of the incident).

Permissions (no new key): reading = events.read at the incident's floor (the page itself); ticking, assigning, changing the procedure,
closing = events.ack there; the procedure templates are edited by system.configure (installation), like every incident setting, and
read by system.configure or by whoever holds events.ack somewhere (the page's "change procedure" list). Phone numbers in a template are
written by the administrator for the operators; a contact copied from the emergency contact list is a copy (`contact.ref` names its
source), the emergency list itself is never read here.

Nothing physical: no route of this module calls a device, a door, an alarm panel or the home system; a "call" step is a person dialling.
"""
from __future__ import annotations

import json
import re
import sqlite3
from typing import Any

from ..audit import audit
from ..db import get_setting, new_id
from ..errors import ApiError, conflict, field_error
from ..i18n import CATALOGUE, Msg, register, t
from ..rbac import Principal, authorize
from .timeutil import iso_utc

ENABLED = "incident.procedures.enabled"
TYPES: tuple[str, ...] = ("intrusion", "fire", "door_forced", "door_held", "panic", "device_offline", "general")
CLASSES: tuple[str, ...] = ("real", "false_alarm", "test", "technical_fault")
KINDS: tuple[str, ...] = ("check", "call")
BUILTIN_PREFIX = "builtin:"
MAX_STEPS = 8          # "a short list of steps" (owner, ideas page 12.12): it must fit the incident page without scrolling
MAX_CUSTOM = 30
NAME_MAX = 60
STEP_TEXT_MAX = 120
HINT_MAX = 200
NOTE_MAX = 300
CONTACT_NAME_MAX = 60
PHONE_MAX = 24
REF_MAX = 64
REASON_MAX = 300
MAX_ASSIGNEES = 200
MAX_MERGED_STEPS = 16  # a raised type appends its missing required steps up to this (the page pages the list, never clips it)
STEP_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,23}$")
PHONE = re.compile(r"^[0-9+*#() -]*$")
# the severity order of the types, most severe first (lead 13.12): a merged trigger of a more severe type raises the incident's type
SEVERITY: tuple[str, ...] = ("fire", "panic", "intrusion", "door_forced", "door_held", "device_offline", "general")
# chosen by hand, these never disappear silently into an incident of another type: they raise it, or open their own incident
OWN_INCIDENT: frozenset[str] = frozenset({"fire", "panic"})

# ---------------------------------------------------------------- texts (Hebrew first; the English by hand, docs/i18n/GLOSSARY_EN.md)

register("incproc", {
    "type.intrusion": ("פריצה", "Intrusion"),
    "type.fire": ("אש", "Fire"),
    "type.door_forced": ("דלת נפרצה", "Door forced open"),
    "type.door_held": ("דלת נשארה פתוחה", "Door held open"),
    "type.panic": ("לחצן מצוקה", "Panic button"),
    "type.device_offline": ("ציוד מנותק", "Device offline"),
    "type.general": ("כללי", "General"),
    "contact.police": ("משטרה", "Police"),
    "contact.fire": ("כבאות והצלה", "Fire and rescue"),
    "contact.ambulance": ("מד״א", "Ambulance (MDA)"),
    "contact.supervisor": ("אחראי המשמרת", "Shift supervisor"),
    "step.note": ("לכתוב בהערה מה נמצא ומה נעשה", "Write in a note what was found and what was done"),
    "step.intrusion.look": ("לבדוק במצלמות את האזור ולהבין מה קרה", "Check the area on the cameras and find out what happened"),
    "step.intrusion.send": ("לשלוח שומר או אחראי לבדוק במקום", "Send a guard or the person in charge to check on site"),
    "step.intrusion.police": ("להתקשר למשטרה אם יש חשד לפריצה", "Call the police if a break-in is suspected"),
    "step.intrusion.manager": ("לעדכן את מנהל האבטחה", "Update the security manager"),
    "step.fire.look": ("לבדוק במצלמות אם רואים עשן או אש", "Check the cameras for smoke or fire"),
    "step.fire.call": ("להתקשר לכבאות", "Call the fire service"),
    "step.fire.evacuate": ("להודיע לאנשים בבניין לצאת לפי נוהל הפינוי", "Tell the people in the building to leave by the evacuation procedure"),
    "step.fire.meet": ("לשלוח אחראי לפגוש את הכבאים בכניסה", "Send someone to meet the firefighters at the entrance"),
    "step.door_forced.look": ("לבדוק במצלמות מי עבר בדלת", "Check on the cameras who went through the door"),
    "step.door_forced.log": ("לבדוק ביומן הכניסות אם הייתה פתיחה מורשית", "Check the entry log for an authorized opening"),
    "step.door_forced.send": ("לשלוח שומר לבדוק את הדלת ולסגור אותה", "Send a guard to check the door and close it"),
    "step.door_held.look": ("לבדוק במצלמות למה הדלת פתוחה", "Check on the cameras why the door is open"),
    "step.door_held.close": ("לבקש ממי שליד הדלת לסגור אותה, או לשלוח שומר", "Ask whoever is at the door to close it, or send a guard"),
    "step.door_held.verify": ("לוודא שהדלת נסגרה", "Make sure the door is closed"),
    "step.panic.look": ("לבדוק במצלמות את המקום של הלחצן", "Check the cameras at the panic button"),
    "step.panic.callback": ("להתקשר לאחראי במקום", "Call the person in charge on site"),
    "step.panic.send": ("לשלוח שומר או אחראי למקום", "Send a guard or the person in charge"),
    "step.panic.ambulance": ("להזמין אמבולנס אם יש פצוע", "Call an ambulance if someone is hurt"),
    "step.device_offline.health": ("לבדוק במסך תקינות המערכת מה מנותק", "Check in system health what is disconnected"),
    "step.device_offline.around": ("לבדוק במצלמות הסמוכות שאין פעילות חשודה", "Check the nearby cameras for suspicious activity"),
    "step.device_offline.tech": ("להודיע לטכנאי או לפתוח קריאת שירות", "Tell the technician or open a service request"),
    "step.general.look": ("לבדוק במצלמות מה קרה", "Check the cameras to see what happened"),
    "step.general.tell": ("לעדכן את האחראי", "Update the person in charge"),
})


def rank(type_key: str | None) -> int:
    """The severity rank of a type: 0 = the most severe; an unknown or missing type ranks last."""
    return SEVERITY.index(type_key) if type_key in SEVERITY else len(SEVERITY)

# the public emergency numbers of the product's home market (an administrator edits them per site)
_POLICE = {"key": "contact.police", "phone": "100"}
_FIRE = {"key": "contact.fire", "phone": "102"}
_AMBULANCE = {"key": "contact.ambulance", "phone": "101"}
_SUPERVISOR = {"key": "contact.supervisor", "phone": ""}


def _s(sid: str, key: str, *, required: bool = True, contact: dict[str, str] | None = None) -> dict[str, Any]:
    return {"id": sid, "kind": "call" if contact else "check", "required": required, "key": key, "contact": contact}


# type -> ordered steps: (id, catalogue key under "incproc.", required, contact)
BUILTIN: dict[str, list[dict[str, Any]]] = {
    "intrusion": [_s("look", "step.intrusion.look"), _s("send", "step.intrusion.send"),
                  _s("police", "step.intrusion.police", required=False, contact=_POLICE), _s("manager", "step.intrusion.manager", required=False),
                  _s("note", "step.note")],
    "fire": [_s("look", "step.fire.look"), _s("call", "step.fire.call", contact=_FIRE), _s("evacuate", "step.fire.evacuate"),
             _s("meet", "step.fire.meet", required=False), _s("note", "step.note")],
    "door_forced": [_s("look", "step.door_forced.look"), _s("log", "step.door_forced.log", required=False), _s("send", "step.door_forced.send"),
                    _s("police", "step.intrusion.police", required=False, contact=_POLICE), _s("note", "step.note")],
    "door_held": [_s("look", "step.door_held.look"), _s("close", "step.door_held.close"), _s("verify", "step.door_held.verify", required=False),
                  _s("note", "step.note")],
    "panic": [_s("look", "step.panic.look"), _s("callback", "step.panic.callback", contact=_SUPERVISOR), _s("send", "step.panic.send"),
              _s("police", "step.intrusion.police", required=False, contact=_POLICE),
              _s("ambulance", "step.panic.ambulance", required=False, contact=_AMBULANCE), _s("note", "step.note")],
    "device_offline": [_s("health", "step.device_offline.health"), _s("around", "step.device_offline.around", required=False),
                       _s("tech", "step.device_offline.tech"), _s("note", "step.note", required=False)],
    "general": [_s("look", "step.general.look"), _s("tell", "step.general.tell", required=False), _s("note", "step.note")],
}

# the incident type of a trigger (review M4, lead 13.12). The burglary alarm, the video intrusion rules (line / field, also when the camera
# refined them to a person or a vehicle), camera tamper, a door event and a real device fault (video lost, storage) are recognised.
# `system` events (a failed login, an address conflict, a broken network card) and plain motion / person / vehicle detections are general.
# Fire and panic have no automatic source today (the person who opens the incident, or the operator later, chooses them).
EVENT_TYPE: dict[str, str] = {"line": "intrusion", "field": "intrusion", "tamper": "intrusion", "door": "door_forced",
                              "offline": "device_offline", "storage": "device_offline"}
REFINED = frozenset({"person", "vehicle"})  # events_ingest.normalize_type: a line / field / motion alert with detectionTarget


def type_for(source: str, event_type: str | None = None, raw_type: str | None = None) -> str:
    if source == "alarm":
        return "intrusion"
    if source != "event":
        return "general"
    et = event_type or ""
    if et in REFINED:
        from .events_ingest import TYPE_MAP

        base = TYPE_MAP.get((raw_type or "").lower(), ("", ""))[0]
        return "intrusion" if base in ("line", "field") else "general"
    return EVENT_TYPE.get(et, "general")


def _txt(key: str, lang: str) -> str:
    return t(f"incproc.{key}").render(lang)


def type_label(type_key: str | None, lang: str) -> str | None:
    return _txt(f"type.{type_key}", lang) if type_key in TYPES else None


def _render(text: str | None, key: str | None, lang: str) -> str:
    """A stored text in `lang`: a built-in text by its catalogue key, anything an administrator wrote as written."""
    if key and key in CATALOGUE:
        return Msg(key).render(lang)
    return text or ""


# ---------------------------------------------------------------- switch and errors

def procedures_on(conn: sqlite3.Connection) -> bool:
    """On only when the row says exactly "true" (missing, unreadable or anything else is OFF)."""
    try:
        return (get_setting(conn, ENABLED, "false") or "false") == "true"
    except sqlite3.Error:
        return False


def off_error() -> ApiError:
    return ApiError(404, "feature_disabled", "נוהלי הטיפול באירוע כבויים בהגדרות.")


def _now() -> str:
    from . import incidents  # the module clock (tests replace incidents.now_utc)

    return iso_utc(incidents.now_utc())


def _who(p: Principal | None) -> str | None:
    if p is None:
        return None
    return p.display_name or p.username or None


# ---------------------------------------------------------------- templates: read

def _builtin_steps(type_key: str, lang: str) -> list[dict[str, Any]]:
    out = []
    for s in BUILTIN[type_key]:
        c = s["contact"]
        out.append({"id": s["id"], "kind": s["kind"], "required": s["required"], "text": _txt(s["key"], lang), "hint": "",
                    "contact": {"name": _txt(c["key"], lang), "phone": c["phone"], "ref": None} if c else None})
    return out


def _row_steps(row: sqlite3.Row) -> list[dict[str, Any]]:
    try:
        steps = json.loads(row["steps_json"] or "[]")
    except ValueError:
        return []
    return [s for s in steps if isinstance(s, dict)] if isinstance(steps, list) else []


def _item(*, pid: str, name: str, type_key: str | None, customized: bool, active: bool, note: str, steps: list[dict[str, Any]], revision: int,
          updated_at: str | None, updated_by: str | None) -> dict[str, Any]:
    return {"id": pid, "name": name, "incident_type": type_key, "builtin": type_key is not None, "customized": customized, "active": active,
            "note": note, "steps": steps, "revision": revision, "updated_at": updated_at, "updated_by": updated_by}


def _from_row(row: sqlite3.Row, lang: str = "he") -> dict[str, Any]:
    key = row["builtin_key"]
    if key and row["is_default"]:  # put back to its default: the code's procedure, with the row's revision (it only grows)
        return {**_default(key, lang), "revision": int(row["revision"]), "updated_at": row["updated_at"], "updated_by": row["updated_by"]}
    return _item(pid=f"{BUILTIN_PREFIX}{key}" if key else row["id"], name=row["name"], type_key=key, customized=True, active=bool(row["active"]),
                 note=row["note"] or "", steps=_row_steps(row), revision=int(row["revision"]), updated_at=row["updated_at"], updated_by=row["updated_by"])


def _default(type_key: str, lang: str) -> dict[str, Any]:
    return _item(pid=f"{BUILTIN_PREFIX}{type_key}", name=type_label(type_key, lang) or type_key, type_key=type_key, customized=False, active=True,
                 note="", steps=_builtin_steps(type_key, lang), revision=0, updated_at=None, updated_by=None)


def _override(conn: sqlite3.Connection, type_key: str) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM incident_procedures WHERE builtin_key = ?", (type_key,)).fetchone()


def list_procedures(conn: sqlite3.Connection, lang: str) -> list[dict[str, Any]]:
    """Every procedure: the seven built-ins in type order (an edited one as edited), then the custom ones by name."""
    rows = conn.execute("SELECT * FROM incident_procedures ORDER BY name, id").fetchall()
    over = {r["builtin_key"]: r for r in rows if r["builtin_key"]}
    out = [_from_row(over[k], lang) if k in over else _default(k, lang) for k in TYPES]
    out += [_from_row(r) for r in rows if not r["builtin_key"]]
    return out


def get_procedure(conn: sqlite3.Connection, pid: str, lang: str) -> dict[str, Any] | None:
    if pid.startswith(BUILTIN_PREFIX):
        key = pid[len(BUILTIN_PREFIX):]
        if key not in TYPES:
            return None
        row = _override(conn, key)
        return _from_row(row, lang) if row is not None else _default(key, lang)
    row = conn.execute("SELECT * FROM incident_procedures WHERE id = ? AND builtin_key IS NULL", (pid,)).fetchone()
    return _from_row(row) if row is not None else None


# ---------------------------------------------------------------- templates: write

def normalize(body: dict[str, Any]) -> dict[str, Any]:
    """The cross-field rules the request model cannot say (the shapes and lengths are the router's pydantic model): every text is
    non-blank after trimming, step ids are unique (missing ones are given), a "call" step names a contact or a number, a "check" step
    carries no contact. Raises the 422 field error naming the field."""
    name = str(body.get("name") or "").strip()
    if not name:
        raise field_error("לנוהל חייב להיות שם.", ["name"], problems=[{"field": "name", "code": "required"}])
    steps_in = body.get("steps") or []
    if not steps_in:
        raise field_error("בנוהל חייב להיות לפחות צעד אחד.", ["steps"], problems=[{"field": "steps", "code": "required"}])
    seen: set[str] = set()
    steps: list[dict[str, Any]] = []
    for i, s in enumerate(steps_in):
        text = str(s.get("text") or "").strip()
        if not text:
            raise field_error("לכל צעד חייב להיות טקסט.", [f"steps.{i}.text"], problems=[{"field": f"steps.{i}.text", "code": "required"}])
        sid = s.get("id") or ""
        if not sid:
            n = i + 1
            while f"s{n}" in seen or any((x.get("id") or "") == f"s{n}" for x in steps_in):
                n += 1
            sid = f"s{n}"
        if sid in seen:
            raise field_error("מזהה צעד מופיע פעמיים.", [f"steps.{i}.id"], problems=[{"field": f"steps.{i}.id", "code": "duplicate"}])
        seen.add(sid)
        contact = None
        if s.get("kind") == "call":
            c = s.get("contact") or {}
            cname, phone = str(c.get("name") or "").strip(), str(c.get("phone") or "").strip()
            if not cname and not phone:
                raise field_error("בצעד שיחה חייב להיות שם או מספר טלפון.", [f"steps.{i}.contact"],
                                  problems=[{"field": f"steps.{i}.contact", "code": "required"}])
            if phone and not any(ch.isdigit() for ch in phone):  # review L4: "( ) -" alone is not a number to dial
                raise field_error("מספר הטלפון חייב לכלול ספרות.", [f"steps.{i}.contact.phone"],
                                  problems=[{"field": f"steps.{i}.contact.phone", "code": "phone_invalid"}])
            contact = {"name": cname, "phone": phone, "ref": (str(c.get("ref") or "").strip() or None)}
        steps.append({"id": sid, "kind": s.get("kind") or "check", "required": bool(s.get("required")), "text": text,
                      "hint": str(s.get("hint") or "").strip(), "contact": contact})
    return {"name": name, "note": str(body.get("note") or "").strip(), "active": bool(body.get("active", True)), "steps": steps}


def _audit_shape(p: dict[str, Any]) -> dict[str, Any]:
    """What the audit keeps of a procedure: its shape, never a contact's phone number."""
    return {"name": p["name"], "active": p["active"], "steps": len(p["steps"]), "required": sum(1 for s in p["steps"] if s["required"]),
            "calls": sum(1 for s in p["steps"] if s["kind"] == "call")}


def create(conn: sqlite3.Connection, principal: Principal, body: dict[str, Any], request_id: str | None, lang: str) -> dict[str, Any]:
    p = normalize(body)
    n = conn.execute("SELECT COUNT(*) FROM incident_procedures WHERE builtin_key IS NULL").fetchone()[0]
    if n >= MAX_CUSTOM:
        raise conflict("procedure_limit", "הגעת למספר הנהלים המרבי.", limit=MAX_CUSTOM)
    pid, now, who = new_id(), _now(), principal.username or principal.user_id
    conn.execute("INSERT INTO incident_procedures(id, name, builtin_key, note, steps_json, active, revision, created_by, created_at, updated_by, updated_at) "
                 "VALUES (?,?,NULL,?,?,?,1,?,?,?,?)", (pid, p["name"], p["note"], json.dumps(p["steps"], ensure_ascii=False), int(p["active"]), who, now, who, now))
    audit(conn, actor=principal, action="incident.procedure.create", decision="allowed", resource_type="incident_procedure", resource_id=pid,
          request_id=request_id, details=_audit_shape(p))
    return get_procedure(conn, pid, lang)  # type: ignore[return-value]


def _revision_conflict(current: int) -> ApiError:
    return conflict("revision_conflict", "הנוהל השתנה בינתיים. יש לטעון אותו מחדש.", revision=current)


def update(conn: sqlite3.Connection, principal: Principal, pid: str, body: dict[str, Any], revision: int, request_id: str | None,
           lang: str) -> dict[str, Any] | None:
    """Edit a procedure. A built-in's first edit stores its override (revision 0 = "I edited the default"); None for an unknown id."""
    cur = get_procedure(conn, pid, lang)
    if cur is None:
        return None
    if revision != cur["revision"]:
        raise _revision_conflict(cur["revision"])
    p = normalize(body)
    now, who = _now(), principal.username or principal.user_id
    steps = json.dumps(p["steps"], ensure_ascii=False)
    key = cur["incident_type"]
    if key and not cur["customized"] and _override(conn, key) is None:
        rid = new_id()
        conn.execute("INSERT INTO incident_procedures(id, name, builtin_key, note, steps_json, active, revision, created_by, created_at, updated_by, updated_at) "
                     "VALUES (?,?,?,?,?,?,1,?,?,?,?)", (rid, p["name"], key, p["note"], steps, int(p["active"]), who, now, who, now))
    else:
        where, arg = ("builtin_key = ?", key) if key else ("id = ? AND builtin_key IS NULL", pid)
        hit = conn.execute(f"UPDATE incident_procedures SET name = ?, note = ?, steps_json = ?, active = ?, is_default = 0, revision = revision + 1, "
                           f"updated_by = ?, updated_at = ? WHERE {where} AND revision = ?",
                           (p["name"], p["note"], steps, int(p["active"]), who, now, arg, revision)).rowcount
        if not hit:  # a concurrent writer between the read and this statement
            raise _revision_conflict(int((get_procedure(conn, pid, lang) or {}).get("revision") or 0))
    audit(conn, actor=principal, action="incident.procedure.update", decision="allowed", resource_type="incident_procedure", resource_id=pid,
          request_id=request_id, details={**_audit_shape(p), "builtin": key, "first_edit": bool(key and not cur["customized"])})
    return get_procedure(conn, pid, lang)


def remove(conn: sqlite3.Connection, principal: Principal, pid: str, revision: int, request_id: str | None,
           lang: str) -> tuple[dict[str, Any] | None, bool, bool] | None:
    """Delete a custom procedure, or put a built-in back to its default (its row is marked `is_default` and its revision grows, so an
    editor holding the old revision gets 409 - review L3). Returns (the procedure after, deleted, reset); None for an unknown id. An
    unedited built-in cannot be reset (409). Open incidents keep the steps they copied."""
    cur = get_procedure(conn, pid, lang)
    if cur is None:
        return None
    if cur["builtin"] and not cur["customized"]:
        raise conflict("procedure_default", "הנוהל כבר בברירת המחדל.")
    if revision != cur["revision"]:
        raise _revision_conflict(cur["revision"])
    if cur["builtin"]:
        conn.execute("UPDATE incident_procedures SET is_default = 1, revision = revision + 1, updated_by = ?, updated_at = ? WHERE builtin_key = ?",
                     (principal.username or principal.user_id, _now(), cur["incident_type"]))
        action, after, deleted, reset = "incident.procedure.reset", get_procedure(conn, pid, lang), False, True
    else:
        conn.execute("DELETE FROM incident_procedures WHERE id = ? AND builtin_key IS NULL", (pid,))
        action, after, deleted, reset = "incident.procedure.delete", None, True, False
    audit(conn, actor=principal, action=action, decision="allowed", resource_type="incident_procedure", resource_id=pid, request_id=request_id,
          details={"name": cur["name"], "builtin": cur["incident_type"]})
    return after, deleted, reset


# ---------------------------------------------------------------- one incident: the checklist

def _rows_of(item: dict[str, Any], type_key: str | None) -> list[dict[str, Any]]:
    """The checklist rows of a procedure. An unedited built-in keeps its catalogue keys (the steps follow the reader's language)."""
    keyed = item["builtin"] and not item["customized"] and type_key in BUILTIN
    defs = {s["id"]: s for s in BUILTIN.get(type_key or "", [])} if keyed else {}
    out = []
    for i, s in enumerate(item["steps"]):
        d = defs.get(s["id"])
        c = s.get("contact") or None
        out.append({"step_id": s["id"], "pos": i, "kind": s["kind"], "required": int(bool(s["required"])),
                    "text": str(t(f"incproc.{d['key']}")) if d else s["text"], "text_key": f"incproc.{d['key']}" if d else None,
                    "hint": s.get("hint") or "", "contact_name": (str(t(f"incproc.{d['contact']['key']}")) if d and d["contact"] else (c or {}).get("name")) if c else None,
                    "contact_key": f"incproc.{d['contact']['key']}" if d and d["contact"] else None, "contact_phone": (c or {}).get("phone") or None,
                    "contact_ref": (c or {}).get("ref")})
    return out


def _write_checklist(conn: sqlite3.Connection, incident_id: str, item: dict[str, Any], type_key: str | None) -> None:
    conn.execute("DELETE FROM incident_checklist WHERE incident_id = ?", (incident_id,))
    for r in _rows_of(item, type_key):
        conn.execute("INSERT INTO incident_checklist(incident_id, step_id, pos, kind, required, text, text_key, hint, contact_name, contact_key, contact_phone, "
                     "contact_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                     (incident_id, r["step_id"], r["pos"], r["kind"], r["required"], r["text"], r["text_key"], r["hint"], r["contact_name"],
                      r["contact_key"], r["contact_phone"], r["contact_ref"]))
    keyed = item["builtin"] and not item["customized"]
    conn.execute("UPDATE incidents SET procedure_id = ?, procedure_name = ?, procedure_note = ? WHERE id = ?",
                 (item["id"], None if keyed else item["name"], item["note"] or None, incident_id))


def on_open(conn: sqlite3.Connection, incident_id: str, type_key: str) -> str | None:
    """A new incident (never a merged trigger): its type is stored; while procedures are on, the effective procedure of that type is copied
    in (none when the administrator switched that procedure off). Returns the procedure id or None."""
    conn.execute("UPDATE incidents SET incident_type = ? WHERE id = ?", (type_key, incident_id))
    if not procedures_on(conn):
        return None
    item = get_procedure(conn, f"{BUILTIN_PREFIX}{type_key}", "he")
    if item is None or not item["active"]:
        return None
    _write_checklist(conn, incident_id, item, type_key)
    return item["id"]


def _checklist_rows(conn: sqlite3.Connection, incident_id: str) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM incident_checklist WHERE incident_id = ? ORDER BY pos, step_id", (incident_id,)).fetchall()


def procedure_view(conn: sqlite3.Connection, row: sqlite3.Row, lang: str) -> dict[str, Any] | None:
    """The incident's procedure as the page draws it, in `lang`; None when it has none."""
    if not row["procedure_id"]:
        return None
    steps, done, open_required = [], 0, 0
    for r in _checklist_rows(conn, row["id"]):
        is_done = bool(r["done_at"])
        done += is_done
        open_required += bool(r["required"]) and not is_done
        contact = None
        if r["kind"] == "call":
            contact = {"name": _render(r["contact_name"], r["contact_key"], lang), "phone": r["contact_phone"] or ""}
        steps.append({"id": r["step_id"], "kind": r["kind"], "required": bool(r["required"]), "text": _render(r["text"], r["text_key"], lang),
                      "hint": r["hint"] or "", "contact": contact, "done": is_done, "done_at": r["done_at"], "done_by": r["done_by"]})
    builtin = str(row["procedure_id"]).startswith(BUILTIN_PREFIX)
    key = str(row["procedure_id"])[len(BUILTIN_PREFIX):] if builtin else None
    name = row["procedure_name"] or type_label(key, lang) or ""
    return {"id": row["procedure_id"], "name": name, "builtin": builtin, "note": row["procedure_note"] or "", "steps": steps, "done": done,
            "total": len(steps), "required_open": open_required}


def required_open(conn: sqlite3.Connection, incident_id: str) -> list[str]:
    return [r["step_id"] for r in _checklist_rows(conn, incident_id) if r["required"] and not r["done_at"]]


def _log(conn: sqlite3.Connection, incident_id: str, kind: str, principal: Principal | None, *, ref_id: str | None = None, text: str | None = None,
         text_key: str | None = None, at: str | None = None, reason: str | None = None, meta: dict[str, Any] | None = None) -> None:
    """One handling row of the chain. `after_step` (the newest incident_steps row so far) keeps the order against the incident's own steps
    inside one second (review L1: a tick and a close in the same second)."""
    after = conn.execute("SELECT COALESCE(MAX(id), 0) FROM incident_steps WHERE incident_id = ?", (incident_id,)).fetchone()[0]
    conn.execute("INSERT INTO incident_log(incident_id, at, kind, actor, actor_user_id, ref_id, text, text_key, reason, meta_json, after_step) "
                 "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                 (incident_id, at or _now(), kind, _who(principal), getattr(principal, "user_id", None), ref_id, text, text_key, reason,
                  json.dumps(meta, ensure_ascii=False) if meta is not None else None, int(after)))


def tick(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal, step_id: str, done: bool, request_id: str | None) -> bool | None:
    """Tick (or untick) one step: who and when (UTC). None = no such step; False = it already was so (nothing written)."""
    r = conn.execute("SELECT * FROM incident_checklist WHERE incident_id = ? AND step_id = ?", (row["id"], step_id)).fetchone()
    if r is None:
        return None
    if bool(r["done_at"]) == done:
        return False
    at = _now()
    if done:
        conn.execute("UPDATE incident_checklist SET done_at = ?, done_by = ?, done_by_user_id = ? WHERE incident_id = ? AND step_id = ?",
                     (at, _who(principal), principal.user_id, row["id"], step_id))
    else:
        conn.execute("UPDATE incident_checklist SET done_at = NULL, done_by = NULL, done_by_user_id = NULL WHERE incident_id = ? AND step_id = ?",
                     (row["id"], step_id))
    _log(conn, row["id"], "step_done" if done else "step_undone", principal, ref_id=step_id, text=r["text"], text_key=r["text_key"], at=at)
    audit(conn, actor=principal, action="incident.step", decision="allowed", resource_type="incident", resource_id=row["id"], request_id=request_id,
          details={"step": step_id, "done": done, "required": bool(r["required"])})
    return True


def set_procedure(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal, pid: str, request_id: str | None,
                  reason: str | None = None) -> bool | None:
    """Replace the incident's checklist with another procedure (the operator chose another type, or a custom procedure). The steps
    ticked before stay in the chain; the new list starts unticked. While REQUIRED steps are open a reason is needed, like the override of
    closing (review M3: a swap is not a way around the close rules) - 409 `procedure_incomplete` naming them otherwise; the swap's chain row
    and audit keep the open required steps and the reason, and the close audit lists every swap. None = unknown or switched-off
    procedure; False = already that one."""
    item = get_procedure(conn, pid, "he")
    if item is None or not item["active"]:
        return None
    if row["procedure_id"] == item["id"]:
        return False
    open_req = required_open(conn, row["id"])
    why = (reason or "").strip()[:REASON_MAX] or None
    if open_req and not why:
        raise conflict("procedure_incomplete", "יש צעדי חובה שלא סומנו. כדי להחליף נוהל יש לכתוב למה.", open_steps=open_req)
    before = conn.execute("SELECT COUNT(*) FROM incident_checklist WHERE incident_id = ? AND done_at IS NOT NULL", (row["id"],)).fetchone()[0]
    type_key = item["incident_type"]
    _write_checklist(conn, row["id"], item, type_key)
    if type_key:
        conn.execute("UPDATE incidents SET incident_type = ? WHERE id = ?", (type_key, row["id"]))
    keyed = item["builtin"] and not item["customized"]
    why = why if open_req else None
    _log(conn, row["id"], "procedure_set", principal, ref_id=item["id"], text=str(t(f"incproc.type.{type_key}")) if keyed else item["name"],
         text_key=f"incproc.type.{type_key}" if keyed else None, reason=why, meta={"from": row["procedure_id"], "open_required": open_req})
    audit(conn, actor=principal, action="incident.procedure.set", decision="allowed", resource_type="incident", resource_id=row["id"], request_id=request_id,
          details={"from": row["procedure_id"], "to": item["id"], "ticked_before": before, "open_required": open_req,
                   "open_required_count": len(open_req), "reason": why})
    return True


def _same_step(r: dict[str, Any] | sqlite3.Row) -> str:
    """What makes two checklist steps the same step: the catalogue key of a built-in text, else the text itself (trimmed, any case)."""
    return r["text_key"] or " ".join(str(r["text"] or "").split()).casefold()


def raise_type(conn: sqlite3.Connection, row: sqlite3.Row, new_type: str, principal: Principal | None, request_id: str | None) -> list[str] | None:
    """A trigger of a MORE severe type merged into the open incident (lead 13.12, review M5): the incident takes that type, and while
    procedures are on the effective procedure of that type leads - its REQUIRED steps the list does not have yet are appended (the
    ticked steps stay; a step already there that the new type requires becomes required); an incident without a list gets that procedure
    whole. Chain row `type_raised` and audit `incident.type.raise`. Returns the appended (or newly required) step ids, or None when the
    type is not more severe (nothing written).

    Re-review RM2: while `incident.procedures.enabled` is off nothing of this feature shows - only the stored type follows (so turning the
    procedures on later starts from the right type); no chain row, no audit, no step."""
    cur = row["incident_type"] or "general"
    if new_type not in TYPES or rank(new_type) >= rank(cur):
        return None
    conn.execute("UPDATE incidents SET incident_type = ? WHERE id = ?", (new_type, row["id"]))
    if not procedures_on(conn):
        return None
    added: list[str] = []
    dropped: list[str] = []
    item = get_procedure(conn, f"{BUILTIN_PREFIX}{new_type}", "he")
    if item is not None and item["active"]:
        have = _checklist_rows(conn, row["id"])
        if not have:
            _write_checklist(conn, row["id"], item, new_type)
            added = [s["id"] for s in item["steps"]]
        else:
            seen, ids = {_same_step(r): r for r in have}, {r["step_id"] for r in have}
            pos = max(int(r["pos"]) for r in have) + 1
            for r in _rows_of(item, new_type):
                if not r["required"]:
                    continue
                same = seen.get(_same_step(r))
                if same is not None:  # the step is there: required now if the more severe type requires it
                    if not same["required"]:
                        conn.execute("UPDATE incident_checklist SET required = 1 WHERE incident_id = ? AND step_id = ?", (row["id"], same["step_id"]))
                        added.append(same["step_id"])
                    continue
                if len(ids) >= MAX_MERGED_STEPS:
                    dropped.append(r["step_id"])  # re-review RL5: kept in the chain row and the audit, never silently lost
                    continue
                sid = r["step_id"] if r["step_id"] not in ids else f"{new_type}-{r['step_id']}"[:48]
                conn.execute("INSERT INTO incident_checklist(incident_id, step_id, pos, kind, required, text, text_key, hint, contact_name, contact_key, "
                             "contact_phone, contact_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                             (row["id"], sid, pos, r["kind"], r["required"], r["text"], r["text_key"], r["hint"], r["contact_name"], r["contact_key"],
                              r["contact_phone"], r["contact_ref"]))
                ids.add(sid)
                seen[_same_step(r)] = {**r, "step_id": sid}
                added.append(sid)
                pos += 1
            keyed = item["builtin"] and not item["customized"]
            conn.execute("UPDATE incidents SET procedure_id = ?, procedure_name = ?, procedure_note = ? WHERE id = ?",
                         (item["id"], None if keyed else item["name"], item["note"] or row["procedure_note"] or None, row["id"]))
    _log(conn, row["id"], "type_raised", principal, ref_id=new_type, text=str(t(f"incproc.type.{new_type}")), text_key=f"incproc.type.{new_type}",
         meta={"from": cur, "added": added, **({"dropped": dropped} if dropped else {})})
    audit(conn, actor=principal, action="incident.type.raise", decision="allowed", resource_type="incident", resource_id=row["id"], request_id=request_id,
          details={"from": cur, "to": new_type, "added_steps": added, "auto": principal is None, **({"dropped_steps": dropped} if dropped else {})})
    return added


def history(conn: sqlite3.Connection, incident_id: str) -> list[dict[str, Any]]:
    """The procedure changes of one incident for the close audit: every swap (with the required steps open then and the reason) and every
    raised type (with the appended steps)."""
    out = []
    for r in conn.execute("SELECT * FROM incident_log WHERE incident_id = ? AND kind IN ('procedure_set', 'type_raised') ORDER BY at, id",
                          (incident_id,)).fetchall():
        try:
            meta = json.loads(r["meta_json"] or "{}")
        except ValueError:
            meta = {}
        out.append({"at": r["at"], "kind": r["kind"], "to": r["ref_id"], **(meta if isinstance(meta, dict) else {}),
                    **({"reason": r["reason"]} if r["reason"] else {})})
    return out


# ---------------------------------------------------------------- one incident: the assignee

def assignee_view(row: sqlite3.Row, principal: Principal, conn: sqlite3.Connection | None = None) -> dict[str, Any] | None:
    """The handler. With `conn`, also whether they can still handle it (review L2: deactivated, or events.ack at the floor withdrawn after
    the assignment - the page says "no longer available" and offers the hand-over); without it (the list) `available` is None (not checked)."""
    if not row["assignee_user_id"]:
        return None
    available: bool | None = None
    if conn is not None:
        from .incidents import target_of
        from .notify_visibility import principal_of

        p = principal_of(conn, row["assignee_user_id"])
        available = p is not None and authorize(conn, p, "events.ack", target_of(row)).allowed
    return {"user_id": row["assignee_user_id"], "name": row["assignee_name"] or row["assignee_user_id"], "at": row["assigned_at"],
            "is_me": row["assignee_user_id"] == principal.user_id, "available": available}


def eligible(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal) -> list[dict[str, Any]]:
    """The people the incident may be assigned to: every active user who holds events.ack at the incident's floor (the installation when
    it has none), by name. Pure reading; a holder of the page sees the names of the people who may handle it with them."""
    from .incidents import target_of
    from .notify_visibility import active_principals

    target = target_of(row)
    out = []
    for p in active_principals(conn):
        if authorize(conn, p, "events.ack", target).allowed:
            out.append({"user_id": p.user_id, "name": p.display_name or p.username or p.user_id, "is_me": p.user_id == principal.user_id})
    out.sort(key=lambda a: (not a["is_me"], a["name"].casefold()))  # sorted before the cut: "me" is never cut off (review L6)
    return out[:MAX_ASSIGNEES]


def assign(conn: sqlite3.Connection, row: sqlite3.Row, principal: Principal, user_id: str | None, request_id: str | None) -> bool:
    """Assign the incident to `user_id` (None = nobody). The assignee must be an active user who holds events.ack at the incident's floor:
    otherwise the 422 names the field (never a silent assignment to someone who cannot see it). False = nothing changed."""
    from .incidents import target_of
    from .notify_visibility import principal_of

    if user_id == row["assignee_user_id"]:
        return False
    at = _now()
    if user_id is None:
        conn.execute("UPDATE incidents SET assignee_user_id = NULL, assignee_name = NULL, assigned_at = NULL WHERE id = ?", (row["id"],))
        _log(conn, row["id"], "unassigned", principal, ref_id=row["assignee_user_id"], text=row["assignee_name"], at=at)
        audit(conn, actor=principal, action="incident.assign", decision="allowed", resource_type="incident", resource_id=row["id"], request_id=request_id,
              details={"from": row["assignee_user_id"], "to": None})
        return True
    p = principal_of(conn, user_id)
    if p is None or not authorize(conn, p, "events.ack", target_of(row)).allowed:
        raise field_error("אי אפשר לשייך את האירוע למשתמש הזה: אין לו הרשאה לטפל באירועים במקום הזה.", ["user_id"],
                          problems=[{"field": "user_id", "code": "assignee_not_allowed"}])
    name = p.display_name or p.username or p.user_id
    conn.execute("UPDATE incidents SET assignee_user_id = ?, assignee_name = ?, assigned_at = ? WHERE id = ?", (user_id, name, at, row["id"]))
    _log(conn, row["id"], "assigned", principal, ref_id=user_id, text=name, at=at)
    audit(conn, actor=principal, action="incident.assign", decision="allowed", resource_type="incident", resource_id=row["id"], request_id=request_id,
          details={"from": row["assignee_user_id"], "to": user_id, "self": user_id == principal.user_id})
    return True


# ---------------------------------------------------------------- one incident: closing

def close_rules(conn: sqlite3.Connection, row: sqlite3.Row, *, classification: str | None, note: str | None, override_reason: str | None) -> dict[str, Any]:
    """The closing rules while procedures are on: a class and a reason (the close note) are required; open REQUIRED steps need an
    explicit override reason (409 `procedure_incomplete` naming the open steps, so the page can ask for it). Returns what close() stores.
    While procedures are off a class may still be given (stored), nothing is required."""
    on = procedures_on(conn)
    if on and not classification:
        raise field_error("יש לבחור סיווג לאירוע לפני הסגירה.", ["classification"], problems=[{"field": "classification", "code": "required"}])
    if on and not (note or "").strip():
        raise field_error("יש לכתוב סיבה לסגירה.", ["note"], problems=[{"field": "note", "code": "required"}])
    missing = required_open(conn, row["id"]) if on else []
    reason = (override_reason or "").strip()[:REASON_MAX] or None
    if missing and not reason:
        raise conflict("procedure_incomplete", "יש צעדי חובה שלא סומנו. כדי לסגור בכל זאת יש לכתוב למה.", open_steps=missing)
    return {"classification": classification, "override_reason": reason if missing else None, "open_required": missing}


# ---------------------------------------------------------------- the chain

def log_steps(conn: sqlite3.Connection, incident_id: str, lang: str) -> list[dict[str, Any]]:
    """The handling rows of the chain (incident_log), in the shape of incident_steps' rows (a swap with its reason). `_k` is the order key
    incidents.chain sorts on and drops: (at, the newest incident step before it, 1, the row id)."""
    out = []
    for r in conn.execute("SELECT * FROM incident_log WHERE incident_id = ? ORDER BY at, id", (incident_id,)).fetchall():
        d = {"at": r["at"], "kind": r["kind"], "actor": r["actor"], "actor_kind": "user" if r["actor_user_id"] else "system",
             "ref_type": "procedure" if r["kind"] in ("step_done", "step_undone", "procedure_set", "type_raised") else "user", "ref_id": r["ref_id"],
             "text": _render(r["text"], r["text_key"], lang), "_k": (r["at"], int(r["after_step"] or 0), 1, int(r["id"]))}
        if r["reason"]:
            d["reason"] = r["reason"]
        out.append(d)
    return out
