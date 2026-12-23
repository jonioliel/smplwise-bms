# RESIDENT-BILLS-PHONE-OK-2800 - the bills of the days before a new number on a resident's card

## State and next step

| | |
|---|---|
| Branch | `pilot/RESIDENT-BILLS-PHONE-OK-2800`, from `pilot/RESIDENT-BILLS-2790` (`2b77b91c8`); target version 2.80 |
| Status | server and contract; the screen is another row's |
| Data | no migration: the two columns of the card that say it is the same person (migration 0255) hold it |

## The rules

1. **A new number on a card may be another person's.** The bills of the days before it are closed to it until the office confirms that it is
   the same resident. It may be confirmed at any time, also long after the watch week.
2. **The setting** `bills.new_number` (Tenant Relations settings, group Payments; the system administrator; the whole installation):
   `office` - the default, rule 1; `after_week` - they open by themselves when the watch week of the number is over, like the other history of the
   card. In the week itself, and after a confirmation was taken back, only the office opens them. A change is audited, from and to.
3. **Who confirms:** whoever manages the residents of the building and also keeps every kind of bills that is on, and did not write the number. When
   it is not known who wrote it, nobody does. A refusal is audited.
4. **It may be taken back** by whoever may give the mark "receives bills", also by the one who wrote the number. From then on the days are closed under
   both settings, until it is confirmed again.
5. **It is said of one number.** The next number on the card begins again. So does an erasure.
6. **After a restore** what was said of a number stays as it was just before it, when the card still has that number; when the archive brings
   another number back, a confirmation the archive has of it is dropped. A card that was not here before the restore comes as the archive has it.
7. **It is one word for the whole card.** Inside the watch week it is also said on the card itself (`POST /tenants/cards/{card_id}/same-person`),
   by any other manager of the residents, and the marking of who receives bills still asks for the bills permission. Said after the week, it also
   lifts the limit of a copy that was asked for in the week (TENANTS-NUMBER-CHANGE-HISTORY-2730), as it does in the week.
8. The mark "receives bills", the days of the stay and every other rule of RESIDENT-BILLS-2790 stay as they are: a confirmation opens nothing by
   itself without the mark.

## The contract (`wire/resident_bills.py`, `BillsNewNumber`)

| Route | For whom | What |
|---|---|---|
| `GET /resident-bills/new-number/{card_id}` | manages the residents of the building and keeps bills | the state, for the resident's card and the customer's card |
| `POST /resident-bills/new-number/{card_id}/confirm` `{"revision": 7}` | rule 3 | the state after it |
| `POST /resident-bills/new-number/{card_id}/withdraw` `{"revision": 7}` | rule 4 | the state after it |

```json
{"card_id": "0123456789abcdef", "revision": 7, "rule": "office", "state": "waiting", "opens_on": null, "changed_at": "2026-12-01T08:00:00Z",
 "changed_by": "Example Manager", "number": "02", "number_before": "01", "said_at": null, "said_by": null, "receives_bills": true,
 "bills": {"count": 2, "first": "2026-10-01", "last": "2026-11-30"}, "may_confirm": true, "may_withdraw": false, "why_not": null}
```

Refusals: 409 `tenants_card_moved` (the card changed: read again), `tenants_same_person_none` (nothing to confirm), `tenants_same_person_changer`,
`tenants_same_person_not_confirmed` (nothing to take back); 403 without a permission; 404 for a card of another building, one that does not exist,
and while the installation keeps residents' bills off. Each has a sentence in Hebrew and English.

A refusal of a confirmation or of taking it back is in the audit log (`tenants.privacy.same_person`, `tenants.privacy.same_person_undone`) with its
reason. An allowed one is there too, and in the resident's file: who, when, and how many bills. Never a number or an amount.

## Where it is

| What | Where |
|---|---|
| Whether the days are closed | `services/tenants/gate_bills.py`, `number_state`; read again on every request of a resident |
| Writing it, and why not | `services/tenants/privacy.py`, `say_same_person`, `unsay_same_person`: one place for both routes |
| What the office reads | `services/tenants/new_number.py` |
| After a restore | `services/tenants/gate_bills_store.py`, `new_numbers_after_restore`; counted as `new_numbers` in the row `tenants.restore.after` |
| The words of the setting and of the log | `frontend/src/i18n/tenants-screens.ts`, `frontend/src/tenants/file-words.ts`, and their English |

`same_person_at` with `same_person_by`: confirmed, when and by whom. `same_person_by` without `same_person_at`: taken back, by whom. Both are emptied
by a new number and by an erasure.

## Limits

1. Nobody is told when the bills open: not the resident, and not whoever had the number before, whose number is not kept.
2. The two digits of the number before are read from the activity log, and are not told once its row is gone.
3. A first number on a card cannot be told from a replaced one after its log row is gone, so it waits like one.
4. When the archive knows an earlier writing of the same number, its day stays: the privacy requests that come with it are counted from it.

## Tests

`tests/test_resident_bills_new_number_2800.py`. Red first: `088daccc2`.

## Registry lines

`management/tasks.json`:

```json
{"id": "RESIDENT-BILLS-PHONE-OK-2800", "title": "The bills of the days before a new number on a resident's card: the office confirms, or they open after a week (server)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-2790"], "chapters": [], "screens": [], "owner_role": "backend",
 "requires_hardware": false,
 "acceptance": ["The bills of the days before a new number are closed to it until the office confirms the same resident, or after a week when the system administrator set it so", "Whoever wrote the number never confirms it; it may be taken back, and neither a restore nor the next number brings it back"],
 "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-2800-1"], "test_ids": ["AT-RESIDENT-BILLS-PHONE-OK-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/tenants/new_number.py", "smplwise_vms/backend/smplwise/routers/resident_bills.py", "docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BILLS-PHONE-OK-2800-1", "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-2800-1"], "task_ids": ["RESIDENT-BILLS-PHONE-OK-2800"],
 "title": "The bills of the days before a new number: who confirms, taking it back, the setting, a restore, an erasure", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_resident_bills_new_number_2800.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
