"""TENANTS-LINK-2690: the app's routes on the residents' gate - the release offer, the package file, and the installed app's update check
(docs/changes/CR-TENANTS-2690.md 8.2, 10.3, 10.4; docs/security/TENANTS_RESIDENT_GATE.md section 9, T15, T16).

A gate router (services/tenants/registry.GATE_ROUTER_MODULES names this module; gate_app mounts it under the family root `/r`):

| Route (public: `/<gate prefix>/...`) | Kind | Needs | Answer |
|---|---|---|---|
| `GET /api/app/release` | page (+ the link-read limits, below) | a live building link (`X-Gate-Building`) | the offer, or `{"available": false}` |
| `GET /api/app/update` | read | a gate session (the installed app) | the offer with `update_available` and the oldest version allowed |
| `POST /api/app/seen` | write | a gate session | `{version_code, version_name, client_request_id}` -> `{update_available}`; stored per device |
| `GET /app/file/{ticket}` | download (the edge's minute window; the hour budget when the file leaves, below) | a file address from one of the offers above | the package, streamed; `Range` resumes it |

The offer is `{available, version_code, version_name, size, sha256, filename, file}` - only when services/tenants/app_release.py
passes every check of the package (sidecar, residents' application id, release signature, hash). The public answer never says why a
package is not offered. `file` is `/<gate prefix>/app/file/<ticket>`: a random value made for this offer (30 minutes, kept in memory
only, bound to the building link - or to the device for the installed app - and to the package's SHA-256). So the address a browser
follows for the download carries neither the building link (T15: never in a path or a query) nor any id of a building, a unit or a
card; replacing the link, ending the device or changing the package ends it at once.

The budget fits a send to a whole building (security review 2026-12-15, M4, L4; the review of the fixes 2026-12-16, N1-N8; its
round-2 review, L1-L7):

* A file address serves `FETCHES_PER_TICKET` downloads delivered to the END of the file; a download that was cut, a resumed part that
  stops short, and a "slow down" answer use up none of them (N3, N6). It serves at most `OPENS_PER_TICKET` started downloads in all,
  and at most `BYTES_PER_TICKET` times the file's size in bytes sent - what a cut download did not send is given back (L4).
* A request with a `Range` (one byte range) resumes a download on the same address: 206 with `content-range`; every answer says
  `accept-ranges: bytes` and carries the package's SHA-256 as its `etag` (an `if-range` with another value gets the whole file) (N3).
* Every request of the file route pays, at the gate's edge, the one-minute window every page and unmatched path pays
  (gate_limits' `static_net`): a made-up address, a range past the end or a "slow down" answer is told to slow down like a scan (L1).
  The network's hour budget (`download_net`) is read by the edge without counting, and counted only when the answer streams the file
  (200 or 206): none of those opens an hour-long series (N4, N6).
* At most `DOWNLOADS_AT_ONCE` packages leave at once, at most `DOWNLOADS_PER_NET` of them to one client network (an IPv4 /24, an IPv6
  /48) and at most `DOWNLOADS_PER_HOLDER` of them on one building link or one installed app (N2, L2). A slot is a lease given back on
  every way out: the end of the answer (sent in full, cut, the client gone - also before the first part - or an error), the answer
  object dropped without being sent, and, as the last backstop, its age past `DOWNLOAD_MAX_S` + `LEASE_GRACE_S` when the next download
  asks (N1).
* A download slower than `MIN_RATE_BPS` on average once `MIN_RATE_AFTER_S` have passed, or older than `DOWNLOAD_MAX_S` (inside the
  public listener's 420 seconds per connection: L6), is cut (the connection closes; the browser resumes it with a `Range`) (N2).
* One building link holds at most `TICKETS_PER_LINK` live addresses, one client network on it `TICKETS_PER_NET` (past that its own
  oldest go), one device `TICKETS_PER_DEVICE`. An address younger than `TICKET_KEEP_S` is never dropped to make room for another
  holder's: the offer is refused instead ("slow down"), so nobody can push out an address a resident is about to press (L4, N8).
* `HEAD` of a file address is the download page's question before it follows the address (RELEASE-2690-TRAIN, the lead's extension
  of the approved "slow down" change): the same checks as the download and whether a slot is free, answered 200 / 404 / 429 - and
  nothing is counted: no slot is taken, no open, delivery or byte of the address, and the edge only reads `download_net` (it counts
  that budget only when a GET streams the file). Like every request of the route it pays one `static_net` request.
* The package is hashed once per file identity (device, inode, size, change times: N7) and streamed from the same open handle in
  `CHUNK` parts, so a download never holds the whole file in memory, and the bytes served are the bytes checked.

The download page itself is the residents' page shell at `/d` (gate_app; row PAGE's bundle runs src/resident/download-page.ts there)."""
from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import json
import os
import re
import secrets
import threading
import weakref
from dataclasses import dataclass
from typing import Any, Callable, Iterator

from fastapi import APIRouter, Request
from fastapi.responses import Response, StreamingResponse

from . import app_release, gate_crypto, gate_links, gate_session
from . import settings_doc as sd
from .gate_app import GateAnswer, resident, write_once
from ...test_reset import register_reset

TICKET_TTL_S = 30 * 60
TICKET_KEEP_S = 120  # an address younger than this is never dropped to make room for another holder's: the offer is refused (N8)
TICKETS_MAX = 5000
TICKETS_PER_LINK = 400  # live file addresses per building link: the residents of one building share it (L4)
TICKETS_PER_NET = 40  # of them held by one client network: past it, that network's own oldest go (N8)
TICKETS_PER_DEVICE = 10  # live file addresses per installed app (L4)
FETCHES_PER_TICKET = 3  # downloads delivered to the end of the file on one address (M4; a cut or partial one is not counted: N3)
OPENS_PER_TICKET = 12  # downloads started on one address in all, resumed parts included (N3)
BYTES_PER_TICKET = FETCHES_PER_TICKET + 1  # bytes sent on one address, in file sizes: its deliveries and one file of cut parts (L4)
DOWNLOADS_AT_ONCE = 6  # packages leaving at once in this listener (M4, L2: the gate has 12 request slots in all; a waiting stream holds no thread)
DOWNLOADS_PER_NET = 2  # of them to one client network: an IPv4 /24, an IPv6 /48 (N2, L2)
DOWNLOADS_PER_HOLDER = 2  # of them on one building link or one installed app: one leaked link never blocks the other buildings (L2)
DOWNLOAD_BUSY_S = 20
DOWNLOAD_MAX_S = 400.0  # one download's whole time (N2), inside the listener's 300 + 120 s per connection (L6); then a Range resumes it (N3)
MIN_RATE_AFTER_S = 10.0  # once this much of a download has passed, it must average at least MIN_RATE_BPS (N2)
MIN_RATE_BPS = 16 * 1024
LEASE_GRACE_S = 60.0  # a slot older than DOWNLOAD_MAX_S + this was given back by no way out: the next download takes it back (N1)
CHUNK = 256 * 1024
_VERSION_NAME = re.compile(r"^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$")
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")

router = APIRouter()
router.gate_rules = {  # type: ignore[attr-defined]
    ("GET", "/api/app/release"): {"kind": "page"},
    ("GET", "/api/app/update"): {"kind": "read"},
    ("POST", "/api/app/seen"): {"kind": "write", "body": "json", "max_body": 512},
    ("GET", "/app/file/{ticket}"): {"kind": "download"},
    ("HEAD", "/app/file/{ticket}"): {"kind": "download", "body": "none"},  # RELEASE-2690-TRAIN: the page's probe, counts nothing
}
_RANGE = re.compile(r"bytes=(\d{0,15})-(\d{0,15})")


@dataclass(frozen=True)
class _Ticket:
    kind: str  # link | device
    building_id: str
    link_hash: str
    device_id: str
    sha256: str
    expires: float
    net: str = ""  # the client network the offer went to (a building link's share per holder: N8)
    size: int = 0  # the package's size in bytes (the address's byte cap: L4)


def _holder(t: _Ticket) -> str:
    """Who an address was given to: the building link or the installed app."""
    return f"{t.kind}:{t.link_hash or t.device_id}"


class Full(Exception):
    """No address can be given now without pushing out one younger than TICKET_KEEP_S: "slow down" for `wait_s` seconds (N8)."""

    def __init__(self, wait_s: int) -> None:
        super().__init__("full")
        self.wait_s = wait_s


class TicketBook:
    """The file addresses handed out by one gate family (in memory: a restart ends them, the page asks for a new offer)."""

    def __init__(self, clock: Any) -> None:
        self.clock = clock
        self._lock = threading.Lock()
        self._items: dict[str, _Ticket] = {}
        self._born: dict[str, float] = {}
        self._opens: dict[str, int] = {}
        self._delivered: dict[str, int] = {}
        self._sent: dict[str, int] = {}

    def _drop(self, key: str) -> None:
        for table in (self._items, self._born, self._opens, self._delivered, self._sent):
            table.pop(key, None)

    def _make_room(self, oldest_first: list[str], now: float) -> None:
        """Drop the oldest of `oldest_first` - never one younger than TICKET_KEEP_S (then Full)."""
        age = now - self._born.get(oldest_first[0], now)
        if age < TICKET_KEEP_S:
            raise Full(max(1, int(TICKET_KEEP_S - age + 0.999)))
        self._drop(oldest_first[0])

    def issue(self, t: _Ticket) -> str:
        """A new address for `t`; raises Full when a place could only be made by dropping a young address of another holder."""
        value = secrets.token_urlsafe(24)
        now = self.clock()
        holder = _holder(t)
        with self._lock:
            for k in [k for k, v in self._items.items() if v.expires <= now]:
                self._drop(k)
            mine = [k for k, v in self._items.items() if _holder(v) == holder]  # oldest first (insertion order)
            if t.kind == "device":
                for k in mine[:max(0, len(mine) - TICKETS_PER_DEVICE + 1)]:
                    self._drop(k)  # the device's own oldest
            else:
                own = [k for k in mine if self._items[k].net == t.net]
                for k in own[:max(0, len(own) - TICKETS_PER_NET + 1)]:
                    self._drop(k)  # this network's own oldest (N8)
                mine = [k for k in mine if k in self._items]
                if len(mine) >= TICKETS_PER_LINK:
                    self._make_room(mine, now)
            if len(self._items) >= TICKETS_MAX:
                self._make_room(list(self._items), now)
            key = gate_crypto.sha(value)
            self._items[key] = t
            self._born[key] = now
        return value

    def _usable(self, key: str) -> _Ticket | None:
        t = self._items.get(key)
        if t is None or t.expires <= self.clock():
            return None
        if self._delivered.get(key, 0) >= FETCHES_PER_TICKET or self._opens.get(key, 0) >= OPENS_PER_TICKET:
            return None
        if key in self._sent and self._sent[key] >= BYTES_PER_TICKET * t.size:
            return None
        return t

    def get(self, value: str) -> _Ticket | None:
        """The live ticket of an address that is not used up, or None - nothing is counted (N6)."""
        with self._lock:
            return self._usable(gate_crypto.sha(value))

    def open(self, value: str, length: int) -> bool:
        """Count one started download of `length` bytes (after every check passed and a slot was taken); False when the address is used
        up by now or these bytes would pass its byte cap (L4). They count as sent until `unsent` gives back what was not."""
        key = gate_crypto.sha(value)
        with self._lock:
            t = self._usable(key)
            if t is None or self._sent.get(key, 0) + length > BYTES_PER_TICKET * t.size:
                return False
            self._opens[key] = self._opens.get(key, 0) + 1
            self._sent[key] = self._sent.get(key, 0) + length
            return True

    def unsent(self, value: str, n: int) -> None:
        """Give back the `n` bytes of a started download that never left (it was cut, or the client went away)."""
        key = gate_crypto.sha(value)
        with self._lock:
            if key in self._sent:
                self._sent[key] = max(0, self._sent[key] - n)

    def delivered(self, value: str) -> None:
        """Count one download delivered to the end of the file (N3)."""
        key = gate_crypto.sha(value)
        with self._lock:
            if key in self._items:
                self._delivered[key] = self._delivered.get(key, 0) + 1


def _share_key(net: str) -> str:
    """The network a download slot is counted by: the client network as the listener keys it (an IPv4 /24), an IPv6 one by its /48 -
    one host with a /48 has 65,536 /64s (L2; the gate's reading pool keys it the same way)."""
    try:
        n = ipaddress.ip_network(net, strict=False)
    except ValueError:
        return net
    return str(n.supernet(new_prefix=48)) if n.version == 6 and n.prefixlen > 48 else net


class _Lease:
    """One download slot: `release()` gives it back, once, whoever calls it first (N1)."""

    __slots__ = ("_slots", "net", "holder", "since", "__weakref__")

    def __init__(self, slots: "_Downloads", net: str, holder: str, since: float) -> None:
        self._slots, self.net, self.holder, self.since = slots, net, holder, since

    def release(self) -> None:
        self._slots._leave(self)  # noqa: SLF001


class _Downloads:
    """The packages leaving now (one listener): at most DOWNLOADS_AT_ONCE, DOWNLOADS_PER_NET of them to one network (N2) and
    DOWNLOADS_PER_HOLDER of them on one building link or installed app (L2)."""

    def __init__(self, clock: Callable[[], float]) -> None:
        self.clock = clock
        self._lock = threading.Lock()
        self._leases: set[_Lease] = set()

    @property
    def now(self) -> int:
        with self._lock:
            return len(self._leases)

    def _full(self, share: str, holder: str, now: float) -> bool:
        """Under the lock: no slot for `share` / `holder` now (expired leases dropped first)."""
        for lease in [x for x in self._leases if now - x.since > DOWNLOAD_MAX_S + LEASE_GRACE_S]:
            self._leases.discard(lease)  # no way out gave it back: the last backstop (N1)
        return (len(self._leases) >= DOWNLOADS_AT_ONCE or sum(1 for x in self._leases if x.net == share) >= DOWNLOADS_PER_NET
                or sum(1 for x in self._leases if x.holder == holder) >= DOWNLOADS_PER_HOLDER)

    def enter(self, net: str, holder: str) -> _Lease | None:
        """A slot for one download to the client network `net` on an address of `holder` (_holder), or None: "slow down"."""
        now = self.clock()
        share = _share_key(net)
        with self._lock:
            if self._full(share, holder, now):
                return None
            lease = _Lease(self, share, holder, now)
            self._leases.add(lease)
            return lease

    def free(self, net: str, holder: str) -> bool:
        """Whether `enter` would give a slot now - the page's probe (HEAD), which takes none (RELEASE-2690-TRAIN)."""
        now = self.clock()
        with self._lock:
            return not self._full(_share_key(net), holder, now)

    def _leave(self, lease: _Lease) -> None:
        with self._lock:
            self._leases.discard(lease)


_BOOKS: "weakref.WeakKeyDictionary[Any, TicketBook]" = weakref.WeakKeyDictionary()
_BOOKS_LOCK = threading.Lock()


_DOWNLOADS: "weakref.WeakKeyDictionary[Any, _Downloads]" = weakref.WeakKeyDictionary()


def _book(fam: Any) -> TicketBook:
    with _BOOKS_LOCK:
        book = _BOOKS.get(fam)
        if book is None:
            book = _BOOKS[fam] = TicketBook(fam.clock)
        return book


def _downloads(fam: Any) -> _Downloads:
    with _BOOKS_LOCK:
        d = _DOWNLOADS.get(fam)
        if d is None:
            d = _DOWNLOADS[fam] = _Downloads(fam.clock)
        return d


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
    ticket = _Ticket("link", building["id"], gate_crypto.sha(ctx.link), "", release.sha256, fam.clock() + TICKET_TTL_S, net=ctx.net,
                     size=release.size)
    try:
        return _json(_offer(fam, release, ticket))
    except Full as e:
        return _slow_down(e.wait_s)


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
    ticket = _Ticket("device", "", "", who.device_id, release.sha256, fam.clock() + TICKET_TTL_S, size=release.size)
    try:
        out = _offer(fam, release, ticket)
    except Full as e:
        return _slow_down(e.wait_s)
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

_DIGESTS_LOCK = threading.Lock()
_DIGESTS: dict[tuple[int, ...], str] = {}  # file identity -> SHA-256 (N7); a handful of entries at most


def _reset_digests() -> None:
    with _DIGESTS_LOCK:
        _DIGESTS.clear()


register_reset(__name__, ("_DIGESTS",), _reset_digests)


def _hash_file(fh: Any) -> str:
    digest = hashlib.sha256()
    fh.seek(0)
    for part in iter(lambda: fh.read(CHUNK), b""):
        digest.update(part)
    return digest.hexdigest()


def _digest(fh: Any, st: os.stat_result) -> str:
    """The SHA-256 of the open package, hashed once per file identity: device, inode, size and both change times in nanoseconds (N7).
    A file replaced or rewritten has another identity and is hashed again."""
    ident = (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns)
    with _DIGESTS_LOCK:
        known = _DIGESTS.get(ident)
    if known is None:
        known = _hash_file(fh)
        with _DIGESTS_LOCK:
            if len(_DIGESTS) >= 8:
                _DIGESTS.clear()
            _DIGESTS[ident] = known
    return known


def _span(request: Request, size: int, etag: str) -> tuple[int, int] | None:
    """The byte range asked for (first, last), or None for the whole file: no `Range`, an `if-range` with another value, anything but
    one byte range (RFC 9110 lets a server answer those with the whole file). Raises _Unsatisfiable for a range past the end."""
    values = request.headers.getlist("range")
    if len(values) != 1:
        return None
    if_range = request.headers.getlist("if-range")
    if if_range and (len(if_range) != 1 or if_range[0].strip() != etag):
        return None
    m = _RANGE.fullmatch(values[0].strip())
    if m is None or (m[1] == "" and m[2] == ""):
        return None
    if m[1] == "":  # the last N bytes
        if int(m[2]) == 0:
            raise _Unsatisfiable()
        return max(0, size - int(m[2])), size - 1
    first = int(m[1])
    if first >= size:
        raise _Unsatisfiable()
    last = min(int(m[2]), size - 1) if m[2] else size - 1
    return (first, last) if last >= first else None


class _Unsatisfiable(Exception):
    pass


class _Cut(Exception):
    """The download is slower than the minimum rate or past its deadline (N2), or the file ended early: the stream stops."""


def _parts(fh: Any, first: int, last: int) -> Iterator[bytes]:
    """The bytes first..last of the open package in CHUNK parts (a module function: the answer and its generator form no cycle, so the
    answer is freed - and its slot given back - the moment nothing holds it)."""
    fh.seek(first)
    left = last - first + 1
    while left > 0:
        part = fh.read(min(CHUNK, left))
        if not part:
            raise _Cut("the file is shorter than its checked size")
        left -= len(part)
        yield part


def _finish(fh: Any, lease: _Lease, sent: list[int], length: int, on_unsent: Callable[[int], None] | None) -> None:
    try:
        fh.close()
    finally:
        lease.release()
        if on_unsent is not None and length > sent[0]:
            on_unsent(length - sent[0])  # the address's byte cap counts only what left (L4)


class _PackageStream(StreamingResponse):
    """The package (or one range of it), streamed. The slot and the file go back on EVERY way out (N1): the end of `__call__` (the whole
    answer sent, the stream cut, the client gone - also before the first part - or an error) and, for an answer that is never sent at
    all, its finaliser - which also gives the bytes that never left back to the address (`on_unsent`, L4). Each part must be taken by the
    client in time: by the minimum average rate once MIN_RATE_AFTER_S have passed, and within DOWNLOAD_MAX_S in all (N2) - else the
    stream stops and the connection closes."""

    def __init__(self, fh: Any, first: int, last: int, size: int, lease: _Lease, *, status_code: int, headers: dict[str, str],
                 on_delivered: Callable[[], None] | None = None, on_cut: Callable[[], None] | None = None,
                 on_unsent: Callable[[int], None] | None = None) -> None:
        super().__init__(_parts(fh, first, last), status_code=status_code, media_type=app_release.MIME, headers=headers)
        self._to_end = last == size - 1
        self._on_delivered = on_delivered
        self._on_cut = on_cut
        self._sent = [0]  # bytes handed on so far (shared with the finaliser; no reference to the answer itself)
        self._end = weakref.finalize(self, _finish, fh, lease, self._sent, last - first + 1, on_unsent)

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        loop = asyncio.get_running_loop()
        began = loop.time()
        taken = 0

        async def paced(message: dict[str, Any]) -> None:
            nonlocal taken
            if message["type"] != "http.response.body":
                await send(message)
                return
            n = len(message.get("body") or b"")
            due = min(began + DOWNLOAD_MAX_S, max(began + MIN_RATE_AFTER_S, began + (taken + n) / MIN_RATE_BPS))
            left = due - loop.time()
            if left <= 0:
                raise _Cut("slow")
            try:
                await asyncio.wait_for(send(message), left)
            except asyncio.TimeoutError:
                raise _Cut("slow") from None
            taken += n
            self._sent[0] = taken
            if not message.get("more_body") and self._to_end and self._on_delivered is not None:
                self._on_delivered()

        try:
            await super().__call__(scope, receive, paced)
        except _Cut:
            if self._on_cut is not None:
                self._on_cut()  # the answer stays unfinished: the listener closes the connection, the browser resumes with a Range
        finally:
            self._end()


def _slow_down(wait_s: int) -> Response:
    """429 with the wait in the header too (the page's anchor follows the file address as a plain download)."""
    return Response(json.dumps({"code": "rate_limited", "retry_after_s": int(wait_s)}).encode("utf-8"), status_code=429,
                    media_type="application/json", headers={"retry-after": str(int(wait_s))})


def _checked(fam: Any, book: TicketBook, ticket: str) -> tuple[_Ticket, app_release.Release]:
    """The address and the package it was offered for, or the uniform 404 - the checks a download and its probe share; nothing is
    counted here (N4, N6)."""
    t = book.get(ticket)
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
    return t, release


@router.head("/app/file/{ticket}")
def app_file_probe(request: Request, ticket: str) -> Response:
    """RELEASE-2690-TRAIN: the download page asks before it follows the address, so a "slow down" reads as a wait on the page and not
    as the browser's "download failed". 200 when the download would start now, 429 (with Retry-After) when no slot is free, else the
    uniform 404. It takes no slot and counts no open, delivery or byte of the address; the edge reads `download_net` without counting
    (it counts only when a GET streams the file)."""
    fam, ctx = request.app.state.family, request.scope["gate"]
    t, _release = _checked(fam, _book(fam), ticket)
    if not _downloads(fam).free(ctx.net, _holder(t)):
        return _slow_down(DOWNLOAD_BUSY_S)
    return Response(status_code=200, media_type="application/vnd.android.package-archive",
                    headers={"cache-control": "no-store", "accept-ranges": "bytes", "etag": f'"{t.sha256}"'})


@router.get("/app/file/{ticket}")
def app_file(request: Request, ticket: str) -> Response:
    fam, ctx = request.app.state.family, request.scope["gate"]
    book = _book(fam)
    t, release = _checked(fam, book, ticket)  # nothing is counted before every check passed (N4, N6)
    etag = f'"{t.sha256}"'
    try:
        span = _span(request, release.size, etag)
    except _Unsatisfiable:
        return Response(json.dumps({"code": "range_not_satisfiable"}).encode("utf-8"), status_code=416, media_type="application/json")
    first, last = span if span is not None else (0, release.size - 1)
    try:
        fh = open(release.path, "rb")  # noqa: SIM115 - handed to the streamed answer, which closes it on every way out
    except OSError as exc:
        raise GateAnswer(404, "not_found") from exc
    lease: _Lease | None = None
    try:
        st = os.fstat(fh.fileno())
        if st.st_size != release.size:
            raise GateAnswer(404, "not_found")
        lease = _downloads(fam).enter(ctx.net, _holder(t))
        if lease is None:  # "slow down": nothing of the address or of the network's budget is used (N6)
            fh.close()
            return _slow_down(DOWNLOAD_BUSY_S)
        if _digest(fh, st) != t.sha256:
            raise GateAnswer(404, "not_found")  # the file changed under its checked sidecar: the next offer re-checks it
        if not book.open(ticket, last - first + 1):
            raise GateAnswer(404, "not_found")
    except BaseException:
        if lease is not None:
            lease.release()
        fh.close()
        raise
    headers = {"cache-control": "no-store", "content-length": str(last - first + 1), "accept-ranges": "bytes", "etag": etag}
    if span is not None:
        headers["content-range"] = f"bytes {first}-{last}/{release.size}"
    return _PackageStream(fh, first, last, release.size, lease, status_code=206 if span is not None else 200, headers=headers,
                          on_delivered=lambda: book.delivered(ticket), on_cut=lambda: fam.gate.note("download_cut"),
                          on_unsent=lambda n: book.unsent(ticket, n))


def _json(obj: dict[str, Any]) -> Response:
    return Response(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), status_code=200, media_type="application/json")
