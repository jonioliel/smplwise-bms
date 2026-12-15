"""TENANTS-RESIDENTS-2690: the two reads of the residents screen (design docs/changes/CR-TENANTS-2690.md sections 8.1, 12, 13 "Cards").

* GET /tenants/buildings/{id}/residents - the residents picture of a building: per unit how it is reached, the counts, the limits.
* GET /tenants/buildings/{id}/cards - one page of the building's cards: search, floor, unit, role, channel, consent, status.

The core's rules hold unchanged: the uniform 404 while the module is off, before any permission or parameter check (the core's router
dependency); then the building decides - a building the caller may not read (`tenants.view`) or that does not exist answers 404. A
live card is drawn with the core's own card view (routers/tenants.py: masked number per the committee settings), a removed one with no
number at all. Both routes only read: no activity or audit row (a list is not a reveal; the number leaves only through the core's
POST .../phone/reveal). Everything else the screen does goes through the core's card routes."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query

from ..auth import current_principal_ro, get_read_conn
from ..errors import not_found
from ..rbac import Principal
from ..services.tenants import residents as R
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import VIEW
from ..services.tenants.text import msg
from ..wire import tenants_residents as W
from ..wire import wire
from .tenants import _card_view, module_gate

router = APIRouter(dependencies=[Depends(module_gate)])

RoleFilter = Literal["owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other", "committee_any"]


def _building(v: Viewer, conn: sqlite3.Connection, building_id: str) -> None:
    if building_id not in {b["id"] for b in live_buildings(conn)} or not v.holds(VIEW, building_id):
        raise not_found(msg("not_found"))


@router.get("/tenants/buildings/{building_id}/residents", **wire(W.TenantsResidentsOverview))
def residents_overview(building_id: str, principal: Principal = Depends(current_principal_ro),
                       conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-RESIDENTS-2690: the residents picture of one building (reach per unit, counts, the per-apartment limits)."""
    v = Viewer(conn, principal)
    _building(v, conn, building_id)
    return R.overview(conn, v, building_id)


def _row(v: Viewer, c: dict[str, Any], devices: int, status: str, channel: str) -> dict[str, Any]:
    if c["removed_at"]:
        out: dict[str, Any] = {"id": c["id"], "unit_id": c["unit_id"], "name": "" if c["purged_at"] else c["name"], "role": c["role"], "phone_masked": None,
                               "wa_consent": c["wa_consent"], "app": {"state": "none", "link_sent_at": None, "devices": 0}, "lives_from": c["lives_from"],
                               "lives_until": c["lives_until"], "lang": c["lang"], "revision": c["revision"]}
    else:
        out = _card_view(v, c, devices)
    out.update(unit_label=c["unit_label"], floor_id=c["floor_id"], floor_name=c["floor_name"], floor_level=int(c["floor_level"] or 0), status=status,
               channel=channel, removed=bool(c["removed_at"]), removed_at=c["removed_at"])
    return out


@router.get("/tenants/buildings/{building_id}/cards", **wire(W.TenantsResidentsPage))
def building_cards(building_id: str, q: str = Query("", max_length=R.Q_MAX), floor_id: str | None = Query(None, max_length=64),
                   unit_id: str | None = Query(None, max_length=64), role: RoleFilter | None = None,
                   channel: Literal["app", "wa", "none"] | None = None, consent: Literal["unknown", "yes", "no"] | None = None,
                   status: Literal["current", "former", "all"] = "current", offset: int = Query(0, ge=0, le=100_000),
                   limit: int = Query(R.LIMIT_DEFAULT, ge=1, le=R.LIMIT_MAX), principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-RESIDENTS-2690: one page of the building's resident cards that match the filters (masked numbers only)."""
    v = Viewer(conn, principal)
    _building(v, conn, building_id)
    page = R.search(conn, v, building_id, q=q, floor_id=floor_id, unit_id=unit_id, role=role, channel=channel, consent=consent, status=status,
                    offset=offset, limit=limit)
    return {"total": page["total"], "offset": page["offset"], "limit": page["limit"], "rows": [_row(v, *t) for t in page["rows"]]}
