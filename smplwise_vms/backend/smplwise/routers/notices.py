"""CR-NOTICE106 - the notice board API (docs/changes/CR-NOTICE106.md section 4).

Order of every gated route: the signed-in principal -> the module switch (404 `feature_disabled` while `notices.enabled` is off - a
router-level dependency, so a route added later is gated too) -> the permission (the audited 403) -> visibility (a notice outside the
caller's audience is the same 404 as an unknown id). `open_router` answers while the module is off: the module state, the module
settings (system.configure) and the company logo of the TV boards.

The display routes (`/b/{slug}` and `/api/v1/notices/display/{slug}...`) need no login: they go through services/notices/display.py
(one long random revocable token per board, in the URL fragment, sent back as `X-Board-Token`), exactly like the LAN listener. On the
remote channel they answer only while `notices.boards.remote` is on.

Push (NOTICEPUSH-295): publishing can send the notice once through the notification pipeline (services/notices/push.py); an edit never
re-sends by itself. BOARD-MGMT-2381: `POST /notices/{id}/resend` is the manual "שלח שוב" (notices.manage on the audience + notices.push). Not in this build (CR slice 4): the home widget, promo slides, the building photo of template 2, the building-status chips."""
from __future__ import annotations

import datetime as dt
import sqlite3
from collections.abc import Iterable
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field, StrictInt, ValidationError

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, has_any_binding, permissions_anywhere, require
from ..services import building_filter, catalog_store, sent_once, shared_edit, shared_rows
from ..services import connection_store as cstore
from ..services.notices import audience as aud
from ..services.notices import display as disp
from ..services.notices import info as ninfo
from ..services.notices import model, news_sources, page, store
from ..services.notices import push as npush
from ..services.notices import router_store as rstore
from ..services.transit import model as transit_model
from ..db import get_setting
from ..services.notices.model import PERM_BOARDS, PERM_DELETE, PERM_MANAGE, PERM_PUSH, PERM_VIEW, Invalid
from ..wire import tagged, wire
from ..wire import notices as W
from ._common import rid as _rid
from ._form_change import FormChange
from ..error_text import tpl

ID = r"^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$"
OFF_HE = "לוח ההודעות כבוי בהגדרות המערכת."


def _invalid(exc: Invalid) -> ApiError:
    """ADR-019 Step 1: the canonical field keys; `field` is still sent (legacy) until its readers moved."""
    return exc.to_api_error(str(exc), legacy={"field": exc.field})


def module_gate(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> None:
    if not store.module_on(conn):
        raise ApiError(404, "feature_disabled", OFF_HE)


open_router = APIRouter()
router = APIRouter(dependencies=[Depends(module_gate)])
display_router = APIRouter()  # no login: the TV feed (token in X-Board-Token)
page_router = APIRouter()  # no login: the static TV page at /b/{slug}


def _can(conn: sqlite3.Connection, principal: Principal) -> dict[str, bool]:
    anywhere = set(permissions_anywhere(conn, principal))
    return {
        "view": PERM_VIEW in anywhere or has_any_binding(conn, principal),
        "manage": PERM_MANAGE in anywhere,
        "manage_all": authorize(conn, principal, PERM_MANAGE, INSTALLATION).allowed,
        "push": PERM_PUSH in anywhere,
        "delete": PERM_DELETE in anywhere,
        "boards": authorize(conn, principal, PERM_BOARDS, INSTALLATION).allowed,
        "configure": authorize(conn, principal, "system.configure", INSTALLATION).allowed,
    }


def _need_anywhere(conn: sqlite3.Connection, principal: Principal, permission: str) -> None:
    if permission in permissions_anywhere(conn, principal):
        return
    audit(conn, actor=principal, action=permission, decision="denied", resource_type="installation", resource_id="*", reason="no_binding")
    raise ApiError(403, "forbidden", "אין הרשאה ללוח ההודעות.", details={"permission": permission})


def _need_reader(conn: sqlite3.Connection, principal: Principal) -> None:
    """Reading is open to every signed-in user with a live binding (a notice is filtered by its audience anyway); `notices.view` is the
    explicit grant for a principal without one. Not a role permission of viewer / operator / editor: adding a permission to those roles
    would raise every delegated administrator's ceiling check (a delegated admin whose own role lacks it could no longer hand out viewer)."""
    if PERM_VIEW in permissions_anywhere(conn, principal) or has_any_binding(conn, principal):
        return
    audit(conn, actor=principal, action=PERM_VIEW, decision="denied", resource_type="installation", resource_id="*", reason="no_binding")
    raise ApiError(403, "forbidden", "אין הרשאה ללוח ההודעות.", details={"permission": PERM_VIEW})


def _may_manage(conn: sqlite3.Connection, principal: Principal, audience: dict[str, Any]) -> bool:
    """Section 5.2: installation-wide manage writes any audience; a scoped manager only floors (and areas on them) inside his scope.
    NOTICES-PLACE-2830: a floor that is named is asked for both; everybody, a group and a role are people and name no floor."""
    wide = authorize(conn, principal, PERM_MANAGE, INSTALLATION).allowed
    if audience.get("everyone") or (not wide and (audience.get("groups") or audience.get("roles"))):
        return wide
    floors = list(audience.get("floors") or []) + aud._area_floors(conn, list(audience.get("areas") or []))
    if wide:
        return not any(authorize(conn, principal, PERM_MANAGE, ("floor", f)).reason == "explicit_deny" for f in floors)
    return bool(floors) and all(authorize(conn, principal, PERM_MANAGE, ("floor", f)).allowed for f in floors)


def _manages(conn: sqlite3.Connection, principal: Principal, n: dict[str, Any]) -> bool:
    """`_may_manage` of a stored notice. NOTICES-PLACE-2830: one that is addressed to nobody lives on its boards alone, so it is decided at their buildings."""
    audience = aud.parse(n["audience_json"])
    if not _may_manage(conn, principal, audience):
        return False
    return bool(audience) or not any(_kept_from(conn, principal, PERM_MANAGE, store.get_board(conn, b)) for b in store.boards_of(conn, [n["id"]])[n["id"]])


def _require_manage(conn: sqlite3.Connection, principal: Principal, audience: dict[str, Any], notice_id: str = "*") -> None:
    if _may_manage(conn, principal, audience):
        return
    audit(conn, actor=principal, action=PERM_MANAGE, decision="denied", resource_type="notice", resource_id=notice_id, reason="audience_out_of_scope")
    raise ApiError(403, "audience_out_of_scope", "קהל היעד מחוץ לתחום ההרשאה שלך.")


def _need_push(conn: sqlite3.Connection, principal: Principal, explicit: bool | None, notice_id: str = "*") -> None:
    """An explicit tick of the push checkbox needs `notices.push` (section 6); the installation's default needs nothing from the author."""
    if explicit is not True or PERM_PUSH in permissions_anywhere(conn, principal):
        return
    audit(conn, actor=principal, action=PERM_PUSH, decision="denied", resource_type="notice", resource_id=notice_id, reason="no_binding")
    raise ApiError(403, "forbidden", "אין הרשאה לשלוח התראה על הודעה.", details={"permission": PERM_PUSH})


def _publish_and_push(conn: sqlite3.Connection, principal: Principal, request: Request, n: dict[str, Any], explicit: bool | None) -> dict[str, Any]:
    """Publishes a draft, then sends the push once when it is wanted (inside the same transaction); returns the push result."""
    store.publish(conn, n["id"], principal.user_id)
    audit(conn, actor=principal, action="notices.publish", decision="allowed", resource_type="notice", resource_id=n["id"], request_id=_rid(request))
    published = store.get_notice(conn, n["id"])
    res = npush.send(conn, published, principal.user_id, explicit=explicit)  # type: ignore[arg-type]
    if res["requested"]:
        audit(conn, actor=principal, action="notices.push", decision="allowed" if res["sent"] else "denied", resource_type="notice", resource_id=n["id"],
              request_id=_rid(request), details={"recipients": res["recipients"], "sent": res["sent"], **({"error": res["error"]} if "error" in res else {})})
    return res


# ---------------------------------------------------------------- the module (answers while off)

@open_router.get("/notices/module")
def module_state(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return {"enabled": store.module_on(conn), "can": _can(conn, principal)}


class SettingsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: bool | None = None
    default_days: int | None = None
    default_severity: Literal["info", "alert"] | None = None
    push_default: Literal["by_severity", "always", "never"] | None = None
    reads_names: bool | None = None
    retention_days: int | None = None
    home_empty: Literal["hide", "line"] | None = None
    show_places_tree: bool | None = None  # NOTICEDEL-295
    boards_remote: bool | None = None
    boards_max: int | None = None
    weather_entity: str | None = Field(default=None, max_length=200)
    weather_fallback: bool | None = None
    news_custom: bool | None = None
    building_name: str | None = Field(default=None, max_length=60)
    boards_origin: str | None = Field(default=None, max_length=220)
    conn_total: int | None = None  # NOTICECAPS-295: validated in model.settings_values (4..256)
    conn_per_address: int | None = None  # NOTICECAPS-295: validated in model.settings_values (1..64)
    # TV-CHIPS-2381: the sources of the parking / gym chips (entity ids; validated in model.settings_values, at most 8 each)
    parking_entities: list[str] | None = None
    gym_entities: list[str] | None = None
    # BOARD-ANSWERS-2400 (Q16 = A): "הפוך" - the picked on / off entities read the other way round (a subset of the sources above)
    parking_inverted: list[str] | None = None
    gym_inverted: list[str] | None = None


def _weather_entities(conn: sqlite3.Connection) -> list[dict[str, str]]:
    return [{"entity_id": r["entity_id"], "name": r["name"] or r["entity_id"]}
            for r in rstore.weather_entities(conn)]


@open_router.get("/notices/settings")
def get_settings(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    can = _can(conn, principal)
    if not (can["configure"] or can["boards"]):
        require(conn, principal, "system.configure", INSTALLATION)
    s = store.settings(conn)
    data_dir = settings_of(request).data_dir
    return {"settings": s, "can": can, "weather_entities": _weather_entities(conn), "company_logo": disp.has_company_logo(data_dir),
            # TV-CHIPS-2381: what the parking / gym source pickers may offer (read-only lists of the state mirror)
            "info_entities": {k: ninfo.candidates(conn, k) for k in model.INFO_SOURCE_KINDS},
            "listener": bool(getattr(settings_of(request), "notice_boards", False)), "building_fallback": disp.fallback_name(conn)}


@open_router.patch("/notices/settings")
def patch_settings(body: SettingsIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    patch = body.model_dump(exclude_none=True)
    try:
        patch = model.with_info_invert(patch, store.settings(conn))  # BOARD-ANSWERS-2400: "הפוך" stays a subset of the sources
        values = model.settings_values(patch)
    except Invalid as exc:
        raise _invalid(exc)
    changed = store.write_settings(conn, values)
    if "notices.enabled" in changed:
        audit(conn, actor=principal, action="notices.module.enable" if changed["notices.enabled"] == "true" else "notices.module.disable",
              decision="allowed", resource_type="installation", resource_id="notices", request_id=_rid(request))
    if changed:
        audit(conn, actor=principal, action="notices.settings.update", decision="allowed", resource_type="installation", resource_id="notices",
              request_id=_rid(request), details={"keys": sorted(changed)})
    return {"settings": store.settings(conn)}


def _logo_path(request: Request) -> Path:
    return Path(settings_of(request).data_dir) / "notices" / "company-logo.png"


@open_router.put("/notices/settings/logo")
def put_logo(request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The developer / management-company logo of the TV boards (CR-LOGOS295 is not in this build: the boards keep their own copy).
    PNG or JPEG up to 1 MB, decoded and re-encoded to a clean PNG (the bill-logo pipeline); SVG and anything else is refused."""
    require(conn, principal, "system.configure", INSTALLATION)
    from ..services.bill_pdf_logo import LogoError, sanitize_logo

    data = file.file.read(1_000_001)
    try:
        png = sanitize_logo(data)
    except LogoError as exc:
        raise ApiError(422, "logo_refused", "הלוגו: PNG או JPEG עד 1MB.", details={"reason": str(exc)})
    path = _logo_path(request)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)
    rstore.touch_boards(conn, model.iso(store.utcnow()))
    audit(conn, actor=principal, action="notices.logo.update", decision="allowed", resource_type="installation", resource_id="notices", request_id=_rid(request))
    return {"company_logo": True}


@open_router.delete("/notices/settings/logo")
def delete_logo(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    path = _logo_path(request)
    if path.is_file():
        path.unlink()
    rstore.touch_boards(conn, model.iso(store.utcnow()))
    audit(conn, actor=principal, action="notices.logo.delete", decision="allowed", resource_type="installation", resource_id="notices", request_id=_rid(request))
    return {"company_logo": False}


@open_router.get("/notices/settings/logo")
def get_logo(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    _need_reader(conn, principal)
    path = _logo_path(request)
    if not path.is_file():
        raise ApiError(404, "not_found", "אין לוגו.")
    return Response(path.read_bytes(), media_type="image/png", headers={"Cache-Control": "private, max-age=60"})


# ---------------------------------------------------------------- NOTICERSS-295: the editable news (RSS) sources
# The permission is the settings' (`system.configure`), exactly like the module settings; read-only for notices.boards (the board editor's picker).

class NewsSourceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str | None = Field(default=None, max_length=24)
    name: str = Field(max_length=200)
    url: str = Field(max_length=2048)
    enabled: bool = Field(default=True, strict=True)


class NewsSourcesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    sources: list[NewsSourceIn] = Field(max_length=50)


def _news_out(conn: sqlite3.Connection) -> dict[str, Any]:
    return {"sources": news_sources.listing(conn), "max": news_sources.SOURCES_MAX, "name_max": news_sources.NAME_MAX}


@open_router.get("/notices/news-sources", **wire(W.NoticeNewsSources))
def get_news_sources(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The news-source list with each feed's health (NOTICE-NEWS-FEEDS-2500: last good fetch, last failure reason)."""
    can = _can(conn, principal)
    if not (can["configure"] or can["boards"]):
        require(conn, principal, "system.configure", INSTALLATION)
    return _news_out(conn)


@open_router.put("/notices/news-sources", **wire(W.NoticeNewsSources))
def put_news_sources(body: NewsSourcesIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The whole list at once (the order sent is the order shown). A raw-URL feed of a board that is sent here is adopted under its name."""
    require(conn, principal, "system.configure", INSTALLATION)
    try:
        items = news_sources.replace(conn, [x.model_dump() for x in body.sources])
    except Invalid as exc:
        raise _invalid(exc)
    rstore.touch_boards(conn, model.iso(store.utcnow()))
    audit(conn, actor=principal, action="notices.news_sources.update", decision="allowed", resource_type="installation", resource_id="notices",
          request_id=_rid(request), details={"count": len(items), "enabled": sum(1 for s in items if s["enabled"])})
    return _news_out(conn)


@open_router.patch("/notices/news-sources", **wire(W.NoticeNewsSources))
def change_news_sources(body: FormChange, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """The list as it is on the screen and as it was when it was opened (LOST-EDITS-REST-B-2830): what another person saved in other sources meanwhile stays, and
    so does his order when this person did not change it. `was` has no source that is only on a board: such a one is new to the list."""
    require(conn, principal, "system.configure", INSTALLATION)
    now = {"sources": [{k: s[k] for k in ("id", "name", "url", "enabled")} for s in news_sources.load(conn)]}
    merged = shared_rows.merge(now, body.was, body.changes, rows=("sources",), ordered=("sources",))
    try:
        sent = NewsSourcesIn(sources=merged["sources"])
    except ValidationError as exc:
        raise field_error("רשימת מקורות החדשות אינה תקינה.", ["sources"]) from exc
    return put_news_sources(sent, request, principal, conn)


@open_router.put("/notices/news-sources/{source_id}/logo", **wire(W.NoticeNewsSources))
def put_news_logo(source_id: str, request: Request, file: UploadFile = File(...), principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    from ..services.bill_pdf_logo import LogoError

    data = file.file.read(news_sources.LOGO_UPLOAD_BYTES + 1)
    try:
        news_sources.put_logo(conn, source_id, data)
    except KeyError:
        raise ApiError(404, "not_found", "המקור לא נמצא.")
    except LogoError as exc:
        raise ApiError(422, "logo_refused", "הלוגו: PNG או JPEG עד 300KB.", details={"reason": str(exc)})
    rstore.touch_boards(conn, model.iso(store.utcnow()))
    audit(conn, actor=principal, action="notices.news_logo.update", decision="allowed", resource_type="installation", resource_id="notices", request_id=_rid(request))
    return _news_out(conn)


@open_router.delete("/notices/news-sources/{source_id}/logo", **wire(W.NoticeNewsSources))
def delete_news_logo(source_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    require(conn, principal, "system.configure", INSTALLATION)
    try:
        news_sources.remove_logo(conn, source_id)
    except KeyError:
        raise ApiError(404, "not_found", "המקור לא נמצא.")
    rstore.touch_boards(conn, model.iso(store.utcnow()))
    audit(conn, actor=principal, action="notices.news_logo.delete", decision="allowed", resource_type="installation", resource_id="notices", request_id=_rid(request))
    return _news_out(conn)


@open_router.get("/notices/news-sources/{source_id}/logo")
def get_news_logo(source_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    _need_reader(conn, principal)
    got = news_sources.read_logo(conn, source_id)
    if got is None:
        raise ApiError(404, "not_found", "אין לוגו.")
    return Response(got[1], media_type=got[0], headers={"Cache-Control": "private, max-age=60"})


@display_router.get("/notices/display/{slug}/news-logo/{source_id}")
def display_news_logo(slug: str, source_id: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request))
    return _respond(_display_service(request).news_logo(req, source_id))


# ---------------------------------------------------------------- boards (notices.boards) - before /notices/{notice_id}

class BoardIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=model.BOARD_NAME_MAX)
    slug: str = Field(min_length=1, max_length=model.SLUG_MAX)
    display: dict[str, Any] | None = None


class BoardPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=model.BOARD_NAME_MAX)
    enabled: bool | None = None
    display: dict[str, Any] | None = None
    # MULTI-BUILDING-HOME-2500 (owner Q68): the building the board belongs to ("" = the whole site); its greeting uses that building's name
    building_id: str | None = Field(default=None, max_length=64)


class ItemsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    notice_ids: list[str] = Field(max_length=200)


class ControlIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    cmd: Literal["next", "prev", "pause", "play"]


class PreviewIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display: dict[str, Any] | None = None


def _kept_from(conn: sqlite3.Connection, principal: Principal, permission: str, board: dict[str, Any] | None) -> bool:
    """NOTICES-PLACE-2830: the board belongs to a building where `permission` is refused to him, or where he holds it on no floor either."""
    building = (board or {}).get("building_id")
    if not building:
        return False
    there = authorize(conn, principal, permission, ("building", building))
    return not there.allowed and (there.reason == "explicit_deny" or not any(
        authorize(conn, principal, permission, ("floor", f["id"])).allowed for f in catalog_store.building_floors(conn, building)))


def _need_at(conn: sqlite3.Connection, principal: Principal, permission: str, board_ids: Iterable[str]) -> None:
    """The audited 403 of the first of these boards that belongs to a building where `permission` is refused to him."""
    for board_id in board_ids:
        board = store.get_board(conn, board_id)
        if board is not None and _kept_from(conn, principal, permission, board):
            require(conn, principal, permission, ("building", board["building_id"]))


def _need_shown(conn: sqlite3.Connection, principal: Principal, notice_id: str) -> None:
    """What a notice says or its state is changed by who manages the notices at every board that shows it, as `_need_slide` for a slide."""
    _need_at(conn, principal, PERM_MANAGE, store.boards_of(conn, [notice_id])[notice_id])


def _need_boards(conn: sqlite3.Connection, principal: Principal, request: Request) -> Principal:
    """The boards permission, asked at the building too when the route names a board of one."""
    require(conn, principal, PERM_BOARDS, INSTALLATION)
    if "board_id" in request.path_params:
        _need_at(conn, principal, PERM_BOARDS, [request.path_params["board_id"]])
    return principal


def _boards_ro(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    return _need_boards(conn, principal, request)


def _boards_w(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    return _need_boards(conn, principal, request)


class TvDefaultsIn(BaseModel):
    """TVOPT-295: the installation defaults of the four TV options (validated again by model.tv_defaults_values)."""
    model_config = ConfigDict(extra="forbid")
    header: str | None = None
    updated: str | None = None
    space: str | None = None
    night_logo: str | None = None
    weather_days: StrictInt | None = None
    idle_logo: str | None = None  # TVNOTICE2-297: the idle board's logos (sw / both)
    # BOARDV2-297: the V2 board options (design, default layout, tenant logo size, portrait order, "next arrivals" row)
    design: str | None = None
    board_layout: str | None = None
    co_size: str | None = None
    portrait_order: str | None = None
    next_row: str | None = None
    # LOBBY-STYLES-2300: the lobby styles' behaviour settings
    live_bg: str | None = None
    systems_status: str | None = None
    urgent_screen: str | None = None
    # TV-SETTINGS-2380: the TV fit options (portrait chips rows / drop, the safe-area margin in whole percent 0..5)
    portrait_chips: str | None = None
    safe_margin: StrictInt | None = None


@router.get("/notices/tv-defaults", **wire(W.NoticeTvDefaults))
def get_tv_defaults(principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    st = store.settings(conn)
    return {"tv_defaults": st["tv_defaults"], "tv2_defaults": st["tv2_defaults"]}


@router.put("/notices/tv-defaults", **wire(W.NoticeTvDefaults))
def put_tv_defaults(body: TvDefaultsIn, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """TVOPT-295: the defaults every board follows where it did not choose its own value - the same permission as a board's screen
    settings (notices.boards)."""
    try:
        values = model.tv_defaults_values(body.model_dump(exclude_none=True))
    except Invalid as exc:
        raise _invalid(exc)
    # TV-CHIPS-2381: an administrator's choice is stored even when it equals the factory value, so a later change of a factory value
    # (2.38.1: portrait_chips rows -> drop) never moves a choice someone made; the audit still lists only real changes.
    changed = store.write_settings(conn, values, pin=True)
    if changed:
        audit(conn, actor=principal, action="notices.tv_defaults.update", decision="allowed", resource_type="installation", resource_id="notices",
              request_id=_rid(request), details={"keys": sorted(changed)})
    st = store.settings(conn)
    return {"tv_defaults": st["tv_defaults"], "tv2_defaults": st["tv2_defaults"]}


def _board_out(b: dict[str, Any], counts: dict[str, int]) -> dict[str, Any]:
    display = model.load_display(b["display_json"])
    return {"id": b["id"], "name": b["name"], "slug": b["slug"], "enabled": bool(b["enabled"]), "display": display,
            "has_token": bool(b["token_hash"]), "has_stored_link": bool(b.get("token_sealed")), "token_rotated_at": b["token_rotated_at"], "last_seen_at": b["last_seen_at"],
            "item_count": counts.get(b["id"], 0), "created_at": b["created_at"], "updated_at": b["updated_at"],
            "news_unset": model.news_unset(display),  # NOTICE-NEWS-EMPTY-2500: news on, no source chosen (the TV shows no news)
            **({"building_id": b["building_id"]} if b.get("building_id") else {})}  # MULTI-BUILDING-HOME-2500 (Q68): only when set


def _news_audit(conn: sqlite3.Connection, before: list[dict[str, Any]], after: list[dict[str, Any]]) -> dict[str, Any]:
    """NOTICE-NEWS-EMPTY-2500: a display save records how many news sources the board had before and after, and which ones were removed -
    by the source list's id only, never a URL (a raw-URL feed the list does not know is recorded as "custom")."""
    kept = {f["url"] for f in after}
    by_url = {s["url"]: s["id"] for s in news_sources.load(conn)}
    removed = [f.get("id") or by_url.get(f["url"]) or "custom" for f in before if f["url"] not in kept]
    return {"news_feeds_before": len(before), "news_feeds_after": len(after), "news_feeds_removed": removed}


def _board_or_404(conn: sqlite3.Connection, board_id: str) -> dict[str, Any]:
    b = store.get_board(conn, board_id)
    if b is None:
        raise ApiError(404, "not_found", "הלוח לא נמצא.")
    return b


@router.get("/notices/boards", **wire(tagged("full", W.NoticeBoardListBrief, W.NoticeBoardListFull)))
def list_boards(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Every board for notices.boards; the enabled boards' names only for a notice manager (the compose dialog's chips)."""
    can = _can(conn, principal)
    if not can["boards"]:
        _need_anywhere(conn, principal, PERM_MANAGE)
        return {"boards": [{"id": b["id"], "name": b["name"], "slug": b["slug"], "enabled": bool(b["enabled"])} for b in store.list_boards(conn)
                           if not _kept_from(conn, principal, PERM_MANAGE, b)], "full": False}
    counts = store.item_counts(conn)
    s = store.settings(conn)
    out: dict[str, Any] = {"boards": [_board_out(b, counts) for b in store.list_boards(conn) if not _kept_from(conn, principal, PERM_BOARDS, b)], "full": True, "max": s["boards_max"], "remote": s["boards_remote"]}
    from ..services import home_buildings

    choices = home_buildings.building_choices(conn)  # MULTI-BUILDING-HOME-2500 (Q68): the building picker, only on a multi-building site
    if choices is not None:
        out["buildings"] = choices
    return out


@router.post("/notices/boards", **wire(W.NoticeBoardCreated))
def create_board(body: BoardIn, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    s = store.settings(conn)
    if len(store.list_boards(conn)) >= s["boards_max"]:
        raise ApiError(409, "boards_limit", tpl("אפשר עד {boards_max} לוחות תצוגה.", boards_max=s['boards_max']))
    try:
        slug = model.clean_slug(body.slug)
        name = model.clean_text(body.name, "name", model.BOARD_NAME_MAX, required=True)
        display = model.merge_display(model.default_display(), body.display or {})
        board, token = store.create_board(conn, principal.user_id, name, slug, display)
    except Invalid as exc:
        raise _invalid(exc)
    store.set_sealed_token(conn, board["id"], cstore.seal_notice_board_token(settings_of(request).data_dir, board["id"], token))
    board = store.get_board(conn, board["id"]) or board
    audit(conn, actor=principal, action="notices.board.create", decision="allowed", resource_type="notice_board", resource_id=board["id"], request_id=_rid(request))
    return {"board": _board_out(board, {}), "token": token}


@router.get("/notices/boards/{board_id}", **wire(W.NoticeBoardDetail))
def get_board(board_id: str, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    b = _board_or_404(conn, board_id)
    items = store.board_notices(conn, b["id"])
    now = store.utcnow()
    return {"board": _board_out(b, store.item_counts(conn)),
            "notices": [{**_notice_brief(n), "state": model.effective_state(n, now), "position": n["position"]} for n in items]}


@router.patch("/notices/boards/{board_id}", **wire(W.NoticeBoardOnly))
def patch_board(board_id: str, body: BoardPatch, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    b = _board_or_404(conn, board_id)
    cols: dict[str, Any] = {}
    try:
        if body.name is not None:
            cols["name"] = model.clean_text(body.name, "name", model.BOARD_NAME_MAX, required=True)
        if body.enabled is not None:
            cols["enabled"] = body.enabled
        if body.display is not None:
            d = model.merge_display(model.load_display(b["display_json"]), body.display)
            if d["hold"] and not rstore.board_has_notice(conn, b["id"], d["hold"]):
                raise Invalid("display.hold", "ההשהיה: הודעה שאינה בלוח.")
            configured = {s["code"] for s in transit_model.load_config(get_setting(conn, transit_model.CONFIG_KEY, ""))["stops"]}
            if any(c not in configured for c in d["transit"]["stops"]):  # BUSTIMES-295: a screen picks among the installation's stops
                raise Invalid("display.transit.stops", "תחנה שאינה מוגדרת בהגדרות תחבורה ציבורית.")
            if not store.settings(conn)["news_custom"]:
                curated = news_sources.allowed_urls(conn)  # NOTICERSS-295: the editable list (the curated seed until it is first saved)
                if any(f["url"] not in curated for f in d["news"]["feeds"]):
                    raise Invalid("display.news.feeds", "רק מקורות מהרשימה.")
            cols["display"] = d
        if body.building_id is not None:  # MULTI-BUILDING-HOME-2500 (Q68): "" = the whole site; a building must be live
            from ..services import home_buildings

            if body.building_id and not home_buildings.is_live_building(conn, body.building_id):
                raise ApiError(422, "building_not_found", "הבניין לא נמצא.", details={"fields": ["building_id"]})
            if body.building_id:
                require(conn, principal, PERM_BOARDS, ("building", body.building_id))
            cols["building_id"] = body.building_id or None
    except Invalid as exc:
        raise _invalid(exc)
    nb = store.update_board(conn, b["id"], principal.user_id, cols) if cols else b
    action = "notices.board.disable" if body.enabled is False and b["enabled"] else "notices.board.update"
    details: dict[str, Any] = {"keys": sorted(k for k in cols)}
    if body.display is not None:
        # TV-SETTINGS-2380: the TV fit options are audited by name and new value (a change of the board's own choice, or its return to the default)
        before = model.load_display(b["display_json"])
        fit = {k: cols["display"].get(k) for k in model.TV_FIT_KEYS if cols["display"].get(k) != before.get(k)}
        if fit:
            details["tv_fit"] = fit
        old = {f["url"] for f in before["news"]["feeds"]}
        curated = news_sources.allowed_urls(conn)
        details["custom_feeds_added"] = len([f for f in cols["display"]["news"]["feeds"] if f["url"] not in old and f["url"] not in curated])
        details.update(_news_audit(conn, before["news"]["feeds"], cols["display"]["news"]["feeds"]))
        if model.news_unset(cols["display"]):
            details["news_unset"] = True
    audit(conn, actor=principal, action=action, decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request), details=details)
    return {"board": _board_out(nb, store.item_counts(conn))}


@router.post("/notices/boards/{board_id}/rotate-token", **wire(W.NoticeBoardNewToken))
def rotate_token(board_id: str, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    b = _board_or_404(conn, board_id)
    token = store.rotate_token(conn, b["id"], principal.user_id)
    store.set_sealed_token(conn, b["id"], cstore.seal_notice_board_token(settings_of(request).data_dir, b["id"], token))
    audit(conn, actor=principal, action="notices.board.rotate", decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request))
    return {"token": token, "board": _board_out(store.get_board(conn, b["id"]), store.item_counts(conn))}  # type: ignore[arg-type]


@router.get("/notices/boards/{board_id}/link", **wire(W.NoticeBoardLink))
def stored_link(board_id: str, request: Request, response: Response, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """NOTICEPERM-295: the permanent TV link - the SAME token every time, for an administrator only (notices.boards). Never logged; the audit row carries no value."""
    b = _board_or_404(conn, board_id)
    if not b.get("token_sealed"):
        # BOARD-ANSWERS-2400: the copy is kept the next time the board's TV connects (display.capture_link)
        raise ApiError(409, "no_stored_link", "ללוח הזה עוד אין עותק שמור של הקישור. הוא יישמר בפעם הבאה שהטלוויזיה מתחברת.")
    try:
        token = cstore.open_notice_board_token(settings_of(request).data_dir, b["id"], b["token_sealed"])
    except cstore.SecretError:
        raise ApiError(409, "no_stored_link", "הקישור השמור לא נפתח. אפשר להנפיק קישור חדש.")
    response.headers["Cache-Control"] = "no-store"
    audit(conn, actor=principal, action="notices.board.link_read", decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request))
    return {"token": token}


@router.post("/notices/boards/{board_id}/issue-link", **wire(W.NoticeBoardNewToken))
def issue_link(board_id: str, request: Request, response: Response, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """NOTICEPERM-295: for a board saved before the stored token existed (hash only): create the stored token ONCE (the old link stops working,
    as in a re-issue). A board that already has one answers 409 - read it with GET .../link."""
    b = _board_or_404(conn, board_id)
    if b.get("token_sealed"):
        raise ApiError(409, "link_exists", "ללוח כבר יש קישור שמור.")
    token = store.rotate_token(conn, b["id"], principal.user_id)
    store.set_sealed_token(conn, b["id"], cstore.seal_notice_board_token(settings_of(request).data_dir, b["id"], token))
    response.headers["Cache-Control"] = "no-store"
    audit(conn, actor=principal, action="notices.board.issue_link", decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request))
    return {"token": token, "board": _board_out(store.get_board(conn, b["id"]), store.item_counts(conn))}  # type: ignore[arg-type]


@router.delete("/notices/boards/{board_id}", **wire(W.NoticeDeleted))
def delete_board(board_id: str, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    b = _board_or_404(conn, board_id)
    store.delete_board(conn, b["id"], principal.user_id)
    audit(conn, actor=principal, action="notices.board.delete", decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request))
    return {"deleted": True}


@router.put("/notices/boards/{board_id}/items", **wire(W.NoticeBoardItems))
def put_items(board_id: str, body: ItemsIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_anywhere(conn, principal, PERM_MANAGE)
    b = _board_or_404(conn, board_id)
    _need_at(conn, principal, PERM_MANAGE, [b["id"]])
    try:
        store.set_board_items(conn, b["id"], body.notice_ids, may_add=lambda n: _manages(conn, principal, n))
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.board.items", decision="allowed", resource_type="notice_board", resource_id=b["id"], request_id=_rid(request),
          details={"count": len(body.notice_ids)})
    return {"notice_ids": [n["id"] for n in store.board_notices(conn, b["id"])]}


@router.patch("/notices/boards/{board_id}/items", **wire(W.NoticeBoardItems))
def change_items(board_id: str, body: FormChange, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """LOST-EDITS-REST-2830: the notices this screen put on the board or took off it, over what is on it now. The order of the others stays, a new
    one comes last (the PUT sets an order)."""
    _need_anywhere(conn, principal, PERM_MANAGE)
    b = _board_or_404(conn, board_id)
    _need_at(conn, principal, PERM_MANAGE, [b["id"]])
    now = [n["id"] for n in store.board_notices(conn, b["id"])]
    merged = shared_edit.merge({"notice_ids": now}, body.was, body.changes, lists=("notice_ids",))
    try:
        ids = ItemsIn.model_validate(merged).notice_ids
    except ValidationError:
        raise field_error("ערך לא תקין.", ["notice_ids"]) from None
    return put_items(board_id, ItemsIn(notice_ids=[*(i for i in now if i in ids), *(i for i in ids if i not in now)]), request, principal, conn)


@router.post("/notices/boards/{board_id}/preview", **wire(W.NoticeBoardFeed))
def preview(board_id: str, body: PreviewIn, request: Request, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The Settings preview: the TV's own payload through the session, with the draft display settings when given."""
    b = _board_or_404(conn, board_id)
    d = None
    if body.display is not None:
        try:
            d = model.merge_display(model.load_display(b["display_json"]), body.display)
        except Invalid as exc:
            raise _invalid(exc)
    return disp.preview_feed(conn, b, d, settings_of(request).data_dir)


@router.get("/notices/boards/{board_id}/preview", **wire(W.NoticeBoardFeed))
def preview_get(board_id: str, request: Request, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return disp.preview_feed(conn, _board_or_404(conn, board_id), None, settings_of(request).data_dir)


@router.post("/notices/boards/{board_id}/transit", **wire(W.NoticeTransitDigest))
def preview_board_transit(board_id: str, body: PreviewIn, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """BUSTIMES-295: the digest the Settings preview draws (the saved settings, or a draft `display`)."""
    b = _board_or_404(conn, board_id)
    try:
        d = model.merge_display(model.load_display(b["display_json"]), body.display) if body.display else None
    except Invalid as exc:
        raise _invalid(exc)
    return disp.preview_transit(conn, b, d, store.utcnow())


@router.post("/notices/boards/{board_id}/control", **wire(W.NoticeBoardControl))
def control(board_id: str, body: ControlIn, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Section 8.6: next / previous / pause / play on the real TVs of a board, through the feed's `control` field (a 60 s lease)."""
    b = _board_or_404(conn, board_id)
    ctl = store.set_control(conn, b["id"], body.cmd)
    return {"control": {"seq": ctl["seq"], "cmd": ctl["cmd"]}}


# ---------------------------------------------------------------- notices

class NoticeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(max_length=model.TITLE_MAX * 2)
    body: str = Field(default="", max_length=model.BODY_MAX * 2)
    severity: Literal["info", "alert", "critical"] | None = None
    starts_at: str | None = Field(default=None, max_length=40)
    ends_at: str | None = Field(default=None, max_length=40)
    until_archived: bool = False
    pinned: bool | None = None
    dwell_s: int | None = None
    when_text: str | None = Field(default=None, max_length=model.WHEN_MAX * 2)
    audience: dict[str, Any] | None = None
    boards: list[str] | None = Field(default=None, max_length=50)
    publish: bool = False
    push: bool | None = None  # NOTICEPUSH-295: the author's tick; None = the installation's default (notices.push_default)
    client_request_id: str | None = sent_once.request_id_field()  # SEND-ONCE-2820: one id while the compose dialog is open


class PublishIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    push: bool | None = None
    revision: str | None = Field(default=None, max_length=64)  # LOST-EDITS-2820: the notice the person saw; omitted = whatever is stored


class ResendIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: str | None = Field(default=None, max_length=64)
    client_request_id: str | None = sent_once.request_id_field()  # SEND-ONCE-2820


class NoticePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str | None = Field(default=None, max_length=model.TITLE_MAX * 2)
    body: str | None = Field(default=None, max_length=model.BODY_MAX * 2)
    severity: Literal["info", "alert", "critical"] | None = None
    starts_at: str | None = Field(default=None, max_length=40)
    ends_at: str | None = Field(default=None, max_length=40)
    until_archived: bool | None = None
    pinned: bool | None = None
    dwell_s: int | None = None
    clear_dwell: bool = False
    when_text: str | None = Field(default=None, max_length=model.WHEN_MAX * 2)
    audience: dict[str, Any] | None = None
    boards: list[str] | None = Field(default=None, max_length=50)
    push: bool | None = None  # a draft remembers the tick (push_requested)
    revision: str | None = Field(default=None, max_length=64)  # LOST-EDITS-2820: the notice the form was opened on; omitted = whatever is stored


class AudienceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    audience: dict[str, Any]


def _parse_time(value: str | None, field: str) -> dt.datetime | None:
    if value in (None, ""):
        return None
    t = model.parse_iso(value)
    if t is None:
        raise Invalid(field, "תאריך לא תקין.")
    return t


def _dwell(v: int | None) -> int | None:
    if v is None:
        return None
    if not model.DWELL_MIN <= v <= model.DWELL_MAX:
        raise Invalid("dwell_s", tpl("זמן הצגה: {dwell_min}-{dwell_max} שניות.", dwell_min=model.DWELL_MIN, dwell_max=model.DWELL_MAX))
    return v


def _notice_brief(n: dict[str, Any]) -> dict[str, Any]:
    return {"id": n["id"], "title": n["title"], "severity": n["severity"], "starts_at": n["starts_at"], "ends_at": n["ends_at"], "pinned": bool(n["pinned"])}


def _revision(n: dict[str, Any], boards: list[str]) -> str:
    """LOST-EDITS-2820: what the compose dialog edits, and whether it is a draft (services/shared_edit.py)."""
    return shared_edit.revision({**{k: n[k] for k in ("title", "body", "severity", "status", "starts_at", "ends_at", "dwell_s", "when_text")}, "pinned": bool(n["pinned"]),
                                 "audience": aud.parse(n["audience_json"]), "boards": sorted(boards)})


def _expect(conn: sqlite3.Connection, n: dict[str, Any], sent: str | None) -> None:
    if sent is not None:
        shared_edit.expect(sent, _revision(n, store.boards_of(conn, [n["id"]])[n["id"]]))


def _notice_out(n: dict[str, Any], now: dt.datetime, boards: list[str], *, manager: bool, read: bool | None = None, reads: int | None = None) -> dict[str, Any]:
    out = {**_notice_brief(n), "body": n["body"], "state": model.effective_state(n, now), "dwell_s": n["dwell_s"], "when_text": n["when_text"],
           "published_at": n["published_at"], "updated_at": n["updated_at"], "boards": boards}
    if read is not None:
        out["read"] = read
    if manager:
        out["audience"] = aud.parse(n["audience_json"])
        out["status"] = n["status"]
        out["created_at"] = n["created_at"]
        out["push_requested"] = bool(n["push_requested"])
        out["pushed_at"] = n["pushed_at"]
        out["revision"] = _revision(n, boards)
        out["push_generation"] = int(n.get("push_generation") or 0)  # BOARD-MGMT-2381: how many times "שלח שוב" was used
        if reads is not None:
            out["reads"] = reads
    return out


def _visible(conn: sqlite3.Connection, principal: Principal, n: dict[str, Any], can: dict[str, bool], now: dt.datetime, cache: dict[str, Any]) -> bool:
    if can["manage"] and _manages(conn, principal, n):
        return True
    return model.effective_state(n, now) == "active" and aud.in_audience(conn, principal.user_id, aud.parse(n["audience_json"]), cache=cache)


@router.get("/notices", **wire(W.NoticesList))
def list_notices(scope: Literal["mine", "all"] = "mine", building: str | None = Query(None, max_length=120),
                 principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """MULTI-BUILDING-FILTER-2520: the reader's list (`scope=mine`) on a multi-building site names, per notice, the buildings its audience
    floors (and the floors of its audience areas) serve, and `building` narrows it to one building's notices; a notice with no floor in
    its audience (everyone / groups / roles) shows under every building. services/building_filter: display only, after the audience
    rule - a notice is never added. The managers' list (`scope=all`) is unchanged."""
    can = _can(conn, principal)
    if scope == "all":
        _need_anywhere(conn, principal, PERM_MANAGE)
    else:
        _need_reader(conn, principal)
    now = store.utcnow()
    rows = store.list_notices(conn)
    cache: dict[str, Any] = {}
    if scope == "all":
        rows = [n for n in rows if _manages(conn, principal, n)]
    else:
        rows = [n for n in rows if model.effective_state(n, now) == "active" and aud.in_audience(conn, principal.user_id, aud.parse(n["audience_json"]), cache=cache)]
    rows.sort(key=store.sort_key)
    boards = store.boards_of(conn, [n["id"] for n in rows])
    read = store.read_ids(conn, principal.user_id)
    counts = store.read_counts(conn) if scope == "all" else {}
    out: dict[str, Any] = {
        "notices": [_notice_out(n, now, boards[n["id"]], manager=scope == "all", read=n["id"] in read, reads=counts.get(n["id"], 0)) for n in rows],
        "can": can, "now": model.iso(now), "defaults": {k: store.settings(conn)[k] for k in ("default_days", "default_severity", "push_default", "home_empty", "show_places_tree")}}
    bf = building_filter.prepare(conn, building) if scope == "mine" else None
    if bf is not None:
        building_filter.apply(bf, out["notices"], [bf.place(floors=_audience_floors(conn, n)) for n in rows], out, "notices")
    return out


def _audience_floors(conn: sqlite3.Connection, n: dict[str, Any]) -> list[str]:
    """MULTI-BUILDING-FILTER-2520: the floors a notice's audience names - its floors and the floors of its areas ([] = no place: everyone,
    groups or roles only)."""
    a = aud.parse(n["audience_json"])
    return [f for f in a.get("floors") or [] if isinstance(f, str)] + aud._area_floors(conn, [x for x in a.get("areas") or [] if isinstance(x, str)])


@router.post("/notices/audience/preview", **wire(W.NoticeAudiencePreview))
def audience_preview(body: AudienceIn, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_anywhere(conn, principal, PERM_MANAGE)
    try:
        a = model.clean_audience(body.audience)
    except Invalid as exc:
        raise _invalid(exc)
    return {"users": len(aud.resolve_users(conn, a)), "in_scope": _may_manage(conn, principal, a)}


@router.get("/notices/audience/options", **wire(W.NoticeAudienceOptions))
def audience_options(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The floors, groups and built-in roles the compose dialog offers (names only)."""
    _need_anywhere(conn, principal, PERM_MANAGE)
    floors = [{"id": r["id"], "name": r["name"], "building": r["bname"]} for r in rstore.live_floors(conn)]
    groups = [{"id": r["id"], "name": r["name"]} for r in rstore.groups(conn)]
    from ..rbac import ROLE_NAMES_HE

    roles = [{"id": k, "name": v} for k, v in ROLE_NAMES_HE.items() if k in ("viewer", "operator", "editor", "site_admin", "system_admin", "kiosk")]
    # NOTICEPAGE-295: the named areas (rooms / zones) under each floor, for the page's places tree (an area in an audience resolves to its floor)
    areas = [{"id": r["id"], "name": r["name"], "floor": r["floor_id"]} for r in rstore.named_areas(conn)]
    from ..i18n import localize_for

    return {"floors": floors, "areas": areas, "groups": groups, "roles": localize_for(conn, principal, roles)}  # I18N-BACKEND-2490 (third pass): role / scope names in the reader's language


def _get_visible(conn: sqlite3.Connection, principal: Principal, notice_id: str) -> tuple[dict[str, Any], dict[str, bool]]:
    n = store.get_notice(conn, notice_id)
    can = _can(conn, principal)
    if n is None or not _visible(conn, principal, n, can, store.utcnow(), {}):
        raise ApiError(404, "not_found", "ההודעה לא נמצאה.")
    return n, can


@router.get("/notices/{notice_id}", **wire(W.NoticeOne))
def get_notice(notice_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _need_reader(conn, principal)
    n, can = _get_visible(conn, principal, notice_id)
    manager = can["manage"] and _manages(conn, principal, n)
    return {"notice": _notice_out(n, store.utcnow(), store.boards_of(conn, [n["id"]])[n["id"]], manager=manager)}


def _window(conn: sqlite3.Connection, severity: str, starts: dt.datetime | None, ends: dt.datetime | None, until_archived: bool) -> tuple[str, str | None]:
    now = store.utcnow()
    start = starts or now
    end = ends
    if end is None and not until_archived:
        end = start + dt.timedelta(days=store.settings(conn)["default_days"])
    store.validate_window(severity, start, end)
    return model.iso(start), (model.iso(end) if end else None)


@router.post("/notices", **wire(W.NoticeCreated))
def create_notice(body: NoticeIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_anywhere(conn, principal, PERM_MANAGE)
    asked = body.model_dump(exclude={"client_request_id"})
    first = _stored_before(conn, principal, body.client_request_id, asked)
    if first is not None:
        return first
    try:
        severity = body.severity or store.settings(conn)["default_severity"]
        audience = model.clean_audience(body.audience if body.audience is not None else {"everyone": True})
        starts, ends = _window(conn, severity, _parse_time(body.starts_at, "starts_at"), _parse_time(body.ends_at, "ends_at"), body.until_archived)
        data = {"title": model.clean_text(body.title, "title", model.TITLE_MAX, required=True),
                "body": model.clean_text(body.body, "body", model.BODY_MAX, multiline=True), "severity": severity,
                "starts_at": starts, "ends_at": ends, "pinned": body.pinned if body.pinned is not None else severity == "critical",
                "dwell_s": _dwell(body.dwell_s), "when_text": model.clean_text(body.when_text, "when_text", model.WHEN_MAX),
                "audience": audience, "boards": body.boards}
    except Invalid as exc:
        raise _invalid(exc)
    _require_manage(conn, principal, audience)  # tagging a notice to a TV board is part of notices.manage (section 6)
    _need_at(conn, principal, PERM_MANAGE, body.boards or [])
    _need_push(conn, principal, body.push)
    data["push_requested"] = body.push is True
    try:
        n = store.create_notice(conn, principal.user_id, data)
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.create", decision="allowed", resource_type="notice", resource_id=n["id"], request_id=_rid(request),
          details={"audience": aud.summary(conn, audience), "boards": len(body.boards or [])})
    push_res = None
    if body.publish:
        push_res = _publish_and_push(conn, principal, request, n, body.push)
        n = store.get_notice(conn, n["id"])
    out = {"notice": _notice_out(n, store.utcnow(), store.boards_of(conn, [n["id"]])[n["id"]], manager=True)}  # type: ignore[index]
    if push_res is not None:
        out["push"] = push_res
    sent_once.keep(conn, principal.user_id, body.client_request_id, "notice.create", asked, {"notice_id": n["id"], "push": push_res})  # type: ignore[index]
    return out


def _stored_before(conn: sqlite3.Connection, principal: Principal, request_id: str | None, asked: dict[str, Any]) -> dict[str, Any] | None:
    """SEND-ONCE-2820: the answer of the first press was lost and the dialog sent the notice again: the stored notice, with the ring
    that already went out. A notice changed in between is refused: it is stored, and is edited from the list."""
    try:
        seen = sent_once.earlier(conn, principal.user_id, request_id, "notice.create", asked)
    except ApiError as exc:
        if exc.code != "request_body_changed":
            raise
        raise ApiError(409, exc.code, "ההודעה כבר נשמרה בלחיצה הקודמת, בלי השינוי האחרון. סגרו את החלון ופתחו אותה מהרשימה כדי לשנות.",
                       details={"notice_id": exc.details.get("notice_id")}) from None
    if seen is None:
        return None
    n = _managed(conn, principal, seen["notice_id"])
    out = {"notice": _notice_out(n, store.utcnow(), store.boards_of(conn, [n["id"]])[n["id"]], manager=True)}
    if seen.get("push") is not None:
        out["push"] = seen["push"]
    return out


def _managed(conn: sqlite3.Connection, principal: Principal, notice_id: str) -> dict[str, Any]:
    _need_anywhere(conn, principal, PERM_MANAGE)
    n = store.get_notice(conn, notice_id)
    if n is None:
        raise ApiError(404, "not_found", "ההודעה לא נמצאה.")
    if not _manages(conn, principal, n):
        if not aud.in_audience(conn, principal.user_id, aud.parse(n["audience_json"])):
            raise ApiError(404, "not_found", "ההודעה לא נמצאה.")
        _require_manage(conn, principal, aud.parse(n["audience_json"]), notice_id)
    return n


@router.patch("/notices/{notice_id}", **wire(W.NoticeOne))
def patch_notice(notice_id: str, body: NoticePatch, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    n = _managed(conn, principal, notice_id)
    if n["status"] == "archived":
        raise ApiError(409, "archived", "הודעה בארכיון אינה נערכת.")
    _expect(conn, n, body.revision)
    data: dict[str, Any] = {}
    try:
        if body.title is not None:
            data["title"] = model.clean_text(body.title, "title", model.TITLE_MAX, required=True)
        if body.body is not None:
            data["body"] = model.clean_text(body.body, "body", model.BODY_MAX, multiline=True)
        severity = body.severity or n["severity"]
        if body.severity is not None:
            data["severity"] = body.severity
        if body.pinned is not None:
            data["pinned"] = body.pinned
        if body.clear_dwell:
            data["dwell_s"] = None
        elif body.dwell_s is not None:
            data["dwell_s"] = _dwell(body.dwell_s)
        if body.when_text is not None:
            data["when_text"] = model.clean_text(body.when_text, "when_text", model.WHEN_MAX)
        if body.audience is not None:
            data["audience"] = model.clean_audience(body.audience)
        start = _parse_time(body.starts_at, "starts_at") if body.starts_at is not None else model.parse_iso(n["starts_at"])
        if body.until_archived:
            end = None
        elif body.ends_at is not None:
            end = _parse_time(body.ends_at, "ends_at")
        else:
            end = model.parse_iso(n["ends_at"])
        store.validate_window(severity, start or store.utcnow(), end)
        if body.starts_at is not None:
            data["starts_at"] = model.iso(start)  # type: ignore[arg-type]
        if body.ends_at is not None or body.until_archived:
            data["ends_at"] = model.iso(end) if end else None
        if body.boards is not None:
            data["boards"] = body.boards
    except Invalid as exc:
        raise _invalid(exc)
    if "audience" in data:
        _require_manage(conn, principal, data["audience"], notice_id)
    # NOTICES-PLACE-2830: what it says is asked at every board that shows it (as a slide); a change of the boards alone, at those put on or taken off
    before = {*store.boards_of(conn, [notice_id])[notice_id]}
    after = {*data["boards"]} if "boards" in data else before
    _need_at(conn, principal, PERM_MANAGE, sorted(before | after if store.says_other(n, data) else before ^ after))
    if body.push is not None and n["status"] == "draft":  # a published notice never pushes again: its tick is no longer editable
        _need_push(conn, principal, body.push, notice_id)
        data["push_requested"] = body.push
    try:
        n2 = store.update_notice(conn, notice_id, principal.user_id, data)
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.update", decision="allowed", resource_type="notice", resource_id=notice_id, request_id=_rid(request),
          details={"keys": sorted(data)})
    return {"notice": _notice_out(n2, store.utcnow(), store.boards_of(conn, [notice_id])[notice_id], manager=True)}


@router.post("/notices/{notice_id}/publish", **wire(W.NoticeWithPush))
def publish(notice_id: str, request: Request, body: PublishIn | None = None, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    n = _managed(conn, principal, notice_id)
    if n["status"] != "draft":
        raise ApiError(409, "not_draft", "רק טיוטה מתפרסמת.")
    _need_shown(conn, principal, notice_id)
    _expect(conn, n, body.revision if body is not None else None)
    store.validate_window(n["severity"], model.parse_iso(n["starts_at"]) or store.utcnow(), model.parse_iso(n["ends_at"]))
    sent_tick = body.push if body is not None else None
    _need_push(conn, principal, sent_tick, notice_id)
    explicit = sent_tick if sent_tick is not None else (True if n["push_requested"] else None)  # the dialog's tick, else the draft's remembered tick
    push_res = _publish_and_push(conn, principal, request, n, explicit)
    n2 = store.get_notice(conn, notice_id)
    return {"notice": _notice_out(n2, store.utcnow(), store.boards_of(conn, [notice_id])[notice_id], manager=True), "push": push_res}  # type: ignore[arg-type]


@router.post("/notices/{notice_id}/resend", **wire(W.NoticeWithPush))
def resend(notice_id: str, request: Request, body: ResendIn | None = None, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """BOARD-MGMT-2381 (owner 03.11, answer 6A): the manual "שלח שוב" - the notice as it is now, to its audience, once more. Never automatic.
    Needs what an explicit push tick needs: notices.manage on the notice's audience and notices.push. Only a published notice that is
    still on (active or scheduled); at most once a minute; a notice without recipients (TV only) is refused. Audited (content-free)."""
    n = _managed(conn, principal, notice_id)
    if PERM_PUSH not in permissions_anywhere(conn, principal):
        audit(conn, actor=principal, action=PERM_PUSH, decision="denied", resource_type="notice", resource_id=notice_id, reason="no_binding", request_id=_rid(request))
        raise ApiError(403, "forbidden", "אין הרשאה לשלוח התראה על הודעה.", details={"permission": PERM_PUSH})
    request_id = body.client_request_id if body is not None else None
    asked = {"notice": notice_id, "revision": body.revision if body is not None else None}
    first = sent_once.earlier(conn, principal.user_id, request_id, "notice.resend", asked)
    if first is not None:  # the answer was lost: the notice did leave, so neither "wait a minute" nor another ring
        return {"notice": _notice_out(n, store.utcnow(), store.boards_of(conn, [notice_id])[notice_id], manager=True), "push": first["push"]}
    now = store.utcnow()
    if n["status"] != "published" or model.effective_state(n, now) not in ("active", "scheduled"):
        raise ApiError(409, "not_live", "רק הודעה שפורסמה ועדיין בתוקף נשלחת שוב.")
    wait = npush.resend_wait_s(conn, n, now)
    if wait:
        raise ApiError(429, "resend_too_soon", "ההודעה נשלחה לפני רגע. אפשר לשלוח שוב בעוד דקה.", retryable=True, details={"retry_after_s": wait})
    _expect(conn, n, body.revision if body is not None else None)
    res = npush.resend(conn, n, principal.user_id)
    if not res["recipients"]:
        raise ApiError(409, "no_recipients", "להודעה אין נמענים: היא מוצגת רק בלוחות.")
    audit(conn, actor=principal, action="notices.resend", decision="allowed" if res["sent"] else "denied", resource_type="notice", resource_id=notice_id,
          request_id=_rid(request), details={"recipients": res["recipients"], "sent": res["sent"], "generation": res["generation"],
                                             **({"error": res["error"]} if "error" in res else {})})
    if res["sent"]:
        sent_once.keep(conn, principal.user_id, request_id, "notice.resend", asked, {"notice_id": notice_id, "push": res})
    n2 = store.get_notice(conn, notice_id)
    return {"notice": _notice_out(n2, store.utcnow(), store.boards_of(conn, [notice_id])[notice_id], manager=True), "push": res}  # type: ignore[arg-type]


@router.post("/notices/{notice_id}/archive", **wire(W.NoticeOne))
def archive(notice_id: str, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    before = _managed(conn, principal, notice_id)
    _need_shown(conn, principal, notice_id)
    store.archive(conn, notice_id, principal.user_id)
    if before["pushed_at"]:
        npush.resolve(conn, notice_id, int(before["push_generation"] or 0), "archived")  # the inbox does not keep a dead notice as unread
    audit(conn, actor=principal, action="notices.archive", decision="allowed", resource_type="notice", resource_id=notice_id, request_id=_rid(request))
    n2 = store.get_notice(conn, notice_id)
    return {"notice": _notice_out(n2, store.utcnow(), store.boards_of(conn, [notice_id])[notice_id], manager=True)}  # type: ignore[arg-type]


EMERGENCY_PERM = "emergency.manage"  # NOTICEDEL-295: the building's emergency right; an URGENT notice that is on air is an emergency notice


@router.delete("/notices/{notice_id}", **wire(W.NoticeDeleted))
def delete_notice(notice_id: str, request: Request, confirm_live: bool = False, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """NOTICEDEL-295: real deletion. A draft goes as before (`notices.manage` inside the audience scope). A published / archived notice needs
    `notices.delete` too; one that is on air needs `confirm_live=true` (the screen's extra explicit step); an URGENT one that is on air is
    refused unless the caller also holds the emergency right (`emergency.manage`). One content-free audit row: who, when, the notice id, its status."""
    n = _managed(conn, principal, notice_id)
    _need_shown(conn, principal, notice_id)
    state = model.effective_state(n, store.utcnow())
    if n["status"] != "draft":
        if PERM_DELETE not in permissions_anywhere(conn, principal):
            audit(conn, actor=principal, action=PERM_DELETE, decision="denied", resource_type="notice", resource_id=notice_id, reason="no_binding", request_id=_rid(request))
            raise ApiError(403, "forbidden", "אין הרשאה למחוק הודעה.", details={"permission": PERM_DELETE})
        if state == "active" and n["severity"] == "critical" and not authorize(conn, principal, EMERGENCY_PERM, INSTALLATION).allowed:
            audit(conn, actor=principal, action=PERM_DELETE, decision="denied", resource_type="notice", resource_id=notice_id, reason="emergency_notice", request_id=_rid(request))
            raise ApiError(403, "emergency_notice", "הודעה דחופה שמוצגת עכשיו נמחקת רק בהרשאת חירום.", details={"permission": EMERGENCY_PERM})
        if state == "active" and not confirm_live:
            raise ApiError(409, "confirm_live_required", "ההודעה מוצגת עכשיו. נדרש אישור נוסף למחיקה.")
    store.delete_notice(conn, notice_id)
    if n["pushed_at"]:
        npush.resolve(conn, notice_id, int(n["push_generation"] or 0), "deleted")  # the inbox does not keep a deleted notice as unread
    audit(conn, actor=principal, action="notices.delete", decision="allowed", resource_type="notice", resource_id=notice_id, request_id=_rid(request),
          details={"status": n["status"], "state": state})
    return {"deleted": True}


@router.post("/notices/{notice_id}/read", **wire(W.NoticeRead))
def mark_read(notice_id: str, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_reader(conn, principal)
    _get_visible(conn, principal, notice_id)
    store.mark_read(conn, notice_id, principal.user_id)
    return {"read": True}


@router.get("/notices/{notice_id}/reads", **wire(W.NoticeReads))
def reads(notice_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Who read (owner decision 2026-10-24: names visible to notice managers; `notices.reads_names = false` -> counts only)."""
    n = _managed(conn, principal, notice_id)
    users = aud.resolve_users(conn, aud.parse(n["audience_json"]))
    rows = {r["user_id"]: r["read_at"] for r in rstore.notice_reads(conn, notice_id)}
    out: dict[str, Any] = {"audience": len(users), "read": len([u for u in users if u in rows])}
    if store.settings(conn)["reads_names"]:
        names = {r["id"]: (r["display_name"] or r["username"]) for r in rstore.user_names(conn)}
        place = aud.places_of(conn, users)
        out["users"] = [{"user_id": u, "name": names.get(u, u), "place": place.get(u, ""), "read_at": rows[u]} for u in users if u in rows]
        out["unread"] = [{"user_id": u, "name": names.get(u, u), "place": place.get(u, "")} for u in users if u not in rows]
    return out


# ---------------------------------------------------------------- display routes (no login)

def _display_service(request: Request) -> disp.DisplayService:
    svc = getattr(request.app.state, "notice_display", None)
    if svc is None:
        db = request.app.state.db
        svc = disp.DisplayService(lambda: db.connection(mode="read", label="notices.display"), settings_of(request).data_dir,
                                  touch=disp.seen_recorder(request.app.state).note,  # NOTICE-TV-LASTSEEN-2530: in memory; written in the background
                                  capture=disp.capture_link(db, settings_of(request).data_dir),  # BOARD-ANSWERS-2400 (Q13 = B)
                                  limiter=disp.RateLimiter())  # the application's own counters (the LAN listener has its own too)
        request.app.state.notice_display = svc
    return svc


def _client(request: Request) -> str:
    return request.client.host if request.client else ""


def _respond(r: disp.Reply) -> Response:
    resp = Response(r.body, status_code=r.status, media_type=r.content_type.split(";")[0])
    for k, v in r.all_headers():
        if k.lower() == "content-type":
            continue
        resp.headers[k] = v
    if r.content_type.startswith(("application/json", "text/")):
        resp.headers["Content-Type"] = r.content_type
    return resp


def _is_remote(request: Request) -> bool:
    from ..remote_channel import is_remote

    return is_remote(request)


@display_router.get("/notices/display/{slug}")
def display_feed(slug: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), if_none_match=request.headers.get("if-none-match"), client=_client(request),
                       remote=_is_remote(request))
    return _respond(_display_service(request).feed(req))


@display_router.get("/notices/display/{slug}/transit")
def display_transit(slug: str, request: Request) -> Response:
    """BUSTIMES-295: the bus-times digest (a digest of the server's cache with its age; the third party is never called from here)."""
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request))
    return _respond(_display_service(request).transit(req))


@display_router.get("/notices/display/{slug}/logo/company")
def display_logo(slug: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request),
                       variant=request.query_params.get("variant", "light"))
    return _respond(_display_service(request).logo(req))


@page_router.get("/b/{slug}", include_in_schema=False)
def tv_page(slug: str, request: Request) -> Response:
    """The static TV page. It carries nothing of the board (the board is read by the page with its token), so it answers for any
    slug shape-valid name; the feed is where a wrong link is refused."""
    if not disp.SLUG_PATH.match(slug):
        return _respond(disp.not_found())
    if _is_remote(request):
        with request.app.state.db.connection(mode="read", label="notices.page") as conn:
            if not store.settings(conn)["boards_remote"]:
                return _respond(disp.not_found())
    html = page.page_html(settings_of(request).www_dir)
    if html is None:
        return _respond(disp.not_found())
    return _respond(disp.Reply(200, html, "text/html; charset=utf-8"))


# ---------------------------------------------------------------- NOTICESLIDES-295: promo slides and the building photo (notices.boards)
# A new block at the end of the file; the permission is the boards' (`notices.boards`), exactly like the other board routes.

from ..services.bill_pdf_logo import LogoError  # noqa: E402
from ..services.notices import slides as sl  # noqa: E402

IMAGE_REFUSED = {
    "logo_too_large": "התמונה גדולה מדי.", "logo_type": "אפשר להעלות JPEG או PNG בלבד.", "logo_dimensions": "מידות התמונה אינן נתמכות.",
    "logo_undecodable": "התמונה לא ניתנת לקריאה.", "logo_empty": "הקובץ ריק.",
}


class SlideIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(max_length=200)
    text: str = Field(default="", max_length=2000)
    seconds: int | None = None
    board_ids: list[str] = Field(default_factory=list, max_length=50)


class SlidePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str | None = Field(default=None, max_length=200)
    text: str | None = Field(default=None, max_length=2000)
    seconds: int | None = None
    board_ids: list[str] | None = Field(default=None, max_length=50)


class SlideOrderIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    slide_ids: list[str] = Field(max_length=sl.SLIDES_PER_BOARD)


def _slide_or_404(conn: sqlite3.Connection, slide_id: str) -> None:
    if sl.get(conn, slide_id) is None:
        raise ApiError(404, "not_found", "השקופית לא נמצאה.")


def _elsewhere(conn: sqlite3.Connection, principal: Principal, board_ids: list[str]) -> bool:
    """The slide is shown, and only on boards of buildings where the boards are refused to him."""
    return bool(board_ids) and all(_kept_from(conn, principal, PERM_BOARDS, store.get_board(conn, b)) for b in board_ids)


def _need_slide(conn: sqlite3.Connection, principal: Principal, slide_id: str) -> None:
    """A slide is changed by who may run every board that shows it."""
    _slide_or_404(conn, slide_id)
    _need_at(conn, principal, PERM_BOARDS, sl.boards_of(conn).get(slide_id, []))


def _slides_out(conn: sqlite3.Connection, principal: Principal, board_id: str | None = None) -> dict[str, Any]:
    slides = sl.list_all(conn, board_id)
    out: dict[str, Any] = {"slides": slides if board_id else [s for s in slides if not _elsewhere(conn, principal, s["boards"])], "limit": sl.SLIDES_PER_BOARD,
                           "seconds": {"min": sl.SECONDS_MIN, "max": sl.SECONDS_MAX}}
    if board_id:
        p = sl.photo_row(conn, board_id)
        out["photo"] = {"has": bool(p and p["image_b64"]), "stamp": (p["image_stamp"] if p else "") or ""}
        pn = sl.photo_row(conn, board_id, True)
        out["photo_night"] = {"has": bool(pn and pn["image_b64"]), "stamp": (pn["image_stamp"] if pn else "") or ""}
    return out


@router.get("/notices/promo-slides/all", **wire(W.NoticeSlides))  # a one-segment GET would be taken by /notices/{notice_id}
def list_slides(principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    return _slides_out(conn, principal)


@router.get("/notices/boards/{board_id}/slides", **wire(W.NoticeSlides))
def board_slides(board_id: str, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    _board_or_404(conn, board_id)
    return _slides_out(conn, principal, board_id)


@router.post("/notices/promo-slides", **wire(W.NoticeSlideCreated))
def create_slide(body: SlideIn, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_at(conn, principal, PERM_BOARDS, body.board_ids)
    try:
        sid = sl.create(conn, principal.user_id, body.model_dump())
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.slide.create", decision="allowed", resource_type="notice_slide", resource_id=sid, request_id=_rid(request))
    return {"id": sid, **_slides_out(conn, principal)}


@router.patch("/notices/promo-slides/{slide_id}", **wire(W.NoticeSlides))
def patch_slide(slide_id: str, body: SlidePatch, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _slide_or_404(conn, slide_id)
    data = body.model_dump(exclude_unset=True)
    before = set(sl.boards_of(conn).get(slide_id, []))
    after = set(data["board_ids"] or []) if "board_ids" in data else before
    _need_at(conn, principal, PERM_BOARDS, sorted(before | after if sl.says_other(conn, slide_id, data) else before ^ after))
    try:
        sl.update(conn, principal.user_id, slide_id, data)
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.slide.update", decision="allowed", resource_type="notice_slide", resource_id=slide_id, request_id=_rid(request))
    return _slides_out(conn, principal)


@router.delete("/notices/promo-slides/{slide_id}", **wire(W.NoticeSlides))
def delete_slide(slide_id: str, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_slide(conn, principal, slide_id)
    sl.delete(conn, slide_id)
    audit(conn, actor=principal, action="notices.slide.delete", decision="allowed", resource_type="notice_slide", resource_id=slide_id, request_id=_rid(request))
    return _slides_out(conn, principal)


@router.put("/notices/promo-slides/{slide_id}/image", **wire(W.NoticeSlides))
def put_slide_image(slide_id: str, request: Request, file: UploadFile = File(...), principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_slide(conn, principal, slide_id)
    data = file.file.read(sl.SLIDE_IMAGE_BYTES + 1)
    try:
        sl.put_image(conn, principal.user_id, slide_id, data)
    except LogoError as exc:
        raise ApiError(422, "image_refused", IMAGE_REFUSED.get(str(exc), "התמונה נדחתה."), details={"reason": str(exc)})
    audit(conn, actor=principal, action="notices.slide.image", decision="allowed", resource_type="notice_slide", resource_id=slide_id, request_id=_rid(request))
    return _slides_out(conn, principal)


@router.delete("/notices/promo-slides/{slide_id}/image", **wire(W.NoticeSlides))
def delete_slide_image(slide_id: str, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _need_slide(conn, principal, slide_id)
    sl.remove_image(conn, principal.user_id, slide_id)
    audit(conn, actor=principal, action="notices.slide.image_delete", decision="allowed", resource_type="notice_slide", resource_id=slide_id, request_id=_rid(request))
    return _slides_out(conn, principal)


@router.get("/notices/promo-slides/{slide_id}/image")
def get_slide_image(slide_id: str, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    r = sl.get(conn, slide_id)
    if r is None or not r["image_b64"]:
        raise ApiError(404, "not_found", "אין תמונה.")
    boards = sl.boards_of(conn).get(slide_id, [])
    if _elsewhere(conn, principal, boards):
        _need_at(conn, principal, PERM_BOARDS, boards)
    import base64

    return Response(base64.b64decode(r["image_b64"]), media_type=r["image_mime"] or "image/png", headers={"Cache-Control": "private, max-age=60"})


@router.put("/notices/boards/{board_id}/slides", **wire(W.NoticeSlides))
def put_board_slides(board_id: str, body: SlideOrderIn, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _board_or_404(conn, board_id)
    try:
        sl.set_order(conn, board_id, body.slide_ids)
    except Invalid as exc:
        raise _invalid(exc)
    audit(conn, actor=principal, action="notices.slide.order", decision="allowed", resource_type="notice_board", resource_id=board_id, request_id=_rid(request))
    return _slides_out(conn, principal, board_id)


@router.put("/notices/boards/{board_id}/photo", **wire(W.NoticeSlides))
@router.put("/notices/boards/{board_id}/photo-night", **wire(W.NoticeSlides))
def put_board_photo(board_id: str, request: Request, file: UploadFile = File(...), principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _board_or_404(conn, board_id)
    night = request.url.path.endswith("/photo-night")  # LOBBY-STYLES-2300: the building at night (same table, link position 1)
    data = file.file.read(sl.PHOTO_IMAGE_BYTES + 1)
    try:
        sl.put_photo(conn, principal.user_id, board_id, data, night)
    except LogoError as exc:
        raise ApiError(422, "image_refused", IMAGE_REFUSED.get(str(exc), "התמונה נדחתה."), details={"reason": str(exc)})
    audit(conn, actor=principal, action="notices.photo.update", decision="allowed", resource_type="notice_board", resource_id=board_id, request_id=_rid(request))
    return _slides_out(conn, principal, board_id)


@router.delete("/notices/boards/{board_id}/photo", **wire(W.NoticeSlides))
@router.delete("/notices/boards/{board_id}/photo-night", **wire(W.NoticeSlides))
def delete_board_photo(board_id: str, request: Request, principal: Principal = Depends(_boards_w), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    _board_or_404(conn, board_id)
    sl.drop_photo(conn, board_id, request.url.path.endswith("/photo-night"))
    audit(conn, actor=principal, action="notices.photo.delete", decision="allowed", resource_type="notice_board", resource_id=board_id, request_id=_rid(request))
    return _slides_out(conn, principal, board_id)


@router.get("/notices/boards/{board_id}/photo")
@router.get("/notices/boards/{board_id}/photo-night")
def get_board_photo(board_id: str, request: Request, principal: Principal = Depends(_boards_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    _board_or_404(conn, board_id)
    got = sl.image_of(conn, board_id, None, "photo-night" if request.url.path.endswith("/photo-night") else "photo")
    if got is None:
        raise ApiError(404, "not_found", "אין תמונה.")
    return Response(got[1], media_type=got[0], headers={"Cache-Control": "private, max-age=60"})


@display_router.get("/notices/display/{slug}/slide/{slide_id}")
def display_slide(slug: str, slide_id: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request))
    return _respond(_display_service(request).image(req, "slide", slide_id))


@display_router.get("/notices/display/{slug}/photo")
def display_photo(slug: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request))
    return _respond(_display_service(request).image(req, "photo"))


@display_router.get("/notices/display/{slug}/photo-night")
def display_photo_night(slug: str, request: Request) -> Response:
    req = disp.Request(slug=slug, token=request.headers.get("x-board-token"), client=_client(request), remote=_is_remote(request))
    return _respond(_display_service(request).image(req, "photo-night"))
