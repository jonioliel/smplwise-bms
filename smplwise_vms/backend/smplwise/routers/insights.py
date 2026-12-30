"""CR-INSIGHT215 (2.15.0 "insights and reports", docs/changes/CR-INSIGHT215.md) - read-only insights and the monthly building report.

Routes (all under /api/v1; every part ships OFF - a switched-off part answers the uniform 404 to everyone, before any permission check, so it
says nothing):
* `GET /insights/settings`, `PUT /insights/settings` - the thresholds and the door pairs (`insights.manage`, installation); turning a switch on
  or off needs `system.configure` as well. Audited.
* `GET /insights/doors` - door openings without a matching entry event (`insights.read`, scoped per door by its contact sensor). Audited.
* `GET /insights/waste` - lights / air conditioning on in empty rooms or at night, and night consumption anomalies (`insights.read`, scoped
  per device / meter). Audited.
* `GET /reports/building/preview`, `GET /reports/building.pdf` - the monthly building report (`reports.building`, installation); each section
  also needs its own module's read permission (section 6 of the CR) and is otherwise omitted. The PDF is audited.
* `GET / PUT /reports/building/delivery` - the scheduled monthly delivery (slice 3; MONTHLY-REPORT-EMAIL-2650: the PDF attached, chosen
  people at their own e-mail, the delivery log), `POST /reports/building/delivery/test` - the previous month's report to the caller's own
  e-mail or one notification address now (3 a minute), `POST /reports/building/delivery/retry` - queue a month's undelivered rows again.
  insights.manage; audited without any address.

Nothing here sends anything to a device or to Home Assistant; answers carry friendly names and opaque keys, never entity ids (the settings
route, for its managers, is the one exception: the door pairs are entity ids by nature)."""
from __future__ import annotations

import sqlite3
import time
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field

from ..audit import audit
from ..auth import current_principal, current_principal_ro, get_conn, get_read_conn, settings_of
from ..errors import ApiError, field_error, not_found
from ..rbac import INSTALLATION, Principal, authorize, permissions_anywhere, require
from ..services import insights_common as ic
from ..services import shared_edit, shared_rows
from ..wire import insights as W
from ._common import rid
from ._form_change import FormChange
from ..wire import wire

router = APIRouter()


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def _store(request: Request) -> Any:
    """The electricity store when this installation has one; never created here (a read must not make a file)."""
    from ..services import energy_store as st

    settings = settings_of(request)
    if not (Path(settings.data_dir) / st.FILE_NAME).exists():
        return None
    return st.store_for(settings)


def _water_store(request: Request) -> Any:
    """MONTHLY-REPORT-EMAIL-2650: the water store when this installation has one (the report's water section); never created here."""
    from ..services import water_meters as wm

    settings = settings_of(request)
    if not (Path(settings.data_dir) / wm.FILE_NAME).exists():
        return None
    return wm.store_for(settings)


def _off(conn: sqlite3.Connection, key: str) -> None:
    if not ic.switch_on(conn, key):
        raise not_found("הפריט לא נמצא.")


def _range(rng: str, start: str | None, end: str | None) -> tuple[int, int]:
    try:
        return ic.parse_range(rng, start, end, now_ts())
    except ValueError as e:
        raise ApiError(422, "validation", ic.MESSAGES["range"]["he"], details={"fields": [str(e)], "message_en": ic.MESSAGES["range"]["en"]}) from None


# ---------------------------------------------------------------- settings

class SettingsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    settings: dict[str, Any] | None = None
    switches: dict[str, bool] | None = Field(default=None, max_length=len(ic.SWITCHES))


def _settings_out(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    return {"settings": ic.load(conn), "switches": ic.switches(conn), "can_switch": authorize(conn, principal, ic.CONFIGURE, INSTALLATION).allowed,
            "sections": list(ic.SECTIONS), "domains": list(ic.WASTE_DOMAINS)}


@router.get("/insights/settings")
def get_settings(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The insight thresholds, the door pairs and the switches (insights.manage)."""
    require(conn, principal, ic.MANAGE, INSTALLATION)
    return _settings_out(conn, principal)


@router.put("/insights/settings")
def put_settings(body: SettingsIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Save the thresholds / door pairs (insights.manage) and the switches (also system.configure). The document is validated whole."""
    require(conn, principal, ic.MANAGE, INSTALLATION)
    changed: dict[str, Any] = {}
    if body.switches:
        unknown = [k for k in body.switches if k not in ic.SWITCHES]
        if unknown:
            raise ApiError(422, "validation", ic.MESSAGES["validation"]["he"], details={"fields": [f"switches.{k}"[:80] for k in unknown], "message_en": ic.MESSAGES["validation"]["en"]})
        require(conn, principal, ic.CONFIGURE, INSTALLATION)
    if body.settings is not None:
        try:
            doc = ic.validate(body.settings, conn)
        except ic.Invalid as e:  # ADR-019 Step 1
            raise field_error(ic.MESSAGES["validation"]["he"], e.fields[:40], extra={"message_en": ic.MESSAGES["validation"]["en"]}) from None
        ic.save(conn, doc)
        changed["settings"] = {"pairs": len(doc["doors"]["pairs"]), "sections": len(doc["report"]["sections"])}
    if body.switches:
        from ..db import set_setting

        before = ic.switches(conn)
        for k, v in body.switches.items():
            set_setting(conn, k, "true" if v else "false")
        changed["switches"] = {k: v for k, v in body.switches.items() if before.get(k) != v}
    audit(conn, actor=principal, action="insights.settings.update", decision="allowed", resource_type="insights_settings", resource_id="settings", details=changed)
    return _settings_out(conn, principal)


_SETTINGS_GROUPS = ("doors", "waste", "generator", "report")


@router.patch("/insights/settings", **wire(W.InsightSettingsAnswer))
def change_settings(body: FormChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """What one form changed of the thresholds, each field named with its group ("doors.min_open_s"), and a door pair by its sensor (LOST-EDITS-REST-B-2830).
    The switches are saved one at a time, as before."""
    require(conn, principal, ic.MANAGE, INSTALLATION)
    now = ic.load(conn)
    merged = shared_rows.merge(shared_rows.dotted(now, _SETTINGS_GROUPS), body.was, body.changes, rows=("doors.pairs",), key="sensor_entity_id", lists=("waste.domains", "report.sections"))
    doc = {**now, **shared_rows.undotted(merged, now, _SETTINGS_GROUPS)}
    known = set(ic.known_sections(conn))  # and what this form listed, when the sections are what was changed (`ic.save`)
    if "report.sections" in merged:
        known |= {s for d in (body.was, body.changes) for s in d["report.sections"] if isinstance(s, str)}
    doc["report"] = {**doc["report"], "known": [s for s in ic.SECTIONS if s in known]}
    return put_settings(SettingsIn(settings=doc), principal, conn)


@router.get("/insights/status")
def status(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, bool]:
    """Which parts the caller may open right now (switch on AND the permission held): drives the navigation only. Computes nothing, writes
    nothing, no audit row; a caller who holds none of the three permissions anywhere gets the audited 403."""
    anywhere = set(permissions_anywhere(conn, principal))
    if not anywhere & {ic.READ, ic.MANAGE, ic.REPORT}:
        require(conn, principal, ic.READ, INSTALLATION)
    sw = ic.switches(conn)
    return {"doors": sw[ic.SW_DOORS] and ic.READ in anywhere, "waste": sw[ic.SW_WASTE] and ic.READ in anywhere,
            "report": sw[ic.SW_REPORT] and authorize(conn, principal, ic.REPORT, INSTALLATION).allowed}


# ---------------------------------------------------------------- the insights

@router.get("/insights/doors")
def doors(range: str = Query("7d", max_length=8), start: str | None = Query(None, alias="from", max_length=40), end: str | None = Query(None, alias="to", max_length=40),  # noqa: A002
          principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Door openings without a matching entry event, per door the caller sees (insights.read; door and time only)."""
    from ..services import floor_sub_areas, insights_doors

    _off(conn, ic.SW_DOORS)
    scope = ic.Scope(conn, principal, ic.READ)
    lo, hi = _range(range, start, end)
    out = insights_doors.report(conn, scope, lo, hi, names=floor_sub_areas.Names(conn, principal, ic.READ))
    audit(conn, actor=principal, action="insights.doors.read", decision="allowed", resource_type="insights", resource_id="doors",
          details={"doors": len(out["doors"]), "unexplained": out["total"]["unexplained"], "range_s": hi - lo})
    return out


@router.get("/insights/waste")
def waste(request: Request, range: str = Query("7d", max_length=8), start: str | None = Query(None, alias="from", max_length=40),  # noqa: A002
          end: str | None = Query(None, alias="to", max_length=40), principal: Principal = Depends(current_principal_ro),
          conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """Lights / air conditioning on in empty rooms or at night, and night consumption anomalies (insights.read; room level only)."""
    from ..services import floor_sub_areas, insights_waste

    _off(conn, ic.SW_WASTE)
    scope = ic.Scope(conn, principal, ic.READ)
    lo, hi = _range(range, start, end)
    out = insights_waste.report(conn, _store(request), scope, lo, hi, names=floor_sub_areas.Names(conn, principal, ic.READ))
    audit(conn, actor=principal, action="insights.waste.read", decision="allowed", resource_type="insights", resource_id="waste",
          details={"items": len(out["devices"]["items"]), "anomalies": len(out["energy"]["items"]), "range_s": hi - lo})
    return out


# ---------------------------------------------------------------- the monthly building report

from ..services.insights_access import build_args  # noqa: E402 - the section gate (shared with the scheduled delivery)


def _sections(raw: str | None, conn: sqlite3.Connection) -> list[str]:
    if not raw:
        return list(ic.load(conn)["report"]["sections"])
    got = [s.strip() for s in raw.split(",") if s.strip()]
    bad = [s for s in got if s not in ic.SECTIONS]
    if bad or not got:
        raise ApiError(422, "validation", ic.MESSAGES["validation"]["he"], details={"fields": ["sections"], "message_en": ic.MESSAGES["validation"]["en"]})
    return got


def _model(request: Request, conn: sqlite3.Connection, principal: Principal, month: str | None, sections: str | None, lang: str) -> dict[str, Any]:
    from ..services import building_report as rep

    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.REPORT, INSTALLATION)
    try:
        return rep.build(conn, principal, _sections(sections, conn), month, lang, now_ts(), store=_store(request), water_store=_water_store(request),
                         **build_args(conn, principal))
    except rep.MonthError:
        raise ApiError(422, "validation", ic.MESSAGES["validation"]["he"], details={"fields": ["month"], "message_en": ic.MESSAGES["validation"]["en"]}) from None


@router.get("/reports/building/preview")
def building_preview(request: Request, month: str | None = Query(None, max_length=7), sections: str | None = Query(None, max_length=200),
                     lang: Literal["he", "en"] = "he", principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The monthly building report MODEL (what the PDF is made from) - reports.building, installation."""
    from ..services import building_report as rep

    model = _model(request, conn, principal, month, sections, lang)
    return {**model, "filename": rep.filename(model)}


@router.get("/reports/building.pdf")
def building_pdf(request: Request, month: str | None = Query(None, max_length=7), sections: str | None = Query(None, max_length=200),
                 lang: Literal["he", "en"] = "he", principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The monthly building report as ONE PDF (Hebrew first), rendered in the isolated child of the bill PDF."""
    from ..services import building_report as rep
    from ..services import building_report_pdf

    model = _model(request, conn, principal, month, sections, lang)
    try:
        content = building_report_pdf.render(model)
    except building_report_pdf.PdfError as e:
        status = 422 if e.code in ("pdf_page_limit", "pdf_too_large") else 503
        raise ApiError(status, e.code, "לא ניתן להפיק את הדוח כרגע." if status == 503 else "הדוח גדול מדי; יש לצמצם את הסעיפים.",
                       details={"message_en": "The report cannot be produced now." if status == 503 else "The report is too large; choose fewer sections."}) from None
    # REPORTS-SCOPE-2660: how many, never which; REPORT-MORE-2670: the most any camera-naming section left out
    data = model["data"]
    hidden = max(((data.get("recording") or {}).get("totals") or {}).get("hidden") or 0, (data.get("uptime") or {}).get("hidden") or 0,
                 (data.get("cameras") or {}).get("hidden") or 0)
    audit(conn, actor=principal, action="reports.building.pdf", decision="allowed", resource_type="building_report", resource_id=model["month"],
          details={"sections": model["sections"], "omitted": [o["section"] for o in model["omitted"]], "digest": model["digest"][:16], "lang": model["lang"],
                   **({"hidden_cameras": hidden} if hidden else {})})
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{rep.filename(model)}"', "Cache-Control": "private, no-store", "X-Report-Digest": model["digest"]})


# ---------------------------------------------------------------- the scheduled monthly delivery (slice 3)

VIEWING_READ = "audit.read"  # = services/viewing_report.PERMISSION (tests/test_viewing_auto_2670.py holds them equal)


class DeliveryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    config: dict[str, Any] | None = None
    enabled: bool | None = None


def _delivery_out(conn: sqlite3.Connection, principal: Principal) -> dict[str, Any]:
    from ..services import insights_delivery as dl

    from ..services.notify_email import mask_address

    own = dl.own_address(conn, principal.user_id)  # MONTHLY-REPORT-EMAIL-2650: the test picker's "to me" (masked)
    # SHIFT-AUTO-2670: the camera viewing report's part only for whoever may open that report (audit.read)
    return {**dl.view(conn, now_ts(), viewing=authorize(conn, principal, VIEWING_READ, INSTALLATION).allowed), "can_enable": authorize(conn, principal, ic.CONFIGURE, INSTALLATION).allowed, "me_email": mask_address(own) if own else None,
            # re-review M3: the certificate switch is offered only in a build that has it, and only a reports.building holder may turn it on
            "certificate_available": dl.certificate_available(), "can_certificate": authorize(conn, principal, ic.REPORT, INSTALLATION).allowed}


@router.get("/reports/building/delivery", **wire(W.DeliveryView))
def get_delivery(principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The scheduled monthly delivery: its setup, whether it is enabled, what is missing and the last month's outcome (insights.manage)."""
    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.MANAGE, INSTALLATION)
    return _delivery_out(conn, principal)


@router.put("/reports/building/delivery", **wire(W.DeliveryView))
def put_delivery(body: DeliveryIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """Save the setup (insights.manage) and / or turn the delivery on or off. Turning it ON also needs system.configure and a complete setup (422
    `setup_incomplete` naming what is missing); turning it off needs only insights.manage. Audited; no address or number is in the audit row.
    SHIFT-AUTO-2670: the camera viewing report's switch and list (`config.viewing`, `config.viewing_users`) need audit.read - who may open that
    report decides who is sent it - and turning it on also system.configure."""
    from ..services import insights_delivery as dl

    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.MANAGE, INSTALLATION)
    if body.enabled is True:
        require(conn, principal, ic.CONFIGURE, INSTALLATION)
    if set(body.config or {}) & set(dl.VIEWING_EDITABLE):
        require(conn, principal, VIEWING_READ, INSTALLATION)
        if (body.config or {}).get("viewing") is True and not dl.load(conn)["viewing"]:
            require(conn, principal, ic.CONFIGURE, INSTALLATION)
    try:
        edit = dl.validate(body.config or {}, conn)
        before = dl.load(conn)
        if edit["attach_certificate"] and not before["attach_certificate"]:
            require(conn, principal, ic.REPORT, INSTALLATION)  # re-review M3: the certificate lists every camera - a report reader decides
        cfg = dl.save(conn, edit, body.enabled, principal.user_id, now_ts())
    except dl.Invalid as e:
        if e.code == "setup_incomplete":
            raise field_error("ההגדרה לא הושלמה.", e.fields, code="setup_incomplete", extra={"message_en": "The setup is not complete."}) from None
        raise field_error(ic.MESSAGES["validation"]["he"], e.fields[:40], extra={"message_en": ic.MESSAGES["validation"]["en"]}) from None
    audit(conn, actor=principal, action="reports.building.delivery.update", decision="allowed", resource_type="building_report_delivery", resource_id="delivery",
          details={"enabled": cfg["enabled"], "was_enabled": before["enabled"], "email": cfg["email"], "whatsapp": cfg["whatsapp"], "users": len(cfg["users"]),
                   "email_users": len(cfg["email_users"]), "attach_pdf": cfg["attach_pdf"], "attach_certificate": cfg["attach_certificate"], "dom": cfg["dom"], "at": cfg["at"],
                   "viewing": cfg["viewing"], "viewing_users": len(cfg["viewing_users"])})
    return _delivery_out(conn, principal)


@router.patch("/reports/building/delivery", **wire(W.DeliveryView))
def change_delivery(body: FormChange, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """LOST-EDITS-REST-2830: the setup, only what the form changed; the lists of people keep what both managers added and took off. 409
    `changed_meanwhile` when another field moved since the form was opened. The same checks as the PUT."""
    from ..services import insights_delivery as dl

    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.MANAGE, INSTALLATION)
    if set(body.changes) & set(dl.VIEWING_EDITABLE):
        require(conn, principal, VIEWING_READ, INSTALLATION)
    saved = dl.load(conn)
    merged = shared_edit.merge({k: saved[k] for k in (*dl.EDITABLE, *dl.VIEWING_EDITABLE)}, body.was, body.changes, lists=("users", "email_users", "viewing_users"))
    if isinstance(merged.get("users"), list):  # WhatsApp is on while somebody is chosen for it (the screen's rule), also after two lists were joined
        merged["whatsapp"] = bool(merged["users"])
    return put_delivery(DeliveryIn(config=merged), principal, conn)


class DeliveryTestIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    to: str = Field("me", min_length=1, max_length=20)  # "me" or the key of one notification address (GET .addresses[].key)
    document: Literal["building", "viewing"] = "building"  # SHIFT-AUTO-2670: the camera viewing report goes to "me" only


TEST_REFUSED = {"email_not_configured": (409, "הדואר היוצא עדיין לא הוגדר.", "Outgoing mail is not configured yet."),
                "no_address": (422, "אין כתובת דוא״ל לשליחת הבדיקה.", "There is no e-mail address to send the test to."),
                "not_permitted": (403, "אין הרשאה לדוח המבנה.", "No permission for the building report."),
                "viewing_not_permitted": (403, "אין הרשאה לדוח הצפייה במצלמות.", "No permission for the camera viewing report."),
                "viewing_too_large": (422, "החודש גדול מדי לדוח צפייה אחד.", "The month is too large for one viewing report.")}


@router.post("/reports/building/delivery/test", **wire(W.DeliveryTestAnswer))
def test_delivery(request: Request, body: DeliveryTestIn, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> Any:
    """MONTHLY-REPORT-EMAIL-2650: the previous month's report by e-mail NOW, built with the caller's permissions, the PDF attached when the
    delivery attaches it - to the caller's own e-mail (`to` = "me") or to one notification address (its key). insights.manage AND
    reports.building (review 11), 3 a minute per user (429 + Retry-After). Never written to the monthly ledger; kept as the last test. Audited without the address.
    SHIFT-AUTO-2670: `document` = "viewing" sends the camera viewing report instead - audit.read, and only ever to the caller himself."""
    from ..services import insights_delivery as dl
    from ..services import notify_email as ne

    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.MANAGE, INSTALLATION)
    viewing = body.document == "viewing"
    require(conn, principal, VIEWING_READ if viewing else ic.REPORT, INSTALLATION)  # review 11: the test is the report itself - only someone who may read it sends it
    about = {"to": "me" if body.to == "me" else "address", "document": body.document}
    allowed, wait = ne.take_test_token(principal.user_id)
    if not allowed:
        secs = int(wait) + 1
        err = ApiError(429, "rate_limited", "יותר מדי בדיקות. נסו שוב בעוד דקה.", retryable=True, details={"retry_after_s": secs, "message_en": "Too many tests. Try again in a minute."})
        return JSONResponse(status_code=429, content=err.payload(rid(request) or ""), headers={"Retry-After": str(secs)})
    try:
        if viewing:
            if body.to != "me":
                raise dl.Refused("no_address")  # never to a shared notification address
            out = dl.send_viewing_test(request.app.state.db, principal, principal.user_id, now_ts())
        else:
            out = dl.send_test(request.app.state.db, principal, principal.user_id, body.to, now_ts(), _store(request), _water_store(request),
                               settings=settings_of(request))
    except dl.Refused as e:
        status, he, en = TEST_REFUSED[e.code]
        audit(conn, actor=principal, action="reports.building.delivery.test", decision="denied" if status == 403 else "allowed",
              resource_type="building_report_delivery", resource_id="delivery", reason=e.code, details=about)
        raise ApiError(status, e.code, he, details={"message_en": en}) from None
    audit(conn, actor=principal, action="reports.building.delivery.test", decision="allowed", resource_type="building_report_delivery", resource_id="delivery",
          details={**about, "status": out["status"], "reason": out["reason"], "attached": out["attached"], "month": out["month"]})
    return {k: out[k] for k in ("status", "reason", "attached", "month", "to", "at")}


class DeliveryRetryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    month: str = Field(..., pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    include_unknown: bool = False


@router.post("/reports/building/delivery/retry", **wire(W.DeliveryRetryAnswer))
def retry_delivery(body: DeliveryRetryIn, principal: Principal = Depends(current_principal), conn: sqlite3.Connection = Depends(get_conn)) -> dict[str, Any]:
    """MONTHLY-REPORT-EMAIL-2650: queue the month's rows that did not arrive again, from the first attempt (failed rows; an `unknown_outcome`
    row only with `include_unknown`; rows skipped for a reason that may be fixed since). The delivery must be on (409 `delivery_off`).
    insights.manage. Audited (month and count only)."""
    from ..services import insights_delivery as dl

    _off(conn, ic.SW_REPORT)
    require(conn, principal, ic.MANAGE, INSTALLATION)
    cfg = dl.load(conn)
    docs = tuple(d for d, on in ((dl.BUILDING, cfg["enabled"]), (dl.VIEWING, cfg["viewing"] and authorize(conn, principal, VIEWING_READ, INSTALLATION).allowed)) if on)
    if not docs:
        raise ApiError(409, "delivery_off", "השליחה החודשית כבויה.", details={"message_en": "The monthly delivery is off."})
    n = dl.retry_failed(conn, body.month, body.include_unknown, now_ts(), docs)
    audit(conn, actor=principal, action="reports.building.delivery.retry", decision="allowed", resource_type="building_report_delivery", resource_id=body.month,
          details={"month": body.month, "queued": n, "include_unknown": body.include_unknown})
    return {**_delivery_out(conn, principal), "queued": n}
