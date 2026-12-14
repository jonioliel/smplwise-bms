"""Response models of the self-healing cameras API (routers/self_heal.py; SELF-HEAL-2660): the installation's policy (off by default),
what each recorder allows, the cameras with their live state, the history "what the system tried by itself" and one camera's view.
Camera, recorder and department NAMES only; never an address, a user name of a device, a password, a serial or a MAC. Field order is
the order services/self_heal.py builds its dicts in."""
from __future__ import annotations

from typing import Literal

from . import Num, WireModel

# routes without a JSON body
NO_JSON: frozenset[str] = frozenset()

SelfHealCameraState = Literal["none", "offline", "rebooting", "escalated"]
"""none = no fault the engine is following (online, or never seen offline); offline = counting / waiting; rebooting = a restart was
sent and its verdict is due at `verify_after`; escalated = it gave up (ticket / notification) until the camera comes back."""
SelfHealHoldReason = Literal["not_supported", "writes_off", "mass_outage", "recorder_busy", "recently_rebooted", "quiet_hours", "in_use", "site_cap",
                             "recorder_offline", "no_reading", "few_readings", "send_backoff", "escalated_recently"]
"""few_readings = the time passed but fewer than 3 health readings showed the camera offline; send_backoff = a command to its recorder
could not be sent, the recorder is waited for; escalated_recently = it was already handed over in the last 24 hours (no new notice)."""
SelfHealEventKind = Literal["reboot", "not_recovered", "recovered", "escalated", "held"]


class SelfHealValues(WireModel):
    enabled: bool
    offline_min: int
    verify_min: int
    attempts_per_day: int
    site_per_hour: int
    quiet_enabled: bool
    quiet_start: str
    """HH:MM, the installation's local time (IANA zone)."""
    quiet_end: str
    excluded: list[str]
    """The opted-out camera ids (a reader who may not edit sees only the cameras of their scope)."""
    ticket_department_id: str | None


class SelfHealRange(WireModel):
    default: int
    min: int
    max: int


class SelfHealRanges(WireModel):
    offline_min: SelfHealRange
    verify_min: SelfHealRange
    attempts_per_day: SelfHealRange
    site_per_hour: SelfHealRange


class SelfHealDepartment(WireModel):
    id: str
    name: str


class SelfHealTickets(WireModel):
    module_on: bool
    departments: list[SelfHealDepartment]
    """The active departments (only for a caller who may edit, and only while the tickets module is on)."""
    department_ok: bool | None
    """The chosen department exists and is active (None: not shown to this caller / the module is off)."""


class SelfHealRecorder(WireModel):
    id: str
    name: str
    vendor: str
    supported: bool
    """The vendor has a per-camera restart through the recorder (Hikvision; Provision-ISR has none)."""
    writes_enabled: bool
    """The recorder's switch "אפשר שינויי הגדרות ב־NVR" is on."""


class SelfHealCameraRow(WireModel):
    id: str
    name: str
    recorder_id: str
    excluded: bool
    supported: bool
    state: SelfHealCameraState
    hold_reason: SelfHealHoldReason | None


class SelfHealSummary(WireModel):
    watching: int
    rebooting: int
    escalated: int
    attempts_24h: int
    recovered_24h: int
    escalated_24h: int


class SelfHealEngine(WireModel):
    running: bool
    last_run_at: str | None


class SelfHealLimits(WireModel):
    """The fixed safety limits (not settings): a mass outage, the history kept, the reading gap that restarts the clock, the readings a
    restart needs, the correlation rule (that many cameras dropping within that many seconds of each other are one event), and the
    minutes a mass outage is held before it is handed over (one notification per recorder, no restart)."""
    mass_min: int
    mass_share: Num
    keep_days: int
    gap_s: int
    min_readings: int
    correlation_min: int
    correlation_s: int
    mass_handover_min: int


class SelfHealState(WireModel):
    values: SelfHealValues
    ranges: SelfHealRanges
    enabled_by: str | None
    """Who turned it on - only for a caller with `system.configure` (None otherwise)."""
    enabled_at: str | None
    can_edit: bool
    tickets: SelfHealTickets
    recorders: list[SelfHealRecorder]
    cameras: list[SelfHealCameraRow]
    summary: SelfHealSummary
    offline_now: int
    """Watched cameras the recorder health check shows disconnected right now (the confirmation dialog says how many)."""
    engine: SelfHealEngine
    limits: SelfHealLimits


class SelfHealEvent(WireModel):
    """One line of "what the system tried by itself". Codes only; the screen words them."""
    id: str
    at: str
    camera_id: str
    camera_name: str | None
    """None: the camera was removed since."""
    recorder_id: str | None
    kind: SelfHealEventKind
    result: str | None
    """reboot: sending / sent / refused / not_sent / timeout / unknown (sent = the recorder accepted the command, not "rebooted")."""
    reason: str | None
    attempt: int | None
    ticket_number: int | None
    detail: str | None
    """escalated: the ticket outcome (created / absorbed / tickets_off / no_department / failed), or repeat (already handed over in the last
    24 hours: no notification, no ticket)."""


class SelfHealHistory(WireModel):
    items: list[SelfHealEvent]
    next_before: str | None


class SelfHealCamera(WireModel):
    camera_id: str
    enabled: bool
    excluded: bool
    supported: bool
    writes_enabled: bool
    state: SelfHealCameraState
    hold_reason: SelfHealHoldReason | None
    offline_since: str | None
    attempts: int
    attempts_24h: int
    attempts_per_day: int
    offline_min: int
    verify_after: str | None
    escalated_at: str | None
    can_edit: bool
