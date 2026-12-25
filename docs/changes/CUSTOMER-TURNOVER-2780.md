# CUSTOMER-TURNOVER-2780 - one customer leaves a unit and the next one enters, in one action (SERVER)

Status: **server only, behind `customers.enabled` (off)**. Nothing changes for an installation. The screen is built on this contract by
the customer card's row. Built on CUSTOMER-CARD-2780. One column in migration 0263, which is not released yet.

## 1. What the action does

`customer_id` in the path is always **who leaves**. All of it is saved together, or nothing is.

1. His stay ends on `ends_on` (without it: the day before the next one's `starts_on`).
2. Each of his chosen accounts gets a **final draft** up to that day and is paused. A person issues it; the action never issues, sends or
   marks as paid. An issued bill never changes. An account that was paused before is closed on the same day, without a final bill.
3. The next customer (one that exists, or a new one) holds the place from `starts_on`, and gets an account on the same meters, price and
   cycle that starts on that day. Whoever has an account on these meters already goes on with it, and no second one is opened.
4. Days between the two belong to nobody: they are on no bill of either.
5. The residents of who leaves are signed out of this place (one who lives elsewhere too keeps the other unit); the residents of who enters
   start on `starts_on`.

`next: null` with `ends_on` is a customer who leaves an empty unit. The next one enters later by the same action on the same `holding_id`.

## 2. The contract

| Route | What it does |
|---|---|
| `POST /customers/{customer_id}/turnovers/preview` | Computes everything and writes nothing. |
| `POST /customers/{customer_id}/turnovers` | Does it: the same body, with `plan`, `accept_missing` and `client_request_id`. |
| `GET /customers/{customer_id}/turnovers` | What was done on this customer's card, and whether it can still be undone. |
| `POST /customers/{customer_id}/turnovers/{turnover_id}/undo` | Back to how it was, as long as no bill of it stands. A cancelled bill does not hold it, and stays on the list with its number. |

Models: `smplwise/wire/customer_turnover.py`; types: `frontend/src/api/generated/wire-customer-turnover.ts`. Every text of an answer comes
in the reader's language; the screen decides by `code`, never by the text.

**The flow of the screen**: preview -> the person looks -> save with the `plan` of that preview. A blocker disables the button. Something
missing needs its own confirmation (`accept_missing: true`), or a manual reading and a new preview (`manual.path` is below `/api/v1`, the
existing route of the meter).

**Who may.** Whoever turns a place over holds both sides. One side alone gets 403 with the usual text and nothing of the other side: no
amount, no name. Every 403 is in the audit log.

| Route | Needs |
|---|---|
| preview, save, undo | the customer and his place are visible to the caller (else 404), and **all** of: `tenants.manage` of the place's building, `energy.manage`, `energy.bills` |
| the same, with a water account in it | also `water.manage` and `water.bills` |
| the same, with residents who enter from another building | also `tenants.manage` of that building |
| `GET .../turnovers` | whoever sees the customer. `place`: `tenants.view` of the building, or `energy.manage`. `finals` / `opened`: `energy.view` (water: `water.view`). `total`: `energy.bills` / `water.bills`. Without the rights of the undo `undo.possible` is false with `not_allowed` |

A tax number is in no answer and no text here; `same` follows the rule of `POST /customers`. Each customer's card shows his own side only:
the card of who left never names who entered, and the other way round.

Refusals of the save (409): `turnover_changed` (something changed since the preview: ask again), `turnover_blocked` (details:
`blockers`), `turnover_missing` (details: `missing`), `customer_same` (details: `same`, as in `POST /customers`). Sending the same
`client_request_id` again answers the turnover that was made, and makes nothing; for another customer it is `request_reused`. Of the
undo (409): `turnover_kept` (details: `why`). A rule of a resident's card that refuses one step keeps its own code
(`tenants_...`, 409), and nothing is saved.

### Preview

Request:

```json request:TurnoverIn
{"holding_id": "h-1", "starts_on": "2026-09-16", "ends_on": "2026-09-14",
 "next": {"name": "דוגמה חדשה", "kind": "person", "phone": "050-000-0102", "contacts": ["card-2"], "resident": {}}}
```

`next` of a customer that exists: `{"customer_id": "c-2", "contacts": []}`. Optional: `accounts` (`[{"medium": "energy", "id": "a-1"}]`;
without it all of his accounts, when this is the only place he holds; an account on the same meter as a chosen one is always chosen
too, because a meter passes on whole) and `leaving` (card ids; without it all of his people here).

`next.resident` (TURNOVER-HOUR-AND-CARD-2800) is the resident card of who enters. Without the key nothing is said and nothing is made, as in
2.79. `{}`: the server proposes. `{"make": false}`: none. `{"card_id": "card-7"}`: this card of the building is the same person and gets
the place. `{"name": "..."}`: who is registered for a business; without a name a business gets no card.

A turnover inside a day (TURNOVER-HOUR-AND-CARD-2800): `ends_time` and `starts_time`, `HH:MM` of the installation's clock, beside `ends_on` and
`starts_on`. Without `ends_on` who leaves is gone in the instant the next one enters, so `starts_on` and `starts_time` are enough. In a night when
the clock is moved back an hour comes twice: `ends_later` / `starts_later` mean the second time. An hour that a night skipped is refused (422).
`typed`: what a person read on the meters, `[{"medium": "energy", "meter_id": "m-1", "side": "closing", "value": "1140.5"}]`, in the unit of the
bill; `side` `opening` only when the two are not the same instant. All of these may be left out, and then everything is whole days, as in 2.79.

Answer:

```json answer:TurnoverPreview
{"plan": "3f0c9a51d2b84e6f7a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef", "ready": false,
 "customer": {"id": "c-1", "name": "דוגמה ישנה"},
 "next": {"id": null, "name": "דוגמה חדשה", "opens_billing": true},
 "place": {"holding_id": "h-1", "unit_id": "u-1", "floor_id": null, "label": "12", "kind": "apartment", "unit_name": {"he": "דירה 12", "en": "Apartment 12", "ar": "شقة 12", "ru": "Квартира 12"}, "floor_name": "קומה 3",
           "building_id": "b-1", "building_name": "בניין לדוגמה"},
 "ends_on": "2026-09-14", "starts_on": "2026-09-16", "empty": {"from": "2026-09-15", "to": "2026-09-15", "days": 1},
 "accounts": [
   {"medium": "energy", "id": "a-1", "name": "חשמל 12", "chosen": true, "paused": false,
    "final": {"period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14}, "quantity": "140.00", "unit": "kWh", "total": "82.60", "bill_id": null},
    "meters": [{"meter_id": "m-1", "name": "מונה 12",
                "closing": {"at": "2026-09-14T21:00:00Z", "value": "1140.000", "kind": "reading"},
                "opening": {"at": null, "value": null, "kind": "none"},
                "manual": {"path": "/energy/meters/m-1/manual-readings", "read_at": "2026-09-15T21:00:00Z", "unit": "kWh"}}],
    "replaces": [], "empty": {"period": {"from": "2026-09-15", "to": "2026-09-15", "days": 1}, "quantity": null, "unit": "kWh"},
    "opens": {"name": "חשמל 12", "first_period_start": "2026-09-16", "tariff_name": "תעריף לדוגמה", "auto_mode": "draft"}, "continues": null}],
 "people": [{"card_id": "card-1", "name": "דוגמה ישנה", "unit_id": "u-1", "unit_label": "12", "unit_name": {"he": "דירה 12", "en": "Apartment 12", "ar": "شقة 12", "ru": "Квартира 12"}, "side": "leaving", "action": "disconnect", "passes": null},
            {"card_id": "card-2", "name": "דוגמה חדשה", "unit_id": "u-1", "unit_label": "12", "unit_name": {"he": "דירה 12", "en": "Apartment 12", "ar": "شقة 12", "ru": "Квартира 12"}, "side": "entering", "action": "start", "passes": null}],
 "resident": {"action": null, "name": null, "with_phone": false, "known": [
   {"card_id": "card-7", "name": "דוגמה אחרת", "unit_id": "u-9", "unit_label": "9", "unit_name": {"he": "דירה 9", "en": "Apartment 9", "ar": "شقة 9", "ru": "Квартира 9"}, "building_name": "בניין לדוגמה", "can_link": true}]},
 "same": [], "blockers": [],
 "missing": [{"code": "no_opening_reading", "text": "אין קריאה של המונה \"מונה 12\" ליום הכניסה, 16.09.2026.", "medium": "energy",
              "account_id": "a-1", "meter_id": "m-1"}],
 "permanent": [{"code": "phones_disconnected", "text": "הטלפונים של מי שעזבו ינותקו, וביטול לא יחבר אותם מחדש.", "card_id": "card-1"}],
 "notes": []}
```

`ready` is true when there is no blocker and nothing is missing.

`resident` is there only when the request has `next.resident`. `action`: `make` (a card is made: `name`, and `with_phone` when it has a
telephone), `link` (the card that was named gets the place) or null (none, `missing` or the choice says why). `known`: the cards that may be
the same person, in the buildings this reader reads. `can_link`: the card is in this building.

`accounts[].continues` (instead of `opens`): the account of the next customer that goes on, with `account_id`, `name`,
`first_period_start` (the first day of the stay: an account without bills is moved to it) and `auto_mode`. `accounts[].paused`: a person
paused it before. It has no `final`, `opens` or `continues`.

Only of a turnover inside a day, and never null there: `ends_time`, `starts_time`, and `from_time` / `to_time` of `empty` and of the periods of a
bill. The day that is split is then `ends_on` and `starts_on` both. `twice`: which of the two hours came twice that night. Only for a meter that was
in `typed`: `meters[].typed.closing` / `.opening` with `value`, `difference` from the measured reading, `limit` and `large`.

| `blockers` | |
|---|---|
| `day_not_over` | The last day has not ended yet, or its hour has not come, so there is no last reading. |
| `hour_not_kept` | The day of the hour is kept only as a total by now (after 26 months), so it cannot be split. The turnover can be told without an hour. |
| `billed_after` | An issued bill of who leaves (`bill_id`, `days`) covers days after the last day. A person cancels it (`POST .../bills/{id}/void`) and asks for a new preview; the days until the last day then go into the final bill. Or another day. A correction keeps the days of its bill, so it does not help here. |
| `draft_after` | A draft of who leaves (`bill_id`, `days`) covers days after the last day, also one the automatic run made. A person deletes it and asks for a new preview. Or another day. |
| `correction_after` | The same with the draft of a correction. `text` names the bill it was to correct. When that bill was issued and not cancelled, it is in the list too (`billed_after` or `paid_after`). |
| `paid_after` | The same with a bill that was paid. A paid bill has no cancel, so the text names the first day the place can pass on, and says that the days after the last day are settled outside the system. There is no action beside it, only another day. |
| `already_left` | He left on another day, or the next customer already entered here. |
| `place_held` | Another customer holds the place from the first day on. |
| `customer_same` | An existing customer looks like the new one (`same`): choose them, or send their id in `not_same`. |
| `choose_accounts` | Who leaves holds more places, so somebody must say which accounts belong to this one (`accounts`). |
| `bill_failed` | The final bill cannot be computed (`text` says why, for instance no price or no VAT on a day). |
| `account_failed` | An account like this one cannot be opened (`text` says why, for instance a meter that was deleted). |
| `customer_closed` | The billing card of who enters is closed. |
| `account_taken` | A chosen account is not an open account of who leaves. |
| `account_in_the_way` | Who enters has an account (`account_id`) that counts the same meter and cannot go on: it billed other days, counts other meters, or is one of two. A person pauses it, cancels or deletes its bills from the first day on, and asks for a new preview: then a new account is opened. |
| `counted_twice` | Two accounts of who leaves count the same meter, and who enters would get both. A person pauses one of them and asks for a new preview. |

| `missing` | |
|---|---|
| `no_closing_reading` / `no_opening_reading` | No reading around that midnight. `manual` says where a manual one goes. |
| `not_reported` | The meter did not report until the last day ended: the final bill ends at its last report. |
| `resident_unlinked` | One per resident card (`card_id`) in the place that belongs to no customer. The action does not touch it, so that phone stays connected to the place. The screen offers to link the card to the customer who leaves or enters (`POST /customers/{id}/contacts`, or `next.contacts`) and then a new preview; or the person confirms that it stays. |
| `card_same` | A resident card of this building (`card_id`, and its unit in `resident.known`) has the same telephone, or belongs to the same customer. No second card is made. The screen offers to link it (`next.resident.card_id`) or to go on without a card. |
| `card_taken` / `card_full` / `card_no_unit` | No card is made: the telephone is in this place already, the unit has no room for another telephone, or the floor has no units. |
| `card_phones` | Instead of the first two, for a caller who does not see the telephones of the building (CUSTOMER-PHONE-SCOPE-2800). |
| `card_no_room` | The card that was named cannot get the place (`text` says why). It is linked to the customer all the same. |
| `first_bill_by_hand` | The turnover is told late: `days` of who enters are over, and the automatic run never makes a period that ended before the account was there. After saving the new customer's card has them in `opened[].by_hand`, until they are on a bill: the screen offers the existing new bill of that account (`POST /energy/accounts/{id}/bills` or `POST /infra/water/accounts/{id}/bills`) with `period` = these days. |
| `account_continues` | Who enters has an account (`account_id`) that counts the same meters. The confirmation means: go on with it, open no second one. Without the confirmation nothing is saved. |
| `account_paused` | A paused account (`account_id`) with a meter that no other account bills. It is closed with the rest: the days it did not bill stay without a bill, and nothing is opened from it. To bill, a person activates it first. |
| `account_unplaced` | The customer who leaves has an open account that is not in this turnover because one of its meters stands in no building (CUSTOMER-ROLE-BUILDING-2810). Nothing of the account is named. Whoever keeps the whole installation closes it. |
| `draft_waits` | A draft a person made (`bill_id`, `days`) of days before the final bill was never issued. A draft over days of an issued bill cannot be issued and is not here, so a correction is, only when the bill it was to correct was cancelled. The screen offers to open it. It is kept after the turnover. |
| `reading_differs` | What was typed for a meter is far from the measurement: more than 1% of what the meter counted on that day, or 5 kWh / 0.5 m3, whichever is more. The bill follows the measurement. The save needs `reason`. |
| `unbilled_before` | `days` are on no bill, and the final one does not cover them: between two bills, before the first one, or more than a year before the last day. One for each stretch of days. They can be billed on the closed account later, by hand. |

| `permanent` | |
|---|---|
| `phones_disconnected` | A resident who left is signed out; an undo does not sign them in again. |
| `unit_left` | A resident who lives elsewhere too moves to the other unit; an undo does not move the card back. |
| `customer_number` | A customer number that was given is not given again. |
| `card_kept` | Only in the answers of an undo: the resident card the turnover made was changed or used since, so it stays, with its customer. |

| `notes` | Only to be read: nothing is asked, and `ready` does not depend on them. |
|---|---|
| `card_elsewhere` | Who enters has a resident card (`card_id`) in another building this reader reads. A card belongs to one building, so a separate one is made. |
| `reading_compared` | What was typed for a meter, beside the measurement. The difference is allowed. |
| `contact_moves` | A card (`card_id`) that enters is on the card of who leaves today, and moves to the next customer (`people[].passes` = `moves`). |
| `bills_until` | A card that receives the bills of who leaves does not go with them: it enters with the next customer (`people[].passes` = `both`) or stays in the place. It sees the bills of the days of the stay, up to the last day. |

### Save

```json request:TurnoverSave
{"holding_id": "h-1", "starts_on": "2026-09-16", "ends_on": "2026-09-14",
 "next": {"name": "דוגמה חדשה", "kind": "person", "phone": "050-000-0102", "contacts": ["card-2"], "resident": {}},
 "plan": "3f0c9a51d2b84e6f7a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef", "accept_missing": true, "client_request_id": "7f1d2c3b-0001"}
```

Answer (201), and one item of the list:

```json answer:Turnover
{"id": "t-1", "created_at": "2026-09-17T08:00:00Z", "side": "leaving",
 "customer": {"id": "c-1", "name": "דוגמה ישנה"}, "next": null,
 "place": {"holding_id": "h-1", "unit_id": "u-1", "floor_id": null, "label": "12", "kind": "apartment", "unit_name": {"he": "דירה 12", "en": "Apartment 12", "ar": "شقة 12", "ru": "Квартира 12"}, "floor_name": "קומה 3",
           "building_id": "b-1", "building_name": "בניין לדוגמה"},
 "ends_on": "2026-09-14", "starts_on": "2026-09-16",
 "finals": [{"medium": "energy", "account_id": "a-1", "bill_id": "bill-9", "period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14},
             "state": "draft", "total": "82.60"}],
 "opened": [],
 "undo": {"possible": true, "why": [], "permanent": [{"code": "phones_disconnected", "text": "הטלפונים שנותקו לא יחוברו מחדש.", "card_id": "card-1"}]}}
```

`reason` (up to 300 characters) goes with the same body when a typed reading is far from the measured one (`meters[].typed`, `large`). Without it the save is
refused: 409 `turnover_reason`, with the sentences in `details.missing`. It stays with the turnover, and is shown on the card of who left.

On the card of who entered, `side` is `entering`, `opened` has the accounts of the place (`existing`: he had it before, and it went on),
and `finals` and `customer` are empty. After the save the
screen of the next customer is found by `GET /customers` (the new customer's card), never through the old one's.

`undo.why` (when `possible` is false): `bill_issued` (a bill of it was issued and not cancelled), `changed_since` (the place, an account or the stay was
changed by hand since, or a later turnover of the same place comes first), `not_allowed`, and always on the card of who entered
`other_card`: the undo is on the card of who left.

### Undo

No body. The path is of who left. `not_restored` may also have `draft_lost` (a draft that the final one replaced and that can
no longer be computed), `unit_left`, and `link_lost` (a resident's extra unit that could not be added again). Answer:

```json answer:TurnoverUndone
{"id": "t-1", "not_restored": [{"code": "phones_disconnected", "text": "הטלפונים שנותקו לא יחוברו מחדש.", "card_id": "card-1"}]}
```

## 3. How it is built

- **One plan.** The preview and the save run the same function; the save compares its `plan` (a hash of the days, readings, amounts and
  row versions) with the one the person saw. The write is inside one savepoint of one write transaction, so two people at once end with
  one turnover and one `turnover_changed`.
- **No money rule here.** The final bill is `compute` of `energy_billing` / `water_billing`; the days without a customer are
  `period_kwh` / `period_m3`. The days of the final bill go from where the account was billed to the last day.
- **The final draft waits.** It is stored like an automatic draft, which the monthly clean-up leaves alone: the account is closed and
  nobody would bill those days again. A draft that ends on the last day is replaced by it and comes back with the undo. A draft that goes on
  after the last day, a correction too, stops the turnover (`draft_after`, `correction_after`): a person deletes it first.
- **A draft is checked again when it is issued** (`account_span.refuse_bill` in `bill_ledger.seal`, electricity and water, by hand and by the
  automatic run, inside the transaction of the issue): `account_passed_on` when a day of it belongs to the other customer. The same check
  comes before a new computation of a draft is stored. A correction whose days are all the customer's own is issued as before.
- **A turnover may be written days later.** The closing and the opening reading are those of midnight at the end of the last day and at the
  start of the first one, not of the day it is written, and the days between them are on no bill of either account.
- **Days without a bill are said before the save** (`unbilled_before`, one for each stretch), wherever they are between the first day of the
  account and the final bill.
- **The days of an account** (`services/account_span.py`, one settings row per account of a turnover). The meter goes on counting for the
  next customer, so the history of both accounts, the chart on the paper and the open period stop at the turnover, and
  `account_passed_on` (409) refuses a bill over the other's days, opening the closed account again, moving it to another customer, and an
  earlier start of the new one. An account that was never part of a turnover has no row, and nothing about it changes.
- **One active account of a customer on a meter** (`account_span.refuse_second`, electricity and water). Two of them charge every day twice,
  so making a second one, activating a paused one, moving one from another customer and a formula that adds the meter are refused with
  `account_exists` (409, details: `account_id`, `meter_id`). A meter that is split between accounts (two halves) or taken off in one of
  them is charged once, and is allowed. Accounts that are there already are not touched. While the customers are off nothing is refused.
- **An account does not pass to another customer by editing it** (`account_span.refuse_move`, electricity and water, inside the transaction
  of the save). An edit that changes the customer is refused with `account_other_customer` (409, details: `by`) when the account has a bill
  of somebody else that is not void, a draft too, or when days since its first one are in a stay of its customer. The sentence names a way
  that works: `turnover` when there is a place to turn over, else `new_account` (a last bill, a pause, and a new account from the day
  after), and for a wrong choice without an issued bill, a new account instead of this one. An account without a stay and without bills, or
  with void ones only, is still corrected, and its days that were not billed go with it. A customer with a place keeps his account also
  before its first day. Every other field is edited as before, and while the customers are off nothing is refused. These two edits are the
  only way to change the customer of an account: joining two cards of one person, separating them and the restore of a file leave it as it
  is.
- **An account that went on** gets the same first day as a new one, so it never bills the days of who left. The undo gives back its
  earlier first day, and is refused once a bill of it was issued after the turnover.
- **A draft a person made** is removed after 30 days when nobody touched it. On an open account the automatic run makes these days again. A
  closed account has no such run, so there the clean-up leaves it, like the final draft. A draft over days of an issued bill is still
  removed. A correction that was left is one, unless the bill it was to correct was cancelled.
- **The mark that two customers are in one place together** is of two people and not of the place: who enters gets it only while another
  customer is still there. Somebody who came to the place after the last day is a change since the turnover, and the undo is refused.
- **What an undo needs** is one settings row per turnover: ids and dates, never a name.
- **The account's name** is on the bills of the next customer, so a name that carries a name of who left is written anew from the place.
- **Audit**: `customers.turnover` and `customers.turnover.undo`, one row for each of the two customers, with ids, dates and codes only. No row
  names the other customer; the id of the turnover joins the two, and it opens nothing by itself.
- **The paper of the final bill** (electricity and water): its title says "final bill", its first note says until which day it charges, and
  for a meter that went silent it says by which reading the account was closed, with the date, instead of promising a next bill. Hebrew
  and English, like every note of a bill; the title is Hebrew, as on every bill. The words are decided when the bill is computed
  (`compute(final=...)` in the action, and afterwards by the last day of the account), so a draft that is computed again and a correction
  keep them, and the draft that comes back with an undo is a regular one. A regular bill did not change by a letter.
- **The days of a meter on the customer card** (`GET /customers/{id}/parts`, `meters[].starts_on` / `ends_on`): the meter goes on counting
  for the next customer. After a turnover these are the days of the account. Without one the meter begins as described below for an
  account without a turnover, and ends with the last stay once the customer holds no place and the account rests or the meter is on an open
  account of somebody else. The strip of a unit (`GET /customers/units/{unit_id}`) has only the meters that count for him today. The chart
  itself is read from the meter, so the screen asks for these days only.
- **An account that was opened without a turnover** (`account_span.own`). Its history, the comparison and the chart on the paper begin when
  its customer entered: with the stay the account was opened in, or with the account's first day when a meter was on an earlier account of
  somebody else. The same day is the first day of the meter on the customer card. Nothing is written, so the first day of the account can
  still be corrected. With the customers off only the second of the two is known (BILL-PAPER-2790).
- **The readings of a meter** (`series`, `readings`, `consumption`, electricity and water) are read for the whole site with its own
  permission and know no customer. A test holds that neither a manager of the residents nor a resident gets them.
- **A resident of the next customer who was registered before the turnover.** A card made in a held unit joins the unit's customer
  (CUSTOMER-TWO-DOORS-2780). When `next.contacts` names it, it moves to the next customer and is not on the card of who left any more; the
  undo puts it back. The plan says so in `notes`.
- **Who receives the bills of who left** (`customer_contacts.sees_bills`), and does not go with them, receives them up to the last day of the
  stay: `customer_contacts.bills_until` (migration 0263), a local calendar day, null when there is no end. The bills of the stay remain
  open. `GET /customers/{id}` has it beside the mark (`contacts[].bills_until`). Whoever marks "receives bills" again, or takes the mark
  off, removes the day. The undo gives back the day that was there before, only when it is still the one the turnover wrote, and never
  touches the mark itself. A card that goes with the customer keeps the mark as it is.

## 4. Not built

- The screen (the customer card's row).
- **A credit for a bill that was paid** (a known limit of 2.78, in the management guide 11.7 too). Example: a customer left on 14 September,
  paid the bill of the whole of September, and the turnover is told in October. The place can pass from 1 October only; the leaving
  customer stays on the card until 30 September, the entering one gets no bill for 15 to 30 September, and what they owe each other for
  these days is settled outside the system. A credit is a row of its own, because it changes the rules of issued bills.
- A turnover in advance: the last day must be over, because the last reading is part of what the person approves.
- Splitting a floor into units, or several units into a floor, while it passes on.
- Offering the unit's own meters when he holds several places (needs the unit of a meter: METERS-EASY-CONNECT-2780); until then the
  person chooses the accounts.
- A file (PDF) of a water bill: the product has none yet, so the final water bill has its words on the screen only.
- Water accounts while the water module is off: they are not part of the action.
- Arabic and Russian texts.

## 5. Tests

`smplwise_vms/backend/tests/test_customer_turnover_2780.py`, committed before the code. By hand, at 0.5000 and VAT 18%:

- electricity: 1 kWh an hour, 1 to 14 September = 14 x 24 = 336.00 kWh x 0.5000 = 168.00, with VAT 198.24;
- water: 0.020 m3 an hour, the same days = 336 x 0.020 = 6.720 m3; water 67.20 + VAT 12.10, sewage 33.60 + VAT 6.05: 118.95.

First part (2324c03af), on the test server on 22 December 2026: 78 passed here, and 97 neighbouring files (bills, meters, customers,
residents, backup, wire types, texts) 2662 passed, 5 skipped, 0 failed.

Second part (the paper of a final bill, the days of a meter, an account without a turnover, a cancelled bill), 22 and 23 December 2026: this
file 103 passed and `test_customer_parts_2780.py` 16 passed. 105 neighbouring files: 2927 passed, 5 skipped, 1 failed. The failure is
`test_migration_numbers_contiguous`: this branch has migration 0263 without 0261 and 0262, which are in the release train, and the sequence
closes when the branch is merged there. 31 of the neighbouring files ran before the two lines about a cancelled bill were added. The new
tests were red before the code; the last six on a copy of fe3a5fa54.

Third part (one account on a meter, paused accounts, the mark of two together, an older draft, a card that moves on, the last day of who
receives the bills), on the test server on 23 December 2026: this file 131 passed, on d50d6441b. That is this branch with BILL-PAPER-2790 over
it, which changes two files of the server, `account_span.py` and `bill_pdf_html.py`. This branch alone, 7bdf2514a: the same 131 and the 16 of
`test_customer_parts_2780.py`. The new tests of the last day were red on 30392e1da.

The direct neighbours (bills of electricity and water, customers, PDF, backup, migrations, texts), on f349f540d with BILL-PAPER-2790: 37
files, 622 passed, 0 failed. Two of them, `test_customer_doors_2780.py` and `test_count_forms_2660.py`, had 5 failures there: the example of
the customer card without `bills_until`, and two English sentences. They passed on db1adf7cd, after 6d8a2b1a3 put that right, and the 131 of
this file passed again on it.

Fourth part, TURNOVER-SEAL-2790 (a draft over the last day, a draft that is checked again when it is issued, days without a bill), on the
code of pilot/CUSTOMERS-2790 at aaffda955, on the test server on 23 December 2026. `tests/test_turnover_seal_2790.py`, electricity and water: 30
passed; on the code before it 24 failed, and the other 6 keep what worked. This file 130 passed (the draft that goes on after the last day moved
to the new file). `customer-turnover-2780.spec.ts` and its unit file in the browser, desktop: 104 passed, 1 skipped.

Fifth part, TURNOVER-SEAL-2790 (an account does not pass to another customer by editing it), on 33c3fa7e5, on the test server on 23 December
2026. `tests/test_account_customer_change_2790.py`, electricity and water: 18 passed; on the code before it 13 failed, and the other 5 keep
what worked. This file 130 passed and `tests/test_turnover_seal_2790.py` 32. The neighbours that edit an account or read its days, 18 files: 397
passed, 1 failed on a text that is not of this change and is corrected on pilot/CUSTOMERS-2790 (`test_count_forms_2660.py`,
`customer_corrections.billed`). `unit-fix-fe3-2571-ui.spec.ts`, where the water form shows the sentence: 9 passed, 4 skipped.
The turnover that is written days later (`-k "days_later or empty_days"` of this file, electricity and water) was added after that run: 2 passed.

NOT_RUN, covered by the full check of 2.79: these 70 files of `tests/` (`test_<name>.py`):

access_control_wire, access_parity_wire, access_writes_wire, async_routes_hold_no_write_conn, async_routes_no_inline_db, backup_drill,
backup_offbox, cal_bill_2580_calendar, cal_bill_fix6_2580, core_reliability_2540_backup, default_names_i18n_2490,
default_names_i18n_2490b, default_names_i18n_2600, energy_api, energy_tou_engine, error_contract_inventory_2490,
error_envelope_family678_2520, fix_fe4_2572_water, frigate_wire_0182, get_routes_read_conn, harden271_backup_keys, i18n_backend_2490b,
i18n_backend_2490c, i18n_errors_en_2520, i18n_runtime_errors_2520, janitor, lease_wire_closed_295, migration_downgrade_check,
migration_numbers_2750, migrations_263_upgrade, notify_recipients, page_routes_2770, path_confine_2438, pdf_ligatures_2660,
plan_routes_unique, route, route_cache, route_char_2460, router_common_helpers, router_sql_ratchet_2620, routers_table_2440,
safe2_backup_cards, schema_probes_2440, secfix2_pub03_pending_retention, secfix_daily_backup_2520, tariff_names_en_2440,
tenants_file_2690, tenants_multi_unit_2700, tickets_router_common_2438, water_meters_s1, wire_access_2580, wire_calendar_2470,
wire_doors_2470, wire_local_identity_2450, wire_local_passkeys_2470, wire_notices_2470, wire_null_times_2670, wire_plans_anchors_2450,
wire_ratchet_2480, wire_recorders_2470, wire_route_coverage_2460, wire_routers_b_2450, wire_routers_c_2470, wire_routers_d_2470,
wire_routers_e_2480, wire_temperature_2450, wire_tickets_costs_2470, wiskey_pairing_i18n_2520, wiskey_status_i18n_2520, wkcapwire_295.

`tests/fixtures/regular_bill_2780_golden.json` holds four regular bills, electricity and water, with meters that reported and with silent
ones, recorded from the code before the change. `SW_REGULAR_BILL_GOLDEN_WRITE=1` writes it again, on purpose only.

Not run: the whole suite and the gate.

`tests/fixtures/bill_ledger_b_sql_golden.json` was recorded again on purpose. The one difference is the read of
`customers.account.<energy|water>.<id>` before a draft is written, inside the write transaction: 42 lines added, none removed or changed. It
was recorded once more for the third part: the clean-up of old drafts reads the same setting for each draft it is about to remove, 4 lines
added, none removed or changed. And once for the fourth part: the same read before a draft is issued and before a new computation of one is
stored, 8 lines added, none removed or changed.
`tests/fixtures/bill_ledger_sql_golden.json` holds the same read before a draft is issued: 4 lines added, none removed or changed.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CUSTOMER-TURNOVER-2780", "title": "One action when a unit passes from one customer to the next: last day, final draft, new account, undo (server, off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780"], "chapters": [], "screens": [], "owner_role": "backend",
 "requires_hardware": false,
 "acceptance": ["A preview that writes nothing; saved whole or not at all; the final bill is a draft a person issues; issued bills never change; days between two customers are on no bill", "Neither customer reads a bill, a request, consumption or a document of the other; whoever holds one side of the permissions only is refused without a detail", "One undo as long as no bill was issued; nothing changes while customers.enabled is off"],
 "requirement_ids": ["R-CUSTOMER-TURNOVER-2780-1"], "test_ids": ["AT-CUSTOMER-TURNOVER-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_turnover.py", "smplwise_vms/backend/smplwise/services/account_span.py", "smplwise_vms/backend/smplwise/routers/customer_turnover.py", "smplwise_vms/backend/smplwise/wire/customer_turnover.py", "docs/changes/CUSTOMER-TURNOVER-2780.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-TURNOVER-2780-1", "requirement_ids": ["R-CUSTOMER-TURNOVER-2780-1"], "task_ids": ["CUSTOMER-TURNOVER-2780"],
 "title": "A unit passes from one customer to the next: permissions, preview, two bills by hand, whole or not at all, two people at once, undo, and nothing of one customer is read by the other", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_turnover_2780.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
