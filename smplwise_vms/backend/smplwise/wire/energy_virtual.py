"""Response models of the virtual meters (routers/energy_virtual.py; docs/changes/VIRTUAL-METER-2810.md): a sum of electricity meters with a name
and a place.

Codes, not texts: the screens hold the words. Power is kW, energy kWh. A sum says how many of its meters are counted and who is not: a meter
that is missing is never 0 and is never left out in silence. A virtual meter is in no other answer of the electricity: not in the sums of the
building, not in the count of the meters that report, not in the tree."""
from __future__ import annotations

from typing import Any, Literal

from . import WireModel
from .building_filter import BuildingFilter

NO_JSON = frozenset({"DELETE /energy/virtual-meters/{virtual_id}"})  # 204, no body

VirtualSide = Literal["add", "subtract"]
# paused = somebody paused it; not_reporting = it ceased to report; late = its reading is delayed, no fault yet; never_read = it never reported;
# not_measured = it does not measure power, only its counter; no_reading = it reports, but nothing is known of this time; removed = it was taken
# out of use, or is not there any more; connected_later = it was connected after the time began and later than the first of the others
MissingReason = Literal["paused", "not_reporting", "late", "never_read", "not_measured", "no_reading", "removed", "connected_later"]
OfferKind = Literal["unit_type", "floor", "main_minus_units"]


class VirtualPlace(WireModel):
    """Where it is shown: a floor, or a whole building (`floor_id` null)."""
    building_id: str
    building_name: str
    floor_id: str | None
    floor_name: str | None


class VirtualMissing(WireModel):
    """A meter that is not counted. `since`: the last report, or when it was taken out; for `connected_later` when it was connected; null = not
    known. `part`: what it did measure in this time is in the value. `name` null = the meter is not there any more."""
    meter_id: str
    name: str | None
    side: VirtualSide
    reason: MissingReason
    since: str | None
    part: bool


class VirtualSum(WireModel):
    """One number: `value` is of what is known, and `counted` of the `of` meters are whole in it; the others are in `missing`, each by name. `value`
    null = nothing is known of any meter that is added. It can be below zero. `actual` = where the true number is when somebody is missing:
    a meter that is added makes it `higher`, one that is subtracted `lower`, both `unknown`; null when all are counted and when there is no value."""
    value: float | None
    counted: int
    of: int
    missing: list[VirtualMissing]
    actual: Literal["higher", "lower", "unknown"] | None


class VirtualNow(VirtualSum):
    """The load now. `read_at` = the oldest reading that is in it."""
    read_at: str | None


class VirtualValues(WireModel):
    """`now` kW; `today` and `month` kWh since midnight and since the first of the month; `yesterday` kWh of yesterday until this time of day."""
    now: VirtualNow
    today: VirtualSum
    yesterday: VirtualSum
    month: VirtualSum


class VirtualNewMeter(WireModel):
    """A meter that fits what this virtual meter was made from and is not in it: it was connected, or placed, since. The screen asks whether to
    add it; `PATCH` with the new formula adds it, `PATCH` with `leave_out` says no and the question is not asked again."""
    meter_id: str
    name: str
    side: VirtualSide


class VirtualMeterItem(VirtualValues):
    """A virtual meter in a list. `add`, `subtract` = the meters by their id. `plain` false = a meter in it is multiplied by a number (a formula
    taken from an account, "30% of the lift"): `terms` of the one meter says by what. `new_meters`: see `VirtualNewMeter`, only for who may
    change it."""
    id: str
    name: str
    place: VirtualPlace | None
    add: list[str]
    subtract: list[str]
    plain: bool
    new_meters: list[VirtualNewMeter]
    revision: int
    created_at: str
    updated_at: str
    formula_changed_at: str | None
    buildings: list[str] | None = None


class VirtualMeterList(WireModel):
    """The virtual meters by name. `can_manage`: this person may make, change and delete them. `most` = how many an installation can have."""
    items: list[VirtualMeterItem]
    can_manage: bool
    most: int
    building_filter: BuildingFilter | None = None


class VirtualTerm(WireModel):
    """One meter inside it, with what it measures itself (not multiplied, not negated). `factor` = a decimal text, "1" unless the formula multiplies it.
    `state` `removed` = it was taken out of use, or is not there any more. `now_reason`: why `now_kw` is null."""
    meter_id: str
    name: str | None
    side: VirtualSide
    factor: str
    state: Literal["reporting", "not_reporting", "paused", "removed"]
    now_kw: float | None
    now_reason: MissingReason | None
    today_kwh: float | None
    month_kwh: float | None


class VirtualOverlap(WireModel):
    """A meter that is counted twice: `above_id`, which is on the same side, feeds it, so what it measures is inside it already. `sure` false = nobody
    placed the meter in the tree, and it stands behind a main meter of its building."""
    meter_id: str
    name: str
    side: VirtualSide
    above_id: str
    above_name: str
    sure: bool


class VirtualAccountFormula(WireModel):
    """The formula as an account takes it (`formula: {"ast": ...}` of `POST / PATCH /energy/accounts`). It is copied there: a later change of the
    virtual meter changes no account. `refused`: why an account cannot take it: a meter in it was removed, or it has more meters than an
    account can have."""
    ast: dict[str, Any]
    sentence_he: str
    meter_ids: list[str]
    refused: Literal["meter_removed", "too_many_meters"] | None


class VirtualSource(WireModel):
    """The offer it was made from, as `VirtualOffer` names it."""
    kind: OfferKind
    ref: str


class VirtualMeter(VirtualMeterItem):
    """One virtual meter. `created_by_name` and `formula_changed_by_name` null = the person is not known any more."""
    can_manage: bool
    terms: list[VirtualTerm]
    overlaps: list[VirtualOverlap]
    formula: VirtualAccountFormula
    source: VirtualSource | None
    created_by_name: str | None
    formula_changed_by_name: str | None


class VirtualCheck(VirtualValues):
    """What a virtual meter would show, before it is saved."""
    plain: bool
    overlaps: list[VirtualOverlap]


class VirtualShared(WireModel):
    """A meter of a floor that is not of a unit: a lift, the stairs. It is not in the offer, and can be ticked beside it."""
    meter_id: str
    name: str


class VirtualOffer(WireModel):
    """A sum this building offers by itself. `label` = the word for a unit type in the plural, in every language of the product ("shops", or the name the
    administrator gave the type); `name` = the name of the floor, or of the main meter. `shared` = what can be added to a floor, each by name and not
    ticked; empty in the other offers. No meter in an offer is counted twice. `made_as` = the
    virtual meter that was made from it already. `ref` names the offer and is sent back as it is."""
    kind: OfferKind
    ref: str
    label: dict[str, str] | None
    name: str | None
    place: VirtualPlace | None
    add: list[str]
    subtract: list[str]
    shared: list[VirtualShared]
    made_as: str | None


class VirtualOffers(WireModel):
    items: list[VirtualOffer]


class VirtualLine(WireModel):
    """The mean load (kW) of each quarter hour, the oldest first; null = nothing is known of any meter that is added. `missing[i]` = how many of its
    meters were not read in it."""
    virtual_meter_id: str
    of: int
    values: list[float | None]
    missing: list[int]


class VirtualLines(WireModel):
    """As `PowerLines`, for the virtual meters: `values[i]` belongs to `start + i * step_seconds`. The quarter hour that runs now is null until every
    meter that was read in the one before it was read in it too."""
    start: int
    step_seconds: int
    unit: Literal["kW"]
    reason: Literal["none", "no_history"] | None
    items: list[VirtualLine]
    building_filter: BuildingFilter | None = None


class VirtualExtreme(WireModel):
    t: int
    v: float


class VirtualChartMeter(WireModel):
    """A meter that is named in the chart. `whole` = nothing at all is known of it in this time; it is not repeated in the gaps."""
    meter_id: str
    name: str | None
    side: VirtualSide
    whole: bool


class VirtualGap(WireModel):
    """A time in which the same meters were missing: `who` = their places in `meters`. The line goes on with the others."""
    start: int
    end: int
    who: list[int]


class VirtualHistory(WireModel):
    """The line of one virtual meter, by its formula of today. `key` `power` = the mean load of each step (kW), `energy` = what was used in each step
    (kWh). `t[i]` (epoch seconds, the start of the step) goes with `v[i]`; null = nothing is known of any meter that is added. `step_seconds` 86400
    = local days, also on the two days of the year that are longer or shorter. `mean` only for the load, `total` only for the energy. `kept_from`:
    nothing older is stored. A step that began and in which not everybody was read yet is not there."""
    virtual_meter_id: str
    key: Literal["power", "energy"]
    unit: Literal["kW", "kWh"]
    start: int
    end: int
    step_seconds: int
    kept_from: int | None
    t: list[int]
    v: list[float | None]
    min: VirtualExtreme | None
    max: VirtualExtreme | None
    mean: float | None
    total: float | None
    of: int
    meters: list[VirtualChartMeter]
    gaps: list[VirtualGap]
    reason: Literal["no_history", "not_measured"] | None
