"""AKUVOX-READONLY-2610: an installed Akuvox station, READ ONLY (release 2.61). Built from WisKey's contracts alone - the station
capabilities schema v1 r2 with its nine vectors and the event catalog v1 r2, both approved in Arx's unified reply of 09.12 (sections 3
and 4). There is no device and no WisKey code behind this module; WisKey's provider layer is the only path to the station.

What "read only" means here (the owner approves each later phase separately: door, people and cards, QR, calls):
- shown: the station's identity and metadata (a missing field is null - "unknown" on the screen, never an error), its health with the
  health's source (services/wiskey_station_caps.py HEALTH_SOURCES), a snapshot and live video when the station reports them supported;
- not offered: everything else. The gate (`wiskey_station_caps.can`, reason `phase_not_approved`) hides it on every screen, and the
  server refuses it (`read_only_refusal`, used by every physical / write route that names a station): nothing is sent to WisKey;
- the entry log: an Akuvox event keeps its type only when the catalog names an Akuvox source for it; any other type is `unknown`, with
  authentication and result unknown (the catalog's rule for an unmapped code). No card or PIN value of ANY station leaves Arx (the
  entry log's projection keeps none - services/intercom_adapter.py project_event), which is stricter than the catalog's card rule
  ("••••" + at most the last four) and meets "Akuvox passes no card or PIN field". `map_event` drops both keys again, so that holds
  even for a row built elsewhere.

The catalog's own words (stage, attempt, final outcome, Akuvox source and state) are below as a closed table; the screens turn them into
Hebrew and English (frontend/src/access-control/akuvox-readonly-logic.ts, checked against the same rows by a generated fixture).

Tests: tests/test_akuvox_readonly_2610.py (the nine vectors + Arx's missing_metadata, the catalog rows, the routes; synthetic data only)."""
from __future__ import annotations

import json
import logging
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

from ..config import Settings
from ..errors import ApiError
from ..test_reset import register_reset
from . import wiskey_station_caps as caps

AKUVOX = "akuvox"
UNKNOWN = "unknown"


@dataclass(frozen=True)
class CatalogRow:
    """One row of the event catalog v1 r2. `akuvox_source`: the Action URL names WisKey's catalog gives for Akuvox, or None ("unknown"
    there: no Akuvox source); `akuvox_state`: the catalog's verification state for Akuvox (every row is `unknown` in v1 r2)."""

    stage: str
    attempt: str
    final: str
    akuvox_source: tuple[str, ...] | None
    akuvox_state: str = UNKNOWN


# The catalog (EVENT_CATALOG_v1.md r2, catalog commit 83180e6); a new id, name or meaning needs Arx's approval (the catalog's last line).
CATALOG: dict[str, CatalogRow] = {
    "access_granted": CatalogRow("decision", "yes", "decision_only", ("Valid Card Entered", "Valid Code Entered")),
    "access_denied": CatalogRow("decision", "yes", "decision_only", ("Invalid Card Entered", "Invalid Code Entered")),
    "attempt_limit": CatalogRow("decision", "yes", "reported_denial", None),
    "door_unlocked": CatalogRow("relay_report", "no", "reported_release", ("Relay A Triggered", "Relay B Triggered", "Relay C Triggered")),
    "door_locked": CatalogRow("relay_report", "no", "reported_lock", ("Relay A Closed", "Relay B Closed", "Relay C Closed")),
    "contact_open": CatalogRow("physical", "no", "measured", ("Input A Triggered", "Input B Triggered", "Input C Triggered")),
    "contact_closed": CatalogRow("physical", "no", "measured", ("Input A Closed", "Input B Closed", "Input C Closed")),
    "unlock_exception": CatalogRow("fault", "exception_report", "unknown", None),
    "unlock_record": CatalogRow("audit", "log_record", "unknown", None),
    "door_not_opened": CatalogRow("fault", "exception_report", "reported_exception", None),
    "door_not_closed": CatalogRow("fault", "exception_report", "reported_exception", None),
    "ring": CatalogRow("call", "ring_start", "not_final", ("Make Call",)),
    "unknown": CatalogRow("audit", "unknown", "unknown", None),
}
assert tuple(CATALOG) == caps.EVENT_TYPES_ORDER, "the reader's event types are the catalog's"

# "Not in v1" (tamper, end of call, an opening from the apartment): never produced by Arx's mapping, listed so a reviewer sees them.
NOT_IN_V1 = ("tamper", "hang_up", "unlock_from_apartment")

# what never leaves Arx in an entry-log row, whatever the station (a card value, a PIN, the device's raw codes)
PRIVATE_KEYS = ("card", "pin", "major", "minor", "api_door", "source")


def akuvox_type(event_type: Any) -> str:
    """An Akuvox event's type in Arx's timeline: the type itself when the catalog names an Akuvox source for it, else `unknown`."""
    row = CATALOG.get(event_type) if isinstance(event_type, str) else None
    return event_type if row is not None and row.akuvox_source else UNKNOWN


def map_event(event: dict[str, Any], provider: str | None) -> dict[str, Any]:
    """One entry-log row as the timeline shows it. An Akuvox station's row: the catalog's type (`unknown` without an Akuvox source,
    and then authentication and result unknown too - only the keys the row has). Any row: no card, PIN or raw device code. Idempotent;
    never changes the input."""
    out = {k: v for k, v in event.items() if k not in PRIVATE_KEYS}
    if provider != AKUVOX:
        return out
    mapped = akuvox_type(out.get("event_type"))
    if mapped == UNKNOWN:
        for key in ("event_type", "authentication", "result"):
            if key in out:
                out[key] = UNKNOWN
    return out


def provider_of(station_id: Any) -> str | None:
    """The station's manufacturer as Arx last verified it, without waiting for WisKey: the capabilities cache, else the maker on its overview
    row (STATION-AKUVOX-NO-ACCOUNT-2780), else the durable set of read-only stations (so the mapping holds after a restart, before the
    capabilities are read again)."""
    if not isinstance(station_id, str):
        return None
    try:
        provider = caps.cached_providers().get(station_id)
    except Exception:  # noqa: BLE001
        provider = None
    if provider is not None:
        return provider
    named = named_by_feed().get(station_id)
    if named is not None:
        return named
    folded = station_id.casefold()
    with _KNOWN_LOCK:
        label = next((v for k, v in _KNOWN.items() if k.casefold() == folded), None)
    return label


def map_rows(records: Any) -> Any:
    """Every row of a list mapped by its station's manufacturer (review finding 12: one place - services/intercom_adapter.py calls it for
    the list, the entry centre and the detail). The private keys are dropped for every row, whatever is known of the station."""
    if not isinstance(records, list):
        return records
    return [map_event(r, provider_of(r.get("station_id"))) if isinstance(r, dict) else r for r in records]


def map_page(reply: dict[str, Any]) -> dict[str, Any]:
    """The entry log's reply (`{..., events: {records: [...]}}`) with every row mapped (map_rows)."""
    page = reply.get("events") if isinstance(reply, dict) else None
    if isinstance(page, dict) and isinstance(page.get("records"), list):
        page["records"] = map_rows(page["records"])
    return reply


# ---------------------------------------------------------------- which stations are read only (review fixes, Fable 09.12, findings 2 and 6)
#
# The decision is an ALLOW-LIST: a station the capabilities document names is writable only when its provider, normalised with
# `strip().lower()`, is in WRITE_APPROVED_PROVIDERS. Any other provider - `akuvox`, a spelling Arx does not know, a missing provider - and a
# station the document names twice is read only. What Arx learned is kept DURABLY (the settings table, KNOWN_KEY: station id -> provider
# label) and in memory: written on every successful capabilities read, an entry removed only when a successful read names that station
# exactly once with a write-approved provider. Every guard consults it first and fails closed for an id in it, whatever the current
# capabilities snapshot says (a failed read, a restart, an older WisKey, a lost command list).
#
# The installation switch AKUVOX_WRITES_KEY (`access.akuvox_writes_allowed`, default off; system administrator only, audited, step-up
# like every settings change - routers/settings_patch/modules.py akuvox_writes_allowed) lets the owner run real tests: while it is on, a
# station whose provider is exactly `akuvox` behaves like a Hikvision station everywhere (screens and server). Every other read-only
# reason (an unknown provider, a station named twice) stays read only. The durable set is maintained whatever the switch says, so
# turning it off is enforced at once.
#
# READ_ONLY_ALLOWS_REMOVALS (owner decision 09.12: "everything through the system is allowed"): a write that only REDUCES access at a
# read-only station - the strip of a revoked grant, the push of a narrowing, removing a person or a card, archiving / switching a person
# off - is allowed and audited `read_only_removal`; additions, renames, PINs, cards, new people and every physical action are refused.
# One constant: set it to False to refuse removals too.
#
# STATION-AKUVOX-NO-ACCOUNT-2780: the maker WisKey names on the station's own overview row (`provider`) counts as well, by the same
# allow-list - so the decision does not wait for a capabilities read that failed, is not offered or leaves the station out. A row that
# names no maker (every Hikvision row today) says nothing and changes nothing. Memory only (the served copy); the durable set stays what
# the capabilities taught.

WRITE_APPROVED_PROVIDERS = frozenset({"hikvision"})
READ_ONLY_ALLOWS_REMOVALS = True
AKUVOX_WRITES_KEY = "access.akuvox_writes_allowed"
AKUVOX_WRITES_DEFAULT = "off"
KNOWN_KEY = "access.station_providers_known"  # JSON {station id: provider label}; kept on this installation (services/backup.py)
OFFERED_KEY = "access.station_caps_offered"  # "on" once WisKey answered the capabilities read; kept on this installation (services/backup.py)
DUPLICATE = "duplicate"  # the label of a station the document named twice
NO_PROVIDER = "none"  # the label of a station whose provider is missing / not a string
LABEL_MAX = 32
REMOVAL_AUDIT = "read_only_removal"

log = logging.getLogger("smplwise.intercom")


def normalise_provider(raw: Any) -> str:
    """The provider as the read-only decision sees it: `strip().lower()`, cut to LABEL_MAX characters; NO_PROVIDER for a non-string or
    an empty one (never a guess)."""
    if not isinstance(raw, str):
        return NO_PROVIDER
    out = "".join(c for c in raw.strip().lower() if c.isprintable())[:LABEL_MAX]
    return out or NO_PROVIDER


def label_read_only(label: str | None, writes_allowed: bool = False) -> bool:
    """Whether a provider label (normalise_provider, or DUPLICATE) is read only: not write approved - `akuvox` excepted while the
    installation switch allows Akuvox writes."""
    if label in WRITE_APPROVED_PROVIDERS:
        return False
    return not (writes_allowed and label == AKUVOX)


def _fold(sid: Any) -> str | None:
    return sid.casefold() if isinstance(sid, str) and sid else None


_KNOWN_LOCK = threading.Lock()
_KNOWN: dict[str, str] = {}  # the durable set as this process holds it (station id -> label)
_LOADED = {"done": False, "offered": False}  # whether the stored set was merged in; whether this WisKey ever offered the capabilities read
_PERSIST: list[threading.Thread] = []
_PERSIST_LOCK = threading.Lock()  # review round 2 (L3): one store at a time, each storing the set as it is when its turn comes
# Review round 3 (M1 / L2): the stations (case-folded ids) the LAST successful capabilities read named, whatever their maker. A station of
# the served copy outside it is "not read" once this WisKey offered the read. Memory only: after a restart only a read names a station.
_NAMED: set[str] = set()
# Review round 3 (L1): the caller's own duplicate-command check, re-run after a guard handed the caller's write lock on (`_snapshot`):
# (the connection it belongs to, the check). Set by the command envelope (routers/access_control_command._envelope).
_AFTER_HANDOFF: ContextVar[tuple[Any, Callable[[], None]] | None] = ContextVar("sw_read_only_after_handoff", default=None)
# the connection a guard handed on and whose request's check has not run again yet (settled by the public entry points, OUTSIDE their
# fail-safe `except Exception` - the check raises the request's own refusal, which must reach the route)
_HANDED_ON: ContextVar[Any] = ContextVar("sw_read_only_handed_on", default=None)

# The installation switch as this process caches it (review round 2, M2 / L2): read from the settings table once, then served from memory
# until a change invalidates it. A change in flight (`switch_changing`, the PATCH and every restore) never lets a reader cache the value
# it is replacing: `pending` holds the new value until the writing transaction ends, a pending `off` answers off at once (closed before
# the commit), and `gen` makes a read that raced a change discard its result instead of caching it. Without the table (no settings, an
# unreadable database) the answer is off.
_SWITCH_LOCK = threading.Lock()
_SWITCH: dict[str, Any] = {"value": False, "valid": False, "pending": None, "gen": 0}


def _reset_for_tests() -> None:
    flush()
    with _KNOWN_LOCK:
        _KNOWN.clear()
        _LOADED.update(done=False, offered=False)
        _NAMED.clear()
    with _SWITCH_LOCK:
        _SWITCH.update(value=False, valid=False, pending=None, gen=_SWITCH["gen"] + 1)
    _HOLDS.clear()
    _AFTER_HANDOFF.set(None)
    _HANDED_ON.set(None)


def _db_path(settings: Any) -> Any:
    return getattr(settings, "db_path", None) if settings is not None else None


def _decode(text: Any) -> dict[str, str]:
    try:
        raw = json.loads(text) if isinstance(text, str) and text else {}
    except ValueError:
        return {}
    if not isinstance(raw, dict):
        return {}
    return {k: v for k, v in raw.items() if isinstance(k, str) and isinstance(v, str)}


def load_known(conn: Any) -> None:
    """Merge the stored set into this process (start-up, or the first guard that has settings). An entry this process learned since
    wins over the stored one."""
    from ..db import get_setting

    stored = _decode(get_setting(conn, KNOWN_KEY, ""))
    offered = get_setting(conn, OFFERED_KEY, "") == "on"
    with _KNOWN_LOCK:
        for sid, label in stored.items():
            _KNOWN.setdefault(sid, label)
        _LOADED["offered"] = bool(_LOADED["offered"] or offered)
        _LOADED["done"] = True


def offered(settings: Any = None) -> bool:
    """Whether this installation's WisKey has ever answered the capabilities read (durable, OFFERED_KEY): then a station it does not
    name right now may be of another maker (review round 2, M3). A WisKey that never offered it cannot report an Akuvox station."""
    _ensure_loaded(settings)
    return bool(_LOADED["offered"])


def _ensure_loaded(settings: Any) -> None:
    if _LOADED["done"]:
        return
    path = _db_path(settings)
    if path is None:
        return
    try:
        from ..db import Database

        with Database(path).connection(mode="read", label="akuvox read-only set") as conn:
            load_known(conn)
    except Exception:  # noqa: BLE001 - not readable now (an older database, a test without one): memory only, tried again later
        return


def known(settings: Any = None) -> dict[str, str]:
    """{station id: provider label} of every station Arx learned is read only (whatever the installation switch says)."""
    _ensure_loaded(settings)
    with _KNOWN_LOCK:
        return dict(_KNOWN)


def named_by_feed() -> dict[str, str]:
    """STATION-AKUVOX-NO-ACCOUNT-2780: {station id: provider label} of the stations whose overview row names their maker, from WisKey's last
    copy. A row without one is not here. Never raises (a feed double, no copy: nothing)."""
    from . import intercom_sync

    try:
        named = intercom_sync.SYNC.named_providers()
    except Exception:  # noqa: BLE001 - a feed double without the makers
        return {}
    return {sid: label for sid, raw in named.items() if (label := normalise_provider(raw)) != NO_PROVIDER}


def labels(settings: Any = None) -> dict[str, str]:
    """The maker labels a screen may be told of the stations it cannot read: the overview rows' own (named_by_feed), else the durable
    set's (`known`)."""
    return {**known(settings), **named_by_feed()}


def _persist(path: Any) -> None:
    """Store the current set (a thread of its own: never inside the caller's transaction, never blocking a request on the write gate)."""
    if path is None:
        return

    def run() -> None:
        from ..db import Database, set_setting

        with _PERSIST_LOCK:  # review round 2 (L3): stores in turn, each one the set as it is NOW - never an older set over a newer one
            with _KNOWN_LOCK:
                text = json.dumps(dict(sorted(_KNOWN.items())), separators=(",", ":"))
                offered_now = bool(_LOADED["offered"])
            try:
                with Database(path).connection(mode="write", label="akuvox read-only set") as conn:
                    set_setting(conn, KNOWN_KEY, text)
                    if offered_now:
                        set_setting(conn, OFFERED_KEY, "on")
            except Exception:  # noqa: BLE001 - the memory copy still holds it; the next change stores the whole set again
                log.warning("could not store the set of read-only stations")

    t = threading.Thread(target=run, name="akuvox-read-only-set", daemon=True)
    _PERSIST.append(t)
    t.start()


def flush(timeout: float = 10.0) -> None:
    """Wait for the stores started so far (tests, and a clean shutdown)."""
    while _PERSIST:
        _PERSIST.pop(0).join(timeout)


def remember(settings: Any, named: dict[str, str]) -> None:
    """After a SUCCESSFUL capabilities read: `named` = {station id: provider label} for every station the document names (DUPLICATE for
    one named twice). A read-only label adds or keeps the station; a write-approved label is the only thing that removes one."""
    _ensure_loaded(settings)
    changed = False
    with _KNOWN_LOCK:
        if not _LOADED["offered"]:  # a successful read: this WisKey offers the capabilities (kept durably, review round 2 M3)
            _LOADED["offered"] = True
            changed = True
        _NAMED.clear()  # review round 3 (M1): what this read named, and nothing else
        _NAMED.update(sid.casefold() for sid in named if isinstance(sid, str) and sid)
        for sid, label in named.items():
            if not isinstance(sid, str) or not sid:
                continue
            folded = sid.casefold()
            same = [k for k in _KNOWN if k.casefold() == folded]
            if label in WRITE_APPROVED_PROVIDERS:
                for k in same:
                    del _KNOWN[k]
                    changed = True
            elif _KNOWN.get(sid) != label or len(same) > 1:
                for k in same:
                    del _KNOWN[k]
                _KNOWN[sid] = label
                changed = True
    if changed:
        _persist(_db_path(settings))


def writes_allowed(settings: Any = None) -> bool:
    """The installation switch AKUVOX_WRITES_KEY (default off). The cached value while it is valid; otherwise one read of the settings
    table when `settings` are given (cached unless a change raced it), else off. A change in flight to `off` is off at once. Anything
    unreadable is off (fail closed)."""
    with _SWITCH_LOCK:
        pending = _SWITCH["pending"]
        if pending == "off":
            return False
        if _SWITCH["valid"] and pending is None:
            return bool(_SWITCH["value"])
        gen = _SWITCH["gen"]
    path = _db_path(settings)
    if path is None:
        return False
    try:
        from ..db import Database, get_setting

        with Database(path).connection(mode="read", label="akuvox writes switch") as conn:
            value = (get_setting(conn, AKUVOX_WRITES_KEY, AKUVOX_WRITES_DEFAULT) or AKUVOX_WRITES_DEFAULT) == "on"
    except Exception:  # noqa: BLE001 - an older database without the settings table: off, and not cached
        return False
    with _SWITCH_LOCK:
        if _SWITCH["gen"] == gen and _SWITCH["pending"] is None:
            _SWITCH.update(value=value, valid=True)
        if _SWITCH["pending"] == "off":
            return False
    return value


def writes_allowed_conn(conn: Any) -> bool:
    """The same switch from an open connection (the capabilities route, the settings check). Never cached: the caller's transaction may
    be about to change it."""
    from ..db import get_setting

    with _SWITCH_LOCK:
        if _SWITCH["pending"] == "off":
            return False
    try:
        return (get_setting(conn, AKUVOX_WRITES_KEY, AKUVOX_WRITES_DEFAULT) or AKUVOX_WRITES_DEFAULT) == "on"
    except Exception:  # noqa: BLE001
        return False


def switch_changing(conn: Any, new_value: str) -> None:
    """The switch is being written in `conn`'s open transaction (the PATCH, a restore): readers stop caching now, a change to `off` is
    enforced at once, and when the transaction ends (committed or rolled back) the next reader reads the stored value afresh."""
    from ..db import on_transaction_end

    with _SWITCH_LOCK:
        _SWITCH.update(valid=False, pending="on" if new_value == "on" else "off", gen=_SWITCH["gen"] + 1)
    if conn is None or not on_transaction_end(conn, invalidate_switch):
        invalidate_switch()


def invalidate_switch() -> None:
    """Forget the cached switch (and any change in flight): the next reader reads the settings table."""
    with _SWITCH_LOCK:
        _SWITCH.update(valid=False, pending=None, gen=_SWITCH["gen"] + 1)


def is_read_only(station: dict[str, Any] | None, writes_allowed_now: bool = False) -> bool:
    """A station model (wiskey_station_caps.read_station) that is read only now: its `read_only` flag (the allow-list, decided by the
    reader), freed only for an `akuvox` provider while the installation switch is on. A model without the flag (an older cache entry, a
    test double) is decided by its provider alone."""
    if not isinstance(station, dict):
        return False
    flag = station.get("read_only")
    provider = station.get("provider")
    if flag is None:
        flag = provider is not None and label_read_only(normalise_provider(provider))
    return bool(flag) and label_read_only(normalise_provider(provider), writes_allowed_now)


def _snapshot(settings: Settings, conn: Any = None) -> Any:
    """The capabilities snapshot for a guard. Review round 2 (L2): when the caller holds the database write lock (`conn`, a request's write
    connection) and a WisKey read is due, the read runs with the lock handed on (db.unlocked) - never a WisKey read of up to
    READ_TIMEOUT_S while every other writer waits. Without a due read the cache answers and the lock is never touched.
    Review round 3 (L5): a guard called without `conn` inside a request whose command envelope registered its write connection
    (`after_handoff`) uses that connection - the people writes, the capture confirm, the profiles apply - and (L1) the request's duplicate
    check runs again after the hand-off."""
    if conn is None:
        held = _AFTER_HANDOFF.get()
        conn = held[0] if held is not None else None
    if conn is not None:
        from ..db import read_mode, unlocked

        try:
            holds = bool(conn.in_transaction) and not read_mode(conn)
        except Exception:  # noqa: BLE001 - a closed or foreign connection: nothing to hand on
            holds = False
        if holds and caps.due(settings):
            _HANDED_ON.set(conn)  # before the read: a read that raises handed the lock on too
            with unlocked(conn):
                return caps.snapshot(settings)
    return caps.snapshot(settings)


def after_handoff(conn: Any, check: Callable[[], None]) -> None:
    """Review round 3 (L1): register the request's own duplicate-command check for `conn`. A guard that hands `conn`'s write lock on during
    a due WisKey read (`_snapshot`) commits what the request wrote and lets other writers in - a twin request with the same
    `client_request_id` could pass ITS duplicate check meanwhile - so the check runs again once the lock is back, before anything is
    sent (it raises the caller's own refusal)."""
    _AFTER_HANDOFF.set((conn, check))


def _settle() -> None:
    """Run the registered check of a connection a guard handed on (once). Called by every public entry point that may hand the lock on,
    after its own fail-safe handling: the check's refusal propagates to the route."""
    conn = _HANDED_ON.get()
    if conn is None:
        return
    _HANDED_ON.set(None)
    held = _AFTER_HANDOFF.get()
    if held is not None and held[0] is conn:
        held[1]()


def read_only_ids(settings: Settings | None = None, *, allowed: bool | None = None, conn: Any = None) -> frozenset[str]:
    """The stations Arx knows to be read only now: the durable set, the stations whose overview row names a maker that is not write
    approved (named_by_feed), plus the read-only stations of the capabilities (with `settings` the
    snapshot - the cache or ONE read when it is due, outside the caller's write lock when `conn` is that connection; without, the cache
    only). The installation switch frees `akuvox` stations. Never raises (except the request's own refusal after a hand-off, L1 of review
    round 3); nothing known is nothing read only - but a station once learned stays in the durable set until a successful read clears
    it."""
    allow = writes_allowed(settings) if allowed is None else allowed
    out: set[str] = set()
    try:  # the read first: a successful read updates the durable set (wiskey_station_caps._learn) before it is consulted below
        if settings is None:
            providers = caps.cached_providers()
            out |= {sid for sid, provider in providers.items() if provider is not None and label_read_only(normalise_provider(provider), allow)}
            stations = caps.cached_stations()
        else:
            stations = _snapshot(settings, conn).stations
    except Exception:  # noqa: BLE001 - a feed double without the facts, a read that blew up: the durable set alone
        stations = {}
    _settle()
    out |= {sid for sid, st in stations.items() if is_read_only(st, allow)}
    out |= {sid for source in (known(settings), named_by_feed()) for sid, label in source.items() if label_read_only(label, allow)}
    return frozenset(out)


def read_only_ids_conn(conn: Any) -> frozenset[str]:
    """The read-only stations for a caller that holds a connection but no settings (an automation or scene save, the people CSV): the
    durable set (merged from `conn` when this process has not loaded it yet), the capabilities cache, the switch read from `conn`. Never a
    WisKey read."""
    if not _LOADED["done"] and conn is not None:
        try:
            load_known(conn)
        except Exception:  # noqa: BLE001 - an older database: memory only
            pass
    return read_only_ids(None, allowed=writes_allowed_conn(conn) if conn is not None else False)


def unread_ids_conn(conn: Any) -> frozenset[str]:
    """Review round 3 (M1): unread_ids for a caller that holds a connection but no settings (the people CSV, an automation save): the
    durable "offered" mark merged from `conn` when this process has not loaded it yet, then the capabilities cache. Never a WisKey read."""
    if not _LOADED["done"] and conn is not None:
        try:
            load_known(conn)
        except Exception:  # noqa: BLE001 - an older database: memory only
            pass
    return unread_ids(None)


def hits(read_only: frozenset[str] | set[str], station_ids: Any) -> list[str]:
    """The ids of `station_ids` that are read only (a case-insensitive match: an id spelled in another case is the same station for
    this rule), sorted."""
    if not read_only:
        return []
    folded = {s.casefold() for s in read_only}
    return sorted({s for s in (station_ids or ()) if isinstance(s, str) and s.casefold() in folded})


READ_ONLY_CODE = "intercom_station_read_only"
READ_ONLY_TEXT = "העמדה הזו מחוברת לקריאה בלבד בגרסה הזו, ולכן הפקודה לא נשלחה."
NOT_READ_CODE = "intercom_capabilities_not_read"
NOT_READ_TEXT = "יכולות העמדה עוד לא נקראו מ־WisKey, ולכן הפעולה לא בוצעה. נסו שוב בעוד כמה דקות."
NOT_READ_RETRY_S = 60


def _named_now(entry: Any) -> set[str]:
    """The case-folded ids the capabilities name now. A verified copy (`reported`, also stale after a failed re-read, without a station
    whose model or firmware changed since) names its stations. Without one - the command not listed any more, nothing verified to carry -
    what the last successful read of this process named goes on (review round 3, L2: like a missing copy), and a station it never named
    stays unread."""
    stations = getattr(entry, "stations", None) or {}
    out = {k.casefold() for k in stations if isinstance(k, str)}
    if getattr(entry, "mode", None) != caps.REPORTED:
        with _KNOWN_LOCK:
            out |= _NAMED
    return out


def unread_ids(settings: Settings | None = None, *, conn: Any = None) -> frozenset[str]:
    """Review round 3 (M1): the stations of the served copy that the capabilities do not name, once this WisKey offered the read
    (`offered`) - a station just added whose read failed or lags, of a maker Arx cannot tell yet. Empty on a site whose WisKey never
    offered the read (the base behaviour, every Hikvision site of an older WisKey). With `settings` the snapshot (ONE read when it is due,
    outside `conn`'s write lock) and the served copy now; without, the capabilities cache and the copy it was read against. Never raises
    (except the request's own refusal after a hand-off, L1)."""
    if not offered(settings):
        return frozenset()
    try:
        if settings is None:
            entry: Any = caps.cached_entry()
            marks: Any = entry.marks if entry is not None else {}
        else:
            try:
                entry = _snapshot(settings, conn)
            except Exception:  # noqa: BLE001 - a read that blew up names nothing
                entry = None
            _version, marks = caps.station_marks(settings)
    except Exception:  # noqa: BLE001 - a feed double without the facts: nothing to tell
        _settle()
        return frozenset()
    _settle()
    named = _named_now(entry)
    return frozenset(sid for sid in (marks or {}) if isinstance(sid, str) and sid.casefold() not in named)


def read_only_refusal(settings: Settings, station_id: str, *, conn: Any = None) -> ApiError | None:
    """The refusal of a physical or write action at a station Arx knows to be read only, or None. Asked before anything is sent.
    Review round 3 (M1): once this WisKey offered the capabilities read, a station of the served copy the capabilities do not name (never
    read: just added, its read failed or lags) is refused too - 409 `intercom_capabilities_not_read`, retryable - so "read only" does not
    depend on Arx having learned the station first. A site whose WisKey never offered the read keeps the base behaviour (nothing refused
    for an unknown station). `conn`: the caller's write connection, handed on during a due WisKey read."""
    if hits(read_only_ids(settings, conn=conn), [station_id]):
        return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE})
    unread = hits(unread_ids(settings, conn=conn), [station_id])
    if unread:
        return not_read_refusal(unread)
    return None


def is_read_only_refusal(refusal: ApiError | None) -> bool:
    """Whether a refusal of this module says "read only" (not "not read yet")."""
    return refusal is not None and refusal.code == READ_ONLY_CODE


def stations_refusal(read_only: frozenset[str], station_ids: Any, unread: frozenset[str] = frozenset()) -> ApiError | None:
    """The refusal of a person or card write whose stations (the person's own, the ones the write names, a card reader's) include a
    read-only station, or None. `details.stations`: the read-only ones among them (ids only). Review round 3 (M1): `unread`
    (unread_ids) - a station among them not read yet is refused 409 `intercom_capabilities_not_read` (retryable)."""
    hit = hits(read_only, station_ids)
    if hit:
        return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE, "stations": hit})
    miss = hits(unread, station_ids)
    if miss:
        return not_read_refusal(miss)
    return None


def not_read_refusal(station_ids: Any) -> ApiError:
    """WAIT as an answer to a person: 409, retryable (`details.retry_after_s`), the station ids whose capabilities were not read."""
    ids = sorted({s for s in (station_ids or ()) if isinstance(s, str)})
    return ApiError(409, NOT_READ_CODE, NOT_READ_TEXT, details={"reason": "capabilities_not_read", "stations": ids, "retry_after_s": NOT_READ_RETRY_S})


# ---------------------------------------------------------------- removals (READ_ONLY_ALLOWS_REMOVALS)

_REMOVAL: ContextVar[bool] = ContextVar("sw_read_only_removal", default=False)


@contextmanager
def removal() -> Iterator[None]:
    """Marks the engine writes inside as a removal the caller decided (a strip, a narrowing, a card removal, a delete): the engine port
    lets them through at a read-only station while READ_ONLY_ALLOWS_REMOVALS - after its own check that the write only reduces access."""
    token = _REMOVAL.set(True)
    try:
        yield
    finally:
        _REMOVAL.reset(token)


def in_removal() -> bool:
    return READ_ONLY_ALLOWS_REMOVALS and _REMOVAL.get()


def doors_reduce(before: dict[str, Any] | None, after: dict[str, Any] | None, stations: Any) -> bool:
    """Whether the door map `after` gives no relay at `stations` that `before` did not (a removal there). An unknown `before` is never
    a reduction (fail closed)."""
    if not isinstance(before, dict):
        return False
    after = after if isinstance(after, dict) else {}
    folded_before = {k.casefold(): v for k, v in before.items() if isinstance(k, str)}
    for sid, relays in after.items():
        if not isinstance(sid, str) or not hits(frozenset(stations or ()), [sid]):
            continue
        had = folded_before.get(sid.casefold())
        if not relays:
            continue
        if not isinstance(had, (list, tuple, set)) or not set(relays) <= set(had):
            return False
    return True


# ---------------------------------------------------------------- the external-access grant worker (question 7 of the change note)

GO = "go"  # nothing the worker writes touches a read-only station: provision as before
WAIT = "wait"  # a station's capabilities were not read yet: hold and retry (never a denial)
DENY = "deny"  # a read-only station is involved: nothing is sent, the grant step is denied (`station_read_only`)


def provisioning_verdict(settings: Settings | None, station_ids: Any, *, conn: Any = None) -> tuple[str, list[str]]:
    """The grant worker's (and the approval's) check before anything is sent for a grant: (GO | WAIT | DENY, the station ids behind it).

    Fails CLOSED where a station may be of another maker. A station in the durable set or reported read only is DENY. A station the
    capabilities do not name while WisKey offers the read (nothing read yet after a restart, a read that failed with nothing verified to
    carry, a station the document leaves out) is WAIT. A WisKey that does not offer the read at all (`not_listed`) cannot report an Akuvox
    station: GO, unless the durable set says otherwise. Review round 2 (M3, the Hikvision behaviour of the base): while nothing tells
    anything about the stations (no served copy, an unreadable command list, a WisKey that needs a newer client) and this WisKey never
    answered the read (`offered`) and no read-only station is known, the stations cannot be of another maker either: GO, as before this
    row. Without settings only the durable set and the cache can tell, and only a DENY is drawn from them."""
    ids = sorted({s for s in (station_ids or ()) if isinstance(s, str)})
    if not ids:
        return GO, []
    hit = hits(read_only_ids(settings, conn=conn), ids)
    if hit:
        return DENY, hit
    if settings is None:
        return GO, []
    try:
        entry = _snapshot(settings, conn)
    except Exception:  # noqa: BLE001 - a read that blew up tells nothing: wait for one that answers
        _settle()
        return WAIT, ids
    _settle()
    if entry.mode == caps.NOT_REPORTED and not offered(settings):
        return GO, []
    # review round 3 (L2): a WisKey that offered the read before and now does not list it (a downgrade, a partial command list) tells
    # nothing about a station it never named - like a missing copy: what the last read named goes on, anything else WAITs
    named = _named_now(entry)
    unread = [s for s in ids if s.casefold() not in named]
    if not unread:
        return GO, []
    if entry.mode == caps.UNAVAILABLE and entry.reason in caps.KEEP_VERIFIED and not offered(settings) and not known(settings):
        return GO, []
    return WAIT, unread


# ---------------------------------------------------------------- audit once (review findings 8 and 14)

_HOLDS: dict[tuple[str, str], bool] = {}


def first_hold(key: str, reason: str) -> bool:
    """True the first time this process holds `key` (a grant id) for `reason`; the caller audits only then (the row's own columns keep
    the hold across a restart)."""
    k = (key, reason)
    if k in _HOLDS:
        return False
    _HOLDS[k] = True
    return True


def release_hold(key: str) -> None:
    for k in [k for k in _HOLDS if k[0] == key]:
        _HOLDS.pop(k, None)


register_reset(__name__, ("_KNOWN", "_LOADED", "_PERSIST", "_HOLDS", "_SWITCH", "_NAMED", "_AFTER_HANDOFF", "_HANDED_ON"), _reset_for_tests)
