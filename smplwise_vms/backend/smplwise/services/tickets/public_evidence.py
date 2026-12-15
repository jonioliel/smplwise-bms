"""EVIDENCE-LINK-2680 (docs/changes/EVIDENCE-LINK-2680.md): the recipient's side of a temporary evidence link, on the public listener.
services/evidence_links.py has the rules; the edge (public_http.ROUTES) has the kinds, the limits and the body caps. Added to public_app
through `PublicDeps.extra_routers`.

- `GET  /t/api/evidence`          before the code: the organisation's public name and logo and whether a code can be entered - nothing about the
                                  file. With the open device's session: the package (title, note, files, values, downloads left).
- `POST /t/api/evidence/open`     `{code, name}`: the access code (once) and the name the recipient states; answers the session value.
- `POST /t/api/evidence/start`    `{file}`: one download of one file of THIS package, by its number; answers the transfer.
- `POST /t/api/evidence/part`     `{transfer, part}`: one part (at most 4 MiB) as opaque bytes. The link, the session and the budget are checked in the
                                  database first, so a withdrawal stops a running download or video at its next part.
- `POST /t/api/evidence/receipt`  `{transfer, match}`: the page compared the whole file with the registered value.
- `POST /t/api/evidence/leave`    "finish on this device".

The token is in `X-Ticket-Token`, the session in `X-Ticket-Session`: no cookie, nothing in a URL, and no cross-site page can set them. A link that is
unknown, expired, withdrawn or switched off is the uniform 404 on every route. `Range` never reaches this code (the edge drops it), and every
part is a POST: no cache keeps one. Nothing here logs a token, a code, a session, a name or an address."""
from __future__ import annotations

import datetime as dt
import logging
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any, Callable

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from ...db import Database
from .. import evidence_links as E
from .. import evidence_package as pkg
from ..timeutil import site_zone_name
from . import links
from .public_app import PublicError, public_request, read_json
from .public_documents import CDN_NO_STORE, page_brand

log = logging.getLogger("smplwise.tickets.public.evidence")
UTC = dt.timezone.utc
ROUTE = "/t/api/evidence"
OPEN_ROUTE, START_ROUTE, PART_ROUTE = ROUTE + "/open", ROUTE + "/start", ROUTE + "/part"
RECEIPT_ROUTE, LEAVE_ROUTE = ROUTE + "/receipt", ROUTE + "/leave"
PARTS_AT_ONCE = 4  # parts in progress on the whole listener (16 requests at once): other visitors' pages always have room
PART_LEASE_S = 450.0  # longer than any connection of the listener may live (public_server): a place nobody gave back returns by itself
NO_STORE = {"Cache-Control": "no-store", **CDN_NO_STORE}
ID = r"^[0-9a-f]{32}$"


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class OpenIn(_In):
    code: str = Field(min_length=E.CODE_LEN, max_length=E.CODE_LEN, pattern=r"^[0-9]+$")
    name: str = Field(min_length=2, max_length=200)


class StartIn(_In):
    file: int = Field(ge=0, le=500)


class PartIn(_In):
    transfer: str = Field(pattern=ID)
    part: int = Field(ge=0, le=100_000)


class ReceiptIn(_In):
    transfer: str = Field(pattern=ID)
    match: bool


class Places:
    """The places for parts in progress. A place is a lease: one that was never given back (a request cancelled at the wrong moment) returns
    after PART_LEASE_S, so the parts can never be locked out for good."""

    def __init__(self, size: int, lease_s: float = PART_LEASE_S, clock: Callable[[], float] = time.monotonic) -> None:
        self.size, self.lease_s, self.clock = size, lease_s, clock
        self._held: dict[object, float] = {}
        self._lock = threading.Lock()

    def take(self) -> Callable[[], None] | None:
        """Take one place; the answer gives it back (any number of calls). None = all are taken."""
        now, mark = self.clock(), object()
        with self._lock:
            for k in [k for k, at in self._held.items() if now - at > self.lease_s]:
                del self._held[k]
            if len(self._held) >= self.size:
                return None
            self._held[mark] = now

        def give_back() -> None:
            with self._lock:
                self._held.pop(mark, None)

        return give_back


class PartResponse(Response):
    """The bytes of one part; the part's place is given back only when the answer was sent to its end (or the client went away)."""

    def __init__(self, content: bytes, release: Callable[[], None]) -> None:
        super().__init__(content, media_type="application/octet-stream", headers={"X-Content-Type-Options": "nosniff", **NO_STORE, "Cache-Control": "private, no-store"})
        self._release = release

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        try:
            await super().__call__(scope, receive, send)
        finally:
            self._release()


# The device word in the sender's log and in the audit details: only these browser and system words (services/ha_user_auth.agent_family);
# anything else a client sends is one fixed word, so no outside text reaches the log and one network has few device keys.
BROWSERS = frozenset({"Edge", "Samsung Internet", "Opera", "Firefox", "Chrome", "Safari"})
SYSTEMS = frozenset({"iOS", "Android", "Windows", "macOS", "Linux"})
OTHER_DEVICE = "other"


def device_word(user_agent: str | None) -> str:
    """`Chrome · Android`, `Safari`, `Linux` - or `other` for every User-Agent whose browser and system are not known words."""
    family = links.ua_family(user_agent)
    words = family.split(" · ") if family else []
    if len(words) == 2 and words[0] in BROWSERS and words[1] in SYSTEMS:
        return family
    if len(words) == 1 and (words[0] in BROWSERS or words[0] in SYSTEMS):
        return family
    return OTHER_DEVICE


def _closed(r: dict[str, Any]) -> dict[str, Any]:
    """What a link gives away without its code: can a code be entered. Never what is behind it."""
    return {"state": {"used": "used", "blocked": "blocked"}.get(r["code_state"], "code")}


def _package(conn: sqlite3.Connection, r: dict[str, Any]) -> dict[str, Any]:
    top = int(r["max_downloads"])
    return {"state": "open", "title": r["title"], "message": r["message"], "name": r["session_name"], "created_at": r["created_at"], "expires_at": r["expires_at"],
            "zone": site_zone_name(conn), "sha256": r["sha256"], "key_id": r["sign_kid"],
            "files": [{"file": f["position"], "kind": f["kind"], "name": f["name"], "media_type": f["media_type"], "camera": f["camera_name"], "from_at": f["from_at"],
                       "to_at": f["to_at"], "size": f["size_bytes"], "sha256": f["sha256"], "left": max(0, top - int(f["downloads"]))}
                      for f in E.files(conn, r["id"])]}


def build_router(db: Database, *, clock: Callable[[], float] | None = None, data_dir: Path | None = None) -> APIRouter:
    r = APIRouter()
    store = Path(data_dir or ".")
    places = Places(PARTS_AT_ONCE)

    def now() -> dt.datetime:
        return dt.datetime.fromtimestamp(clock(), UTC) if clock is not None else dt.datetime.now(UTC)

    def token_hash(request: Request) -> str:
        pr = public_request(request)
        if pr.token_hash is None or pr.token_key is None:
            raise PublicError(404, "link_unavailable")
        return pr.token_hash

    def device(request: Request) -> dict[str, str]:
        """Which device: the browser and system family in words, and a keyed short digest of network + family - never the address itself."""
        from .keyring import KEYS

        pr = public_request(request)
        family = device_word(pr.user_agent)
        try:
            key = KEYS.current(create=False)[1]
        except Exception:  # noqa: BLE001 - no key: no live link either; the route answers 404 in a moment
            return {"device": family, "device_key": ""}
        return {"device": family, "device_key": links.client_key(key, pr.net, family)}

    def gone(request: Request) -> PublicError:
        public_request(request).cost.unknown()
        return PublicError(404, "link_unavailable")

    async def body_of(request: Request, model: type[BaseModel]) -> Any:
        """The body as `model`. A body that is refused costs the client network one failure unless its token is known good: no way out of a
        public route is free (code review V1)."""
        try:
            return await read_json(request, model)
        except Exception:
            public_request(request).cost.refused_early()
            raise

    async def write(work: Callable[[sqlite3.Connection], Any]) -> Any:
        """One short write transaction. `work` RETURNS what it found (None = no live link): an exception would roll its log rows back."""
        def run() -> Any:
            with db.connection(label="tickets.public.evidence") as conn:
                return work(conn)

        return await run_in_threadpool(run)

    async def for_session(request: Request, work: Callable[[sqlite3.Connection, dict[str, Any]], Any]) -> Any:
        """`work` on a live link whose open device is asking; else the uniform 404 (no link) or 403 `evidence_session` (another device)."""
        th, value = token_hash(request), public_request(request).session

        def run(conn: sqlite3.Connection) -> tuple[str, Any]:
            found = E.lookup(conn, th, now())
            if found is None:
                return "gone", None
            if not E.session_ok(found, value):
                return "session", found["id"]
            return "ok", (found["id"], work(conn, found))

        state, got = await write(run)
        if state == "gone":
            raise gone(request)
        cost = public_request(request).cost
        if state == "session":
            cost.proved(got)
            raise PublicError(403, "evidence_session")
        cost.proved(got[0])
        if got[1] is None:
            raise PublicError(404, "link_unavailable")  # no such file / transfer in this package: the same bytes as an unknown link
        return got[1]

    @r.get(ROUTE)
    async def look(request: Request) -> JSONResponse:
        th, value, dev = token_hash(request), public_request(request).session, device(request)

        def read() -> tuple[str, dict[str, Any], bool] | None:
            with db.connection(mode="read", label="tickets.public.evidence.read") as conn:
                found = E.lookup(conn, th, now())
                if found is None:
                    return None
                inside = E.session_ok(found, value)
                return found["id"], {**(_package(conn, found) if inside else _closed(found)), **page_brand(conn)}, inside

        got = await run_in_threadpool(read)
        if got is None:
            raise gone(request)
        link_id, body, inside = got
        public_request(request).cost.proved(link_id)
        if not inside:
            await write(lambda conn: E.event(conn, link_id, "opened", now(), **dev, once=True))
        return JSONResponse(body, headers=NO_STORE)

    @r.post(OPEN_ROUTE)
    async def unlock(request: Request) -> JSONResponse:
        th, dev = token_hash(request), device(request)
        body: OpenIn = await body_of(request, OpenIn)
        name = E.clean(body.name, E.NAME_MAX)
        if not 2 <= len(name) <= E.NAME_MAX:
            public_request(request).cost.refused_early()
            raise PublicError(422, "invalid", fields=[{"field": "name", "code": "length"}])  # before the code is looked at: it costs no attempt
        got = await write(lambda conn: E.unlock(conn, th, body.code, name, now=now(), **dev))
        if got is None:
            raise gone(request)
        public_request(request).cost.proved(got["link"]["id"])
        if got["result"] == "wrong":
            raise PublicError(403, "evidence_code_wrong", attempts_left=got["left"])
        if got["result"] != "ok":
            raise PublicError(409, f"evidence_code_{got['result']}")
        return JSONResponse({"session": got["session"]}, headers=NO_STORE)

    @r.post(START_ROUTE)
    async def start(request: Request) -> JSONResponse:
        token_hash(request)
        body: StartIn = await body_of(request, StartIn)
        family = device(request)["device"]
        got = await for_session(request, lambda conn, link: E.start_transfer(conn, link, body.file, device=family, now=now()))
        if got["result"] != "ok":
            raise PublicError(409, "evidence_downloads_used")
        return JSONResponse({k: v for k, v in got.items() if k != "result"}, headers=NO_STORE)

    @r.post(PART_ROUTE)
    async def part(request: Request) -> Response:
        token_hash(request)
        body: PartIn = await body_of(request, PartIn)
        give_back = places.take()
        if give_back is None:
            raise PublicError(429, "busy", retry_after_s=1)
        handed_over = False
        try:
            def take(conn: sqlite3.Connection, link: dict[str, Any]) -> dict[str, Any] | None:
                got = E.take_part(conn, link, body.transfer, body.part, now())
                return {**got, "link": link["id"]} if got is not None else None

            got = await for_session(request, take)
            if got["result"] != "ok":
                raise PublicError(409, "evidence_transfer_spent")
            data = await run_in_threadpool(pkg.read_slice, store, got["link"], got["offset"], got["length"], got["total"])
            if data is None:
                log.error("an evidence package is missing or was changed on disk")  # no id, no path
                raise PublicError(404, "link_unavailable")
            answer = PartResponse(data, give_back)
            handed_over = True
            return answer
        finally:
            if not handed_over:
                give_back()

    @r.post(RECEIPT_ROUTE)
    async def receipt(request: Request) -> JSONResponse:
        token_hash(request)
        body: ReceiptIn = await body_of(request, ReceiptIn)
        got = await for_session(request, lambda conn, link: E.receipt(conn, link, body.transfer, body.match, now()))
        return JSONResponse({"recorded": got}, headers=NO_STORE)

    @r.post(LEAVE_ROUTE)
    async def leave(request: Request) -> JSONResponse:
        th, value, dev = token_hash(request), public_request(request).session, device(request)
        await body_of(request, _In)
        got = await write(lambda conn: E.leave(conn, th, value, now=now(), **dev))
        if got is None:
            raise gone(request)
        public_request(request).cost.proved(got["id"])
        return JSONResponse({"left": True}, headers=NO_STORE)

    return r
