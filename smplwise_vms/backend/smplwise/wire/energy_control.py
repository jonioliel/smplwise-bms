"""Response models of the meter control page (routers/energy_control.py; docs/changes/METER-CONTROL-SERVER-2780.md): which meter feeds which,
the building now, the last hours of every meter, the history of a measurement, the alerts.

Codes, not texts: the screens hold the words. Power is kW, energy kWh, voltage V, current A, the power factor 0..1. An instant is an ISO
UTC text; the moments of a series are epoch seconds. A value nobody read is null, never 0."""
from __future__ import annotations

from typing import Literal

from . import WireModel
from .building_filter import BuildingFilter
from .energy_connect import MeterPlace
from .energy_totals import EnergyTotals

AlertKind = Literal["silent", "voltage", "spread", "pf", "gap", "never", "limit"]
# main = the top of the building; board = feeds other meters (or is marked main under another one); unit = of a unit; shared = the rest
ControlRole = Literal["main", "board", "unit", "shared"]
HistoryKey = Literal["power", "voltage", "current", "power_factor"]
HistoryRange = Literal["hour", "day", "week", "month"]


# ---------------------------------------------------------------- which meter feeds which

class MeterFeed(WireModel):
    """One meter in the tree. `parent_id`: the meter that feeds it (null = fed from outside, or not set yet: `placed`). When the stored
    parent was removed, its own parent stands here. `suggested_parent_id` is a proposal only; `suggestion` says what it rests on."""
    meter_id: str
    name: str
    status: Literal["active", "paused", "retired"]
    main: bool
    place: MeterPlace | None
    parent_id: str | None
    placed: bool
    suggested_parent_id: str | None
    suggestion: Literal["only_main", "main_name", "unit_kind", "floor", "shared"] | None


class MeterTree(WireModel):
    """The whole tree in one answer. `revision` goes back with the save. `configured`: at least one meter has a parent."""
    revision: int
    configured: bool
    editable: bool
    reason: Literal["no_meters"] | None
    items: list[MeterFeed]


# ---------------------------------------------------------------- the alerts

class MeterAlert(WireModel):
    """One alert. `value` in the unit of the kind: V, % (spread, gap), 0..1 (pf), kW (limit); null for silent. `limit` = what it was held against when it
    began. `missing` (gap) = the meters under it without a value then: their load is in the difference. `ended_at` null = it stands. `other_unit`
    (silent, standing) = the readings come in this unit and cannot be counted."""
    id: str
    meter_id: str
    meter_name: str
    kind: AlertKind
    slot: str | None
    value: float | None
    limit: float | None
    missing: int
    started_at: str
    ended_at: str | None
    end_reason: Literal["back_to_normal", "silent", "paused", "removed", "not_measured"] | None
    other_unit: str | None = None


class AlertCounts(WireModel):
    silent: int
    voltage: int
    spread: int
    pf: int
    gap: int
    never: int
    limit: int


class MeterAlertList(WireModel):
    """The alerts, the newest first. `next_before` = the `before` of the next page, null on the last one. `counts`: the standing alerts."""
    items: list[MeterAlert]
    counts: AlertCounts
    next_before: str | None
    building_filter: BuildingFilter | None = None


class AlertLimits(WireModel):
    """The limits in force (settings `energy.alert_*`), with the two voltages they give."""
    voltage_nominal: int
    voltage_pct: int
    voltage_low: float
    voltage_high: float
    spread_pct: int
    spread_min_a: int
    pf_min: float
    pf_min_kva: int
    gap_pct: int
    gap_min_kw: int
    start_after_minutes: int
    end_after_minutes: int
    silent_after_minutes: int


# ---------------------------------------------------------------- the page

class ControlCustomer(WireModel):
    id: str
    name: str


class ControlAccount(WireModel):
    id: str
    name: str


class MeterGap(WireModel):
    """The load of a meter against the sum of the meters it feeds, now (kW). A meter among them that has no value stands for the meters under it
    (METERS-DIAGRAM-ALL-2830). `missing` of the `count` meters are not known, or not all of what is under them is: their load is in the difference."""
    own_kw: float
    sum_kw: float
    gap_kw: float
    gap_pct: float | None
    missing: int
    count: int


class MeterBelow(WireModel):
    """METERS-DIAGRAM-ALL-2830: a meter that feeds others, as the meter above it counts it. `load_kw` = its own load, or - `worked` - the sum of the meters
    under it when it has none now; null when nothing is known. `measured` of the `count` meters under it, on every level, have a value now and are not
    paused."""
    load_kw: float | None
    worked: bool
    measured: int
    count: int


class ControlMeter(WireModel):
    """What the page needs of a meter beyond `GET /energy/meters` (reading, today, month) and `GET /energy/measurements` (the values now)."""
    meter_id: str
    name: str
    role: ControlRole
    parent_id: str | None
    placed: bool
    feeds: int
    model: str | None
    address: int | None
    customer: ControlCustomer | None
    accounts: list[ControlAccount]
    yesterday_kwh: float | None
    gap: MeterGap | None
    alerts: list[AlertKind]
    buildings: list[str] | None = None
    below: MeterBelow | None = None  # null = it feeds none, or `whole_tree` is false; a server before 2.81.2 does not say it


class ControlMeterCounts(WireModel):
    total: int
    reporting: int
    not_reporting: int
    paused: int


class ControlSummary(WireModel):
    """The building now. `totals` = its sums, the same on every screen (wire/energy_totals.py); `power_kw`, `missing`, `today_kwh` and
    `yesterday_kwh` are the ones in it. `source`: `main` = read from the main meter(s) alone; `meters` = a sum with other meters in it; null = nothing
    measures power, or no sum is known. `meter_ids` = the meters `power_kw` is made of. `power_reason` = why it is null. `yesterday_kw` = the
    same meters in the same quarter hour yesterday, `peak` = their most in the last 24 hours."""
    source: Literal["main", "meters"] | None
    meter_ids: list[str]
    power_kw: float | None
    power_reason: Literal["no_power", "not_reporting", "several_mains"] | None
    power_read_at: str | None
    missing: int
    yesterday_kw: float | None
    peak_kw: float | None
    peak_at: str | None
    today_kwh: float | None
    yesterday_kwh: float | None
    meters: ControlMeterCounts
    alerts: AlertCounts
    totals: EnergyTotals | None = None  # always there; a screen of 2.78 does not know it


class ControlTree(WireModel):
    """`not_placed` = the meters nobody placed in the tree yet."""
    configured: bool
    revision: int
    not_placed: int


class MeterControl(WireModel):
    """`reason`: why there is nothing to show (`no_meters`), or why no measurement can be shown (`no_measurements`: no meter gives more than its
    counter; `disconnected`: the infrastructure is not connected now). `customers_visible` false = the numbers of the customers stand for their names.
    `whole_tree` = the diagram of all the meters at once may be shown (the page of meter control is open to this person); without it no meter says its `below`."""
    now: str
    connected: bool
    reason: Literal["no_meters", "no_measurements", "disconnected"] | None
    tree: ControlTree
    limits: AlertLimits
    customers_visible: bool
    whole_tree: bool = False
    summary: ControlSummary
    meters: list[ControlMeter]
    alerts: list[MeterAlert]
    building_filter: BuildingFilter | None = None


# ---------------------------------------------------------------- the lines and the history

class PowerLine(WireModel):
    """The mean power (kW) of each quarter hour, the oldest first; null = nothing was read in it."""
    meter_id: str
    values: list[float | None]


class PowerLines(WireModel):
    """The load of every meter: `values[i]` belongs to `start + i * step_seconds`. `reason`: no reading was stored yet."""
    start: int
    step_seconds: int
    unit: Literal["kW"]
    reason: Literal["no_meters", "no_history"] | None
    items: list[PowerLine]
    building_filter: BuildingFilter | None = None


class HistoryExtreme(WireModel):
    t: int
    v: float


class HistorySeries(WireModel):
    """One line. `t[i]` (epoch seconds, the start of the step) goes with `v[i]` (the mean), `lo[i]` and `hi[i]` (null when a point is one
    reading). `v` null = a gap: nothing was read. `reason`: why there is no line at all."""
    meter_id: str
    slot: str | None
    t: list[int]
    v: list[float | None]
    lo: list[float | None] | None
    hi: list[float | None] | None
    min: HistoryExtreme | None
    max: HistoryExtreme | None
    mean: float | None
    reason: Literal["not_measured", "no_history"] | None


class MeterHistory(WireModel):
    """The history of one measurement. `step_seconds` null = the readings themselves, at the time each was read. `kept_from`: nothing older is
    stored. The power factor is given by its size: a capacitive one is not below zero here."""
    key: HistoryKey
    unit: str | None
    start: int
    end: int
    step_seconds: int | None
    kept_from: int | None
    items: list[HistorySeries]
