"""The automations API (CR-017, "אוטומציות · סצנות · סקריפטים"): automations, scripts and scenes of Home Assistant, read from a mirror and changed only through the
bridge. docs/architecture/AUTOMATIONS_API.md is the contract (section numbers in the comments below).

Reads: `GET /automations/status` (never 403), `/automations`, `/automations/{kind}/{id}`, `/automations/catalog`, `/automations/templates`, `/automations/trash`,
`/automations/review`, `/automations/compat` (HA 2026.10 scan, administrator only), `/automations/{kind}/{id}/runs[/{run_id}]`, `/versions`. Writes: `POST /automations/{kind}` (create), `PUT /automations/{kind}/{id}` (and
`/code`), `POST .../delete|copy|enable|disable|run|stop|apply|dry-run`, the trash restore / purge, the version restore, `PUT .../meta`, and `POST /automations/preview`
and `/automations/scene/capture` (data, never a write).

The permission comes before the body; JSON only; static paths are declared before `/automations/{kind}/{id}`. The work is in services/automation_view.py (what a
caller sees and may do), services/automation_ops.py (the writes), services/automation_runs.py (traces, review) and services/automations.py (the mirror)."""
from __future__ import annotations

import json
import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError
from ..i18n import DEFAULT_LANG, lang_of, localize
from ..rbac import INSTALLATION, Principal, require
from ..services import automation_ops as ops
from ..services import automation_policy as pol
from ..services import automation_runs as runs
from ..services import automation_scope as scope
from ..services import automation_view as view
from ..services import automations as store
from ..services import ha_compat
from ..services import service_identity
from ._common import is_json as _is_json, raw_body as _raw_body, rid as _rid
from ..wire import automations as WM
from ..wire import wire
from ..error_text import tpl

router = APIRouter()

RID = Field(min_length=8, max_length=80)
Kind = Literal["automation", "script", "scene"]


# ---------------------------------------------------------------- bodies (closed: extra="forbid")

class _Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CreateBody(_Body):
    draft: dict[str, Any]
    enabled: bool = True
    confirm: bool = False
    client_request_id: str = RID


class UpdateBody(_Body):
    draft: dict[str, Any]
    base_revision: str = Field(min_length=1, max_length=64)
    confirm: bool = False
    client_request_id: str = RID


class CodeBody(_Body):
    config: dict[str, Any]
    base_revision: str = Field(min_length=1, max_length=64)
    confirm: bool = False
    client_request_id: str = RID


class DeleteBody(_Body):
    base_revision: str = Field(min_length=1, max_length=64)
    confirm: bool = False
    client_request_id: str = RID


class CopyBody(_Body):
    name: str = Field(min_length=1, max_length=120)
    client_request_id: str = RID


class ToggleBody(_Body):
    confirm: bool = False
    client_request_id: str = RID


class RunBody(_Body):
    skip_condition: bool = True
    confirm: bool = False
    client_request_id: str = RID


class ScriptRunBody(_Body):
    fields: dict[str, Any] = Field(default_factory=dict)
    confirm: bool = False
    client_request_id: str = RID


class StopBody(_Body):
    fields: dict[str, Any] = Field(default_factory=dict)  # the client sends `{fields: {}}` with every stop; nothing in it is used
    client_request_id: str = RID


class ApplyBody(_Body):
    confirm: bool = False
    client_request_id: str = RID


class CaptureBody(_Body):
    entity_ids: list[str] = Field(min_length=1, max_length=pol.CAPS["members_max"])


class PreviewBody(_Body):
    kind: Kind
    id: str | None = Field(default=None, max_length=120)
    draft: dict[str, Any] | None = None
    config: dict[str, Any] | None = None  # the code view's item JSON (exactly one of draft / config)


class DryRunBody(_Body):
    draft: dict[str, Any] | None = None  # an unsaved edit of the item: its conditions and effects are evaluated instead of the stored content


class RestoreBody(_Body):
    confirm: bool = False
    client_request_id: str = RID


class VersionRestoreBody(_Body):
    base_revision: str | None = Field(default=None, max_length=64)
    confirm: bool = False
    client_request_id: str = RID


class PurgeBody(_Body):
    confirm: bool = False


class BulkDeleteItem(_Body):
    kind: Kind
    id: str = Field(min_length=1, max_length=120)
    base_revision: str = Field(min_length=1, max_length=64)


class BulkDeleteBody(_Body):
    """AUTOMATION-HA2612-2590: "מחק נבחרים" - at most ops.BULK_MAX items a request (the client sends a larger selection in turns)."""
    items: list[BulkDeleteItem] = Field(min_length=1, max_length=ops.BULK_MAX)
    confirm: bool = False
    client_request_id: str = Field(min_length=8, max_length=72)  # each item's own id is this + "#<n>" (the single routes' 80)


class RestoreAllBody(_Body):
    """AUTOMATION-HA2612-2590: "שחזר הכל" in the trash - the rows the caller sees, at most ops.BULK_MAX a request."""
    trash_ids: list[Annotated[str, Field(min_length=1, max_length=40)]] = Field(min_length=1, max_length=ops.BULK_MAX)
    client_request_id: str = Field(min_length=8, max_length=72)


class MetaBody(_Body):
    pinned: bool | None = None
    favourite: bool | None = None
    hidden: bool | None = None


# ---------------------------------------------------------------- plumbing

def _parse(request: Request, raw: bytes, body_model: type[BaseModel]) -> Any:
    if not _is_json(request.headers.get("content-type")):
        raise ApiError(415, "unsupported_media_type", "הבקשה חייבת להישלח כ־JSON (Content-Type: application/json).")
    try:
        data = json.loads(raw) if raw.strip() else {}
    except (ValueError, RecursionError):
        raise ApiError(422, "validation", "גוף הבקשה אינו JSON תקין.", details={"fields": ["body"]}) from None
    if not isinstance(data, dict):
        raise ApiError(422, "validation", "גוף הבקשה חייב להיות אובייקט JSON.", details={"fields": ["body"]})
    try:
        return body_model.model_validate(data)
    except ValidationError as exc:
        fields = sorted({".".join(str(p) for p in err["loc"]) or "body" for err in exc.errors()})
        raise ApiError(422, "validation", "הבקשה אינה תקינה: " + ", ".join(fields), details={"fields": fields}) from None


def _bind(request: Request) -> None:
    store.MIRROR.bind(request.app.state.db, settings_of(request))


def _kind(value: str) -> str:
    if value not in pol.ITEM_KINDS:
        raise ApiError(404, "item_not_found", "הפריט לא נמצא.")
    return value


def _ctx(request: Request, conn: sqlite3.Connection, principal: Principal, *, sync: bool = True) -> scope.Ctx:
    if sync:
        store.MIRROR.ensure(conn)
    return scope.Ctx(conn, principal)


def _writer(request: Request, conn: sqlite3.Connection, principal: Principal) -> ops.W:
    _bind(request)
    w = ops.W(conn, principal, settings_of(request), _rid(request))
    w.request = request  # CR-033 D9: a converted run opens its doors through the one door path
    return w


def _bridge_writer(request: Request, conn: sqlite3.Connection, principal: Principal) -> ops.W:
    """_writer() for the routes that write to / run something in Home Assistant through the bridge. USR2 P3 (design record section 12.2):
    automations, scenes and scripts are never written or run for a local (Arx-only) identity - refused before any op is recorded
    (403 automation_write_requires_ha_identity, audited); the reads, previews, trash list, versions and the Arx-side metadata stay available."""
    service_identity.refuse_automation_write(conn, principal, _rid(request))
    return _writer(request, conn, principal)


def _bridge_runner(request: Request, conn: sqlite3.Connection, principal: Principal) -> ops.W:
    """_bridge_writer() for the three RUN routes (an automation's run, a script's run, a scene's apply). SVCIDENT2 second round (owner
    2026-10-17): a local identity is refused exactly as by _bridge_writer while `security.local_identity_extended` is off; in the extended mode
    the route's own Arx run permission decides and the call goes through the service identity (`automations.run`). Writes, enable / disable
    and stop keep _bridge_writer."""
    service_identity.refuse_automation_run(conn, principal, _rid(request))
    return _writer(request, conn, principal)


def _out(conn: sqlite3.Connection, principal: Principal, value: Any) -> Any:
    """I18N-BACKEND-2490: the sentences and labels of an answer (`Msg`s, services/automation_text.py) in the requester's interface language;
    a Hebrew reader gets them as they are (their string value is the Hebrew)."""
    lang = lang_of(conn, principal)
    return value if lang == DEFAULT_LANG else localize(value, lang)


def _reply(result: tuple[int, dict[str, Any]], conn: sqlite3.Connection | None = None, principal: Principal | None = None) -> JSONResponse:
    content = result[1] if conn is None or principal is None else _out(conn, principal, result[1])
    return JSONResponse(status_code=result[0], content=content)


def _require_any(conn: sqlite3.Connection, principal: Principal, perms: tuple[str, ...], extra: tuple[str, ...] = ()) -> None:
    """The audited 403 unless the caller holds one of `perms` (or `extra`) somewhere."""
    a = scope.Access(conn, principal)
    if not a.any_of(perms + extra):
        require(conn, principal, perms[0], INSTALLATION)


def _view_gate_check(kind: str | None):
    def check(conn: sqlite3.Connection, principal: Principal) -> None:
        if kind is None:
            _require_any(conn, principal, (scope.MANAGE, scope.SCENE_MANAGE, scope.SCRIPT_RUN, scope.SCRIPT_MANAGE), ("ha.entity.control", "devices.control"))
        else:
            extra = ("ha.entity.control", "devices.control") if kind == "scene" else ()
            _require_any(conn, principal, scope.VIEW_PERMS[kind], extra)

    return check


def _viewer(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    """The permission before anything else: some view right somewhere (the audited 403)."""
    _bind(request)
    _view_gate_check(None)(conn, principal)
    return principal


def _kind_viewer(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> Principal:
    _bind(request)
    kind = _kind(str(request.path_params.get("kind")))
    _view_gate_check(kind)(conn, principal)
    return principal


def _kind_viewer_gate(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    """`_kind_viewer` for the routes that read their body themselves: the view permission of the PATH's kind is checked on a
    read connection BEFORE the body is read, so a slow client never holds SQLite's write lock (review L7)."""
    _bind(request)
    kind = _kind(str(request.path_params.get("kind")))
    _view_gate_check(kind)(conn, principal)
    return principal


def _manage_check_for(kind: str, conn: sqlite3.Connection, principal: Principal) -> None:
    _require_any(conn, principal, (scope.MANAGE_OF[kind],))


def _kind_manager_gate(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
    """The manage permission of the PATH's kind before the body is read (a refusal is audited aside)."""
    kind = _kind(str(request.path_params.get("kind")))
    _manage_check_for(kind, conn, principal)
    return principal


def _fixed_gate(perms: tuple[str, ...], extra: tuple[str, ...] = ()):
    def gate(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Principal:
        _require_any(conn, principal, perms, extra)
        return principal

    return gate


_auto_gate = _fixed_gate((scope.MANAGE,))
_script_run_gate = _fixed_gate((scope.SCRIPT_RUN, scope.SCRIPT_MANAGE))
_scene_gate = _fixed_gate((scope.SCENE_MANAGE,), ("ha.entity.control", "devices.control"))
_view_any_gate = _fixed_gate((scope.MANAGE, scope.SCENE_MANAGE, scope.SCRIPT_RUN, scope.SCRIPT_MANAGE), ("ha.entity.control", "devices.control"))
_scene_manage_gate = _fixed_gate((scope.SCENE_MANAGE,))
_authoring_gate = _fixed_gate((scope.MANAGE, scope.SCENE_MANAGE, scope.SCRIPT_MANAGE))


# ---------------------------------------------------------------- reads

@router.get("/automations/status", **wire(WM.AutomationsAutomationsStatus))
def automations_status(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 1 - never 403: a caller who may see nothing of the area gets `can.view = false` and zero counts; one who only runs scripts / activates scenes gets those
    counts and capabilities alone (no automation count, no name)."""
    _bind(request)
    a = scope.Access(conn, principal)
    if a.any_of((scope.MANAGE, scope.SCENE_MANAGE, scope.SCRIPT_RUN, scope.SCRIPT_MANAGE, "ha.entity.control", "devices.control")):
        store.MIRROR.ensure(conn)
    return _out(conn, principal, view.status_payload(conn, principal))


@router.get("/automations/catalog", **wire(WM.AutomationsCatalog))
def catalog(request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn), q: str | None = Query(None, max_length=80),
            floor: str | None = Query(None, max_length=100), area: str | None = Query(None, max_length=100), cls: str | None = Query(None, alias="class", max_length=30)) -> dict[str, Any]:
    """§3.1 row 4 - the editor's pickers: the pickable entities of the caller's reach, the closed service table with argument specs, notify targets, scenes, scripts."""
    _bind(request)
    _require_any(conn, principal, (scope.MANAGE, scope.SCENE_MANAGE, scope.SCRIPT_MANAGE))
    ctx = _ctx(request, conn, principal)
    if ctx.cfg["automations.enabled"] != "true":
        raise ApiError(409, "feature_disabled", "האוטומציות כבויות בהגדרות המערכת.")
    return _out(conn, principal, view.catalog_payload(ctx, q, floor, area, cls))


@router.get("/automations/templates", **wire(WM.AutomationsTemplates))
def templates(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """§3.1 row 5 - the gallery (manage)."""
    _bind(request)
    _require_any(conn, principal, (scope.MANAGE,))
    return _out(conn, principal, view.templates_payload(_ctx(request, conn, principal, sync=False)))


@router.get("/automations/trash", **wire(WM.AutomationsTrash))
def list_trash(request: Request, principal: Principal = Depends(_authoring_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """§3.1 row 20 - the trash the caller may see (30 days, setting `automations.trash_days`)."""
    return _out(conn, principal, ops.trash_list(_writer(request, conn, principal)))


@router.post("/automations/trash/{trash_id}/restore")
def restore_trash(trash_id: str, request: Request, principal: Principal = Depends(_authoring_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, RestoreBody)
    return _reply(ops.restore_trash(_bridge_writer(request, conn, principal), trash_id, body.client_request_id, body.confirm), conn, principal)


@router.post("/automations/trash/{trash_id}/purge", **wire(WM.AutomationsPurgeTrash))
def purge_trash(trash_id: str, request: Request, principal: Principal = Depends(_authoring_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    body = _parse(request, raw, PurgeBody)
    return _out(conn, principal, ops.purge_trash(_writer(request, conn, principal), trash_id, body.confirm))


def _render(conn: sqlite3.Connection, principal: Principal):
    """An item's refusal message in the caller's interface language (the error body's own rule)."""
    lang = lang_of(conn, principal)
    return lambda exc: exc.message_in(lang)


@router.post("/automations/trash/restore-all", **wire(WM.AutomationsRestoreAll))
def restore_all(request: Request, principal: Principal = Depends(_authoring_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """AUTOMATION-HA2612-2590: "שחזר הכל" - each row through the single restore route's rules (a restored automation comes back switched off),
    one result per row; a row that is refused is reported with its code."""
    body = _parse(request, raw, RestoreAllBody)
    return _out(conn, principal, ops.restore_all(_bridge_writer(request, conn, principal), body.trash_ids, body.client_request_id, _render(conn, principal)))


@router.post("/automations/bulk-delete", **wire(WM.AutomationsBulkDelete))
def bulk_delete(request: Request, principal: Principal = Depends(_authoring_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """AUTOMATION-HA2612-2590: "מחק נבחרים" - each item moves to the trash through the single delete route's rules (its kind's manage
    permission at every target, editable, base revision, rate, audit); one result per item, a refused item reported, never dropped."""
    body = _parse(request, raw, BulkDeleteBody)
    items = [i.model_dump() for i in body.items]
    return _out(conn, principal, ops.bulk_delete(_bridge_writer(request, conn, principal), items, body.confirm, body.client_request_id, _render(conn, principal)))


@router.get("/automations/review", **wire(WM.AutomationsReview))
def review(request: Request, principal: Principal = Depends(_auto_gate), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 22 - the administrator's review list (installation-wide automation.manage)."""
    return _out(conn, principal, runs.review(_ctx(request, conn, principal)))


@router.get("/automations/compat", **wire(WM.AutomationsCompat))
def compat(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """HA 2026.10 compatibility scan of the mirrored automations and scripts (read-only, system.configure).

    docs/operations/HA_2026_10_COMPATIBILITY_HE.md plan row 4: never a call to Home Assistant, never a write. The settings
    screen's administrator (`system.configure`, installation scope) only."""
    require(conn, principal, "system.configure", INSTALLATION)
    return _out(conn, principal, ha_compat.scan(conn))


@router.post("/automations/preview", **wire(WM.AutomationsPreview))
def preview(request: Request, principal: Principal = Depends(_view_any_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 6 - always 200 for a well-formed body; problems are data."""
    body = _parse(request, raw, PreviewBody)
    # contract §3.1 row 6: the kind's MANAGE permission (an automation: automation.manage - no view-only access). A script runner or a caller who only
    # activates scenes has no editor, so a preview (which reads the stored item behind `id`) is not theirs either (security review 2026-10-02).
    _manage_check_for(body.kind, conn, principal)
    if (body.draft is None) == (body.config is None):
        raise ApiError(422, "validation", "יש לשלוח draft או config (בדיוק אחד).", details={"fields": ["draft", "config"]})
    w = _writer(request, conn, principal)
    store.MIRROR.ensure(conn)
    return _out(conn, principal, ops.preview(w, body.kind, body.id, body.draft, body.config))


@router.post("/automations/scene/capture", **wire(WM.AutomationsCaptureScene))
def capture_scene(request: Request, principal: Principal = Depends(_scene_manage_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 16 - the members of the selected entities as their states are now (no write): scene.manage + control of each, the lock grants for a lock."""
    body = _parse(request, raw, CaptureBody)
    w = _writer(request, conn, principal)
    with w.audited("automation.capture", "scene"):
        w.feature_on()
        ctx = w.ctx
        ids = list(dict.fromkeys(body.entity_ids))
        ctx.preload(ids)
        for e in ids:
            info = ctx.entity(e)
            if info is None or not ctx.access.can_read_state(e):
                raise ApiError(422, "validation", tpl("ערך לא תקין — entity_ids: ההתקן {e} לא נמצא.", e=e), details={"path": e})
        from ..services import door_path_guard

        door_path_guard.check_capture(w.conn, ids)  # CR-033 D8: no WisKey door as a scene member while the editor block is on
        members, skipped = view.capture(ctx, ids)
        taken = [m["entity_id"] for m in members]  # rights are asked of what is captured; a skipped entity (an alarm panel, a sensor ...) needs none
        steps = [{"path": "members", "action": "lock.unlock", "entity_id": e, "role": "device", "sens": "lock"} for e in taken if e.startswith("lock.")]
        for r in scope.control_reasons(ctx, taken) + scope.grant_reasons(ctx, steps):
            raise ops.reason_error(r)
        for e in taken:
            if not ctx.access.allowed(scope.SCENE_MANAGE, e):
                raise ApiError(403, "forbidden", "אין הרשאה לפעולה זו בהיקף המבוקש.", details={"entity_id": e})
        return _out(conn, principal, {"members": members, "skipped": skipped})


@router.get("/automations", **wire(WM.AutomationsItems))
def list_items(
    request: Request, principal: Principal = Depends(_viewer), conn: sqlite3.Connection = Depends(get_conn), kind: Kind | None = None, q: str | None = Query(None, max_length=80),
    floor: str | None = Query(None, max_length=100), area: str | None = Query(None, max_length=100), state: Literal["on", "off", "running", "unavailable", "invalid", "scene"] | None = None,
    sensitive: bool | None = None, source: Literal["ui", "yaml", "integration", "dynamic"] | None = None, mine: bool | None = None, label: str | None = Query(None, max_length=60),
    category: str | None = Query(None, max_length=60), sort: Literal["last_run", "name", "updated"] = "last_run", limit: int = Query(200, ge=1, le=view.LIST_LIMIT_MAX), offset: int = Query(0, ge=0),
) -> dict[str, Any]:
    """§3.1 row 2 - visibility is applied before filters, totals and pagination."""
    if kind is not None:
        _view_gate_check(kind)(conn, principal)  # `?kind=automation` without automation.manage is the 403 (a list without `kind` simply leaves automations out)
    ctx = _ctx(request, conn, principal)
    filters = {"kind": kind, "q": q, "floor": floor, "area": area, "state": state, "sensitive": sensitive, "source": source, "mine": mine, "label": label, "category": category}
    return _out(conn, principal, view.list_payload(ctx, filters, sort, limit, offset))


@router.post("/automations/{kind}")
def create_item(kind: str, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    """§3.1 row 7."""
    kind = _kind(kind)
    body = _parse(request, raw, CreateBody)
    return _reply(ops.create(_bridge_writer(request, conn, principal), kind, body.draft, body.enabled, body.confirm, body.client_request_id), conn, principal)


@router.get("/automations/{kind}/{item_id}", **wire(WM.AutomationsItem))
def get_item(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_viewer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 3 - the `ItemDetail`. Invisible or unknown is 404 `item_not_found`."""
    kind = _kind(kind)
    ctx = _ctx(request, conn, principal)
    row, rd, facts = view.get_item(ctx, kind, item_id)
    return _out(conn, principal, view.detail_item(ctx, view.Env(ctx), row, rd, facts))


@router.put("/automations/{kind}/{item_id}/code")
def update_code(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    """§3.1 row 9."""
    kind = _kind(kind)
    body = _parse(request, raw, CodeBody)
    return _reply(ops.update_code(_bridge_writer(request, conn, principal), kind, item_id, body.config, body.base_revision, body.confirm, body.client_request_id), conn, principal)


@router.put("/automations/{kind}/{item_id}/meta", **wire(WM.AutomationsPutMeta))
def put_meta(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_viewer_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 21 - the caller's own pin / favourite; `hidden` (integration scenes) by an administrator."""
    kind = _kind(kind)
    body = _parse(request, raw, MetaBody)
    return _out(conn, principal, ops.put_meta(_writer(request, conn, principal), kind, item_id, body.pinned, body.favourite, body.hidden))


@router.put("/automations/{kind}/{item_id}")
def update_item(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    """§3.1 row 8."""
    kind = _kind(kind)
    body = _parse(request, raw, UpdateBody)
    return _reply(ops.update(_bridge_writer(request, conn, principal), kind, item_id, body.draft, body.base_revision, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/{kind}/{item_id}/delete")
def delete_item(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    kind = _kind(kind)
    body = _parse(request, raw, DeleteBody)
    return _reply(ops.delete(_bridge_writer(request, conn, principal), kind, item_id, body.base_revision, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/{kind}/{item_id}/copy")
def copy_item(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    kind = _kind(kind)
    body = _parse(request, raw, CopyBody)
    return _reply(ops.copy_item(_bridge_writer(request, conn, principal), kind, item_id, body.name, body.client_request_id), conn, principal)


@router.post("/automations/{kind}/{item_id}/dry-run", **wire(WM.AutomationsDryRun))
def dry_run(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_viewer_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 17 - no execution: the current truth of each typed condition from the mirror and the device diff. An optional body `{draft}` evaluates an unsaved
    edit of the item instead of the stored content."""
    kind = _kind(kind)
    body = _parse(request, raw, DryRunBody) if raw.strip() else DryRunBody()
    ctx = _ctx(request, conn, principal)
    row, rd, facts = view.get_item(ctx, kind, item_id)
    if body.draft is not None:
        _manage_check_for(kind, conn, principal)  # an unsaved edit is the editor's: a script runner / scene activator checks the stored item only (security review 2026-10-02)
        return _out(conn, principal, view.dry_run_draft(ctx, row, rd, body.draft))
    return _out(conn, principal, view.dry_run(ctx, row, rd, facts))


@router.post("/automations/automation/{item_id}/enable")
def enable_automation(item_id: str, request: Request, principal: Principal = Depends(_auto_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, ToggleBody)
    return _reply(ops.set_enabled(_bridge_writer(request, conn, principal), item_id, True, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/automation/{item_id}/disable")
def disable_automation(item_id: str, request: Request, principal: Principal = Depends(_auto_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, ToggleBody)
    return _reply(ops.set_enabled(_bridge_writer(request, conn, principal), item_id, False, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/automation/{item_id}/run")
def run_automation(item_id: str, request: Request, principal: Principal = Depends(_auto_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, RunBody)
    return _reply(ops.run_automation(_bridge_runner(request, conn, principal), item_id, body.skip_condition, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/script/{item_id}/run")
def run_script(item_id: str, request: Request, principal: Principal = Depends(_script_run_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, ScriptRunBody)
    return _reply(ops.run_script(_bridge_runner(request, conn, principal), item_id, body.fields, body.confirm, body.client_request_id), conn, principal)


@router.post("/automations/script/{item_id}/stop")
def stop_script(item_id: str, request: Request, principal: Principal = Depends(_script_run_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, StopBody)
    return _reply(ops.stop_script(_bridge_writer(request, conn, principal), item_id, body.client_request_id), conn, principal)


@router.post("/automations/scene/{item_id}/apply")
def apply_scene(item_id: str, request: Request, principal: Principal = Depends(_scene_gate), raw: bytes = Depends(_raw_body), conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, ApplyBody)
    return _reply(ops.apply_scene(_bridge_runner(request, conn, principal), item_id, body.confirm, body.client_request_id), conn, principal)


@router.get("/automations/{kind}/{item_id}/runs", **wire(WM.AutomationsRuns))
def list_runs(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_viewer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 18 - `RunSummary[]` from the stored traces."""
    return _out(conn, principal, runs.runs_list(_ctx(request, conn, principal), _kind(kind), item_id))


@router.get("/automations/{kind}/{item_id}/runs/{run_id}", **wire(WM.AutomationsRun))
def get_run(kind: str, item_id: str, run_id: str, request: Request, principal: Principal = Depends(_kind_viewer), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """§3.1 row 18 - one `RunTrace`, complete (owner decision 9ג)."""
    return _out(conn, principal, runs.run_detail(_ctx(request, conn, principal), _kind(kind), item_id, run_id))


@router.get("/automations/{kind}/{item_id}/versions", **wire(WM.AutomationsVersions))
def list_versions(kind: str, item_id: str, request: Request, principal: Principal = Depends(_kind_viewer_gate), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """§3.1 row 19 - the history (last `automations.versions_keep`)."""
    return _out(conn, principal, ops.versions_list(_writer(request, conn, principal), _kind(kind), item_id))


@router.post("/automations/{kind}/{item_id}/versions/{version_id}/restore")
def restore_version(kind: str, item_id: str, version_id: int, request: Request, principal: Principal = Depends(_kind_manager_gate), raw: bytes = Depends(_raw_body),
                    conn: sqlite3.Connection = Depends(get_conn)) -> JSONResponse:
    body = _parse(request, raw, VersionRestoreBody)
    return _reply(ops.restore_version(_bridge_writer(request, conn, principal), _kind(kind), item_id, version_id, body.base_revision, body.confirm, body.client_request_id), conn, principal)
