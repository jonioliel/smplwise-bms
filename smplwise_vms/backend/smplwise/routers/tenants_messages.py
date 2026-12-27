"""TENANTS-MSG-2690: the operator routes of messages to residents (design docs/changes/CR-TENANTS-2690.md sections 6, 7.3, 8.1, 13).

    GET    /tenants/messages/compose?building_id=     what the messages screen needs to write a message for a building
    POST   /tenants/messages/preview                  who gets it and how (no phone number), with the preview's token
    POST   /tenants/messages                          send: the same input + the token (+ `confirm` above `messages.confirm_over`)
    GET    /tenants/messages?building_id=&offset=&limit=   the sent messages of the caller's buildings
    GET    /tenants/messages/{id}                     one message: counts; read receipts per `messages.receipts`
    POST   /tenants/messages/{id}/withdraw            {revision}
    POST   /tenants/messages/{id}/remind/preview      who the reminder reaches (the unread recipients)
    POST   /tenants/messages/{id}/remind              {revision, token}
    GET/POST /tenants/messages/templates, DELETE /tenants/messages/templates/{id}

Rules (CR 7.3, 13): the uniform 404 while the module is off (router dependency). A building the caller may not send messages to
(`tenants.messages.send` on it; for a committee holder also while `committee.messages` is on) answers 404 for compose, preview, send,
withdraw and remind - its audience is not shown and its ids are not judged. The sent messages of a building are read by whoever may
send to it, or holds `tenants.receipts` there (a committee holder whose sending was taken away reads only with that separate
permission - owner decision on the review). An urgent message needs `tenants.messages.urgent` on the building, or the committee while
`messages.urgent_by` is `management_and_committee` (else the audited 403); a reminder of an urgent message is urgent only for such a
sender - for anybody else it goes as a normal message (inside the share, by the normal channel rule). Read receipts
(services/tenants/messages.py `receipts_mode`): names only for `tenants.receipts` while the setting is `names_management`; counts for
every other reader, hidden below three people (`small`: no read information and no reminder for that reader); nothing while the
setting is `none` (no read information, no reminder). The previews name nobody: "who will not get it" is counts per reason (the
reminder's preview adds names for a names reader). The send recomputes the plan inside its write transaction: a token whose plan part
no longer matches answers 409 with the new preview, nothing sent; the whole token is the message's one-time send key, so the same send
request twice answers the first message. WhatsApp is handed to services/tenants/wa.py only after the transaction has committed. The
audit rows carry counts, flags and ids, never the text."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, StrictBool, StrictInt, StrictStr

from ..audit import audit
from ..auth import current_principal_ro, get_read_conn
from ..errors import ApiError, field_error, not_found
from ..i18n import Msg, register, t
from ..rbac import INSTALLATION, Principal, require
from ..services.tenants import audience as aud
from ..services.tenants import delivery
from ..services.tenants import messages as ms
from ..services.tenants import settings_doc as sd
from ..services.tenants import store, unit_types
from ..services.tenants.access import MESSAGES_ROUTE, Viewer, live_buildings
from ..services.tenants.model import COMMITTEE, MANAGE, MESSAGES_SEND, VIEW, FieldInvalid
from ..wire import tenants_messages as W
from ..wire import wire
from ._common import rid as _rid
from .tenants import module_gate

URGENT = "tenants.messages.urgent"
RECEIPTS = ms.RECEIPTS

TEXTS: dict[str, tuple[str, str]] = {
    "not_found": ("הפריט לא נמצא.", "The item was not found."),
    "invalid": ("ערך לא תקין.", "Invalid value."),
    "preview_changed": ("מי שיקבל את ההודעה השתנה מאז התצוגה המקדימה. יש לבדוק שוב ולשלוח.",
                        "Who gets the message changed since the preview. Check again and send."),
    "confirm_needed": ("יש לאשר את השליחה בלחיצה שנייה.", "Confirm the send with a second press."),
    "audience_empty": ("אין אף אחד בקהל שנבחר.", "Nobody is in the chosen audience."),
    "message_moved": ("ההודעה השתנתה בינתיים. יש לרענן ולנסות שוב.", "The message changed in the meantime. Refresh and try again."),
    "receipts_off": ("אישורי קריאה כבויים בהגדרות, ולכן אין תזכורת למי שלא קרא.",
                     "Read receipts are off in the settings, so there is no reminder to those who did not read."),
    "receipts_small": ("בקהל של פחות משלושה אנשים ספירות הקריאה מוסתרות, ולכן אין כאן תזכורת למי שלא קרא.",
                       "Read counts are hidden for an audience under three people, so there is no reminder here to those who did not read."),
    "remind_limit": ("כבר נשלחו כל התזכורות האפשריות להודעה הזו.", "Every possible reminder was already sent for this message."),
    "templates_full": ("רשימת התבניות מלאה.", "The template list is full."),
}
register("tenants_messages", TEXTS)


def _msg(name: str) -> Msg:
    return t(f"tenants_messages.{name}")


def _nf() -> ApiError:
    return not_found(_msg("not_found"))


def _invalid(e: FieldInvalid) -> ApiError:
    return field_error(_msg("invalid"), [e.field], problems=[{"field": e.field, "code": e.code}])


def _refused(e: ms.Refused) -> ApiError:
    if e.status == 404:
        return _nf()
    return ApiError(e.status, e.code, _msg(e.code.removeprefix("tenants_")), details=e.details)


router = APIRouter(dependencies=[Depends(module_gate)])


# ---------------------------------------------------------------- inputs

class MessageIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    building_id: StrictStr
    audience: dict[str, Any] | None = None
    title: StrictStr
    body: StrictStr = ""
    urgent: StrictBool = False
    board: StrictBool = False
    whatsapp: StrictBool = True
    publishing: StrictBool = False
    board_days: StrictInt | None = None
    # TENANTS-ANSWERS-B-2690 Q21: also on the boards of no building (the complex's entrance) - the management only
    site_boards: StrictBool = False


class SendIn(MessageIn):
    token: StrictStr
    confirm: StrictBool = False


class RevisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: StrictInt


class RemindIn(RevisionIn):
    token: StrictStr


class TemplateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    label: StrictStr
    title: StrictStr
    body: StrictStr = ""
    urgent: StrictBool = False


# ---------------------------------------------------------------- rules

def _sendable(v: Viewer, building_id: str) -> dict[str, Any]:
    """The building, when the caller may send messages to it; the uniform 404 for any other id."""
    b = next((dict(r) for r in live_buildings(v.conn) if r["id"] == building_id), None)
    if b is None or not v.may_send_messages(building_id):
        raise _nf()
    return b


def _may_urgent(v: Viewer, building_id: str) -> bool:
    if v.holds(URGENT, building_id):
        return True
    if not v.holds(COMMITTEE, building_id) or v.setting("messages.urgent_by", building_id) != "management_and_committee":
        return False
    return v.committee_page(building_id, MESSAGES_ROUTE)


def _readable_buildings(v: Viewer) -> list[str]:
    """The buildings whose sent messages the caller reads: those it may send to (the committee rule included), and those where it
    holds `tenants.receipts`."""
    return [b["id"] for b in live_buildings(v.conn) if v.may_send_messages(b["id"]) or v.holds(RECEIPTS, b["id"])]


def _readable(v: Viewer, message_id: str) -> dict[str, Any]:
    m = ms.get(v.conn, message_id)
    if m is None or m["state"] == "draft" or ms.about_a_bill(m) or m["building_id"] not in _readable_buildings(v):
        raise _nf()
    if v.committee_bound(m["building_id"]) and not ms.committee_sees(v.conn, message_id):  # TENANT-DOCUMENTS-2820
        raise _nf()
    return m


def _receipts(v: Viewer, building_id: str, people: int | None = None) -> str:
    """names | counts | small | none for this reader on this building (`people`: the message's audience size)."""
    return ms.receipts_mode(v, building_id, people)


def _shows_reads(receipts: str) -> bool:
    return receipts in ("names", "counts")


def _author_kind(v: Viewer, building_id: str) -> str:
    """The sender the residents read, kept with the message when it is sent (COMMITTEE-WORDS-2820: by the caller's roles)."""
    return "committee" if v.committee_bound(building_id) else "management"


def _content(body: MessageIn) -> dict[str, Any]:
    try:
        title = ms.clean_line(body.title, "title", ms.TITLE_MAX, required=True)
        text = ms.clean_line(body.body, "body", ms.BODY_MAX, multiline=True)
    except FieldInvalid as e:
        raise _invalid(e) from e
    lo, hi, default = ms.BOARD_DAYS
    days = default if body.board_days is None else body.board_days
    if not lo <= days <= hi:
        raise _invalid(FieldInvalid("board_days", "range"))
    return {"title": title, "body": text, "urgent": body.urgent, "board": body.board, "whatsapp": body.whatsapp,
            "publishing": body.publishing, "board_days": days}


def _plan(request: Request, v: Viewer, principal: Principal, body: MessageIn) -> tuple[dict[str, Any], dict[str, Any], delivery.Plan, str]:
    """The whole preview computation, shared by the preview and the send: building, rule, content, plan, plan hash."""
    conn = v.conn
    _sendable(v, body.building_id)
    content = _content(body)
    if content["urgent"] and not _may_urgent(v, body.building_id):
        require(conn, principal, URGENT, ("building", body.building_id))  # the audited 403
    try:
        rule = aud.clean(conn, body.building_id, body.audience)
    except FieldInvalid as e:
        raise _invalid(e) from e
    except aud.Unknown as e:
        raise _nf() from e
    site_boards = bool(body.site_boards and content["board"])
    if site_boards and not _may_site_boards(v):
        require(conn, principal, MESSAGES_SEND, INSTALLATION)  # the audited 403: the complex's boards are the management's
    cards = aud.resolve(conn, body.building_id, rule)
    plan = delivery.build(conn, body.building_id, cards, urgent=content["urgent"], whatsapp=content["whatsapp"], board=content["board"],
                          publishing=content["publishing"], site_boards=site_boards)
    return rule, content, plan, delivery.plan_token(body.building_id, rule, content, plan)


def _may_site_boards(v: Viewer) -> bool:
    """Q21: a sender who may send messages at the installation (the management) may also put a message on the boards of no building."""
    return v.holds_installation(MESSAGES_SEND)


def _preview_names(v: Viewer, building_id: str) -> bool:
    """Q47 (owner 16.12): the pre-send screen names those who will not get the message only while `messages.preview_names` is on, and
    only for a sender who may see the building's residents (`tenants.view`). Off (the default): counts and reasons only."""
    return bool(v.setting("messages.preview_names", building_id)) and v.holds(VIEW, building_id)


def _preview_view(v: Viewer, building_id: str, plan: delivery.Plan, plan_hash: str) -> dict[str, Any]:
    """The preview: counts per reason of who will not get it (and their names only per `_preview_names`), with a fresh one-time
    token for this plan."""
    confirm_over = int(v.setting("messages.confirm_over", building_id))
    names = _preview_names(v, building_id)
    return {"names": names, "building_id": building_id, "people": plan.people, "units": plan.units, "in_app": plan.in_app, "by_whatsapp": plan.by_whatsapp,
            "on_board": len(plan.boards), "boards": plan.boards,
            "not_reached": plan.not_reached_people(names=True) if names else plan.not_reached(), "whatsapp": dict(plan.estimate),
            "confirm_needed": plan.people > confirm_over, "token": delivery.issue_token(plan_hash)}


# ---------------------------------------------------------------- views

def _message_view(v: Viewer, m: dict[str, Any], receipts: str) -> dict[str, Any]:
    c = ms.counts(v.conn, m["id"])
    out = {"id": m["id"], "building_id": m["building_id"], "title": m["title"], "body": m["body"], "urgent": m["urgency"] == "urgent",
           "publishing": bool(m["publishing"]), "audience": json.loads(m["audience_json"] or "{}"), "channels": json.loads(m["channels_json"] or "{}"),
           "author": m["author_kind"], "mine": m["author_id"] == v.principal.user_id, "state": m["state"], "people": int(m["people"]),
           "in_app": int(m["in_app"]), "by_whatsapp": int(m["by_whatsapp"]), "on_board": int(m["on_board"]),
           "not_reached": json.loads(m["not_reached_json"] or "[]"), "whatsapp_minutes": m["whatsapp_minutes"], "sent_at": m["sent_at"],
           "withdrawn_at": m["withdrawn_at"], "reminders": int(m["reminders"]), "reminded_at": m["reminded_at"], "revision": int(m["revision"]),
           "whatsapp": c["whatsapp"], "whatsapp_refused_why": c["refused_why"],
           "delivered": c["delivered"] if _shows_reads(receipts) else None, "read": c["read"] if _shows_reads(receipts) else None}
    return out


def _recipient_view(r: dict[str, Any]) -> dict[str, Any]:
    return {"card_id": r["card_id"], "name": r["name"], "unit": r["unit_label"], "unit_name": r.get("unit_name"), "reach": r["reach"], "reason": r["reason"],
            "delivered_at": r["app_seen_at"], "read_at": r["read_at"], "whatsapp": r["wa_state"], "reminders": int(r["reminders"])}


def _detail(v: Viewer, m: dict[str, Any]) -> dict[str, Any]:
    receipts = _receipts(v, m["building_id"], int(m["people"]))
    rows = ms.recipients(v.conn, m["id"]) if receipts == "names" else []
    return {"message": _message_view(v, m, receipts), "receipts": receipts, "recipients": [_recipient_view(r) for r in rows],
            "may_withdraw": m["state"] == "sent" and v.may_send_messages(m["building_id"]),
            "may_remind": m["state"] == "sent" and _shows_reads(receipts) and int(m["reminders"]) < ms.REMIND_MAX
            and v.may_send_messages(m["building_id"])}


# ---------------------------------------------------------------- compose, preview, send

@router.get("/tenants/messages/compose", **wire(W.TenantMessageCompose))
def compose(request: Request, building_id: str | None = Query(default=None, max_length=64), principal: Principal = Depends(current_principal_ro),
            conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: the buildings the caller may send to, and for the chosen one (the first when none is named) its picture, the
    ready rules, its boards and the WhatsApp / receipts / urgency rules that apply to this caller."""
    v = Viewer(conn, principal)
    buildings = [dict(b) for b in live_buildings(conn) if v.may_send_messages(b["id"])]
    if building_id is not None:
        _sendable(v, building_id)
    chosen = building_id or (buildings[0]["id"] if buildings else None)
    # the canned messages only for a caller who may send somewhere (a caller who may send nowhere gets fixed values only)
    templates = [ms.template_view(x) for x in ms.templates(conn)] if buildings else []
    out: dict[str, Any] = {"buildings": [{"id": b["id"], "name": b["name"], "site_name": b["site_name"]} for b in buildings],
                           "building_id": chosen, "rules": list(aud.READY_RULES), "templates": templates,
                           "limits": {"title": ms.TITLE_MAX, "body": ms.BODY_MAX, "board_days": list(ms.BOARD_DAYS), "remind": ms.REMIND_MAX}}
    if chosen is None:
        return out
    doc = sd.read(conn)
    # Q21: the boards of no building - offered as a switch to the management on a site with several buildings (on a site with one
    # building they are already among the building's boards)
    site = delivery.general_boards(conn) if _may_site_boards(v) and not delivery.one_building(conn) else []
    out.update(floors=_floors(conn, chosen), boards=delivery.boards_of_building(conn, chosen), site_boards=site,
               notices_on=_notices_on(conn), whatsapp={"mode": sd.effective(conn, "messages.whatsapp", chosen, doc=doc),
                                                       "share_pct": int(doc["values"]["messages.whatsapp_share_pct"]),
                                                       "mapped": delivery.whatsapp_mapped(conn)},
               may_urgent=_may_urgent(v, chosen), receipts=_receipts(v, chosen), confirm_over=int(v.setting("messages.confirm_over", chosen)),
               may_templates=MANAGE in v.anywhere(), author=_author_kind(v, chosen))
    return out


def _floors(conn: sqlite3.Connection, building_id: str) -> list[dict[str, Any]]:
    """The building picture for choosing floors and units: floors (highest level first, as the screen draws them) and their units with
    the live card count of each (CORE's store.structure, reduced to what the messages screen shows)."""
    pic, namer = store.structure(conn, building_id), unit_types.names(conn)
    floors = [{"id": f["id"], "name": f["name"], "level": int(f["level"]),
               "units": [{"id": u["id"], "label": u["label"], "kind": u["kind"], "cards": int(u["cards"]), **unit_types.face(namer, u)} for u in f["units"]]}
              for f in pic["floors"]]
    return list(reversed(floors))


def _notices_on(conn: sqlite3.Connection) -> bool:
    from ..services.notices import store as nstore

    return nstore.module_on(conn)


@router.post("/tenants/messages/preview", **wire(W.TenantMessagePreview))
def preview(request: Request, body: MessageIn, principal: Principal = Depends(current_principal_ro),
            conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: who gets it and how - people, in the app, by WhatsApp, on the board, who will not get it and why, the WhatsApp
    count and estimated time. No phone number."""
    v = Viewer(conn, principal)
    _rule, _content_, plan, plan_hash = _plan(request, v, principal, body)
    return _preview_view(v, body.building_id, plan, plan_hash)


@router.post("/tenants/messages", status_code=201, **wire(W.TenantMessageSent))
def send(request: Request, body: SendIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANTS-MSG-2690: send exactly what the preview showed (the token), after the second press when the audience is larger than
    `messages.confirm_over`. Recipients are fixed now; WhatsApp is handed over after the commit. The token is a one-time send key: the
    same request again (a retry, a second press, a replay) answers the message it created and sends nothing more."""
    db = request.app.state.db
    with db.connection(label="tenants.messages.send") as conn:
        v = Viewer(conn, principal)
        rule, content, plan, plan_hash = _plan(request, v, principal, body)
        view = _preview_view(v, body.building_id, plan, plan_hash)
        earlier = ms.by_send_key(conn, body.token, body.building_id)
        if earlier is not None:
            answer = _detail(v, earlier)
            answer["preview"] = view
            return answer
        if delivery.token_plan(body.token) != plan_hash:
            raise ApiError(409, "tenants_preview_changed", _msg("preview_changed"), details={"preview": view})
        if plan.people == 0:
            raise ApiError(409, "tenants_audience_empty", _msg("audience_empty"))
        if view["confirm_needed"] and not body.confirm:
            raise ApiError(409, "tenants_confirm_needed", _msg("confirm_needed"), details={"people": plan.people})
        notice_id = _board_item(conn, principal, content, plan) if plan.boards else None
        m, jobs = ms.create(conn, building_id=body.building_id, rule=rule, content=content, plan=plan, plan_hash=plan_hash, send_key=body.token,
                            author_id=principal.user_id, author_kind=_author_kind(v, body.building_id), notice_id=notice_id)
        audit(conn, actor=principal, action="tenants.message.sent", decision="allowed", resource_type="tenant_message", resource_id=m["id"],
              request_id=_rid(request), details={"building": body.building_id, "people": plan.people, "in_app": plan.in_app,
                                                 "by_whatsapp": plan.by_whatsapp, "on_board": len(plan.boards), "urgent": content["urgent"],
                                                 "publishing": content["publishing"], "rule": rule["rule"], "floors": len(rule["floors"]),
                                                 "units": len(rule["units"])})
        answer = _detail(v, m)
    ms.dispatch(db, m["id"], jobs, urgent=content["urgent"], publishing=content["publishing"])
    with db.connection(mode="read", label="tenants.messages.sent") as conn:
        answer = _detail(Viewer(conn, principal), ms.get(conn, m["id"]))  # type: ignore[arg-type]
    answer["preview"] = view
    return answer


def _board_item(conn: sqlite3.Connection, principal: Principal, content: dict[str, Any], plan: delivery.Plan) -> str:
    """The notice-board item through the notices module's own interface: a notice for the boards only (empty audience = nobody's
    notice list), on the message's building's boards, published at once; withdrawn = archived."""
    from ..services.notices import store as nstore

    starts, ends = ms.board_window(content["board_days"])
    n = nstore.create_notice(conn, principal.user_id, {
        "title": content["title"], "body": content["body"], "severity": "alert" if content["urgent"] else "info", "starts_at": starts,
        "ends_at": ends, "pinned": bool(content["urgent"]), "dwell_s": None, "when_text": None, "audience": {},
        "boards": [b["id"] for b in plan.boards]})
    nstore.publish(conn, n["id"], principal.user_id)
    return str(n["id"])


# ---------------------------------------------------------------- list and one message

@router.get("/tenants/messages", **wire(W.TenantMessageList))
def list_messages(request: Request, building_id: str | None = Query(default=None, max_length=64), offset: int = Query(default=0, ge=0, le=100000),
                  limit: int = Query(default=50, ge=1, le=100), principal: Principal = Depends(current_principal_ro),
                  conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: the sent messages of the buildings whose messages the caller reads, newest first."""
    v = Viewer(conn, principal)
    ids = _readable_buildings(v)
    if building_id is not None:
        if building_id not in ids:
            raise _nf()
        ids = [building_id]
    rows, total = ms.list_for(conn, ids, limit=limit, offset=offset, bound=[b for b in ids if v.committee_bound(b)])
    return {"messages": [_message_view(v, m, _receipts(v, m["building_id"], int(m["people"]))) for m in rows], "total": total, "offset": offset,
            "limit": limit}


@router.get("/tenants/messages/templates", **wire(W.TenantMessageTemplates))
def list_templates(request: Request, principal: Principal = Depends(current_principal_ro), conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: the installation's canned messages (for whoever may send messages somewhere)."""
    v = Viewer(conn, principal)
    if MESSAGES_SEND not in v.anywhere():
        raise _nf()
    return {"templates": [ms.template_view(x) for x in ms.templates(conn)]}


@router.post("/tenants/messages/templates", status_code=201, **wire(W.TenantMessageTemplateOne))
def create_template(request: Request, body: TemplateIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANTS-MSG-2690: a canned message (`tenants.manage` somewhere; audited without the text)."""
    with request.app.state.db.connection(label="tenants.messages.template") as conn:
        v = Viewer(conn, principal)
        if MANAGE not in v.anywhere():
            require(conn, principal, MANAGE, INSTALLATION)
        try:
            label = ms.clean_line(body.label, "label", ms.TEMPLATE_LABEL_MAX, required=True)
            title = ms.clean_line(body.title, "title", ms.TITLE_MAX, required=True)
            text = ms.clean_line(body.body, "body", ms.BODY_MAX, multiline=True)
        except FieldInvalid as e:
            raise _invalid(e) from e
        try:
            tpl = ms.create_template(conn, label=label, title=title, body=text, urgent=body.urgent, actor_id=principal.user_id)
        except ms.Refused as e:
            raise _refused(e) from e
        audit(conn, actor=principal, action="tenants.message_template.created", decision="allowed", resource_type="tenant_message_template",
              resource_id=tpl["id"], request_id=_rid(request), details={})
        return {"template": ms.template_view(tpl)}


@router.delete("/tenants/messages/templates/{template_id}", **wire(W.TenantMessageOk))
def delete_template(request: Request, template_id: str, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    with request.app.state.db.connection(label="tenants.messages.template") as conn:
        v = Viewer(conn, principal)
        if MANAGE not in v.anywhere():
            require(conn, principal, MANAGE, INSTALLATION)
        if not ms.delete_template(conn, template_id):
            raise _nf()
        audit(conn, actor=principal, action="tenants.message_template.deleted", decision="allowed", resource_type="tenant_message_template",
              resource_id=template_id, request_id=_rid(request), details={})
        return {"ok": True, "id": template_id}


@router.get("/tenants/messages/{message_id}", **wire(W.TenantMessageDetail))
def get_message(request: Request, message_id: str, principal: Principal = Depends(current_principal_ro),
                conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: one message - counts, and the read receipts the setting allows this reader."""
    v = Viewer(conn, principal)
    return _detail(v, _readable(v, message_id))


# ---------------------------------------------------------------- withdraw and remind

def _actable(v: Viewer, message_id: str) -> dict[str, Any]:
    m = _readable(v, message_id)
    if not v.may_send_messages(m["building_id"]):
        raise _nf()
    return m


@router.post("/tenants/messages/{message_id}/withdraw", **wire(W.TenantMessageDetail))
def withdraw(request: Request, message_id: str, body: RevisionIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANTS-MSG-2690: take the message out of the residents' app, archive its board item, cancel its WhatsApp messages not yet sent."""
    db = request.app.state.db
    with db.connection(label="tenants.messages.withdraw") as conn:
        v = Viewer(conn, principal)
        _actable(v, message_id)
        try:
            m = ms.withdraw(conn, message_id, body.revision, actor_id=principal.user_id)
        except ms.Refused as e:
            raise _refused(e) from e
        audit(conn, actor=principal, action="tenants.message.withdrawn", decision="allowed", resource_type="tenant_message", resource_id=message_id,
              request_id=_rid(request), details={"building": m["building_id"], "board": bool(m["notice_id"])})
    ms.cancel_pending(message_id)
    with db.connection(mode="read", label="tenants.messages.withdrawn") as conn:
        return _detail(Viewer(conn, principal), ms.get(conn, message_id))  # type: ignore[arg-type]


def _remind_plan(v: Viewer, m: dict[str, Any]) -> tuple[delivery.Plan, dict[str, dict[str, Any]], str, bool, str]:
    """The reminder: to the unread recipients, under the message's channel rules - urgent only when the message is urgent AND this
    sender may send urgent; never by WhatsApp to a person whose earlier request is still on its way or who already had two WhatsApp
    requests of this message. Returns the plan, the unread rows by card, the token, the urgency and this reader's receipts mode."""
    conn = v.conn
    if m["state"] != "sent":
        raise ApiError(409, "tenants_message_moved", _msg("message_moved"), details={"state": m["state"], "revision": int(m["revision"])})
    receipts = _receipts(v, m["building_id"], int(m["people"]))
    if receipts == "none":
        raise ApiError(409, "tenants_receipts_off", _msg("receipts_off"))
    if receipts == "small":  # the reminder's own counts would name who did not read
        raise ApiError(409, "tenants_receipts_small", _msg("receipts_small"))
    if int(m["reminders"]) >= ms.REMIND_MAX:
        raise ApiError(409, "tenants_remind_limit", _msg("remind_limit"), details={"limit": ms.REMIND_MAX})
    rows = {r["card_id"]: r for r in ms.unread(conn, m["id"])}
    cards = aud.resolve_cards(conn, list(rows))
    channels = json.loads(m["channels_json"] or "{}")
    urgent = m["urgency"] == "urgent" and _may_urgent(v, m["building_id"])
    # TENANTS-ANSWERS-A-2690 (owner Q48): a reminder goes by WhatsApp only when `messages.whatsapp_reminders` is on (default off: a
    # resident without the app gets no WhatsApp reminder); then at most two WhatsApp messages per message (ms.WA_PER_RECIPIENT)
    by_whatsapp = bool(channels.get("whatsapp")) and bool(sd.effective(conn, "messages.whatsapp_reminders", m["building_id"]))
    plan = delivery.build(conn, m["building_id"], cards, urgent=urgent, whatsapp=by_whatsapp, board=False,
                          publishing=bool(m["publishing"]), whatsapp_blocked=ms.reminder_whatsapp_blocked(m["id"], rows))
    token = delivery.plan_token(m["building_id"], {"remind": m["id"], "n": int(m["reminders"]), "urgent": urgent}, {}, plan)
    return plan, rows, token, urgent, receipts


@router.post("/tenants/messages/{message_id}/remind/preview", **wire(W.TenantRemindPreview))
def remind_preview(request: Request, message_id: str, principal: Principal = Depends(current_principal_ro),
                   conn: sqlite3.Connection = Depends(get_read_conn)) -> dict[str, Any]:
    """TENANTS-MSG-2690: who the reminder reaches - the recipients who did not press "read" (removed cards are left out); who it will
    not reach, per reason - with names only for a reader who may see receipts by name."""
    v = Viewer(conn, principal)
    m = _actable(v, message_id)
    plan, rows, token, _urgent, receipts = _remind_plan(v, m)
    return {"message_id": message_id, "unread": len(rows), "people": plan.people, "in_app": plan.in_app, "by_whatsapp": plan.by_whatsapp,
            "not_reached": plan.not_reached_people(names=receipts == "names"), "whatsapp": dict(plan.estimate), "reminders": int(m["reminders"]),
            "limit": ms.REMIND_MAX, "token": token}


@router.post("/tenants/messages/{message_id}/remind", **wire(W.TenantMessageDetail))
def remind(request: Request, message_id: str, body: RemindIn, principal: Principal = Depends(current_principal_ro)) -> dict[str, Any]:
    """TENANTS-MSG-2690: send the reminder the preview showed (its token, the message's revision)."""
    db = request.app.state.db
    with db.connection(label="tenants.messages.remind") as conn:
        v = Viewer(conn, principal)
        m = _actable(v, message_id)
        if int(m["revision"]) != body.revision:
            raise ApiError(409, "tenants_message_moved", _msg("message_moved"), details={"state": m["state"], "revision": int(m["revision"])})
        plan, rows, token, urgent, _receipts_mode = _remind_plan(v, m)
        if token != body.token:
            raise ApiError(409, "tenants_preview_changed", _msg("preview_changed"))
        m, jobs = ms.remind(conn, m, plan, rows)
        audit(conn, actor=principal, action="tenants.message.reminded", decision="allowed", resource_type="tenant_message", resource_id=message_id,
              request_id=_rid(request), details={"building": m["building_id"], "unread": len(rows), "in_app": plan.in_app,
                                                 "by_whatsapp": plan.by_whatsapp, "urgent": urgent, "reminder": int(m["reminders"])})
    ms.dispatch(db, message_id, jobs, urgent=urgent, publishing=bool(m["publishing"]))
    with db.connection(mode="read", label="tenants.messages.reminded") as conn:
        return _detail(Viewer(conn, principal), ms.get(conn, message_id))  # type: ignore[arg-type]
