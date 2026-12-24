"""TENANT-DOCUMENTS-2820: the building's documents on the residents' gate (docs/changes/TENANT-DOCUMENTS-2820.md; docs/security/
TENANTS_RESIDENT_GATE.md section 17). Mounted by the gate under `/r`; the feature word in `/r/api/me` is `documents`.

    GET  /r/api/documents                                    the documents the resident sees now, and how many wait for a confirmation
    GET  /r/api/documents/{document_id}                      one of them; marks the current version opened
    GET  /r/api/documents/{document_id}/versions/{n}/pages/{p}   one page of the current version, a JPEG picture this server made
    POST /r/api/documents/{document_id}/read                 {client_request_id, version} - "I have read it"

Who is asking comes only from the session. Whatever the resident does not see now - another audience's document, a hidden, deleted or unknown
one, an old version - answers the uniform 404 (gate_document_store.visible). The uploaded file itself never leaves here, and no route
starts a parser."""
from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from . import gate_app
from . import gate_document_store as store

router = APIRouter()
router.gate_rules = {  # type: ignore[attr-defined]
    ("GET", "/api/documents"): {"kind": "read", "body": "none"},
    ("GET", "/api/documents/{document_id}"): {"kind": "read", "body": "none"},
    ("GET", "/api/documents/{document_id}/versions/{version}/pages/{page}"): {"kind": "read", "body": "none"},
    ("POST", "/api/documents/{document_id}/read"): {"kind": "write", "body": "json", "max_body": 512},
}


def _answer(obj: Any) -> JSONResponse:
    return JSONResponse(content=obj, headers={"cache-control": "no-store"})


def _one(conn: Any, who: gate_app.Resident, document_id: str) -> dict[str, Any]:
    found = store.visible(conn, who.cards, who.hidden, document_id)
    if not found:
        raise gate_app.GateAnswer(404, "not_found")
    return found[0]


@router.get("/api/documents")
def r_documents(request: Request) -> JSONResponse:
    with request.app.state.family.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        rows = store.visible(conn, who.cards, who.hidden)
        on = bool(rows) or store.any_enabled(conn, who.cards)
    return _answer({"enabled": on, "waiting": sum(1 for d in rows if store.waiting(d)), "documents": [store.item(d) for d in rows]})


@router.get("/api/documents/{document_id}")
def r_document(request: Request, document_id: str) -> JSONResponse:
    db = request.app.state.family.db
    with db.connection(mode="read", label="tenants.gate.read") as conn:
        who = gate_app.resident(request, conn)
        d = _one(conn, who, document_id)
    if d["done"]["to_open"]:
        with db.connection(label="tenants.gate.write") as conn:
            who = gate_app.resident(request, conn)
            store.mark_opened(conn, _one(conn, who, document_id), who.actor())
            d = _one(conn, who, document_id)
    return _answer({"document": store.item(d)})


@router.get("/api/documents/{document_id}/versions/{version}/pages/{page}")
def r_page(request: Request, document_id: str, version: str, page: str) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        d = _one(conn, gate_app.resident(request, conn), document_id)
    n, p = store.number(version), store.number(page)
    if n != int(d["version"]) or p is None or p > int(d["pages"]):
        raise gate_app.GateAnswer(404, "not_found")
    if d["file_state"] == "failed":
        raise gate_app.GateAnswer(409, "document_unreadable")
    path = store.page_file(fam.data_dir, d["file_id"], p) if d["file_state"] == "ready" else None
    if path is None:
        raise gate_app.GateAnswer(409, "document_preparing")
    return Response(path.read_bytes(), media_type="image/jpeg", headers={"cache-control": "no-store", "x-content-type-options": "nosniff"})


@router.post("/api/documents/{document_id}/read")
def r_read(request: Request, document_id: str) -> Any:
    try:
        obj = json.loads(request.scope["gate"].body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, ValueError) as exc:
        raise gate_app.GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) != {"client_request_id", "version"} or type(obj["version"]) is not int:
        raise gate_app.GateAnswer(422, "invalid_body", fields=["client_request_id", "version"])
    with request.app.state.family.db.connection(label="tenants.gate.write") as conn:
        who = gate_app.resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            d = _one(conn, who, document_id)
            if not d["ask_read"]:
                raise gate_app.GateAnswer(409, "not_asked")
            if obj["version"] != int(d["version"]):
                raise gate_app.GateAnswer(409, "document_changed")
            return 200, {"ok": True, "id": d["id"], "version": int(d["version"]), "read_at": store.mark_read(conn, d, who.actor())}

        return gate_app.write_once(request, f"documents.read:{document_id}", obj, conn, who, do)
