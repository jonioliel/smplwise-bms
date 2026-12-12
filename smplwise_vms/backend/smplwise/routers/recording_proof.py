"""Recording proof (RECORDING-PROOF-2640): every night, did each camera record yesterday without gaps, and does its recorder keep the
required days.

- GET  /recording-proof                     the newest night per camera, the night's progress and counts (system.configure or
                                            reports.building, installation)
- POST /recording-proof/check               check yesterday again from the next pass on (system.configure; at most every 10 minutes)
- GET  /recording-proof/settings            the switch, required days, gap threshold, check hour, excluded cameras, per-camera targets
- PUT  /recording-proof/settings            change them (system.configure, audited)
- GET  /recording-proof/month?month=        the month of the certificate (reports.building, installation)
- GET  /recording-proof/certificate.pdf     the monthly certificate as one PDF (reports.building, installation; audited)

Recipients and channels of the alert are the notification policy of `recording.proof` (PUT /notify/policies/recording.proof). Names,
states and numbers only. Nothing here talks to a device: the night's reads are the poller's (services/recording_proof.py)."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Body, Depends, Query, Request
from fastapi.responses import Response

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn
from ..db import database_of, unlocked
from ..errors import ApiError, field_error
from ..rbac import INSTALLATION, Principal, authorize, require
from ..services import recording_proof as rp
from ._common import rid as _rid
from ..wire import recording_proof as W
from ..wire import wire

router = APIRouter()
MANAGE = "system.configure"
REPORTS = "reports.building"


def _rights(conn: sqlite3.Connection, principal: Principal) -> tuple[bool, bool]:
    return authorize(conn, principal, MANAGE, INSTALLATION).allowed, authorize(conn, principal, REPORTS, INSTALLATION).allowed


def _answer(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    manage, reports = _rights(conn, principal)
    if not (manage or reports):
        require(conn, principal, REPORTS, INSTALLATION)  # the uniform 403 (audited)
    return {**rp.view(conn), "can_manage": manage, "can_certificate": reports}


@router.get("/recording-proof", **wire(W.RecordingProofResults))
def get_results(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: per camera the newest night's result (gaps, days kept against the target), the night's progress and counts."""
    return _answer(conn, principal)


@router.post("/recording-proof/check", **wire(W.RecordingProofCheck))
def check(principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: yesterday is checked again from the next pass on (system.configure; at most every 10 minutes)."""
    require(conn, principal, MANAGE, INSTALLATION)
    if not rp.load(conn)["enabled"]:
        raise ApiError(409, "recording_proof_off", "הוכחת ההקלטה כבויה.")
    db = database_of(conn)
    ran = False
    if db is not None:
        with unlocked(conn):
            ran = rp.check_now(db)
    return {**_answer(conn, principal), "checked": ran}


def _settings_answer(conn: sqlite3.Connection) -> dict[str, Any]:
    return {"values": rp.load(conn), "ranges": rp.ranges(), "cameras": rp.camera_choices(conn), "source": rp.SOURCE}


@router.get("/recording-proof/settings", **wire(W.RecordingProofSettings))
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: the switch, the required days, the gap threshold, the check hour, excluded cameras and per-camera targets."""
    require(conn, principal, MANAGE, INSTALLATION)
    return _settings_answer(conn)


@router.put("/recording-proof/settings", **wire(W.RecordingProofSettings))
def put_settings(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal),
                 conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: change the settings (validated against their ranges; audited)."""
    require(conn, principal, MANAGE, INSTALLATION)
    changes = rp.validate(body)
    rp.save(conn, changes)
    audit(conn, actor=principal, action="recording_proof.settings", decision="allowed", resource_type="settings", resource_id=rp.SETTING_KEY,
          request_id=_rid(request), details={"changed": sorted(changes), **({"enabled": changes["enabled"]} if "enabled" in changes else {})})
    return _settings_answer(conn)


def _month(conn: sqlite3.Connection, principal: Principal, month: str | None) -> dict[str, Any]:
    require(conn, principal, REPORTS, INSTALLATION)
    try:
        return rp.month_summary(conn, month)
    except rp.MonthError:
        raise field_error("ערך לא תקין.", ["month"], legacy={"field": "month"}) from None


@router.get("/recording-proof/month", **wire(W.RecordingProofMonth))
def get_month(month: str | None = Query(None, max_length=7), principal: Principal = Depends(current_principal_ro),
              conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-PROOF-2640: the month of the certificate - per camera its recorded hours, gaps and days kept against the target."""
    return _month(conn, principal, month)


@router.get("/recording-proof/certificate.pdf")
def certificate(month: str | None = Query(None, max_length=7), lang: Literal["he", "en"] = "he", principal: Principal = Depends(current_principal_ro),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """RECORDING-PROOF-2640: the monthly recording certificate as ONE PDF (Hebrew first), rendered in the building report's isolated child."""
    from ..services import building_report as rep
    from ..services import building_report_pdf

    summary = _month(conn, principal, month)
    model = rep.certificate_model(summary, lang)
    try:
        content = building_report_pdf.render(model)
    except building_report_pdf.PdfError as e:
        status = 422 if e.code in ("pdf_page_limit", "pdf_too_large") else 503
        raise ApiError(status, e.code, "לא ניתן להפיק את הדוח כרגע." if status == 503 else "הדוח גדול מדי; יש לצמצם את הסעיפים.",
                       details={"message_en": "The report cannot be produced now." if status == 503 else "The report is too large; choose fewer sections."}) from None
    audit(conn, actor=principal, action="recording_proof.certificate", decision="allowed", resource_type="recording_proof", resource_id=summary["month"],
          details={"cameras": summary["totals"]["cameras"], "digest": model["digest"][:16], "lang": model["lang"]})
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{rep.certificate_filename(model)}"', "Cache-Control": "private, no-store",
                             "X-Report-Digest": model["digest"]})
