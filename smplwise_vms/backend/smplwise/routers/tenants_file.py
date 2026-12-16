"""TENANTS-FILE-2690: the resident file and the apartment file (design docs/changes/CR-TENANTS-2690.md sections 2.1, 6, 7.3, 8.1, 13
"Resident file"; the parts and who sees what: services/tenants/file.py).

* GET  /tenants/cards/{id}/file                  the header of the resident file, the parts this caller sees and their counts
* GET  /tenants/cards/{id}/file/export?lang=     the file as CSV - the parts and rows of the screen (logged first)
* GET  /tenants/cards/{id}/file/{part}           one page of a part (`offset`, `limit`; the activity log: `who`, `topic`)
* POST /tenants/cards/{id}/file/reveal           show a hidden value of the access part (logged first; nothing stored in phase 1A)
* GET  /tenants/units/{id}/file                  the apartment file: the unit and all its residents, the parts over the whole unit
* GET  /tenants/units/{id}/file/export?lang=     the apartment file as CSV (logged first)
* GET  /tenants/units/{id}/file/{part}           one page of a part of the apartment file

The core's rules hold: the uniform 404 while the module is off, before any permission or body check (`ModuleFirstRoute`); then the
building of the card or unit decides - one that does not exist or that the caller may not read (`tenants.view`) answers 404, never
"forbidden". A caller who reads the building but may open no file there (neither `tenants.file` nor committee-bound) gets the audited
403; a part this caller does not see answers 404. An export needs `tenants.file.export` (audited 403). The number of a card leaves only
through the core's POST .../phone/reveal.

Every route reads on the READ connection, so a held write lock never fails a file read (tests/test_get_routes_read_conn.py). A reveal
and an export write their activity row (and its audit mirror) in a short side write BEFORE the value or the file leaves; a failure to
log answers 500 with nothing in it.

Round 2 (review 16.12): a reveal and an export each pass a per-user window first (services/tenants/file.py `take`: the core's number
and every hidden value share one, exports have their own; the value of the search by a whole number) - past it 429 `rate_limited`
with the seconds to wait, nothing shown, nothing logged. The apartment file shows removed residents to the management only."""
from __future__ import annotations

import csv
import io
import sqlite3
from typing import Any, Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict

from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError, not_found
from ..i18n import register, t
from ..rbac import Principal, require
from ..services import step_up
from ..services.tenants import activity, store, vocabulary
from ..services.tenants import export_cells
from ..services.tenants import file as F
from ..services.tenants.access import Viewer
from ..services.tenants.model import FILE, MANAGE, REVEAL, VIEW
from ..services.tenants.registry import device_counts
from ..services.tenants.text import msg
from ..wire import tenants_file as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import ModuleFirstRoute, _card_view

router = APIRouter(route_class=ModuleFirstRoute)

EXPORT = "tenants.file.export"
CSV_HEADERS = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"}
TEXTS: dict[str, tuple[str, str]] = {
    "no_value": ("אין ערך שמור להצגה.", "There is no stored value to show."),
    "reveal_off": ("ההגדרות לא מאפשרות להציג את הערך הזה.", "The settings do not allow showing this value."),
}
register("tenants_file", TEXTS)
ERRORS: dict[str, str] = {"tenants_no_value": "no_value", "tenants_reveal_off": "reveal_off"}
PartPath = Literal["details", "inquiries", "access", "payments", "messages", "activity"]


def _nf() -> ApiError:
    return not_found(msg("not_found"))


def _refusal(e: F.FileError) -> ApiError:
    if e.status == 404 or e.code not in ERRORS:
        return _nf()
    return ApiError(e.status, e.code, t(f"tenants_file.{ERRORS[e.code]}"))


# ---------------------------------------------------------------- lookups and the level

def _card_subject(v: Viewer, card_id: str) -> tuple[dict[str, Any], F.Subject]:
    c = store.get_card(v.conn, card_id)
    if c is None or not v.holds(VIEW, c["building_id"]):
        raise _nf()
    return c, F.Subject(v.conn, building_id=c["building_id"], unit_id=c["unit_id"], card=c)


def _unit_subject(v: Viewer, unit_id: str) -> tuple[dict[str, Any], F.Subject]:
    u = store.get_unit(v.conn, unit_id)
    if u is None or not v.holds(VIEW, u["building_id"]):
        raise _nf()
    # F6 (owner decision): removed residents - their rows and names - are the management's alone
    return u, F.Subject(v.conn, building_id=u["building_id"], unit_id=u["id"], former=v.holds(MANAGE, u["building_id"]))


def take_window(request: Request, v: Viewer, building_id: str, kind: Literal["reveal", "export"]) -> None:
    """PUBLIC - the one entry for other rows to the per-user window of reveals / exports (review F2 / F7; the privacy row's hand-over of
    the management's copy calls it with "export"). Call it right before the log row: past the window it raises 429 `rate_limited`
    with the seconds to wait (`details.retry_after_s`) and a sentence that says when to try again; nothing is counted when it raises.
    A route that must answer anyway (the card read with numbers shown) uses `services.tenants.file.take` and masks instead."""
    wait = F.take(request.app, v, building_id, kind)
    if wait:
        raise ApiError(429, "rate_limited", F.limit_msg(kind, wait), retryable=True, details={"retry_after_s": wait})


def _level(v: Viewer, building_id: str) -> str:
    lvl = F.level(v, building_id)
    if lvl is None:
        require(v.conn, v.principal, FILE, ("building", building_id))  # the audited 403
        raise _nf()  # pragma: no cover - require() raised
    return lvl


def _place(conn: sqlite3.Connection, floor_id: str) -> dict[str, str]:
    r = conn.execute("SELECT f.name AS floor_name, b.id AS building_id, b.name AS building_name FROM floors f JOIN buildings b ON b.id = f.building_id "
                     "WHERE f.id = ?", (floor_id,)).fetchone()
    return {"floor_name": r["floor_name"] if r else "", "building_id": r["building_id"] if r else "", "building_name": r["building_name"] if r else ""}


def _can(v: Viewer, building_id: str, lvl: str) -> dict[str, bool]:
    return {"export": v.holds(EXPORT, building_id) and lvl == "full" and not v.committee_bound(building_id),
            "reveal_phone": v.sees_phones(building_id), "reveal": lvl == "full" and v.holds(REVEAL, building_id) and not v.committee_bound(building_id)}


# ---------------------------------------------------------------- the resident file

@router.get("/tenants/cards/{card_id}/file", **wire(W.TenantFile))
def card_file(card_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-FILE-2690: the resident file's header - the card as this caller sees it, its place, the parts and their counts."""
    v = Viewer(conn, principal)
    c, s = _card_subject(v, card_id)
    b = c["building_id"]
    lvl = _level(v, b)
    card = {**_card_view(v, c, device_counts(conn, [c["id"]])[c["id"]]), **_place(conn, c["floor_id"])}
    unit = store.get_unit(conn, c["unit_id"]) or {}
    card.update(unit_label=unit.get("label", ""), floor_id=c["floor_id"])
    residents = int(conn.execute("SELECT COUNT(*) FROM tenant_cards WHERE unit_id = ? AND removed_at IS NULL", (c["unit_id"],)).fetchone()[0])
    order = ("id", "unit_id", "name", "role", "phone_masked", "wa_consent", "app", "lives_from", "lives_until", "lang", "revision",
             "unit_label", "floor_id", "floor_name", "building_id", "building_name")
    return {"card": {k: card[k] for k in order}, "kind": vocabulary.site_kind(conn, b, doc=v.doc), "level": lvl,
            "parts": F.counts(v, s, F.parts_for(v, b, lvl)), "tickets_on": F.tickets_on(conn), "can": _can(v, b, lvl),
            "unit": {"id": c["unit_id"], "label": unit.get("label", ""), "residents": residents}}


def _csv(table: list[list[Any]], name: str, rows: int) -> Response:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")
    for line in table:
        writer.writerow(export_cells.row(line))  # the module's cell guard: a formula-like text stays text
    data = ("﻿" + buf.getvalue()).encode("utf-8")
    return Response(content=data, media_type="text/csv; charset=utf-8",
                    headers={**CSV_HEADERS, "Content-Disposition": f'attachment; filename="{name}"', "X-Export-Rows": str(rows)})


def _export(request: Request, v: Viewer, s: F.Subject, lang: str, name: str) -> Response:
    b = s.building_id
    lvl = _level(v, b)
    require(v.conn, v.principal, EXPORT, ("building", b))  # the audited 403 (the committee roles do not carry it)
    if v.committee_bound(b):
        raise _nf()  # a committee holder exports nothing, also when a role adds the permission (the reveals and exports are the management's)
    step_up.guard(v.conn, request, v.principal, EXPORT)
    take_window(request, v, b, "export")
    parts = F.parts_for(v, b, lvl)
    table = F.export_table(v, s, parts, lang)
    with request.app.state.db.write_aside(label="tenants.file.export") as w:
        F.log_export(w, activity.user(v.principal, _rid(request)), s, parts=parts, rows=len(table) - 1, lang=lang)
    return _csv(table, name, len(table) - 1)


@router.get("/tenants/cards/{card_id}/file/export")
def export_card_file(request: Request, card_id: str, lang: Literal["he", "en"] = Query("he"), principal: Principal = Depends(current_principal_ro),
                     conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """TENANTS-FILE-2690: the resident file as CSV - the parts and rows this caller sees, in the screen's words; `file.exported` (and
    its audit mirror) is committed first."""
    v = Viewer(conn, principal)
    _c, s = _card_subject(v, card_id)
    return _export(request, v, s, lang, "resident-file.csv")


@router.get("/tenants/cards/{card_id}/file/{part}", **wire(W.TenantFilePage))
def card_file_part(card_id: str, part: PartPath, offset: int = Query(0, ge=0, le=100_000), limit: int = Query(F.PAGE_DEFAULT, ge=1, le=F.PAGE_MAX),
                   who: Literal["all", "resident", "management", "system"] = Query("all"),
                   topic: Literal["all", "card", "app", "messages", "inquiries", "payments", "privacy"] = Query("all"),
                   principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-FILE-2690: one page of a part of the resident file (404 for a part this caller does not see)."""
    v = Viewer(conn, principal)
    c, s = _card_subject(v, card_id)
    lvl = _level(v, c["building_id"])
    if part not in F.parts_for(v, c["building_id"], lvl):
        raise _nf()
    return F.page(v, s, part, offset=offset, limit=limit, who=who, topic=topic)


class RevealIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    value: Literal["code"]


@router.post("/tenants/cards/{card_id}/file/reveal", **wire(W.TenantFileReveal))
def reveal_hidden(request: Request, card_id: str, body: RevealIn, principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-FILE-2690: show a hidden value of the access part for `hide_after_s` seconds. Who: the full file and `tenants.reveal` on
    the building (a committee holder: 404; anyone else without it: the audited 403). Then the setting (`privacy.codes`), a stored value
    (none in phase 1A: 409), the step-up hook, the activity row and its audit mirror - committed - and only then the value."""
    v = Viewer(conn, principal)
    c, s = _card_subject(v, card_id)
    b = c["building_id"]
    lvl = _level(v, b)
    if lvl != "full" or v.committee_bound(b):
        raise _nf()
    require(conn, principal, REVEAL, ("building", b))
    try:
        value = F.hidden_value(v, s, body.value)
    except F.FileError as e:
        raise _refusal(e) from e
    step_up.guard(conn, request, principal, REVEAL)
    take_window(request, v, b, "reveal")
    with request.app.state.db.write_aside(label="tenants.reveal.code") as w:
        F.log_reveal(w, activity.user(principal, _rid(request)), s, body.value)
    return {"value": body.value, "shown": value, "hide_after_s": F.HIDE_AFTER_S}


# ---------------------------------------------------------------- the apartment file

@router.get("/tenants/units/{unit_id}/file", **wire(W.TenantUnitFile))
def unit_file(unit_id: str, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-FILE-2690: the apartment file - the unit, all its live residents, the parts over the whole unit and their counts."""
    v = Viewer(conn, principal)
    u, s = _unit_subject(v, unit_id)
    b = u["building_id"]
    lvl = _level(v, b)
    cards = store.cards_of_unit(conn, unit_id)
    devices = device_counts(conn, [c["id"] for c in cards])
    former = int(conn.execute("SELECT COUNT(*) FROM tenant_cards WHERE unit_id = ? AND removed_at IS NOT NULL", (unit_id,)).fetchone()[0]) if v.holds(MANAGE, b) else 0
    place = _place(conn, u["floor_id"])
    return {"unit": {"id": u["id"], "label": u["label"], "kind": u["kind"], "floor_id": u["floor_id"], **place},
            "kind": vocabulary.site_kind(conn, b, doc=v.doc), "level": lvl, "residents": [_card_view(v, c, devices[c["id"]]) for c in cards],
            "former": former, "parts": F.counts(v, s, F.parts_for(v, b, lvl)), "tickets_on": F.tickets_on(conn), "can": _can(v, b, lvl)}


@router.get("/tenants/units/{unit_id}/file/export")
def export_unit_file(request: Request, unit_id: str, lang: Literal["he", "en"] = Query("he"), principal: Principal = Depends(current_principal_ro),
                     conn: sqlite3.Connection = Depends(get_read_conn)) -> Response:
    """TENANTS-FILE-2690: the apartment file as CSV (logged first, like the resident file's)."""
    v = Viewer(conn, principal)
    _u, s = _unit_subject(v, unit_id)
    return _export(request, v, s, lang, "apartment-file.csv")


@router.get("/tenants/units/{unit_id}/file/{part}", **wire(W.TenantFilePage))
def unit_file_part(unit_id: str, part: PartPath, offset: int = Query(0, ge=0, le=100_000), limit: int = Query(F.PAGE_DEFAULT, ge=1, le=F.PAGE_MAX),
                   who: Literal["all", "resident", "management", "system"] = Query("all"),
                   topic: Literal["all", "card", "app", "messages", "inquiries", "payments", "privacy"] = Query("all"),
                   principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-FILE-2690: one page of a part of the apartment file (every row names its resident)."""
    v = Viewer(conn, principal)
    u, s = _unit_subject(v, unit_id)
    lvl = _level(v, u["building_id"])
    if part not in F.parts_for(v, u["building_id"], lvl):
        raise _nf()
    return F.page(v, s, part, offset=offset, limit=limit, who=who, topic=topic)
