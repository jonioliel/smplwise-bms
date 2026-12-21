"""TENANTS-COMMITTEE-SCHEDULES-2740: the committee's schedule values in the residents' gate (design docs/changes/CR-TENANTS-1B-2740.md
section 5.3; change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md).

* GET  /r/api/c/items                        the exposed values of the picked building: name, kind, value, bound, step, the item's state,
                                             the last request with its state, what an undo would do now, the changes left today
* POST /r/api/c/items/{item_id}/value        ask for a value {client_request_id, from, to}: `from` must be the current value, `to` inside
                                             the bound and on its step. 202 with the request's state (`queued` or `waiting_approval`)
* POST /r/api/c/items/{item_id}/undo         ask to undo my building's last applied change of the item, inside the undo window, while its
                                             value is still the current one {client_request_id}. 202 with the state
* POST /r/api/c/items/{item_id}/withdraw     withdraw the item's request that nothing carried out yet {client_request_id}

THESE ROUTES ONLY RECORD. They import no schedule, identity or router code (the gate's import allow-list, and a test of this row): a
request is a row of tenant_committee_changes, and after the transaction closed the executor that registered itself with
committee_items.wake (services/committee_schedules.py, outside this package) checks everything again and carries it out. An answer here
is never "done": the page polls the list and shows "saved" only when the request's state is `applied`.

THE SEAT is committee mode's own, read again on every call (gate_committee.open_seat: an active membership of the card, the phone approved
for committee mode, committee mode on in the building), and here it must also hold `can.schedules` - `committee.schedules` not off, the
capacity (the chair, or every member when `committee.schedules_by` says so) - and, while `committee.schedules_devices` is `app`, the phone
must be the residents' app (a Key Attestation vouched for it), never a browser. Anything missing, and any item of another building, is the
uniform 404, whatever the body holds.

THE PICKED BUILDING (TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760). The seat is the one of the building the phone picked
(`X-Gate-Committee`), under the same rules as every other committee route (gate_committee, "THE PICKED BUILDING"): that building's values,
that seat's powers - never the union of the seats a number holds in several buildings - and a write-once key that names the building."""
from __future__ import annotations

import datetime as dt
import json
import re
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from . import activity, committee, gate_committee, gate_devices
from . import committee_items as I
from . import settings_doc as sd
from .gate_app import GateAnswer, Resident, write_once
from .gate_committee_store import Place

router = APIRouter()
router.gate_rules = {  # type: ignore[attr-defined]
    ("POST", "/api/c/items/{item_id}/value"): {"kind": "write", "body": "json", "max_body": 512},
    ("POST", "/api/c/items/{item_id}/undo"): {"kind": "write", "body": "json", "max_body": 256},
    ("POST", "/api/c/items/{item_id}/withdraw"): {"kind": "write", "body": "json", "max_body": 256},
}
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
_ITEM_ID = re.compile(r"^[0-9a-f]{16}$")


def _json(status: int, obj: Any) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json")


def _body(request: Request, allowed: set[str]) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) - allowed or not _REQUEST_ID.match(str(obj.get("client_request_id") or "")):
        raise GateAnswer(422, "invalid_body")
    return obj


def _open(request: Request, conn: Any) -> tuple[Resident, Place, committee.Seat]:
    """The session and its committee seat in the picked building, read now, when that seat may change schedules from this phone - or the
    uniform not-found."""
    who, place = gate_committee.open_seat(request, conn)
    seat = place.seat
    if seat is None or not seat.can.get("schedules"):
        raise GateAnswer(404, "not_found")
    if sd.effective(conn, "committee.schedules_devices") != "app_and_browser" and gate_devices.rules_kind(dict(who.device)) != "android":
        raise GateAnswer(404, "not_found")
    return who, place, seat


def _seat_item(conn: Any, seat: committee.Seat, item_id: str) -> dict[str, Any]:
    """The item among the seat's building's own; another building's reads as one that does not exist."""
    item = I.get_item(conn, item_id) if _ITEM_ID.match(item_id) else None
    if item is None or item["state"] == "withdrawn" or item["building_id"] != seat.building_id:
        raise GateAnswer(404, "not_found")
    return item


def _change(ch: dict[str, Any] | None) -> dict[str, Any] | None:
    if ch is None:
        return None
    out = {"id": ch["id"], "item_id": ch["item_id"], "kind": ch["kind"], "state": ch["state"], "from": ch["value_from"], "to": ch["value_to"],
           "requested_at": ch["requested_at"], "by_committee": ch["by_kind"] == "member"}
    if ch.get("reason"):
        out["reason"] = ch["reason"]
    if ch.get("wait_reason"):
        out["wait_reason"] = ch["wait_reason"]
    if ch.get("applied_at"):
        out["applied_at"] = ch["applied_at"]
    return out


def _item(conn: Any, it: dict[str, Any], per_day: int) -> dict[str, Any]:
    ch = I.open_change(conn, it["id"]) or I.last_change(conn, it["id"])
    undo = I.undoable(conn, it) if it["state"] == "active" else None
    out = {"id": it["id"], "name_he": it["name_he"], "name_en": it["name_en"], "field": it["field"], "kind": I.kind_of(it["field"]),
           "value": it["value"], "min": it["value_min"], "max": it["value_max"], "step": it["step"], "state": it["state"],
           "needs_approval": bool(it["sensitive"]) or I.schedules_mode(conn, it["building_id"]) == "approval",
           "left_today": max(0, per_day - I.changes_today(conn, it["id"])), "change": _change(ch), "undo": None}
    if undo is not None:
        applied = I.parse(undo["applied_at"])
        until = I.iso(applied + dt.timedelta(hours=I.undo_hours(conn))) if applied else None
        out["undo"] = {"change_id": undo["id"], "to": undo["value_from"], "until": until}
    return out


@router.get("/api/c/items")
def my_items(request: Request) -> Response:
    """The exposed values of the picked building (the uniform 404 without a seat there that may change schedules)."""
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.committee.items") as conn:
        _who, _place, seat = _open(request, conn)
        per_day = I.per_day(conn)
        items = [_item(conn, it, per_day) for it in I.items(conn, seat.building_id)]
        return _json(200, {"items": items, "per_day": per_day, "undo_hours": I.undo_hours(conn)})


def _int(obj: dict[str, Any], key: str) -> int:
    v = obj.get(key)
    if isinstance(v, bool) or not isinstance(v, int):
        raise GateAnswer(422, "invalid", fields=[key])
    return v


def _record(conn: Any, who: Any, seat: committee.Seat, item: dict[str, Any], *, kind: str, frm: int, to: int, undo_of: str | None = None) -> dict[str, Any]:
    state, why = I.first_state(conn, item)
    ch = I.record_change(conn, item, kind=kind, value_from=frm, value_to=to, state=state, wait_reason=why, member_id=seat.member_id,
                         device_id=who.device_id, undo_of=undo_of)
    activity.record(conn, action="committee.change_requested", actor=who.actor(), card_id=seat.card_id, building_id=item["building_id"],
                    detail={"member": seat.member_id, "item": item["id"], "change": ch["id"], "kind": kind, "from": frm, "to": to})
    return ch


@router.post("/api/c/items/{item_id}/value")
def ask_value(request: Request, item_id: str) -> Response:
    """Ask for a value. Recorded only: 202 with the state; the executor carries it out after this transaction."""
    fam = request.app.state.family
    with fam.db.connection(label="tenants.gate.committee.value") as conn:
        who, place, seat = _open(request, conn)  # the seat first, then the body, like every committee write
        obj = _body(request, {"client_request_id", "from", "to"})
        frm, to = _int(obj, "from"), _int(obj, "to")

        def do() -> tuple[int, dict[str, Any]]:
            item = _seat_item(conn, seat, item_id)
            if item["state"] == "paused":
                return 409, {"code": "item_paused"}
            if item["state"] != "active":
                return 409, {"code": "item_stopped"}
            if I.open_change(conn, item["id"]) is not None:
                return 409, {"code": "change_pending"}
            if frm != item["value"]:
                return 409, {"code": "value_moved", "current": item["value"]}
            problem = I.value_problem(item, to)
            if problem is not None:
                I.limited(conn, item, "bound", who.actor())
                return 422, {"code": problem}
            if to == item["value"]:
                return 422, {"code": "no_change"}
            if I.changes_today(conn, item["id"]) >= I.per_day(conn):
                I.limited(conn, item, "cap", who.actor())
                return 429, {"code": "limited"}
            ch = _record(conn, who, seat, item, kind="change", frm=frm, to=to)
            return 202, {"change": _change(ch)}

        answer = write_once(request, gate_committee.once_key(place, "items.value", item_id), obj, conn, who, do)
    if answer.status_code == 202:
        I.wake(fam.db)
    return answer


@router.post("/api/c/items/{item_id}/undo")
def ask_undo(request: Request, item_id: str) -> Response:
    """Ask to undo the item's last applied change (inside the window, while its value is still the current one). 202 with the state."""
    fam = request.app.state.family
    with fam.db.connection(label="tenants.gate.committee.undo") as conn:
        who, place, seat = _open(request, conn)
        obj = _body(request, {"client_request_id"})

        def do() -> tuple[int, dict[str, Any]]:
            item = _seat_item(conn, seat, item_id)
            if item["state"] != "active":
                return 409, {"code": "item_paused" if item["state"] == "paused" else "item_stopped"}
            orig = I.undoable(conn, item)
            if orig is None:
                return 409, {"code": "no_undo"}
            if I.value_problem(item, orig["value_from"]) is not None:
                return 409, {"code": "no_undo"}
            ch = _record(conn, who, seat, item, kind="undo", frm=orig["value_to"], to=orig["value_from"], undo_of=orig["id"])
            return 202, {"change": _change(ch)}

        answer = write_once(request, gate_committee.once_key(place, "items.undo", item_id), obj, conn, who, do)
    if answer.status_code == 202:
        I.wake(fam.db)
    return answer


@router.post("/api/c/items/{item_id}/withdraw")
def withdraw(request: Request, item_id: str) -> Response:
    """Withdraw the item's request that nothing carried out yet (queued or waiting for a manager); 404 when there is none."""
    fam = request.app.state.family
    with fam.db.connection(label="tenants.gate.committee.withdraw") as conn:
        who, place, seat = _open(request, conn)
        obj = _body(request, {"client_request_id"})

        def do() -> tuple[int, dict[str, Any]]:
            item = _seat_item(conn, seat, item_id)
            ch = I.open_change(conn, item["id"])
            if ch is None or ch["state"] not in ("queued", "waiting_approval") or ch["by_kind"] != "member":
                raise GateAnswer(404, "not_found")
            if not I.move(conn, ch["id"], ch["state"], "withdrawn", reason="by_member"):
                raise GateAnswer(404, "not_found")
            activity.record(conn, action="committee.change_expired", actor=who.actor(), card_id=seat.card_id, building_id=item["building_id"],
                            detail={"member": seat.member_id, "item": item["id"], "change": ch["id"], "reason": "withdrawn"})
            return 200, {"change": _change(I.get_change(conn, ch["id"]))}

        return write_once(request, gate_committee.once_key(place, "items.withdraw", item_id), obj, conn, who, do)
