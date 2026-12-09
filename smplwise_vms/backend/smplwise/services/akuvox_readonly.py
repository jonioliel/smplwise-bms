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
from collections.abc import Iterator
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
    """The station's manufacturer as Arx last verified it, without waiting for WisKey: the capabilities cache, else the durable set of
    read-only stations (so the mapping holds after a restart, before the capabilities are read again)."""
    if not isinstance(station_id, str):
        return None
    try:
        provider = caps.cached_providers().get(station_id)
    except Exception:  # noqa: BLE001
        provider = None
    if provider is not None:
        return provider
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

WRITE_APPROVED_PROVIDERS = frozenset({"hikvision"})
READ_ONLY_ALLOWS_REMOVALS = True
AKUVOX_WRITES_KEY = "access.akuvox_writes_allowed"
AKUVOX_WRITES_DEFAULT = "off"
KNOWN_KEY = "access.station_providers_known"  # JSON {station id: provider label}; kept on this installation (services/backup.py)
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
_LOADED = {"done": False, "writes_allowed": False}  # whether the stored set was merged in; the switch as last read
_PERSIST: list[threading.Thread] = []


def _reset_for_tests() -> None:
    flush()
    with _KNOWN_LOCK:
        _KNOWN.clear()
        _LOADED.update(done=False, writes_allowed=False)
    _HOLDS.clear()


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
    with _KNOWN_LOCK:
        for sid, label in stored.items():
            _KNOWN.setdefault(sid, label)
        _LOADED["done"] = True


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


def _persist(path: Any) -> None:
    """Store the current set (a thread of its own: never inside the caller's transaction, never blocking a request on the write gate)."""
    if path is None:
        return

    def run() -> None:
        from ..db import Database, set_setting

        with _KNOWN_LOCK:
            text = json.dumps(dict(sorted(_KNOWN.items())), separators=(",", ":"))
        try:
            with Database(path).connection(mode="write", label="akuvox read-only set") as conn:
                set_setting(conn, KNOWN_KEY, text)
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
    """The installation switch AKUVOX_WRITES_KEY (default off). Read from the settings table when `settings` are given; otherwise the
    value last read (off until then). Anything unreadable is off (fail closed)."""
    path = _db_path(settings)
    if path is None:
        return bool(_LOADED["writes_allowed"])
    try:
        from ..db import Database, get_setting

        with Database(path).connection(mode="read", label="akuvox writes switch") as conn:
            value = (get_setting(conn, AKUVOX_WRITES_KEY, AKUVOX_WRITES_DEFAULT) or AKUVOX_WRITES_DEFAULT) == "on"
    except Exception:  # noqa: BLE001 - an older database without the settings table: off
        value = False
    _LOADED["writes_allowed"] = value
    return value


def writes_allowed_conn(conn: Any) -> bool:
    """The same switch from an open connection (the capabilities route)."""
    from ..db import get_setting

    try:
        value = (get_setting(conn, AKUVOX_WRITES_KEY, AKUVOX_WRITES_DEFAULT) or AKUVOX_WRITES_DEFAULT) == "on"
    except Exception:  # noqa: BLE001
        value = False
    _LOADED["writes_allowed"] = value
    return value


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


def read_only_ids(settings: Settings | None = None, *, allowed: bool | None = None) -> frozenset[str]:
    """The stations Arx knows to be read only now: the durable set, plus the read-only stations of the capabilities (with `settings` the
    snapshot - the cache or ONE read when it is due; without, the cache only). The installation switch frees `akuvox` stations. Never
    raises; nothing known is nothing read only - but a station once learned stays in the durable set until a successful read clears it."""
    allow = writes_allowed(settings) if allowed is None else allowed
    out: set[str] = set()
    try:  # the read first: a successful read updates the durable set (wiskey_station_caps._learn) before it is consulted below
        if settings is None:
            providers = caps.cached_providers()
            out |= {sid for sid, provider in providers.items() if provider is not None and label_read_only(normalise_provider(provider), allow)}
            stations = caps.cached_stations()
        else:
            stations = caps.snapshot(settings).stations
    except Exception:  # noqa: BLE001 - a feed double without the facts, a read that blew up: the durable set alone
        stations = {}
    out |= {sid for sid, st in stations.items() if is_read_only(st, allow)}
    out |= {sid for sid, label in known(settings).items() if label_read_only(label, allow)}
    return frozenset(out)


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


def read_only_refusal(settings: Settings, station_id: str) -> ApiError | None:
    """The refusal of a physical or write action at a station Arx knows to be read only, or None. Asked before anything is sent. A
    station nothing is known about (never read, not in the durable set) keeps today's behaviour for these direct routes; the grant
    worker fails closed instead (`provisioning_verdict`)."""
    if not hits(read_only_ids(settings), [station_id]):
        return None
    return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE})


def stations_refusal(read_only: frozenset[str], station_ids: Any) -> ApiError | None:
    """The refusal of a person or card write whose stations (the person's own, the ones the write names, a card reader's) include a
    read-only station, or None. `details.stations`: the read-only ones among them (ids only)."""
    hit = hits(read_only, station_ids)
    if not hit:
        return None
    return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE, "stations": hit})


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


def provisioning_verdict(settings: Settings | None, station_ids: Any) -> tuple[str, list[str]]:
    """The grant worker's (and the approval's) check before anything is sent for a grant: (GO | WAIT | DENY, the station ids behind it).

    Fails CLOSED. A station in the durable set or reported read only is DENY. A station the capabilities do not name while WisKey offers
    the read (nothing read yet after a restart, a read that failed with nothing verified to carry, a station the document leaves out) is
    WAIT. A WisKey that does not offer the read at all (`not_listed`) cannot report an Akuvox station: GO, unless the durable set says
    otherwise. Without settings only the durable set and the cache can tell, and only a DENY is drawn from them."""
    ids = sorted({s for s in (station_ids or ()) if isinstance(s, str)})
    if not ids:
        return GO, []
    hit = hits(read_only_ids(settings), ids)
    if hit:
        return DENY, hit
    if settings is None:
        return GO, []
    try:
        entry = caps.snapshot(settings)
    except Exception:  # noqa: BLE001 - a read that blew up tells nothing: wait for one that answers
        return WAIT, ids
    if entry.mode == caps.NOT_REPORTED:
        return GO, []
    named = {k.casefold() for k in entry.stations}
    unread = [s for s in ids if s.casefold() not in named]
    return (WAIT, unread) if unread else (GO, [])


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


register_reset(__name__, ("_KNOWN", "_LOADED", "_PERSIST", "_HOLDS"), _reset_for_tests)
