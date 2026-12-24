# CUSTOMER-PHONE-SCOPE-2800 - the phone of a card goes only to who may see phones

One rule for the customers, the same as on the residents' side: the telephone on a resident's card is shown, copied and compared only for a
caller who may see telephones in the building of that card (`Viewer.sees_phones`: `tenants.phones`, or a committee member where the setting
`committee.phones` allows it). Whoever may see them gets the answers of before, word for word. No migration, no setting, no new permission.
Base: CUSTOMER-FIXUPS-2790, CUSTOMERS-2790, TURNOVER-HOUR-AND-CARD-2800, CUSTOMER-ROLE-2800.

## 1. Where it is asked

| Place | With telephones | Without |
|---|---|---|
| `POST /customers/{id}/separate` | whoever stays gets the telephone he had himself, else the one of his resident card | the telephone he had himself, else none; `phone_on_card` is true |
| `GET /customers/suggestions` | by telephone and by name | by name; `reasons` has no `phone` for the cards of that building |
| the resident card in a turnover (`next.resident`) | `card_taken`, `card_full` with the number of telephones | one sentence for both, `card_phones` |

- `phone_on_card` (new, always there): a telephone of his, if there is one, stays on his resident card alone. It is true also for a card with no
  telephone. The screen says it in one line after the separation. The resident card itself is not changed.
- The telephone of a customer is the customer's own detail and is not part of this rule: it goes by the rules of CUSTOMER-CARD-2780.
- `card_no_room` (a card that was named and cannot get the place) carries the same sentence in its `text`.

Files: `services/customer_corrections.py`, `services/customers.py`, `services/turnover_card.py`, `routers/customers.py`, `wire/customers.py`,
`frontend/src/customer-card/card-corrections.ts`. The other places where the customers meet a card's telephone or mail were read as well
(`customer_doors.py`, `customer_parts.py`, `customer_places.py`, `customer_turnover.py`, `customer_restore.py`, `customer_rights.py`): they ask
already, or hold only what the caller typed.

## 2. Tests

`tests/test_customer_phone_scope_2800.py` asks the three places as five callers: the administrator, whoever keeps the customers with and
without telephones, the same with the telephones of another building, and a manager of residents and bills without telephones. The line of the
screen is in `frontend/tests/customer-fixups-2790.spec.ts`. What ran is in section 5.

## 3. Change log line

- he: מספר הטלפון שבכרטיס דייר מוצג, מועתק ומושווה במסכי הלקוחות רק למי שמותר לו לראות טלפונים בבניין.
- en: On the customers' screens, the phone number on a resident card is shown, copied and compared only for users who may see phones in that building.

## 4. For the register

`management/tasks.json`:

```json
{"id": "CUSTOMER-PHONE-SCOPE-2800", "title": "Customers: the phone of a resident card goes only to who may see phones in its building", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-FIXUPS-2790", "TURNOVER-HOUR-AND-CARD-2800", "CUSTOMER-ROLE-2800"], "chapters": [],
 "screens": ["#/infra/electricity/customers", "#/infra/water/customers"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Separating two customers, the first matching and the card in a turnover ask `sees_phones` for the building of the card", "Whoever may see phones gets the answers of before", "The answer of a separation says that a phone stays on the card, also when the card has none"],
 "requirement_ids": ["R-CUSTOMER-PHONE-SCOPE-2800-1"], "test_ids": ["AT-CUSTOMER-PHONE-SCOPE-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_corrections.py", "smplwise_vms/backend/smplwise/services/customers.py", "smplwise_vms/backend/smplwise/services/turnover_card.py", "docs/changes/CUSTOMER-PHONE-SCOPE-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-PHONE-SCOPE-2800-1", "requirement_ids": ["R-CUSTOMER-PHONE-SCOPE-2800-1"], "task_ids": ["CUSTOMER-PHONE-SCOPE-2800"],
 "title": "The phone of a resident card on the customers' side, for callers with and without phones in its building", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_phone_scope_2800.py", "npx playwright test tests/customer-fixups-2790.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 5. What ran

| | |
|---|---|
| `test_customer_phone_scope_2800.py` | 15 passed on `2e1accabe7` (workstation, 2026-12-24 05:18). The callers without telephones fail on the code before it. |
| `scripts/gen_wire_types.py --check` | passed |
| `test_customer_corrections_2790.py`, `test_turnover_card_2800.py`, `test_customer_role_2800.py` | NOT_RUN yet, waiting for the workstation |
| Types, lint, `unit-i18n-en-ratchet-2490.spec.ts`, `customer-fixups-2790.spec.ts` | NOT_RUN yet, waiting for the workstation |
| The rest of the customers' tests and the gate | NOT_RUN |
