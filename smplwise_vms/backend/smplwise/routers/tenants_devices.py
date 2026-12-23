"""TENANTS-GATE-2690: the operator's routes for residents' paired phones and the building's residents' link (design
docs/changes/CR-TENANTS-2690.md section 8.1; docs/security/TENANTS_RESIDENT_GATE.md T4, T6, T14, T15).

* GET  /tenants/cards/{id}/devices           - the phones of the card's number and its pairing state (`tenants.view` on the building;
                                               the join code's closed reason `join_code` for `system.configure` only,
                                               GATE-JOIN-CODE-EXHAUSTED-HINT-2750)
* DELETE /tenants/devices/{id}               - end a phone at once (`tenants.manage` on a building of one of its number's cards)
* POST /tenants/cards/{id}/devices/approve   - approve or refuse a phone that waits for approval (`tenants.manage`)
* POST /tenants/cards/{id}/pairing/resume    - lift the number's pause and caps (`tenants.manage`; the card's "resume pairing" key,
                                               TENANTS-GATE-PAIR-RESUME-2730)
* POST /tenants/cards/{id}/join-code         - TENANTS-ANSWERS-A-2690 Q58: a one-time join code for a number that refused WhatsApp
                                               (`system.configure` only; the per-user reveal window; shown once, never sent; while
                                               the number's pairing is held it lets the number's next attempt through)

The building's residents' link is NOT here: row LINK's `GET /tenants/buildings/{id}/link` shows it (read first, a write only to make a
missing link) and its `POST .../link/replace` is the only route that replaces it (`tenants.configure`, the step-up hook, the waiting
messages cancelled). LINK's security review 2026-12-15, H1, removed this file's pair: `gate-link/replace` under `tenants.manage` let a
holder of the weaker permission do what the CR gives to `tenants.configure` only, and `gate-link` read on the write connection.

All answer the module's uniform 404 while Tenant Relations is off (CORE's router dependency), and a card or building the caller cannot see
answers 404 before any permission check. The device is bound to the number's keyed hash; nothing here returns a credential or a key."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, StrictBool, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..errors import ApiError
from ..rbac import INSTALLATION, Principal, require
from ..services import step_up
from ..services.tenants import activity, gate_crypto, gate_devices, gate_join_codes, gate_pairing
from ..services.tenants import router_store as rstore
from ..services.tenants.access import Viewer
from ..services.tenants.model import MANAGE, REVEAL, SYSTEM_CONFIGURE, VIEW
from ..services.tenants.text import join_msg
from ..wire import tenants_devices as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import _nf, _readable_card, module_gate
from .tenants_file import take_window

router = APIRouter(dependencies=[Depends(module_gate)])

def _devices(conn: sqlite3.Connection, phone_key: str) -> list[dict[str, Any]]:
    if not phone_key:
        return []
    return [dict(r) for r in rstore.live_phone_devices(conn, phone_key)]  # an unattested app key shows as a browser


def _join_reason(request: Request, v: Viewer, conn: sqlite3.Connection, phone_key: str, now: float) -> str | None:
    """GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the closed reason the number's live join code no longer lets an attempt in (`spent`), for
    the holder of the join code's own permission only (`system.configure`); null for everyone else. The key is read, never made."""
    if not phone_key or not v.holds_installation(SYSTEM_CONFIGURE):
        return None
    try:
        key = gate_crypto.module_key(request.app.state.settings.data_dir, create=False)
    except gate_crypto.GateKeyError:
        return None  # no key yet: no join code was ever made
    return gate_join_codes.reason(conn, key, phone_key, now, gate_pairing.WRONG_MAX)


def _pairing(request: Request, v: Viewer, conn: sqlite3.Connection, phone_key: str) -> dict[str, Any]:
    if not phone_key:
        return {"paused": False, "paused_until": None, "attempts_today": 0, "last_attempt_at": None, "join_code": None}
    now = gate_devices.now_s()
    st = gate_devices.number_state(conn, phone_key, now)
    return {"paused": st["paused_until"] is not None, "paused_until": st["paused_until"], "attempts_today": st["day"],
            "last_attempt_at": st["last_attempt_at"], "join_code": _join_reason(request, v, conn, phone_key, now)}


def _view(request: Request, v: Viewer, conn: sqlite3.Connection, card: dict[str, Any]) -> dict[str, Any]:
    return {"card_id": card["id"], "devices": _devices(conn, card["phone_key"]), "pairing": _pairing(request, v, conn, card["phone_key"])}


@router.get("/tenants/cards/{card_id}/devices", **wire(W.TenantCardDevices))
def card_devices(request: Request, card_id: str, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The paired phones of the card's number (every card of that number lists the same phones) and the number's pairing state."""
    v = Viewer(conn, principal)
    return _view(request, v, conn, _readable_card(v, card_id))


@router.delete("/tenants/devices/{device_id}", **wire(W.TenantDeviceEnded))
def end_device(request: Request, device_id: str, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """End a paired phone now (a lost or stolen phone): its next request is refused. Audited (`device.revoked`, reason management)."""
    v = Viewer(conn, principal)
    device = gate_devices.get(conn, device_id)
    if device is None or device["state"] not in gate_devices.LIVE_STATES:
        raise _nf()
    cards = [c for c in gate_devices.cards_of_number(conn, device["phone_key"], waiting=True) if v.holds(VIEW, c["building_id"])]
    if not cards:
        raise _nf()
    require(conn, principal, MANAGE, ("building", cards[0]["building_id"]))
    gate_devices.end(conn, device_id, reason="management", actor=activity.user(principal, _rid(request)))
    return {"ok": True, "id": device_id}


class ApproveIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    device_id: StrictStr
    approve: StrictBool


@router.post("/tenants/cards/{card_id}/devices/approve", **wire(W.TenantCardDevices))
def approve_device(request: Request, card_id: str, body: ApproveIn, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Approve (or refuse) a phone that waits for the management's approval (setting `pairing.approval`). The device limit over the
    number's active phones applies at the approval (gate_devices.approve)."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", card["building_id"]))
    device = gate_devices.get(conn, body.device_id)
    if device is None or not card["phone_key"] or device["phone_key"] != card["phone_key"] or device["state"] != "pending_approval":
        raise _nf()
    actor = activity.user(principal, _rid(request))
    if body.approve:
        gate_devices.approve(conn, device, actor)
    else:
        gate_devices.end(conn, device["id"], reason="refused", actor=actor)
    return _view(request, v, conn, card)


@router.post("/tenants/cards/{card_id}/pairing/resume", **wire(W.TenantCardDevices))
def resume_pairing(request: Request, card_id: str, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Lift the pause (three failed attempts within a day) and the code caps of the card's number. Audited (`pair.resumed`)."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", card["building_id"]))
    if not card["phone_key"]:
        raise _nf()
    cards = gate_devices.cards_of_number(conn, card["phone_key"], waiting=True)
    gate_devices.lift_pause(conn, card["phone_key"], cards, activity.user(principal, _rid(request)))
    return _view(request, v, conn, card)


@router.post("/tenants/cards/{card_id}/join-code", **wire(W.TenantJoinCode))
def join_code(request: Request, card_id: str, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-ANSWERS-A-2690 (owner Q58): a one-time join code for the card's number when it refused WhatsApp - the system administrator
    only (audited 403 otherwise), through the step-up hook and the per-user reveal window (429 past it), for a number that refused
    WhatsApp only (409 `tenants_join_code_not_needed`); also while the number's pairing is held - the code lets its next attempt through
    (TENANTS-GATE-PAIR-RESUME-2730), and the answer says until when the number is held (`held_until`, GATE-JOIN-CODE-EDGES), so the
    administrator is told. The code is in this answer once; the row keeps its keyed hash; one activity row and its audit mirror. It is never sent - the administrator hands it to the resident, who types it on the page instead of a WhatsApp code.
    The consent stays as it is."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, SYSTEM_CONFIGURE, INSTALLATION)
    if not card["phone_key"]:
        raise _nf()
    if not gate_join_codes.needed(conn, card):
        raise ApiError(409, "tenants_join_code_not_needed", join_msg("not_needed"))
    if not gate_devices.cards_of_number(conn, card["phone_key"]):  # RESIDENT-FIRST-DAY-2800: nothing opens before the first day, a code neither
        raise ApiError(409, "tenants_join_code_early", join_msg("early", day=".".join(reversed(card["lives_from"].split("-")))))
    # TENANTS-GATE-PAIR-RESUME-2730: a code is made while the number's pairing is paused or at its cap as well - a live code lets the
    # number's next attempt through the hold (gate_join_codes.passes); the hold stays for every attempt without it. This replaced
    # GATE-PUBLIC-HARDEN-2730's 409 `tenants_join_code_paused`, which left the resident no way in while the hold lasted
    step_up.guard(conn, request, principal, REVEAL)
    # RELEASE-2690-TRAIN (ANSWERS-A's merge note on row FILE): the join code is a reveal - row FILE's one per-user window of reveals
    # (`privacy.phone_search_per_minute` a minute, shared with the number and the hidden values); past it 429 `rate_limited`
    take_window(request, v, card["building_id"], "reveal")
    key = gate_crypto.module_key(request.app.state.settings.data_dir)
    return gate_join_codes.make(conn, key, card, activity.user(principal, _rid(request)), gate_devices.now_s())

