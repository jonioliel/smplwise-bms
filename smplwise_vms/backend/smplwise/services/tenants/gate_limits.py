"""TENANTS-GATE-2690: the rate limits of the residents' gate (docs/security/TENANTS_RESIDENT_GATE.md section 7, T13).

Every limit here is checked BEFORE any database read, from what the request itself carries: the client network (the listener's
trusted-proxy rule), a hash of the building-link header, the device id inside a credential (its tag is checked first) or behind a
session. A refusal is the generic "slow down" (429, `rate_limited`, Retry-After). The per-number caps are NOT here: they are counted
over the attempts in the database (section 6), so a restart does not reset them.

Windows are sliding (the times of the admitted requests in each window, bounded); a request is admitted only when every window it
belongs to has room, and only an admitted request is counted. Failures (an unknown building link) are counted separately and refuse
further link requests of that network before the database is reached. Refusals are counted per kind; the janitor writes ONE audit row per
kind and window (`flush_audit`), never an address."""
from __future__ import annotations

import threading
from collections import OrderedDict, deque
from dataclasses import dataclass, field
from typing import Any, Callable

Windows = tuple[tuple[float, int], ...]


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
    download_net: Windows = ((3600.0, 6),)           # row LINK: the app package file, per client network (kind `download`)
    max_keys: int = 20000


@dataclass
class GateLimiter:
    clock: Callable[[], float]
    limits: GateLimits = field(default_factory=GateLimits)

    def __post_init__(self) -> None:
        self._hits: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()
        self._refused: dict[str, int] = {}
        self._lock = threading.Lock()

    def _windows(self, name: str) -> Windows:
        return getattr(self.limits, name)

    def _series(self, name: str, key: str, create: bool) -> deque[float] | None:
        k = (name, key)
        series = self._hits.get(k)
        if series is None and create:
            series = self._hits[k] = deque()
            while len(self._hits) > self.limits.max_keys:
                self._hits.popitem(last=False)
        elif series is not None:
            self._hits.move_to_end(k)
        return series

    def _wait(self, name: str, key: str, now: float) -> float:
        series = self._series(name, key, create=False)
        if not series:
            return 0.0
        wait = 0.0
        longest = max(w for w, _n in self._windows(name))
        while series and series[0] <= now - longest:
            series.popleft()
        for window, most in self._windows(name):
            inside = [t for t in series if t > now - window]
            if len(inside) >= most:
                wait = max(wait, inside[len(inside) - most] + window - now)
        return wait

    def _count(self, name: str, key: str, now: float) -> None:
        series = self._series(name, key, create=True)
        assert series is not None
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
            for n, k in checks:
                self._count(n, k, now)
        return None

    def fail(self, name: str, key: str) -> None:
        with self._lock:
            self._count(name, key, self.clock())

    def refused(self) -> dict[str, int]:
        with self._lock:
            return dict(self._refused)

    def flush_audit(self, db: Any) -> int:
        """One audit row per kind with the refusals since the last flush (no address, no key). Returns the rows written."""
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
