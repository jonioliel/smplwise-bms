"""EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): the sender's side of a temporary evidence link. services/evidence_links.py is the
model, services/evidence_package.py writes the package, services/tickets/public_evidence.py is the recipient's side.

* `GET  /evidence-links/settings`              the switch (off by default), the default duration and downloads, the largest package, how many links
                                               are open, what is missing outside (system.configure, installation)
* `PUT  /evidence-links/settings`              change them (audited `case.link.settings`); switching OFF ends every link at once
* `GET  /cases/{id}/links`                     what the card needs: on or off, may this reader send, what is missing outside, the links
* `POST /cases/{id}/links`                     build the package and the link; answers the address and the access code - the code once only
* `GET  /cases/{id}/links/{link}`              one link: its files and its log
* `POST /cases/{id}/links/{link}/code`         a new access code (the old one and the open device end)
* `POST /cases/{id}/links/{link}/withdraw`     end it for good

Who: `cases.share` at the installation; to create, also the whole file (events.read and cases.manage on every item - the rule of every write
to a case as a whole); to create or to issue a new code, `video.export` on every camera in the package, and the second factor when step-up is
switched on (services/step_up.guard; off by default; withdrawing never asks). While the switch is off the writes answer 409 `evidence_links_off`.
Read-only towards the building: nothing here reads a recorder, sends a message or calls a service."""
from __future__ import annotations

import sqlite3
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Path, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, StringConstraints

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..config import Settings
from ..db import unlocked
from ..errors import ApiError, field_error, not_found
from ..error_text import tpl
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import bundle as bundle_svc
from ..services import evidence_links as svc
from ..services import evidence_package as pkg
from ..services import exports as ex
from ..services import step_up
from ..services.access import require_camera
from ..services.safe_paths import case_file
from ..services.settings_store import setting_value
from ..services.tickets import brand, links
from ..services.timeutil import site_zone_name
from ..wire import evidence_links as W
from ..wire import wire
from ._common import rid as _rid
from .cases import _get_seen, _items, _read_scope, _require_whole_case

router = APIRouter()
CONFIGURE = "system.configure"
MB = svc.MB
LIST_MAX = 60
LINK_ID = Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")]
LINK_NOT_FOUND = "הקישור לא נמצא."
ERRORS = {
    "evidence_links_off": (409, "מסירת תיק חקירה בקישור כבויה. מנהל המערכת מפעיל אותה בהגדרות."),
    "evidence_links_unreachable": (409, "האתר לא נגיש מבחוץ, ולכן קישור לא ייפתח. אפשר להוריד את החבילה ולמסור אותה ביד."),
    "evidence_links_full": (409, "יש כבר יותר מדי קישורים פתוחים. בטל קישור שאין בו צורך ונסה שוב."),
    "evidence_link_ended": (409, "הקישור הזה כבר לא פעיל. אפשר ליצור קישור חדש."),
    "evidence_empty": (422, "יש לבחור לפחות פריט אחד עם עותק שמור."),
    "evidence_source_missing": (409, "העותק השמור של אחד הפריטים חסר בדיסק. שמור אותו מחדש ונסה שוב."),
    "evidence_source_changed": (409, "העותק השמור של אחד הפריטים השתנה מאז שנשמר, ולכן אי אפשר למסור אותו כראיה. שמור אותו מחדש ונסה שוב."),
    "evidence_build_failed": (500, "הכנת החבילה נכשלה. נסה שוב."),
}


def _refuse(code: str, **details: Any) -> ApiError:
    status, text = ERRORS[code]
    return ApiError(status, code, text, details=details or None)


def _too_large(max_mb: int) -> ApiError:
    return ApiError(413, "evidence_too_large", tpl("החבילה גדולה מהמותר ({cap} MB). בחר פחות פריטים, או הגדל את הגבול בהגדרות.", cap=max_mb),
                    details={"max_mb": max_mb})


# ---------------------------------------------------------------- views

def _view(r: dict[str, Any], downloads: int, now: Any) -> dict[str, Any]:
    device = {"name": r["session_name"], "device": r["session_device"], "at": r["session_at"], "open": bool(r["session_hash"])} if r["session_at"] else None
    return {"id": r["id"], "state": svc.state_of(r, now), "recipient": r["recipient"], "title": r["title"], "message": r["message"],
            "created_at": r["created_at"], "created_by": r["created_by_name"], "expires_at": r["expires_at"], "ended_at": r["ended_at"],
            "ended_reason": r["ended_reason"], "ended_by": r["ended_by_name"], "files": r["file_count"], "bytes": r["size_bytes"], "sha256": r["sha256"],
            "key_id": r["sign_kid"], "max_downloads": r["max_downloads"], "downloads": downloads,
            "code": {"state": r["code_state"], "issued_at": r["code_issued_at"], "wrong": r["code_failures"], "wrong_max": svc.WRONG_MAX}, "device": device}


def _link(conn: sqlite3.Connection, case_id: str, link_id: str) -> dict[str, Any]:
    r = svc.row(conn, link_id)
    if r is None or r["case_id"] != case_id:
        raise not_found(LINK_NOT_FOUND)
    return r


def _may_share(conn: sqlite3.Connection, principal: Principal, case_id: str) -> None:
    """The case is readable, then `cases.share` at the installation (the audited 403)."""
    _read_scope(conn, principal)
    _get_seen(conn, principal, case_id)
    require(conn, principal, svc.PERMISSION, INSTALLATION)


# ---------------------------------------------------------------- the administrator

def _settings_answer(conn: sqlite3.Connection) -> dict[str, Any]:
    return {"values": svc.load(conn), "ranges": svc.ranges(), "missing": svc.missing(conn), "open": svc.open_count(conn, svc.now_utc())}


@router.get("/evidence-links/settings", **wire(W.EvidenceLinkSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: the switch, the defaults of a new link, what keeps a link from opening outside, how many are open."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    return _settings_answer(conn)


class SettingsIn(BaseModel):
    """A partial change; an unknown key is a 422."""
    model_config = ConfigDict(extra="forbid")
    enabled: StrictBool | None = None
    hours: Literal[24, 72, 168] | None = None
    downloads: StrictInt | None = Field(None, ge=svc.DOWNLOADS_RANGE[0], le=svc.DOWNLOADS_RANGE[1])
    max_mb: StrictInt | None = Field(None, ge=svc.MAX_MB_RANGE[0], le=svc.MAX_MB_RANGE[1])


@router.put("/evidence-links/settings", **wire(W.EvidenceLinkSettings))
def put_settings(request: Request, body: SettingsIn, principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: change the settings (system.configure, installation; audited). Switching off ends every open link at once."""
    require(conn, principal, CONFIGURE, INSTALLATION)
    changes = body.model_dump(exclude_none=True)
    before = svc.load(conn)
    after = svc.save(conn, changes)
    now = svc.now_utc()
    ended = svc.end_many(conn, "switched_off", now, actor=principal, request_id=_rid(request)) if before["enabled"] and not after["enabled"] else []
    audit(conn, actor=principal, action="case.link.settings", decision="allowed", resource_type="settings", resource_id=svc.SETTING_KEY,
          request_id=_rid(request), details={"changed": sorted(k for k in changes if before[k] != after[k]), "ended": len(ended),
                                             **({"enabled": after["enabled"]} if "enabled" in changes else {})})
    svc.drop_files(conn, settings_of(request).data_dir, ended, now)
    return _settings_answer(conn)


# ---------------------------------------------------------------- the sender

@router.get("/cases/{case_id}/links", **wire(W.EvidenceLinkList))
def list_links(case_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: is the feature on, may this reader send, what is missing outside, and the links of the file (newest first; only for
    a holder of `cases.share`)."""
    _read_scope(conn, principal)
    _get_seen(conn, principal, case_id)
    cfg = svc.load(conn)
    can = authorize(conn, principal, svc.PERMISSION, INSTALLATION).allowed
    now = svc.now_utc()
    rows = svc.of_case(conn, case_id)[:LIST_MAX] if can else []
    counts = svc.downloads_of_case(conn, case_id) if rows else {}
    return {"enabled": cfg["enabled"], "can_share": can, "missing": svc.missing(conn) if can and cfg["enabled"] else [],
            "defaults": {"hours": cfg["hours"], "downloads": cfg["downloads"], "max_mb": cfg["max_mb"]}, "ranges": svc.ranges(),
            "links": [_view(r, counts.get(r["id"], 0), now) for r in rows]}


Line = Annotated[str, StringConstraints(max_length=400)]


class LinkIn(BaseModel):
    """`recipient` is the sender's own label and is never shown outside; `title` and `message` are what the recipient reads."""
    model_config = ConfigDict(extra="forbid")
    recipient: Line
    title: Line
    message: Annotated[str, StringConstraints(max_length=2000)] = ""
    hours: Literal[24, 72, 168]
    downloads: StrictInt = Field(ge=svc.DOWNLOADS_RANGE[0], le=svc.DOWNLOADS_RANGE[1])
    items: list[Annotated[str, StringConstraints(min_length=1, max_length=64)]] = Field(min_length=1, max_length=svc.FILES_MAX)


def _text(value: str, field: str, limit: int, *, required: bool, lines: bool = False) -> str:
    s = svc.clean(value, limit, lines=lines)
    if (required and not s) or len(s) > limit:
        raise field_error("ערך לא תקין.", [field])
    return s


def _require_footage(conn: sqlite3.Connection, principal: Principal, cameras: list[str]) -> None:
    """Who opens a package to somebody - with a new link or with a new code to an old one - may export the footage of every camera in it (an
    imported file belongs to no camera here: the installation)."""
    for cam in sorted(set(cameras)):
        if cam == svc.ALL_CAMERAS:
            require(conn, principal, "video.export", INSTALLATION)
        else:
            require_camera(conn, principal, cam, "video.export")


def _sources(settings: Settings, conn: sqlite3.Connection, principal: Principal, case_id: str, wanted: list[str]) -> tuple[list[pkg.Source], list[str]]:
    """The chosen items as files on this installation's disk, in the order of the case, and the cameras they come from (`_require_footage`);
    an item without a preserved copy is refused, never left out silently."""
    items, _hidden = _items(settings, conn, case_id, None, False)
    by_id = {i["id"]: i for i in items}
    if len(set(wanted)) != len(wanted) or any(i not in by_id for i in wanted):
        raise field_error("אחד הפריטים שנבחרו כבר לא בתיק. רענן ונסה שוב.", ["items"])
    chosen = [i for i in items if i["id"] in set(wanted)]
    cameras = sorted({svc.ALL_CAMERAS if i["imported"] or not i["camera_id"] else i["camera_id"] for i in chosen if i["imported"] or i["kind"] != "note"})
    _require_footage(conn, principal, cameras)
    out: list[pkg.Source] = []
    for i in chosen:
        if i["kind"] == "note":
            out.append(pkg.Source("note", None, i["created_at"], None, text=str(i["note"] or "").strip()))
            continue
        if i["preservation"] != "preserved":
            raise ApiError(409, "evidence_item_not_preserved", "אחד הפריטים שנבחרו עדיין בלי עותק שמור. שמור אותו ונסה שוב.", details={"item_id": i["id"]})
        job = ex.get_job(conn, i["export_job_id"]) if i["export_job_id"] and not i["imported"] else None
        if job:
            path, digest = ex.output_path(settings, job), job.get("sha256")
            start, end = job.get("actual_from") or i["from_at"], job.get("actual_to") or i["to_at"]
        else:
            path, digest, start, end = case_file(settings.data_dir, i["file_path"]), i["file_sha256"], i["from_at"], i["to_at"]
        event = i["event"] or {}
        out.append(pkg.Source("snapshot" if i["kind"] == "snapshot" else "clip", i["camera_name"], start, None if i["kind"] == "snapshot" else end, path, digest,
                              event.get("type"), event.get("occurred_at")))
    return out, cameras


def _room(settings: Settings, conn: sqlite3.Connection, need: int) -> None:
    free, floor = ex.free_bytes(settings), int(setting_value(conn, "storage.min_free_mb"))
    if free is not None and free - need < floor * MB:
        raise ApiError(507, "insufficient_storage", "אין מספיק מקום פנוי בדיסק של התוסף לחבילה הזו. פנה מקום ונסה שוב.",
                       details={"free_mb": free // MB, "min_free_mb": floor})


@router.post("/cases/{case_id}/links", status_code=201, **wire(W.EvidenceLinkCreated))
def create_link(case_id: str, body: LinkIn, request: Request, principal: Principal = Depends(current_principal),
                conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: write the signed package and open a link to it (cases.share; the whole file; video.export on every camera in it;
    audited `case.link.create`). The access code is in this answer and never again."""
    _may_share(conn, principal, case_id)
    if not svc.switch_on(conn):
        raise _refuse("evidence_links_off")
    _require_whole_case(conn, principal, request, case_id, "case.link.create")
    step_up.guard(conn, request, principal, svc.PERMISSION)  # a channel to the outside: the second factor when step-up is on (off by default)
    gaps = svc.missing(conn)
    if gaps:
        raise _refuse("evidence_links_unreachable", missing=gaps)
    recipient = _text(body.recipient, "recipient", 120, required=True)
    title = _text(body.title, "title", 120, required=True)
    message = _text(body.message, "message", 1000, required=False, lines=True)
    if svc.open_count(conn, svc.now_utc()) >= svc.LIVE_MAX:
        raise _refuse("evidence_links_full")
    settings, cfg = settings_of(request), svc.load(conn)
    sources, cameras = _sources(settings, conn, principal, case_id, body.items)
    sizes = sum(s.path.stat().st_size for s in sources if s.path is not None and s.path.is_file())
    if sizes > cfg["max_mb"] * MB:
        raise _too_large(cfg["max_mb"])
    _room(settings, conn, sizes + 2 * MB)
    organization = brand.public_brand(conn).get("organization") or ""
    iid = bundle_svc.installation_id(conn, create=True)
    zone_name = site_zone_name(conn)
    link_id = links.new_link_id()
    if not svc.BUILD_LOCK.acquire(blocking=False):
        raise ApiError(409, "evidence_busy", "חבילה אחרת נמצאת עכשיו בהכנה. נסה שוב בעוד רגע.", retryable=True)
    try:
        with unlocked(conn):
            package = pkg.build(settings, link_id, sources, title=title, message=message, organization=organization, zone_name=zone_name, installation=iid,
                                max_bytes=cfg["max_mb"] * MB, now=svc.now_utc())
    except pkg.PackageError as e:
        if e.code == "evidence_too_large":
            raise _too_large(cfg["max_mb"]) from None
        raise _refuse(e.code) from None
    finally:
        svc.BUILD_LOCK.release()
    try:
        _get_seen(conn, principal, case_id)  # the file may have been deleted, and the rights or the switch changed, while the package was written
        require(conn, principal, svc.PERMISSION, INSTALLATION)
        r, code = svc.create(conn, link_id=link_id, case_id=case_id, package=package, camera_ids=cameras, recipient=recipient, title=title,
                             message=message, hours=body.hours, downloads=body.downloads, actor=principal, now=svc.now_utc(), request_id=_rid(request))
        address = svc.url(conn, r)
    except svc.LinkRefused as e:
        pkg.remove(settings.data_dir, link_id)
        raise _refuse(e.code) from None
    except links.PublicUrlError:
        pkg.remove(settings.data_dir, link_id)
        raise _refuse("evidence_links_unreachable", missing=["address"]) from None
    except BaseException:
        pkg.remove(settings.data_dir, link_id)
        raise
    return {"link": _view(r, 0, svc.now_utc()), "url": address, "code": code}


@router.get("/cases/{case_id}/links/{link_id}", **wire(W.EvidenceLinkDetail))
def one_link(case_id: str, link_id: LINK_ID, principal: Principal = Depends(current_principal_ro),
             conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: one link - its files with their values and downloads, and its log, newest first (cases.share). The camera names only
    for a reader who may see the events of every camera in the package."""
    _may_share(conn, principal, case_id)
    r = _link(conn, case_id, link_id)
    rows = svc.files(conn, link_id)
    names = {f["position"]: f["name"] for f in rows}
    seen = all(authorize(conn, principal, "events.read", INSTALLATION if c == svc.ALL_CAMERAS else ("camera", c)).allowed for c in svc.cameras(r))
    return {"link": _view(r, sum(int(f["downloads"]) for f in rows), svc.now_utc()),
            "files": [{"file": f["position"], "kind": f["kind"], "name": f["name"], "camera": f["camera_name"] if seen else None, "from_at": f["from_at"], "to_at": f["to_at"],
                       "bytes": f["size_bytes"], "sha256": f["sha256"], "downloads": f["downloads"]} for f in rows],
            "events": [{"id": e["id"], "at": e["at"], "kind": e["kind"], "file": names.get(e["position"]), "device": e["device"], "name": e["name"], "detail": e["detail"]}
                       for e in svc.events(conn, link_id)]}


@router.post("/cases/{case_id}/links/{link_id}/code", **wire(W.EvidenceLinkCreated))
def new_code(case_id: str, link_id: LINK_ID, request: Request, principal: Principal = Depends(current_principal),
             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: a new access code, shown once; the old code and the device that used it end (cases.share, and video.export on
    every camera in the package: a new code opens it; audited `case.link.code`)."""
    _may_share(conn, principal, case_id)
    _require_footage(conn, principal, svc.cameras(_link(conn, case_id, link_id)))
    step_up.guard(conn, request, principal, svc.PERMISSION)  # opens the package to a device again; withdrawing never asks
    try:
        r, code = svc.reissue_code(conn, link_id, actor=principal, now=svc.now_utc(), request_id=_rid(request))
        address = svc.url(conn, r)
    except svc.LinkRefused as e:
        raise _refuse(e.code) from None
    except links.PublicUrlError:
        raise _refuse("evidence_links_unreachable", missing=["address"]) from None
    return {"link": _view(r, svc.downloads_of_case(conn, case_id).get(link_id, 0), svc.now_utc()), "url": address, "code": code}


@router.post("/cases/{case_id}/links/{link_id}/withdraw", **wire(W.EvidenceLinkWithdrawn))
def withdraw(case_id: str, link_id: LINK_ID, request: Request, principal: Principal = Depends(current_principal),
             conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """EVIDENCE-LINK-2680: end a link for good, from the next request on, and delete its package (cases.share; audited `case.link.withdraw`).
    Works with the feature off too, and again on an ended link (`changed: false`). Who made a link ends it also when the case is no longer
    shown to him (PERMISSION-CHECKS-2820): the package stays open to its recipient until somebody does."""
    made = svc.row(conn, link_id)
    if made is not None and made["case_id"] == case_id and made["created_by"] == principal.user_id:
        require(conn, principal, svc.PERMISSION, INSTALLATION)
    else:
        _may_share(conn, principal, case_id)
    _link(conn, case_id, link_id)
    now = svc.now_utc()
    changed = svc.end(conn, link_id, "manual", now, actor=principal, request_id=_rid(request))
    if changed:
        svc.drop_files(conn, settings_of(request).data_dir, [link_id], now)
    return {"changed": changed, "link": _view(_link(conn, case_id, link_id), svc.downloads_of_case(conn, case_id).get(link_id, 0), now)}
