"""SITE-HANDOVER-2640: the site handover report and the equipment register - the HTTP surface (services/site_handover.py,
services/equipment_register.py; Arx RBAC is the only authority).

    GET  /reports/handover                      the screen's header: counts, readiness, register counts, settings   reports.handover | system.configure
    GET  /reports/handover.pdf?copy=&lang=      the PDF (installer's or customer's copy; audited)                   reports.handover
    GET  /reports/handover/settings             the `handover.*` settings                                           reports.handover | system.configure
    PUT  /reports/handover/settings             change them (validated whole, every changed key audited)            system.configure
    GET  /equipment-register                    every known device and what was recorded for it                     reports.handover | system.configure
    PUT  /equipment-register/{kind}/{device_id} record one device's fields (audited; the serial's value never)     system.configure

Installation scope only: a handover covers the whole installation. The serial number is answered only to a caller who may edit the
register; the PDF prints it only when the copy's setting allows it. A camera's picture goes into the PDF only for a caller who holds
`video.live` on that camera (the snapshot route's rule); a stale stored picture is refreshed through the snapshot route's own fetch path
(routers/cameras.refresh_still) within `handover.snapshot_budget_s`."""
from __future__ import annotations

import hashlib
import sqlite3
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, Path, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError
from ..i18n import lang_of, t
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services.page_sources import Sources, refuse, refuse_denied
from ..services import equipment_register as reg
from ..services import site_handover as svc
from ..wire import site_handover as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def _may(conn: sqlite3.Connection, principal: Principal, permission: str) -> bool:
    return authorize(conn, principal, permission, INSTALLATION).allowed


def _require_reader(conn: sqlite3.Connection, principal: Principal) -> tuple[bool, bool]:
    """(may generate, may configure); neither = the audited 403 of the report permission."""
    gen, conf = _may(conn, principal, svc.PERMISSION), _may(conn, principal, svc.CONFIGURE)
    if not (gen or conf):
        require(conn, principal, svc.PERMISSION, INSTALLATION)
    return gen, conf


READS = (svc.PERMISSION, svc.CONFIGURE)  # either of them reads the register


def _shown(sources: Sources, permission: str, *reads: str) -> Any:
    """Which devices of the register are open to the caller - by his recorder choice (PAGE-ACCESS-2770-SWEEP) for the permission, and by the
    denies for `reads` (default: the permission): (kind, id) -> bool."""
    cams, recs = sources.closed_by_choice(permission) | sources.denied_cameras(*(reads or (permission,))), sources.closed_recorders(permission)
    return lambda kind, device_id: device_id not in (cams if kind == "camera" else recs if kind == "recorder" else ())


def _left_out(conn: sqlite3.Connection, sources: Sources, permission: str = svc.PERMISSION) -> frozenset[str]:
    """CAMERA-DENY-REPORTS-2780: the cameras Arx has that a deny takes away from the report of this person; the report says that it is partial."""
    denied = sources.denied_cameras(permission)
    return denied & svc.camera_ids(conn) if denied else denied


def _require_whole_site(conn: sqlite3.Connection, principal: Principal) -> None:
    """The handover is ONE document about the whole site - its score, its issues and its lists cannot be cut to some of the recorders - so a
    person whose recorder choice closes any of it is refused (PAGE-ACCESS-2770-SWEEP; the rule of the recording certificate). A deny on a
    camera is not a choice of recorders: that reader gets the document without the camera, and the document says so."""
    sources = Sources(conn, principal)
    recs, cams = sources.closed_recorders(svc.PERMISSION), sources.closed_by_choice(svc.PERMISSION) - sources.denied_cameras(svc.PERMISSION)
    if recs or cams:
        refuse(conn, principal, "recorder" if recs else "camera", min(recs or cams), svc.PERMISSION)


class SettingsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    changes: dict[str, bool | int | str] = Field(max_length=len(svc.SETTINGS))


class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    installed_on: str | None = Field(default=None, max_length=10)
    warranty_until: str | None = Field(default=None, max_length=10)
    supplier_note: str | None = Field(default=None, max_length=reg.NOTE_MAX + 20)
    serial: str | None = Field(default=None, max_length=reg.SERIAL_MAX + 20)


# ---------------------------------------------------------------- the summary and the settings

@router.get("/reports/handover", **wire(W.HandoverSummary))
def summary(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """What the PDF will hold (counts only: no picture, no device is asked), the readiness score, the register's counts and the settings.
    The counts and the score are the installation's for every reader; the register and the issues are counted as he is shown them
    (`partial`: some are not)."""
    gen, conf = _require_reader(conn, principal)
    lang = lang_of(conn, principal)
    cams = svc.camera_counts(conn)
    ready = svc.readiness_block(conn, settings_of(request), lang)
    sources = Sources(conn, principal)
    devices, hidden = reg.devices(conn, lang), _left_out(conn, sources, svc.PERMISSION if gen else svc.CONFIGURE)
    unlisted = sources.denied_cameras(*READS)
    listed = [d for d in devices if d["kind"] != "camera" or d["device_id"] not in unlisted]
    days = svc.number(conn, "handover.warranty_notice_days")
    open_issues = len(svc.issues(conn, ready, lang, hidden)) if svc.flag(conn, "handover.include_issues") else 0
    return {
        "site_name": svc.site_name(conn), "copies": list(svc.COPIES),
        "counts": {"recorders": sum(1 for d in devices if d["kind"] == "recorder"), **cams,
                   "stations": sum(1 for d in devices if d["kind"] == "station")},
        "readiness": {k: ready[k] for k in ("score", "level", "level_text", "advice_score", "advice_met", "handover_done")},
        "issues": open_issues,
        "equipment": {"devices": len(listed), "recorded": sum(1 for d in listed if d["updated_at"]),
                     "warranty_soon": sum(1 for d in listed if days and d["warranty_days_left"] is not None and 0 <= d["warranty_days_left"] <= days)},
        "settings": svc.settings_view(conn), "can_generate": gen, "can_configure": conf, "last_report": svc.last_report(conn),
        **({"partial": True} if hidden else {}),
    }


@router.get("/reports/handover/settings", **wire(W.HandoverSettingsAnswer))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The `handover.*` settings (what the PDF prints, the snapshot refresh, the warranty notice)."""
    _require_reader(conn, principal)
    return {"settings": svc.settings_view(conn)}


@router.put("/reports/handover/settings", **wire(W.HandoverSettingsAnswer))
def put_settings(body: SettingsIn, request: Request, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Change the `handover.*` settings: validated whole (one bad key = 422, nothing stored), every changed key audited."""
    require(conn, principal, svc.CONFIGURE, INSTALLATION)
    changed = svc.update_settings(conn, principal, dict(body.changes), _rid(request))
    return {"settings": svc.settings_view(conn), "changed": changed}


# ---------------------------------------------------------------- the PDF

def _pictures(request: Request, conn: sqlite3.Connection, principal: Principal, hidden: frozenset[str]) -> tuple[dict[str, dict[str, Any]], dict[str, bytes]]:
    """(camera id -> snapshot facts for the model, reference -> re-encoded JPEG). Only cameras the caller may watch live, none of the
    `hidden` ones; a stored picture older than `handover.snapshot_max_age_min` is refreshed first while the time budget lasts (an offline
    camera is not asked)."""
    from ..services.access import camera_scope
    from .cameras import refresh_still

    if not svc.flag(conn, "handover.include_snapshots"):
        return {}, {}
    settings = settings_of(request)
    scope = camera_scope(conn, principal, "video.live")
    refresh = svc.flag(conn, "handover.refresh_snapshots")
    max_age = svc.number(conn, "handover.snapshot_max_age_min") * 60
    deadline = time.monotonic() + svc.number(conn, "handover.snapshot_budget_s")
    folder = settings.data_dir / "snapshots"
    facts: dict[str, dict[str, Any]] = {}
    pictures: dict[str, bytes] = {}
    rows = svc.picture_cameras(conn)
    for i, cam in enumerate(rows):
        cid = cam["id"]
        if cid in hidden:
            continue
        if not scope.allows(cid):
            facts[cid] = {"state": "not_permitted"}
            continue
        path = folder / f"{cid}.jpg"
        age = (time.time() - path.stat().st_mtime) if path.exists() else None
        if refresh and (age is None or age > max_age) and cam["status"] != "offline" and time.monotonic() < deadline:
            if refresh_still(settings, conn, cid):
                age = (time.time() - path.stat().st_mtime) if path.exists() else None
        small = svc.reencode(path.read_bytes()) if age is not None and path.exists() else None
        if small is None:
            facts[cid] = {"state": "none"}
            continue
        ref = f"c{i}"
        pictures[ref] = small
        facts[cid] = {"state": "fresh" if age is not None and age <= max_age else "stored", "age_s": int(age or 0), "ref": ref,
                      "sha256": hashlib.sha256(small).hexdigest()[:16]}
    return facts, pictures


@router.get("/reports/handover.pdf")
def handover_pdf(request: Request, copy: Literal["installer", "customer"] = "installer", lang: Literal["he", "en"] | None = None,
                 principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The site handover report as ONE PDF (Hebrew first), rendered in the isolated report child. Audited."""
    from ..services import site_handover_pdf

    require(conn, principal, svc.PERMISSION, INSTALLATION)
    _require_whole_site(conn, principal)
    lang = lang or lang_of(conn, principal)
    hidden = _left_out(conn, Sources(conn, principal))
    facts, pictures = _pictures(request, conn, principal, hidden)
    model = svc.build(conn, settings_of(request), lang=lang, copy=copy, now_ts=now_ts(), snapshots=facts, register_rows=reg.for_report(conn, lang), hidden=hidden)
    try:
        content = site_handover_pdf.render(model, pictures)
    except site_handover_pdf.PdfError as e:
        too_large = e.code in ("pdf_page_limit", "pdf_too_large")
        raise ApiError(422 if too_large else 503, e.code, t("handover.pdf_too_large" if too_large else "handover.pdf_unavailable"), retryable=not too_large) from None
    audit(conn, actor=principal, action=svc.PDF_ACTION, decision="allowed", resource_type="handover_report", resource_id=copy, request_id=_rid(request),
          details={"copy": copy, "lang": model["lang"], "cameras": model["counts"]["cameras"], "pictures": len(pictures), "serials": model["options"]["serials"],
                   "network": model["options"]["network"], "register": len(model["register"]), "digest": model["digest"][:16],
                   **({"hidden_cameras": len(hidden)} if hidden else {})})
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{svc.filename(model)}"', "Cache-Control": "private, no-store", "X-Report-Digest": model["digest"]})


# ---------------------------------------------------------------- the equipment register

@router.get("/equipment-register", **wire(W.RegisterList))
def register_list(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The equipment register: every known recorder, camera and intercom station with what was recorded (the serial for an editor only)."""
    _gen, conf = _require_reader(conn, principal)
    lang = lang_of(conn, principal)
    sources = Sources(conn, principal)
    shown = _shown(sources, svc.CONFIGURE if conf else svc.PERMISSION, *READS)
    plain = sources.denied_cameras(svc.CONFIGURE) if conf else frozenset()  # the serial is an editor's, camera by camera
    devices = [d for d in reg.devices(conn, lang, with_serial=conf) if shown(d["kind"], d["device_id"])]
    return {"devices": [{**d, **dict.fromkeys(reg.SERIAL_KEYS)} if d["kind"] == "camera" and d["device_id"] in plain else d for d in devices], "today": reg.today(conn).isoformat(),
            "warranty_notice_days": svc.number(conn, "handover.warranty_notice_days"), "can_edit": conf}


@router.put("/equipment-register/{kind}/{device_id}", **wire(W.RegisterSaved))
def register_put(body: RegisterIn, request: Request, kind: Literal["camera", "recorder", "station"], device_id: str = Path(min_length=1, max_length=128),
                 principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Record one device's install date, warranty end, supplier note and serial (all empty = forget it). Audited without the serial."""
    require(conn, principal, svc.CONFIGURE, INSTALLATION)
    sources = Sources(conn, principal)
    if not _shown(sources, svc.CONFIGURE)(kind, device_id):
        if kind == "camera" and device_id in sources.denied_cameras(svc.CONFIGURE):
            refuse_denied(conn, principal, device_id, svc.CONFIGURE, _rid(request))
        refuse(conn, principal, kind, device_id, svc.CONFIGURE, _rid(request))
    return reg.save(conn, principal, kind, device_id, body.model_dump(), _rid(request), lang_of(conn, principal))
