"""TENANTS-MSG-2690: the resident's messages on the residents' gate (CR-TENANTS-2690 section 8.2; docs/security/TENANTS_RESIDENT_GATE.md
T10, T18). Mounted by row GATE under the family root `/r` (services/tenants/registry.py `GATE_ROUTER_MODULES`); the feature word in
`/r/api/me` is `messages`.

    GET  /r/api/messages                       the newest messages to the resident's own cards (50)
    GET  /r/api/messages/before/{message_id}   the next page, older than a message the resident received (a path segment: the gate
                                               answers any query string with the uniform 404)
    POST /r/api/messages/{message_id}/read     {client_request_id} - mark read (idempotent per request id)

Who is asking comes only from the session (`gate_app.resident`): the cards are the live cards of the paired number. A message id the
resident did not receive - another resident's, a withdrawn one, one that does not exist - answers the same uniform 404 everywhere,
the paging cursor included. The first fetch marks the resident's rows delivered (`message.delivered`), "read" marks them read
(`message.read`); activity rows carry ids only, never the text."""
from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from . import gate_app
from . import gate_message_store as store

router = APIRouter()
router.gate_rules = {  # type: ignore[attr-defined]
    ("GET", "/api/messages"): {"kind": "read", "body": "none"},
    ("GET", "/api/messages/before/{message_id}"): {"kind": "read", "body": "none"},
    ("POST", "/api/messages/{message_id}/read"): {"kind": "write", "body": "json", "max_body": 512},
}


def _answer(status: int, obj: Any) -> JSONResponse:
    return JSONResponse(status_code=status, content=obj, headers={"cache-control": "no-store"})


def _body(request: Request) -> dict[str, Any]:
    ctx = request.scope["gate"]
    try:
        obj = json.loads(ctx.body.decode("utf-8")) if ctx.body else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise gate_app.GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) != {"client_request_id"}:
        raise gate_app.GateAnswer(422, "invalid_body", fields=["client_request_id"])
    return obj


def _page(request: Request, before: str | None) -> JSONResponse:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        seq = None
        if before is not None:
            seq = store.seq_of(conn, before, who.card_ids, hidden=who.hidden)
            if seq is None:
                raise gate_app.GateAnswer(404, "not_found")
        rows = store.feed(conn, who.card_ids, before_seq=seq, limit=store.FEED_PAGE + 1, hidden=who.hidden)
    more = len(rows) > store.FEED_PAGE
    rows = rows[:store.FEED_PAGE]
    unseen = [r["id"] for r in rows if r["seen_at"] is None]
    if unseen:
        with fam.db.connection(label="tenants.gate.write") as conn:
            who = gate_app.resident(request, conn)
            store.mark_seen(conn, unseen, who.card_ids, who.actor(), hidden=who.hidden)
    return _answer(200, {"messages": [store.feed_item(r) for r in rows], "next": rows[-1]["id"] if more and rows else None})


@router.get("/api/messages")
def r_messages(request: Request) -> JSONResponse:
    return _page(request, None)


@router.get("/api/messages/before/{message_id}")
def r_messages_before(request: Request, message_id: str) -> JSONResponse:
    return _page(request, message_id)


@router.post("/api/messages/{message_id}/read")
def r_message_read(request: Request, message_id: str) -> Any:
    obj = _body(request)
    fam = request.app.state.family
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = gate_app.resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            at = store.mark_read(conn, message_id, who.card_ids, who.actor(), hidden=who.hidden)
            if at is None:
                raise gate_app.GateAnswer(404, "not_found")  # not the resident's message: exactly like no message (T10)
            return 200, {"ok": True, "id": message_id, "read_at": at}

        return gate_app.write_once(request, f"messages.read:{message_id}", obj, conn, who, do)
