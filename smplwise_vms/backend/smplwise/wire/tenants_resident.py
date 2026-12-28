"""Models of the residents' gate answers that the residents' page and app read (TENANTS-GATE-2690; design
docs/security/TENANTS_RESIDENT_GATE.md). The gate's routes live in its own closed inner app (services/tenants/gate_app.py), not in an
operator router, and the gate modules may not import this package (their import allow-list) - so these models are written to
`frontend/src/api/generated/wire-tenants-resident.ts` as a NON_ROUTE file of scripts/gen_wire_types.py, and
tests/test_tenants_gate_2690.py checks that the real answer of `GET /<prefix>/api/me` matches `ResidentMe` key for key."""
from __future__ import annotations

from typing import Literal

from . import ExactModel
from .tenants import UnitName
from .tenants_unit_types import UnitBase


class ResidentDevice(ExactModel):
    """This device: `kind` is the rules it lives by (`android` only for an app key a Key Attestation vouched for)."""
    id: str
    kind: Literal["android", "browser"]
    label: str
    paired_at: str


class ResidentCardUnit(ExactModel):
    """TENANTS-MULTI-UNIT: one unit of a card - the home unit first (`extra` false), then its extra units."""
    id: str
    label: str
    name: UnitName | None = None  # UNIT-TYPES-2780
    extra: bool


class ResidentCard(ExactModel):
    """One live card of the device's number (a number may sit on several cards). `unit` is the home unit's label; `units` every unit of
    the card (TENANTS-MULTI-UNIT: one person, several units)."""
    id: str
    name: str
    role: Literal["owner", "tenant", "committee", "committee_chair", "committee_treasurer", "business", "other"]
    building: str
    unit: str
    unit_name: UnitName | None = None  # UNIT-TYPES-2780
    lang: Literal["he", "en"]
    units: list[ResidentCardUnit] = []


class ResidentConsent(ExactModel):
    """The WhatsApp consent of the cards: `asked` = the page should ask now; `answer` = the one answer of all cards, or null."""
    asked: bool
    answer: Literal["yes", "no"] | None


class ResidentTimeouts(ExactModel):
    """TENANTS-ANSWERS-A-2690 (owner Q57): how long the gate waits for a request's body - a JSON body (`request_ms`), a JSON body of a
    network that sends slowly (`slow_ms`), a photo upload (`upload_ms`). The page waits a little longer than these for an answer, then
    stops and offers to try again (nothing is half stored: every write carries its request id)."""
    request_ms: int
    slow_ms: int
    upload_ms: int


class ResidentLogos(ExactModel):
    """TENANTS-ANSWERS-A-2690 (owner Q35): the first screen's logos - ours (drawn by the page itself) on or off, and the developer's
    company logo as a file name under the gate's `/logo/` route (null: none, or switched off)."""
    ours: bool
    developer: str | None


class ResidentBuilding(ExactModel):
    """`GET /<prefix>/api/building` (the link's public face, first screen): the building's public name, the organisation shown above it
    ('' when `show_site_name` is off), the site kind and language; TENANTS-ANSWERS-A-2690: the page's name ('' = the page's own "My
    building"), the logos and the timeouts; TENANTS-PRIVACY-NOTICE-LINK-2730: `privacy_notice_url`, the management's https link to its
    privacy notice ('' = none: the page shows nothing)."""
    building: str
    organization: str
    kind: str
    lang: str
    page_name: str
    show_site_name: bool
    privacy_notice_url: str
    logos: ResidentLogos
    timeouts: ResidentTimeouts


class ResidentCommitteeCan(ExactModel):
    """TENANTS-COMMITTEE-MODE-2740: what this member may do in committee mode under the building's settings (committee.capacity_can)."""
    inquiries: bool
    messages: bool
    payments: bool
    schedules: bool


class ResidentCommitteeBuilding(ExactModel):
    """TENANTS-COMMITTEE-BUILDING-PICKER-2750: one building where this phone has a committee place - its id (what the page sends in
    `X-Gate-Committee` with every committee request), its name, and the place there (state, capacity, powers)."""
    id: str
    name: str
    state: Literal["on", "ask", "pending"]
    capacity: Literal["chair", "treasurer", "member"]
    can: ResidentCommitteeCan


class ResidentCommittee(ExactModel):
    """TENANTS-COMMITTEE-MODE-2740: committee mode of this phone - `on` (the seat is open), `ask` (the phone is not approved yet: the
    page offers to ask the management), `pending` (the request waits). Sent only for a card with an active membership in a building whose
    committee mode is on; never kept on the phone (the page drops it before it saves anything). TENANTS-COMMITTEE-BUILDING-PICKER-2750:
    `buildings`, every building with a place, in the gate's order (two or more: the page shows a picker); the top-level keys are the
    place a request that names no building gets."""
    state: Literal["on", "ask", "pending"]
    capacity: Literal["chair", "treasurer", "member"]
    can: ResidentCommitteeCan
    buildings: list[ResidentCommitteeBuilding] = []


class ResidentMe(ExactModel):
    """`GET /<prefix>/api/me`. `consent_editable`: the resident may change their own WhatsApp consent - the same decision as
    `POST /<prefix>/api/consent` (gate_app.consent_editable); false while the management keeps the consent. A page that reads an older
    gate without the key keeps its earlier behaviour. `features`: the gate routers merged on this installation. `privacy_behalf`
    (TENANTS-PRIVACY-ON-BEHALF, the owner's M1 decision): the open privacy requests the management recorded on this person's behalf -
    the home screen tells them and points to "I did not ask for it" (a page reading an older gate without the key shows nothing).
    `committee` (TENANTS-COMMITTEE-MODE-2740): committee mode, only for a committee member's phone."""
    device: ResidentDevice
    cards: list[ResidentCard]
    consent: ResidentConsent
    consent_editable: bool
    new_devices: int
    privacy_behalf: int
    features: list[str]
    timeouts: ResidentTimeouts
    committee: ResidentCommittee | None = None  # TENANTS-COMMITTEE-MODE-2740: absent unless this phone is a committee member's


BillKindName = Literal["electricity", "water"]


class ResidentPeriod(ExactModel):
    """Local calendar days, both included. `start_time` / `end_time` (HH:MM): only when the person came, or left, inside that day
    (RESIDENT-BILLS-TURNOVER-HOUR-2810); a period of whole days has neither key."""
    start: str
    end: str
    start_time: str | None = None
    end_time: str | None = None


class ResidentPlace(ExactModel):
    """A unit a bill or a consumption is of, always one of this person's own card (`id` as in `ResidentCardUnit`). `kind`: what the unit
    behaves like; null for a unit without a type. A list of `places` is never empty, the home unit first: what the server cannot say the
    unit of is not sent at all. More than one: a single account counts the meters of all of them."""
    id: str
    name: UnitName
    kind: UnitBase | None


class ResidentBillReceipt(ExactModel):
    """RESIDENT-BILLS-2790: the payment as the management confirmed it. Never sent before that, whatever the resident reported. `name`: whom
    the bill was issued to; `means`: what the confirmed report said, null when nobody reported (the page leaves the line out)."""
    paid_on: str
    total: str
    name: str
    means: Literal["cash", "cheque", "transfer", "app", "other"] | None


class ResidentBillReport(ExactModel):
    """The last "I paid" on the bill: `waiting` for the management, or `declined` (then it may be reported again). Not who reported."""
    state: Literal["waiting", "declined"]
    on: str


class ResidentBillCorrected(ExactModel):
    """The bill of this line that was marked as paid: its number, its sum (the mark holds none of its own) and the day of the mark, and the
    `difference` of the corrected bill to it: below 0 is to refund, above 0 is to add. Nothing is offset by it (BILL-CORRECTION-PAID-2810).
    `settles`: on a bill that was issued as one to pay, the sentence that only the difference is settled, in the page's languages."""
    number: str
    paid_total: str
    paid_on: str
    difference: str
    settles: UnitName | None


class ResidentBillRow(ExactModel):
    """One issued bill (never a draft, never a cancelled one). `quantity` is in `unit`; money is in shekels, VAT included, as it was
    issued. `receipt`: only once the management confirmed the payment. `file`: this installation can give the bill as a PDF.
    `state` "corrected_after_payment": this bill replaced one that was already paid, and the difference is between him and the management. The
    page says so instead of asking for the money: there is no `due_on`, and nothing to report. `corrected`: in this
    state, and on a bill that the management's setting issued as an ordinary bill to pay, also once it is paid.
    BILL-PAID-AMOUNT-2830: `received` and the last day of it (null: it was marked as paid without a sum), `left` of a bill to pay. `payment_cancelled`: the last thing
    that happened is that the management cancelled a payment; why and who is never sent."""
    kind: BillKindName
    id: str
    number: str
    places: list[ResidentPlace]
    period: ResidentPeriod
    issued_on: str
    due_on: str | None
    quantity: str
    unit: Literal["kwh", "m3"]
    total: str
    state: Literal["to_pay", "paid", "corrected_after_payment"]
    corrected: ResidentBillCorrected | None
    receipt: ResidentBillReceipt | None
    received: str | None
    received_on: str | None
    credit: str | None
    left: str | None
    payment_cancelled: bool
    report: ResidentBillReport | None
    can_report: bool
    file: bool


class ResidentBillLatest(ExactModel):
    """The id of the newest bill of each kind (null: none)."""
    electricity: str | None
    water: str | None


class ResidentUnbilled(ExactModel):
    """The first days of a new resident that are on no bill yet; a bill of them is made separately. Only his own days."""
    kind: BillKindName
    places: list[ResidentPlace]
    period: ResidentPeriod


class ResidentBills(ExactModel):
    """`GET /<prefix>/api/bills`: the bills of this person's stay, the newest period first. `since`: the first day of the stay - what the
    page says the bills begin with. `more`: older ones exist and are not sent. `unbilled`: empty once the days are billed.
    `until`: the last day of a stay that is over; null while the person lives there."""
    since: str
    until: str | None
    items: list[ResidentBillRow]
    latest: ResidentBillLatest
    more: bool
    unbilled: list[ResidentUnbilled]


class ResidentBillLine(ExactModel):
    """One line of the bill as it was issued: days, quantity, price without VAT, and the money. `label`: the name the tariff gives the
    hours of the line (a time-of-use line; null on every other line)."""
    what: Literal["energy", "water", "sewage"]
    label: str | None
    period: ResidentPeriod
    quantity: str
    unit_price: str
    amount: str
    vat: str
    total: str


class ResidentMeterReading(ExactModel):
    """What one meter of the bill showed at the first and at the last moment of its period, in the bill's `unit`; null: not captured."""
    start: str | None
    end: str | None


class ResidentHowToPay(ExactModel):
    """How to pay, as it was printed on this bill; of a bill without printed details, as the management has it today. An empty field is `""`. `link`: https only. `text` keeps its lines."""
    text: str
    payee: str
    bank: str
    branch: str
    account: str
    link: str
    phone: str


class ResidentBill(ExactModel):
    """`GET /<prefix>/api/bills/{kind}/{bill_id}`: the row and the lines it adds up from (amounts before VAT, and VAT beside them).
    `readings`: one for each meter of the bill, without its name. `how_to_pay`: only on a bill that is to pay, and null when
    neither the bill nor the management says it."""
    bill: ResidentBillRow
    lines: list[ResidentBillLine]
    readings: list[ResidentMeterReading]
    amount: str
    vat: str
    how_to_pay: ResidentHowToPay | None


class ResidentUsageMonth(ExactModel):
    """One calendar month (`2026-11`) of the stay. `period`: the days counted - fewer than the month in the month of the entry, of the
    exit, and in the current one. `quantity` null: nothing was measured (never zero). `complete`: every day of `period` was measured."""
    month: str
    period: ResidentPeriod
    quantity: str | None
    complete: bool


class ResidentUsageKind(ExactModel):
    """The consumption of one kind in one place (or in the places one account counts together)."""
    kind: BillKindName
    places: list[ResidentPlace]
    unit: Literal["kwh", "m3"]
    months: list[ResidentUsageMonth]


class ResidentUsage(ExactModel):
    """`GET /<prefix>/api/bills/usage`: consumption by month from the entry to the exit, the newest month last."""
    items: list[ResidentUsageKind]


class ResidentBillReported(ExactModel):
    """`POST /<prefix>/api/bills/{kind}/{bill_id}/report`: the bill after the report - a report changes no `state`."""
    bill: ResidentBillRow


class ResidentDocumentRow(ExactModel):
    """TENANT-DOCUMENTS-2820: one document of the building as the resident sees it now. `state` is of the version that counts; `read_at`: the
    first confirmation; `waiting`: a confirmation is asked and was not given; `reminded_at`: only while the resident did not do it.
    `unseen`: the resident did not open the current version yet, also when an earlier confirmation still holds (`state` is `read`)."""
    id: str
    title: str
    kind: Literal["rules", "minutes", "guide"]
    building: str
    version: int
    published_at: str
    pages: int
    what_changed: str
    ask_read: bool
    state: Literal["new", "opened", "read"]
    read_at: str | None
    waiting: bool
    unseen: bool
    reminded_at: str | None


class ResidentDocuments(ExactModel):
    """`GET /<prefix>/api/documents`: those that wait for a confirmation first, then the newest. `enabled`: the documents are on in a building
    of the resident."""
    enabled: bool
    waiting: int
    documents: list[ResidentDocumentRow]


class ResidentDocument(ExactModel):
    """`GET /<prefix>/api/documents/{document_id}`: asking for it marks the version opened."""
    document: ResidentDocumentRow


class ResidentDocumentRead(ExactModel):
    """`POST /<prefix>/api/documents/{document_id}/read`."""
    ok: bool
    id: str
    version: int
    read_at: str


MODELS: tuple[type[ExactModel], ...] = (ResidentDocumentRow, ResidentDocuments, ResidentDocument, ResidentDocumentRead,
                                        ResidentMe, ResidentDevice, ResidentCard, ResidentConsent, ResidentTimeouts, ResidentLogos,
                                        ResidentBuilding, ResidentCardUnit, ResidentCommittee, ResidentCommitteeCan,
                                        ResidentPeriod, ResidentBillReceipt, ResidentBillReport, ResidentBillCorrected, ResidentBillRow, ResidentBillLatest, ResidentUnbilled, ResidentBills,
                                        ResidentBillLine, ResidentMeterReading, ResidentHowToPay, ResidentBill, ResidentUsageMonth, ResidentUsageKind, ResidentUsage, ResidentBillReported)
