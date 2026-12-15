"""TENANTS-LINK-2690: the app's routes on the residents' gate - the release offer, the package file, and the installed app's update check
(docs/changes/CR-TENANTS-2690.md 8.2, 10.3, 10.4; docs/security/TENANTS_RESIDENT_GATE.md section 9, T15, T16).

A gate router (services/tenants/registry.GATE_ROUTER_MODULES names this module; gate_app mounts it under the family root `/r`):

| Route (public: `/<gate prefix>/...`) | Kind | Needs | Answer |
|---|---|---|---|
| `GET /api/app/release` | page (+ the link-read limits, below) | a live building link (`X-Gate-Building`) | the offer, or `{"available": false}` |
| `GET /api/app/update` | read | a gate session (the installed app) | the offer with `update_available` and the oldest version allowed |
| `POST /api/app/seen` | write | a gate session | `{version_code, version_name, client_request_id}` -> `{update_available}`; stored per device |
| `GET /app/file/{ticket}` | download (6 an hour per network) | a file address from one of the offers above | the package |

The offer is `{available, version_code, version_name, size, sha256, filename, file}` - only when services/tenants/app_release.py
passes every check of the package (sidecar, residents' application id, release signature, hash). The public answer never says why a
package is not offered. `file` is `/<gate prefix>/app/file/<ticket>`: a random value made for this offer (30 minutes, kept in memory
only, bound to the building link - or to the device for the installed app - and to the package's SHA-256). So the address a browser
follows for the download carries neither the building link (T15: never in a path or a query) nor any id of a building, a unit or a
card; replacing the link, ending the device or changing the package ends it at once.

The download page itself is the residents' page shell at `/d` (gate_app; row PAGE's bundle runs src/resident/download-page.ts there)."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import threading
import weakref
from dataclasses import dataclass
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import Response

from . import app_release, gate_crypto, gate_links, gate_session
from . import settings_doc as sd
from .gate_app import GateAnswer, resident, write_once

TICKET_TTL_S = 30 * 60
TICKETS_MAX = 5000
_VERSION_NAME = re.compile(r"^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$")
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")

router = APIRouter()
router.gate_rules = {  # type: ignore[attr-defined]
    ("GET", "/api/app/release"): {"kind": "page"},
    ("GET", "/api/app/update"): {"kind": "read"},
    ("POST", "/api/app/seen"): {"kind": "write", "body": "json", "max_body": 512},
    ("GET", "/app/file/{ticket}"): {"kind": "download"},
}


@dataclass(frozen=True)
class _Ticket:
    kind: str  # link | device
    building_id: str
    link_hash: str
    device_id: str
    sha256: str
    expires: float


class TicketBook:
    """The file addresses handed out by one gate family (in memory: a restart ends them, the page asks for a new offer)."""

    def __init__(self, clock: Any) -> None:
        self.clock = clock
        self._lock = threading.Lock()
        self._items: dict[str, _Ticket] = {}

    def issue(self, t: _Ticket) -> str:
        value = secrets.token_urlsafe(24)
        now = self.clock()
        with self._lock:
            if len(self._items) >= TICKETS_MAX:
                for k in [k for k, v in self._items.items() if v.expires <= now]:
                    del self._items[k]
                while len(self._items) >= TICKETS_MAX:
                    del self._items[next(iter(self._items))]
            self._items[gate_crypto.sha(value)] = t
        return value

    def get(self, value: str) -> _Ticket | None:
        with self._lock:
            t = self._items.get(gate_crypto.sha(value))
        if t is None or t.expires <= self.clock():
            return None
        return t


_BOOKS: "weakref.WeakKeyDictionary[Any, TicketBook]" = weakref.WeakKeyDictionary()
_BOOKS_LOCK = threading.Lock()


def _book(fam: Any) -> TicketBook:
    with _BOOKS_LOCK:
        book = _BOOKS.get(fam)
        if book is None:
            book = _BOOKS[fam] = TicketBook(fam.clock)
        return book


def _live(conn: Any) -> bool:
    sw = sd.switches(conn)
    return bool(sw["enabled"] and sw["gate_enabled"])


def _offer(fam: Any, release: app_release.Release, ticket: _Ticket) -> dict[str, Any]:
    value = _book(fam).issue(ticket)
    return {"available": True, **release.offer(), "filename": release.filename, "file": f"/{fam.switch.prefix}/app/file/{value}"}


# ---------------------------------------------------------------- the download page's offer (a building link)

@router.get("/api/app/release")
def app_release_offer(request: Request) -> Response:
    fam, ctx = request.app.state.family, request.scope["gate"]
    wait = fam.gate.admit("link_read", [("link_read_net", ctx.net), ("link_read_all", "*")], also_over=[("unknown_link_net", ctx.net)])
    if wait:
        raise GateAnswer(429, "rate_limited", retry_after_s=wait)
    key = fam.key()
    with fam.db.connection(mode="read", label="tenants.gate.release") as conn:
        building = gate_links.resolve(conn, key, ctx.link) if _live(conn) else None
    if building is None:
        ctx.failure = "unknown_link"
        raise GateAnswer(404, "not_found")
    release = app_release.load(app_release.downloads_dir())
    if release is None:
        return _json({"available": False})
    ticket = _Ticket("link", building["id"], gate_crypto.sha(ctx.link), "", release.sha256, fam.clock() + TICKET_TTL_S)
    return _json(_offer(fam, release, ticket))


# ---------------------------------------------------------------- the installed app (a gate session)

def _min_version(conn: Any) -> int:
    return int(sd.effective(conn, "app.min_version") or 0)


@router.get("/api/app/update")
def app_update(request: Request) -> Response:
    fam = request.app.state.family
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = resident(request, conn)
        minimum = _min_version(conn)
        seen = conn.execute("SELECT version_code FROM tenant_app_seen WHERE device_id = ?", (who.device_id,)).fetchone()
    release = app_release.load(app_release.downloads_dir())
    if release is None:
        return _json({"available": False, "min_version": minimum})
    ticket = _Ticket("device", "", "", who.device_id, release.sha256, fam.clock() + TICKET_TTL_S)
    out = _offer(fam, release, ticket)
    out["min_version"] = minimum
    out["update_available"] = bool(seen and release.version_code > int(seen[0]))
    return _json(out)


@router.post("/api/app/seen")
def app_seen(request: Request) -> Response:
    fam, ctx = request.app.state.family, request.scope["gate"]
    try:
        obj = json.loads(ctx.body.decode("utf-8")) if ctx.body else None
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) != {"version_code", "version_name", "client_request_id"}:
        raise GateAnswer(422, "invalid_body")
    code, name = obj["version_code"], obj["version_name"]
    if isinstance(code, bool) or not isinstance(code, int) or not 0 < code <= 2_100_000_000:
        raise GateAnswer(422, "invalid", fields=["version_code"])
    if not isinstance(name, str) or not _VERSION_NAME.fullmatch(name):
        raise GateAnswer(422, "invalid", fields=["version_name"])
    if not isinstance(obj["client_request_id"], str) or not _REQUEST_ID.match(obj["client_request_id"]):
        raise GateAnswer(422, "invalid_body", fields=["client_request_id"])
    release = app_release.load(app_release.downloads_dir())
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            from ...db import now_iso

            conn.execute("INSERT INTO tenant_app_seen(device_id, version_code, version_name, seen_at) VALUES (?, ?, ?, ?) "
                         "ON CONFLICT(device_id) DO UPDATE SET version_code = excluded.version_code, version_name = excluded.version_name, "
                         "seen_at = excluded.seen_at", (who.device_id, code, name, now_iso()))
            conn.execute("UPDATE tenant_devices SET app_version = ? WHERE id = ?", (name[:20], who.device_id))
            return 200, {"update_available": bool(release is not None and release.version_code > code)}

        return write_once(request, "app.seen", obj, conn, who, do)


# ---------------------------------------------------------------- the package file

@router.get("/app/file/{ticket}")
def app_file(request: Request, ticket: str) -> Response:
    fam = request.app.state.family
    t = _book(fam).get(ticket)
    if t is None:
        raise GateAnswer(404, "not_found")
    key = fam.key()
    with fam.db.connection(mode="read", label="tenants.gate.file") as conn:
        if not _live(conn):
            raise GateAnswer(404, "not_found")
        if t.kind == "link":
            ok = conn.execute("SELECT 1 FROM tenant_building_links WHERE building_id = ? AND link_hash = ? AND key_id = ?",
                              (t.building_id, t.link_hash, gate_crypto.key_id(key))).fetchone() is not None
        else:
            ok = gate_session.authenticate(conn, key, t.device_id) is not None
    if not ok:
        raise GateAnswer(404, "not_found")
    release = app_release.load(app_release.downloads_dir())
    if release is None or release.sha256 != t.sha256:
        raise GateAnswer(404, "not_found")
    try:
        body = release.path.read_bytes()
    except OSError as exc:
        raise GateAnswer(404, "not_found") from exc
    if len(body) != release.size or hashlib.sha256(body).hexdigest() != t.sha256:
        raise GateAnswer(404, "not_found")  # the file changed under its checked sidecar: the next offer re-checks it
    return Response(body, status_code=200, media_type=app_release.MIME, headers={"cache-control": "no-store"})


def _json(obj: dict[str, Any]) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=200, media_type="application/json")
