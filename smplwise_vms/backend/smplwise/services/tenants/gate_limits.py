"""TENANTS-GATE-2690: the rate limits of the residents' gate (docs/security/TENANTS_RESIDENT_GATE.md section 7, T13).

Every limit here is checked BEFORE any database read, from what the request itself carries: the client network (the listener's
trusted-proxy rule), a hash of the building-link header, the device id inside a credential (its tag is checked first) or behind a
session. A refusal is the generic "slow down" (429, `rate_limited`, Retry-After). The per-number caps are NOT here: they are counted
over the attempts in the database (section 6), so a restart does not reset them.

Windows are sliding (the times of the admitted requests in each window, bounded); a request is admitted only when every window it
belongs to has room, and only an admitted request is counted. Failures (an unknown building link, a body that timed out) are counted
separately and refuse further requests of that network before the database is reached. Refusals are counted per kind; the janitor
writes ONE audit row per kind and window (`flush_audit`), never an address.

Memory is bounded without forgetting a limit (security review 2026-12-15, M2):
* the installation-wide windows and the per-link windows (`FIXED`) live in their own store and are never evicted while they hold a
  time; their number is bounded by the installation windows themselves (a per-link series is only made by an admitted `pair/start`,
  and those are 300 an hour in all); empty ones are dropped by the janitor;
* the per-network and per-device windows live in a map of at most `max_keys` series; a series is evicted only when its windows are
  empty; when the map is full of live windows a request that needs a new series is refused (`limiter_full`) - a flood of new
  networks waits, it never resets anyone's limit."""
from __future__ import annotations

import threading
from collections import OrderedDict, deque
from dataclasses import dataclass, field
from typing import Any, Callable

Windows = tuple[tuple[float, int], ...]

FIXED: frozenset[str] = frozenset({"start_all", "link_read_all", "start_link"})
EVICT_SCAN = 64  # series looked at (oldest touched first) to make room for one new key
FULL_WAIT_S = 60


@dataclass(frozen=True)
class GateLimits:
    static_net: Windows = ((60.0, 120),)            # the page, its assets, and every unmatched path (a scan pays)
    link_read_net: Windows = ((60.0, 60),)
    link_read_all: Windows = ((60.0, 300),)
    unknown_link_net: Windows = ((60.0, 20),)        # unknown / dead links per network: then every link request of it waits
    start_net: Windows = ((600.0, 5), (86400.0, 20))
    start_link: Windows = ((3600.0, 60),)
    start_all: Windows = ((3600.0, 300),)
    verify_net: Windows = ((60.0, 10),)
    exchange_net: Windows = ((60.0, 30),)
    exchange_device: Windows = ((3600.0, 12),)
    session_net: Windows = ((60.0, 240),)           # requests with a session, per network, before the session is looked at
    read_device: Windows = ((60.0, 120),)
    write_device: Windows = ((3600.0, 20),)
    photo_device: Windows = ((3600.0, 10),)          # a later row's photo uploads (kind `photo`)
    download_net: Windows = ((3600.0, 30),)          # row LINK: the app package file, per client network (kind `download`; review M4:
                                                     # one building on one Wi-Fi; each file address serves 3 fetches)
    body_net: Windows = ((60.0, 60),)                # every request that reads a body pays here BEFORE the first read (M3)
    slow_body_net: Windows = ((600.0, 3),)           # bodies that timed out (408) per network: then its bodies wait (M3)
    max_keys: int = 20000


@dataclass
class GateLimiter:
    clock: Callable[[], float]
    limits: GateLimits = field(default_factory=GateLimits)

    def __post_init__(self) -> None:
        self._hits: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()  # per network / device: evicted only when empty
        self._fixed: dict[tuple[str, str], deque[float]] = {}  # installation-wide and per link: never evicted while live
        self._refused: dict[str, int] = {}
        self._lock = threading.Lock()

    def _windows(self, name: str) -> Windows:
        return getattr(self.limits, name)

    def _prune(self, name: str, series: deque[float], now: float) -> None:
        longest = max(w for w, _n in self._windows(name))
        while series and series[0] <= now - longest:
            series.popleft()

    def _get(self, name: str, key: str) -> deque[float] | None:
        k = (name, key)
        if name in FIXED:
            return self._fixed.get(k)
        series = self._hits.get(k)
        if series is not None:
            self._hits.move_to_end(k)
        return series

    def _room(self, need: int, now: float) -> bool:
        """Room for `need` new per-network series: empty series are evicted (the least recently touched first); a live one is never
        dropped - it moves to the back. False when the map stays full of live windows."""
        scanned = 0
        while len(self._hits) + need > self.limits.max_keys and scanned < EVICT_SCAN and self._hits:
            k = next(iter(self._hits))
            series = self._hits[k]
            self._prune(k[0], series, now)
            if series:
                self._hits.move_to_end(k)
            else:
                del self._hits[k]
            scanned += 1
        return len(self._hits) + need <= self.limits.max_keys

    def _wait(self, name: str, key: str, now: float) -> float:
        series = self._get(name, key)
        if not series:
            return 0.0
        wait = 0.0
        self._prune(name, series, now)
        for window, most in self._windows(name):
            inside = [t for t in series if t > now - window]
            if len(inside) >= most:
                wait = max(wait, inside[len(inside) - most] + window - now)
        return wait

    def _count(self, name: str, key: str, now: float) -> None:
        k = (name, key)
        if name in FIXED:
            series = self._fixed.setdefault(k, deque())
        else:
            series = self._hits.get(k)
            if series is None:
                series = self._hits[k] = deque()
        series.append(now)
        cap = max(n for _w, n in self._windows(name))
        while len(series) > cap:
            series.popleft()

    def admit(self, kind: str, checks: list[tuple[str, str]], *, also_over: list[tuple[str, str]] = ()) -> int | None:
        """None when every window of `checks` has room (then each is counted once); else the seconds to wait. `also_over`: failure
        windows that refuse when full but are not counted here."""
        now = self.clock()
        with self._lock:
            wait = max([self._wait(n, k, now) for n, k in (*checks, *also_over)] or [0.0])
            if wait > 0:
                self._refused[kind] = self._refused.get(kind, 0) + 1
                return max(1, int(wait + 0.999))
            new = {(n, k) for n, k in checks if n not in FIXED and (n, k) not in self._hits}
            if new and not self._room(len(new), now):
                self._refused[kind] = self._refused.get(kind, 0) + 1
                self._refused["limiter_full"] = self._refused.get("limiter_full", 0) + 1
                return FULL_WAIT_S
            for n, k in checks:
                self._count(n, k, now)
        return None

    def fail(self, name: str, key: str) -> None:
        """Count one failure (an unknown link, a body that timed out); under a flood with no room left it is not counted."""
        now = self.clock()
        with self._lock:
            if name in FIXED or (name, key) in self._hits or self._room(1, now):
                self._count(name, key, now)

    def note(self, kind: str) -> None:
        """Count a refusal decided outside the windows (a body read refused or timed out) for the audit row."""
        with self._lock:
            self._refused[kind] = self._refused.get(kind, 0) + 1

    def refused(self) -> dict[str, int]:
        with self._lock:
            return dict(self._refused)

    def sweep(self) -> int:
        """Drop the empty installation-wide and per-link series (the janitor). Returns how many went."""
        now = self.clock()
        with self._lock:
            empty = []
            for k, series in self._fixed.items():
                self._prune(k[0], series, now)
                if not series:
                    empty.append(k)
            for k in empty:
                del self._fixed[k]
        return len(empty)

    def flush_audit(self, db: Any) -> int:
        """One audit row per kind with the refusals since the last flush (no address, no key). Returns the rows written."""
        self.sweep()
        with self._lock:
            counts, self._refused = self._refused, {}
        if not counts:
            return 0
        from ...audit import audit

        with db.connection(label="tenants.gate.rate.audit") as conn:
            for kind, n in sorted(counts.items()):
                audit(conn, actor=None, action="tenants.gate.rate_limited", decision="denied", resource_type="tenant_gate", resource_id=kind,
                      reason="rate_limited", details={"kind": kind, "count": n})
        return len(counts)
