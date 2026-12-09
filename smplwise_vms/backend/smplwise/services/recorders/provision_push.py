"""Device push for Provision-ISR events (CR-025; owner decision 2026-10-04: push AND sampling, selectable per recorder,
sampling by default).

The device (after `ProvisionIsrAdapter.configure_push`, a write behind the approval gate) POSTs to `http://<add-on>:<port>`:
`/SendAlarmStatus` (the alarm levels), `/SendAlarmData` (feature data, ignored: Arx subscribes to status), a heartbeat
(`deviceInfo` only, or v2 `messageType keepalive` / `/SendKeepalive`) and `/SubscribeTimeOut`. v1 sends no credentials
and its path is fixed, so the listener authenticates by SOURCE ADDRESS: only the configured recorders' addresses are
answered, everything else gets 403 and is counted (never logged with its body).

`PushReceiver` is per recorder (pure: bytes in, `ParsedAlert` edges out, heartbeat watchdog); `PushListener` is the small
threaded HTTP server. Routing / authentication (add-on side, 2026-10-04):
- **path token** (default): the device posts to `/<token>/SendAlarmStatus` (or `/<token>` / `/<token>/<anything>`), the token
  is the recorder's own secret (`push_token`, derived from the installation key - never stored, never logged). A wrong or
  missing token is 403. A device whose alarm-server form has a URL / path field (v2 firmware, `url` on NVRs) uses this;
- **source address** (`push_auth: address`): for firmware that can only set address + port (the owner's NVR, firmware 1.4.7,
  answers GetAlarmServerConfig with serverAddr / serverPort only) - the recorder's resolved address is the credential;
- both can be required together (`push_auth: token_and_address`). The listener is not started by the add-on yet - the per-recorder
event loop of CR-024 starts it for recorders whose `event_mode` is `push` (hook, CR-025 section 5)."""
from __future__ import annotations

import logging
import re
import threading
import time
import xml.etree.ElementTree as ET
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler
from typing import Any

from ..events_ingest import ParsedAlert
from ..lan_listener import CappedServer, RequestDeadline
from . import provision_isr_xml as px
from .provision_isr import AlarmTracker

log = logging.getLogger("smplwise.provision_push")

MAX_BODY = 512 * 1024  # an alarm-status document is a few KB; feature data with images is ignored above this
# security review M1 (2026-10-04): bounded resources for a port open on the LAN
HANDLER_TIMEOUT_S = 10  # a client that sends its request line / headers / body slower than this is cut off
# LISTENER-DEADLINE-2540 (follow-up of CAST-RELAY-HARDEN-2540, deep review V-02): HANDLER_TIMEOUT_S bounds ONE socket read, so a
# client that drips a byte just inside it kept its thread for as long as it liked. The whole request - request line, headers AND the
# body (one request per connection, HTTP/1.0) - must now arrive within this deadline (services/lan_listener.RequestDeadline).
REQUEST_DEADLINE_S = 15.0
# SEC-2590-FIXES (security review 2.59 finding 2): the request line and headers must arrive within HEADER_DEADLINE_S (a LAN device sends
# them at once); only an authenticated request gets the rest of REQUEST_DEADLINE_S for its body. Without this, 16 idle sockets held
# every slot for 15 s each and could be reopened at once.
HEADER_DEADLINE_S = 3.0
MAX_CONNECTIONS = 16  # concurrent connections in total (each is one thread); read at every connection by the shared CappedServer
MAX_PER_SOURCE = 4  # concurrent connections from one source address
# SEC-2590-FIXES finding 2: sources that are not a registered recorder's address share this smaller pool; a registered recorder address
# is admitted even when every slot is taken (within MAX_PER_SOURCE), so unknown hosts on the LAN cannot shut the recorders out
OPEN_SLOTS = 8
LIMITED_RECENT_S = 600.0  # recorder health warns while a load refusal is younger than this
RATE_PER_SOURCE = 20  # requests per second per source address (token bucket, burst = the same number)
DRAIN_MAX = 16 * 1024  # a refused request's body is read up to this size before the answer (no reset on close)
PATHS = {"/SendAlarmStatus", "/SendAlarmData", "/SendKeepalive", "/SubscribeTimeOut", "/"}
TOKEN_RUN = re.compile(r"[0-9A-Fa-f]{32,}")  # SEC-2590-FIXES finding 5: a push token (32 hex) never reaches the log


class PushReceiver:
    def __init__(self, recorder_id: str, *, ipc: bool = False, heartbeat_s: int = 30, clock: Callable[[], float] = time.monotonic) -> None:
        self.recorder_id = recorder_id
        self.ipc = ipc
        self.heartbeat_s = heartbeat_s
        self._clock = clock
        self.started = clock()  # SEC-2590-FIXES finding 1: the start-up grace of `silent`
        self.tracker = AlarmTracker()
        self.last_message: float | None = None
        self.messages = 0
        self.invalid = 0
        self.unknown = 0  # PROVISION-V2-2590: XML of a shape this reader does not know (element names logged once)
        self.unknown_paths = 0
        self.timeouts = 0
        self._shapes_logged: set[tuple[str, ...]] = set()
        self._paths_logged: set[str] = set()
        self._lock = threading.Lock()

    def handle(self, path: str, body: bytes) -> list[ParsedAlert]:
        with self._lock:
            self.last_message = self._clock()
            self.messages += 1
            if path == "/SubscribeTimeOut":
                self.timeouts += 1
                return []
            if path == "/SendAlarmData":
                return []  # feature data (boxes, images): not used
            try:
                msg = px.parse_push(body)
            except ET.ParseError:
                names = px.element_names(body)
                if names is None:  # not XML at all
                    self.invalid += 1
                    return []
                self.unknown += 1
                self._log_shape(path, names)
                return []
            if not msg.get("known", True):  # a v2 alarmStatus message with nothing this reader understood
                self.unknown += 1
                self._log_shape(path, px.element_names(body) or [])
            if msg["kind"] != "status":
                return []
            status = msg["status"]
            if msg["channel"] is not None:  # v2: deviceInfo/channelId names the channel of id-less items
                status = {(k, msg["channel"] if i is None and k != "sensorAlarmIn" else i): v for (k, i), v in status.items()}
            # a push carries the kinds that changed (or only the active ones on v2): unlisted kinds keep their last level
            merged = {**{k: True for k in self.tracker.active()}, **status}
            before = self.tracker.overflow
            alerts = self.tracker.update(merged, ipc=self.ipc, device_time=msg["data_time"] or "")
            if msg.get("dropped") or self.tracker.overflow != before:
                # SEC-2590-FIXES finding 3: ids out of range, levels past MAX_PUSH_LEVELS or a full tracker - the rest of the message
                # is still read; the message counts once as invalid
                self.invalid += 1
            return alerts

    def _log_shape(self, path: str, names: list[str]) -> None:
        """Log an unknown body shape ONCE per shape (element names only: never a value, an attribute, an address or the token),
        so the first real v2 post teaches the format. At most 8 shapes per receiver."""
        key = (path, *names)
        if key in self._shapes_logged or len(self._shapes_logged) >= 8:
            return
        self._shapes_logged.add(key)
        log.warning("provision push (%s): unknown message shape on %s; elements: %s", self.recorder_id, path, ", ".join(names) or "none")

    def unknown_path(self, path: str) -> None:
        """An authenticated post to a path the listener does not serve (answered 404): counted, its name logged once (only
        letters, digits and `/._-`, at most 48 characters). SEC-2590-FIXES (security review 2.59 finding 5): in address mode the
        path still carries the token when the device was set up for token mode - every run of 32 or more hex digits is written
        as `<token>` BEFORE the name is cut to length, so no part of a token reaches the log."""
        clean = TOKEN_RUN.sub("<token>", "".join(ch for ch in path if ch.isascii() and (ch.isalnum() or ch in "/._-")))[:48]
        with self._lock:
            self.last_message = self._clock()  # the device is talking to us: the push path is alive
            self.unknown_paths += 1
            fresh = clean not in self._paths_logged and len(self._paths_logged) < 8
            if fresh:
                self._paths_logged.add(clean)
        if fresh:
            log.warning("provision push (%s): post to an unknown path %s (answered 404)", self.recorder_id, clean or "/")

    def stale(self) -> bool:
        """No message (alarm or heartbeat) for three heartbeat intervals: the push path is down; the caller falls back to
        sampling and records a coverage gap."""
        with self._lock:
            return self.last_message is None or self._clock() - self.last_message > 3 * self.heartbeat_s

    def silent(self) -> bool:
        """SEC-2590-FIXES finding 1: no message for three heartbeat intervals, counted from the last message or - before the first
        one - from this receiver's start (a recorder just started is not silent yet: its first heartbeat may be up to one interval
        away). Unlike `stale` (which starts the fallback poll at once), this is what the health of a push-only recorder reads."""
        with self._lock:
            since = self.last_message if self.last_message is not None else self.started
            return self._clock() - since > 3 * self.heartbeat_s

    def state(self) -> dict[str, Any]:
        with self._lock:
            age = None if self.last_message is None else round(self._clock() - self.last_message, 1)
            return {"messages": self.messages, "invalid": self.invalid, "unknown": self.unknown, "unknown_paths": self.unknown_paths,
                    "timeouts": self.timeouts, "last_message_age_s": age}


class PushListener:
    def __init__(self, sources: dict[str, PushReceiver], sink: Callable[[str, list[ParsedAlert]], None], *, host: str = "0.0.0.0", port: int = 0,
                 tokens: dict[str, tuple[PushReceiver, str | None]] | None = None) -> None:
        self.sources = dict(sources)  # source address -> receiver (address-authenticated recorders)
        self.tokens = dict(tokens or {})  # path token -> (receiver, required source address or None)
        self.sink = sink
        self.refused = 0
        listener = self

        class Handler(RequestDeadline, BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.0"  # one request per connection: no keep-alive to hold a thread (M1)
            timeout = HANDLER_TIMEOUT_S  # socket timeout for every read (slow headers / body are cut off)
            request_deadline_s = HEADER_DEADLINE_S  # the request line and headers; an authenticated body gets REQUEST_DEADLINE_S in all

            def log_message(self, fmt: str, *args: Any) -> None:  # never log request lines (addresses) or bodies
                return

            def _drain(self) -> None:
                """A refusal still reads a small body (up to DRAIN_MAX, within the request deadline): closing with unread
                bytes makes the OS send a reset, and the device then never sees the answer."""
                length = self.headers.get("Content-Length", "")
                n = int(length) if length.isdigit() else 0
                if 0 < n <= DRAIN_MAX:
                    try:
                        self.rfile.read(n)
                    except OSError:
                        pass

            def _answer(self, code: int) -> None:
                if code != 200:
                    self._drain()  # still inside the request deadline
                self.clear_deadline()  # the request is in: the answer is bounded by the socket timeout alone
                self.send_response(code)
                self.send_header("Content-Length", "0")
                self.end_headers()

            def do_GET(self) -> None:  # noqa: N802
                self._answer(405)

            def do_POST(self) -> None:  # noqa: N802
                self.close_connection = True
                if not listener.allow_rate(self.client_address[0]):
                    listener.rate_limited += 1
                    listener._last_rate_limited = time.monotonic()
                    self._answer(429)
                    return
                receiver, path = listener.route(self.client_address[0], self.path.split("?", 1)[0])
                if receiver is None:
                    listener.refused += 1
                    self.close_connection = True
                    self._answer(403)
                    return
                self.extend_deadline(REQUEST_DEADLINE_S)  # authenticated: the body may take the rest of the whole-request deadline
                length = self.headers.get("Content-Length", "")
                if path not in PATHS or not length.isdigit():
                    if path not in PATHS:
                        receiver.unknown_path(path)
                    self._answer(404 if path not in PATHS else 411)
                    return
                n = int(length)
                if n > MAX_BODY:
                    self.close_connection = True
                    self._answer(413)
                    return
                body = self.rfile.read(n)  # under the request deadline: a dripped body raises TimeoutError, the connection closes
                self._answer(200)
                try:
                    alerts = receiver.handle(path, body)
                    if alerts:
                        listener.sink(receiver.recorder_id, alerts)
                except Exception:  # noqa: BLE001 - one bad message never stops the listener
                    log.exception("provision push: message handling failed (recorder %s)", receiver.recorder_id)

        # LISTENER-DEADLINE-2540: the shared limiter of the LAN listeners (services/lan_listener.CappedServer) replaces this module's
        # own copy; the same caps (MAX_CONNECTIONS in total, MAX_PER_SOURCE per source address, read at every connection), over a
        # cap the socket is closed without a thread.
        self.rate_limited = 0
        self._last_rate_limited: float | None = None
        # SEC-2590-FIXES finding 2: the registered recorders' resolved addresses (any auth mode), for the reserved slots only - never
        # a credential (authentication stays `tokens` / `sources`)
        self.recorder_addresses: dict[str, PushReceiver] = {}
        self._buckets: dict[str, tuple[float, float]] = {}  # source -> (tokens, last refill)
        self._lock = threading.Lock()
        self._server = CappedServer((host, port), Handler, caps=lambda: (MAX_CONNECTIONS, MAX_PER_SOURCE),
                                    max_connections=MAX_CONNECTIONS, max_per_address=MAX_PER_SOURCE,
                                    known=self.known_address, open_cap=OPEN_SLOTS)
        self._thread: threading.Thread | None = None

    def known_address(self, source: str) -> bool:
        """A registered recorder's address: an address-authenticated recorder, a token route bound to an address, or a token-mode
        recorder's resolved address (SEC-2590-FIXES finding 2: these keep their slots; everyone else shares OPEN_SLOTS)."""
        return (source in self.recorder_addresses or source in self.sources
                or any(need == source for _r, need in list(self.tokens.values())))

    @property
    def limited(self) -> int:
        """Refusals for load: requests over the per-source rate plus connections closed over a cap (counts only, never who)."""
        return self.rate_limited + self._server.refused

    def limited_recently(self, window_s: float = LIMITED_RECENT_S) -> bool:
        """SEC-2590-FIXES finding 2: a load refusal (rate or slots) within the last `window_s` seconds."""
        last = max((t for t in (self._last_rate_limited, self._server.last_refused_at) if t is not None), default=None)
        return last is not None and time.monotonic() - last <= window_s

    def allow_rate(self, source: str) -> bool:
        now = time.monotonic()
        with self._lock:
            tokens, last = self._buckets.get(source, (float(RATE_PER_SOURCE), now))
            tokens = min(float(RATE_PER_SOURCE), tokens + (now - last) * RATE_PER_SOURCE)
            ok = tokens >= 1.0
            self._buckets[source] = (tokens - 1.0 if ok else tokens, now)
            if len(self._buckets) > 1024:  # bounded memory under address churn
                self._buckets.clear()
        return ok

    def unregister(self, receiver: PushReceiver) -> None:
        """Security review L4: drop every token / address route of a stopped or removed recorder."""
        for tok in [t for t, (r, _a) in self.tokens.items() if r is receiver]:
            self.tokens.pop(tok, None)
        for addr in [a for a, r in self.sources.items() if r is receiver]:
            self.sources.pop(addr, None)
        for addr in [a for a, r in self.recorder_addresses.items() if r is receiver]:
            self.recorder_addresses.pop(addr, None)

    def route(self, source: str, raw_path: str) -> tuple[PushReceiver | None, str]:
        """(receiver, the device path without the token) or (None, path) when the push is not authenticated."""
        parts = [p for p in raw_path.split("/") if p]
        if parts:
            hit = self.tokens.get(parts[0])
            if hit is not None:
                receiver, need_source = hit
                if need_source is not None and need_source != source:
                    return None, raw_path
                rest = "/" + "/".join(parts[1:])
                return receiver, rest if rest != "/" else "/SendAlarmStatus"
        receiver = self.sources.get(source)
        return receiver, raw_path

    @property
    def port(self) -> int:
        return int(self._server.server_address[1])

    def start(self) -> None:
        self._thread = threading.Thread(target=self._server.serve_forever, name="provision-push", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._server.shutdown()
        self._server.server_close()
        if self._thread is not None:
            self._thread.join(timeout=5)
