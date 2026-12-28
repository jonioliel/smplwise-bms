"""TENANTS-GATE-2690: the residents' gate - a second route family on the public listener (docs/security/TENANTS_RESIDENT_GATE.md; design
docs/changes/CR-TENANTS-2690.md section 8.2).

The listener of the public tickets pages (services/tickets/public_runtime.py) also carries this family, under its own path prefix
(setting `tenants.gate.prefix`, default `home`). `GateFamily.claims(scope)` takes a request only while Tenant Relations AND the gate are on
and the first path segment is the gate's prefix; every other request goes on to the tickets edge exactly as before (so while the gate is
off its paths answer the tickets edge's uniform 404, byte for byte). Inside the family:

1. a closed route table (`route_table()`): `/r/...` routes of this module and of the gate routers of the later rows
   (registry.gate_routers()); any other path, any query string, any method not in the table -> the uniform 404 (a scan pays the static
   budget). The prefix is mapped exactly like the tickets prefix (public_prefix.resolve_path: plain ASCII, no encoding tricks);
2. the request's shape before anything else: header count / size (431), both framings (400), a body only where the route takes one
   (413), JSON (or the route's multipart) only (415), the size cap; a route that reads or sets the browser's cookie (COOKIE_OUT)
   refuses a browser request of another origin by its fetch metadata, 403 `cross_site` (PUBLIC-ORIGIN-SPLIT-2730, review F1 L3);
3. the rate limits (gate_limits) BEFORE the body is read and before any database read - per network, per building link (its hash),
   per device (the in-memory session; the device inside a credential once the body is read), for the whole installation - and the
   body phase itself (`body_net` per network). A session route needs `X-Gate-Session` (never a cookie, never a query): unknown or
   expired -> 401 `session_required`, no body read, no database;
4. the body, in full and bounded, before any answer of the route (security review M3, delta review N1/N2): a JSON body has 3 s in all
   (2 s without a byte); at most two bodies of one network are read at once, one once half of the reading pool (16) is busy, and a
   request over a cap is answered 429 at once without being read. Reading a body holds no processing slot (12 in flight), so requests
   without a body are never kept out by bodies still arriving. A body that took over a second, or timed out (408), counts as slow for
   its network; a network with many slow bodies gets a shorter read deadline (1.5 s) - it loses time, it is never refused or locked, so
   a slow phone cannot lock out the other residents who share its network. Every body is at most 16 KiB, except an upload route's own
   declared cap (kind `photo`, at most UPLOAD_MAX), which applies only once the session is known; uploads have 30 s (5 s without a
   byte), at most two are read at once in all, and they are held by the device's photo window rather than by the slow-body rule
   (inquiries review M2, for row INBOX);
5. the request reaches the inner app with no Cookie header (only the gate's own cookie value, and only on the session exchange and
   sign-out) and no operator identity of any kind; an answer leaves with the listener's security headers (public_http.final_headers: no
   CORS, no cookies except the gate's own, `no-store`), and a 404 or 405 of the inner app is the uniform 404.

The browser's cookie (COOKIE-HOST-PREFIX-PUBLIC-2740): `__Host-arx_res` - Secure, HttpOnly, SameSite=Strict, Path=/, no Domain, so a
sibling hostname of the same site can neither plant nor shadow it. With Path=/ the browser sends it to every route of the hostname; only
COOKIE_IN reads it (by name: exactly one pair), every other route never sees the header, and it is never a session (X-Gate-Session is).
The former `__Secure-arx_res` (Path=/<prefix>/api/session) is still read when the new name is absent, until
cookie_names.LEGACY_READ_UNTIL: a successful exchange that carried it sets the new cookie and expires the legacy one at exactly that
path (a paired browser moves without a new pairing), and the sign-out expires both, each at its own path.

Nothing here reaches the operator's identity, sessions or routes (an import allow-list test holds it): a resident is never a user."""
from __future__ import annotations

import asyncio
import json
import logging
import mimetypes
import re
import threading
import traceback
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any, Callable, Sequence

from fastapi import FastAPI, Request
from fastapi.responses import Response

from ... import cookie_names
from ...db import get_setting, now_iso
from ..tickets.public_http import UNIFORM_404, final_headers, foreign_origin, is_json_type, payload
from ..tickets.public_log import LineBudget, PublicStats, log_gate_request
from ..tickets.public_prefix import RESERVED, resolve_path
from ..tickets.ratelimit import classify_client, forwarded_values
from . import activity, gate_card_units, gate_crypto, gate_devices, gate_links, gate_number_watch, gate_pairing, gate_session, registry
from . import settings_doc as sd
from .gate_limits import GateLimiter, GateLimits, join_key, join_problem, join_windows, net_key
from .gate_limits import share_key as _share_key_of
from .gate_privacy_data import NOTICE_VERSION  # TENANTS-PRIVACY-2690: the consent notice's version, stored with every answer
from .gate_unit_names import unit_names
from .model import FieldInvalid, normalise_phone

log = logging.getLogger("smplwise.tenants.gate")

COOKIE = cookie_names.GATE  # `__Host-arx_res` (COOKIE-HOST-PREFIX-PUBLIC-2740)
LEGACY_COOKIE = cookie_names.GATE_LEGACY  # `__Secure-arx_res` at /<prefix>/api/session: read and moved until cookie_names.LEGACY_READ_UNTIL
SESSION_HEADER = b"x-gate-session"
LINK_HEADER = b"x-gate-building"
REQUEST_LINES_PER_MINUTE = 60  # GATE-EDGE-VISIBILITY-2730: INFO / WARNING request lines at most per minute (as the tickets edge)
FAILURE_LINES_PER_MINUTE = 20  # ... and the failure line of a route that raises: a path that fails on every request cannot fill the log
# TENANTS-COMMITTEE-BUILDING-PICKER-2750: the building a committee member's phone picked. Read here, like the link, into the request's
# GateCtx (never passed on as a header); the committee routes check it against the session on every request (gate_committee._picked)
COMMITTEE_HEADER = b"x-gate-committee"
MAX_HEADERS = 64
MAX_HEAD_BYTES = 16 * 1024
JSON_MAX = 16 * 1024
DEADLINE_S = 3.0  # a JSON body (at most 16 KiB) in all (delta review N1: a short body has a short deadline)
IDLE_S = 2.0  # ... and without a byte
MULTIPART_DEADLINE_S = 30.0  # an upload (kind `photo`): read only for a known session - a phone's photo on a slow line
MULTIPART_IDLE_S = 5.0
UPLOAD_MIN_RATE = (5.0, 8 * 1024)  # ... and after its first 5 s an upload averages at least 8 KiB/s, else 408 (delta review 2, R3)
SLOW_BODY_S = 1.0  # a body that took longer counts as slow for its network (`slow_body_net`)
PENALTY_DEADLINE_S = 1.5  # the read deadline of a network with many slow bodies (N2: it loses time, nothing is refused)
PENALTY_IDLE_S = 1.0
# TENANTS-ANSWERS-A-2690 (owner Q57): the three waits are settings - `gate.request_ms`, `gate.slow_request_ms`, `gate.upload_s`. The
# constants above are their defaults: a setting scales the pair (the deadline and the idle wait) by its ratio to the default.
_REQUEST_MS_DEFAULT = int(sd.SCHEMA["gate.request_ms"].default)
_SLOW_MS_DEFAULT = int(sd.SCHEMA["gate.slow_request_ms"].default)
_UPLOAD_S_DEFAULT = int(sd.SCHEMA["gate.upload_s"].default)
MAX_IN_FLIGHT = 12  # requests being processed at once (a body is read before a slot is taken)
# the reading pools (delta review 2, R2/R3): a request whose device is known before the read (a session route's session, a browser
# exchange's cookie) reads its JSON body in a slot of that device, one at a time, so bodies without a session never keep a signed-in
# resident out; an upload (kind `photo`) reads in a pool of LARGE_READS_MAX, one per device; every other body (pairing, the app's
# exchange) in a shared pool of BODY_READS_MAX - a JSON body is at most 16 KiB, so 128 readers are 2 MiB at worst
BODY_READS_NET = 2  # bodies of one network read at once in the shared pool (one once half of it is busy); IPv6 is counted by /48 here
BODY_READS_MAX = 128  # bodies read at once in the shared pool
LARGE_READS_MAX = 4  # uploads read at once in all, one per device - uploads never take the JSON bodies' slots
# a gate route may declare its own body cap; above JSON_MAX (or a multipart body) only the explicit upload kind, never above
# UPLOAD_MAX, and such a body is read only once the session is known (inquiries review M2 - row INBOX's photo is 8 MiB + 16 KiB)
UPLOAD_KINDS = frozenset({"photo"})
UPLOAD_MAX = 8 * 1024 * 1024 + 64 * 1024
# one reserved list for the gate: the tickets listener's names and the gate's own (security review L4). The gate never claims such a
# prefix; refusing it when it is saved is CORE's settings page (merge note)
RESERVED_PREFIXES: frozenset[str] = frozenset(RESERVED | sd.GATE_PREFIX_RESERVED)
ASSET_MAX = 8 * 1024 * 1024
_SEG = "[A-Za-z0-9_-]{1,64}"
_FILE_SEG = "[A-Za-z0-9][A-Za-z0-9_.-]{0,127}"  # a file name: no slash, never starting with a dot
_ASSET = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,110}[-.][A-Za-z0-9_-]{8,}\.[a-z0-9]{1,8}$")
_REQUEST_ID = re.compile(r"^[A-Za-z0-9-]{8,64}$")
_VERSION = re.compile(r"^\d{1,4}(?:\.\d{1,4}){0,3}$")  # an app version, or nothing (L3)
SESSION_KINDS = frozenset({"read", "write", "photo"})
# a later row's gate router may also declare a public page (`page`, the static budget) or a package file (`download`, per network;
# row LINK) - never a pairing or an exchange route, which stay this module's own
ROUTER_KINDS = SESSION_KINDS | {"page", "download"}
COOKIE_IN = frozenset({"/r/api/session", "/r/api/signout"})
COOKIE_OUT = frozenset({"/r/api/pair/verify", "/r/api/session", "/r/api/signout"})


class GateAnswer(Exception):
    """Raised by a gate route (this module's or a later row's) for a refusal: status + code (+ fields). 404 is always the uniform one."""

    def __init__(self, status: int, code: str, **extra: Any) -> None:
        super().__init__(code)
        self.status, self.code, self.extra = status, code, extra


@dataclass(frozen=True)
class Rule:
    method: str
    template: str
    kind: str  # page | link_read | pair_start | pair_verify | exchange | read | write | photo
    body: str = "none"  # none | json | multipart
    max_body: int = 0
    regex: re.Pattern[str] = field(default=None, compare=False, repr=False)  # type: ignore[assignment]


@dataclass
class GateCtx:
    """What the edge learned about one request, for the route: never an operator identity."""

    net: str
    body: bytes = b""
    link: str | None = None
    committee: str | None = None  # X-Gate-Committee as sent: None without it, "" for more than one value (names no building)
    device_id: str | None = None
    session: str | None = None
    cookie: str | None = None
    cookie_legacy: bool = False  # the request carried the legacy cookie name (the answer expires it at its old path)
    set_cookies: list[str] = field(default_factory=list)
    failure: str | None = None


@dataclass
class Resident:
    """The resident behind a session, read from the database for this request: the device and the live cards of its number.
    `hidden` (TENANTS-PRIVACY-PHONE-SWAP-2730, review fix 2): {card id: the change} - the cards whose history before the change (the
    watch week after the management wrote a new number on them) this phone does not see; every gate route that reads a card's history
    filters by it (gate_number_watch.hidden / hidden_sql). The change is a `gate_number_watch.Cut`: its time and its order stamp
    (TENANTS-NUMBER-CHANGE-CLOCK-2750 - the rows of the change's own second)."""

    device: dict[str, Any]
    cards: list[dict[str, Any]]
    hidden: dict[str, gate_number_watch.Cut] = field(default_factory=dict)

    @property
    def device_id(self) -> str:
        return self.device["id"]

    @property
    def card_ids(self) -> list[str]:
        return [c["id"] for c in self.cards]

    def actor(self) -> activity.Actor:
        return activity.Actor("resident", self.device["id"])


# ---------------------------------------------------------------- the switch

@dataclass(frozen=True)
class Tuning:
    """TENANTS-ANSWERS-A-2690: the gate's settings, pushed with its switches (never read on a request) - the join limits per client
    network (Q5), the tracking table (Q55) and the request waits (Q57)."""
    join_10min: int = int(sd.SCHEMA["gate.join_per_10min"].default)
    join_day: int = int(sd.SCHEMA["gate.join_per_day"].default)
    tracking: int = int(sd.SCHEMA["gate.tracking_size"].default)
    when_full: str = str(sd.SCHEMA["gate.tracking_full"].default)
    request_ms: int = _REQUEST_MS_DEFAULT
    slow_ms: int = _SLOW_MS_DEFAULT
    upload_s: int = _UPLOAD_S_DEFAULT

    @classmethod
    def of(cls, values: dict[str, Any]) -> "Tuning":
        return cls(int(values["gate.join_per_10min"]), int(values["gate.join_per_day"]), int(values["gate.tracking_size"]),
                   str(values["gate.tracking_full"]), int(values["gate.request_ms"]), int(values["gate.slow_request_ms"]),
                   int(values["gate.upload_s"]))

    def page(self) -> dict[str, int]:
        """What the residents' page is told (it stops waiting a little after the gate does)."""
        return {"request_ms": self.request_ms, "slow_ms": self.slow_ms, "upload_ms": self.upload_s * 1000}


class GateSwitch:
    """The gate's switches, pushed (the janitor tick, the settings route, a test) - never read on a request. Off until the first
    successful refresh (fail closed); a failing read keeps the last value. Also pushes the gate's settings (`Tuning`) to
    `on_tuning` when they changed."""

    def __init__(self, db: Any) -> None:
        self.db = db
        self.on = False
        self.prefix = sd.SWITCH_DEFAULTS["gate_prefix"]
        self.browser = bool(sd.SWITCH_DEFAULTS["gate_browser"])
        self.tuning = Tuning()
        self.on_tuning: Callable[[Tuning], None] | None = None
        self._applied: Tuning | None = None
        self._lock = threading.Lock()

    def refresh(self) -> bool:
        try:
            with self.db.connection(mode="read", label="tenants.gate.switch") as conn:
                sw = sd.switches(conn)
                tuning = Tuning.of(sd.read(conn)["values"])
        except Exception:  # noqa: BLE001 - a database before the module's migrations, a busy moment: keep the last value
            log.debug("tenants gate switch was not refreshed", exc_info=True)
            return self.on
        with self._lock:
            self.on = bool(sw["enabled"] and sw["gate_enabled"])
            self.prefix = str(sw["gate_prefix"])
            self.browser = bool(sw["gate_browser"])
            self.tuning = tuning
            changed = tuning != self._applied
            self._applied = tuning
        if changed and self.on_tuning is not None:
            self.on_tuning(tuning)
        return self.on

    def set(self, on: bool) -> None:
        with self._lock:
            self.on = bool(on)


def wanted(db: Any) -> bool:
    """The gate wants the public listener: Tenant Relations and the gate are both on (read from the database)."""
    try:
        with db.connection(mode="read", label="tenants.gate.wanted") as conn:
            sw = sd.switches(conn)
    except Exception:  # noqa: BLE001 - a database before the module's migrations
        return False
    return bool(sw["enabled"] and sw["gate_enabled"])


def prefix_clash(prefix: str, tickets_prefix: str | None) -> str | None:
    """Why the gate cannot claim `prefix`: `reserved` (a name of the listener or the gate), `tickets` (the tickets family's prefix), or
    None (security review L4). The tickets family keeps its prefix and the reserved names."""
    if prefix in RESERVED_PREFIXES:
        return "reserved"
    return "tickets" if tickets_prefix and tickets_prefix == prefix else None


def listener_state(conn: Any, option_on: bool, listening: bool, tickets_prefix: str | None = None) -> str | None:
    """Why the residents' gate is (not) active, for the health report (security review L6): None while Tenant Relations is off;
    `open`; `conflict` (both on, but the gate's prefix is a reserved name or `tickets_prefix` - the gate answers nothing, L4; the
    caller reads the tickets prefix, so this module stays inside its import allow-list); `prefix_ignored` (both on, but the saved
    prefix cannot be used - a reserved name or a malformed value from an older database or a restore, which the settings page refuses
    since row CORE's fix - so the gate answers under the default prefix; settings_doc.switches() drops such a value); `listener_down`
    (both on, the listener is not running); `option_off` (the gate is on, the add-on option of the public listener is off - the gate
    stays closed); `gate_off` (the gate switch is off); `both_off`."""
    sw = sd.switches(conn)
    if not sw["enabled"]:
        return None
    gate_on = bool(sw["gate_enabled"])
    if gate_on and option_on:
        if prefix_clash(str(sw["gate_prefix"]), tickets_prefix):
            return "conflict"
        saved = get_setting(conn, sd.SWITCH_KEYS["gate_prefix"])
        if saved not in (None, "") and saved != sw["gate_prefix"]:
            return "prefix_ignored"
        return "open" if listening else "listener_down"
    if gate_on:
        return "option_off"
    return "gate_off" if option_on else "both_off"


def _live(conn: Any) -> bool:
    sw = sd.switches(conn)
    return bool(sw["enabled"] and sw["gate_enabled"])


def is_open(conn: Any) -> bool:
    """Whether the residents' app answers anybody here, as every route of it asks: for the office (services/customer_resident_view.py)."""
    return _live(conn)


# ---------------------------------------------------------------- answers

def _json(status: int, obj: Any, headers: dict[str, str] | None = None) -> Response:
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return Response(body, status_code=status, media_type="application/json", headers=headers)


def _not_found() -> Response:
    return Response(UNIFORM_404, status_code=404, media_type="application/json")


def _refusal(e: Exception) -> Response:
    status = getattr(e, "status", 500)
    if status == 404:
        return _not_found()
    return _json(status, {"code": getattr(e, "code", "error"), **getattr(e, "extra", {})})


def _cookie(value: str, max_age: int) -> str:
    """The browser's cookie: `__Host-` requires Secure, Path=/ and no Domain, or the browser drops it silently."""
    return f"{COOKIE}={value}; Max-Age={int(max_age)}; Path=/; Secure; HttpOnly; SameSite=Strict"


def _legacy_clear(prefix: str) -> str:
    """The legacy cookie's end: Max-Age=0 at EXACTLY the path it was set with (at any other path the browser keeps it)."""
    return f"{LEGACY_COOKIE}=; Max-Age=0; Path=/{prefix}/api/session; Secure; HttpOnly; SameSite=Strict"


def _body_obj(ctx: GateCtx, allowed: set[str], required: set[str] = frozenset()) -> dict[str, Any]:
    try:
        obj = json.loads(ctx.body.decode("utf-8")) if ctx.body else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise GateAnswer(422, "invalid_body") from exc
    if not isinstance(obj, dict) or set(obj) - allowed or required - set(obj):
        raise GateAnswer(422, "invalid_body", fields=sorted((set(obj) - allowed) | (required - set(obj))) if isinstance(obj, dict) else [])
    return obj


def _request_id(obj: dict[str, Any]) -> str:
    rid = obj.get("client_request_id")
    if not isinstance(rid, str) or not _REQUEST_ID.match(rid):
        raise GateAnswer(422, "invalid_body", fields=["client_request_id"])
    return rid


def _body_hash(obj: dict[str, Any]) -> str:
    return gate_crypto.sha(json.dumps({k: v for k, v in obj.items() if k != "client_request_id"}, sort_keys=True, ensure_ascii=True))


# ---------------------------------------------------------------- the resident's session (for this module's routes and later rows')

def resident(request: Request, conn: Any) -> Resident:
    """The resident of a session route, read again from the database on `conn` (the device active, made under the current key, its
    number on a live card). Raises GateAnswer(401, session_required) otherwise - the app then exchanges its credential, which says why.
    Later rows' gate routes call this; it is the only way a gate route learns who is asking."""
    fam: GateFamily = request.app.state.family
    ctx: GateCtx = request.scope["gate"]
    if not ctx.device_id or not _live(conn):
        raise GateAnswer(404, "not_found")
    found = gate_session.authenticate(conn, fam.key(), ctx.device_id)
    if found is None:
        fam.sessions.close(ctx.session)
        raise GateAnswer(401, "session_required")
    who = Resident(*found)
    who.hidden = gate_number_watch.hidden_since(conn, who.card_ids)
    return who


def write_once(request: Request, route: str, obj: dict[str, Any], conn: Any, who: Resident,
               do: Callable[[], tuple[int, dict[str, Any]]]) -> Response:
    """A resident write with its client request id: the first answer is kept (24 hours) and returned again for the same id and body
    (header `x-idempotent-replay: 1`); the same id with another body or route is 409 `request_reused`. Only successful answers are kept.
    A write that acts in one place of several names it in `route` (committee mode: the seat's building, gate_committee._once - security
    review P2 of TENANTS-COMMITTEE-BUILDING-PICKER-2750)."""
    rid = _request_id(obj)
    digest = _body_hash(obj)
    row = conn.execute("SELECT route, body_hash, status, answer FROM tenant_gate_requests WHERE device_id = ? AND request_id = ?",
                       (who.device_id, rid)).fetchone()
    if row is not None:
        if row["route"] != route or row["body_hash"] != digest:
            raise GateAnswer(409, "request_reused")
        return _json(int(row["status"]), json.loads(row["answer"]), {"x-idempotent-replay": "1"})
    status, answer = do()
    if 200 <= status < 300:
        conn.execute("INSERT INTO tenant_gate_requests(device_id, request_id, route, body_hash, status, answer, created_at) "
                     "VALUES (?, ?, ?, ?, ?, ?, ?)", (who.device_id, rid, route, digest, status,
                                                      json.dumps(answer, ensure_ascii=False, separators=(",", ":")),
                                                      gate_devices.iso(gate_devices.now_s())))
    return _json(status, answer)


# ---------------------------------------------------------------- the family's own routes

def _fam(request: Request) -> "GateFamily":
    return request.app.state.family


def _ctx(request: Request) -> GateCtx:
    return request.scope["gate"]


request_ctx = _ctx  # TENANTS-COMMITTEE-BUILDING-PICKER-2750: the committee routes read the picked building the edge learned


_FALLBACK_PAGE = ("<!doctype html><html lang=\"he\" dir=\"rtl\"><head><meta charset=\"utf-8\">"
                  "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Arx</title></head>"
                  "<body><main><p>הדף של הדיירים אינו מותקן בגרסה זו.</p><p lang=\"en\" dir=\"ltr\">The residents' page is not installed in "
                  "this build.</p></main></body></html>").encode("utf-8")


def r_page(request: Request) -> Response:
    shell = _fam(request).shell_dir
    index = shell / "index.html" if shell else None
    body = index.read_bytes() if index is not None and index.is_file() else _FALLBACK_PAGE
    return Response(body, status_code=200, media_type="text/html; charset=utf-8")


def r_asset(request: Request, name: str) -> Response:
    shell = _fam(request).shell_dir
    if shell is None or not _ASSET.match(name):
        return _not_found()
    path = shell / "assets" / name
    if not path.is_file() or path.stat().st_size > ASSET_MAX:
        return _not_found()
    kind = mimetypes.guess_type(name)[0] or "application/octet-stream"
    return Response(path.read_bytes(), status_code=200, media_type=kind, headers={"cache-control": "public, max-age=31536000, immutable"})


_LOGO = re.compile(r"^([0-9a-f]{16})\.(png|svg)$")


def r_logo(request: Request, name: str) -> Response:
    """TENANTS-ANSWERS-A-2690 Q35: the developer's logo of the first screen - the company logo of Settings > General > system look
    (services/brand_assets.py, light variant: PNG re-encoded or sanitised SVG), served by its stamped name only while the gate is open
    and `page.show_developer_logo` is on. The page shows it from the gate's own address (`img-src 'self'`); nothing external."""
    from .. import brand_assets as ba

    m = _LOGO.match(name)
    if not m:
        return _not_found()
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.page") as conn:
        if not _live(conn) or not sd.effective(conn, "page.show_developer_logo"):
            return _not_found()
        got = ba.read(conn, "light", m.group(1))
    if got is None or (m.group(2) == "svg") != (got[0] == "image/svg+xml"):
        return _not_found()
    return Response(got[1], status_code=200, media_type=got[0], headers={"cache-control": "public, max-age=31536000, immutable"})


def _slow_down(wait: int) -> Response:
    """The edge's own "slow down" (429), for a window a route counts once the link resolved."""
    return Response(payload("rate_limited", retry_after_s=wait), status_code=429, media_type="application/json",
                    headers={"retry-after": str(wait)})


def share_key(link: str | None, net: str) -> str:
    """GATE-PUBLIC-HARDEN-2730: the key of one client network's share of a building link's join window (`start_link_net`) - the link's
    hash and the network as joining counts it (IPv6 by its /48, GATE-JOIN-LIMITS-2730). Never shown or stored."""
    return _share_key_of(gate_crypto.sha(link or ""), net)


def r_building(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    with fam.db.connection(mode="read", label="tenants.gate.link.read") as conn:
        building = gate_links.resolve(conn, fam.key(), ctx.link) if _live(conn) else None
        if building is None:
            ctx.failure = "unknown_link"
            return _not_found()
        # GATE-PUBLIC-HARDEN-2730 (row GATE-LINK-READ-COUNT): the installation's link-read window counts only now that the link was
        # found (the edge only read it), so made-up links never spend it
        wait = fam.gate.admit("link_read", [("link_read_all", "*")])
        if wait:
            return _slow_down(wait)
        return _json(200, {**gate_links.public_face(conn, building), "timeouts": fam.switch.tuning.page()})


def r_pair_start(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"phone", "client"}, {"phone"})
    client = obj.get("client", "browser")
    if client not in ("android", "browser"):
        raise GateAnswer(422, "invalid_body", fields=["client"])
    try:
        digits = normalise_phone(obj.get("phone"))
    except FieldInvalid as exc:
        raise GateAnswer(422, "invalid", fields=["phone"]) from exc
    if not digits:
        raise GateAnswer(422, "invalid", fields=["phone"])
    with fam.db.connection(mode="read", label="tenants.gate.link.read") as conn:
        building = gate_links.resolve(conn, fam.key(), ctx.link) if _live(conn) else None
    if building is None:
        ctx.failure = "unknown_link"
        return _not_found()
    # the link resolved: now the installation's and the link's windows count (the edge only read them - round-3 review G5), and the
    # network's share of the link's window (GATE-PUBLIC-HARDEN-2730: one network never fills a building's window by itself); the
    # answer to a full one is the edge's own "slow down"
    wait = fam.gate.admit("pair_start", [("start_link", gate_crypto.sha(ctx.link or "")), ("start_all", "*"),
                                         ("start_link_net", share_key(ctx.link, ctx.net))])
    if wait:
        return _slow_down(wait)
    return _json(200, gate_pairing.start(fam.db, fam.key(), building, digits, client, fam.clock))


def r_pair_verify(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"attempt", "code", "device"}, {"attempt", "code", "device"})
    attempt, code, device = obj["attempt"], obj["code"], obj["device"]
    if not isinstance(code, str) or not re.fullmatch(r"\d{6}", code):
        raise GateAnswer(422, "invalid", fields=["code"])  # a malformed code is not a try
    if not isinstance(device, dict) or set(device) - {"kind", "label", "key", "app_version"} or device.get("kind") not in ("android", "browser"):
        raise GateAnswer(422, "invalid", fields=["device"])
    if not isinstance(attempt, str):
        raise GateAnswer(422, "invalid", fields=["attempt"])
    label = device.get("label", "")
    version = device.get("app_version", "")
    if not isinstance(label, str) or not isinstance(version, str):
        raise GateAnswer(422, "invalid", fields=["device"])
    public_key = None
    if device["kind"] == "android":
        public_key = gate_pairing.parse_public_key(device.get("key"))
        if public_key is None:
            raise GateAnswer(422, "invalid", fields=["device.key"])
    elif "key" in device:
        raise GateAnswer(422, "invalid", fields=["device.key"])
    if not gate_crypto.attempt_shape_ok(attempt):
        raise GateAnswer(409, "attempt_ended")
    spec = gate_pairing.DeviceSpec(device["kind"], gate_pairing.device_label(label), public_key,
                                   version if _VERSION.match(version) else "")
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        if not _live(conn):
            return _not_found()
        browser_max = min(int(sd.effective(conn, "pairing.browser_max_days")), int(sd.effective(conn, "pairing.browser_idle_days"))) * 86400
    try:
        out = gate_pairing.verify(fam.db, fam.key(), attempt, code, spec, fam.switch.browser, fam.clock)
    except gate_pairing.Refusal as e:
        return _refusal(e)
    answer = {"device_id": out["device_id"], "state": out["state"], "kind": out["kind"]}
    if spec.kind == "android":
        answer["credential"] = out["credential"]
    else:
        ctx.set_cookies = [_cookie(out["credential"], browser_max)]
    return _json(200, answer)


def r_session(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"credential", "ts", "signature"})
    if "credential" in obj:
        if set(obj) != {"credential", "ts", "signature"} or not isinstance(obj["ts"], int) or isinstance(obj["ts"], bool):
            raise GateAnswer(422, "invalid_body", fields=["ts", "signature"])
        kind, credential = "android", obj["credential"]
    elif obj:
        raise GateAnswer(422, "invalid_body")
    else:
        kind, credential = "browser", ctx.cookie
    parsed = gate_crypto.parse_credential(fam.key(), credential)
    if parsed is None:
        raise GateAnswer(401, "credential_invalid")
    if kind == "android" and abs(fam.clock() - obj["ts"]) > gate_session.SKEW_S:
        raise GateAnswer(401, "stale_request")
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        if not _live(conn):
            return _not_found()
    try:
        out = gate_session.exchange(fam.db, fam.key(), device_id=parsed[0], generation=parsed[1], credential=credential, kind=kind,
                                    ts=obj.get("ts"), signature=obj.get("signature"), clock=fam.clock)
    except gate_session.Refusal as e:
        if e.code == "device_ended":
            fam.sessions.drop_device(parsed[0])
        return _refusal(e)
    session, ttl = fam.sessions.open(out["device_id"])
    answer = {"session": session, "expires_in": ttl, "device_id": out["device_id"]}
    if kind == "android":
        answer["credential"] = out["credential"]
    else:
        # COOKIE-HOST-PREFIX-PUBLIC-2740: the (rotated) credential under the new name; a legacy cookie the request carried ends here
        ctx.set_cookies = [_cookie(out["credential"], out["max_age"])] + ([_legacy_clear(fam.switch.prefix)] if ctx.cookie_legacy else [])
    return _json(200, answer)


def r_signout(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"client_request_id"}, {"client_request_id"})
    _request_id(obj)
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = resident(request, conn)
        gate_devices.end(conn, who.device_id, reason="signout", actor=who.actor(), cards=who.cards)
    fam.sessions.drop_device(who.device_id)
    if who.device["kind"] == "browser":
        ctx.set_cookies = [_cookie("", 0), _legacy_clear(fam.switch.prefix)]  # both names end, each at its own path
    return _json(200, {"ok": True})


def consent_editable(conn: Any) -> bool:
    """Whether a resident may change their own WhatsApp consent: the module and the gate are on, and the installation lets residents answer
    (`privacy.consent_question` = after_first_sign_in; `management_only` = the management keeps the consent). The ONE decision behind
    both `/api/me` `consent_editable` and `POST /api/consent`, so the page's switch and the route never disagree."""
    return _live(conn) and sd.effective(conn, "privacy.consent_question") == "after_first_sign_in"


def _consent_view(cards: list[dict[str, Any]], editable: bool) -> dict[str, Any]:
    answers = {c["wa_consent"] for c in cards}
    answer = next(iter(answers)) if len(answers) == 1 and "unknown" not in answers else None
    return {"asked": editable and "unknown" in answers, "answer": answer}


def _units_of(conn: Any, card: dict[str, Any]) -> list[dict[str, Any]]:
    """TENANTS-MULTI-UNIT: every unit of one of the session's cards - the home unit, then its extra units (`extra`: true)."""
    return [{"id": u["unit_id"], "label": u["label"], "name": u["name"], "extra": u["extra"]} for u in gate_card_units.units_of_cards(conn, [card])]


def r_me(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = resident(request, conn)
        editable = consent_editable(conn)
        newer = conn.execute("SELECT COUNT(*) FROM tenant_devices WHERE phone_key = ? AND id != ? AND state IN ('active', 'pending_approval') "
                             "AND paired_at > ?", (who.device["phone_key"], who.device_id, who.device["known_at"])).fetchone()[0]
        # TENANTS-PRIVACY-ON-BEHALF (owner M1): the open requests the management recorded on this person's behalf - the home screen
        # tells them (the module's own notice on the residents' page; who recorded it is never said)
        ids = who.card_ids
        # TENANTS-PRIVACY-PHONE-SWAP-2730 review fix 2: never a request of the card's previous holder (the watch week)
        not_hidden, args = gate_number_watch.hidden_sql(who.hidden, "card_id", "created_at", "created_us")
        behalf = conn.execute(f"SELECT COUNT(*) FROM tenant_privacy_requests WHERE card_id IN ({','.join('?' * len(ids))}) "
                              f"AND via = 'management' AND state = 'open'{not_hidden}", (*ids, *args)).fetchone()[0] if ids else 0
        d = who.device
        # TENANTS-COMMITTEE-MODE-2740: `committee` only for a phone whose card holds an active membership in a building with committee
        # mode on (gate_committee.me_view; read now, like every committee route) - absent for everyone else
        committee = None
        if "committee" in fam.features:
            from .gate_committee import me_view

            committee = me_view(conn, who)
        homes = unit_names(conn, [c["unit_id"] for c in who.cards])  # UNIT-TYPES-2780: "חדר 304", never a fixed word and the number
        return _json(200, {
            **({"committee": committee} if committee else {}),
            "device": {"id": d["id"], "kind": gate_devices.rules_kind(d), "label": d["label"], "paired_at": d["paired_at"]},
            "cards": [{"id": c["id"], "name": c["name"], "role": c["role"], "building": c["building_name"], "unit": c["unit_label"],
                       "unit_name": homes.get(c["unit_id"]), "lang": c["lang"], "units": _units_of(conn, c)} for c in who.cards],
            "consent": _consent_view(who.cards, editable),
            "consent_editable": editable,
            "new_devices": int(newer),
            "privacy_behalf": int(behalf),
            "features": fam.features,
            "timeouts": fam.switch.tuning.page(),  # TENANTS-ANSWERS-A-2690 Q57
        })


def r_consent(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"answer", "client_request_id"}, {"answer", "client_request_id"})
    if obj["answer"] not in ("yes", "no"):
        raise GateAnswer(422, "invalid", fields=["answer"])
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = resident(request, conn)
        if not consent_editable(conn):  # the same decision as /api/me `consent_editable`
            raise GateAnswer(404, "not_found")

        def do() -> tuple[int, dict[str, Any]]:
            stamp = now_iso()
            for card in who.cards:
                if card["wa_consent"] == obj["answer"]:
                    continue
                # TENANTS-PRIVACY-2690: the answer is stored with its time, its way and the version of the notice the page showed
                conn.execute("UPDATE tenant_cards SET wa_consent = ?, wa_consent_at = ?, wa_consent_via = 'app', wa_consent_notice = ?, "
                             "updated_at = ?, revision = revision + 1 WHERE id = ? AND removed_at IS NULL",
                             (obj["answer"], stamp, NOTICE_VERSION, stamp, card["id"]))
                activity.record(conn, action="consent.changed", actor=who.actor(), card_id=card["id"], unit_id=card["unit_id"],
                                building_id=card["building_id"],
                                detail={"from": card["wa_consent"], "to": obj["answer"], "via": "app", "notice": NOTICE_VERSION})
            return 200, {"consent": {"asked": False, "answer": obj["answer"]}}

        return write_once(request, "consent", obj, conn, who, do)


def _devices_of(conn: Any, who: Resident) -> list[dict[str, Any]]:
    rows = conn.execute(f"SELECT id, {gate_devices.SHOWN_KIND_SQL} AS kind, label, state, paired_at, last_seen_at FROM tenant_devices "
                        "WHERE phone_key = ? "
                        "AND state IN ('active', 'pending_approval') ORDER BY paired_at, id", (who.device["phone_key"],)).fetchall()
    return [{**dict(r), "this": r["id"] == who.device_id} for r in rows]


def r_devices(request: Request) -> Response:
    fam = _fam(request)
    with fam.db.connection(mode="read", label="tenants.gate.read") as conn:
        who = resident(request, conn)
        return _json(200, {"devices": _devices_of(conn, who)})


def r_devices_seen(request: Request) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"client_request_id"}, {"client_request_id"})
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            conn.execute("UPDATE tenant_devices SET known_at = ? WHERE id = ?", (gate_devices.iso(fam.clock()), who.device_id))
            return 200, {"ok": True}

        return write_once(request, "devices.seen", obj, conn, who, do)


def r_device_end(request: Request, device_id: str) -> Response:
    fam, ctx = _fam(request), _ctx(request)
    obj = _body_obj(ctx, {"client_request_id"}, {"client_request_id"})
    with fam.db.connection(label="tenants.gate.write") as conn:
        who = resident(request, conn)

        def do() -> tuple[int, dict[str, Any]]:
            target = gate_devices.get(conn, device_id)
            if target is None or target["phone_key"] != who.device["phone_key"] or target["state"] not in gate_devices.LIVE_STATES:
                raise GateAnswer(404, "not_found")  # another number's device is not found, exactly like no device (T10)
            reason = "signout" if device_id == who.device_id else "resident"
            gate_devices.end(conn, device_id, reason=reason, actor=who.actor(), cards=who.cards)
            return 200, {"ok": True, "id": device_id}

        answer = write_once(request, f"devices.end:{device_id}", obj, conn, who, do)
    fam.sessions.drop_device(device_id)
    return answer


# (method, template, kind, body, max body, endpoint)
CORE_ROUTES: tuple[tuple[str, str, str, str, int, Callable[..., Response]], ...] = (
    ("GET", "/r/", "page", "none", 0, r_page),
    ("GET", "/r/d", "page", "none", 0, r_page),
    ("GET", "/r/assets/{name}", "page", "none", 0, r_asset),
    ("GET", "/r/logo/{name}", "page", "none", 0, r_logo),  # TENANTS-ANSWERS-A-2690 Q35
    ("GET", "/r/api/building", "link_read", "none", 0, r_building),
    ("POST", "/r/api/pair/start", "pair_start", "json", 1024, r_pair_start),
    ("POST", "/r/api/pair/verify", "pair_verify", "json", 2048, r_pair_verify),
    ("POST", "/r/api/session", "exchange", "json", 2048, r_session),
    ("POST", "/r/api/signout", "write", "json", 1024, r_signout),
    ("GET", "/r/api/me", "read", "none", 0, r_me),
    ("POST", "/r/api/consent", "write", "json", 1024, r_consent),
    ("GET", "/r/api/devices", "read", "none", 0, r_devices),
    ("POST", "/r/api/devices/seen", "write", "json", 1024, r_devices_seen),
    ("DELETE", "/r/api/devices/{device_id}", "write", "json", 1024, r_device_end),
)


def _regex(template: str) -> re.Pattern[str]:
    """A route's path pattern: an id segment for every placeholder, a FILE NAME segment for `{name}` (the page's hashed assets and the
    first screen's logo carry a dot - TENANTS-ANSWERS-A-2690: before this an asset name never matched; the route checks the name
    itself: `_ASSET`, `_LOGO`)."""
    parts = re.split(r"(\{[^}]+\})", template)
    return re.compile("^" + "".join((_FILE_SEG if p == "{name}" else _SEG) if p.startswith("{") else re.escape(p) for p in parts) + "$")


def _route_cap(template: str, kind: str, body: str, max_body: int) -> int:
    """The body cap a gate router route declares (inquiries review M2): JSON_MAX unless it says otherwise; above JSON_MAX, or a
    multipart body, only for the explicit upload kind; never above UPLOAD_MAX. Anything else stops the table from being built."""
    if body not in ("none", "json", "multipart"):
        raise ValueError(f"a gate route's body is none, json or multipart: {template}")
    if max_body < 0 or max_body > UPLOAD_MAX:
        raise ValueError(f"a gate route's body cap is at most {UPLOAD_MAX} bytes: {template}")
    if (body == "multipart" or max_body > JSON_MAX) and kind not in UPLOAD_KINDS:
        raise ValueError(f"only an upload route may take a multipart body or more than {JSON_MAX} bytes: {template}")
    return max_body


def _feature(router: Any, listed: str) -> str:
    """The name `/api/me` gives a router's feature: the router's own `gate_feature` when it sets one, else the name of its module
    (a row that merges before another is not shown under the other's name), else its place in the registry's list."""
    own = getattr(router, "gate_feature", None)
    if isinstance(own, str) and own:
        return own
    stamped = getattr(router, "gate_module", None)  # LINK: registry.gate_routers stamps each router with its own module's name
    if isinstance(stamped, str) and stamped:
        return stamped.removeprefix("gate_")
    for route in getattr(router, "routes", ()):
        module = str(getattr(getattr(route, "endpoint", None), "__module__", "") or "").rsplit(".", 1)[-1]
        if module.startswith("gate_"):
            return module.removeprefix("gate_")
    return listed.removeprefix("gate_")


def build_inner(family: "GateFamily") -> tuple[FastAPI, list[Rule], list[str]]:
    api = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    api.state.family = family
    rules: list[Rule] = []
    for method, template, kind, body, max_body, endpoint in CORE_ROUTES:
        api.add_api_route(template, endpoint, methods=[method])
        rules.append(Rule(method, template, kind, body, max_body, _regex(template)))
    # the feature names `/api/me` lists - a display hint for the page, never a permission (each row's routes check their own module):
    # only a gate module's name, each once, or the table is not built (delta review 2, R6)
    features: list[str] = []
    allowed = {m.removeprefix("gate_") for m in registry.GATE_ROUTER_MODULES}
    for name, router in zip(registry.GATE_ROUTER_MODULES, registry.gate_routers()):
        api.include_router(router, prefix="/r")
        feature = _feature(router, name)
        if feature not in allowed or feature in features:
            raise ValueError(f"a gate router's feature name is one gate module's name, used once: {feature!r}")
        features.append(feature)
        overrides: dict[tuple[str, str], dict[str, Any]] = getattr(router, "gate_rules", {}) or {}
        for route in router.routes:
            for method in sorted(getattr(route, "methods", ()) or ()):
                template = "/r" + route.path
                spec = overrides.get((method, route.path), {})
                kind = spec.get("kind", "read" if method == "GET" else "write")
                if kind not in ROUTER_KINDS:
                    raise ValueError(f"a gate router route must be a session, page or download route: {template}")
                body = spec.get("body", "none" if method == "GET" else "json")
                cap = _route_cap(template, kind, body, int(spec.get("max_body", 0 if body == "none" else JSON_MAX)))
                rules.append(Rule(method, template, kind, body, cap, _regex(template)))

    @api.exception_handler(GateAnswer)
    async def _gate_answer(_request: Request, exc: GateAnswer) -> Response:
        return _refusal(exc)

    return api, rules, features


# ---------------------------------------------------------------- the family (the ASGI edge of the gate)

class _TooLarge(Exception):
    pass


class _Deadline(Exception):
    pass


class GateFamily:
    def __init__(self, db: Any, *, clock: Callable[[], float] | None = None, trusted: Callable[[], Any] = lambda: (),
                 client_ip_header: Callable[[], str] = lambda: "cf-connecting-ip", tickets_prefix: Callable[[], str | None] = lambda: None,
                 shell_dir: Path | None = None) -> None:
        import time

        self.db = db
        self.data_dir = Path(db.path).parent
        self.clock = clock or time.time
        if clock is not None:
            gate_devices.use_clock(clock)
        self.trusted = trusted
        self.client_ip_header = client_ip_header
        self.tickets_prefix = tickets_prefix
        self.shell_dir = shell_dir if shell_dir is not None and shell_dir.is_dir() else None
        self.switch = GateSwitch(db)
        self.gate = GateLimiter(self.clock)
        # GATE-EDGE-VISIBILITY-2730: the gate's counters (in memory, one set per family - the tickets edge's `PublicStats`) and the budgets
        # of its two log lines; nothing here is stored. HEALTH-PUBLIC-LINES-2730: the header-less requests keep a 24-hour series too (the
        # health line reads the last day, as it reads the requests and the 5xx answers)
        self.stats = PublicStats(self.clock, recent=("client_trusted_no_header",))
        self._request_lines = LineBudget(self.clock, per_minute=REQUEST_LINES_PER_MINUTE)
        self._failure_lines = LineBudget(self.clock, per_minute=FAILURE_LINES_PER_MINUTE, sample_every=1)
        self._failure_held = 0
        self.switch.on_tuning = self._tune
        self.sessions = gate_session.Sessions(self.clock)
        self.api, self.rules, self.features = build_inner(self)
        self.conflict: str | None = None  # `reserved` / `tickets` while the gate's prefix cannot be claimed
        self._in_flight = 0
        self._reading: dict[str, int] = {}  # the shared pool, per network (IPv6 by /48)
        self._reading_all = 0
        self._reading_devices: set[str] = set()  # devices whose JSON body is being read
        self._uploading: set[str] = set()  # devices whose upload is being read
        self._reading_large = 0
        self._lock = threading.Lock()

    def key(self) -> bytes:
        return gate_crypto.module_key(self.data_dir)

    def _tune(self, t: Tuning) -> None:
        """TENANTS-ANSWERS-A-2690 Q5 / Q55: the join windows per client network and the tracking table follow the settings; every
        other limit is kept as it is. GATE-PUBLIC-HARDEN-2730: a network's share of a building's join window, the building's and the
        installation's follow the per-network settings too (gate_limits.join_windows), and pass the consistency check first - a set
        that fails it keeps the join windows in use (the settings refuse such a set before they save it)."""
        joins = join_windows(t.join_10min, t.join_day)
        problem = join_problem(replace(self.gate.limits, **joins))
        if problem:
            log.warning("tenants gate: the join settings were not applied (%s)", problem)
            joins = {}
        self.gate.limits = replace(self.gate.limits, **joins, max_keys=t.tracking,
                                   when_full=t.when_full if t.when_full in ("shared_slow", "drop_oldest") else GateLimits.when_full)

    def deadlines(self, *, upload: bool, slow: bool) -> tuple[float, float]:
        """Q57: (the deadline, the idle wait) of a body: an upload, a JSON body, or a JSON body of a network with many slow bodies (the
        shorter of the two). The module constants are the defaults; a setting scales them by its ratio to its default."""
        t = self.switch.tuning
        if upload:
            f = t.upload_s / _UPLOAD_S_DEFAULT
            return MULTIPART_DEADLINE_S * f, MULTIPART_IDLE_S * f
        f = t.request_ms / _REQUEST_MS_DEFAULT
        deadline, idle = DEADLINE_S * f, IDLE_S * f
        if slow:
            p = t.slow_ms / _SLOW_MS_DEFAULT
            deadline, idle = min(deadline, PENALTY_DEADLINE_S * p), min(idle, PENALTY_IDLE_S * p)
        return deadline, idle

    def route_table(self) -> list[tuple[str, str, str]]:
        return [(r.method, r.template, r.kind) for r in self.rules]

    def claims(self, scope: dict[str, Any]) -> bool:
        if scope.get("type") != "http" or not self.switch.on:
            return False
        path = str(scope.get("path") or "")
        first = path.split("/", 2)[1] if path.count("/") >= 1 and path.startswith("/") else ""
        if first != self.switch.prefix:
            return False
        clash = prefix_clash(first, self.tickets_prefix())
        if clash:  # the tickets family keeps its prefix and the reserved names; one log line when the clash starts
            if self.conflict != clash:
                log.warning("tenants gate: its path prefix is %s - the gate answers nothing until it moves",
                            "a reserved name" if clash == "reserved" else "the tickets prefix")
            self.conflict = clash
            return False
        self.conflict = None
        return True

    def match(self, method: str, path: str) -> Rule | None:
        for rule in self.rules:
            if rule.method == method and rule.regex.match(path):
                return rule
        return None

    def _reading_enter(self, net: str, *, device: str | None = None, upload: bool = False) -> bool:
        """A reading slot for one body, taken or refused at once (False = refuse, nothing held). An upload of `device`: one per device,
        LARGE_READS_MAX in all. A JSON body of a known `device`: one per device. Any other body: the shared pool - at most
        BODY_READS_NET of one network (IPv6 by /48: a cap on concurrency, not a budget), one once half of the pool is busy (a new
        network still gets a slot - N1), BODY_READS_MAX in all."""
        with self._lock:
            if upload:
                if device is None or device in self._uploading or len(self._uploading) >= LARGE_READS_MAX:
                    return False
                self._uploading.add(device)
                self._reading_large = len(self._uploading)
                return True
            if device is not None:
                if device in self._reading_devices:
                    return False
                self._reading_devices.add(device)
                return True
            key = _reading_key(net)
            mine = self._reading.get(key, 0)
            cap = 1 if self._reading_all * 2 >= BODY_READS_MAX else BODY_READS_NET
            if self._reading_all >= BODY_READS_MAX or mine >= cap:
                return False
            self._reading[key] = mine + 1
            self._reading_all += 1
            return True

    def _reading_leave(self, net: str, *, device: str | None = None, upload: bool = False) -> None:
        with self._lock:
            if upload:
                self._uploading.discard(device)
                self._reading_large = len(self._uploading)
                return
            if device is not None:
                self._reading_devices.discard(device)
                return
            key = _reading_key(net)
            self._reading_all -= 1
            left = self._reading.get(key, 1) - 1
            if left > 0:
                self._reading[key] = left
            else:
                self._reading.pop(key, None)

    # -- answers on the wire

    async def _send(self, send: Callable, status: int, body: bytes, *, close: bool = False, extra: list[tuple[bytes, bytes]] = (),
                    content_type: bytes = b"application/json", cookies: Sequence[str] = ()) -> None:
        headers = final_headers([(b"content-type", content_type), (b"content-length", str(len(body)).encode("ascii")), *extra], close=close)
        for cookie in cookies:
            headers.insert(len(headers) - (1 if close else 0), (b"set-cookie", cookie.encode("latin-1")))
        await send({"type": "http.response.start", "status": status, "headers": headers})
        await send({"type": "http.response.body", "body": body})

    async def _read_body(self, receive: Callable, limit: int, deadline: float, idle: float,
                         min_rate: tuple[float, int] | None = None) -> bytes:
        """The body in full: at most `limit` bytes, within `deadline` in all and `idle` without a byte; with `min_rate` (after, bytes a
        second) a body still incomplete `after` seconds in must have averaged that rate (R3: holding an upload slot costs traffic)."""
        loop = asyncio.get_running_loop()
        start = loop.time()
        end = start + deadline
        chunks: list[bytes] = []
        total = 0
        while True:
            remaining = min(idle, end - loop.time())
            if remaining <= 0:
                raise _Deadline()
            try:
                message = await asyncio.wait_for(receive(), remaining)
            except asyncio.TimeoutError as exc:
                raise _Deadline() from exc
            if message.get("type") != "http.request":
                raise _Deadline()
            part = message.get("body") or b""
            total += len(part)
            if total > limit:
                raise _TooLarge()
            chunks.append(part)
            if not message.get("more_body", False):
                return b"".join(chunks)
            if min_rate is not None:
                spent = loop.time() - start
                if spent >= min_rate[0] and total < min_rate[1] * spent:
                    raise _Deadline()

    async def __call__(self, scope: dict[str, Any], receive: Callable, send: Callable) -> None:
        """GATE-EDGE-VISIBILITY-2730: every request is counted and gets one request line (the route template, the status, the duration
        and where the client address came from - never the path, a header, an address or anything the client sent)."""
        import time

        started = time.monotonic()
        box: dict[str, Any] = {"template": "unmatched", "source": "unknown", "status": 0}

        async def seen(message: dict[str, Any]) -> None:
            if message.get("type") == "http.response.start":
                box["status"] = int(message["status"])
            await send(message)

        try:
            await self._handle(scope, receive, seen, box)
        finally:
            status = box["status"] or 499  # nothing sent: the client went away
            self.stats.request(status)
            log_gate_request(self._request_lines, str(scope.get("method") or "?"), box["template"], status,
                             (time.monotonic() - started) * 1000, box["source"], stats=self.stats)

    async def _refuse(self, send: Callable, wait: int, *, close: bool) -> None:
        await self._send(send, 429, payload("rate_limited", retry_after_s=wait), close=close, extra=[(b"retry-after", str(wait).encode("ascii"))])

    async def _handle(self, scope: dict[str, Any], receive: Callable, send: Callable, box: dict[str, Any] | None = None) -> None:
        box = box if box is not None else {}
        method = str(scope.get("method") or "")
        raw: list[tuple[bytes, bytes]] = list(scope.get("headers") or [])
        ip_header = self.client_ip_header().encode("ascii")
        want: dict[bytes, list[bytes]] = {k: [] for k in (b"content-length", b"transfer-encoding", b"content-type", b"cookie", SESSION_HEADER,
                                                          LINK_HEADER, COMMITTEE_HEADER, ip_header, b"origin", b"sec-fetch-site", b"host")}
        size = 0
        for k, v in raw:
            size += len(k) + len(v) + 4
            if k.lower() in want:
                want[k.lower()].append(v)
        client = scope.get("client")
        peer = client[0] if isinstance(client, (list, tuple)) and client else None
        net, source = classify_client(peer, forwarded_values(ip_header.decode("ascii"), [v.decode("latin-1") for v in want[ip_header]]),
                                       self.trusted())
        box["source"] = source
        if source in ("trusted_no_header", "unknown"):
            self.stats.bump("client_" + source)  # health: the proxy assumption is visible when it does not hold (as the tickets edge, V3)
        chunked = bool(want[b"transfer-encoding"])
        declared: int | None = None
        if len(want[b"content-length"]) == 1 and not chunked:
            try:
                declared = int(want[b"content-length"][0].decode("latin-1").strip())
            except ValueError:
                declared = None
        has_body = chunked or (declared or 0) > 0
        if len(raw) > MAX_HEADERS or size > MAX_HEAD_BYTES:
            box["template"] = "(malformed)"
            self.stats.bump("headers_too_large")
            self.gate.fail("static_net", net)  # a malformed head costs its network like an unmatched request (as the tickets edge)
            await self._send(send, 431, payload("headers_too_large"), close=True)
            return
        if chunked and want[b"content-length"]:
            box["template"] = "(malformed)"
            self.stats.bump("invalid_requests")
            self.gate.fail("static_net", net)
            await self._send(send, 400, payload("bad_request"), close=True)
            return
        resolved = resolve_path(str(scope.get("path") or ""), scope.get("raw_path"), self.switch.prefix, False)
        path = "/r" + resolved[0][2:] if resolved is not None else None
        rule = self.match(method, path) if path is not None and not scope.get("query_string") else None
        if rule is not None:
            box["template"] = rule.template
        if rule is None:
            wait = self.gate.admit("static", [("static_net", net)])
            if wait:
                await self._send(send, 429, payload("rate_limited", retry_after_s=wait), close=has_body,
                                 extra=[(b"retry-after", str(wait).encode("ascii"))])
                return
            await self._send(send, 404, UNIFORM_404, close=has_body)
            return
        if rule.body == "none":
            if has_body:
                await self._send(send, 413, payload("too_large", max_bytes=0), close=True)
                return
        else:
            ctype = want[b"content-type"][0].decode("latin-1") if len(want[b"content-type"]) == 1 else ""
            ok_type = is_json_type(ctype) if rule.body == "json" else ctype.lower().lstrip().startswith("multipart/form-data")
            if not ok_type:
                await self._send(send, 415, payload("unsupported_media_type"), close=has_body)
                return
            if declared is not None and declared > rule.max_body:
                await self._send(send, 413, payload("too_large", max_bytes=rule.max_body), close=True)
                return
        if _origin_checked(rule.template) and _foreign_origin(want):
            # PUBLIC-ORIGIN-SPLIT-2730 (security review F1, L3): a route that reads or sets the browser's cookie answers only a page of
            # this very origin - also a sibling hostname of the same site (which a SameSite=Strict cookie still reaches) is refused.
            # Before the limits, the body and any database read: nothing is spent but the static budget a scan pays anyway
            wait = self.gate.admit("static", [("static_net", net)])
            if wait:
                await self._refuse(send, wait, close=has_body)
                return
            await self._send(send, 403, payload("cross_site"), close=has_body)
            return
        # the limits, from what the request carries, BEFORE the body is read and before any database read: a slow body pays its
        # route's window and the body budget like a fast one (delta review N1). Who sends it is known first, in memory (delta review
        # 2, R2/R4/R8): a session route's session, a browser exchange's cookie. A request of a known device is held by that device's
        # windows and reads its body in that device's slot; only a request that carries none pays the network's windows (`body_net`
        # included) and reads in the shared pool - so a flood without a session never drains a signed-in resident's budget
        ctx = GateCtx(net=net)
        link = want[LINK_HEADER][0].decode("latin-1") if len(want[LINK_HEADER]) == 1 else None
        cookie, cookie_legacy = _cookie_value(want[b"cookie"]) if rule.template in COOKIE_IN else (None, False)
        device: str | None = None
        checks: list[tuple[str, str]] = []
        over: list[tuple[str, str]] = []
        if rule.kind == "page":
            checks = [("static_net", net)]
        elif rule.kind == "download":
            checks = [("static_net", net)]  # LINK (round 3 L1): every file request pays the minute window a page or an unmatched path pays
            over = [("download_net", net)]  # LINK (fixes review N4, N6): read here; counted only when the answer streams the file (below)
        elif rule.kind in ("link_read", "pair_start"):
            over = [("unknown_link_net", net)]
            if rule.kind == "link_read":
                # the network's window is counted here; the installation's is only READ here and counted by the route once the link
                # was found - made-up links never spend it (GATE-PUBLIC-HARDEN-2730, row GATE-LINK-READ-COUNT; as G5 for pairing)
                checks = [("link_read_net", net)]
                over += [("link_read_all", "*")]
            else:
                # the network's window is counted here (IPv6 by its /48 - GATE-JOIN-LIMITS-2730); the installation's, the link's and
                # the network's share of the link's are only READ here (a full one refuses before any database read) and counted by
                # the route once the link resolved - a made-up link spends none, and no series is kept for it (round-3 review G5)
                checks = [("start_net", join_key(net))]
                over += [("start_link", gate_crypto.sha(link or "")), ("start_all", "*"), ("start_link_net", share_key(link, net))]
        elif rule.kind == "pair_verify":
            checks = [("verify_net", net)]
        elif rule.kind == "exchange":
            # a browser's cookie names its device before the read (R8): that device's window (12 an hour) and its own reading slot.
            # The app's credential is in the body: the network's window now, the device's once the body is read
            device = _credential_device(self.key(), b"", cookie)
            checks = [("exchange_device", device)] if device else [("exchange_net", net)]
        else:
            values = want[SESSION_HEADER]
            session = values[0].decode("latin-1") if len(values) == 1 else None
            device = self.sessions.device_of(session)
            if device is None:  # only a request without a valid session pays the network's session window (R4)
                wait = self.gate.admit("session", [("session_net", net)])
                if wait:
                    await self._refuse(send, wait, close=has_body)
                    return
                await self._send(send, 401, payload("session_required"), close=has_body)
                return
            ctx.session, ctx.device_id = session, device
            checks = [("read_device" if rule.kind == "read" else "write_device", device)]
            if rule.kind == "photo":
                checks.append(("photo_device", device))
        if has_body and device is None:
            wait = self.gate.admit("body", [("body_net", net)])
            if wait:
                await self._refuse(send, wait, close=True)
                return
        # the body cap: the route's own only once the session is known (an upload); before that, and for every other route, at most
        # JSON_MAX (inquiries review M2: no large body is read for a caller the gate does not know). One notion of an upload - the
        # route's kind (R5): its pool, its deadline and the slow rule follow it
        limit = rule.max_body if ctx.device_id is not None else min(rule.max_body, JSON_MAX)
        upload = rule.kind in UPLOAD_KINDS and ctx.device_id is not None
        # the reading slot is taken (or refused) at once BEFORE the route's windows are counted (R1): a "busy, retry in a second"
        # answer spends none of them - not a network's pairing starts, not a device's writes or photos (`body_net` stays paid)
        if has_body and not self._reading_enter(net, device=device, upload=upload):
            self.gate.note("body_busy")
            await self._send(send, 429, payload("rate_limited", retry_after_s=1), close=True, extra=[(b"retry-after", b"1")])
            return
        held: list[tuple[str, str, float]] = []
        wait = self.gate.admit(rule.kind, checks, also_over=over, held=held)
        if wait:
            if has_body:
                self._reading_leave(net, device=device, upload=upload)
            await self._refuse(send, wait, close=has_body)
            return
        # the body, in full and bounded, before any answer of the route (no half-read request, no database) - also before the
        # uniform 404 of a malformed link, which must look exactly like any other 404 (T15)
        if has_body:
            # many slow bodies: this network loses time, it is not refused (N2). An upload is slow by nature and is held by its own limits
            # (a known session, the device's photo window, one per device, the upload pool, a minimum rate), so it neither counts as slow
            # nor gets the shorter deadline. The waits are settings (Q57; `deadlines`)
            deadline, idle = self.deadlines(upload=upload, slow=not upload and self.gate.over("slow_body_net", net))
            loop = asyncio.get_running_loop()
            began = loop.time()
            try:
                ctx.body = await self._read_body(receive, limit, deadline, idle, UPLOAD_MIN_RATE if upload else None)
            except _TooLarge:
                await self._send(send, 413, payload("too_large", max_bytes=limit), close=True)
                return
            except _Deadline:
                if not upload:
                    self.gate.fail("slow_body_net", net)
                self.gate.note("body_timeout")
                await self._send(send, 408, payload("request_timeout"), close=True)
                return
            finally:
                self._reading_leave(net, device=device, upload=upload)
            if not upload and loop.time() - began > SLOW_BODY_S:
                self.gate.fail("slow_body_net", net)
        if rule.kind in ("link_read", "pair_start") and not gate_crypto.link_shape_ok(link):
            self.gate.fail("unknown_link_net", net)
            await self._send(send, 404, UNIFORM_404)
            return
        if rule.kind == "exchange":
            # the device the route will use: the app's credential in the body, else the browser's cookie (already counted above)
            used = _credential_device(self.key(), ctx.body, cookie)
            wait = self.gate.admit(rule.kind, [("exchange_device", used)], held=held) if used and used != device else None
            if wait:
                await self._refuse(send, wait, close=False)
                return
        ctx.link, ctx.cookie, ctx.cookie_legacy = link, cookie, cookie_legacy
        picked = want[COMMITTEE_HEADER]
        ctx.committee = (picked[0].decode("latin-1") if len(picked) == 1 else "") if picked else None
        with self._lock:
            busy = self._in_flight >= MAX_IN_FLIGHT
            if not busy:
                self._in_flight += 1
        if busy:
            self.gate.refund(held)  # R1: this "busy, retry in a second" costs none of the route's windows either
            await self._send(send, 503, payload("busy", retry_after_s=1), close=True, extra=[(b"retry-after", b"1")])
            return
        try:
            await self._forward(scope, send, rule, path, ctx, outer_receive=receive)  # LINK: a download streams (M4)
        finally:
            with self._lock:
                self._in_flight -= 1
        if ctx.failure == "unknown_link":
            self.gate.fail("unknown_link_net", net)

    async def _forward(self, scope: dict[str, Any], send: Callable, rule: Rule, path: str, ctx: GateCtx,
                       outer_receive: Callable | None = None) -> None:
        # row LINK (security review M4): a `download` route's 200 - or 206, a resumed part (review of the fixes N3) - is passed on in parts
        # as the route streams it (a package is never held whole in memory); its start line carries the same canonical headers as every
        # other answer plus what resuming needs (`content-range`, `accept-ranges`, `etag`). Any other status is buffered and judged as below
        # (the uniform 404, the generic 500).
        # a download route's GET streams; its HEAD (the download page's probe, RELEASE-2690-TRAIN) is answered like any route and counts nothing
        stream = rule.kind == "download" and rule.method == "GET"
        streaming = False
        inner = {k: v for k, v in scope.items() if k not in ("headers", "path", "raw_path", "root_path", "query_string", "state")}
        keep = (b"content-type", b"content-length", b"user-agent", b"accept", b"accept-language", b"host") + ((b"range", b"if-range") if stream else ())
        inner.update(path=path, raw_path=path.encode("ascii"), root_path="", query_string=b"", gate=ctx,
                     headers=[(k, v) for k, v in scope.get("headers") or [] if k.lower() in keep])
        delivered = False

        async def receive() -> dict[str, Any]:
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": ctx.body, "more_body": False}
            if stream and outer_receive is not None:
                return await outer_receive()  # a streamed body ends when the client goes away
            return {"type": "http.disconnect"}

        got: dict[str, Any] = {"status": 500, "headers": [], "body": []}

        async def capture(message: dict[str, Any]) -> None:
            nonlocal streaming
            if message["type"] == "http.response.start":
                got["status"] = int(message["status"])
                got["headers"] = list(message.get("headers") or [])
                if stream and got["status"] in (200, 206):
                    streaming = True
                    # the network's download budget is counted here, when the file leaves - a made-up file address, a refusal or a
                    # "slow down" answer of the route counts nothing (row LINK, fixes review N4, N6; read without counting above)
                    self.gate.admit("download", [("download_net", ctx.net)])
                    kept = [(k.lower(), v) for k, v in got["headers"]
                            if k.lower() in (b"content-type", b"content-length", b"cache-control", b"content-range")]
                    resume = [(k.lower(), v) for k, v in got["headers"] if k.lower() in (b"accept-ranges", b"etag")]  # final_headers drops these elsewhere
                    await send({"type": "http.response.start", "status": got["status"], "headers": final_headers(kept, close=False) + resume})
            elif message["type"] == "http.response.body":
                if streaming:
                    await send({"type": "http.response.body", "body": message.get("body") or b"", "more_body": bool(message.get("more_body"))})
                else:
                    got["body"].append(message.get("body") or b"")

        try:
            await self.api(inner, receive, capture)
        except Exception as exc:  # noqa: BLE001 - nothing about the request is logged (no message text); the answer says only that it failed
            tb = traceback.extract_tb(exc.__traceback__)
            where = f"{Path(tb[-1].filename).name}:{tb[-1].lineno}" if tb else "?"
            if self._failure_lines.admit(500):  # capped per minute; the lines held back are counted and the next line says how many
                held, self._failure_held = self._failure_held, 0
                log.warning("tenants gate route failed: %s (%s at %s)%s", rule.template, type(exc).__name__, where,
                            f" - {held} more held back in the last minute" if held else "")
            else:
                self._failure_held += 1
                self.stats.bump("failure_lines_suppressed")
            if not streaming:
                await self._send(send, 500, payload("server_error"))
            return
        if streaming:
            return
        status, body = got["status"], b"".join(got["body"])
        if status in (404, 405):
            await self._send(send, 404, UNIFORM_404)
            return
        if status >= 500:
            await self._send(send, 500, payload("server_error"))
            return
        ctype = b"application/json"
        extra: list[tuple[bytes, bytes]] = []
        for k, v in got["headers"]:
            lk = k.lower()
            if lk == b"content-type":
                ctype = v
            elif lk in (b"cache-control", b"x-idempotent-replay", b"retry-after"):
                extra.append((lk, v))
        cookies = ctx.set_cookies if rule.template in COOKIE_OUT else ()
        await self._send(send, status, body, extra=extra, content_type=ctype, cookies=cookies)


def _origin_checked(template: str) -> bool:
    """Whether the gate refuses this route to a browser request of another origin: every route that reads OR sets the browser's cookie
    (COOKIE_IN | COOKIE_OUT; security review of 2.73, L-5 - a route added one day that only reads the cookie is checked too), as the
    portal's edge derives its list from both of its sets (public_http.PORTAL_COOKIE_ROUTES). Read at call time, never copied."""
    return template in COOKIE_IN or template in COOKIE_OUT


def _foreign_origin(want: dict[bytes, list[bytes]]) -> bool:
    """A browser's request from another origin - public_http.foreign_origin, the one check the vendor portal's cookie routes use too
    (VENDOR-PORTAL-ORIGIN-CHECK-2730); a repeated `Origin` or `Sec-Fetch-Site` is refused too."""
    return foreign_origin(want[b"sec-fetch-site"], want[b"origin"], want[b"host"])


def _cookie_value(values: list[bytes]) -> tuple[str | None, bool]:
    """(the credential the browser's cookie carries, whether the legacy name was present). Chosen by NAME, never by the order of the
    header: the new name when present, else the legacy one. Two pairs of the name in use: neither is believed (a planted second cookie);
    with the new name present a legacy one is never used, whatever it holds."""
    found: dict[str, list[str]] = {COOKIE: [], LEGACY_COOKIE: []}
    for header in values:
        for part in header.decode("latin-1").split(";"):
            name, _, value = part.strip().partition("=")
            if name in found:
                found[name].append(value)
    legacy = bool(found[LEGACY_COOKIE])
    chosen = found[COOKIE] or found[LEGACY_COOKIE]
    return (chosen[0] if len(chosen) == 1 else None), legacy


def _credential_device(key: bytes, body: bytes, cookie: str | None) -> str | None:
    """The device id inside a credential whose tag this installation made (no database) - the per-device exchange budget: the
    credential in the body (the app), else the cookie (a browser sends `{}`, R8) - the one `r_session` uses."""
    value: Any = None
    if body:
        try:
            obj = json.loads(body.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            return None
        value = obj.get("credential") if isinstance(obj, dict) else None
    parsed = gate_crypto.parse_credential(key, cookie if value is None else value)
    return parsed[0] if parsed else None


def _reading_key(net: str) -> str:
    """The key of the shared reading pool's per-network cap: the network, IPv6 by its /48 (R2: one host with a /48 holds two slots,
    not 65,536 of them; the cap is about concurrency, not a budget). The one key of every per-network window (`gate_limits.net_key`)."""
    return net_key(net)


def janitor(family: GateFamily | None, db: Any, *, full: bool = True) -> None:
    """The janitor tick: the switch follows the settings, the refusal counts reach the audit log; with `full` (every ten minutes) idle
    devices end and old rows go."""
    if family is not None:
        family.switch.refresh()
        family.gate.flush_audit(db)
    if not full:
        return
    with db.connection(label="tenants.gate.janitor") as conn:
        if conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'tenant_devices'").fetchone() is None:
            return
        gate_devices.expire_idle(conn)
        gate_devices.retention(conn)


def operator_link(conn: Any, data_dir: Path, building_id: str, base_url: str, *, replace: bool = False,
                  actor: activity.Actor | None = None) -> dict[str, Any]:
    """For the operator's "residents' link" of a building: {"building_id", "url"} (the link in the fragment)."""
    key = gate_crypto.module_key(data_dir)
    value = gate_links.ensure(conn, key, building_id)
    if value is None:
        raise LookupError("building")
    if replace:
        conn.execute("UPDATE tenant_building_links SET generation = generation + 1, replaced_at = ? WHERE building_id = ?",
                     (now_iso(), building_id))
        value = gate_links.ensure(conn, key, building_id)
        activity.record(conn, action="link.replaced", actor=actor or activity.SYSTEM, building_id=building_id, detail={"what": "building_link"})
    prefix = sd.switches(conn)["gate_prefix"]
    return {"building_id": building_id, "url": gate_links.page_url(conn, base_url, prefix, value or "")}


__all__ = ["COOKIE", "GateAnswer", "GateFamily", "Resident", "janitor", "operator_link", "resident", "wanted", "write_once"]
