"""TENANTS-GATE-2690: the operator's routes for residents' paired phones and the building's residents' link (design
docs/changes/CR-TENANTS-2690.md section 8.1; docs/security/TENANTS_RESIDENT_GATE.md T4, T6, T14, T15).

* GET  /tenants/cards/{id}/devices           - the phones of the card's number and its pairing state (`tenants.view` on the building)
* DELETE /tenants/devices/{id}               - end a phone at once (`tenants.manage` on a building of one of its number's cards)
* POST /tenants/cards/{id}/devices/approve   - approve or refuse a phone that waits for approval (`tenants.manage`)
* POST /tenants/cards/{id}/pairing/resume    - lift the number's pause and caps (`tenants.manage`)
* POST /tenants/cards/{id}/join-code         - TENANTS-ANSWERS-A-2690 Q58: a one-time join code for a number that refused WhatsApp
                                               (`system.configure` only; the per-user reveal window; shown once, never sent;
                                               refused while the number's pairing is paused or at its cap)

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
from ..services.tenants import activity, gate_crypto, gate_devices, gate_join_codes
from ..services.tenants import router_store as rstore
from ..services.tenants.access import Viewer
from ..services.tenants.model import MANAGE, REVEAL, SYSTEM_CONFIGURE, VIEW
from ..services.tenants.text import join_msg
from ..services.timeutil import parse_utc, site_zone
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


def _pairing(conn: sqlite3.Connection, phone_key: str) -> dict[str, Any]:
    if not phone_key:
        return {"paused": False, "paused_until": None, "attempts_today": 0, "last_attempt_at": None}
    st = gate_devices.number_state(conn, phone_key, gate_devices.now_s())
    return {"paused": st["paused_until"] is not None, "paused_until": st["paused_until"], "attempts_today": st["day"],
            "last_attempt_at": st["last_attempt_at"]}


def _local(conn: sqlite3.Connection, iso_utc: str) -> str:
    """A UTC instant as the site's local day and time (the administrator's sentence)."""
    return parse_utc(iso_utc).astimezone(site_zone(conn)).strftime("%d.%m %H:%M")


def _view(conn: sqlite3.Connection, card: dict[str, Any]) -> dict[str, Any]:
    return {"card_id": card["id"], "devices": _devices(conn, card["phone_key"]), "pairing": _pairing(conn, card["phone_key"])}


@router.get("/tenants/cards/{card_id}/devices", **wire(W.TenantCardDevices))
def card_devices(card_id: str, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The paired phones of the card's number (every card of that number lists the same phones) and the number's pairing state."""
    v = Viewer(conn, principal)
    return _view(conn, _readable_card(v, card_id))


@router.delete("/tenants/devices/{device_id}", **wire(W.TenantDeviceEnded))
def end_device(request: Request, device_id: str, principal: Principal = Depends(current_principal),
               conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """End a paired phone now (a lost or stolen phone): its next request is refused. Audited (`device.revoked`, reason management)."""
    v = Viewer(conn, principal)
    device = gate_devices.get(conn, device_id)
    if device is None or device["state"] not in gate_devices.LIVE_STATES:
        raise _nf()
    cards = [c for c in gate_devices.cards_of_number(conn, device["phone_key"]) if v.holds(VIEW, c["building_id"])]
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
    return _view(conn, card)


@router.post("/tenants/cards/{card_id}/pairing/resume", **wire(W.TenantCardDevices))
def resume_pairing(request: Request, card_id: str, principal: Principal = Depends(current_principal),
                   conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Lift the pause (three failed attempts within a day) and the code caps of the card's number. Audited (`pair.resumed`)."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", card["building_id"]))
    if not card["phone_key"]:
        raise _nf()
    cards = gate_devices.cards_of_number(conn, card["phone_key"])
    gate_devices.lift_pause(conn, card["phone_key"], cards, activity.user(principal, _rid(request)))
    return _view(conn, card)


@router.post("/tenants/cards/{card_id}/join-code", **wire(W.TenantJoinCode))
def join_code(request: Request, card_id: str, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TENANTS-ANSWERS-A-2690 (owner Q58): a one-time join code for the card's number when it refused WhatsApp - the system administrator
    only (audited 403 otherwise), through the step-up hook and the per-user reveal window (429 past it), for a number that refused
    WhatsApp only (409 `tenants_join_code_not_needed`), and not while the number's pairing is paused or at its cap (409
    `tenants_join_code_paused` with the time it ends - GATE-PUBLIC-HARDEN-2730). The code is in this answer once; the row keeps its keyed hash; one activity row and
    its audit mirror. It is never sent - the administrator hands it to the resident, who types it on the page instead of a WhatsApp code.
    The consent stays as it is."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, SYSTEM_CONFIGURE, INSTALLATION)
    if not card["phone_key"]:
        raise _nf()
    if not gate_join_codes.needed(conn, card):
        raise ApiError(409, "tenants_join_code_not_needed", join_msg("not_needed"))
    # GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-CODE-EDGES): while the number's pairing is paused or at its cap every attempt of it is a
    # decoy, so a code made now could not work - the administrator is told until when (409, before the step-up and the reveal window:
    # nothing is made, nothing is spent). The pause stays: it is what keeps the code from being guessed
    until = gate_join_codes.blocked_until(conn, card["phone_key"], gate_devices.now_s())
    if until:
        raise ApiError(409, "tenants_join_code_paused", join_msg("paused", until=_local(conn, until)), details={"until": until})
    step_up.guard(conn, request, principal, REVEAL)
    # RELEASE-2690-TRAIN (ANSWERS-A's merge note on row FILE): the join code is a reveal - row FILE's one per-user window of reveals
    # (`privacy.phone_search_per_minute` a minute, shared with the number and the hidden values); past it 429 `rate_limited`
    take_window(request, v, card["building_id"], "reveal")
    key = gate_crypto.module_key(request.app.state.settings.data_dir)
    return gate_join_codes.make(conn, key, card, activity.user(principal, _rid(request)), gate_devices.now_s())

