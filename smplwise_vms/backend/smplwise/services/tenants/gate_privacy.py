"""TENANTS-PRIVACY-2690: the residents' privacy routes on the gate (docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19;
docs/changes/CR-TENANTS-2690.md section 5.7). Listed in registry.GATE_ROUTER_MODULES as "gate_privacy".

* GET  /r/api/privacy            my privacy requests (kind, state, dates) and whether a copy is ready to download
* POST /r/api/privacy            ask for a copy of my data or for erasure {kind, client_request_id} - one open request per kind;
                                 the management handles it (an erasure is never carried out from the app alone)
* POST /r/api/privacy/not-requested  "I did not ask for it" {request_id, client_request_id} - an open request the management
                                 recorded on my behalf is withdrawn (TENANTS-PRIVACY-ON-BEHALF, the owner's M1 decision); only my
                                 own: any other id is 404
* GET  /r/api/privacy/copy       my ready copy (JSON; the page shows it; logged and audited before it leaves) - at most
                                 `COPY_READS_HOUR` reads an hour (each one builds the copy and writes a sensitive row)

Whose data: the session decides (gate_app.resident: the device's number and its live cards) - a body naming a card is refused, and
another resident's request or copy is exactly like none (404). The POST answer carries no personal data (it is kept for the replay of
the same request id). The copy is built on a read connection from the allow-list (gate_privacy_data.build_copy: a key outside it
refuses the copy); its activity row (sensitive) and audit mirror are committed on a short write connection before the bytes leave."""
from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from . import activity
from . import gate_privacy_data as pd
from .gate_app import GateAnswer, payload, resident, write_once

router = APIRouter()
router.gate_rules = {("POST", "/api/privacy"): {"kind": "write", "body": "json", "max_body": 512},  # type: ignore[attr-defined]
                     ("POST", "/api/privacy/not-requested"): {"kind": "write", "body": "json", "max_body": 512}}

_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
COPY_HEADERS = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}  # the gate's final headers decide the rest
COPY_READS_HOUR = 5  # the app's reads of a ready copy an hour, counted on the log rows (a restart does not reset them)
COPY_RETRY_S = 600


def _json(status: int, obj: Any) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=status, media_type="application/json")


def _body(request: Request) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) - {"kind", "client_request_id"} or not _REQUEST_ID.match(str(obj.get("client_request_id") or "")):
        raise GateAnswer(422, "invalid_body")
    if obj.get("kind") not in pd.KINDS:
        raise GateAnswer(422, "invalid", fields=["kind"])
    return obj


def _not_mine_body(request: Request) -> dict[str, Any]:
    raw: bytes = request.scope["gate"].body
    try:
        obj = json.loads(raw.decode("utf-8")) if raw else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) != {"request_id", "client_request_id"} or not _REQUEST_ID.match(str(obj.get("client_request_id") or "")):
        raise GateAnswer(422, "invalid_body")
    if not isinstance(obj["request_id"], str) or not _REQUEST_ID.match(obj["request_id"]):
        raise GateAnswer(422, "invalid", fields=["request_id"])
    return obj


def _mine(conn: Any, who: Any) -> dict[str, Any]:
    rows = pd.requests_of(conn, who.card_ids, hidden=who.hidden)  # review fix 2: never the card's previous holder's (the watch week)
    return {"requests": [pd.request_view(r) for r in rows], "copy_ready": bool(pd.ready_cards(conn, who.cards))}


@router.get("/api/privacy")
def my_requests(request: Request) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.privacy") as conn:
        who = resident(request, conn)
        return _json(200, _mine(conn, who))


@router.post("/api/privacy")
def ask(request: Request) -> Response:
    fam = request.app.state.family
    obj = _body(request)
    with fam.db.connection(label="tenants.gate.privacy.ask") as conn:
        who = resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            asked = pd.ask(conn, cards=who.cards, kind=obj["kind"], via="app", actor=who.actor(), asked_by=who.device_id,
                           device_id=who.device_id, client_request_id=obj["client_request_id"])
            return 200, {"requests": [pd.request_view(r) for r in asked]}

        return write_once(request, f"privacy.ask:{obj['kind']}", obj, conn, who, do)


@router.post("/api/privacy/not-requested")
def not_requested(request: Request) -> Response:
    """The resident did not ask for a request the management recorded on their behalf: it is withdrawn while it is open (logged and
    audited, the resident as the actor); the management sees why. Another person's request, the resident's own from the app, or one
    already handled answers like none (404)."""
    fam = request.app.state.family
    obj = _not_mine_body(request)
    with fam.db.connection(label="tenants.gate.privacy.not_requested") as conn:
        who = resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            if not pd.not_requested(conn, cards=who.cards, request_id=obj["request_id"], actor=who.actor()):
                raise GateAnswer(404, "not_found")
            return 200, {"requests": [pd.request_view(r) for r in pd.requests_of(conn, who.card_ids, hidden=who.hidden)]}

        return write_once(request, f"privacy.not_requested:{obj['request_id']}", obj, conn, who, do)


@router.get("/api/privacy/copy")
def my_copy(request: Request) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.privacy.copy") as conn:
        who = resident(request, conn)
        cards = pd.ready_cards(conn, who.cards)
        if not cards:
            raise GateAnswer(404, "not_found")
        if pd.recent_reads(conn, [c["id"] for c in cards]) >= COPY_READS_HOUR:
            return Response(payload("rate_limited", retry_after_s=COPY_RETRY_S), status_code=429, media_type="application/json",
                            headers={"retry-after": str(COPY_RETRY_S)})
        # TENANTS-NUMBER-CHANGE-HISTORY-2730: a copy asked in the watch week after a number change holds what came since the change
        cuts = pd.ready_cuts(conn, cards)
        body = pd.copy_bytes(pd.build_copy(conn, cards, limited_from=cuts))
        device_id = who.device_id
    with fam.db.connection(label="tenants.gate.privacy.copy_log") as w:
        for c in cards:
            activity.record(w, action="privacy.export", actor=activity.Actor("resident", device_id), card_id=c["id"], unit_id=c.get("unit_id"),
                            building_id=c["building_id"], detail={"via": "app", **({"limited": True} if c["id"] in cuts else {})})
    return Response(body, status_code=200, media_type="application/json", headers=COPY_HEADERS)
