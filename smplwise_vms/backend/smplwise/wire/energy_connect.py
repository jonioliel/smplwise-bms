"""Response models of finding, connecting and measuring meters (routers/energy_connect.py; docs/changes/METERS-EASY-CONNECT-2780.md).
Codes, not texts: the screens hold the words. Energy is kWh, volume m³, power kW; field order is the order the services build in."""
from __future__ import annotations

from typing import Literal

from . import WireModel

Medium = Literal["electricity", "water"]
Confidence = Literal["high", "medium", "low"]
Role = Literal["power", "reactive_power", "apparent_power", "power_factor", "voltage", "current", "frequency", "energy_import", "energy_export", "tariff"]
LinkState = Literal["ok", "waiting", "communication_error", "serial_mismatch", "model_mismatch", "identity_error", "format_detection_pending", "read_error", "unknown", "none"]
# what the meters page says about a meter (services/energy_provider.statuses); the measurements answer the same
MeterState = Literal["reporting", "not_reporting", "paused", "retired"]


class MeterLink(WireModel):
    """What the meter's reading sensor says; `none` = it has no such sensor."""
    state: LinkState
    power_read_at: str | None
    detail_read_at: str | None


class MeterPlace(WireModel):
    """Where a meter stands. No unit = a shared meter, or a caller who may not see the units of the building."""
    floor_id: str
    floor_name: str
    building_id: str
    building_name: str
    unit_id: str | None
    unit_label: str | None
    unit_kind: str | None
    home_floor_id: str | None = None  # RENAME-PLACES-2860: the same floor in the home system, where there is one; null = its name leads to two


# ---------------------------------------------------------------- found

class FoundSensor(WireModel):
    ref: str
    role: Role
    slot: str | None
    confidence: Confidence
    reason: str


class FoundCounter(WireModel):
    ref: str
    role: Literal["energy_import", "tariff", "water"]
    slot: str | None
    confidence: Confidence
    reason: str
    value: float | None
    unit: Literal["kWh", "m3"]


class FoundOther(WireModel):
    ref: str
    name: str
    value: float | None


class FoundPlace(WireModel):
    floor_id: str
    unit_id: str | None


class FoundMeter(WireModel):
    medium: Medium
    name: str
    device_id: str | None
    model: str | None
    area_name: str | None
    confidence: Confidence
    reasons: list[str]
    ratio_included: bool
    main: bool
    counter: FoundCounter
    sensors: list[FoundSensor]
    tariffs: list[FoundSensor]
    others: list[FoundOther]
    link: MeterLink
    place: FoundPlace | None
    place_from: Literal["name", "area"] | None
    already_meter_id: str | None
    already_name: str | None
    blocked: Literal["water_off", "water_denied"] | None


class ConnectFloor(WireModel):
    id: str
    name: str
    building_id: str
    building_name: str


class ConnectUnit(WireModel):
    id: str
    label: str
    kind: str
    floor_id: str


class ConnectPlaces(WireModel):
    """The floors and the units a meter can be put on; no units for a caller who may not see them."""
    floors: list[ConnectFloor]
    units: list[ConnectUnit]


class ClockMeter(WireModel):
    """A meter connected earlier whose device says when it was read: what it says now, and what it will say once it knows."""
    meter_id: str
    name: str
    read_at: str
    state: MeterState
    state_after: MeterState


class FoundMeters(WireModel):
    items: list[FoundMeter]
    truncated: bool
    floors: list[ConnectFloor]
    units: list[ConnectUnit]
    clocks: list[ClockMeter]


# ---------------------------------------------------------------- the check and the save

class ConnectCheck(WireModel):
    """What saving would do; `problems` empty = it can be saved. `value` is the reading after the transformer ratio, `raw` the sensor's own."""
    ref: str
    ok: bool
    problems: list[str]
    warnings: list[str]
    meter_id: str | None
    value: float | None
    unit: Literal["kWh", "m3"]
    raw: str | None
    raw_unit: str | None
    power_kw: float | None
    max_kw: float | None
    reported_at: str | None
    link: MeterLink


class ConnectChecks(WireModel):
    items: list[ConnectCheck]


class ConnectResult(WireModel):
    ref: str
    status: Literal["created", "exists", "failed"]
    meter_id: str | None
    problem: str | None


class ConnectResults(WireModel):
    items: list[ConnectResult]
    created: int
    existing: int
    failed: int


class ClockResult(WireModel):
    meter_id: str
    status: Literal["completed", "skipped"]


class ClockResults(WireModel):
    items: list[ClockResult]
    completed: int


# ---------------------------------------------------------------- the measurements

class MeterValue(WireModel):
    """One measurement. `value` is null unless `state` is ok; 0 is a real reading. `last_value` only for an old reading."""
    key: Role
    slot: str | None
    value: float | None
    unit: str | None
    state: Literal["ok", "late", "missing", "stale"]
    reason: str | None
    read_at: str | None
    last_value: float | None


class MeterMeasurements(WireModel):
    meter_id: str
    name: str
    status: Literal["active", "paused", "retired"]
    state: MeterState
    main: bool
    place: MeterPlace | None
    link: MeterLink
    not_reporting_after_seconds: int  # METER-SETTINGS-2790: of this meter - its own time, or the installation's
    values: list[MeterValue]


class MeasurementList(WireModel):
    connected: bool
    fresh_for_seconds: int
    not_reporting_after_seconds: int
    items: list[MeterMeasurements]
