"""TENANTS-COMMITTEE-MODE-2740: committee mode on the residents' gate (design docs/changes/CR-TENANTS-1B-2740.md sections 4.3, 5.1 and 5.2;
security document docs/security/TENANTS_RESIDENT_GATE.md "Committee mode"). Mounted by the gate family through CORE's registry
(`registry.GATE_ROUTER_MODULES` names this module); paths are relative to the family root `/r` and reach the outside as
`/<gate prefix>/api/c/...`.

| Route | Kind | What |
|---|---|---|
| `POST /api/c/device` {client_request_id} | write | this phone asks the management to approve it for committee mode |
| `GET /api/c/home` | read | the counts of the committee's home: new and open inquiries, reports waiting, messages left today |
| `GET /api/c/inquiries` | read | the first page (5) of the building's committee inquiries that are not closed, the new ones first |
| `GET /api/c/inquiries/page/{n}` | read | page n |
| `GET /api/c/inquiries/{id}` | read | one conversation (a new inquiry becomes "open"); answers are signed "the committee", never by a person |
| `POST /api/c/inquiries/{id}/reply` {client_request_id, text, revision} | write | the committee answers |
| `POST /api/c/inquiries/{id}/close` {client_request_id, revision} | write | the committee closes the inquiry |
| `GET /api/c/inquiries/{id}/photos/{photo_id}` | read | a photo of that conversation |
| `GET /api/c/charges` | read | the building's open demands with the counts of their newest period |
| `GET /api/c/charges/{charge_id}/page/{n}` | read | one page (5) of that period's rows, the reported ones first |
| `POST /api/c/charges/rows/{row_id}` {client_request_id, action, revision, means?, reference?} | write | approve a report (`approve`: a means and a reference, as at the computer) or send it back (`reset`) |
| `POST /api/c/message/preview` {title, body?} | write | who would get a message to the whole building, and a token for one message (422 `links_not_allowed` while the building keeps links out) |
| `POST /api/c/message` {client_request_id, title, body?, token, confirm} | write | send it: the whole building, never urgent, within the day's cap (the same links rule) |
| `GET /api/c/messages` | read | the building's last messages from a committee phone and how many are left today |

THE SEAT ON EVERY REQUEST. Each route reads the session (`gate_app.resident`) and then the committee place of the session
(`gate_committee_store.place`, on the same connection - inside the write's own transaction for a write): the module and the gate on,
`committee.app` on for the building, an active membership, the phone approved (unless `committee.app_devices` is `any`). Anything missing
-> the uniform 404, the same bytes as a path that does not exist; the capacity's powers (`committee.payments`, `committee.messages`) and
the building's payments switch decide the same way. Only `POST /api/c/device` answers before the approval (it is how the approval is
asked for). Nothing is cached between requests.

THE PICKED BUILDING (TENANTS-COMMITTEE-BUILDING-PICKER-2750). A phone whose number holds memberships in several buildings picks one; every
committee request names it in the `X-Gate-Committee` header (the building's id, as `/api/me` lists it in `committee.buildings`) and the
seat is read in that building only, on every request, exactly as above. A building with no live membership of the session's cards, a
made-up or malformed id and more than one value are the uniform not-found - never another building's seat. A request without the header
(an older page) is served by the first seat in the gate's order, as before.

WHAT AN ID MAY SELECT. An inquiry, a demand or a row id only selects among the seat's building's own (any other reads as unknown). A member
never handles an item of their own unit or card (409 `own_item`); it stays for another member or the management. Writes go through the
gate's write-once path (`gate_app.write_once`) and are guarded by the revision the member saw (409 `inquiry_moved` / `row_moved`).

WHAT AN ANSWER CARRIES. Names of the building's residents and unit labels, as the committee's computer screens do; never a phone number
(no card's number, no number key, no device of another person), never a member's name to a resident, never a reporter or the free note
of "I paid" (a resident's text: it may hold a number). Activity rows are content-free: ids, closed words and counts.

THE PREVIEW'S TOKEN (security review P1). The token is `<plan hash>.<nonce>` as for the operator (delivery.py), but the phone's nonce is
8 random hex digits and 8 digits of an HMAC under the gate's module key over the plan hash, the membership and those random digits. The
send refuses a token whose nonce this member's preview did not hand out (422 `token`), compares the plan part with the plan of this
moment (409 `preview_changed`) and keeps the whole token as the message's one-time send key - so every message needs a preview of its
own, and the same token twice is the same message.

LINKS (owner answer to question 8, 19.12). Links stay in a phone message by default, as before; the building's `committee.app_links`
off keeps them out. Then a web address in the title or the body - a scheme (`https://`, `ftp://`), `www.`, a bare domain name under
any ending of 2 to 24 letters (`example.dev`, `forms.gle/x`), an e-mail address's domain too (a phone shows it as a link), or an
IPv4 address with or without a port or a path - is refused with 422 `links_not_allowed`, the fields named, at the preview and at the
send. It is checked on the text the message would keep (control and format characters already removed by the cleaning), with the
direction marks the cleaning keeps and the invisible marks (variation selectors, the grapheme joiner) removed too, NFKC-folded
(full-width letters and dots) and case-blind; and before the day's cap: a refused message is not counted and writes no
`committee.limited` row. Any ending means a few false refusals (`node.js`, `report.pdf`), accepted (re-check LK1); what still goes is
in the security document, section 15, residual risk 4. An answer to one resident's inquiry is not a message to the building: it keeps
its links (re-check LK10).

This module holds no SQL (the routers' SQL ratchet): every statement is in gate_committee_store."""
from __future__ import annotations

import hmac
import json
import math
import re
import secrets
import unicodedata
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from ...audit import audit
from ...db import now_iso
from . import activity, audience, committee, delivery, gate_app, messages
from . import gate_committee_store as cst
from . import gate_crypto
from . import gate_inquiry_store as ist
from . import gate_payments as gp
from . import settings_doc as sd
from .gate_app import GateAnswer
from .model import FieldInvalid, clean_text

router = APIRouter()
router.gate_feature = "committee"  # type: ignore[attr-defined]
SMALL = 1024
router.gate_rules = {  # type: ignore[attr-defined]
    ("POST", "/api/c/device"): {"kind": "write", "body": "json", "max_body": SMALL},
    ("POST", "/api/c/inquiries/{inquiry_id}/close"): {"kind": "write", "body": "json", "max_body": SMALL},
    ("POST", "/api/c/charges/rows/{row_id}"): {"kind": "write", "body": "json", "max_body": SMALL},
    ("POST", "/api/c/message/preview"): {"kind": "write", "body": "json", "max_body": 8 * 1024},
    ("POST", "/api/c/message"): {"kind": "write", "body": "json", "max_body": 8 * 1024},
}
ACTIONS = ("approve", "reset")
REFERENCE_MAX = 40  # the operator's own cap (services/tenants/payments.py REFERENCE_MAX)
TOKEN_MAX = 64
LIMIT_KIND = "messages_per_day"
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
_PAGE = re.compile(r"^[0-9]{1,3}$")
# a web address while the building keeps links out of a phone message (see LINKS above), one rule a line: a scheme; www.; a bare
# domain name (also an e-mail address's) under any ending of 2 to 24 letters or a punycode ending `xn--...`, that no letter or digit
# follows (a hyphen ends it, as on a phone); an IPv4 address, with or without a port or a path. Bounded repeats keep the search
# linear in the text
_OCTET = r"(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])"
_LINK = re.compile(r"(?<![a-z0-9])[a-z][a-z0-9+.\-]{0,30}://"
                   r"|(?<![a-z0-9])www[0-9]{0,3}\."
                   r"|(?<![a-z0-9])(?:[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?\.){1,10}(?:xn--[a-z0-9\-]{1,59}|[a-z]{2,24})(?![a-z0-9])"
                   r"|(?<![0-9.])(?:" + _OCTET + r"\.){3}" + _OCTET + r"(?![0-9]|\.[0-9])", re.IGNORECASE)
_DOTS = str.maketrans({"\u3002": ".", "\uff61": ".", "\ufe52": "."})  # the ideographic and small full stops a linkifier may read as dots
# removed for the check only (the message keeps its text): format characters (the direction marks the cleaning keeps) and the
# invisible marks a browser drops from an address - variation selectors, the grapheme joiner (categories Mn and Me)
_HIDDEN = ("Cf", "Mn", "Me")
_BUILDING = re.compile(r"[A-Za-z0-9_-]{1,64}")  # the shape of a building's id (db.new_id) in `X-Gate-Committee`


# ---------------------------------------------------------------- helpers

def _json(status: int, obj: Any) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json")


def _fam(request: Request) -> Any:
    return request.app.state.family


def _nf() -> GateAnswer:
    return GateAnswer(404, "not_found")


def _body(request: Request, allowed: set[str], required: set[str], *, rid: bool = True) -> dict[str, Any]:
    """A JSON object of a closed key set (422 `invalid_body` with the offending keys); a write carries its client request id."""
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
    if rid and not (isinstance(obj.get("client_request_id"), str) and _REQUEST_ID.match(obj["client_request_id"])):
        raise GateAnswer(422, "invalid_body", fields=["client_request_id"])
    return obj


def _revision(obj: dict[str, Any]) -> int:
    v = obj.get("revision")
    if not isinstance(v, int) or isinstance(v, bool) or v < 1:
        raise GateAnswer(422, "invalid", fields=["revision"])
    return v


def _page(n: str) -> int:
    if not _PAGE.match(n) or int(n) >= cst.PAGES_MAX:
        raise _nf()  # a page that cannot exist is a path that does not exist
    return int(n)


def _pages(total: int) -> int:
    return max(1, math.ceil(total / cst.PAGE))


def _picked(request: Request) -> str | None:
    """The building the phone picked (`X-Gate-Committee`), None when the request names none. More than one value, or a value of another
    shape, names no building at all ('' matches no card): the uniform not-found, never a fallback to another building."""
    sent = gate_app.request_ctx(request).committee  # read by the edge (gate_app.COMMITTEE_HEADER), "" for more than one value
    if sent is None:
        return None
    return sent if _BUILDING.fullmatch(sent) else ""


def _place(request: Request, conn: Any, who: gate_app.Resident) -> cst.Place | None:
    """The session's committee place in the picked building, read now on `conn`."""
    return cst.place(conn, who.device, who.cards, _picked(request))


def _seat(request: Request, conn: Any, who: gate_app.Resident) -> cst.Place:
    """The open committee seat of this session in the picked building, read now on `conn` - or the uniform not-found."""
    p = _place(request, conn, who)
    if p is None or p.seat is None:
        raise _nf()
    return p


def _open(request: Request, conn: Any) -> tuple[gate_app.Resident, cst.Place]:
    who = gate_app.resident(request, conn)
    return who, _seat(request, conn, who)


def _payments(conn: Any, p: cst.Place) -> None:
    if not p.seat or not p.seat.can.get("payments") or not gp.payments_on(conn, p.seat.building_id):
        raise _nf()


def _messages_on(p: cst.Place) -> None:
    if not p.seat or not p.seat.can.get("messages"):
        raise _nf()


def _ref(p: cst.Place) -> str:
    return cst.member_ref(p.member["id"])


def _once(p: cst.Place, name: str, item: str = "") -> str:
    """The write-once route key of a committee write names the seat's building (security review P2): the same request id sent under
    another building is the gate's `request_reused` - never a replay of the other building's stored answer (also after that membership
    ended), never a request of the second building skipped as a replay of the first."""
    return f"c.{name}:{p.member['building_id']}" + (f":{item}" if item else "")


# TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760: the schedule values' routes (gate_committee_items) read the seat in the picked building and
# name a write's building with these two, so committee mode has one mechanism
open_seat, once_key = _open, _once


# ---------------------------------------------------------------- the phone's request for committee mode

@router.post("/api/c/device")
def r_device(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = gate_app.resident(request, conn)
        p = _place(request, conn, who)
        if p is None:
            raise _nf()
        obj = _body(request, {"client_request_id"}, {"client_request_id"})

        def do() -> tuple[int, dict[str, Any]]:
            return 200, {"state": cst.ask_device(conn, p, who.device_id, who.actor())}

        return gate_app.write_once(request, _once(p, "device"), obj, conn, who, do)


# ---------------------------------------------------------------- home

def _left(conn: Any, building_id: str) -> tuple[int, int]:
    """(messages left today, the day's cap) of the building's committee phones."""
    per_day = int(sd.effective(conn, "committee.app_messages_per_day", building_id))
    used = cst.sent_today(conn, building_id, cst.day_start(gp.zone(conn)))
    return max(0, per_day - used), per_day


@router.get("/api/c/home")
def r_home(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _who, p = _open(request, conn)
        seat = p.seat
        assert seat is not None
        b = seat.building_id
        pays = bool(seat.can.get("payments")) and gp.payments_on(conn, b)
        left = _left(conn, b) if seat.can.get("messages") else None
        return _json(200, {"capacity": seat.capacity, "building": p.card.get("building_name") or "", "can": dict(seat.can),
                           "inquiries": cst.inquiry_counts(conn, b), "payments": {"reported": cst.reported_count(conn, b)} if pays else None,
                           "messages": {"left": left[0], "per_day": left[1]} if left else None})


# ---------------------------------------------------------------- inquiries to the committee

def _own_inquiry(row: dict[str, Any], who: gate_app.Resident, units: set[str]) -> bool:
    return row["card_id"] in who.card_ids or row["unit_id"] in units


def _item(row: dict[str, Any], own: bool) -> dict[str, Any]:
    return {"id": row["id"], "subject": row["subject"], "unit": row.get("unit_label") or "", "unit_name": row.get("unit_name"),
            "name": "" if row.get("card_purged") else (row.get("card_name") or ""), "state": row["state"], "own": own,
            "created_at": row["created_at"], "updated_at": row["updated_at"], "revision": int(row["revision"])}


def _conversation(conn: Any, row: dict[str, Any], own: bool, ref: str) -> dict[str, Any]:
    out = []
    for m in ist.messages(conn, row["id"]):
        out.append({"id": m["id"], "author": "resident" if m["author_kind"] == "resident" else "committee", "mine": m["author_ref"] == ref,
                    "text": m["body"], "at": m["created_at"], "photo": {"id": m["photo_id"]} if m["photo_id"] else None})
    return {"inquiry": _item(row, own), "messages": out}


def _list(request: Request, page: int) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who, p = _open(request, conn)
        b = p.member["building_id"]
        units = cst.own_units(conn, who.cards)
        counts = cst.inquiry_counts(conn, b)
        items = [_item(r, _own_inquiry(r, who, units)) for r in cst.inquiry_page(conn, b, page)]
        return _json(200, {"page": page, "pages": _pages(counts["open"]), **counts, "items": items})


@router.get("/api/c/inquiries")
def r_inquiries(request: Request) -> Response:
    return _list(request, 0)


@router.get("/api/c/inquiries/page/{n}")
def r_inquiries_page(request: Request, n: str) -> Response:
    return _list(request, _page(n))


def _inquiry(conn: Any, p: cst.Place, inquiry_id: str) -> dict[str, Any]:
    row = cst.inquiry(conn, p.member["building_id"], inquiry_id)
    if row is None:
        raise _nf()  # another building's inquiry, the management's, or none: exactly like an unknown id
    return row


@router.get("/api/c/inquiries/{inquiry_id}")
def r_inquiry(request: Request, inquiry_id: str) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who, p = _open(request, conn)
        row = _inquiry(conn, p, inquiry_id)
        own = _own_inquiry(row, who, cst.own_units(conn, who.cards))
        answer = _conversation(conn, row, own, _ref(p))
    if row["state"] == "new" and not own:  # the first member who reads it makes it "open" (seen by the committee)
        with fam.db.connection(label="tenants.gate.write") as conn:
            who, p = _open(request, conn)
            cst.mark_open(conn, row["id"], _ref(p))
        answer["inquiry"]["state"] = "open"
    return _json(200, answer)


_DECIDED_KEYS: dict[str, set[str]] = {"reply": {"client_request_id", "text", "revision"}, "close": {"client_request_id", "revision"}}


def _decided(request: Request, inquiry_id: str, verb: str) -> Response:
    """A member's answer or close. The seat first, then the body: without a seat every request is the uniform not-found, whatever it
    carries."""
    fam = _fam(request)
    with fam.db.connection(label="tenants.gate.write") as conn:
        who, p = _open(request, conn)
        obj = _body(request, _DECIDED_KEYS[verb], _DECIDED_KEYS[verb])
        revision = _revision(obj)
        ref = _ref(p)

        def do() -> tuple[int, dict[str, Any]]:
            row = _inquiry(conn, p, inquiry_id)
            own = _own_inquiry(row, who, cst.own_units(conn, who.cards))
            if verb == "reply" and ist.message_by_request(conn, ref, obj["client_request_id"]) is not None:
                return 200, _conversation(conn, row, own, ref)  # sent once, also after the replay store forgot the request
            if own:
                raise GateAnswer(409, "own_item")  # a member never handles their own unit's inquiry (CR question 10)
            if row["state"] == "closed":
                raise GateAnswer(409, "inquiry_closed")
            if int(row["revision"]) != revision:
                raise GateAnswer(409, "inquiry_moved")
            if verb == "reply":
                try:
                    text = ist.text(obj.get("text"), required=True)
                    now = now_iso()
                    ist.add_message(conn, row["id"], author_kind="user", author_ref=ref, body=text, client_request_id=obj["client_request_id"], at=now)
                except ist.InquiryError as e:
                    raise GateAnswer(e.status, e.code, **({"fields": e.fields} if e.fields else {})) from None
                changed = cst.answered(conn, row["id"], revision, ref, now)
                word = "inquiry.replied"
            else:
                changed = cst.closed(conn, row["id"], revision, ref)
                word = "inquiry.closed"
            if changed != 1:
                raise GateAnswer(409, "inquiry_moved")
            activity.record(conn, action=word, actor=who.actor(), card_id=row["card_id"], unit_id=row["unit_id"], building_id=row["building_id"],
                            detail={"inquiry": row["id"], "by": "member", "member": p.member["id"]})
            return 200, _conversation(conn, cst.inquiry(conn, row["building_id"], row["id"]) or row, own, ref)

        return gate_app.write_once(request, _once(p, verb, inquiry_id), obj, conn, who, do)


@router.post("/api/c/inquiries/{inquiry_id}/reply")
def r_reply(request: Request, inquiry_id: str) -> Response:
    return _decided(request, inquiry_id, "reply")


@router.post("/api/c/inquiries/{inquiry_id}/close")
def r_close(request: Request, inquiry_id: str) -> Response:
    return _decided(request, inquiry_id, "close")


@router.get("/api/c/inquiries/{inquiry_id}/photos/{photo_id}")
def r_photo(request: Request, inquiry_id: str, photo_id: str) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _who, p = _open(request, conn)
        row = _inquiry(conn, p, inquiry_id)
        path = ist.photo_file(conn, fam.data_dir, row["id"], photo_id)
    if path is None:
        raise _nf()
    return Response(path.read_bytes(), status_code=200, media_type="image/jpeg")


# ---------------------------------------------------------------- "I paid" reports

def _counts(conn: Any, charge_id: str, period: str | None, on: str) -> dict[str, int]:
    out = {s: 0 for s in gp.SHOWN_STATES}
    for stored, due in cst.period_states(conn, charge_id, period) if period else []:
        out[gp.shown_state(stored, due, on)] += 1
    out["total"] = sum(out.values())
    return out


def _charge_view(conn: Any, c: dict[str, Any], on: str) -> dict[str, Any]:
    period = cst.latest_period(conn, c["id"])
    return {"id": c["id"], "title": c["title"], "amount_minor": int(c["amount_minor"]), "currency": c["currency"], "recurrence": c["recurrence"],
            "period": period or gp.period_of(c["due_date"]), "counts": _counts(conn, c["id"], period, on)}


def _row_view(r: dict[str, Any], on: str, units: set[str]) -> dict[str, Any]:
    shown = gp.shown_state(r["state"], r["due_date"], on)
    return {"id": r["id"], "unit": r.get("unit_label") or "", "unit_name": r.get("unit_name"), "state": shown, "means": r.get("reported_means") if shown == "reported" else None,
            "reported_at": r.get("reported_at") if shown == "reported" else None, "own": r["unit_id"] in units, "revision": int(r["revision"])}


def _fresh_periods(fam: Any, request: Request) -> None:
    """A monthly period that is due opens on the way, in a short write of its own (the residents' own route does the same)."""
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _open(request, conn)
        if not gp.missing_periods(conn, gp.today(conn)):
            return
    with fam.db.connection(label="tenants.gate.payments.periods") as conn:
        gp.ensure_periods(conn, gp.today(conn))


@router.get("/api/c/charges")
def r_charges(request: Request) -> Response:
    fam = _fam(request)
    _fresh_periods(fam, request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _who, p = _open(request, conn)
        _payments(conn, p)
        on = gp.today(conn)
        charges = [_charge_view(conn, c, on) for c in cst.open_charges(conn, p.member["building_id"])]
        return _json(200, {"charges": charges, "mode": gp.paid_mark(conn)})


@router.get("/api/c/charges/{charge_id}/page/{n}")
def r_charge_rows(request: Request, charge_id: str, n: str) -> Response:
    page = _page(n)
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who, p = _open(request, conn)
        _payments(conn, p)
        c = cst.open_charge(conn, p.member["building_id"], charge_id)
        if c is None:
            raise _nf()
        on = gp.today(conn)
        view = _charge_view(conn, c, on)
        period = view["period"]
        units = cst.own_units(conn, who.cards)
        rows = [_row_view(r, on, units) for r in cst.row_page(conn, c["id"], period, page)]
        return _json(200, {"charge": view, "page": page, "pages": _pages(cst.period_rows(conn, c["id"], period)), "rows": rows})


def _reference(value: Any) -> str:
    try:
        out = clean_text(value if value is not None else "", "reference", max_len=REFERENCE_MAX, required=True)
    except FieldInvalid as e:
        raise GateAnswer(422, "invalid", fields=[e.field]) from None
    if gp.refused_text("reference", out):
        raise GateAnswer(422, "invalid", fields=["reference"])  # a card or an account number is never stored (the operator's rule)
    return out


def _decision(request: Request) -> tuple[dict[str, Any], int, str | None, str | None]:
    """The body of a decision: (the object, the revision seen, the means, the reference) - read only after the seat was found."""
    obj = _body(request, {"client_request_id", "action", "revision", "means", "reference"}, {"client_request_id", "action", "revision"})
    if obj["action"] not in ACTIONS:
        raise GateAnswer(422, "invalid", fields=["action"])
    revision = _revision(obj)
    if obj["action"] == "reset":
        if obj.get("means") is not None or obj.get("reference") is not None:
            raise GateAnswer(422, "invalid", fields=["means"])
        return obj, revision, None, None
    missing = [k for k in ("means", "reference") if not obj.get(k)]
    if missing:
        raise GateAnswer(422, "means_reference", fields=missing)  # paid needs a means and a reference, as at the computer
    if obj["means"] not in gp.MEANS:
        raise GateAnswer(422, "invalid", fields=["means"])
    return obj, revision, obj["means"], _reference(obj["reference"])


@router.post("/api/c/charges/rows/{row_id}")
def r_decide(request: Request, row_id: str) -> Response:
    fam = _fam(request)
    with fam.db.connection(label="tenants.gate.write") as conn:
        who, p = _open(request, conn)
        _payments(conn, p)
        obj, revision, means, reference = _decision(request)
        ref = _ref(p)

        def do() -> tuple[int, dict[str, Any]]:
            row = cst.charge_row(conn, p.member["building_id"], row_id)
            if row is None:
                raise _nf()
            units = cst.own_units(conn, who.cards)
            if row["unit_id"] in units:
                raise GateAnswer(409, "own_item")  # never the member's own unit's payment (CR question 10)
            if int(row["revision"]) != revision:
                raise GateAnswer(409, "row_moved")
            if row["state"] != "reported":
                raise GateAnswer(409, "not_reported")
            if obj["action"] == "approve":
                changed = cst.approve(conn, row["id"], revision, str(means), str(reference), ref)
                word, to = "payment.approved", "paid"
            else:
                changed = cst.reset(conn, row["id"], revision, ref)
                word, to = "payment.reset", "unpaid"
            if changed != 1:
                raise GateAnswer(409, "row_moved")
            extra = {"means": means} if means else {}
            activity.record(conn, action=word, actor=who.actor(), unit_id=row["unit_id"], building_id=row["building_id"],
                            detail={"charge": row["charge_id"], "period": row["period"], "from": "reported", "via": "app", "member": p.member["id"], **extra})
            audit(conn, actor=None, action="tenants.payments.mark", decision="allowed", resource_type="tenant_charge", resource_id=row["charge_id"],
                  details={"building": row["building_id"], "unit": row["unit_id"], "period": row["period"], "action": to, "via": "app",
                           "member": p.member["id"], "device": who.device_id, "actor_kind": "resident", **extra})
            return 200, {"row": _row_view(cst.row_now(conn, row["id"]) or row, gp.today(conn), units)}

        return gate_app.write_once(request, _once(p, "charge", row_id), obj, conn, who, do)


# ---------------------------------------------------------------- a message to the whole building

def _content(obj: dict[str, Any]) -> dict[str, Any]:
    """The phone's message: a title and a body - always the whole building, never urgent, never the notice board, WhatsApp by the
    building's own rule (`messages.whatsapp`), never a publishing message (owner question 4: (a))."""
    try:
        title = messages.clean_line(obj.get("title"), "title", messages.TITLE_MAX, required=True)
        body = messages.clean_line(obj.get("body"), "body", messages.BODY_MAX, multiline=True)
    except FieldInvalid as e:
        raise GateAnswer(422, "invalid", fields=[e.field]) from None
    return {"title": title, "body": body, "urgent": False, "board": False, "whatsapp": True, "publishing": False,
            "board_days": messages.BOARD_DAYS[2]}


def _has_link(text: str) -> bool:
    """A web address in the cleaned text, also behind a direction mark (the cleaning keeps them), an invisible mark or in
    full-width letters."""
    folded = "".join(ch for ch in unicodedata.normalize("NFKC", text) if unicodedata.category(ch) not in _HIDDEN).translate(_DOTS)
    return _LINK.search(folded) is not None


def _links_ok(conn: Any, building_id: str, content: dict[str, Any]) -> None:
    """422 `links_not_allowed`, the fields named, while the building keeps links out of a phone message and the text holds one
    (owner answer to question 8). Called before the day's cap is checked, so a refused message is never counted."""
    if sd.effective(conn, "committee.app_links", building_id) is not False:
        return
    fields = [f for f in ("title", "body") if _has_link(content[f])]
    if fields:
        raise GateAnswer(422, "links_not_allowed", fields=fields)


def _plan(conn: Any, building_id: str, content: dict[str, Any]) -> tuple[dict[str, Any], delivery.Plan, str]:
    rule = audience.clean(conn, building_id, None)  # {"rule": "all"}: the whole building, nothing the phone could narrow
    cards = audience.resolve(conn, building_id, rule)
    plan = delivery.build(conn, building_id, cards, urgent=False, whatsapp=True, board=False, publishing=False)
    return rule, plan, delivery.plan_token(building_id, rule, content, plan)


def _signed(key: bytes, plan_hash: str, member_id: str, rand: str) -> str:
    """The phone's token: the plan hash, then 8 random hex digits and 8 of an HMAC over (plan hash, membership, random digits) - the
    operator's token shape (delivery._TOKEN), so the send key and the plan check stay the messages module's own."""
    mac = gate_crypto.derive(key, "committee-preview", plan_hash, member_id, rand).hex()[:8]
    return f"{plan_hash}.{rand}{mac}"


def _issued(key: bytes, token: str, member_id: str) -> bool:
    """True when this member's preview handed this token out (any plan: the plan part is compared with the plan of this moment
    separately)."""
    plan_hash = delivery.token_plan(token)
    if plan_hash is None:
        return False
    return hmac.compare_digest(token, _signed(key, plan_hash, member_id, token.split(".", 1)[1][:8]))


def _preview(key: bytes, member_id: str, plan: delivery.Plan, plan_hash: str, left: int, per_day: int) -> dict[str, Any]:
    """Counts only (who will not get it and why, never a name): the phone shows no list of residents."""
    return {"people": plan.people, "units": plan.units, "in_app": plan.in_app, "by_whatsapp": plan.by_whatsapp, "not_reached": plan.not_reached(),
            "token": _signed(key, plan_hash, member_id, secrets.token_hex(4)), "left": left, "per_day": per_day}


def _sent_view(m: dict[str, Any], ref: str) -> dict[str, Any]:
    return {"id": m["id"], "title": m["title"], "state": m["state"], "people": int(m["people"]), "in_app": int(m["in_app"]),
            "by_whatsapp": int(m["by_whatsapp"]), "at": m["created_at"], "mine": m["author_id"] == ref}


@router.post("/api/c/message/preview")
def r_preview(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _who, p = _open(request, conn)
        _messages_on(p)
        content = _content(_body(request, {"title", "body", "client_request_id"}, {"title"}, rid=False))  # the page sends an id with every POST
        b = p.member["building_id"]
        _links_ok(conn, b, content)  # before the cap (owner answer to question 8)
        left, per_day = _left(conn, b)
        if left <= 0:
            raise GateAnswer(409, "message_limit", per_day=per_day)
        _rule, plan, plan_hash = _plan(conn, b, content)
        return _json(200, _preview(fam.key(), p.member["id"], plan, plan_hash, left, per_day))


def _send_body(request: Request) -> tuple[dict[str, Any], dict[str, Any]]:
    obj = _body(request, {"client_request_id", "title", "body", "token", "confirm"}, {"client_request_id", "title", "token", "confirm"})
    if not isinstance(obj["token"], str) or len(obj["token"]) > TOKEN_MAX or delivery.token_plan(obj["token"]) is None:
        raise GateAnswer(422, "invalid", fields=["token"])
    if not isinstance(obj["confirm"], bool):
        raise GateAnswer(422, "invalid", fields=["confirm"])
    return obj, _content(obj)


def _note_limited(fam: Any, request: Request, building_id: str) -> None:
    """One `committee.limited` row per building and day for messages over the cap (its own short write: the refused one rolled back)."""
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = gate_app.resident(request, conn)
        p = _place(request, conn, who)
        since = cst.day_start(gp.zone(conn))
        if p is not None and not cst.limited_today(conn, building_id, LIMIT_KIND, since):
            activity.record(conn, action="committee.limited", actor=who.actor(), card_id=p.card["id"], building_id=building_id,
                            detail={"kind": LIMIT_KIND, "member": p.member["id"]})


@router.post("/api/c/message")
def r_message(request: Request) -> Response:
    fam = _fam(request)
    sent: dict[str, Any] = {}
    where: dict[str, str] = {}
    try:
        with fam.db.connection(label="tenants.gate.write") as conn:
            who, p = _open(request, conn)
            _messages_on(p)
            obj, content = _send_body(request)
            token = obj["token"]
            b = where["building"] = p.member["building_id"]
            ref = _ref(p)
            key = fam.key()

            def do() -> tuple[int, dict[str, Any]]:
                left, per_day = _left(conn, b)
                earlier = messages.by_send_key(conn, token, b)
                if earlier is not None:
                    if earlier["author_id"] != ref:
                        raise GateAnswer(409, "request_reused")
                    return 201, {"message": _sent_view(earlier, ref), "left": left, "per_day": per_day}  # the same press again
                _links_ok(conn, b, content)  # before the cap: a refused message is not counted and writes no `committee.limited` row
                if left <= 0:
                    raise GateAnswer(409, "message_limit", per_day=per_day)
                if not _issued(key, token, p.member["id"]):
                    raise GateAnswer(422, "invalid", fields=["token"])  # a nonce no preview of this member handed out (review P1)
                rule, plan, plan_hash = _plan(conn, b, content)
                if delivery.token_plan(token) != plan_hash:
                    raise GateAnswer(409, "preview_changed", preview=_preview(key, p.member["id"], plan, plan_hash, left, per_day))
                if plan.people == 0:
                    raise GateAnswer(409, "audience_empty")
                if obj["confirm"] is not True:
                    raise GateAnswer(409, "confirm_needed", people=plan.people)  # the phone always asks once more (question 4)
                m, jobs = messages.create(conn, building_id=b, rule=rule, content=content, plan=plan, plan_hash=plan_hash, send_key=token,
                                          author_id=ref, author_kind="committee", notice_id=None)
                activity.record(conn, action="committee.message_sent", actor=who.actor(), card_id=p.card["id"], unit_id=p.card["unit_id"],
                                building_id=b, detail={"member": p.member["id"], "msg": m["id"], "people": plan.people,
                                                       "in_app": plan.in_app, "by_whatsapp": plan.by_whatsapp, "via": "app"})
                sent.update(id=m["id"], jobs=jobs)
                return 201, {"message": _sent_view(m, ref), "left": left - 1, "per_day": per_day}

            answer = gate_app.write_once(request, _once(p, "message"), obj, conn, who, do)
    except GateAnswer as e:
        if e.code == "message_limit" and where.get("building"):
            _note_limited(fam, request, where["building"])
        raise
    if sent.get("jobs"):  # WhatsApp after the commit (a test fake answers at once, in its own write)
        messages.dispatch(fam.db, sent["id"], sent["jobs"], urgent=False, publishing=False)
    return answer


@router.get("/api/c/messages")
def r_messages(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        _who, p = _open(request, conn)
        _messages_on(p)
        b = p.member["building_id"]
        left, per_day = _left(conn, b)
        ref = _ref(p)
        return _json(200, {"messages": [_sent_view(m, ref) for m in cst.phone_messages(conn, b)], "left": left, "per_day": per_day})


def _place_view(conn: Any, p: cst.Place) -> dict[str, Any]:
    b = p.member["building_id"]
    can = dict(p.seat.can) if p.seat else committee.capacity_can(p.member["capacity"], lambda k: sd.effective(conn, k, b))
    return {"state": p.state, "capacity": p.member["capacity"], "can": can}


def me_view(conn: Any, who: gate_app.Resident) -> dict[str, Any] | None:
    """`/api/me` `committee` (gate_app.r_me): only for a phone whose card has an active membership in a building with committee mode on -
    `on` (the seat is open), `ask` (this phone was not approved yet), `pending` (its request waits). Absent for anyone else.
    TENANTS-COMMITTEE-BUILDING-PICKER-2750: `buildings` - every building where this phone has a place now, each with its own state,
    capacity and powers, in the gate's order (the page's picker when there are two or more). The top-level keys stay the place a request
    without a picked building gets (the first open seat, else the first that waits for an approval), as an older page reads them. A
    membership that ended is gone from the list at the next request."""
    first = cst.place(conn, who.device, who.cards)
    if first is None:
        return None
    names = {c["building_id"]: c["building_name"] for c in who.cards}
    buildings = [{"id": p.member["building_id"], "name": names.get(p.member["building_id"], ""), **_place_view(conn, p)}
                 for p in cst.places(conn, who.device, who.cards)]
    return {**_place_view(conn, first), "buildings": buildings}
