"""Response models of the water meters API (routers/water.py, `/api/v1/infra/water/...`; docs/changes/CR-WATER78.md sections 6-10, 16).
Volumes are litres as a float rounded to 3 places; `value` / `today` / `month` are the display form (m3 with 3 decimals, litres below
1 m3). `source_ref` and `rules` are answered only to water.manage (absent otherwise). Field order is the order the router builds its
dicts in."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from . import WireModel
from .energy_connect import MeterPlace
from .energy_meters import MeterCaughtUp, OtherBill
from .floor_sub_areas import SubAreaRef

NO_JSON: frozenset[str] = frozenset({"GET /infra/water/consumption.csv", "GET /infra/water/events.csv"})  # files

Coverage = Literal["full", "partial", "none"]
MeterKind = Literal["main", "sub", "irrigation", "cooling", "pool", "other"]
MeterState = Literal["reporting", "not_reporting", "paused", "retired"]
EventKind = Literal["night_flow", "abnormal", "burst", "offline", "health"]


class WaterDisplay(WireModel):
    """A volume for display: m3 with 3 decimals, or litres with 1 below 1 m3."""
    value: float
    unit: Literal["m3", "L"]


class WaterStatus(WireModel):
    """The tab gate: the module switch and what the caller may do (any signed-in user; never module_off)."""
    enabled: bool
    can_view: bool
    can_manage: bool
    can_configure: bool
    can_ack: bool
    can_bills: bool
    meters: int
    # FIX-FE3-2571 (FE3-12, additive): the installation's IANA zone (`time.zone`) - the water screens' dates and "today" follow it
    time_zone: str | None = None
    # FIX-FE4-2572 (FE4-08, additive): the stored night window of the leak rule ("HH:MM") for a viewer of the meters; None otherwise
    night_from: str | None = None
    night_to: str | None = None


class WaterCandidate(WireModel):
    """An infrastructure sensor that could be a water meter, with the server's volume verdict."""
    ref: str
    name: str
    device_name: str | None
    area_id: str | None
    area_name: str | None
    floor_id: str | None
    floor_name: str | None
    unit: str | None
    device_class: str | None
    state_class: str | None
    state: str | None
    verdict: Literal["ok", "warning", "rejected"]
    code: str
    message: str
    already_meter_id: str | None


class WaterCandidateList(WireModel):
    items: list[WaterCandidate]


class WaterMeterRules(WireModel):
    """The meter's own leak-rule overrides (a key absent = the installation default)."""
    night_rule: bool = None
    abnormal_rule: bool = None
    burst_rule: bool = None
    offline_rule: bool = None
    night_min_lph: float = None
    night_min_intervals: int = None
    abnormal_factor: str = None
    abnormal_min_l: int = None
    burst_lph: float = None
    offline_min: int = None


class WaterEpoch(WireModel):
    id: str
    started_at: str
    ended_at: str | None
    start_reading_l: float | None
    end_reading_l: float | None
    reason: Literal["first", "replaced", "source_changed"]
    note: str | None


class WaterHeld(WireModel):
    """METER-LEVEL-MEMORY-2800: a reading far from the last one, that counts nothing until the next one says whether it was real."""
    at: str
    value_l: float
    until: str | None  # METER-REPLAY-2820: numbers that are probably old wait, until then at the latest; null when it waits for the next reading


class WaterMeter(WireModel):
    """A meter as the list and the detail answer it: `source_ref` and `rules` only for water.manage, `epochs` only on the detail,
    `warning` only on create."""
    id: str
    display_name: str
    medium: Literal["water", "gas"]
    kind: MeterKind
    unit: Literal["L", "m3", "gal", "ft3"]
    device_name: str | None
    area_id: str | None
    area_name: str | None
    floor_id: str | None
    floor_name: str | None
    sub_area: SubAreaRef = None  # FLOOR-SUBAREAS-2850: the list only
    status: Literal["active", "paused", "retired"]
    status_reason: str | None
    max_flow_lph: float
    revision: int
    created_at: str
    retired_at: str | None
    muted_until: str | None
    state: MeterState
    last_report_at: str | None
    value_l: float | None
    value: WaterDisplay | None
    today_l: float | None
    today: WaterDisplay | None
    month_l: float | None
    month: WaterDisplay | None
    # METERS-EASY-CONNECT-2780: the place in the building
    place: MeterPlace | None
    # METER-LEVEL-MEMORY-2800: the highest flow that was measured above `max_flow_lph`, since when; null = none since the limit was set
    measured_lph: float | None
    measured_at: str | None
    held: WaterHeld | None
    source_ref: str = None
    rules: WaterMeterRules = None
    epochs: list[WaterEpoch] = None
    new_meter_l: float | None = Field(default=None, description="Only on the detail: what the source shows now, when it is not a number of this meter any more.")
    warning: str | None = None
    measured_from: str = Field(default=None, description="When the measuring began: the meter was added, or its opening reading.")


class WaterReplaceFinal(WireModel):
    """FIX-UTIL3-2571 (CU3-03): what the typed final reading does (litres). effect `allocation` adds `added_l` over [from, to]; `record`
    keeps the reading only (reason no_counter_data | reported | counter_events | below_counter | implausible)."""
    effect: Literal["allocation", "record"]
    reason: str
    from_: str | None = Field(alias="from")
    to: str | None
    last_reading_l: float | None
    added_l: float | None
    typical_daily_l: float | None
    expected_l: float | None
    not_counted_l: float | None = Field(description="How much a reading that is not counted is above the last one; null when nothing is left out, or nobody can know.")
    possible_l: float | None = Field(description="Only of a reading above the limit of the meter (reason `implausible`): the most that can be counted since the last one.")


class WaterReplaceWarning(WireModel):
    code: Literal["outlier", "reset_seen", "start_jump", "final_not_counted"]
    at: str | None


class WaterReplaceStart(WireModel):
    """METER-REPLACE-START-2800: the start reading, what the source shows now and what the first sample adds; warning `start_jump` when the two
    are far apart."""
    reading_l: float | None
    shown_l: float | None
    added_l: float | None
    old_meter_shown: bool = Field(description="The source still shows a number of the meter that is taken out (then `shown_l` is null).")


class WaterReplacePreview(WireModel):
    """POST meters/{id}/replace/preview: nothing is saved. `needs_confirm`: the replacement needs `confirm: true`."""
    at: str | None
    final: WaterReplaceFinal | None
    warnings: list[WaterReplaceWarning]
    needs_confirm: bool
    undo_window_hours: int
    start: WaterReplaceStart


class WaterMeterList(WireModel):
    items: list[WaterMeter]
    stale_after_minutes: int


# ---------------------------------------------------------------- series, readings, consumption

class WaterSeriesPoint(WireModel):
    start: str
    end: str
    date: str = Field(default=None, description="The local day (`bucket=1d` only).")
    litres: float | None
    value: WaterDisplay | None
    coverage: Coverage
    gap: Literal["split", "added"] = Field(default=None, description="With `gaps=true`, a day: a share of a gap, or the whole of one.")


class WaterSeries(WireModel):
    meter_id: str
    bucket: Literal["15m", "1h", "1d"]
    unit: Literal["L"]
    items: list[WaterSeriesPoint]
    gaps: list[MeterCaughtUp] = Field(default=None, description="Only when asked for (`gaps=true`).")


class WaterReading(WireModel):
    at: str
    litres: float | None
    flags: list[str]


class WaterReadings(WireModel):
    meter_id: str
    items: list[WaterReading]
    truncated: bool


class WaterConsumptionItem(WireModel):
    meter_id: str
    display_name: str
    kind: MeterKind
    area_name: str | None
    floor_name: str | None
    # METERS-RATIO-2790: only for a meter that was given a place
    place: MeterPlace = None
    litres: float | None
    value: WaterDisplay | None
    coverage: Coverage
    source: str
    previous_litres: float | None
    share: float | None


class WaterTotalPoint(WireModel):
    start: str
    end: str
    date: str = Field(default=None, description="The local day (`bucket=1d` only).")
    litres: float | None


class WaterConsumption(WireModel):
    """Litres of each visible meter in the range (with the previous range of the same length and its share of the total), the
    installation total and - with `bucket` - the total per hour / local day."""
    from_: str = Field(alias="from")
    to: str
    items: list[WaterConsumptionItem]
    unit: Literal["L"]
    total_litres: float | None
    total: WaterDisplay | None
    previous_total_litres: float | None
    bucket: Literal["1h", "1d"] = None
    series: list[WaterTotalPoint] = None


# ---------------------------------------------------------------- manual readings

class WaterManualReading(WireModel):
    id: str
    read_at: str
    litres: float | None
    typed_value: str
    typed_unit: Literal["L", "m3"]
    effect: Literal["allocation", "record"]
    effect_reason: str
    note: str | None
    created_at: str
    voided_at: str | None


class WaterManualReadings(WireModel):
    meter_id: str
    items: list[WaterManualReading]


class WaterReadingUse(WireModel):
    """METER-OPENING-READING-2830: as `EnergyReadingUse`, in litres."""
    from_: str = Field(alias="from")
    to: str
    litres: float
    typical_daily_litres: float | None
    expected_litres: float | None
    unusual: bool
    divided: bool


class WaterManualReadingResult(WireModel):
    """What a typed reading does (`allocation` / `record` and why); `id` once it is stored (not on a dry run)."""
    effect: Literal["allocation", "record"]
    reason: str | None
    litres: float | None
    dry_run: bool
    explain: bool = Field(description="As in `EnergyManualReadingSaved`.")
    other_bill: OtherBill | None = Field(description="As in `EnergyManualReadingSaved`.")
    id: str = None
    use: WaterReadingUse | None = Field(default=None, description="Only in a dry run; null when the reading counts nothing.")


# ---------------------------------------------------------------- settings

class WaterSettingRange(WireModel):
    min: int | None
    max: int | None
    kind: str
    label_he: str
    permission: str


class WaterStorageRows(WireModel):
    readings: int
    intervals: int
    daily: int


class WaterStorage(WireModel):
    water_db_bytes: int
    rows: WaterStorageRows


class WaterSettings(WireModel):
    """The `water.*` settings (keys are the setting names); while the module is off only the switch, and no `storage`."""
    values: dict[str, int | bool]
    editable: dict[str, bool]
    ranges: dict[str, WaterSettingRange]
    sampler_running: bool
    storage: WaterStorage = None


# ---------------------------------------------------------------- alerts

class WaterEvent(WireModel):
    """One row of the alert log. `value` holds what fired (litres, a rate, the baseline), as recorded."""
    id: str
    meter_id: str
    meter_name: str
    meter_kind: MeterKind
    area_name: str | None
    floor_name: str | None
    place: MeterPlace = None  # METERS-RATIO-2790: only for a meter that was given a place
    kind: EventKind
    severity: Literal["warning", "alarm"]
    opened_at: str
    closed_at: str | None
    close_reason: str | None
    value: dict[str, Any]
    suppressed: Literal["off", "quiet", "mute", "maintenance"] | None
    ack_at: str | None
    ack_by_display: str | None
    notified: bool
    can_ack: bool
    snoozed_until: str | None
    can_snooze: bool


class WaterEventsKpi(WireModel):
    open: int
    acked: int
    last_7d: int
    open_leaks: int
    snoozed: int
    closed_7d: int = 0
    """UTIL-FOLLOWUPS-2580 (additive): rows closed in the last 7 days (the log is paged, the screen no longer counts its own rows)."""


class WaterEvents(WireModel):
    items: list[WaterEvent]
    summary: WaterEventsKpi
    next_cursor: str | None = None
    """UTIL-FOLLOWUPS-2580 (additive): pass back as `before` for the next (older) page; null on the last page."""


class WaterHomeTile(WireModel):
    show: bool
    leaks: int
    link: str


class WaterEventsSummary(WaterEventsKpi):
    """The KPI row and the home tile (shown only while a leak is open and `water.home_kpi` is on)."""
    home_tile: WaterHomeTile


class WaterMute(WireModel):
    meter_id: str
    muted_until: str | None


class WaterRules(WireModel):
    """The installation defaults of the leak rules ('HH:MM' local times)."""
    night_from: str
    night_to: str
    night_min_lph: float
    night_min_intervals: int
    abnormal_factor: str
    abnormal_min_l: int
    baseline_days: int
    offline_min: int
    alerts_enabled: bool
    quiet_enabled: bool
    quiet_from: str
    quiet_to: str
    quiet_includes_alarms: bool
    mute_includes_alarms: bool


class WaterRecipients(WireModel):
    roles: list[str]
    users: list[str]
    groups: list[str]


class WaterRoute(WireModel):
    enabled: bool
    recipients: WaterRecipients
    channels: list[str]


class WaterRouting(WireModel):
    leak: WaterRoute
    abnormal: WaterRoute
    offline: WaterRoute


class WaterSnooze(WireModel):
    durations: list[int]
    default: int
    max: int


class WaterRole(WireModel):
    id: str
    label: str


class WaterSnoozeLimits(WireModel):
    min: int
    max: int
    count: int


class WaterRuleRange(WireModel):
    kind: str
    min: int | float | None
    max: int | float | None


class WaterAlerts(WireModel):
    """The leak rules' defaults, the routing per alert kind, the snooze settings and the choices the editor offers."""
    rules: WaterRules
    kinds: WaterRouting
    snooze: WaterSnooze
    row_version: int
    roles: list[WaterRole]
    channels: list[str]
    kinds_order: list[str]
    mute_minutes: list[int]
    snooze_limits: WaterSnoozeLimits
    ranges: dict[str, WaterRuleRange]
    can_edit: bool
