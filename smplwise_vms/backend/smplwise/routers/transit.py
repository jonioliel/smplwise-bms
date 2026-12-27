"""BUSTIMES-295 - הגדרות › תחבורה ציבורית: the installation's bus-times settings (module switch, up to 4 stops, general rules), the stop search
over the LOCAL catalogue, the catalogue status / manual refresh and the source health.

Permissions follow the notice board's settings: reading needs `system.configure` or `notices.boards` at installation scope (a board manager picks
among the configured stops for his screens); every write needs `system.configure`. A screen's own choices (show / which stops / layout / window /
rows / grouping / refresh / distance) are part of the board's display settings and are saved through `PATCH /notices/boards/{id}` (`notices.boards`). The routes
answer while the notice board module is off (the tab is configured first); the TV digest itself needs the board module (routers/notices.py)."""
from __future__ import annotations

import datetime as dt
import json
import math
import sqlite3
import threading
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, read_gate
from ..db import get_setting, set_setting
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import shared_rows, transit_store as store
from ..services.transit import catalogue, health, model, poller, stride
from ._common import rid as _rid
from ._form_change import FormChange, not_valid
from ..wire import transit as W
from ..wire import wire

router = APIRouter()
NO_RIGHT = "אין הרשאה להגדרות תחבורה ציבורית."


def _read(conn: sqlite3.Connection, principal: Principal) -> dict[str, bool]:
    can = {"configure": authorize(conn, principal, "system.configure", INSTALLATION).allowed,
           "boards": authorize(conn, principal, "notices.boards", INSTALLATION).allowed}
    if not (can["configure"] or can["boards"]):
        require(conn, principal, "system.configure", INSTALLATION)  # the audited 403
    return can


def _config(conn: sqlite3.Connection) -> dict[str, Any]:
    return model.load_config(get_setting(conn, model.CONFIG_KEY, ""))


def _fetch(request: Request) -> stride.Fetch:
    return getattr(request.app.state, "transit_fetch", None) or stride.http_fetch


def _limits() -> dict[str, Any]:
    return {"max_stops": model.MAX_STOPS, "windows": list(model.WINDOW_CHOICES), "window_range": list(model.WINDOW_RANGE), "rows_range": list(model.ROWS_RANGE),
            "dwell_range": list(model.DWELL_RANGE), "clock_after_range": list(model.CLOCK_AFTER_RANGE), "grace_range": list(model.GRACE_RANGE),
            "walk_range": list(model.WALK_RANGE), "outage_warn_range": list(model.OUTAGE_WARN_RANGE),
            "poll_range": list(model.POLL_RANGE), "poll_floor_s": model.POLL_FLOOR_S, "refresh_range": list(model.REFRESH_RANGE),
            "position_fresh_range": list(model.POSITION_FRESH_RANGE), "layouts": list(model.LAYOUTS), "groups": list(model.GROUPS)}


def _doc(conn: sqlite3.Connection, can: dict[str, bool]) -> dict[str, Any]:
    cfg = _config(conn)
    known = {s["code"]: catalogue.get(conn, s["code"]) for s in cfg["stops"]}
    stops = [{**s, "catalogue_name": (known[s["code"]] or {}).get("name"), "city": (known[s["code"]] or {}).get("city", "")} for s in cfg["stops"]]
    return {"config": {**cfg, "stops": stops}, "catalogue": catalogue.status(conn), "health": health.view(conn, dt.datetime.now(dt.timezone.utc)),
            "limits": _limits(), "can": can}


@router.get("/transit/settings", **wire(W.TransitSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _doc(conn, _read(conn, principal))


class StopIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: int = Field(ge=1, le=99_999_999)
    name: str = Field(default="", max_length=model.STOP_NAME_MAX)


class ConfigIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool | None = None
    stops: list[StopIn] | None = Field(default=None, max_length=model.MAX_STOPS)
    clock_after_min: int | None = None
    stale_grace_min: int | None = None
    hide_closer_min: int | None = None
    poll_s: int | None = None  # seconds between two polls of the public source (15-300; below 30 needs poll_floor_ack)
    poll_floor_ack: bool | None = None
    refresh_s: int | None = None  # the installation's default for how often a screen fetches the digest (10-120)
    position_fresh_min: int | None = None
    outage_warn_h: int | None = None  # BUSSTATUS-297: hours of a provider outage before the system health warns (1-72, default 6)
    show_distance: bool | None = None


@router.put("/transit/settings", **wire(W.TransitPutSettings))
def put_settings(body: ConfigIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    old = _config(conn)
    patch = body.model_dump(exclude_none=True)
    try:
        new = model.normalize_config({**old, **patch}, strict=True)
    except model.Invalid as exc:  # ADR-019 Step 1: the canonical keys, `field` still sent (legacy)
        raise exc.to_api_error(str(exc), legacy={"field": exc.field}) from None
    have = store.stop_count(conn) > 0
    for s in new["stops"]:  # a stop must exist in the local catalogue once there is one; its catalogue name is the default display name
        row = catalogue.get(conn, s["code"]) if have else None
        if have and row is None:
            raise field_error("קוד תחנה לא נמצא בקטלוג התחנות.", ["stops"], legacy={"field": "stops"}, extra={"code": s["code"]})
        if not s["name"] and row:
            s["name"] = row["name"][: model.STOP_NAME_MAX]
    if new != old:
        set_setting(conn, model.CONFIG_KEY, json.dumps(new, ensure_ascii=False, separators=(",", ":")))
        changed = sorted(k for k in new if new[k] != old[k])
        action = "transit.module.enable" if new["enabled"] and not old["enabled"] else "transit.module.disable" if old["enabled"] and not new["enabled"] else "transit.settings.update"
        audit(conn, actor=principal, action=action, decision="allowed", resource_type="installation", resource_id="transit", request_id=_rid(request),
              details={"keys": changed, "stops": [s["code"] for s in new["stops"]]})
        poller.POLLER.kick()
    return _doc(conn, {"configure": True, "boards": authorize(conn, principal, "notices.boards", INSTALLATION).allowed})


# what the page calls each field (frontend/src/i18n/transit.ts)
_FIELD_TEXT = {"enabled": "הפעלת זמני האוטובוסים", "stops": "רשימת התחנות", "clock_after_min": "מעבר לשעון", "stale_grace_min": "נתונים אחרונים כשהמקור לא עונה",
               "hide_closer_min": "זמן הליכה לתחנה", "poll_s": "בדיקת המקור הציבורי", "poll_floor_ack": "אישור לרדת מתחת ל-30 שניות", "refresh_s": "רענון המסך",
               "position_fresh_min": "תוקף מיקום האוטובוס", "outage_warn_h": "התראה על תקלה ממושכת במקור הנתונים", "show_distance": "הצגת מרחק האוטובוס מהתחנה"}


def _by_code(fields: dict[str, Any]) -> dict[str, Any]:
    """The stops as rows that `shared_rows` finds by an id: the code as text; `ConfigIn` reads it as a number again."""
    stops = fields.get("stops")
    if not isinstance(stops, list) or not all(isinstance(s, dict) and type(s.get("code")) is int for s in stops):
        return fields
    return {**fields, "stops": [{**s, "code": str(s["code"])} for s in stops]}


@router.patch("/transit/settings", **wire(W.TransitPutSettings))
def patch_settings(body: FormChange, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """What one press changed (LOST-EDITS-REST-C-2830): another administrator who has the page open keeps what he saved, each stop for itself."""
    require(conn, principal, "system.configure", INSTALLATION)
    if empty := sorted(k for k, v in body.changes.items() if v is None):  # `put_settings` takes a null as a field that was not sent
        raise not_valid(empty, _FIELD_TEXT)
    merged = shared_rows.merge(_by_code(_config(conn)), _by_code(body.was), _by_code(body.changes), rows=("stops",), key="code", ordered=("stops",))
    try:
        return put_settings(ConfigIn(**merged), request, principal, conn)
    except ValidationError as exc:
        raise not_valid(exc, _FIELD_TEXT) from exc


@router.get("/transit/cities", **wire(W.TransitCities))
def get_cities(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _read(conn, principal)
    return {"cities": catalogue.cities(conn)}


@router.get("/transit/stops", **wire(W.TransitSearchStops))
def search_stops(city: str = Query(default="", max_length=80), q: str = Query(default="", max_length=60), limit: int = Query(default=catalogue.SEARCH_MAX, ge=1, le=100),
                 principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The search runs on the LOCAL catalogue (city exact, name words, or a code) - no third-party call."""
    _read(conn, principal)
    return {"stops": catalogue.search(conn, city=city.strip(), q=q, limit=limit), "catalogue": catalogue.status(conn)}


@router.get("/transit/status", **wire(W.TransitStatus))
def get_status(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _read(conn, principal)
    return {"health": health.view(conn, dt.datetime.now(dt.timezone.utc)), "catalogue": catalogue.status(conn)}


_REFRESH: dict[str, threading.Thread | None] = {"t": None}


@router.post("/transit/catalogue/refresh", **wire(W.TransitRefreshCatalogue))
def refresh_catalogue(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Download the catalogue now (the nightly job does it by itself). It runs in the background (about 6 MB); poll `/transit/status`."""
    require(conn, principal, "system.configure", INSTALLATION)
    t = _REFRESH["t"]
    if t is not None and t.is_alive():
        return {"started": False, "running": True}
    db = request.app.state.db
    fetch = _fetch(request)
    audit(conn, actor=principal, action="transit.catalogue.refresh", decision="allowed", resource_type="installation", resource_id="transit", request_id=_rid(request))
    t = threading.Thread(target=lambda: poller.catalogue_pass(db, fetch, dt.datetime.now(dt.timezone.utc), force=True), name="transit-catalogue", daemon=True)
    _REFRESH["t"] = t
    t.start()
    return {"started": True, "running": True}


# ---------------------------------------------------------------- POLISH4-WP8 (owner-approved 02.11): "check now"

CHECK_EVERY_S = 30.0
_CHECK: dict[str, float] = {"at": 0.0}
_CHECK_LOCK = threading.Lock()
_configure_ro = read_gate(lambda conn, principal: require(conn, principal, "system.configure", INSTALLATION))


@router.post("/transit/check", **wire(W.TransitCheckNow))
def check_now(request: Request, principal: Principal = Depends(_configure_ro)) -> dict[str, Any]:
    """Ask the source ONCE now for the configured stops and answer the new health (`system.configure`, audited `transit.check`, one check per
    30 s per installation). The loop polls only stops a screen uses, so an idle installation would keep showing its last failure; this check is
    the administrator's way to see whether the source answers today. It never loops and never changes a setting. The permission is checked on
    the read connection and no write lock is held while the source answers (the check stores its own rows; the audit row is written after)."""
    with _CHECK_LOCK:
        left = CHECK_EVERY_S - (time.monotonic() - _CHECK["at"])
        if _CHECK["at"] and left > 0:
            raise ApiError(429, "transit_check_rate_limited", "הבדיקה רצה לפני רגע. אפשר לבדוק שוב בעוד חצי דקה.", retryable=True,
                           details={"retry_after_s": math.ceil(left)})
        _CHECK["at"] = time.monotonic()
    db = request.app.state.db
    now = dt.datetime.now(dt.timezone.utc)
    res = poller.check_once(db, _fetch(request), now)
    with db.connection(label="transit.check.audit") as conn:
        audit(conn, actor=principal, action="transit.check", decision="allowed", resource_type="installation", resource_id="transit", request_id=_rid(request),
              details={"codes": res["codes"], "fetched": res["fetched"], "ok": res["ok"], "error": res["error"], "skipped": res["skipped"]})
    with db.connection(mode="read", label="transit.check.view") as conn:
        return {"check": {**res, "at": now.replace(microsecond=0).isoformat().replace("+00:00", "Z")}, "health": health.view(conn, now)}
