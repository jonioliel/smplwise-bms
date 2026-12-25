"""TENANTS-RESIDENTS-2690: the two reads of the residents screen (design docs/changes/CR-TENANTS-2690.md sections 8.1, 12, 13 "Cards").

* GET /tenants/buildings/{id}/residents - the residents picture of a building: per unit how it is reached, the counts, the limits.
* POST /tenants/buildings/{id}/cards/search - one page of the building's cards: search, floor, unit, role, channel, consent, status.
  A read on the read connection; the filters travel in the BODY, because the search text is a name or a phone number and a request
  line is kept by access logs and proxies.

The core's rules hold unchanged: the uniform 404 while the module is off, before any permission or body check (the core's
`ModuleFirstRoute`); then the building decides - a building the caller may not read (`tenants.view`) or that does not exist answers
404. A live card is drawn with the core's own card view (routers/tenants.py: masked number per the committee settings; the management's
fields null for a caller without `tenants.manage`), a removed one with no number at all. A list is not a reveal (the number leaves only
through the core's POST .../phone/reveal) and writes nothing, except a search by a WHOLE number: it confirms a number, so it is limited
per user (429 `rate_limited`, nothing searched) and logged before the answer (`search.phone`: activity and audit, the building and hit or
not, never the number). Everything else the screen does goes through the core's card routes."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictStr

from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError, not_found
from ..rbac import Principal
from ..services.tenants import activity, card_units, unit_types
from ..services.tenants import residents as R
from ..services.tenants.access import Viewer, live_buildings
from ..services.tenants.model import MANAGE, VIEW
from ..services.tenants.text import msg
from ..wire import tenants_residents as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _card_view

router = APIRouter(route_class=ModuleFirstRoute)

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


def _row(v: Viewer, c: dict[str, Any], devices: int, status: str, channel: str, extras: dict[str, list[dict[str, Any]]] | None = None) -> dict[str, Any]:
    if c["removed_at"]:
        mgmt = v.holds(MANAGE, c["building_id"])  # the list shows removed cards to the management only; the fields follow the core's rule
        out: dict[str, Any] = {"id": c["id"], "unit_id": c["unit_id"], "name": "" if c["purged_at"] else c["name"], "role": c["role"], "phone_masked": None,
                               "wa_consent": c["wa_consent"] if mgmt else None, "app": {"state": "none", "link_sent_at": None, "devices": 0},
                               "lives_from": c["lives_from"] if mgmt else None, "lives_until": c["lives_until"] if mgmt else None,
                               "lang": c["lang"] if mgmt else None, "revision": c["revision"]}
    else:
        out = _card_view(v, c, devices, extras, bool(c.get("extra_unit")))  # TENANTS-MULTI-UNIT: the row of an extra unit is marked
    out.update(unit_label=c["unit_label"], unit_name=c.get("unit_name"), floor_id=c["floor_id"], floor_name=c["floor_name"], floor_level=int(c["floor_level"] or 0), status=status,
               channel=channel, removed=bool(c["removed_at"]), removed_at=c["removed_at"])
    return out


class CardSearch(BaseModel):
    """The filters of one page of the list (all optional). `q`: a name, a unit label or a whole phone number."""
    model_config = ConfigDict(extra="forbid")
    q: StrictStr = Field("", max_length=R.Q_MAX)
    floor_id: StrictStr | None = Field(None, max_length=64)
    unit_id: StrictStr | None = Field(None, max_length=64)
    role: RoleFilter | None = None
    channel: Literal["app", "wa", "none"] | None = None
    consent: Literal["unknown", "yes", "no"] | None = None
    status: Literal["current", "former", "all"] = "current"
    offset: StrictInt = Field(0, ge=0, le=100_000)
    limit: StrictInt = Field(R.LIMIT_DEFAULT, ge=1, le=R.LIMIT_MAX)


def _take_number_search(request: Request, v: Viewer, building_id: str) -> None:
    per = int(v.setting("privacy.phone_search_per_minute", building_id))
    wait = R.number_searches(request.app).take(v.principal.user_id, per)
    if wait:
        raise ApiError(429, "rate_limited", R.msg("number_search_limit", wait=wait), retryable=True, details={"retry_after_s": wait})


def _log_number_search(request: Request, principal: Principal, building_id: str, hit: bool) -> None:
    """The activity row (sensitive) and its audit mirror, committed before the answer: the building and hit or not, never the number."""
    with request.app.state.db.write_aside(label="tenants.search.phone") as w:
        activity.record(w, action="search.phone", actor=activity.user(principal, _rid(request)), building_id=building_id, detail={"hit": hit})


@router.post("/tenants/buildings/{building_id}/cards/search", **wire(W.TenantsResidentsPage))
def search_cards(building_id: str, body: CardSearch, request: Request, principal: Principal = Depends(current_principal_ro),
                 conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-RESIDENTS-2690: one page of the building's resident cards that match the filters (masked numbers only; a search by a whole number is limited and logged)."""
    v = Viewer(conn, principal)
    _building(v, conn, building_id)
    by_number = R.number_of(body.q) is not None
    if by_number:
        _take_number_search(request, v, building_id)
    page = R.search(conn, v, building_id, **body.model_dump())
    if by_number:
        _log_number_search(request, principal, building_id, hit=page["total"] > 0)
    unit_types.add_names(conn, [t[0] for t in page["rows"]])
    extras = card_units.extra_units(conn, [t[0]["id"] for t in page["rows"] if not t[0]["removed_at"]])
    return {"total": page["total"], "people": page["people"], "businesses": page["businesses"], "offset": page["offset"], "limit": page["limit"], "rows": [_row(v, *t, extras) for t in page["rows"]]}
