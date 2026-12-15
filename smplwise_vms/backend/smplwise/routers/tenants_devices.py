"""TENANTS-GATE-2690: the operator's routes for residents' paired phones and the building's residents' link (design
docs/changes/CR-TENANTS-2690.md section 8.1; docs/security/TENANTS_RESIDENT_GATE.md T4, T6, T14, T15).

* GET  /tenants/cards/{id}/devices           - the phones of the card's number and its pairing state (`tenants.view` on the building)
* DELETE /tenants/devices/{id}               - end a phone at once (`tenants.manage` on a building of one of its number's cards)
* POST /tenants/cards/{id}/devices/approve   - approve or refuse a phone that waits for approval (`tenants.manage`)
* POST /tenants/cards/{id}/pairing/resume    - lift the number's pause and caps (`tenants.manage`)
* GET  /tenants/buildings/{id}/gate-link     - the residents' link of a building (`tenants.manage`)
* POST /tenants/buildings/{id}/gate-link/replace - a new link; the old one is dead at once (`tenants.manage`, audited)

All answer the module's uniform 404 while Tenant Relations is off (CORE's router dependency), and a card or building the caller cannot see
answers 404 before any permission check. The device is bound to the number's keyed hash; nothing here returns a credential or a key."""
from __future__ import annotations

import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, StrictBool, StrictStr

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..rbac import Principal, require
from ..services.tenants import activity, gate_devices
from ..services.tenants.access import Viewer
from ..services.tenants.model import MANAGE, VIEW
from ..wire import tenants_gate as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import _nf, _readable_card, module_gate

router = APIRouter(dependencies=[Depends(module_gate)])

_DEVICE_COLS = ("id", "kind", "label", "state", "paired_at", "last_seen_at", "app_version")


def _devices(conn: sqlite3.Connection, phone_key: str) -> list[dict[str, Any]]:
    if not phone_key:
        return []
    rows = conn.execute(f"SELECT {', '.join(_DEVICE_COLS)} FROM tenant_devices WHERE phone_key = ? AND state IN ('active', 'pending_approval') "
                        "ORDER BY paired_at, id", (phone_key,)).fetchall()
    return [dict(r) for r in rows]


def _pairing(conn: sqlite3.Connection, phone_key: str) -> dict[str, Any]:
    if not phone_key:
        return {"paused": False, "paused_until": None, "attempts_today": 0, "last_attempt_at": None}
    st = gate_devices.number_state(conn, phone_key, gate_devices.now_s())
    return {"paused": st["paused_until"] is not None, "paused_until": st["paused_until"], "attempts_today": st["day"],
            "last_attempt_at": st["last_attempt_at"]}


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
    """Approve (or refuse) a phone that waits for the management's approval (setting `pairing.approval`)."""
    v = Viewer(conn, principal)
    card = _readable_card(v, card_id)
    require(conn, principal, MANAGE, ("building", card["building_id"]))
    device = gate_devices.get(conn, body.device_id)
    if device is None or not card["phone_key"] or device["phone_key"] != card["phone_key"] or device["state"] != "pending_approval":
        raise _nf()
    actor = activity.user(principal, _rid(request))
    if body.approve:
        conn.execute("UPDATE tenant_devices SET state = 'active' WHERE id = ? AND state = 'pending_approval'", (device["id"],))
        for c in gate_devices.cards_of_number(conn, device["phone_key"]):
            activity.record(conn, action="device.approved", actor=actor, card_id=c["id"], unit_id=c["unit_id"], building_id=c["building_id"],
                            detail={"result": "approved", "device": device["id"], "kind": device["kind"]})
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


def _building_link(request: Request, building_id: str, principal: Principal, conn: sqlite3.Connection, replace: bool) -> dict[str, Any]:
    from ..services.tenants import gate_app
    from ..services.tickets import settings_doc as tickets_settings

    v = Viewer(conn, principal)
    if not v.holds(VIEW, building_id):
        raise _nf()
    require(conn, principal, MANAGE, ("building", building_id))
    base_url = tickets_settings.read(conn)["public"]["base_url"]
    try:
        return gate_app.operator_link(conn, request.app.state.settings.data_dir, building_id, base_url, replace=replace,
                                      actor=activity.user(principal, _rid(request)))
    except LookupError as e:
        raise _nf() from e


@router.get("/tenants/buildings/{building_id}/gate-link", **wire(W.TenantGateLink))
def gate_link(request: Request, building_id: str, principal: Principal = Depends(current_principal),
              conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The residents' link of a building, for the management to share (made on first use - a write)."""
    return _building_link(request, building_id, principal, conn, replace=False)


@router.post("/tenants/buildings/{building_id}/gate-link/replace", **wire(W.TenantGateLink))
def replace_gate_link(request: Request, building_id: str, principal: Principal = Depends(current_principal),
                      conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """A new residents' link: the old one answers "not found" at once; paired phones are not affected. Audited (`link.replaced`)."""
    return _building_link(request, building_id, principal, conn, replace=True)
