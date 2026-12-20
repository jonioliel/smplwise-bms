"""TENANTS-LINK-2690: the operator's routes for the residents' app link (design docs/changes/CR-TENANTS-2690.md 7.1, 8.1, 13 "App link";
docs/security/TENANTS_RESIDENT_GATE.md T15, T16, T18).

* GET  /tenants/buildings/{id}/link          - the building's link (the download page address, for copying, sending and the printed
                                               code), the app state counts of its cards and the release the gate offers (`tenants.manage`)
* POST /tenants/buildings/{id}/link/replace  - a new link; the old one is dead at once (`tenants.configure` - a settings permission,
                                               so the step-up hook asks when step-up is on; audited `link.replaced`). The building's
                                               messages still waiting are cancelled and its cards no longer say "link sent". This is the
                                               ONLY route that replaces a building link (security review H1: the gate row's copy is gone)
* POST /tenants/link/send/preview            - who gets it, who got it and did not install, who cannot and why (`tenants.manage`)
* POST /tenants/link/send                    - send to the preview's list; refused when the list changed (`tenants.manage`; a send to
                                               more than one person asks the step-up hook - nothing while step-up is off; one audit row)
* GET  /tenants/buildings/{id}/link/poster   - TENANTS-LOBBY-QR-2750: the lobby poster for the print view (`tenants.manage`: the
                                               building's managers only; 409 without a public address; one activity row `link.poster`)
* GET  /tenants/buildings/{id}/link/poster.pdf - the same poster as an A4 PDF (the isolated render child; 503 `pdf_*` when it cannot be
                                               made, nothing recorded then)
* POST /tenants/buildings/{id}/link/posters-replaced - TENANTS-LOBBY-POSTER-WARNING-2750: a manager marks the posters at every entrance
                                               replaced, for the poster code the screen shows (`tenants.manage`; 409 when that is not the
                                               live code; audited `link.posters_replaced`, written only while the warning is up)

All answer the module's uniform 404 while Tenant Relations is off (CORE's router dependency); a building, floor, unit or card the caller
cannot see answers 404 before any permission check. The write routes open their own write transaction (the identity is read on the
request's read connection), so the WhatsApp interface gets the messages only after the send rows are committed. The link view checks the
package before it opens a connection and reads on a read connection once the building has its link (security review L2)."""
from __future__ import annotations

import sqlite3
import time
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictStr

from ..auth import current_principal_ro
from ..errors import ApiError
from ..i18n import register, t
from ..rbac import Principal, require
from ..services import step_up
from ..services.tenants import activity, app_release, gate_app, link_send, lobby_poster
from ..services.tenants import router_store as rstore
from ..services.tenants import settings_doc as sd
from ..services.tenants.access import Viewer
from ..services.tenants.model import CONFIGURE, MANAGE, VIEW
from ..wire import tenants_link as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import _nf, module_gate

router = APIRouter(dependencies=[Depends(module_gate)])

register("tenants_link", {
    "plan_changed": ("רשימת הנמענים השתנתה מאז התצוגה המקדימה. יש לבדוק שוב ולשלוח.",
                     "The list of recipients changed since the preview. Check it again and send."),
    "blocked": ("אי אפשר לשלוח את הקישור כרגע.", "The link cannot be sent right now."),
    "audience": ("יש לבחור בניין או כרטיס דייר.", "Choose a building or a resident card."),
    # TENANTS-LOBBY-QR-2750
    "poster_no_address": ("לאתר אין עדיין כתובת ציבורית (https), ולכן אי אפשר להכין כרזה. אפשר להגדיר אותה בהגדרות הדפים הציבוריים.",
                          "The site has no public (https) address yet, so no poster can be made. Set it in the public pages settings."),
    "poster_rate": ("יותר מדי קובצי כרזה בזמן קצר. אפשר לנסות שוב בעוד {wait} שניות.",
                    "Too many poster files in a short time. Try again in {wait} seconds."),
    "poster_pdf_unavailable": ("אי אפשר להכין את קובץ ה־PDF של הכרזה כרגע. נסו שוב בעוד רגע, או הדפיסו את הכרזה מהדפדפן.",
                               "The poster PDF cannot be made right now. Try again in a moment, or print the poster from the browser."),
    # TENANTS-LOBBY-POSTER-WARNING-2750
    "poster_code_changed": ("קוד הכרזה השתנה בינתיים, והחלון מציג עכשיו את הקוד החדש. בדקו שהכרזות נושאות אותו לפני הסימון.",
                            "The poster code changed meanwhile, and the window now shows the new code. Check that the posters carry it "
                            "before you mark them."),
})


def _settings(request: Request) -> Any:
    return request.app.state.settings


def _building_name(conn: sqlite3.Connection, building_id: str) -> str:
    row = rstore.live_building_name(conn, building_id)
    if row is None:
        raise _nf()
    return str(row[0])


def _release(request: Request) -> dict[str, Any]:
    st = app_release.status(app_release.downloads_dir(_settings(request)))
    if st.release is None:
        return {"available": False, "problem": st.problem}
    return {"available": True, **st.release.offer(), "problem": None}


def _view(request: Request, conn: sqlite3.Connection, building_id: str, can_replace: bool, release: dict[str, Any] | None = None, *,
          write: bool = True) -> dict[str, Any]:
    """`can_replace`: the caller holds `tenants.configure` here (the replace route already required it; the GET route asks - a view
    flag only, the replacement itself is decided by the replace route's require())."""
    url = link_send.page_url(conn, _settings(request).data_dir, building_id, write=write)
    sw = sd.switches(conn)
    return {"building_id": building_id, "building": {"id": building_id, "name": _building_name(conn, building_id)}, "url": url,
            "address_ready": url is not None, "gate_on": bool(sw["enabled"] and sw["gate_enabled"]),
            "page_ready": link_send.page_dir(_settings(request)) is not None, "can_replace": can_replace,
            "privacy_notice_url": str(sd.effective(conn, "page.privacy_notice_url", None) or ""),
            "counts": link_send.link_counts(conn, building_id), "release": release if release is not None else _release(request),
            "poster": lobby_poster.state(conn, building_id)}


def _manageable_building(conn: sqlite3.Connection, principal: Principal, building_id: str, permission: str = MANAGE) -> Viewer:
    v = Viewer(conn, principal)
    if not v.holds(VIEW, building_id):
        raise _nf()
    _building_name(conn, building_id)
    require(conn, principal, permission, ("building", building_id))
    return v


@router.get("/tenants/buildings/{building_id}/link", **wire(W.TenantLinkView))
def building_link(request: Request, building_id: str, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """The building's link for the management to send, copy or print. The package is checked first (outside any transaction); the
    view is read on a read connection, and only a building without its link yet (or after a key change) takes a write to make it."""
    release = _release(request)
    db = request.app.state.db
    try:
        with db.connection(mode="read", label="tenants.link.view") as conn:
            v = _manageable_building(conn, principal, building_id)
            return _view(request, conn, building_id, v.holds(CONFIGURE, building_id), release, write=False)
    except link_send.NeedsWrite:
        pass
    with db.connection(label="tenants.link.view.make") as conn:
        v = _manageable_building(conn, principal, building_id)
        return _view(request, conn, building_id, v.holds(CONFIGURE, building_id), release)


@router.post("/tenants/buildings/{building_id}/link/replace", **wire(W.TenantLinkView))
def replace_link(request: Request, building_id: str, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """A new link for the building: the old one answers "not found" on the gate at once (a printed code or a sent message with it no
    longer opens anything); paired phones are not affected. Audited (`link.replaced`)."""
    done: link_send.Replacement | None = None
    try:
        with request.app.state.db.connection(label="tenants.link.replace") as conn:
            _manageable_building(conn, principal, building_id, CONFIGURE)  # require() runs the step-up hook (a settings permission)
            try:  # the gate's own replacement (one generation up, `link.replaced` in the activity and audit logs)
                gate_app.operator_link(conn, _settings(request).data_dir, building_id, link_send.base_url(conn), replace=True,
                                       actor=activity.user(principal, _rid(request)))
            except LookupError as e:
                raise _nf() from e
            done = link_send.on_replaced(conn, building_id)  # its waiting messages never leave; the cards stop saying "link sent"
            view = _view(request, conn, building_id, True)
    except ApiError:
        if done is not None:  # an expected API error still commits (db.connection): the replacement stands
            link_send.replaced(done)
        raise
    if done is not None:
        link_send.replaced(done)  # only once the replacement committed: the old link's sends in this process stop (round 3 L7)
    return view


class AudienceIn(BaseModel):
    """A building (optionally some of its floors or units), or one card."""
    model_config = ConfigDict(extra="forbid")
    building_id: StrictStr | None = None
    floor_ids: list[StrictStr] | None = Field(default=None, max_length=500)
    unit_ids: list[StrictStr] | None = Field(default=None, max_length=2000)
    card_id: StrictStr | None = None
    again: StrictBool = True


class SendIn(AudienceIn):
    plan: StrictStr = Field(min_length=8, max_length=64)


def _audience(conn: sqlite3.Connection, principal: Principal, body: AudienceIn) -> tuple[str, list[dict[str, Any]]]:
    if (body.card_id is None) == (body.building_id is None) or (body.card_id is not None and (body.floor_ids or body.unit_ids)):
        raise ApiError(422, "validation", t("tenants_link.audience"), details={"fields": ["building_id", "card_id"]})
    v = Viewer(conn, principal)
    if body.card_id is not None:
        from ..services.tenants import store

        card = store.get_card(conn, body.card_id)
        if card is None or not v.holds(VIEW, card["building_id"]):
            raise _nf()
    elif not v.holds(VIEW, body.building_id or ""):
        raise _nf()
    try:
        building_id, cards = link_send.audience(conn, building_id=body.building_id, floor_ids=body.floor_ids, unit_ids=body.unit_ids,
                                                card_id=body.card_id)
    except LookupError as e:
        raise _nf() from e
    require(conn, principal, MANAGE, ("building", building_id))
    return building_id, cards


@router.post("/tenants/link/send/preview", **wire(W.TenantLinkPreview))
def send_preview(request: Request, body: AudienceIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """The preview of sending the link: nothing is written or sent."""
    with request.app.state.db.connection(label="tenants.link.preview") as conn:
        building_id, cards = _audience(conn, principal, body)
        return link_send.public_plan(link_send.plan(conn, building_id, cards, again=body.again, one_card=body.card_id is not None,
                                                    settings=_settings(request)))


@router.post("/tenants/link/send", **wire(W.TenantLinkSent))
def send_link(request: Request, body: SendIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """Send the link to the preview's list (the plan must match): one WhatsApp message per card through the residents' share of the
    shared number, each card's consent read again before its send. A send to more than one person asks the step-up hook before
    anything is written (security review M1), and so does a send to one card once this user started `SINGLE_SENDS_FREE` sends in the
    last ten minutes (N10); every send writes one audit row (M7)."""
    db = request.app.state.db
    scope = "card" if body.card_id else "units" if body.unit_ids else "floors" if body.floor_ids else "building"
    actor = activity.user(principal, _rid(request))
    with db.connection(label="tenants.link.send") as conn:
        building_id, cards = _audience(conn, principal, body)

        def to_many(recipients: int) -> None:
            if recipients > 1 or link_send.recent_sends(conn, actor) >= link_send.SINGLE_SENDS_FREE:
                step_up.guard(conn, request, principal, MANAGE)

        try:
            out = link_send.send(db, _settings(request).data_dir, building_id, cards, expected_plan=body.plan, again=body.again,
                                 actor=actor, conn=conn, scope=scope, settings=_settings(request), before_write=to_many)
        except link_send.Refused as e:
            raise ApiError(e.status, e.code, t(f"tenants_link.{e.code}"), details=e.extra) from e
    return link_send.dispatch(db, out)


# ---------------------------------------------------------------- TENANTS-LOBBY-QR-2750: the lobby poster

def now_ts() -> float:
    """The clock of the poster routes (tests may replace it)."""
    return time.time()


def _poster(request: Request, principal: Principal, building_id: str) -> dict[str, Any]:
    """The poster of a building the caller manages: the building's live page address (the public join link) and the texts. A building
    the caller cannot see is the uniform 404, a viewer without `tenants.manage` the audited 403, a site without a public address 409.
    Read on a read connection; only a building without its link yet takes a write to make it (as the link view)."""
    db = request.app.state.db

    def build(conn: sqlite3.Connection, write: bool) -> dict[str, Any]:
        _manageable_building(conn, principal, building_id)  # the building's managers only (`tenants.manage`)
        url = link_send.page_url(conn, _settings(request).data_dir, building_id, write=write)
        if url is None:
            raise ApiError(409, "tenants_poster_no_address", t("tenants_link.poster_no_address"))
        return lobby_poster.model(conn, building_id=building_id, building_name=_building_name(conn, building_id), url=url, now=now_ts())

    try:
        with db.connection(mode="read", label="tenants.poster.view") as conn:
            return build(conn, False)
    except link_send.NeedsWrite:
        pass
    with db.connection(label="tenants.poster.view.make") as conn:
        return build(conn, True)


def _poster_made(request: Request, principal: Principal, model: dict[str, Any], kind: str) -> None:
    with request.app.state.db.connection(label="tenants.poster.made") as conn:
        lobby_poster.made(conn, building_id=model["building"]["id"], poster_code=model["code"], kind=kind,
                          actor=activity.user(principal, _rid(request)))


@router.get("/tenants/buildings/{building_id}/link/poster", **wire(W.TenantLobbyPoster))
def lobby_poster_view(request: Request, building_id: str, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """The lobby poster for the print view: the building's name, the Hebrew and English texts, the QR text (the building's page address -
    the same public join link as the link view, nothing else), the site's host, the steps and the poster code. Recorded (`link.poster`,
    `print`), so the link screen can say when the link was replaced after the last poster."""
    model = _poster(request, principal, building_id)
    _poster_made(request, principal, model, "print")
    return model


@router.get("/tenants/buildings/{building_id}/link/poster.pdf")
def lobby_poster_pdf_file(request: Request, building_id: str, principal: Principal = Depends(current_principal_ro)) -> Response:
    """The same poster as one A4 PDF page, rendered in the isolated render child with no database connection held. Recorded (`link.poster`,
    `pdf`) once the file is made; a render that fails answers 503 and records nothing. Each manager has a window of PDFs (429
    `rate_limited` past it, nothing rendered or recorded)."""
    from ..services import lobby_poster_pdf

    model = _poster(request, principal, building_id)
    wait = lobby_poster.take_pdf(request.app, principal.user_id)  # review L1-2: the per-manager window, before anything is rendered
    if wait:
        raise ApiError(429, "rate_limited", t("tenants_link.poster_rate", wait=wait), retryable=True, details={"retry_after_s": wait})
    try:
        content = lobby_poster_pdf.render(model)
    except lobby_poster_pdf.PdfError as e:
        raise ApiError(503, e.code, t("tenants_link.poster_pdf_unavailable"), retryable=True) from None
    _poster_made(request, principal, model, "pdf")
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{lobby_poster.filename(model["code"])}"',
                             "Cache-Control": "private, no-store"})


class PostersReplacedIn(BaseModel):
    """TENANTS-LOBBY-POSTER-WARNING-2750: the poster code the manager's screen shows (the posters now hanging carry it)."""
    model_config = ConfigDict(extra="forbid")
    code: StrictStr = Field(min_length=1, max_length=32)


@router.post("/tenants/buildings/{building_id}/link/posters-replaced", **wire(W.TenantLinkPoster))
def posters_replaced(request: Request, building_id: str, body: PostersReplacedIn,
                     principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """A manager marks that the posters at every entrance were replaced (the review of TENANTS-LOBBY-QR-2750, L1-3, owner answer 2a): the
    warning that old posters open nothing ends for every manager of the building. The building's managers only (`tenants.manage`, as
    the poster itself); the code must be the live poster code - when the link was replaced again since the screen was read, 409 and
    nothing is written. Without a warning nothing is written. Audited (`link.posters_replaced`; the code only). Answers the poster line."""
    with request.app.state.db.connection(label="tenants.poster.replaced") as conn:
        _manageable_building(conn, principal, building_id)
        if body.code != lobby_poster.current_code(conn, building_id):
            raise ApiError(409, "tenants_poster_code_changed", t("tenants_link.poster_code_changed"))
        lobby_poster.mark_replaced(conn, building_id=building_id, poster_code=body.code, actor=activity.user(principal, _rid(request)))
        return lobby_poster.state(conn, building_id)
