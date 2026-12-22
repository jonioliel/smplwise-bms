"""STATION-CAPS-2600: Arx's READ-ONLY consumer of WisKey's per-station capabilities (`stations/capabilities`, schema 1) and the gate
`can(station, capability)` the door / intercom screens use to show only what a station supports. No station is assumed to be a
Hikvision station any more: a second vendor (Akuvox) is coming, and every action of a station is offered only when WisKey reports it.

The contract is Arx's decision, sent to WisKey on 08.12 (consolidated reply section 5, R2 reply section 4):

| WisKey command          | parameters      | answer                                                    | WisKey permission                      |
|-------------------------|-----------------|-----------------------------------------------------------|----------------------------------------|
| `stations/capabilities` | exactly `{}`    | `{station_capabilities: [station, ...]}` - the stations   | READ, the same station scope as the    |
|                         |                 | in the reader's scope only; the object describes the      | station list (the object is identical  |
|                         |                 | station, not the reader                                   | for every reader who sees the station) |

It is offered on Home Assistant's WebSocket (the feed's session, which is what Arx uses) and, on the direct channel, only when listed in
`direct/capabilities_v3`. It leaves Arx on its own closed channel (`station_capabilities`, services/wiskey_channels.py), as ONE frame
`{type, id, parameters: {}}` (a READ command: no `api_contract`; STATION-AKUVOX-NO-ACCOUNT-2780: `parameters` is a required field of the
frame, WisKey answers `invalid_fields` without it), only when WisKey lists it for the add-on's identity in `overview.api.commands`; never
queued, never retried.

The reader's rules (the contract's "unknown rules"; Arx is the reader, so they are Arx's to keep):
- a missing field is unknown; a `state` or `source` value this reader does not know is unknown;
- `provider` is a string `^[a-z][a-z0-9_]{1,31}$`; a provider this reader does not know (today: hikvision, akuvox) makes EVERY
  capability of the station unknown - the station's identity is still shown, its actions are not;
- a `schema_version` other than 1 makes every capability unknown too (a new `limits` field means a new schema version);
- `limits` is closed: `requires_call` (boolean) only; anything else is ignored;
- an event type this reader does not know (`events.types`) is ignored;
- Arx never offers an action whose state is not `supported`.

STATION-AKUVOX-NO-ACCOUNT-2780, a report without a word about the actions: WisKey rc.27 answers `unknown` for every action of a Hikvision
station (relays, talk, listen, every write) - it observes its pictures only. `unknown` there says nothing about the station, so it must
not take the doors, talk and people of every Hikvision site away: while the administrator's switch (ONLY_WHEN_READ_KEY) keeps today's
behaviour, such a station of a WRITE APPROVED maker is answered with `unknown_as_before` and the gate allows what is `unknown` (reason
`actions_not_reported`). `unsupported` and a reported relay count still decide, one reported action brings the ordinary rule back for the
whole station, and a read-only maker's `unknown` offers nothing, as before.

Offline: a station keeps its last verified capabilities; "offline" belongs to the station's health (the feed's `online`), never to this
document, and nothing here reads or changes it. A firmware change: WisKey answers `unknown` for what it did not verify on the new
combination; Arx in addition drops its cached entry for a station whose model or firmware changed in the overview, until it is read again.

An old WisKey (the command not listed, or answered `unknown_command`): Arx keeps today's behaviour - the Hikvision assumptions of the
screens - and marks the capabilities "not reported" (mode `not_reported`; the gate allows, with reason `not_reported`).

The cache (one per process; the document is the add-on identity's, and Arx filters it by each caller's station scope): a read document
is trusted `TTL_S`; a failed read is not retried before `FAIL_TTL_S` and keeps the last verified stations. It is invalidated when the
stations change (a station added or removed, a station's model or firmware changed, another WisKey version) and by `invalidate()`.

Tests: tests/test_station_caps_2600.py (fake SYNC; synthetic vectors modelled on WisKey's four contract vectors plus the reader vectors
Arx asked for: unknown provider, missing field, unknown state / source, a future event type). NOT run against a real WisKey."""
from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
import time
from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from typing import Any

from ..config import Settings
from ..errors import ApiError
from ..test_reset import register_reset
from . import intercom_client, intercom_sync
from .intercom_client import IntercomError

log = logging.getLogger("smplwise.intercom")

COMMAND = "stations/capabilities"
CHANNEL = "station_capabilities"  # services/wiskey_channels.py STATION_CAPABILITIES
KEY = "station_capabilities"  # the reply key of intercom_sync.command, and the document's own list key
SCHEMA_VERSION = 1
READ_TIMEOUT_S = 25.0  # WisKey answers from its loaded profiles (no device read); the feed's ordinary read limit
TTL_S = 300.0  # a read document is trusted this long
FAIL_TTL_S = 60.0  # a failed read is not tried again before this (no hammering)
LOCK_WAIT_S = READ_TIMEOUT_S + 2.0

PROVIDER = re.compile(r"^[a-z][a-z0-9_]{1,31}$")
KNOWN_PROVIDERS = frozenset({"hikvision", "akuvox"})
SUPPORTED, UNSUPPORTED, UNKNOWN = "supported", "unsupported", "unknown"
STATES = frozenset({SUPPORTED, UNSUPPORTED, UNKNOWN})
SOURCES = frozenset({"observed", "profile", "configured"})
# the event catalog v1 r2's rows, in its order (AKUVOX-READONLY-2610: services/akuvox_readonly.py CATALOG holds the rows themselves)
EVENT_TYPES_ORDER = (
    "access_granted", "access_denied", "attempt_limit", "door_unlocked", "door_locked", "contact_open", "contact_closed",
    "unlock_exception", "unlock_record", "door_not_opened", "door_not_closed", "ring", "unknown",
)
EVENT_TYPES = frozenset(EVENT_TYPES_ORDER)
ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$")
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
CODE = re.compile(r"[a-z0-9][a-z0-9_.:/-]{0,95}")
TEXT_MAX = 128

# Arx's capability names -> where they sit in the document. `relays` is the relays' control; a relay's own index is checked against
# `relays.count` by `can(..., index=)`.
CAPABILITIES: dict[str, tuple[str, ...]] = {
    "video": ("video",),
    "snapshot": ("snapshot",),
    "audio_receive": ("audio_receive",),
    "talk": ("talk",),
    "relays": ("relays", "control"),
    "writes_users": ("writes", "users"),
    "writes_cards": ("writes", "cards"),
    "writes_pin": ("writes", "pin"),
    "writes_qr": ("writes", "qr"),
    "writes_schedules": ("writes", "schedules"),
    "events": ("events", "state"),
}

# the modes of the whole answer
REPORTED = "reported"  # WisKey reported capabilities: the gate allows `supported` only
NOT_REPORTED = "not_reported"  # an old WisKey: today's behaviour, the gate allows (reason `not_reported`)
UNAVAILABLE = "unavailable"  # WisKey offers the read but it could not be read (yet): see ONLY_WHEN_READ_KEY

# Review fixes (Fable 09.12, finding 2): a failed read with no earlier verified copy must not remove door release, talk or video. The
# administrator's switch (PATCH /settings, system administrator) decides what `unavailable` without verified stations means:
#   on  (default) - capabilities are enforced only once they were read successfully: until then the screens keep today's behaviour
#                   (the gate allows, reason `not_read`) and show a note that the stations' capabilities could not be read;
#   off           - strict: nothing that needs a capability is offered until a read succeeds (the row's original rule).
# A verified copy (mode `reported`, also `stale` after a failed re-read) is always enforced, whatever the switch says.
ONLY_WHEN_READ_KEY = "access.station_caps_only_when_read"
ONLY_WHEN_READ_DEFAULT = "on"

# the gate's reasons (the screens turn them into Hebrew)
R_NOT_REPORTED = "not_reported"
R_NOT_READ = "not_read"
R_STATION = "station_not_reported"
R_PROVIDER = "provider_unknown"
R_SCHEMA = "schema_unknown"
R_UNSUPPORTED = "unsupported"
R_UNKNOWN = "unknown"
R_RELAY_COUNT = "relay_count_unknown"
R_RELAY_MISSING = "relay_missing"
R_ACTIONS = "actions_not_reported"  # STATION-AKUVOX-NO-ACCOUNT-2780: allowed - the report says nothing about this station's actions
REASONS = (R_NOT_REPORTED, R_NOT_READ, R_STATION, R_PROVIDER, R_SCHEMA, R_UNSUPPORTED, R_UNKNOWN, R_RELAY_COUNT, R_RELAY_MISSING, R_ACTIONS)
# AKUVOX-READONLY-2610: a capability the station reports as supported, of a manufacturer Arx connects READ ONLY in this version (the owner
# approves each later phase - door, people and cards, QR, calls - separately). Not in REASONS: STATION-CAPS-2600's vectors have no such
# station; tests/test_akuvox_readonly_2610.py covers it.
R_PHASE = "phase_not_approved"

# AKUVOX-READONLY-2610: the manufacturers Arx connects read only, and what a read-only station may offer (station info and health are
# not capabilities: they are always shown). Everything else of such a station - relays (doors), talk, listen (audio_receive), every write
# (people, cards, PIN, QR, schedules) - is not offered at all, and the server refuses it (services/akuvox_readonly.py read_only_refusal).
# Review fixes (Fable 09.12, finding 6): the decision itself is an ALLOW-LIST - a station is read only unless its provider, normalised,
# is write approved (services/akuvox_readonly.py WRITE_APPROVED_PROVIDERS); READ_ONLY_PROVIDERS names the one read-only manufacturer
# Arx knows (the health source, the browser's fallback for an older answer without `read_only`).
READ_ONLY_PROVIDERS = frozenset({"akuvox"})
READ_ONLY_CAPABILITIES = frozenset({"video", "snapshot", "events"})
# STATION-AKUVOX-NO-ACCOUNT-2780: the capabilities that are actions (everything but the picture and the events)
ACTION_CAPABILITIES = frozenset(CAPABILITIES) - READ_ONLY_CAPABILITIES
# Where a station's health comes from, by manufacturer (the capabilities vector offline_station; health is never part of this document):
# WisKey's `health/get` for Hikvision, the station's diagnostics sensor in Home Assistant for Akuvox. A code, never shown as such.
HEALTH_SOURCES = {"hikvision": "hikvision_health_get", "akuvox": "akuvox_diagnostics_sensor"}


class ContractMismatch(ValueError):
    """The answer is not a `{station_capabilities: [...]}` document at all: refused as a whole (a single station's bad field is not
    a mismatch - the reader's rules turn it into unknown)."""


# ---------------------------------------------------------------- the reader

def _unknown() -> dict[str, Any]:
    return {"state": UNKNOWN, "source": None, "requires_call": None}


def read_capability(raw: Any) -> dict[str, Any]:
    """One capability object -> `{state, source, requires_call}` under the reader's rules (missing / unknown -> unknown)."""
    if not isinstance(raw, dict) or "state" not in raw or "source" not in raw:
        return _unknown()
    state, source = raw["state"], raw["source"]
    if not isinstance(state, str) or state not in STATES:
        return _unknown()
    if source is not None and (not isinstance(source, str) or source not in SOURCES):
        return _unknown()  # an unknown source: the whole capability is unknown, never a guess at its state
    limits = raw.get("limits")
    requires_call = limits.get("requires_call") if isinstance(limits, dict) else None
    return {"state": state, "source": source, "requires_call": requires_call if isinstance(requires_call, bool) else None}


def _at(raw: Any, path: tuple[str, ...]) -> Any:
    for part in path:
        if not isinstance(raw, dict) or part not in raw:
            return None
        raw = raw[part]
    return raw


def _text(v: Any) -> str | None:
    return v if isinstance(v, str) and 0 < len(v) <= TEXT_MAX and not any(ord(c) < 32 for c in v) else None


def _count(v: Any) -> int | None:
    return v if isinstance(v, int) and not isinstance(v, bool) and v >= 0 else None


def read_station(raw: Any) -> dict[str, Any] | None:
    """One `station_capabilities` item -> Arx's model, or None when it names no usable station id (it cannot be matched to a station)."""
    if not isinstance(raw, dict):
        return None
    sid = raw.get("station_id")
    if not isinstance(sid, str) or not ID.fullmatch(sid):
        return None
    provider = raw.get("provider")
    provider = provider if isinstance(provider, str) and PROVIDER.fullmatch(provider) else None
    provider_known = provider in KNOWN_PROVIDERS
    version = raw.get("schema_version")
    schema_known = type(version) is int and version == SCHEMA_VERSION
    trusted = provider_known and schema_known  # an unknown provider or schema: EVERY capability is unknown
    caps = {name: (read_capability(_at(raw, path)) if trusted else _unknown()) for name, path in CAPABILITIES.items()}
    checked = raw.get("checked_at")
    types = _at(raw, ("events", "types"))
    return {
        "station_id": sid,
        "provider": provider,
        "provider_known": provider_known,
        "schema_known": schema_known,
        "model": _text(raw.get("model")),
        "firmware": _text(raw.get("firmware")),
        "checked_at": checked if isinstance(checked, str) and ISO_UTC.fullmatch(checked) else None,
        "relay_count": _count(_at(raw, ("relays", "count"))) if trusted else None,
        # a future event type is ignored; a missing / malformed list is null (unknown), never "no events"
        "event_types": (sorted({t for t in types if isinstance(t, str) and t in EVENT_TYPES}) if isinstance(types, list) else None) if trusted else None,
        "capabilities": caps,
        # AKUVOX-READONLY-2610: a station Arx connects read only - every provider that is not write approved, normalised (review
        # finding 6: an allow-list) - and where its health comes from (null for an unknown provider)
        "read_only": _read_only_label(raw.get("provider")),
        "health_source": HEALTH_SOURCES.get(provider) if provider_known else None,
    }


def _read_only_label(raw_provider: Any) -> bool:
    from . import akuvox_readonly  # late: that module sits on this one

    return akuvox_readonly.label_read_only(akuvox_readonly.normalise_provider(raw_provider))


def project(raw: Any) -> dict[str, Any]:
    """`stations/capabilities` -> `{stations: {station_id: model}, named: {station_id: provider label}}`. A station named twice is dropped
    from `stations` (both copies: neither is trusted) and labelled `duplicate` in `named` - read only (review finding 6). `named` holds
    every station the document names with a usable id: what the durable read-only set learns from (akuvox_readonly.remember). Raises
    ContractMismatch when the answer is not the document."""
    from . import akuvox_readonly

    if not isinstance(raw, dict) or not isinstance(raw.get(KEY), list):
        raise ContractMismatch("result")
    out: dict[str, dict[str, Any]] = {}
    named: dict[str, str] = {}
    twice: set[str] = set()
    for item in raw[KEY]:
        st = read_station(item)
        if st is None:
            continue
        sid = st["station_id"]
        folded = sid.casefold()
        other = next((k for k in named if k.casefold() == folded), None)
        if other is not None:
            twice.update({sid, other})
        named[sid] = akuvox_readonly.normalise_provider(item.get("provider"))
        out[sid] = st
    for sid in twice:
        named[sid] = akuvox_readonly.DUPLICATE
    return {"stations": {k: v for k, v in out.items() if k not in twice}, "named": named}


# ---------------------------------------------------------------- the gate

def can(mode: str, station: dict[str, Any] | None, capability: str, *, index: int | None = None, fallback: bool = False) -> dict[str, Any]:
    """Whether `capability` of one station may be offered: `{allowed, reason}`. `station` is the station's model (read_station) or None.
    `index` (relays only): the relay's physical index, checked against the reported relay count. `fallback` (the answer's own flag,
    `view`): an `unavailable` answer keeps today's behaviour (allowed, reason `not_read`). An unknown capability name raises."""
    if capability not in CAPABILITIES:
        raise ValueError(f"unknown capability {capability!r}")
    if station is not None and station.get("read_only") and capability not in READ_ONLY_CAPABILITIES and mode != REPORTED:
        # AKUVOX-READONLY-2610 (merge decision): neither an older WisKey nor the `fallback` re-enables an action at a station Arx knows
        # to be read only (a durable entry, view())
        return {"allowed": False, "reason": R_PHASE}
    if mode == NOT_REPORTED:
        return {"allowed": True, "reason": R_NOT_REPORTED}  # an old WisKey: today's behaviour
    if mode == UNAVAILABLE and fallback:
        return {"allowed": True, "reason": R_NOT_READ}  # never read successfully: today's behaviour (review finding 2)
    if mode != REPORTED:
        return {"allowed": False, "reason": R_NOT_READ}
    if station is None:
        return {"allowed": False, "reason": R_STATION}
    if not station.get("provider_known"):
        return {"allowed": False, "reason": R_PROVIDER}
    if not station.get("schema_known"):
        return {"allowed": False, "reason": R_SCHEMA}
    state = (station.get("capabilities") or {}).get(capability, {}).get("state", UNKNOWN)
    if state == UNSUPPORTED:
        return {"allowed": False, "reason": R_UNSUPPORTED}
    if state != SUPPORTED:
        if not station.get("unknown_as_before") or station.get("read_only"):
            return {"allowed": False, "reason": R_UNKNOWN}
        count = station.get("relay_count")  # STATION-AKUVOX-NO-ACCOUNT-2780: nothing is reported of the actions - as before
        if capability == "relays" and index is not None and count is not None and not 1 <= index <= count:
            return {"allowed": False, "reason": R_RELAY_MISSING}
        return {"allowed": True, "reason": R_ACTIONS}
    if station.get("read_only") and capability not in READ_ONLY_CAPABILITIES:
        return {"allowed": False, "reason": R_PHASE}  # AKUVOX-READONLY-2610: supported, but not offered in this version
    if capability == "relays" and index is not None:
        count = station.get("relay_count")
        if count is None:
            return {"allowed": False, "reason": R_RELAY_COUNT}
        if index < 1 or index > count:
            return {"allowed": False, "reason": R_RELAY_MISSING}
    return {"allowed": True, "reason": None}


# ---------------------------------------------------------------- the read

async def send(call: intercom_client.Call) -> Any:
    """ONE frame: `{type, parameters: {}}` (+ the id ha_client sets) - a READ: no `api_contract`, no other key."""
    frame = await call(intercom_client.command_type(COMMAND), parameters={})
    if isinstance(frame, dict) and frame.get("success") is True:
        return frame.get("result")
    if isinstance(frame, dict) and frame.get("success") is False:
        error = frame.get("error") if isinstance(frame.get("error"), dict) else {}
        code = error.get("code")
        raise IntercomError(code if isinstance(code, str) and CODE.fullmatch(code) else "other", COMMAND)
    raise IntercomError("invalid_response", COMMAND)


def availability(settings: Settings) -> tuple[bool, str | None]:
    """(listed, reason) from the served copy's `api` facts. Not listed / no command list / a WisKey that needs a newer client: nothing
    is sent (an old WisKey - not reported). No served copy: nothing is known."""
    facts = intercom_sync.SYNC.api_facts(settings)
    if facts is None:
        return False, "no_copy"
    min_client = facts.get("min_client")
    if isinstance(min_client, int) and not isinstance(min_client, bool) and min_client > intercom_client.API_CONTRACT:
        return False, "api_incompatible"
    names = facts.get("commands")
    if not isinstance(names, (list, set, frozenset, tuple)):
        return False, "commands_unknown"
    return (True, None) if COMMAND in names else (False, "not_listed")


Marks = dict[str, tuple[str | None, str | None]]
# availability reasons that tell nothing about the stations: the last verified copy is kept (never replaced by `not_reported`)
KEEP_VERIFIED = frozenset({"no_copy", "commands_unknown", "api_incompatible"})


def station_marks(settings: Settings) -> tuple[str | None, Marks]:
    """(WisKey version, {station id: (model, firmware)}) of the served copy - what tells a station change. Empty without a copy."""
    try:
        sup = intercom_sync.SYNC.stations_superset(settings)
    except Exception:  # noqa: BLE001 - a feed without the superset (a test double): no marks, the TTL still applies
        return None, {}
    marks: Marks = {}
    for s in sup.get("stations") or []:
        if not isinstance(s, dict) or not isinstance(s.get("id"), str):
            continue
        tech = s.get("technical") if isinstance(s.get("technical"), dict) else {}
        marks[s["id"]] = (tech.get("model") if isinstance(tech.get("model"), str) else None,
                          tech.get("firmware") if isinstance(tech.get("firmware"), str) else None)
    return getattr(intercom_sync.STATE, "wiskey_version", None), marks


def changed_stations(before: Marks, after: Marks) -> set[str]:
    """The stations whose cached entry is no longer trusted: gone from the copy, or a model / firmware that both copies know and that
    differs. A value the copy does not show right now (an offline station's technical part withheld) is NOT a change: an offline
    station keeps its last verified capabilities."""
    out = {sid for sid in before if sid not in after}
    for sid, (model, firmware) in after.items():
        if sid not in before:
            continue
        old_model, old_firmware = before[sid]
        if (model and old_model and model != old_model) or (firmware and old_firmware and firmware != old_firmware):
            out.add(sid)
    return out


@dataclass(frozen=True)
class Snapshot:
    """The cached answer: `mode`, why (`reason`: a rule name or WisKey's code, never a value), the stations' models, when they were
    read (`fetched_at`), whether the last read failed and these are the last verified ones (`stale`)."""

    mode: str
    reason: str | None
    stations: dict[str, dict[str, Any]] = field(default_factory=dict)
    fetched_at: str | None = None
    stale: bool = False
    mono: float = 0.0
    ok: bool = True  # the read behind it succeeded (TTL_S) or not (FAIL_TTL_S)
    version: str | None = None
    marks: Marks = field(default_factory=dict)

    def expired(self, now_mono: float) -> bool:
        return now_mono - self.mono >= (TTL_S if self.ok else FAIL_TTL_S)

    def public(self) -> dict[str, Any]:
        return {"mode": self.mode, "reason": self.reason, "fetched_at": self.fetched_at, "stale": self.stale}


def _mono() -> float:
    return time.monotonic()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


_LOCK = threading.Lock()  # one read at a time per process
_STATE_LOCK = threading.Lock()
_ENTRY: Snapshot | None = None
READS = {"started": 0}  # counters for tests and diagnostics


def invalidate(station_id: str | None = None) -> None:
    """Drop the cache (or one station's entry) so the next caller reads afresh."""
    global _ENTRY
    with _STATE_LOCK:
        if _ENTRY is None:
            return
        if station_id is None:
            _ENTRY = None
        else:
            rest = {k: v for k, v in _ENTRY.stations.items() if k != station_id}
            _ENTRY = replace(_ENTRY, stations=rest, mono=-1e18)  # expired at once: the next caller reads


def _reset_for_tests() -> None:
    global _ENTRY
    with _STATE_LOCK:
        _ENTRY = None
    READS["started"] = 0


register_reset(__name__, ("_ENTRY", "READS"), _reset_for_tests)


def _store(entry: Snapshot) -> Snapshot:
    global _ENTRY
    with _STATE_LOCK:
        _ENTRY = entry
    return entry


def _current() -> Snapshot | None:
    with _STATE_LOCK:
        return _ENTRY


def _carried(prev: Snapshot | None, version: str | None, marks: Marks) -> dict[str, dict[str, Any]]:
    """The last verified stations still trusted under the current copy (none after another WisKey version)."""
    if prev is None or prev.mode != REPORTED or (prev.version is not None and version is not None and prev.version != version):
        return {}
    drop = changed_stations(prev.marks, marks) if marks else set()
    return {k: v for k, v in prev.stations.items() if k not in drop}


def snapshot(settings: Settings, who: str = "") -> Snapshot:
    """The capabilities as Arx uses them now: from the cache while it is current, else ONE read (never on an event loop thread; one at
    a time - a caller that cannot get the read slot gets what is cached)."""
    listed, why = availability(settings)
    if not listed:
        if why in KEEP_VERIFIED:
            # nothing is known about this WisKey right now (no served copy, the copy's command list unreadable - one station's malformed
            # overview drops the api facts - or a WisKey that needs a newer client): keep what was verified, offer nothing new. Review
            # fixes (Fable 09.12, finding 2): only a present command list without the command (`not_listed`) replaces the cache
            prev = _current()
            if prev is not None and prev.mode == NOT_REPORTED:
                # review round 2 (M3): the last real answer was "this WisKey does not offer the read" - a moment without the copy or its
                # command list does not turn that into "not read yet" (a Hikvision site would WAIT for capabilities it never had)
                return prev
            return Snapshot(UNAVAILABLE, why, dict(prev.stations) if prev and prev.mode == REPORTED else {}, prev.fetched_at if prev else None,
                            stale=bool(prev and prev.mode == REPORTED), mono=_mono())
        return _store(Snapshot(NOT_REPORTED, why, mono=_mono()))
    version, marks = station_marks(settings)
    prev = _current()
    if prev is not None and _usable(prev, version, marks):
        return prev
    if not _LOCK.acquire(timeout=LOCK_WAIT_S):
        return prev if prev is not None else Snapshot(UNAVAILABLE, "busy", mono=_mono(), ok=False)
    try:
        prev = _current()
        if prev is not None and _usable(prev, version, marks):
            return prev  # another caller read it while this one waited
        return _store(_read(settings, who, prev, version, marks))
    finally:
        _LOCK.release()


def due(settings: Settings) -> bool:
    """Whether `snapshot(settings)` would read WisKey now (review round 2, L2: a guard holding the write lock reads outside it)."""
    try:
        listed, _why = availability(settings)
        if not listed:
            return False
        version, marks = station_marks(settings)
    except Exception:  # noqa: BLE001 - a feed double without the facts: snapshot() decides, and nothing is read
        return False
    prev = _current()
    return prev is None or not _usable(prev, version, marks)


def _usable(prev: Snapshot, version: str | None, marks: Marks) -> bool:
    """The cached snapshot answers this caller: it came from a read (a "not listed" or "no copy" answer says nothing once WisKey lists
    the command), it is within its TTL, and the stations did not change since."""
    if (prev.mode == NOT_REPORTED and prev.reason != "wiskey_unknown_command") or prev.reason in KEEP_VERIFIED:
        return False
    return not prev.expired(_mono()) and not _invalidated(prev, version, marks)


def _invalidated(prev: Snapshot, version: str | None, marks: Marks) -> bool:
    if prev.version is not None and version is not None and prev.version != version:
        return True
    if not marks:
        return False
    return bool(changed_stations(prev.marks, marks)) or any(sid not in prev.marks for sid in marks)


def _read(settings: Settings, who: str, prev: Snapshot | None, version: str | None, marks: Marks) -> Snapshot:
    READS["started"] += 1
    mismatch: list[str] = []

    def projected(raw: Any) -> Any:
        try:
            return project(raw)
        except ContractMismatch:
            mismatch.append("contract_mismatch")
            raise

    try:
        reply = intercom_sync.SYNC.command(settings, KEY, send, projected, who=who, timeout=READ_TIMEOUT_S, channel=CHANNEL)
    except ApiError as exc:  # a request-level refusal: nothing else is tried
        code = exc.details.get("wiskey_code") if isinstance(exc.details, dict) else None
        return _failed(prev, version, marks, code if isinstance(code, str) and CODE.fullmatch(code) else exc.code)
    data = reply.get(KEY)
    state, code = str(reply.get("state") or "error"), reply.get("last_error")
    code = code if isinstance(code, str) and CODE.fullmatch(code) else None
    if state == "ready" and isinstance(data, dict):
        fetched = reply.get("fetched_at") if isinstance(reply.get("fetched_at"), str) else _now_iso()
        _learn(settings, data)
        return Snapshot(REPORTED, None, dict(data["stations"]), fetched, mono=_mono(), version=version, marks=dict(marks))
    if not mismatch and (state == "unsupported" or code in ("unknown_command", "not_listed")):
        # an old WisKey after all (it lists the command but does not know it): retried after FAIL_TTL_S, not on every request
        return Snapshot(NOT_REPORTED, "wiskey_unknown_command", mono=_mono(), ok=False, version=version, marks=dict(marks))
    return _failed(prev, version, marks, "contract_mismatch" if mismatch else (code or state))


def _learn(settings: Settings, data: dict[str, Any]) -> None:
    """AKUVOX-READONLY-2610 (review finding 2): every successful read updates the durable set of read-only stations."""
    from . import akuvox_readonly

    named = data.get("named")
    if not isinstance(named, dict):  # a projection without the labels (an older double): what the stations themselves say
        named = {sid: akuvox_readonly.normalise_provider(st.get("provider")) for sid, st in (data.get("stations") or {}).items() if isinstance(st, dict)}
    try:
        akuvox_readonly.remember(settings, named)
    except Exception:  # noqa: BLE001 - never fail the read for the set; the next read learns again
        log.warning("the read-only station set could not be updated")


def _failed(prev: Snapshot | None, version: str | None, marks: Marks, reason: str) -> Snapshot:
    """A failed read keeps the last verified stations (still trusted under the current copy) and is retried after FAIL_TTL_S."""
    kept = _carried(prev, version, marks)
    if kept:
        return Snapshot(REPORTED, reason, kept, prev.fetched_at if prev else None, stale=True, mono=_mono(), ok=False, version=version,
                        marks=dict(marks))
    return Snapshot(UNAVAILABLE, reason, mono=_mono(), ok=False, version=version, marks=dict(marks))


def fingerprint(entry: Snapshot) -> str:
    """A digest of what the screens are told (tests and diagnostics: the same document gives the same digest)."""
    body = json.dumps({"mode": entry.mode, "stations": entry.stations}, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def known_station(settings: Settings, station_id: str) -> dict[str, Any] | None:
    """AKUVOX-READONLY-2610: the station's model as Arx last verified it (the cache, or ONE read when it is due), or None when nothing is
    known of it (an old WisKey, nothing read yet, a station the document does not name). Never raises: a guard that cannot tell keeps
    today's behaviour."""
    try:
        entry = snapshot(settings)
    except Exception:  # noqa: BLE001 - a feed double without the facts, a read that blew up: nothing is known
        return None
    return entry.stations.get(station_id)


def cached_stations() -> dict[str, dict[str, Any]]:
    """AKUVOX-READONLY-2610: the stations last verified, from the cache only (never a read)."""
    entry = _current()
    return dict(entry.stations) if entry is not None else {}


def cached_entry() -> Snapshot | None:
    """AKUVOX-READONLY-2610 review round 3 (M1): the cached snapshot itself (never a read) - its stations and the copy's marks it was read
    against, for a caller without settings."""
    return _current()


def cached_providers() -> dict[str, str | None]:
    """AKUVOX-READONLY-2610: {station id: provider} of the stations last verified, from the cache only (never a read): what a list
    view (the entry log) uses to apply a manufacturer's rules without waiting for WisKey."""
    entry = _current()
    return {sid: st.get("provider") for sid, st in entry.stations.items()} if entry is not None else {}


def only_when_read(conn: Any) -> bool:
    """The administrator's switch (ONLY_WHEN_READ_KEY): True - the default, also for anything unreadable - unless it is stored `off`."""
    if conn is None:
        return True
    from ..db import get_setting

    try:
        return (get_setting(conn, ONLY_WHEN_READ_KEY, ONLY_WHEN_READ_DEFAULT) or ONLY_WHEN_READ_DEFAULT) != "off"
    except Exception:  # noqa: BLE001 - an older database without the settings row: the default
        return True


def fallback_of(entry: Snapshot, only_when_read_on: bool) -> bool:
    """Whether the screens keep today's behaviour although WisKey offers the read: it could not be read, nothing was verified before,
    and the administrator's switch enforces capabilities only once they were read."""
    return bool(only_when_read_on and entry.mode == UNAVAILABLE and not entry.stations)


def actions_silent(station: dict[str, Any]) -> bool:
    """STATION-AKUVOX-NO-ACCOUNT-2780: a station of a write-approved maker whose report (read in a format Arx knows) says nothing about its
    actions: not one of ACTION_CAPABILITIES is reported as supported. (An `unsupported` one is still refused by the gate.)"""
    from . import akuvox_readonly

    if station.get("read_only") or not station.get("schema_known") or station.get("provider") not in akuvox_readonly.WRITE_APPROVED_PROVIDERS:
        return False
    states = station.get("capabilities") or {}
    return all((states.get(name) or {}).get("state", UNKNOWN) != SUPPORTED for name in ACTION_CAPABILITIES)


def known_only(station_id: str, label: str) -> dict[str, Any]:
    """AKUVOX-READONLY-2610: the model of a station Arx knows only from the durable read-only set (the capabilities do not name it right
    now) or from the maker on its overview row (STATION-AKUVOX-NO-ACCOUNT-2780): read only, every capability unknown."""
    from . import akuvox_readonly

    provider = label if PROVIDER.fullmatch(label) and label != akuvox_readonly.DUPLICATE and label != akuvox_readonly.NO_PROVIDER else None
    known = provider in KNOWN_PROVIDERS
    return {"station_id": station_id, "provider": provider, "provider_known": known, "schema_known": False, "model": None, "firmware": None,
            "checked_at": None, "relay_count": None, "event_types": None, "capabilities": {name: _unknown() for name in CAPABILITIES},
            "read_only": True, "health_source": HEALTH_SOURCES.get(provider) if known and provider else None}


def view(entry: Snapshot, visible: Any, *, technical: Any = None, only_when_read_on: bool = True, read_only: Any = None,
         known: dict[str, str] | None = None) -> dict[str, Any]:
    """The answer for one caller: the head (with `fallback`) plus the stations `visible(station_id)` admits, in id order. Review fixes
    (Fable 09.12, finding 9): a caller who may not see a station's technical part (`technical(station_id)` false - in the route, a
    station level below `technical`, as intercom_authority.view_station) gets its `model` and `firmware` as null.

    AKUVOX-READONLY-2610 (merge decision and review finding 2): `read_only` - the ids read only NOW (akuvox_readonly.read_only_ids: the
    durable set, the makers of the overview rows and the snapshot, the installation switch applied) - sets each station's `read_only`; a
    station of `known` (akuvox_readonly.labels) that the snapshot does not hold is added as a read-only station with every capability
    unknown. The `fallback` keeps today's behaviour only for the OTHER stations: `can` (here and in the browser) refuses a read-only
    station's actions in every mode. STATION-AKUVOX-NO-ACCOUNT-2780: `unknown_as_before` per station (actions_silent, only while the
    administrator's switch keeps today's behaviour)."""
    from . import akuvox_readonly

    stations = dict(entry.stations)
    if read_only is not None:
        ro = frozenset(read_only)
        for sid, label in (known or {}).items():
            if akuvox_readonly.hits(ro, [sid]) and not any(k.casefold() == sid.casefold() for k in stations):
                stations[sid] = known_only(sid, label)
        stations = {sid: {**st, "read_only": bool(akuvox_readonly.hits(ro, [sid]))} for sid, st in stations.items()}
    stations = {sid: {**st, "unknown_as_before": bool(only_when_read_on and actions_silent(st))} for sid, st in stations.items()}

    def shown(sid: str) -> dict[str, Any]:
        st = stations[sid]
        return st if technical is None or technical(sid) else {**st, "model": None, "firmware": None}

    return {**entry.public(), "fallback": fallback_of(entry, only_when_read_on),
            "stations": [shown(k) for k in sorted(stations) if visible(k)]}
