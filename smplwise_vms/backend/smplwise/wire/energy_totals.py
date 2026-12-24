"""Response models of the sums of the electricity meters (services/meter_totals.py; docs/changes/METER-TOTALS-2790.md): one shape on every
screen, so the same building shows the same number everywhere.

Power is kW, energy kWh. A number nobody knows is null, never 0, and every sum says how many meters are missing from it."""
from __future__ import annotations

from typing import Literal

from . import WireModel
from .building_filter import BuildingFilter


class EnergyTotal(WireModel):
    """One period of some meters. `total` = the number a screen shows, and `of` = what it was made of: `main` = what the main meters measured,
    the meters no main meter covers, and the units behind a main meter that has no number; `units` = the meters that feed no other meter alone.

    `main` = the main meters alone (null when one of them is not in `total`). `units` = the known ones of the meters that feed no other. `gap` = `total`
    minus `units`, only for `of` = `main`; it can be below zero, and what the `units_missing` meters used is in it. `missing` = the meters
    that belong in `total` and have no number, a silent main meter among them, also one that went silent in the middle and measured less than
    its units, which are in `total` then; a paused meter is not counted. `behind` = the meters in
    `total` that stopped reporting: their number ends at their last report. `late` = a main meter was connected after the period began and
    measured less than the units behind it, so the units are in `total` and not the main."""
    total: float | None
    of: Literal["main", "units"] | None
    main: float | None
    units: float | None
    gap: float | None
    missing: int
    units_missing: int
    behind: int
    late: bool = False


class EnergyTotals(WireModel):
    """The sums of some meters: a site, a building or a chosen place. `reason`: `no_meters`; `several_mains` = main meters of one building
    that the tree does not put above or beside one another, so nobody knows what they measured together, and `total` has the units of that building.
    `now` = the load (kW), null when no meter measures power. `today`, `month` = since midnight and since the first of the month (kWh), each by
    what is known in it. `yesterday` = yesterday until this time of day, of the same meters that made `today`. `main_ids`, `unit_ids` = the
    meters in use behind `main` and `units`. `main_silent_since` = the last report of a main meter that ceased to report (the first to cease, when
    there are several); null when they all report, or when one of them never did. `unplaced_dash` = the installation asked for a dash instead of the
    sum of the units while `reason` is `several_mains`: a screen shows that sum under the dash, as a virtual meter."""
    reason: Literal["no_meters", "several_mains"] | None
    main_ids: list[str]
    unit_ids: list[str]
    now: EnergyTotal | None
    today: EnergyTotal
    yesterday: EnergyTotal
    month: EnergyTotal
    main_silent_since: str | None = None
    unplaced_dash: bool = False


class EnergyRangeTotal(EnergyTotal):
    """The same, of the time that was asked for."""
    start: str
    end: str


class EnergyTotalPoint(WireModel):
    """One hour or one local day of the range, of the meters that made the `total` of the whole range."""
    t: str
    total: float | None
    main: float | None
    units: float | None
    gap: float | None
    missing: int


class EnergyTotalArea(WireModel):
    """What the units of one place used today: `id` as the meters page has it in its address (`unit:`, `shared:`, an area, `_none`). `name` is
    the area's, `unit_kind` and `unit_label` name a unit, and `shared:` has the name of its floor alone. Who may not see the units of a building
    gets its floors, each as `shared:`. The places add up to `today.units`."""
    id: str
    name: str | None
    floor_id: str | None
    floor_name: str | None
    unit_kind: str | None
    unit_label: str | None
    today: float | None
    missing: int


class EnergyTotalsPage(EnergyTotals):
    """`area` = the place that was asked for. `whole_building` = the installation shows the whole building also when a place is chosen, so `area` was
    left out. `range` and `points` only when a time and a step were asked for."""
    area: str | None
    whole_building: bool = False
    range: EnergyRangeTotal | None
    points: list[EnergyTotalPoint] | None
    areas: list[EnergyTotalArea]
    building_filter: BuildingFilter | None = None
