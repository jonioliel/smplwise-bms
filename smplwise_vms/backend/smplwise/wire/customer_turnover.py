"""Response models of routers/customer_turnover.py (CUSTOMER-TURNOVER-2780): one customer leaves a unit or a floor and the next one enters.
Examples of every answer: docs/changes/CUSTOMER-TURNOVER-2780.md (tests/test_customer_turnover_2780.py reads them from there)."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from . import ExactModel
from .unit_name import UnitName

NO_JSON: frozenset[str] = frozenset()
UNMODELLED: frozenset[str] = frozenset()

Medium = Literal["energy", "water"]


class TurnoverDays(ExactModel):
    """Local calendar days, both ends included. `from_time` / `to_time` (HH:MM): only when it begins or ends inside a day."""
    from_: str = Field(alias="from")
    to: str
    days: int
    from_time: str | None = None
    to_time: str | None = None


class TurnoverIssue(ExactModel):
    """One sentence for the person, in the reader's language, and what it is about. The screen shows `text` and decides by `code`."""
    code: str
    text: str
    medium: Medium | None = None
    account_id: str | None = None
    meter_id: str | None = None
    bill_id: str | None = None
    card_id: str | None = None
    days: TurnoverDays | None = None


class TurnoverWho(ExactModel):
    """`id` null: a customer who is created by the action."""
    id: str | None
    name: str


class TurnoverNext(TurnoverWho):
    """`opens_billing`: he gets a customer number together with his first account."""
    opens_billing: bool


class TurnoverPlace(ExactModel):
    """The unit, or the whole floor (`unit_id` null)."""
    holding_id: str
    unit_id: str | None
    floor_id: str | None
    label: str | None
    kind: str | None
    unit_name: UnitName | None
    floor_name: str | None
    building_id: str | None
    building_name: str | None


class TurnoverReading(ExactModel):
    """A meter at local midnight of a day, or at the hour of the turnover. `kind`: reading (measured then) / interpolated (between two reports) / last_report (the meter did
    not report until then; `at` is its last report) / first_reading / pruned / none."""
    at: str | None
    value: str | None
    kind: str


class TurnoverManual(ExactModel):
    """The existing manual reading that fills the hole: POST `path` with {read_at, value, unit}; then ask for the preview again."""
    path: str
    read_at: str
    unit: Literal["kWh", "m3"]


class TurnoverTyped(ExactModel):
    """What a person read on the meter. `difference` from the measured reading (null: nothing was measured then) and what is allowed (`limit`), in the
    unit of the bill. `large`: the save needs a reason."""
    value: str
    difference: str | None
    limit: str | None
    large: bool


class TurnoverTypedSides(ExactModel):
    closing: TurnoverTyped | None = None
    opening: TurnoverTyped | None = None


class TurnoverMeter(ExactModel):
    """`closing`: where the final bill ends. `opening`: where the next account starts (null when nobody enters). They are one reading when
    there is no empty day between the two. `manual`: offered when the closing or the opening reading is missing, and in a turnover inside a
    day also when the meter was quiet at that hour: a typed reading then decides how what was used between its two reports is split.
    `typed`: only when the request had a reading of this meter."""
    meter_id: str
    name: str
    closing: TurnoverReading | None
    opening: TurnoverReading | None
    manual: TurnoverManual | None
    typed: TurnoverTypedSides | None = None


class TurnoverFinal(ExactModel):
    """The last bill of who leaves: a draft until a person issues it. `bill_id` null: the action creates it; set: it is there already."""
    period: TurnoverDays
    quantity: str
    unit: Literal["kWh", "m3"]
    total: str
    bill_id: str | None


class TurnoverEmpty(ExactModel):
    """The days between the two customers. Whatever the meters counted then is on nobody's bill; `quantity` null: not known."""
    period: TurnoverDays
    quantity: str | None
    unit: Literal["kWh", "m3"]


class TurnoverDraft(ExactModel):
    """A draft that reaches past the last day and is replaced by the final one."""
    bill_id: str
    period: TurnoverDays
    total: str | None


class TurnoverOpens(ExactModel):
    """The account the next customer gets: the same meters, price and cycle, from his first day on."""
    name: str
    first_period_start: str
    tariff_name: str
    auto_mode: Literal["off", "draft", "issue"]


class TurnoverContinues(ExactModel):
    """The account the next customer has on these meters already. It goes on from his first day, and no second one is opened."""
    account_id: str
    name: str
    first_period_start: str
    auto_mode: Literal["off", "draft", "issue"]


class TurnoverAccount(ExactModel):
    """An account of who leaves. `chosen` false: it stays as it is, and the rest is null or empty. `paused`: a person stopped it before, so it
    is closed without a final bill and opens nothing. At most one of `opens` and `continues` is set."""
    medium: Medium
    id: str
    name: str
    chosen: bool
    paused: bool
    final: TurnoverFinal | None
    meters: list[TurnoverMeter]
    replaces: list[TurnoverDraft]
    empty: TurnoverEmpty | None
    opens: TurnoverOpens | None
    continues: TurnoverContinues | None


class TurnoverPerson(ExactModel):
    """A resident card of one of the two customers in this place. `action`: disconnect (the card is removed and its phones are signed out) /
    leave_unit (only this unit is taken from a card whose home is elsewhere) / add_unit (this place is added to a card whose home is
    elsewhere) / start (its first day becomes the first day of the customer) /
    stay (nothing changes). `passes`, for a card that enters and is on the card of who leaves today: moves (from the one customer to the
    other) / both (it stays on both, because somebody let it see the bills of who leaves, and it sees them up to the last day). `notes` has the
    sentences."""
    card_id: str
    name: str
    unit_id: str
    unit_label: str
    unit_name: UnitName | None
    side: Literal["leaving", "entering"]
    action: Literal["disconnect", "leave_unit", "add_unit", "start", "stay"]
    passes: Literal["moves", "both"] | None


class TurnoverCard(ExactModel):
    """A resident card that may be the person who enters: of the same telephone, or of the customer himself. `can_link`: it is in this
    building, so it can get the place. A card in a building this reader may not see is never mentioned."""
    card_id: str
    name: str
    unit_id: str
    unit_label: str
    unit_name: UnitName | None
    building_name: str
    can_link: bool


class TurnoverResident(ExactModel):
    """The resident card of who enters. `action`: make (a new card with `name`) / link (`name` has a card, and it gets the place) / null (nothing;
    `missing` says why when something stands in the way). `with_phone`: a telephone is on the card."""
    action: Literal["make", "link"] | None
    name: str | None
    with_phone: bool
    known: list[TurnoverCard]


class TurnoverSame(ExactModel):
    """An existing customer who looks like the new one (as in the refusal `customer_same` of POST /customers)."""
    id: str | None
    energy_customer_id: str | None
    name: str
    reasons: list[str]


class TurnoverPreview(ExactModel):
    """What the action would do. Nothing was written. `plan` goes back with the action: when anything of this changed in between, the action
    is refused (409 `turnover_changed`) and the person looks again.
    `blockers`: the action is refused as long as one is there. `missing`: it needs `accept_missing: true`. `permanent`: what an undo does
    not bring back. `notes`: only to be read; nothing is asked. `resident`: only when `next.resident` was sent. `ends_time` / `starts_time`:
    only of a turnover inside a day; that day is then `ends_on` and `starts_on` both. `twice`: which of the two came twice that night (the
    clock was moved back), so the person says which one."""
    plan: str
    ready: bool
    customer: TurnoverWho
    next: TurnoverNext | None
    place: TurnoverPlace
    ends_on: str
    starts_on: str | None
    ends_time: str | None = None
    starts_time: str | None = None
    twice: list[Literal["ends_time", "starts_time"]] | None = None
    empty: TurnoverDays | None
    accounts: list[TurnoverAccount]
    people: list[TurnoverPerson]
    resident: TurnoverResident | None = None
    same: list[TurnoverSame]
    blockers: list[TurnoverIssue]
    missing: list[TurnoverIssue]
    permanent: list[TurnoverIssue]
    notes: list[TurnoverIssue]


class TurnoverBill(ExactModel):
    """`state` null: the draft was deleted by hand since. `total` is absent without `energy.bills` / `water.bills`."""
    medium: Medium
    account_id: str
    bill_id: str
    period: TurnoverDays
    state: Literal["draft", "issued", "sent", "paid", "void"] | None
    total: str | None = None


class TurnoverOpened(ExactModel):
    """The account the next customer is billed on here. `existing`: he had it before, and no new one was opened.
    `by_hand`: days that were over when the turnover was told, and that are on no bill yet. The automatic run never makes them: the
    screen offers the existing new bill of this account with exactly these days."""
    medium: Medium
    account_id: str
    name: str
    first_period_start: str
    existing: bool
    by_hand: TurnoverDays | None


class TurnoverUndo(ExactModel):
    """`why`: what stands in the way when `possible` is false. `permanent`: what stays changed after the undo."""
    possible: bool
    why: list[TurnoverIssue]
    permanent: list[TurnoverIssue]


class Turnover(ExactModel):
    """A turnover that was done. `side` says whose card asked: the finals belong to who left and the opened accounts to who entered, so each
    list is empty on the other's card, and so is the other's name (null). `reason`: what was written about a typed reading that was far from
    the measured one, on the card of who left."""
    id: str
    created_at: str
    side: Literal["leaving", "entering"]
    customer: TurnoverWho | None
    next: TurnoverWho | None
    place: TurnoverPlace | None
    ends_on: str
    starts_on: str | None
    ends_time: str | None = None
    starts_time: str | None = None
    reason: str | None = None
    finals: list[TurnoverBill]
    opened: list[TurnoverOpened]
    undo: TurnoverUndo


class TurnoverList(ExactModel):
    items: list[Turnover]


class TurnoverUndone(ExactModel):
    """`not_restored`: what did not come back (a draft that can no longer be computed, a resident's phone)."""
    id: str
    not_restored: list[TurnoverIssue]
