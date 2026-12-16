"""The signed monthly recording certificate (RECORDING-CERT-2650; services/recording_certificate.py has the rules).

- GET  /recording-proof/certificates                    the issued certificates, the months with checked nights, the next automatic one
                                                        (reports.building, installation)
- GET  /recording-proof/certificates/{cert_id}          one certificate: the stored document, its QR text, its signature state
- GET  /recording-proof/certificates/{cert_id}/pdf      its PDF (?lang=he|en; audited)
- POST /recording-proof/certificates                    issue one now for {month} (system.configure; at most every 30 s; audited)
- POST /recording-proof/certificates/verify             check a code or the QR text ({code} or {qr}; audited)
- POST /recording-proof/certificates/verify-file        check a PDF file (the raw body, at most 12 MiB; audited)
- GET  /recording-proof/certificate.pdf                 the month's newest certificate (?month=&lang=; RECORDING-PROOF-2640's address)

Reading, downloading and verifying need the reports right (reports.building, the right of the building report and of stage 1's month) at
the installation, and a reader whose role covers every camera (REPORTS-ACCESS-2660, `_reader`); issuing by hand needs system.configure.
The automatic certificate of the 1st is the housekeeping pass's (services/janitors.py)."""
from __future__ import annotations

import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Body, Depends, Path, Query, Request
from fastapi.responses import Response

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, read_gate, settings_of
from ..db import database_of, unlocked
from ..errors import ApiError, field_error, forbidden, not_found
from ..rbac import INSTALLATION, Principal, audited_refusal, authorize, require
from ..services import recording_certificate as rc
from ..services import recording_proof as rp
from ..services.access import camera_scope
from ._common import raw_body, rid as _rid
from ..wire import recording_certificate as W
from ..wire import wire

router = APIRouter()
MANAGE = "system.configure"
REPORTS = "reports.building"
VERIFY_FILE_MAX = 12 * 1024 * 1024  # body_limit.LIMITS "recording_certificate_file"; a certificate of 64 cameras is far below 1 MiB
_ID = Path(..., pattern=r"^[0-9a-f]{16}$")


def _reader(conn: sqlite3.Connection, principal: Principal) -> None:
    """Who reads a certificate (REPORTS-ACCESS-2660). It is ONE signed document about every camera of the installation - its totals, its PDF
    and its signature cannot be cut to some of them - so the reader holds `reports.building` at the installation (a site's or a floor's
    administrator does not), and no deny below it takes a camera away from him: role and scope together, as everywhere."""
    require(conn, principal, REPORTS, INSTALLATION)
    if camera_scope(conn, principal, REPORTS).denied:
        raise audited_refusal(conn, principal, forbidden(permission=REPORTS, reason="camera_denied"), action=REPORTS, reason="camera_denied")


_read_gate = read_gate(_reader)


def _row(conn: sqlite3.Connection, cert_id: str) -> dict[str, Any]:
    row = rc.get_row(conn, cert_id)
    if row is None:
        raise not_found()
    return row


@router.get("/recording-proof/certificates", **wire(W.RecordingCertificates))
def list_certificates(request: Request, principal: Principal = Depends(current_principal_ro),
                      conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-CERT-2650: the issued certificates (newest month first; each through the integrity check), the months that can be
    certified and the next automatic one."""
    _reader(conn, principal)
    return {**rc.listing(conn, settings_of(request)), "can_issue": authorize(conn, principal, MANAGE, INSTALLATION).allowed}


@router.get("/recording-proof/certificates/{cert_id}", **wire(W.RecordingCertificateDetail))
def get_certificate(request: Request, cert_id: str = _ID, principal: Principal = Depends(current_principal_ro),
                    conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-CERT-2650: one certificate - the stored document, the QR text, its signature against this installation's keys."""
    _reader(conn, principal)
    return rc.detail(conn, _row(conn, cert_id), settings_of(request))


def _pdf_answer(conn: sqlite3.Connection, request: Request, principal: Principal, row: dict[str, Any], lang: str) -> Response:
    from ..services import recording_certificate_pdf as engine

    db = database_of(conn)
    if db is None:
        raise ApiError(503, "unavailable", "לא ניתן להפיק את התעודה כרגע.")
    try:
        with unlocked(conn):  # no read snapshot held while the render child runs
            data, sha = rc.pdf_bytes(db, settings_of(request), row, lang)
    except rc.CertificateError as e:  # the stored row failed the integrity check: nothing is printed from it
        raise rc.api_error(e) from None
    except engine.PdfError as e:
        if e.code == "pdf_busy":  # review 13.12 M5: the one render slot stayed taken for RENDER_WAIT_S
            raise ApiError(503, "pdf_busy", "התעודה בהכנה כרגע. נסו שוב בעוד רגע.", retryable=True) from None
        status = 422 if e.code in ("pdf_page_limit", "pdf_too_large") else 503
        raise ApiError(status, e.code, "לא ניתן להפיק את התעודה כרגע." if status == 503 else "התעודה ארוכה מדי להפקה.") from None
    audit(conn, actor=principal, action="recording_certificate.download", decision="allowed", resource_type="recording_certificate", resource_id=row["id"],
          request_id=_rid(request), details={"month": row["month"], "lang": lang, "sha256": sha[:16], "code": row["code"][:4]})
    return Response(content=data, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{rc.filename(row, lang)}"', "Cache-Control": "private, no-store",
                             "X-Certificate-Code": rc.code_text(row["code"]), "X-Certificate-Sha256": sha})


@router.get("/recording-proof/certificates/{cert_id}/pdf")
def certificate_pdf(request: Request, cert_id: str = _ID, lang: Literal["he", "en"] = "he", principal: Principal = Depends(current_principal_ro),
                    conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """RECORDING-CERT-2650: the certificate's PDF (Hebrew first; English) - made once from the stored document, then the same file."""
    _reader(conn, principal)
    return _pdf_answer(conn, request, principal, _row(conn, cert_id), lang)


@router.get("/recording-proof/certificate.pdf")
def month_certificate_pdf(request: Request, month: str | None = Query(None, max_length=7), lang: Literal["he", "en"] = "he",
                          principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """RECORDING-PROOF-2640's address, now the signed certificate: the newest certificate of `month` (default: the newest of all)."""
    _reader(conn, principal)
    if month is not None:
        try:
            rp.month_span(month)
        except rp.MonthError:
            raise field_error("ערך לא תקין.", ["month"], legacy={"field": "month"}) from None
    row = rc.newest_for_month(conn, month)
    if row is None:
        raise ApiError(404, "certificate_not_issued", "לחודש הזה עוד לא הונפקה תעודת הקלטה.")
    return _pdf_answer(conn, request, principal, row, lang)


@router.post("/recording-proof/certificates", status_code=201, **wire(W.RecordingCertificateDetail))
def issue_certificate(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal),
                      conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """RECORDING-CERT-2650: issue the certificate of {month} now (a month still running: an interim certificate up to yesterday).
    system.configure; at most every 30 seconds; audited. Earlier certificates of the month stay in the history."""
    require(conn, principal, MANAGE, INSTALLATION)
    month = body.get("month") if isinstance(body, dict) else None
    if not isinstance(month, str) or len(month) != 7 or set(body) - {"month"}:
        raise field_error("ערך לא תקין.", ["month"], legacy={"field": "month"})
    if not rc.manual_allowed():
        raise ApiError(429, "rate_limited", "יותר מדי בקשות. נסו שוב בעוד רגע.", retryable=True, details={"retry_after_s": int(rc.MANUAL_MIN_S)})
    db = database_of(conn)
    if db is None:
        raise ApiError(503, "unavailable", "לא ניתן להפיק את התעודה כרגע.")
    settings = settings_of(request)
    try:
        with unlocked(conn):  # issue() opens its own connections: the read of the nights, then one short write
            row = rc.issue(db, settings, month, trigger="manual", actor=principal)
    except rc.CertificateError as e:
        rc.manual_release()  # a month that cannot be certified does not hold the next try back
        raise rc.api_error(e) from None
    return rc.detail(conn, row, settings)


@router.post("/recording-proof/certificates/verify", **wire(W.RecordingCertificateVerify))
def verify(request: Request, body: dict[str, Any] = Body(...), principal: Principal = Depends(current_principal_ro),
           conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-CERT-2650: check a verification code ({code}) or the text of the QR code ({qr}) against the history and the keys."""
    _reader(conn, principal)
    code, qr = (body.get("code"), body.get("qr")) if isinstance(body, dict) else (None, None)
    if (code is None) == (qr is None) or not isinstance(code if code is not None else qr, str) or len(code or qr) > 1000 or set(body) - {"code", "qr"}:
        raise field_error("ערך לא תקין.", ["code" if qr is None else "qr"], legacy={"field": "code" if qr is None else "qr"})
    settings = settings_of(request)
    out = rc.verify_code(conn, settings, code) if code is not None else rc.verify_qr(conn, settings, qr)
    _audit_verify(conn, request, principal, out)
    return out


@router.post("/recording-proof/certificates/verify-file", **wire(W.RecordingCertificateVerify))
async def verify_file(request: Request, principal: Principal = Depends(_read_gate), raw: bytes = Depends(raw_body),
                      conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """RECORDING-CERT-2650: check a PDF (the raw body): byte for byte one of the files handed out, and that certificate's signature."""
    if not raw:
        raise field_error("ערך לא תקין.", ["file"], legacy={"field": "file"})
    if len(raw) > VERIFY_FILE_MAX:
        raise ApiError(413, "payload_too_large", "הקובץ גדול מדי.")
    settings = settings_of(request)
    out = rc.verify_file(conn, settings, raw)  # one SHA-256 and one indexed lookup
    _audit_verify(conn, request, principal, out)
    return out


def _audit_verify(conn: sqlite3.Connection, request: Request, principal: Principal, out: dict[str, Any]) -> None:
    cert = out.get("certificate") or {}
    audit(conn, actor=principal, action="recording_certificate.verify", decision="allowed", resource_type="recording_certificate",
          resource_id=cert.get("id"), request_id=_rid(request),
          details={"how": out["how"], "found": out["found"], "valid": out["valid"], "reason": out["reason"], **({"month": cert["month"]} if cert else {})})
