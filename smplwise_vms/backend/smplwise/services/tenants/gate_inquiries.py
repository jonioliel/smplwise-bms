"""TENANTS-INBOX-2690: the residents' gate routes of inquiries (design docs/changes/CR-TENANTS-2690.md section 8.2; security document
T8, T10, T17, T18, T20). Mounted by the gate family through CORE's registry (`registry.GATE_ROUTER_MODULES`); paths are relative to the
family root `/r` and reach the outside as `/<gate prefix>/api/inquiries...`.

| Route | Kind | What |
|---|---|---|
| `GET /api/inquiries` | read | my inquiries (the session's cards; the newest 50), whom each card may address, whether a photo may be added, the unread count |
| `POST /api/inquiries` {client_request_id, to, subject, text?, card_id?, photo_id?} | write | a new inquiry |
| `POST /api/inquiries/photo` multipart {file, client_request_id} | photo | one photo through the existing image intake (pending until used) |
| `GET /api/inquiries/{id}` | read | the conversation (answers are signed "the committee" / "the management", never by a person) |
| `POST /api/inquiries/{id}/reply` {client_request_id, text, photo_id?} | write | the resident writes again |
| `GET /api/inquiries/{id}/photos/{photo_id}` | read | a photo of my inquiry |

The session decides whose data: `gate_app.resident()` resolves the device and its number's live cards; an inquiry, a card or a photo id
only selects among them, and a foreign id answers exactly like an unknown one (the uniform 404). Bodies are read by the gate edge (bounded,
before anything else) and parsed here strictly (JSON with a closed key set; the photo by the public listener's strict multipart reader).
Every write carries a client request id and is stored once (`gate_app.write_once`, and for good by the tables' own unique keys). Nothing
here logs, audits or writes a text, a subject, a number or an address to the activity log: the rows carry ids and closed words only.

Limits counted in the database (gate_inquiry_store): new inquiries per card (409 `inquiry_limit`), photos per card and per inquiry in
count and bytes (409 `photo_limit_card` / `photo_limit_inquiry`), the installation's photo storage (409 `storage_full`: the gate
answers every 5xx as a bare server error, and a full storage is no reason for the page to retry); a photo refusal is counted for the
operator's storage view. A photo is decoded in the residents' own slot (never the public tickets
listener's) and written before the write transaction; the files of dropped pending photos are removed after the commit."""
from __future__ import annotations

import hashlib
import json
import re
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from ...db import new_id, now_iso
import smplwise.services.tickets.image_intake as image_intake  # the module itself (the gate's import allow-list names it)
from ..tickets.public_multipart import FieldRule, MultipartError, boundary_of, parse_form
from . import activity
from . import gate_app, gate_card_units, gate_number_watch
from . import gate_inquiry_store as st
from .gate_app import GateAnswer

router = APIRouter()
LIST_MAX = 50
PHOTO_BODY_MAX = image_intake.MAX_BYTES + 16 * 1024
PHOTO_FIELDS = {"file": FieldRule(file=True, max_bytes=image_intake.MAX_BYTES), "client_request_id": FieldRule(file=False, max_bytes=64)}
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
# The feature name this router stands for in `/api/me` `features` (the residents' page shows its tab by it). gate_app.build_inner names a
# router by zipping GATE_ROUTER_MODULES with gate_routers(), which skips modules not merged yet - so while gate_messages is absent this
# router is named "messages". Reported to the gate row with the one-line fix: prefer this attribute when it is set.
router.gate_feature = "inquiries"  # type: ignore[attr-defined]
router.gate_rules = {  # type: ignore[attr-defined]
    ("POST", "/api/inquiries/photo"): {"kind": "photo", "body": "multipart", "max_body": PHOTO_BODY_MAX},
}


# ---------------------------------------------------------------- helpers

def _json(status: int, obj: Any) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json")


def _fam(request: Request) -> Any:
    return request.app.state.family


def _body(request: Request, allowed: set[str], required: set[str]) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict):
        raise GateAnswer(422, "invalid_body", fields=[])
    wrong = sorted((set(obj) - allowed) | (required - set(obj)))
    if wrong:
        raise GateAnswer(422, "invalid_body", fields=wrong)
    rid = obj.get("client_request_id")
    if not isinstance(rid, str) or not _REQUEST_ID.match(rid):
        raise GateAnswer(422, "invalid_body", fields=["client_request_id"])
    return obj


def _refuse(e: st.InquiryError) -> GateAnswer:
    if e.status == 404:
        return GateAnswer(404, "not_found")
    return GateAnswer(e.status, e.code, **({"fields": e.fields} if e.fields else {}))


def _noted(fam: Any, e: GateAnswer) -> GateAnswer:
    """A photo quota refusal is counted for the operator's storage view (its own short write: the refused write rolled back)."""
    if e.code in st.QUOTA_CODES:
        with fam.db.connection(label="tenants.gate.write") as conn:
            st.note_refusal(conn, e.code)
    return e


def _mine(conn: Any, who: gate_app.Resident, inquiry_id: str) -> dict[str, Any]:
    row = st.get(conn, inquiry_id)
    if row is None or row["card_id"] not in who.card_ids:
        raise GateAnswer(404, "not_found")  # a foreign inquiry is exactly an unknown one (T10)
    if gate_number_watch.hidden(row, who.hidden):
        raise GateAnswer(404, "not_found")  # TENANTS-PRIVACY-PHONE-SWAP-2730: opened before the number changed - not this phone's yet
    return row


def _row(conn: Any, row: dict[str, Any]) -> dict[str, Any]:
    ticket = st.ticket_of(conn, row)
    return {"id": row["id"], "card_id": row["card_id"], "to": row["addressed_to"], "subject": row["subject"],
            "state": st.resident_state(row, ticket), "ticket": {"number": ticket["number"]} if ticket else None,
            "created_at": row["created_at"], "updated_at": row["updated_at"], "unread": int(row["replies"]) > int(row["replies_seen"])}


def _conversation(conn: Any, row: dict[str, Any]) -> dict[str, Any]:
    out = []
    for m in st.messages(conn, row["id"]):
        author = "resident" if m["author_kind"] == "resident" else row["addressed_to"]
        out.append({"id": m["id"], "author": author, "text": m["body"], "at": m["created_at"],
                    "photo": {"id": m["photo_id"]} if m["photo_id"] else None})
    return {"inquiry": _row(conn, row), "messages": out}


def _card(who: gate_app.Resident, card_id: Any) -> dict[str, Any]:
    if card_id is None:
        if len(who.cards) != 1:
            raise GateAnswer(422, "invalid", fields=["card_id"])  # two apartments: the resident says which one
        return who.cards[0]
    found = next((c for c in who.cards if c["id"] == card_id), None)
    if found is None:
        raise GateAnswer(422, "invalid", fields=["card_id"])
    return found


def _unit(conn: Any, card: dict[str, Any], unit_id: Any) -> str:
    """TENANTS-MULTI-UNIT: the unit the new inquiry is about - one of the card's own units (the home unit when none is named); any
    other id is refused like an unknown card."""
    if unit_id is None:
        return card["unit_id"]
    if unit_id not in {u["unit_id"] for u in gate_card_units.units_of_cards(conn, [card])}:
        raise GateAnswer(422, "invalid", fields=["unit_id"])
    return unit_id


# ---------------------------------------------------------------- routes

@router.get("/api/inquiries")
def r_list(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        ids = who.card_ids
        # TENANTS-PRIVACY-PHONE-SWAP-2730 (review 3a): in the week after the management wrote a new number on a card, the inquiries
        # opened before the change are not the new number's - unless another manager confirmed it is the same person.
        # TENANTS-NUMBER-CHANGE-HISTORY-2730: left out by the reading itself, so they never take a place of the newest LIST_MAX
        rows = st.inquiries_of_cards(conn, ids, LIST_MAX, hidden=who.hidden) if ids else []
        items = [_row(conn, dict(r)) for r in rows]
        # TENANTS-MULTI-UNIT: one option per unit of the person (the home unit first); the page shows a picker only for more than one
        options = [{"card_id": u["card"]["id"], "unit_id": u["unit_id"], "building": u["card"]["building_name"], "unit": u["label"], "unit_name": u["name"],
                    "to": st.addressees(conn, u["building_id"])} for u in gate_card_units.units_of_cards(conn, who.cards)]
        return _json(200, {"inquiries": items, "options": options, "photo": st.photo_allowed(conn),
                                    "unread": sum(1 for i in items if i["unread"])})


@router.post("/api/inquiries")
def r_create(request: Request) -> Response:
    fam = _fam(request)
    obj = _body(request, {"client_request_id", "to", "subject", "text", "card_id", "unit_id", "photo_id"}, {"client_request_id", "to", "subject"})
    try:
        with fam.db.connection(label="tenants.gate.write") as conn:
            return _create(request, conn, obj)
    except GateAnswer as e:
        raise _noted(fam, e) from None


def _create(request: Request, conn: Any, obj: dict[str, Any]) -> Response:
    who = gate_app.resident(request, conn)

    def do() -> tuple[int, dict[str, Any]]:
        same = st.inquiry_by_request(conn, who.device_id, obj["client_request_id"])
        if same is not None:
            if same["card_id"] not in who.card_ids:
                raise GateAnswer(409, "request_reused")  # the id names an inquiry that is no longer this session's (never a 500)
            return 201, _conversation(conn, same)  # sent once, also long after the replay store forgot the request
        card = _card(who, obj.get("card_id"))
        unit_id = _unit(conn, card, obj.get("unit_id"))
        if obj["to"] not in st.ADDRESSEES or obj["to"] not in st.addressees(conn, card["building_id"]):
            raise GateAnswer(422, "invalid", fields=["to"])
        try:
            subject = st.subject(obj["subject"])
            body = st.text(obj.get("text"), required=False)
            photo = st.check_photo(conn, obj.get("photo_id"), who.device_id)
            st.check_new_inquiry(conn, card["id"], since=who.hidden.get(card["id"]))  # never counts what this phone does not see
            if photo:
                st.check_attach(conn, photo, card["id"], None)
        except st.InquiryError as e:
            raise _refuse(e) from None
        now = now_iso()
        iid = new_id()
        st.insert_inquiry(conn, iid, card["id"], unit_id, card["building_id"], obj["to"], subject, who.device_id, obj["client_request_id"], now)
        mid = st.add_message(conn, iid, author_kind="resident", author_ref=who.device_id, body=body, at=now)
        if photo:
            st.attach_photo(conn, photo, who.device_id, iid, mid)
        activity.record(conn, action="inquiry.opened", actor=who.actor(), card_id=card["id"], unit_id=unit_id,
                        building_id=card["building_id"], detail={"inquiry": iid, "to": obj["to"], "photo": bool(photo)})
        return 201, _conversation(conn, st.get(conn, iid) or {})

    return gate_app.write_once(request, "inquiries.create", obj, conn, who, do)


@router.post("/api/inquiries/photo")
def r_photo(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        if not st.photo_allowed(conn):
            raise GateAnswer(404, "not_found")  # photos switched off: the route is absent - before the form is parsed
    try:
        form = parse_form(request.scope["gate"].body, boundary_of(request.headers.get("content-type")), PHOTO_FIELDS)
    except MultipartError as exc:
        raise GateAnswer(422, "invalid_body", fields=["form"]) from exc
    rid = form["client_request_id"].text()
    if not _REQUEST_ID.match(rid):
        raise GateAnswer(422, "invalid_body", fields=["client_request_id"])
    data = form["file"].data
    del form
    refused: GateAnswer | None = None
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        if not st.photo_allowed(conn):
            raise GateAnswer(404, "not_found")  # switched off while the form was parsed
        same = st.photo_by_request(conn, who.device_id, rid)
        if same is None:
            try:
                st.check_upload(conn, who.device_id, who.card_ids, 1)  # any room at all - before the decode
            except st.InquiryError as e:
                refused = _refuse(e)
    if refused is not None:
        raise _noted(fam, refused)
    photo_id, stored = new_id(), None
    if same is None:
        try:
            st.meter(fam.data_dir).admit(len(data))
            image = image_intake.reencode(data, semaphore=st.DECODE_SLOT)  # blocking, outside any database connection
        except image_intake.IntakeError as e:
            if e.code == "storage_full":  # the folder on disk is full (files no row names): the same answer as the database's sum
                raise _noted(fam, GateAnswer(409, "storage_full")) from None
            raise GateAnswer(e.status, e.code) from None
        stored = st.write_photo(fam.data_dir, photo_id, image)  # disk work before the write lock
    obj = {"client_request_id": rid, "sha256": hashlib.sha256(data).hexdigest()}
    kept, dropped = False, []
    try:
        with fam.db.connection(label="tenants.gate.write") as conn:
            who = gate_app.resident(request, conn)

            def do() -> tuple[int, dict[str, Any]]:
                if stored is None:
                    return 201, {"photo": st.photo_view(same or {})}
                try:
                    row, gone = st.store_photo(conn, fam.data_dir, who.device_id, who.card_ids, rid, photo_id, stored)
                except st.InquiryError as e:
                    raise _refuse(e) from None
                dropped.extend(gone)
                return 201, {"photo": st.photo_view(row)}

            answer = gate_app.write_once(request, "inquiries.photo", obj, conn, who, do)
            used = stored is not None and st.photo_row_exists(conn, photo_id)
        kept = used  # committed
    except GateAnswer as e:
        raise _noted(fam, e) from None
    finally:
        if stored is not None and not kept:
            st.remove_file(fam.data_dir, f"tenants/inquiries/{stored.rel_path}")  # refused, replayed or rolled back: no file without a row
    for rel in dropped:  # after the commit: a rolled-back drop never leaves a row without its file
        st.remove_file(fam.data_dir, rel)
    return answer


@router.get("/api/inquiries/{inquiry_id}")
def r_get(request: Request, inquiry_id: str) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        row = _mine(conn, who, inquiry_id)
        answer = _conversation(conn, row)
        unseen = int(row["replies"]) > int(row["replies_seen"])
    if unseen:  # reading the conversation clears the app's "new reply" mark
        with fam.db.connection(label="tenants.gate.write") as conn:
            st.mark_replies_seen(conn, row["id"], row["replies"])
        answer["inquiry"]["unread"] = False
    return _json(200, answer)


@router.post("/api/inquiries/{inquiry_id}/reply")
def r_reply(request: Request, inquiry_id: str) -> Response:
    fam = _fam(request)
    obj = _body(request, {"client_request_id", "text", "photo_id"}, {"client_request_id", "text"})
    try:
        with fam.db.connection(label="tenants.gate.write") as conn:
            return _reply(request, conn, inquiry_id, obj)
    except GateAnswer as e:
        raise _noted(fam, e) from None


def _reply(request: Request, conn: Any, inquiry_id: str, obj: dict[str, Any]) -> Response:
    who = gate_app.resident(request, conn)

    def do() -> tuple[int, dict[str, Any]]:
        row = _mine(conn, who, inquiry_id)
        if st.message_by_request(conn, who.device_id, obj["client_request_id"]) is not None:
            return 200, _conversation(conn, row)  # sent once
        if row["state"] == "closed":
            raise GateAnswer(409, "inquiry_closed")
        try:
            body = st.text(obj.get("text"), required=True)
            photo = st.check_photo(conn, obj.get("photo_id"), who.device_id)
            if photo:
                st.check_attach(conn, photo, row["card_id"], row["id"])
            now = now_iso()
            mid = st.add_message(conn, row["id"], author_kind="resident", author_ref=who.device_id, body=body,
                                 client_request_id=obj["client_request_id"], at=now)
            if photo:
                st.attach_photo(conn, photo, who.device_id, row["id"], mid)
        except st.InquiryError as e:
            raise _refuse(e) from None
        state = "open" if row["state"] == "answered" else row["state"]
        st.resident_replied(conn, row["id"], state, now)
        activity.record(conn, action="inquiry.replied", actor=who.actor(), card_id=row["card_id"], unit_id=row["unit_id"],
                        building_id=row["building_id"], detail={"inquiry": row["id"], "by": "resident", "photo": bool(photo)})
        return 200, _conversation(conn, st.get(conn, row["id"]) or row)

    return gate_app.write_once(request, f"inquiries.reply:{inquiry_id}", obj, conn, who, do)


@router.get("/api/inquiries/{inquiry_id}/photos/{photo_id}")
def r_photo_get(request: Request, inquiry_id: str, photo_id: str) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        row = _mine(conn, who, inquiry_id)
        path = st.photo_file(conn, fam.data_dir, row["id"], photo_id)
    if path is None:
        raise GateAnswer(404, "not_found")
    return Response(path.read_bytes(), status_code=200, media_type="image/jpeg")
