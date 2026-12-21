"""TENANTS-GATE-2690: the rate limits of the residents' gate (docs/security/TENANTS_RESIDENT_GATE.md section 7, T13).

Every limit here is checked BEFORE any database read, from what the request itself carries: the client network (the listener's
trusted-proxy rule), a hash of the building-link header, the device id inside a credential (its tag is checked first) or behind a
session. A refusal is the generic "slow down" (429, `rate_limited`, Retry-After). The per-number caps are NOT here: they are counted
over the attempts in the database (section 6), so a restart does not reset them.

Windows are sliding (the times of the admitted requests in each window, bounded); a request is admitted only when every window it
belongs to has room, and only an admitted request is counted (the installation's and a link's pairing windows are checked at the
edge and counted by the route once the link resolved, so a made-up link spends neither - round-3 review G5; GATE-PUBLIC-HARDEN-2730:
the same for a network's share of a link's pairing window and for the installation's link-read window). Failures (an unknown building link) are counted separately and refuse
further requests of that network before the database is reached; slow bodies are counted too (`slow_body_net`), but they only shorten
that network's read deadline - they never refuse anything (delta review N2: a network loses time, it is never locked). Refusals are
counted per kind; the janitor writes ONE audit row per kind and window (`flush_audit`), never an address.

Memory is bounded without forgetting a limit (security review 2026-12-15, M2):
* the installation-wide windows and the per-link windows (`FIXED`) live in their own store and are never evicted while they hold a
  time; their number is bounded by the installation windows themselves (a per-link series is only made by a `pair/start` whose link
  resolved - the route counts it then, the edge only reads it - and those are 300 an hour in all); empty ones are dropped by the
  janitor;
* the per-network and per-device windows live in a map of at most `max_keys` series; a series is evicted only when its windows are
  empty. When the map is full of live windows, a request that needs a new series is charged to ONE shared overflow series of that
  window (`OVERFLOW`, kept with the fixed ones) instead (delta review N4): while a flood lasts, every new client shares the budget of
  one network - new clients lose rate, nobody is locked out, and no live window is forgotten (`limiter_full` counts these requests).
  Evicting the oldest live series instead was not taken: it would let a flood reset a device's write budget and a network's
  unknown-link failures, which the M2 fix closed. TENANTS-ANSWERS-A-2690 (owner Q55): the table's size and this behaviour are
  settings (`gate.tracking_size`, `gate.tracking_full`); `drop_oldest` - the owner's option b, never the default - forgets the least
  recently used live series of the MAP only (per-network windows: a network's join and unknown-link counts start again); the device,
  link and installation windows live in the fixed store and are never forgotten;
* the per-device windows (`DEVICE`) live in the fixed store too (delta review 2, R4): their keys are device ids from a session the
  gate opened or from a credential whose tag this installation made, so their number is bounded by the paired devices - a flood of
  strangers never pushes a resident's window out and never sends it to an overflow series;
* a window longer than ten minutes (`start_net`, row LINK's hour-long `download_net`) may take at most `1/LONG_SHARE` of the map
  (R4): a new client of such a window beyond that share uses the window's overflow series, so one request a few seconds cannot fill
  the whole map with series that live an hour or a day. The share counts live series only: every janitor tick (`sweep`) drops the
  map's empty series too (round-3 review G1 - before that, five thousand networks seen once since the start kept the share taken
  for good);
* one rule places a key, for a count and for a read alike (`_place`, round-3 review G2 / G4 and row LINK's L3): its own series when
  it has one, or when there is room for one (empty series are evicted first) and its window is not crowded; else the window's shared
  overflow series, with the same cap. A new network is always measured - never read on a series that does not exist while its count
  would go to the shared one.
A refusal decided after the windows were counted - every processing slot taken (503) - gives the counts back (`refund`, R1): a
"busy, retry in a second" answer spends nothing of the caller's windows."""
from __future__ import annotations

import ipaddress
import threading
from collections import OrderedDict, deque
from dataclasses import dataclass, field
from typing import Any, Callable

Windows = tuple[tuple[float, int], ...]

# GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-LINK-SHARE): `start_link_net` is one client network's share of a building link's join window.
# It is kept with the fixed store: a series is only made by a `pair/start` whose link resolved (the route counts it then, the edge only
# reads it), so their number is bounded by the installation's join window, like the per-link series.
FIXED: frozenset[str] = frozenset({"start_all", "link_read_all", "start_link", "start_link_net"})
DEVICE: frozenset[str] = frozenset({"read_device", "write_device", "photo_device", "exchange_device"})  # kept with the fixed (R4)
LONG_S = 600.0  # a window longer than this ...
LONG_SHARE = 4  # ... takes at most 1/LONG_SHARE of the map (R4)
EVICT_SCAN = 64  # series looked at (oldest touched first) to make room for one new key
OVERFLOW = "~overflow"  # the key of the shared series new clients use while the map is full of live windows (N4)
CAPPED_WINDOW = "start_net"  # Q5: the health page counts the networks this window refused in the last day
CAPPED_MAX = 1000  # ... at most this many remembered (a count only; the page never shows a network)
CAPPED_SPAN_S = 86400.0
# GATE-PUBLIC-HARDEN-2730 (row GATE-JOIN-LINK-SHARE): the join windows of a building link and of the installation follow the per-network
# join settings (`join_windows`), and one consistency check holds them (`join_problem`, run by the settings before they save and by the
# gate before it applies them): a client network takes at most a share (NET_SHARE) of a building's join hour, and one building at most
# 1/LINK_SHARE of the installation's.
# GATE-JOIN-LIMITS-2730 (internal review of the 2.73 public surface, M-1): the share is two thirds of the building's hour, so a network
# has the ten-minute shape of its own limit AND room in the hour. At the default settings one network joins 20 in ten minutes (its own
# window, `start_net`, which holds in every building) and 40 an hour per building (the share), and leaves 20 of the building's 60 to the
# other networks. A third (20 an hour) was the share before: the residents of one cellular carrier waited after 20 for up to an hour,
# while before GATE-PUBLIC-HARDEN-2730 one network had 20 in ten minutes and 60 an hour. A raised `gate.join_per_10min` holds for ten
# minutes; an hour gives two thirds of the building's window, which grows with it.
BUILDING_PER_NET = 3  # a building's join hour is three of a network's ten-minute limits (at least BUILDING_HOUR_MIN)
NET_SHARE = (2, 3)  # one client network takes at most two thirds of a building's join hour (GATE-JOIN-LIMITS-2730)
LINK_SHARE = 5
BUILDING_HOUR_MIN = 60  # the building's join window at the default settings (60 an hour, docs/security/TENANTS_RESIDENT_GATE.md s.7)
INSTALLATION_HOUR_MIN = 300  # ... and the installation's (300 an hour)
# GATE-JOIN-LIMITS-2730 (review M-2): joining counts an IPv6 client by its /48 - the prefix the shared reading pool already counts by
# (gate_app._reading_key, R2) and the usual largest assignment to one site, so one site counts as one network however its addresses are
# split. Many phones of one carrier may share a /48, as they share an address behind IPv4 carrier NAT: the per-network join settings
# were widened for that (owner answer Q5).
# GATE-WINDOWS-V6-48-2750: every window counted per client network is keyed by a prefix too (`NET_WINDOWS`), so one host with a /48 cannot
# hold 65,536 series in each (the limiter's table is bounded). Joining keeps the /48 (above); the other windows' values are set for one
# household, which a provider assigns a /56 (review M3-1: neighbours of one provider share a /48), so they count by the /56 -
# 256 series for a /48. The reading pool and the download slots (concurrency, not a budget) keep the /48.
JOIN_V6_PREFIX = 48
WINDOW_V6_PREFIX = 56
NET_WINDOWS: frozenset[str] = frozenset({"static_net", "link_read_net", "unknown_link_net", "start_net", "verify_net", "exchange_net",
                                         "session_net", "download_net", "body_net", "slow_body_net"})
JOIN_NET_WINDOWS: frozenset[str] = frozenset({"start_net"})  # counted by the /48 (`net_key`); the others of NET_WINDOWS by the /56
# the health page counts the building links (and the installation) whose join window was full, and the building links in which one
# network's share refused a request (GATE-JOIN-LIMITS-2730) - by the link's hash, never a network
FULL_TRACKED = ("start_link", "start_all", "start_link_net")


def _prefix_key(net: str, prefix: int) -> str:
    try:
        n = ipaddress.ip_network(net, strict=False)
    except ValueError:
        return net
    return str(n.supernet(new_prefix=prefix)) if n.version == 6 and n.prefixlen > prefix else net


def net_key(net: str) -> str:
    """The key a client network is counted under for joining, the reading pool and the download slots: IPv6 by its /48, any other key
    (an IPv4 /24, `unknown`) as it is. A count only - never shown."""
    return _prefix_key(net, JOIN_V6_PREFIX)


def window_key(net: str) -> str:
    """The key a client network is counted under in the per-network windows other than joining: IPv6 by its /56 (a household), any
    other key as it is. A count only - never shown."""
    return _prefix_key(net, WINDOW_V6_PREFIX)


join_key = net_key  # the name GATE-JOIN-LIMITS-2730 gave it: joining counts a network the same way


def share_key(link_hash: str, net: str) -> str:
    """The key of one client network's share of a building link's join window (`start_link_net`): the link's hash and the network as
    joining counts it (`join_key`). Never shown or stored; what a refusal remembers is the part before the slash (`share_building`)."""
    return f"{link_hash}/{join_key(net)}"


def share_building(key: str) -> str:
    """The building link (its hash) of a share's key - the network part is dropped (GATE-JOIN-LIMITS-2730: counted per building)."""
    return key.partition("/")[0]


def join_windows(per_10min: int, per_day: int) -> dict[str, Windows]:
    """The join windows for the per-network settings (`gate.join_per_10min`, `gate.join_per_day`): the network's own, its share of a
    building's hour (NET_SHARE of it, never below its ten-minute limit), the building's (BUILDING_PER_NET ten-minute limits, at least
    BUILDING_HOUR_MIN an hour) and the installation's (LINK_SHARE buildings, at least INSTALLATION_HOUR_MIN an hour)."""
    building = max(BUILDING_HOUR_MIN, BUILDING_PER_NET * int(per_10min))
    num, den = NET_SHARE
    return {"start_net": ((600.0, int(per_10min)), (86400.0, int(per_day))),
            "start_link_net": ((3600.0, building * num // den),),
            "start_link": ((3600.0, building),),
            "start_all": ((3600.0, max(INSTALLATION_HOUR_MIN, LINK_SHARE * building)),)}


def join_problem(limits: "GateLimits") -> str | None:
    """The consistency check of the join windows (None = consistent): a network's ten-minute limit fits in its share of a building's
    window (`network_above_share`), the share is at most two thirds of the building's window (`share_above_two_thirds`: one network
    never fills a building by itself), and one building's window is at most 1/LINK_SHARE of the installation's (`building_above_fifth`).
    Windows of one hour are compared (the share, the building, the installation); the network's ten-minute count is compared with the
    share's hour."""
    net10 = min(n for w, n in limits.start_net if w <= LONG_S)
    share = max(n for _w, n in limits.start_link_net)
    building = max(n for _w, n in limits.start_link)
    installation = max(n for _w, n in limits.start_all)
    num, den = NET_SHARE
    if net10 > share:
        return "network_above_share"
    if share * den > building * num:
        return "share_above_two_thirds"
    if building * LINK_SHARE > installation:
        return "building_above_fifth"
    return None


@dataclass(frozen=True)
class GateLimits:
    static_net: Windows = ((60.0, 120),)            # the page, its assets, and every unmatched path (a scan pays)
    link_read_net: Windows = ((60.0, 60),)
    link_read_all: Windows = ((60.0, 300),)
    unknown_link_net: Windows = ((60.0, 20),)        # unknown / dead links per network: then every link request of it waits
    start_net: Windows = ((600.0, 20), (86400.0, 100))  # TENANTS-ANSWERS-A-2690 Q5: widened (one cellular carrier = one network);
    #                                                    the settings gate.join_per_10min / gate.join_per_day replace it
    #                                                    (IPv6 counted by the /48, `join_key` - GATE-JOIN-LIMITS-2730)
    start_link_net: Windows = ((3600.0, 40),)       # one network's share of a building's hour: two thirds (GATE-JOIN-LIMITS-2730)
    start_link: Windows = ((3600.0, 60),)            # these three follow the settings (`join_windows`; the defaults are its values
    start_all: Windows = ((3600.0, 300),)            # for the default settings)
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
    slow_body_net: Windows = ((600.0, 6),)           # bodies that were slow or timed out, per network: then its bodies get the
    #                                                  short read deadline (N2: the network loses time, nothing is refused)
    max_keys: int = 20000  # Q55: a complex of 1,000 residents (2 phones, 2 networks each) holds 4,000 join series < max_keys / LONG_SHARE
    when_full: str = "shared_slow"  # Q55: `shared_slow` (review N4) | `drop_oldest` (the owner's option b, a setting)


@dataclass
class GateLimiter:
    clock: Callable[[], float]
    limits: GateLimits = field(default_factory=GateLimits)

    def __post_init__(self) -> None:
        self._hits: OrderedDict[tuple[str, str], deque[float]] = OrderedDict()  # per network: evicted only when empty
        self._names: dict[str, int] = {}  # series of the map per window name (the share of a long window, R4)
        self._fixed: dict[tuple[str, str], deque[float]] = {}  # installation-wide, per link, per device, overflow: never evicted while live
        self._refused: dict[str, int] = {}
        self._capped: OrderedDict[str, float] = OrderedDict()  # Q5: network -> the last time its join window was full
        # GATE-PUBLIC-HARDEN-2730: building link (its hash) / installation -> the last time its join window refused a request;
        # GATE-JOIN-LIMITS-2730: `start_link_net` -> building link (its hash, never the network) -> the last time a network's share refused
        self._window_full: dict[str, OrderedDict[str, float]] = {name: OrderedDict() for name in FULL_TRACKED}
        self._full_at: float | None = None  # Q55: the last time a request found the map full of live windows
        self._lock = threading.Lock()

    @staticmethod
    def _k(name: str, key: str) -> str:
        """The key a window counts `key` under: a per-network window by `net_key` (joining) or `window_key` (the others; GATE-WINDOWS-V6-48-2750), every other as it is."""
        if name not in NET_WINDOWS:
            return key
        return net_key(key) if name in JOIN_NET_WINDOWS else window_key(key)

    def _windows(self, name: str) -> Windows:
        return getattr(self.limits, name)

    def _prune(self, name: str, series: deque[float], now: float) -> None:
        longest = max(w for w, _n in self._windows(name))
        while series and series[0] <= now - longest:
            series.popleft()

    @staticmethod
    def _kept(name: str, key: str) -> bool:
        """A series of the fixed store: installation-wide, per link, per device, or a window's shared overflow series."""
        return name in FIXED or name in DEVICE or key == OVERFLOW

    def _crowded(self, name: str) -> bool:
        """A long window that already holds its share of the map (R4)."""
        return max(w for w, _n in self._windows(name)) > LONG_S and self._names.get(name, 0) >= self.limits.max_keys // LONG_SHARE

    def _place(self, name: str, key: str, now: float) -> str:
        """The key a window of `name` is counted or read under for `key` (round-3 review G2 / G4): `key` itself when its series
        exists, or when the window is not crowded and the map has (or can make) room for it; else the shared overflow series."""
        if self._kept(name, key) or (name, key) in self._hits:
            return key
        if self._crowded(name) or not self._room(1, now):
            return OVERFLOW
        return key

    def _get(self, name: str, key: str) -> deque[float] | None:
        k = (name, key)
        if self._kept(name, key):
            return self._fixed.get(k)
        series = self._hits.get(k)
        if series is not None:
            self._hits.move_to_end(k)
        return series

    def _room(self, need: int, now: float) -> bool:
        """Room for `need` new per-network series: empty series are evicted (the least recently touched first); a live one is never
        dropped - it moves to the back. False when the map stays full of live windows."""
        if self.limits.when_full == "drop_oldest":  # Q55 option b (a setting, never the default): the least recently used series go
            while len(self._hits) + need > self.limits.max_keys and self._hits:
                k, _series = self._hits.popitem(last=False)
                self._names[k[0]] -= 1
            return len(self._hits) + need <= self.limits.max_keys
        scanned = 0
        while len(self._hits) + need > self.limits.max_keys and scanned < EVICT_SCAN and self._hits:
            k = next(iter(self._hits))
            series = self._hits[k]
            self._prune(k[0], series, now)
            if series:
                self._hits.move_to_end(k)
            else:
                del self._hits[k]
                self._names[k[0]] -= 1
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
        if self._kept(name, key):
            series = self._fixed.setdefault(k, deque())
        else:
            series = self._hits.get(k)
            if series is None:
                series = self._hits[k] = deque()
                self._names[name] = self._names.get(name, 0) + 1
        series.append(now)
        cap = max(n for _w, n in self._windows(name))
        while len(series) > cap:
            series.popleft()

    def admit(self, kind: str, checks: list[tuple[str, str]], *, also_over: list[tuple[str, str]] = (),
              held: list[tuple[str, str, float]] | None = None) -> int | None:
        """None when every window of `checks` has room (then each is counted once, and `held` gets what was counted, for `refund`);
        else the seconds to wait. `also_over`: windows that refuse when full but are not counted here - failure windows, and windows a
        route counts later (the installation's and a link's pairing windows, once the link resolved - round-3 review G5); they are read
        where `_place` puts them. While the map is full of live windows, a check that needs a new series uses its window's shared
        overflow series instead (N4); so does a new client of a long window that holds its share of the map (R4)."""
        now = self.clock()
        checks = [(n, self._k(n, k)) for n, k in checks]
        also_over = [(n, self._k(n, k)) for n, k in also_over]
        with self._lock:
            new = {(n, k) for n, k in checks if not self._kept(n, k) and (n, k) not in self._hits}
            crowded = {(n, k) for n, k in new if self._crowded(n)}
            full = bool(new - crowded) and not self._room(len(new - crowded), now)
            moved = new if full else crowded
            if moved:
                checks = [(n, OVERFLOW) if (n, k) in moved else (n, k) for n, k in checks]
                self._refused["limiter_full"] = self._refused.get("limiter_full", 0) + 1
                if full:
                    self._full_at = now
            also_over = [(n, self._place(n, k, now)) for n, k in also_over]  # a window only read follows the same rule (G2)
            wait = max([self._wait(n, k, now) for n, k in (*checks, *also_over)] or [0.0])
            if wait > 0:
                self._refused[kind] = self._refused.get(kind, 0) + 1
                for n, k in checks:
                    if n == CAPPED_WINDOW and k != OVERFLOW and self._wait(n, k, now) > 0:
                        self._capped[k] = now
                        self._capped.move_to_end(k)
                        while len(self._capped) > CAPPED_MAX:
                            self._capped.popitem(last=False)
                for n, k in (*checks, *also_over):  # a building's or the installation's join window, or a network's share of a
                    if n in self._window_full and self._wait(n, k, now) > 0:  # building's, that refused (counted or read)
                        seen = self._window_full[n]
                        at = share_building(k) if n == "start_link_net" else k  # per building: never the network part of the key
                        seen[at] = now
                        seen.move_to_end(at)
                        while len(seen) > CAPPED_MAX:
                            seen.popitem(last=False)
                return max(1, int(wait + 0.999))
            for n, k in checks:
                self._count(n, k, now)
                if held is not None:
                    held.append((n, k, now))
        return None

    def refund(self, held: list[tuple[str, str, float]]) -> None:
        """Give back what `admit` counted (`held`) - a refusal decided after the count that must cost nothing (R1)."""
        with self._lock:
            for n, k, at in held:
                series = self._fixed.get((n, k)) if self._kept(n, k) else self._hits.get((n, k))
                if series is None:
                    continue
                for i in range(len(series) - 1, -1, -1):
                    if series[i] == at:
                        del series[i]
                        break
            held.clear()

    def over(self, name: str, key: str) -> bool:
        """True while the window `name` of `key` is full (no count); the key is placed as `admit` places it (`_place`)."""
        now = self.clock()
        key = self._k(name, key)
        with self._lock:
            return self._wait(name, self._place(name, key, now), now) > 0

    def fail(self, name: str, key: str) -> None:
        """Count one failure (an unknown link, a slow body), placed as `admit` places a count (`_place`)."""
        now = self.clock()
        key = self._k(name, key)
        with self._lock:
            self._count(name, self._place(name, key, now), now)

    def note(self, kind: str) -> None:
        """Count a refusal or an event decided outside the windows (a body read refused, timed out or slow) for the audit row."""
        with self._lock:
            self._refused[kind] = self._refused.get(kind, 0) + 1

    def refused(self) -> dict[str, int]:
        with self._lock:
            return dict(self._refused)

    def capped_networks(self, span_s: float = CAPPED_SPAN_S) -> int:
        """Q5, the health page: how many client networks found their join window full within `span_s` (a count, never a network)."""
        now = self.clock()
        with self._lock:
            for k in [k for k, at in self._capped.items() if at <= now - CAPPED_SPAN_S]:
                del self._capped[k]
            return sum(1 for at in self._capped.values() if at > now - span_s)

    def join_windows_full(self, span_s: float = CAPPED_SPAN_S) -> dict[str, Any]:
        """GATE-PUBLIC-HARDEN-2730, the health page: how many building links found their join window full within `span_s`, and whether
        the installation's was full; GATE-JOIN-LIMITS-2730: in how many building links a network's share refused a request (`shares`).
        Counts only, never a link or a network."""
        now = self.clock()
        with self._lock:
            for seen in self._window_full.values():
                for k in [k for k, at in seen.items() if at <= now - CAPPED_SPAN_S]:
                    del seen[k]
            return {"buildings": sum(1 for at in self._window_full["start_link"].values() if at > now - span_s),
                    "installation": any(at > now - span_s for at in self._window_full["start_all"].values()),
                    "shares": sum(1 for at in self._window_full["start_link_net"].values() if at > now - span_s)}

    def full_recently(self, span_s: float = CAPPED_SPAN_S) -> bool:
        """Q55, the health page: whether the tracking table was full of live windows within `span_s`."""
        now = self.clock()
        with self._lock:
            return self._full_at is not None and self._full_at > now - span_s

    def sweep(self) -> int:
        """Drop the empty series (the janitor, every tick): those of the fixed store, and those of the map - so a long window's share
        counts live series only (round-3 review G1; at most `max_keys` entries walked). Returns how many went."""
        now = self.clock()
        with self._lock:
            empty = []
            for k, series in self._fixed.items():
                self._prune(k[0], series, now)
                if not series:
                    empty.append(k)
            for k in empty:
                del self._fixed[k]
            dead = []
            for k, series in self._hits.items():
                self._prune(k[0], series, now)
                if not series:
                    dead.append(k)
            for k in dead:
                del self._hits[k]
                self._names[k[0]] -= 1
        return len(empty) + len(dead)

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
