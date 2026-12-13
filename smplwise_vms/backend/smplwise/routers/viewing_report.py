"""VIEWING-REPORT-2640: the camera viewing report - who watched which camera, when, for how long, live or recorded, and what was exported -
read from the audit rows the media routers already write (services/viewing_report.py; Arx RBAC is the only authority).

    GET /reports/viewing                     the report: totals, per person, per camera, the newest lines, the filter choices   audit.read
    GET /reports/viewing.csv?view=           every line (or the per-person / per-camera table) as CSV                           audit.read
    GET /reports/viewing.pdf                 the printable report                                                               audit.read

Query (all routes): `from` / `to` local days YYYY-MM-DD of the installation's zone (both or neither: the last 7 days), `user`, `camera` (a
camera id or a home-platform camera entity id), `area` (`site:<id>` | `building:<id>` | `floor:<id>`), `kinds` (comma list of live, playback,
export, refused), `lang` (the CSV / PDF words; the reader's interface language otherwise).

Authorization (docs/security/HA_IDENTITY_RBAC_HE.md section 15): reading the audit is `audit.read` at the installation (system administrators
only), refused with the audited 403 of `require`; a camera the reader is denied `audit.read` on is never shown - a filter naming it is the
audited 403 of that camera, its rows are left out of everything else. Every answer is itself recorded (`reports.viewing.read` / `.csv` /
`.pdf`, ids and counts only, never a name)."""
from __future__ import annotations

import csv
import io
import sqlite3
import tempfile
import time
from typing import Any, Iterator, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response, StreamingResponse

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError, field_error
from ..i18n import lang_of, t
from ..rbac import INSTALLATION, Principal, require
from ..services import viewing_report as vr
from ..services import viewing_report_doc as doc
from ..wire import viewing_report as W
from ..wire import wire
from ._common import rid as _rid

router = APIRouter()



# one Query object per parameter (fastapi fills a shared one's alias with the first parameter's name)
def _first() -> Any:
    return Query(None, alias="from", min_length=10, max_length=10)


def _last() -> Any:
    return Query(None, alias="to", min_length=10, max_length=10)


def _id() -> Any:
    return Query(None, min_length=1, max_length=256)


def _area_q() -> Any:
    return Query(None, min_length=3, max_length=300)


def _kinds_q() -> Any:
    return Query(None, max_length=64)


def now_ts() -> float:
    """The clock of the routes (tests replace it)."""
    return time.time()


def _running() -> vr.Running:
    """The sessions running right now: the live sockets' registry, the playback sessions and groups still held."""
    from ..services import playback as pb
    from ..services import playback_groups as pg
    from .media import REGISTRY

    live = {sid: (s.camera_id, s.user_id, s.username, float(s.started_at)) for sid, s in list(REGISTRY.sessions.items())}
    return vr.Running(live=live, playback=frozenset(s.id for s in pb.REGISTRY.active()), groups=frozenset(list(pg.GROUPS)))


class _Ask:
    """One request's validated question: the period, the filters, the reader's reach and the names."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal, first: str | None, last: str | None, user: str | None, camera: str | None,
                 area: str | None, kinds: str | None):
        from ..services.settings_store import setting_value

        require(conn, principal, vr.PERMISSION, INSTALLATION)
        try:
            self.period = vr.period(first, last, str(setting_value(conn, "time.zone")), now_ts(), int(setting_value(conn, "audit.retention_days")))
        except vr.PeriodError as e:
            raise field_error(t(f"viewing.period_{e.reason}", days=vr.MAX_DAYS), [e.field], extra={"reason": e.reason}) from None
        self.kinds = _kinds(kinds)
        self.reach = vr.Reach(conn, principal)
        self.names = vr.names(conn)
        area_key = _area(area, self.names)
        if camera and not self.reach.allows(vr.rtype_of(camera), camera):
            require(conn, principal, vr.PERMISSION, ("camera", camera))  # the audited 403 of the camera the reader may not see
        self.filters = vr.Filters(user_id=user or None, camera=camera or None, area=area_key, kinds=self.kinds)

    def filter_names(self) -> dict[str, str | None]:
        n, f = self.names, self.filters
        area = None
        if f.area:
            kind, aid = f.area
            area = n.sites.get(aid) if kind == "site" else (n.buildings.get(aid) or ("", ""))[0] if kind == "building" else (n.floors.get(aid) or ("", ""))[0]
        return {"user": n.user(f.user_id, f.user_id) if f.user_id else None, "camera": (n.camera(vr.rtype_of(f.camera), f.camera) or f.camera) if f.camera else None,
                "area": area}

    def audit_details(self, extra: dict[str, Any]) -> dict[str, Any]:
        p = self.period
        return {"from": p.first.isoformat(), "to": p.last.isoformat(), "zone": p.zone, "clamped": p.clamped, **self.filters.ids(), **extra}


def _kinds(text: str | None) -> tuple[str, ...]:
    if not text:
        return vr.KINDS
    asked = [k.strip() for k in text.split(",") if k.strip()]
    if not asked or any(k not in vr.KINDS for k in asked):
        raise field_error(t("viewing.kinds"), ["kinds"])
    return tuple(k for k in vr.KINDS if k in asked)


def _area(text: str | None, n: vr.Names) -> tuple[str, str] | None:
    if not text:
        return None
    kind, _, aid = text.partition(":")
    if kind not in vr.AREA_TYPES or not aid:
        raise field_error(t("viewing.area"), ["area"])
    if not vr.area_exists(n, (kind, aid)):
        raise field_error(t("viewing.area_unknown"), ["area"])
    return kind, aid


def _ask(conn: sqlite3.Connection, principal: Principal, first: str | None, last: str | None, user: str | None, camera: str | None, area: str | None,
         kinds: str | None) -> _Ask:
    return _Ask(conn, principal, first, last, user, camera, area, kinds)


@router.get("/reports/viewing", **wire(W.ViewingReport))
def report(request: Request, first: str | None = _first(), last: str | None = _last(), user: str | None = _id(), camera: str | None = _id(), area: str | None = _area_q(),
           kinds: str | None = _kinds_q(), principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """The report for the screen: totals, per person, per camera, the newest 500 lines and the filter choices. Audited."""
    ask = _ask(conn, principal, first, last, user, camera, area, kinds)
    model = vr.build(conn, principal, ask.period, ask.filters, _running(), reach=ask.reach, n=ask.names)
    totals = model["totals"]
    audit(conn, actor=principal, action="reports.viewing.read", decision="allowed", resource_type="viewing_report", resource_id=ask.period.first.isoformat(),
          request_id=_rid(request), details=ask.audit_details({"lines": totals["lines"], "sessions": totals["sessions"]}))
    return {**model, "options": vr.options(conn, ask.names, ask.reach)}


def _csv_bytes(rows: Iterator[list[Any]]) -> tuple[Any, int]:
    """The CSV (UTF-8 with a BOM, every cell quoted, CRLF - the product's export format) written to a spooled file inside the request (the
    database connection ends with it); (the file rewound, the number of data rows)."""
    out = tempfile.SpooledTemporaryFile(max_size=8 * 1024 * 1024)
    out.write("﻿".encode("utf-8"))
    count = -1
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, quoting=csv.QUOTE_ALL, lineterminator="\r\n")
    for row in rows:
        writer.writerow(row)
        count += 1
        if buf.tell() > 64 * 1024:
            out.write(buf.getvalue().encode("utf-8"))
            buf.seek(0)
            buf.truncate()
    out.write(buf.getvalue().encode("utf-8"))
    out.seek(0)
    return out, max(count, 0)


def _chunks(f: Any) -> Iterator[bytes]:
    try:
        while True:
            chunk = f.read(256 * 1024)
            if not chunk:
                break
            yield chunk
    finally:
        f.close()


@router.get("/reports/viewing.csv")
def report_csv(request: Request, first: str | None = _first(), last: str | None = _last(), user: str | None = _id(), camera: str | None = _id(),
               area: str | None = _area_q(), kinds: str | None = _kinds_q(), view: Literal["lines", "users", "cameras"] = "lines", lang: Literal["he", "en"] | None = None,
               principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> StreamingResponse:
    """Every line of the period (view=lines, oldest first), or the per-person / per-camera table, as CSV. Audited."""
    ask = _ask(conn, principal, first, last, user, camera, area, kinds)
    lang = lang or lang_of(conn, principal)
    running = _running()
    if view == "lines":
        head = {"period": {"zone": ask.period.zone, "from": ask.period.first.isoformat(), "to": ask.period.last.isoformat()}}
        lines = (vr.line(s, ask.period, ask.names) | {"username": ask.names.username(s.uid, s.uname)}
                 for s in vr.sessions(conn, ask.period, ask.filters, ask.reach, ask.names, running))
        f, count = _csv_bytes(doc.csv_rows("lines", head, lines, lang))
        name = doc.filename(head, "csv")
    else:
        model = vr.build(conn, principal, ask.period, ask.filters, running, list_limit=0, reach=ask.reach, n=ask.names)
        f, count = _csv_bytes(doc.csv_rows(view, model, (), lang))
        name = doc.filename(model, "csv", view)
    audit(conn, actor=principal, action="reports.viewing.csv", decision="allowed", resource_type="viewing_report", resource_id=ask.period.first.isoformat(),
          request_id=_rid(request), details=ask.audit_details({"view": view, "rows": count, "lang": lang}))
    return StreamingResponse(_chunks(f), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "private, no-store"})


@router.get("/reports/viewing.pdf")
def report_pdf(request: Request, first: str | None = _first(), last: str | None = _last(), user: str | None = _id(), camera: str | None = _id(),
               area: str | None = _area_q(), kinds: str | None = _kinds_q(), lang: Literal["he", "en"] | None = None,
               principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """The printable report as ONE PDF (Hebrew first), rendered in the isolated report child: totals, per person, per camera and the newest
    lines (the CSV carries all of them). Audited."""
    from ..services import viewing_report_pdf

    ask = _ask(conn, principal, first, last, user, camera, area, kinds)
    lang = lang or lang_of(conn, principal)
    model = vr.build(conn, principal, ask.period, ask.filters, _running(), list_limit=doc.PDF_LINES, reach=ask.reach, n=ask.names)
    model["filter_names"] = ask.filter_names()
    model["lang"] = lang
    model["digest"] = doc.digest(model)
    try:
        content = viewing_report_pdf.render(model)
    except viewing_report_pdf.PdfError as e:
        too_large = e.code in ("pdf_page_limit", "pdf_too_large")
        raise ApiError(422 if too_large else 503, e.code, t("viewing.pdf_too_large" if too_large else "viewing.pdf_unavailable"), retryable=not too_large) from None
    audit(conn, actor=principal, action="reports.viewing.pdf", decision="allowed", resource_type="viewing_report", resource_id=ask.period.first.isoformat(),
          request_id=_rid(request), details=ask.audit_details({"lines": model["totals"]["lines"], "lang": lang, "digest": model["digest"][:16]}))
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{doc.filename(model, "pdf")}"', "Cache-Control": "private, no-store",
                             "X-Report-Digest": model["digest"]})
