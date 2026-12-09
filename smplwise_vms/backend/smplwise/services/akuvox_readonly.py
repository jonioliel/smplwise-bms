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

from dataclasses import dataclass
from typing import Any

from ..config import Settings
from ..errors import ApiError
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
    and then authentication and result unknown too). Any row: no card, PIN or raw device code. Idempotent; never changes the input."""
    out = {k: v for k, v in event.items() if k not in PRIVATE_KEYS}
    if provider != AKUVOX:
        return out
    mapped = akuvox_type(out.get("event_type"))
    if mapped == UNKNOWN:
        out.update(event_type=UNKNOWN, authentication=UNKNOWN, result=UNKNOWN)
    return out


def map_page(reply: dict[str, Any]) -> dict[str, Any]:
    """The entry log's reply (`{..., events: {records: [...]}}`) with every row mapped by its station's manufacturer, as Arx last
    verified it (the capabilities cache only - a list never waits for WisKey; the browser applies the same mapping with its own copy)."""
    page = reply.get("events") if isinstance(reply, dict) else None
    records = page.get("records") if isinstance(page, dict) else None
    if not isinstance(records, list):
        return reply
    providers = caps.cached_providers()
    if not providers:
        return reply
    page["records"] = [map_event(r, providers.get(r.get("station_id"))) if isinstance(r, dict) else r for r in records]
    return reply


def is_read_only(station: dict[str, Any] | None) -> bool:
    return isinstance(station, dict) and station.get("provider") in caps.READ_ONLY_PROVIDERS


READ_ONLY_CODE = "intercom_station_read_only"
READ_ONLY_TEXT = "העמדה הזו מחוברת לקריאה בלבד בגרסה הזו, ולכן הפקודה לא נשלחה."


def read_only_refusal(settings: Settings, station_id: str) -> ApiError | None:
    """The refusal of a physical or write action at a station Arx knows to be read only (an Akuvox station), or None. Asked before
    anything is sent; a station nothing is known about keeps today's behaviour (WisKey itself still refuses what it cannot do)."""
    station = caps.known_station(settings, station_id)
    if not is_read_only(station):
        return None
    return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE})


# ---------------------------------------------------------------- person and card writes (owner decision on question 6)

def read_only_ids(settings: Settings | None = None) -> frozenset[str]:
    """The stations Arx knows to be read only: with `settings` from the capabilities as the gate holds them (the cache, or ONE read when
    it is due); without, from the cache only (a caller that has no settings, e.g. the access-grant service). Never raises: nothing
    known is nothing read only (today's behaviour)."""
    if settings is None:
        try:
            providers = caps.cached_providers()
        except Exception:  # noqa: BLE001 - a guard that cannot tell keeps today's behaviour
            return frozenset()
        return frozenset(sid for sid, provider in providers.items() if provider in caps.READ_ONLY_PROVIDERS)
    try:
        stations = caps.snapshot(settings).stations
    except Exception:  # noqa: BLE001 - a feed double without the facts, a read that blew up: nothing is known
        return frozenset()
    return frozenset(sid for sid, st in stations.items() if is_read_only(st))


def stations_refusal(read_only: frozenset[str], station_ids: Any) -> ApiError | None:
    """The refusal of a person or card write whose stations (the person's own, the ones the write names, a card reader's) include a
    read-only station, or None. `details.stations`: the read-only ones among them (ids only)."""
    if not read_only:
        return None
    hit = sorted({s for s in (station_ids or ()) if isinstance(s, str)} & read_only)
    if not hit:
        return None
    return ApiError(409, READ_ONLY_CODE, READ_ONLY_TEXT, details={"reason": caps.R_PHASE, "stations": hit})


# ---------------------------------------------------------------- the external-access grant worker (question 7 of the change note)

GO = "go"  # nothing the worker writes touches a read-only station: provision as before
WAIT = "wait"  # a station's capabilities were not read yet: hold and retry (never a denial)
DENY = "deny"  # a read-only station is involved: nothing is sent, the grant step is denied (`station_read_only`)


def provisioning_verdict(settings: Settings | None, station_ids: Any) -> tuple[str, list[str]]:
    """The grant worker's check before it sends anything for a grant: (GO | WAIT | DENY, the station ids behind a WAIT / DENY).

    Unlike `read_only_ids` this fails CLOSED. A station the capabilities do not name while WisKey offers the read (nothing read yet after
    a restart, a read that failed with nothing verified to carry, a station the document leaves out) is WAIT: the worker provisions to it
    only once the capabilities are read. A WisKey that does not offer the read at all (an older WisKey: question 1) cannot report an
    Akuvox station, so it is GO (today's behaviour). Without settings (the worker was never started with them: a harness that injects
    the engine) only the cache can tell, and only a DENY is drawn from it."""
    ids = sorted({s for s in (station_ids or ()) if isinstance(s, str)})
    if not ids:
        return GO, []
    if settings is None:
        exc = stations_refusal(read_only_ids(), ids)
        return (DENY, list(exc.details["stations"])) if exc is not None else (GO, [])
    try:
        entry = caps.snapshot(settings)
    except Exception:  # noqa: BLE001 - a read that blew up tells nothing: wait for one that answers
        return WAIT, ids
    read_only = frozenset(sid for sid, st in entry.stations.items() if is_read_only(st))
    exc = stations_refusal(read_only, ids)
    if exc is not None:
        return DENY, list(exc.details["stations"])
    if entry.mode == caps.NOT_REPORTED:
        return GO, []
    unread = [s for s in ids if s not in entry.stations]
    return (WAIT, unread) if unread else (GO, [])
