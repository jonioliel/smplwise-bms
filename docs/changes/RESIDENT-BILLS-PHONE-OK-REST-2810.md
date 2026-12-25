# RESIDENT-BILLS-PHONE-OK-REST-2810: what was left of the review of the new-number row

Status: built. No migration, no new route, no new setting. Stands on RESIDENT-BILLS-PHONE-OK-2800 (its screen, merged at `81a528f924`).

After a new phone number on a resident's card, one row says whether the bills of the days before it are shown to that number, and who may say
that it is the same resident. The review of that row left small things for later. They are here.

## What changed

| Where | Before | Now |
| --- | --- | --- |
| the row of the watch week, on the resident's card | after the confirmation was taken back, a manager who keeps no bills still had "Same resident", and the server refused | the row says "The billing office confirms" after the date, and there is no button |
| the same row, when the card changed in the meantime | the refusal was said, and the next press was refused too | the card is read again, so the next press is of what there is now; when somebody else confirmed it first, the row says so and no error stays |
| the row of the earlier bills: two presses at once | two questions, one over the other | one |
| an answer that was lost, when the word was written | the row said "Confirmed", with "no connection" under it | the row alone. What was not written still says why |
| "Try again" after a reading that failed | the row went and came back, and the keyboard lost its place | the row stays until the answer, and the keyboard goes on from the button that came |
| after a confirmation was written or taken back | the row said the new state from the answer of the write | the card is read again first, and only then the row says it. When that reading fails the row says that the state was not loaded, and "Try again" only reads |
| an answer of a write that comes after a newer reading | it covered the newer state | the later revision stays |
| the question before the confirmation is taken back | it spoke of the bills only | in the watch week it says that the earlier inquiries close too, and until when |
| the customer's card, for a person of a building whose residents the user reads and does not manage | every opening asked the server and was refused, and each refusal was written in the audit log | it does not ask. Refusals are written as before |

Two more things from the same list were already right in the 2.80 branch: whoever keeps one kind of bills reads who confirms, and the note in the
router about what the word asks for.

## What the server says

* `number_watch.closed` (`GET /tenants/cards/{id}` and the answers of its writes): the confirmation was taken back and it is not this person's to say it again. The same
  rule as the refusal itself (`new_number.may_say_on_card`). Absent otherwise.
* `contacts[].read_only` (`GET /customers/{id}`): a person of a building whose residents the caller reads and does not manage. Absent otherwise. It says nothing of bills.

Neither gives anybody a permission, and no refusal of the server became softer.

## Texts

"הנהלת החשבונות מאשרת" / "The billing office confirms"; "גם הפניות הקודמות של הכרטיס ייסגרו לו, עד {d}." / "The card's earlier inquiries close to it too, until {d}."

## Tests

`smplwise_vms/backend/tests/test_resident_bills_phone_ok_rest_2810.py`; in `frontend/tests/bills-new-number-2800.spec.ts` the tests that begin with "rest"; the words in
`frontend/tests/unit-bills-new-number-2800.spec.ts`.

| What | Where | Result |
|---|---|---|
| the two server tests on the base | PC | both failed: neither key is there |
| the same with the code | PC | 2 passed (the first run failed on the test's own setup: two people on the card, and the test expected one) |
| the "rest" tests of the screen on the base, desktop | PC | 8 of 8 failed, each on what it is about |
| the same with the code | PC | 7 of 8 passed at first; in the eighth the sentence of the week was cut beside "The billing office confirms". It now takes the room of the button that is not there, and all pass on three sizes |
| the unit tests of the words | PC | on the base 1 failed (the question), with the code 4 passed |
| build of the app | PC | passed |
| the whole file of the screen, desktop, tablet and phone | PC | 75 passed |
| generated wire types against the server | PC | passed (two files had not the new field at first) |
| types of the app and of the tests | PC | passed |
| lint | server | NOT_RUN: moved to the test server, after the gate of 2.80 |
| the server test of the row, again, on `b72a86c0f` | PC | 2 passed |
| neighbours on the server, first set of files | server | 81 passed |
| neighbours on the server, third set of files | server | 252 passed |
| neighbours on the server, second set (customers, customer doors, residents, privacy, wire): its list named a file the branch does not have | server | NOT_RUN: to run without it, after the gate of 2.80 |

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "RESIDENT-BILLS-PHONE-OK-REST-2810", "title": "What was left of the review of the new-number row on the resident's and the customer's card", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-PHONE-OK-2800"], "chapters": [], "screens": [], "owner_role": "fullstack", "requires_hardware": false,
 "acceptance": ["Whoever may not confirm a number again reads who does, and has no button that the server refuses", "Two presses ask one question, and what is shown is the newest answer, also when one was lost or came late", "A customer's card asks nothing about a person whose residents the user only reads"],
 "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-REST-2810-1"], "test_ids": ["AT-RESIDENT-BILLS-PHONE-OK-REST-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/src/customer-card/new-number.ts", "frontend/src/tenants/residents-card.ts", "docs/changes/RESIDENT-BILLS-PHONE-OK-REST-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-BILLS-PHONE-OK-REST-2810-1", "requirement_ids": ["R-RESIDENT-BILLS-PHONE-OK-REST-2810-1"], "task_ids": ["RESIDENT-BILLS-PHONE-OK-REST-2810"],
 "title": "The new-number row: one question, the newest answer, and who confirms again", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_resident_bills_phone_ok_rest_2810.py", "cd frontend && npx playwright test tests/bills-new-number-2800.spec.ts", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-bills-new-number-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
