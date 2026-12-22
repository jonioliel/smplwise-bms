# CUSTOMER-TURNOVER-2780 - one customer leaves a unit and the next one enters, in one action (SERVER)

Status: **server only, behind `customers.enabled` (off)**. Nothing changes for an installation. The screen is built on this contract by
the customer card's row. Built on CUSTOMER-CARD-2780. No migration.

## 1. What the action does

`customer_id` in the path is always **who leaves**. All of it is saved together, or nothing is.

1. His stay ends on `ends_on` (without it: the day before the next one's `starts_on`).
2. Each of his chosen accounts gets a **final draft** up to that day and is paused. A person issues it; the action never issues, sends or
   marks as paid. An issued bill never changes.
3. The next customer (one that exists, or a new one) holds the place from `starts_on`, and gets an account on the same meters, price and
   cycle that starts on that day.
4. Days between the two belong to nobody: they are on no bill of either.
5. The residents of who leaves are signed out of this place; the residents of who enters start on `starts_on`.

`next: null` with `ends_on` is a customer who leaves an empty unit. The next one enters later by the same action on the same `holding_id`.

## 2. The contract

| Route | What it does |
|---|---|
| `POST /customers/{customer_id}/turnovers/preview` | Computes everything and writes nothing. |
| `POST /customers/{customer_id}/turnovers` | Does it: the same body, with `plan`, `accept_missing` and `client_request_id`. |
| `GET /customers/{customer_id}/turnovers` | What was done on this customer's card, and whether it can still be undone. |
| `POST /customers/{customer_id}/turnovers/{turnover_id}/undo` | Back to how it was, as long as no bill of it was issued. |

Models: `smplwise/wire/customer_turnover.py`; types: `frontend/src/api/generated/wire-customer-turnover.ts`. Every text of an answer comes
in the reader's language; the screen decides by `code`, never by the text.

**The flow of the screen**: preview -> the person looks -> save with the `plan` of that preview. A blocker disables the button. Something
missing needs its own confirmation (`accept_missing: true`), or a manual reading and a new preview (`manual.path` is below `/api/v1`, the
existing route of the meter).

Refusals of the save (409): `turnover_changed` (something changed since the preview: ask again), `turnover_blocked` (details:
`blockers`), `turnover_missing` (details: `missing`), `customer_same` (details: `same`, as in `POST /customers`). Of the undo (409):
`turnover_kept` (details: `why`).

### Preview

Request:

```json request:TurnoverIn
{"holding_id": "h-1", "starts_on": "2026-09-16", "ends_on": "2026-09-14",
 "next": {"name": "דוגמה חדשה", "kind": "person", "phone": "050-000-0102", "contacts": ["card-2"]}}
```

`next` of a customer that exists: `{"customer_id": "c-2", "contacts": []}`. Optional: `accounts` (`[{"medium": "energy", "id": "a-1"}]`;
without it all of his accounts, when this is the only place he holds) and `leaving` (card ids; without it all of his people here).

Answer:

```json answer:TurnoverPreview
{"plan": "3f0c9a51d2b84e6f7a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef", "ready": false,
 "customer": {"id": "c-1", "name": "דוגמה ישנה"},
 "next": {"id": null, "name": "דוגמה חדשה", "opens_billing": true},
 "place": {"holding_id": "h-1", "unit_id": "u-1", "floor_id": null, "label": "12", "kind": "apartment", "floor_name": "קומה 3",
           "building_id": "b-1", "building_name": "בניין לדוגמה"},
 "ends_on": "2026-09-14", "starts_on": "2026-09-16", "empty": {"from": "2026-09-15", "to": "2026-09-15", "days": 1},
 "accounts": [
   {"medium": "energy", "id": "a-1", "name": "חשמל 12", "chosen": true,
    "final": {"period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14}, "quantity": "140.00", "unit": "kWh", "total": "82.60", "bill_id": null},
    "meters": [{"meter_id": "m-1", "name": "מונה 12",
                "closing": {"at": "2026-09-14T21:00:00Z", "value": "1140.000", "kind": "reading"},
                "opening": {"at": null, "value": null, "kind": "none"},
                "manual": {"path": "/energy/meters/m-1/manual-readings", "read_at": "2026-09-15T21:00:00Z", "unit": "kWh"}}],
    "replaces": [], "empty": {"period": {"from": "2026-09-15", "to": "2026-09-15", "days": 1}, "quantity": null, "unit": "kWh"},
    "opens": {"name": "חשמל 12", "first_period_start": "2026-09-16", "tariff_name": "תעריף לדוגמה", "auto_mode": "draft"}}],
 "people": [{"card_id": "card-1", "name": "דוגמה ישנה", "unit_id": "u-1", "unit_label": "12", "side": "leaving", "action": "disconnect"},
            {"card_id": "card-2", "name": "דוגמה חדשה", "unit_id": "u-1", "unit_label": "12", "side": "entering", "action": "start"}],
 "same": [], "blockers": [],
 "missing": [{"code": "no_opening_reading", "text": "אין קריאה של המונה \"מונה 12\" ליום הכניסה, 16.09.2026.", "medium": "energy",
              "account_id": "a-1", "meter_id": "m-1"}],
 "permanent": [{"code": "phones_disconnected", "text": "הטלפונים של מי שעזבו ינותקו, וביטול לא יחבר אותם מחדש.", "card_id": "card-1"}]}
```

`ready` is true when there is no blocker and nothing is missing.

| `blockers` | |
|---|---|
| `day_not_over` | The last day has not ended yet, so there is no last reading. |
| `billed_after` | An issued bill covers days after the last day. It never changes by itself: correct or cancel it, or choose another day. |
| `place_held` | Another customer holds the place from the first day on. |
| `customer_same` | An existing customer looks like the new one (`same`): choose them, or send their id in `not_same`. |
| `choose_accounts` | Who leaves holds more places, so somebody must say which accounts belong to this one (`accounts`). |
| `bill_failed` | The final bill cannot be computed (`text` says why, for instance no price or no VAT on a day). |
| `account_taken` | A chosen account is not an open account of who leaves. |

| `missing` | |
|---|---|
| `no_closing_reading` / `no_opening_reading` | No reading around that midnight. `manual` says where a manual one goes. |
| `not_reported` | The meter did not report until the last day ended: the final bill ends at its last report. |
| `unbilled_before` | More than a year without a bill: the final draft covers the last cycle only, `days` are the others. |

| `permanent` | |
|---|---|
| `phones_disconnected` | A resident who left is signed out; an undo does not sign them in again. |
| `customer_number` | A customer number that was given is not given again. |

### Save

```json request:TurnoverSave
{"holding_id": "h-1", "starts_on": "2026-09-16", "ends_on": "2026-09-14",
 "next": {"name": "דוגמה חדשה", "kind": "person", "phone": "050-000-0102", "contacts": ["card-2"]},
 "plan": "3f0c9a51d2b84e6f7a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef", "accept_missing": true, "client_request_id": "7f1d2c3b-0001"}
```

Answer (201), and one item of the list:

```json answer:Turnover
{"id": "t-1", "created_at": "2026-09-17T08:00:00Z", "side": "leaving",
 "customer": {"id": "c-1", "name": "דוגמה ישנה"}, "next": null,
 "place": {"holding_id": "h-1", "unit_id": "u-1", "floor_id": null, "label": "12", "kind": "apartment", "floor_name": "קומה 3",
           "building_id": "b-1", "building_name": "בניין לדוגמה"},
 "ends_on": "2026-09-14", "starts_on": "2026-09-16",
 "finals": [{"medium": "energy", "account_id": "a-1", "bill_id": "bill-9", "period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14},
             "state": "draft", "total": "82.60"}],
 "opened": [],
 "undo": {"possible": true, "why": [], "permanent": [{"code": "phones_disconnected", "text": "הטלפונים שנותקו לא יחוברו מחדש.", "card_id": "card-1"}]}}
```

On the card of who entered, `side` is `entering`, `opened` has the new accounts, and `finals` and `customer` are empty. After the save the
screen of the next customer is found by `GET /customers` (the new customer's card), never through the old one's.

`undo.why` (when `possible` is false): `bill_issued` (a bill of it was issued), `changed_since` (the place, an account or the stay was
changed by hand since).

### Undo

No body. The path is of who left. Answer:

```json answer:TurnoverUndone
{"id": "t-1", "not_restored": [{"code": "phones_disconnected", "text": "הטלפונים שנותקו לא יחוברו מחדש.", "card_id": "card-1"}]}
```
