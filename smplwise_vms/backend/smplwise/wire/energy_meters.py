"""Response models of the electricity meters API (routers/energy_meters.py, `/api/v1/energy/...`; contract
docs/architecture/ELECTRICITY_INTERFACES.md section 3). Energy is kWh as a float rounded to 3 places (`_kwh`), raw counters are
integer Wh. Field order is the order the router builds its dicts in."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import WireModel
from .building_filter import BuildingFilter
from .energy_connect import MeterPlace, MeterState
from .floor_sub_areas import SubAreaRef

Coverage = Literal["full", "partial", "none"]
MeterStatus = Literal["active", "paused", "retired"]


# ---------------------------------------------------------------- candidates

class EnergyCandidate(WireModel):
    """An infrastructure sensor that could be a meter, with the server's kWh verdict."""
    ref: str
    name: str
    device_id: str | None
    device_name: str | None
    entity_name: str | None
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


class EnergyCandidateList(WireModel):
    items: list[EnergyCandidate]


# ---------------------------------------------------------------- meters

class EnergyCalibrationInForce(WireModel):
    factor: str
    offset_kwh: float | None
    effective_date: str | None


class EnergyMeterEpoch(WireModel):
    id: str
    started_at: str
    ended_at: str | None
    start_reading_kwh: float | None
    end_reading_kwh: float | None
    start_reading_wh: int | None
    end_reading_wh: int | None
    reason: Literal["first", "replaced", "source_changed"]
    note: str | None


class EnergyReplaceFinal(WireModel):
    """FIX-UTIL3-2571 (CU3-03): what the typed final reading does. effect `allocation` adds `added_kwh` over [from, to]; `record` keeps
    the reading only (reason no_counter_data | reported | counter_events | below_counter | implausible)."""
    effect: Literal["allocation", "record"]
    reason: str
    from_: str | None = Field(alias="from")
    to: str | None
    last_reading_kwh: float | None
    added_kwh: float | None
    typical_daily_kwh: float | None
    expected_kwh: float | None
    not_counted_kwh: float | None = Field(description="How much a reading that is not counted is above the last one; null when nothing is left out, or nobody can know.")
    possible_kwh: float | None = Field(description="Only of a reading above the limit of the meter (reason `implausible`): the most that can be counted since the last one.")


class EnergyReplaceWarning(WireModel):
    code: Literal["outlier", "reset_seen", "start_jump", "final_not_counted"]
    at: str | None


class EnergyReplaceStart(WireModel):
    """METERS-EASY-CONNECT-2780, METER-REPLACE-START-2800: the start reading as energy (the face of the meter times `ratio`), what the
    source shows now and the energy the first sample adds; warning `start_jump` when the two are far apart."""
    ratio: float
    reading_kwh: float | None
    shown_kwh: float | None
    added_kwh: float | None
    old_meter_shown: bool = Field(description="The source still shows a number of the meter that is taken out (then `shown_kwh` is null).")


class EnergyReplacePreview(WireModel):
    """POST meters/{id}/replace/preview: nothing is saved. `needs_confirm`: the replacement needs `confirm: true`."""
    at: str
    final: EnergyReplaceFinal | None
    warnings: list[EnergyReplaceWarning]
    needs_confirm: bool
    undo_window_hours: int
    start: EnergyReplaceStart


class EnergyMeterUse(WireModel):
    account_id: str
    name: str


class EnergyHeld(WireModel):
    """METER-LEVEL-MEMORY-2800: a reading far from the last one, that counts nothing until the next one says whether it was real."""
    at: str
    value_kwh: float
    until: str | None  # METER-REPLAY-2820: numbers that are probably old wait, until then at the latest; null when it waits for the next reading


class EnergyMeter(WireModel):
    """A meter as the list and the detail answer it; `epochs` and `used_in` only on the detail, `warning` only on create."""
    id: str
    display_name: str
    source_kind: Literal["ha_entity", "satec"]
    source_ref: str
    unit: Literal["kWh", "Wh", "MWh"]
    device_id: str | None
    device_name: str | None
    entity_name: str | None
    area_id: str | None
    area_name: str | None
    floor_id: str | None
    floor_name: str | None
    sub_area: SubAreaRef = None  # FLOOR-SUBAREAS-2850: the list only
    status: MeterStatus
    status_reason: str | None
    max_kw: float
    revision: int
    created_at: str
    retired_at: str | None
    state: MeterState
    last_report_at: str | None
    value_kwh: float | None
    today_kwh: float | None
    month_kwh: float | None
    accounts_count: int
    calibration: EnergyCalibrationInForce | None
    epochs: list[EnergyMeterEpoch] = None
    used_in: list[EnergyMeterUse] = None
    warning: str | None = None
    new_meter_kwh: float | None = Field(default=None, description="Only on the detail: what the source shows now, on the face of the meter, when it is not a number of this meter any more.")
    # METERS-EASY-CONNECT-2780: the transformer ratio every reading is multiplied by, a main / feeder meter, the place in the building
    ratio: float
    main: bool
    place: MeterPlace | None
    # METER-SETTINGS-2790: this meter's own time until it is not reporting; null = the installation's (`stale_after_minutes` of the list)
    stale_after_minutes: int | None
    # METER-LEVEL-MEMORY-2800: the highest pace that was measured above `max_kw`, since when; null = none since the limit was set
    measured_kw: float | None
    measured_at: str | None
    held: EnergyHeld | None
    # MULTI-BUILDING-NEXT-2500: the buildings the meter's area serves - only in a list answer that carries `building_filter`
    buildings: list[str] | None = None


class EnergyMeterList(WireModel):
    items: list[EnergyMeter]
    stale_after_minutes: int
    # MULTI-BUILDING-NEXT-2500: present only on a multi-building site whose meters sit in two or more buildings (services/building_filter)
    building_filter: BuildingFilter | None = None


# ---------------------------------------------------------------- METERS-RATIO-2790: the transformer ratio of a meter that goes on counting

class EnergyRatioChange(WireModel):
    """From local midnight of `effective_date` on the ratio is `ratio` instead of `ratio_before`; `voided_at`: a later correction took its place.
    `starts_at`: it begins at this instant of that day, where the bill of the customer who left ends."""
    id: str
    effective_date: str
    starts_at: str | None
    ratio: float
    ratio_before: float
    note: str | None
    created_at: str
    created_by_name: str | None
    voided_at: str | None


class EnergyRatioBill(WireModel):
    """An issued bill the meter is in; `from` and `to` are its first and its last day."""
    id: str
    number: str | None
    account_name: str
    from_: str = Field(alias="from")
    to: str


class EnergyRatioLog(WireModel):
    """GET meters/{id}/ratio. `first_date`: the first day a correction may start on; `bills`: the issued bills that hold the days before it;
    `changes`: the newest first; `included`: the readings of its device carry the ratio already, so it can only be 1. `stays`: the day the meter was put
    in, when it cannot be divided between it and the one before it any more - a correction starts the day after, and this day keeps the ratio of before.
    `first_from`: on the first day a correction begins at this instant, where the bill of the customer who left ends."""
    ratio: float
    included: bool
    first_date: str
    first_from: str | None
    bills: list[EnergyRatioBill]
    changes: list[EnergyRatioChange]
    stays: str | None


class EnergyRatioMonth(WireModel):
    month: str
    before_kwh: float
    after_kwh: float


class EnergyRatioReading(WireModel):
    """The last reading: the number written on the meter, and the energy it stands for with the ratio of today and with the corrected one."""
    face_kwh: float
    before_kwh: float
    after_kwh: float


class EnergyRatioPreview(WireModel):
    """What the correction changes in the consumption from `effective_date` to the last reading (`until`); `drafts`: open drafts that are worked out again.
    `estimated`: it begins with the meter, and how the quarter hour of the replacement is divided is an estimate. `calibration`: one with a factor that is
    in force after that date - if it was set because of the wrong ratio, the difference counts twice. `starts_at`: as in a correction that is saved."""
    ratio: float
    ratio_before: float
    effective_date: str
    starts_at: str | None
    until: str | None
    before_kwh: float
    after_kwh: float
    added_kwh: float
    months: list[EnergyRatioMonth]
    reading: EnergyRatioReading | None
    max_kw_before: float
    max_kw: float
    drafts: int
    estimated: bool
    calibration: EnergyCalibrationInForce | None


class EnergyRatioDraftFailed(WireModel):
    bill_id: str
    reason: str


class EnergyRatioDrafts(WireModel):
    recomputed: int
    failed: list[EnergyRatioDraftFailed]


class EnergyRatioSaved(WireModel):
    """POST meters/{id}/ratio: `meter` and `drafts` only when it was saved."""
    dry_run: bool
    preview: EnergyRatioPreview
    meter: EnergyMeter = None
    drafts: EnergyRatioDrafts = None


# ---------------------------------------------------------------- EL6: manual readings and calibration

class EnergyReadingUse(WireModel):
    """METER-OPENING-READING-2830: what is counted because of a reading, and an ordinary day of the meter (null: too few days are known). `divided`: the
    sum was counted before, and the reading only divides it; this is the part that is further from the ordinary."""
    from_: str = Field(alias="from")
    to: str
    kwh: float
    typical_daily_kwh: float | None
    expected_kwh: float | None
    unusual: bool
    divided: bool


class EnergyManualReading(WireModel):
    """A typed reading of the physical meter (`id` is null in a dry run)."""
    id: str | None
    read_at: str
    value_wh: int
    value_kwh: float | None
    typed_value: str
    typed_unit: Literal["kWh", "Wh", "MWh"]
    counter_kwh: float | None
    system_kwh: float | None
    system_exact: bool
    deviation_kwh: float | None
    effect: Literal["allocation", "record"]
    effect_reason: str
    message: str
    span_from: str | None
    span_to: str | None
    note: str | None
    created_at: str
    created_by: str | None
    created_by_name: str | None
    voided_at: str | None
    voided_by: str | None
    voided_by_name: str | None
    void_reason: str | None
    can_undo: bool
    undo_until: str | None
    ratio: float | None = None  # METERS-EASY-CONNECT-2780: only in a dry run on a meter with a transformer ratio: what `typed_value` was multiplied by
    use: EnergyReadingUse | None = Field(default=None, description="Only in a dry run; null when the reading counts nothing.")


class EnergyCalibration(WireModel):
    """A calibration from a date on: physical = factor x counter + offset (`id` is null in a dry run)."""
    id: str | None
    effective_date: str
    effective_from: str
    factor: str
    offset_wh: int
    offset_kwh: float | None
    anchor_reading_id: str | None
    note: str | None
    in_force: bool
    created_at: str
    created_by: str | None
    created_by_name: str | None
    voided_at: str | None
    voided_by: str | None
    voided_by_name: str | None
    void_reason: str | None
    can_undo: bool
    undo_until: str | None


class EnergyCalibrationCurrent(WireModel):
    factor: str
    offset_kwh: float | None
    calibration_id: str | None
    effective_date: str | None
    identity: bool


class EnergyCalibrationSuggestion(WireModel):
    factor: str
    from_reading_id: str
    to_reading_id: str
    anchor_reading_id: str


class EnergyReadingLog(WireModel):
    """The meter's manual readings and calibrations (undone ones included), the calibration in force and a suggested factor."""
    meter_id: str
    items: list[EnergyManualReading]
    calibrations: list[EnergyCalibration]
    calibration: EnergyCalibrationCurrent
    suggestion: EnergyCalibrationSuggestion | None
    billed_until: str | None
    first_calibration_date: str | None
    undo_window_hours: int
    units: list[str]


class OtherBill(WireModel):
    """OPENING-READING-CORRECTED-2830: an issued bill of the same days that is not being corrected, so the reading does not count. `number`: null for
    whoever may not see the bills."""
    number: str | None


class EnergyManualReadingSaved(WireModel):
    """POST manual-readings: the reading, and the meter's log unless it was a dry run."""
    dry_run: bool
    reading: EnergyManualReading
    explain: bool = Field(description="Whether the page says why, when nothing is counted because of the reading (`explain_unused_reading` of the billing settings).")
    other_bill: OtherBill | None = Field(description="Typed in a corrected bill: the bill that has to be corrected too, before the reading counts.")
    log: EnergyReadingLog = None


class EnergyCalibrationSaved(WireModel):
    """POST calibrations: the calibration, and the meter's log unless it was a dry run."""
    dry_run: bool
    calibration: EnergyCalibration
    log: EnergyReadingLog = None


# ---------------------------------------------------------------- series, readings, consumption

class EnergySeriesPoint(WireModel):
    start: str
    end: str
    date: str = Field(default=None, description="The local day (`step=1d` only).")
    wh: int | None
    kwh: float | None
    coverage: Coverage
    gap: Literal["split", "added"] = Field(default=None, description="With `gaps=true`, a day: a share of a gap, or the whole of one.")


class MeterCaughtUp(WireModel):
    """METER-GAP-CAUGHT-UP-2820: a day or more in which the meter was not read, by the local days, and it brought everything afterwards. `added_day` null: divided evenly over these days."""
    first_day: str
    last_day: str
    added_day: str | None = Field(description="The day that has all of it, because the sensor went on showing its last number.")


class EnergySeries(WireModel):
    meter_id: str
    step: Literal["15m", "1h", "1d"]
    unit: Literal["kWh"]
    items: list[EnergySeriesPoint]
    gaps: list[MeterCaughtUp] = Field(default=None, description="Only when asked for (`gaps=true`).")


class EnergyReading(WireModel):
    at: str
    wh: int
    kwh: float | None
    flags: list[str]


class EnergyReadings(WireModel):
    meter_id: str
    items: list[EnergyReading]
    truncated: bool


class EnergyCounterEvent(WireModel):
    at: str
    kind: str


class EnergyConsumptionItem(WireModel):
    meter_id: str
    wh: int | None
    kwh: float | None
    coverage: Coverage
    covered_seconds: int
    total_seconds: int
    source: str
    last_report_at: str | None
    state: MeterState
    events: list[EnergyCounterEvent]


class EnergyConsumption(WireModel):
    from_: str = Field(alias="from")
    to: str
    items: list[EnergyConsumptionItem]


# ---------------------------------------------------------------- settings

class EnergySettingRange(WireModel):
    min: int | None
    max: int | None
    kind: str
    choices: list[str] | None
    label_he: str


class EnergyStorageClass(WireModel):
    rows: int
    bytes_estimate: int
    # METER-SETTINGS-2790: the oldest of them, so a page can say what a shorter time deletes; null = there is none, or it is not known
    oldest_at: str | None = None


class EnergyStorageClasses(WireModel):
    raw: EnergyStorageClass
    intervals: EnergyStorageClass
    daily: EnergyStorageClass
    drafts: EnergyStorageClass
    # METER-CONTROL-SERVER-2780: the history of the measurements - the readings, and the hours
    measure_detail: EnergyStorageClass
    measure_summary: EnergyStorageClass


class EnergyStorageEstimate(WireModel):
    meters: int
    raw_bytes: int
    intervals_bytes: int
    daily_bytes: int
    measure_detail_bytes: int
    measure_summary_bytes: int
    total_bytes: int


class EnergyStateHistory(WireModel):
    """What the installation's state history (the main database) keeps of the electricity meters: a fixed time, and its size when it is full."""
    days: int
    sensors: int
    rows: int
    bytes: int


class EnergyStorage(WireModel):
    energy_db_bytes: int
    measure_db_bytes: int
    # METER-SETTINGS-2790: free on the disk of the data; null = it could not be read
    disk_free_bytes: int | None = None
    state_history: EnergyStateHistory | None = None
    # TURNOVER-HOUR-AND-CARD-2800: how many days of a meter are split between two customers; their quarter hours are never deleted
    split_days: int = 0
    classes: EnergyStorageClasses
    estimate: EnergyStorageEstimate


class EnergySettings(WireModel):
    """The `energy.*` settings the caller may read (keys are the setting names), whether each is editable, their ranges, and the
    storage in use with the estimate."""
    values: dict[str, int | bool | str]
    editable: dict[str, bool]
    ranges: dict[str, EnergySettingRange]
    storage: EnergyStorage
