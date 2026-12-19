"""CR-038 log hygiene of the public listener (spec 10.4 / 17, review T16) and its health counters.

What the public listener writes to the add-on log, and nothing else:
- `smplwise.tickets.public` - the request line, one stable schema (code review 5.7): `public request method=GET
  route=/t/r/{rid} status=404 ms=3 cost=unknown drain_ms=0 body_ms=0` - the ROUTE TEMPLATE, never the path (the redeem id
  is in the path), and what the request cost (ratelimit.RequestCost.charges). Written at INFO for every 4xx and 1 in
  SAMPLE_EVERY 2xx / 3xx, at WARNING for a 5xx, at DEBUG otherwise - and never more than LINES_PER_MINUTE INFO / WARNING
  lines a minute (a flood is counted in `log_lines_suppressed`, not written). Never a header, a body, a query string, a
  client address, a token, a code, a session value or a phone number.
- `smplwise.tickets.public.http` - what uvicorn's protocol layer of THIS listener reports, through `ProtocolLog`, which the
  listener's protocol class uses instead of the process-wide `uvicorn.error` logger:
  * "Invalid HTTP request received." is dropped and counted (other uvicorn versions attach raw request bytes to it);
  * "Exceeded concurrency limit." is counted and written at most once a minute, with the count;
  * WebSocket / upgrade notices are dropped and counted;
  * "Exception in ASGI application" is written as the exception TYPE and its innermost frame only - never the message, never
    the traceback text (an exception message can quote a value);
  * any other record is written as its fixed template WITHOUT its arguments, and only at WARNING or above (uvicorn's TRACE
    lines carry client addresses).
- uvicorn's access log is never involved: the listener's protocol does not log access lines at all (public_server), and the
  process-wide `uvicorn.access` / `uvicorn.error` loggers are left exactly as the main app configured them (setting
  `access_log=False` on a uvicorn Config would have switched off the MAIN app's access log too - uvicorn 0.53
  `Config.configure_logging` changes the shared logger).

`PublicStats` is what the health route (spec 17: "public listener running + last request + last 5xx + rate-limit trips last
24 h + dropped invalid-request records") reads; one instance per listener."""
from __future__ import annotations

import collections
import logging
import os
import threading
import time
import traceback
from typing import Any, Callable, Iterable

from .ratelimit import MinuteCounter
from ...test_reset import register_reset

REQUEST_LOG = logging.getLogger("smplwise.tickets.public")
SERVER_LOG = logging.getLogger("smplwise.tickets.public.http")

INVALID_REQUEST = "Invalid HTTP request received."
CONCURRENCY = "Exceeded concurrency limit."
EXCEPTION = "Exception in ASGI application"
UPGRADE_NOTICES = ("Unsupported upgrade request.", "No supported WebSocket library detected")
CONCURRENCY_NOTE_EVERY_S = 60.0
SAMPLE_EVERY = 100  # 1 in N successful requests is written at INFO
LINES_PER_MINUTE = 60  # INFO / WARNING request lines at most per minute
LINK_TROUBLE_KEYS = 32  # links tracked in the health counters (busy / wasted uploads)


def exception_summary(exc: BaseException | None) -> str:
    """`TypeName at file.py:123` - the type and the innermost frame of an exception, never its message."""
    if exc is None:
        return "unknown error"
    frames = traceback.extract_tb(exc.__traceback__) if exc.__traceback__ else []
    where = f" at {os.path.basename(frames[-1].filename)}:{frames[-1].lineno}" if frames else ""
    return f"{type(exc).__name__}{where}"


class PublicStats:
    """Health counters of one public listener. Thread safe.

    HEALTH-PUBLIC-LINES-2730: beside the totals since the start, the requests and the 5xx answers of the last 24 hours, and of the
    counter names given in `recent` (the residents' gate: `client_trusted_no_header`) - a health line that reads these turns green
    again a day after the last case, not at the next restart."""

    def __init__(self, clock: Callable[[], float] = time.time, *, recent: Iterable[str] = ()) -> None:
        self._clock = clock
        self._lock = threading.Lock()
        self.requests = 0
        self.by_class: collections.Counter[str] = collections.Counter()
        self.counters: collections.Counter[str] = collections.Counter()
        self.last_request_at: float | None = None
        self.last_5xx_at: float | None = None
        self.started_at: float | None = None
        self.rate_limited = MinuteCounter(clock)
        self.requests_24h = MinuteCounter(clock)
        self.errors_24h = MinuteCounter(clock)
        self.recent: dict[str, MinuteCounter] = {name: MinuteCounter(clock) for name in recent}  # fixed at the start
        self.links: dict[str, collections.Counter[str]] = {}
        self.last_probe: dict[str, Any] | None = None
        self.decode_ms: collections.Counter[str] = collections.Counter()

    DECODE_BUCKETS = (100, 300, 1000, 3000)

    def observe_decode(self, ms: int) -> None:
        """One image decode's duration into a coarse histogram (code review V6: the decode cost per upload is visible)."""
        label = next((f"<{b}" for b in self.DECODE_BUCKETS if ms < b), f">={self.DECODE_BUCKETS[-1]}")
        with self._lock:
            self.decode_ms[label] += 1

    def note_link(self, link_id: str, what: str) -> None:
        """Per-link trouble for the health page (code review V2: which link's uploads are refused `busy`, which link pays for
        uploads that store nothing - a trickler). At most LINK_TROUBLE_KEYS links; the quietest is dropped for a new one."""
        key = str(link_id)[:12]
        with self._lock:
            c = self.links.get(key)
            if c is None:
                if len(self.links) >= LINK_TROUBLE_KEYS:
                    quietest = min(self.links, key=lambda k: sum(self.links[k].values()))
                    del self.links[quietest]
                c = self.links[key] = collections.Counter()
            c[what] += 1

    def note_probe(self, *, peer: str | None, source: str, nonce: str | None) -> None:
        """What the last `GET /t/healthz` saw (code review V3 / W13): the TCP peer and whether the client address came from the
        trusted header. The settings route's address probe fetches the public URL with a random nonce and reads this back:
        it then knows where cloudflared really connects from, and whether the trusted-proxy rule holds."""
        with self._lock:
            self.last_probe = {"at": self._clock(), "peer": (peer or "")[:64], "source": source, "nonce": nonce}

    def request(self, status: int) -> None:
        now = self._clock()
        with self._lock:
            self.requests += 1
            self.by_class[f"{status // 100}xx"] += 1
            self.last_request_at = now
            if status >= 500:
                self.last_5xx_at = now
        self.requests_24h.add()
        if status >= 500:
            self.errors_24h.add()
        if status == 429:
            self.rate_limited.add()

    def bump(self, name: str, n: int = 1) -> None:
        with self._lock:
            self.counters[name] += n
        series = self.recent.get(name)
        if series is not None:
            series.add(n)

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {"requests": self.requests, "by_class": dict(self.by_class), "counters": dict(self.counters),
                    "last_request_at": self.last_request_at, "last_5xx_at": self.last_5xx_at, "started_at": self.started_at,
                    "rate_limited_24h": self.rate_limited.total(),
                    "requests_24h": self.requests_24h.total(), "errors_24h": self.errors_24h.total(),
                    "recent_24h": {name: series.total() for name, series in self.recent.items()},
                    "links": {k: dict(v) for k, v in self.links.items()},
                    "last_probe": dict(self.last_probe) if self.last_probe else None,
                    "decode_ms": dict(self.decode_ms)}


class LineBudget:
    """The request-line sampler: 1 in `sample_every` successes, every 4xx / 5xx, at most `per_minute` lines a minute (GATE-EDGE-VISIBILITY-2730:
    the residents' gate keeps one of its own, and a second one for its failure line)."""

    def __init__(self, clock: Callable[[], float] = time.monotonic, *, per_minute: int = LINES_PER_MINUTE,
                 sample_every: int = SAMPLE_EVERY) -> None:
        self._clock = clock
        self._per_minute = per_minute
        self._sample_every = sample_every
        self._lock = threading.Lock()
        self._seen = 0
        self._minute = -1
        self._used = 0

    def admit(self, status: int) -> bool:
        with self._lock:
            if status < 400:
                self._seen += 1
                if self._seen % self._sample_every != 1 % self._sample_every:
                    return False
            minute = int(self._clock() // 60)
            if minute != self._minute:
                self._minute, self._used = minute, 0
            if self._used >= self._per_minute:
                return False
            self._used += 1
            return True


_LINES = LineBudget()


def log_request(method: str, template: str, status: int, duration_ms: float, *, cost: str = "none", drain_ms: int = 0,
                body_ms: int = 0, stats: PublicStats | None = None) -> None:
    """The request line (see the module docstring). Every argument is ours: a method (8 characters at most), a route
    TEMPLATE, numbers and RequestCost.charges - nothing the client chose."""
    level = logging.WARNING if status >= 500 else logging.INFO
    args = (method, template, status, int(duration_ms), cost, int(drain_ms), int(body_ms))
    if REQUEST_LOG.isEnabledFor(level):
        if _LINES.admit(status):
            REQUEST_LOG.log(level, _LINE, *args)
            return
        if status >= 400 and stats is not None:
            stats.bump("log_lines_suppressed")
    if REQUEST_LOG.isEnabledFor(logging.DEBUG):
        REQUEST_LOG.debug(_LINE, *args)


GATE_LOG = logging.getLogger("smplwise.tenants.gate")
_GATE_LINE = "gate request method=%s route=%s status=%d ms=%d source=%s"


def log_gate_request(budget: LineBudget, method: str, template: str, status: int, duration_ms: float, source: str, *,
                     stats: PublicStats | None = None) -> None:
    """GATE-EDGE-VISIBILITY-2730: the residents' gate's request line, the tickets edge's rules (see the module docstring): the ROUTE
    TEMPLATE, never the path; `source` is where the client address came from (a word, never the address); INFO for every 4xx and 1 in
    SAMPLE_EVERY successes, WARNING for a 5xx, never more than the budget's lines a minute (the rest is counted in
    `log_lines_suppressed`). Every argument is ours - nothing the client chose."""
    level = logging.WARNING if status >= 500 else logging.INFO
    args = (method[:8], template, status, int(duration_ms), source)
    if GATE_LOG.isEnabledFor(level):
        if budget.admit(status):
            GATE_LOG.log(level, _GATE_LINE, *args)
            return
        if status >= 400 and stats is not None:
            stats.bump("log_lines_suppressed")
    if GATE_LOG.isEnabledFor(logging.DEBUG):
        GATE_LOG.debug(_GATE_LINE, *args)


_LINE = "public request method=%s route=%s status=%d ms=%d cost=%s drain_ms=%d body_ms=%d"


class ProtocolLog:
    """Stands in for the `logging.Logger` uvicorn's H11Protocol / RequestResponseCycle use (`level`, `log`, `warning`, `error`,
    `info`, `debug`, `exception`, `isEnabledFor`). See the module docstring for what passes."""

    level = logging.WARNING  # the protocol's TRACE branches test `logger.level <= TRACE`; this keeps them off

    def __init__(self, stats: PublicStats, logger: logging.Logger = SERVER_LOG, clock: Callable[[], float] = time.monotonic) -> None:
        self.stats = stats
        self.logger = logger
        self._clock = clock
        self._lock = threading.Lock()
        self._concurrency_pending = 0
        self._concurrency_noted_at: float | None = None

    def isEnabledFor(self, level: int) -> bool:  # noqa: N802 - the Logger API
        return level >= logging.WARNING and self.logger.isEnabledFor(level)

    def log(self, level: int, msg: object, *args: Any, exc_info: Any = None, **_kw: Any) -> None:
        text = str(msg)
        if text.startswith(INVALID_REQUEST):
            self.stats.bump("invalid_requests")
            return
        if text.startswith(UPGRADE_NOTICES):
            self.stats.bump("upgrade_refused")
            return
        if text.startswith(CONCURRENCY):
            self.stats.bump("concurrency_refusals")
            with self._lock:
                self._concurrency_pending += 1
                now = self._clock()
                if self._concurrency_noted_at is not None and now - self._concurrency_noted_at < CONCURRENCY_NOTE_EVERY_S:
                    return
                n, self._concurrency_pending, self._concurrency_noted_at = self._concurrency_pending, 0, now
            self.logger.warning("public listener: %d request(s) refused at the concurrency limit", n)
            return
        if level < logging.WARNING:
            return
        if text.startswith(EXCEPTION):
            self.stats.bump("unhandled_errors")
            exc = exc_info if isinstance(exc_info, BaseException) else None
            self.logger.error("public listener: unhandled error (%s)", exception_summary(exc))
            return
        self.logger.log(level, "public listener: %s", text[:200])  # the template only, never its arguments

    def debug(self, msg: object, *args: Any, **kw: Any) -> None:
        self.log(logging.DEBUG, msg, *args, **kw)

    def info(self, msg: object, *args: Any, **kw: Any) -> None:
        self.log(logging.INFO, msg, *args, **kw)

    def warning(self, msg: object, *args: Any, **kw: Any) -> None:
        self.log(logging.WARNING, msg, *args, **kw)

    def error(self, msg: object, *args: Any, **kw: Any) -> None:
        self.log(logging.ERROR, msg, *args, **kw)

    def exception(self, msg: object, *args: Any, **kw: Any) -> None:
        kw.setdefault("exc_info", None)
        self.log(logging.ERROR, msg, *args, **kw)

    def critical(self, msg: object, *args: Any, **kw: Any) -> None:
        self.log(logging.CRITICAL, msg, *args, **kw)


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    with _LINES._lock:
        _LINES._seen, _LINES._minute, _LINES._used = 0, -1, 0


register_reset(__name__, ("_LINES",), _reset_for_tests)  # SINGLETONS-REST-2480 group 5: module-level tables (tests/test_singletons_registered.py)
