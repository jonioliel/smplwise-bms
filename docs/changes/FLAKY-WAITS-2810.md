# FLAKY-WAITS-2810 - specs that failed now and then beside other work

Branch `pilot/FLAKY-WAITS-FORM-2800`, base 3970af4e3d (2.80). Version 2.81. Tests only. The same branch carries CUSTOMER-FORM-ASK-2810, which does change the
product and has a note of its own. Follows FLAKY-WAITS-2800.

**State, 24.12.2026: written from reading the code; nothing of this row ran yet.** The messages of the failures in the gate were not at hand (the test server
was busy with the gate of 2.80), so section 2 is the cause the code shows, not one that was seen in a log. The runs of section 4 decide.

## 1. "Right after a replacement" (`evidence-tenants-lobby-poster-warning-2750`, line 214)

The test pressed "replace" in the question and on the next line expected that the request had been counted. The press only closes the question; the page sends the
request after it, and the mocked server counts it when it arrives. On a quiet machine it is there in time. The count is now read after the new poster code is
on the screen. It is still exactly one, and a second request would now be seen too.

`evidence-viewing-report-2640` has the same race at the "refused" chip: it read the last request right after the press. It waits for it now, as the
next line of that test already did. It has not failed as far as is known. A search of all specs for a count read on the line after a press found no other.

## 2. "The row menu" (`evidence-notifications`, line 176)

Six presses on "..." were forced (`force: true`). A forced press takes the place of the key, moves the mouse there and presses, and does not check that the key stands
still or is under the mouse. The centre slides in for 300 ms, 32 px from the side and 56 px from below on a phone, and the test gave it a fixed 350 ms. When the first
frame comes late on a loaded machine the slide is still on, and the press lands on the row beside the key, or on another row. The presses are ordinary ones now:
Playwright waits for the key to stand and to take the press.

Two more places of the same test:

* the line at the foot ("snoozed for an hour") stays for 3.5 s and was looked for only after the row had been read. It is looked for from the press on;
* "the menu no longer offers it" was also true when no menu had opened. The menu has to be open first, and closed after Escape.

## 3. "No, another customer" (`customer-review-2790`, line 88)

No change here. Its three causes were found on 24.12 and are fixed: the edges measured while the window opened and the demo server that offered a contact before a unit was
chosen (5533425ad0), and the last question that was gone before the save arrived (69cdc420e3). All are in the head the gate of 2.80 ran on. After them the test passed 30 of 30 on the
loaded server and 40 of 40 in the train. The stale line behind one of the failures was a real, small fault of the form: CUSTOMER-FORM-ASK-2810.
Reading the test again against the form, the question and the window found no further race. If it fell in a gate after 57b1a679d4, the cause is a new
one and its message is needed. The run of section 4 repeats it with a slow page and late answers.

## 4. Runs

A script with one part per ticket, on the test server. "Old" is 3970af4e3d.

| What | Result |
|---|---|
| the lobby test with the answer to "replace" 1.5 s late: old has to fail in three sizes, new has to pass | NOT_RUN |
| the row menu with the centre held at the start of its slide until the mouse moves: old has to fail in three sizes, new has to pass | NOT_RUN |
| the two tests ten times, and "no, another customer" five times in both languages with late answers, on a page four times slower | NOT_RUN |
| the four spec files whole, three sizes | NOT_RUN |
| `tsc`, `eslint` | NOT_RUN |
| the syntax of the changed specs (`node --check`) | passed |

No wait was made longer, no check was removed, nothing was put in quarantine.

## 5. Registry lines

`management/tasks.json`:

```json
{"id": "FLAKY-WAITS-2810", "title": "Three evidence specs wait for the answer and for the centre to stand", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-WAITS-2800"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Under the load that provokes the race the old tests fail and the new ones pass", "Repeated on a slow page they pass every time", "No wait made longer, no check removed, no product code changed"],
 "requirement_ids": ["R-FLAKY-WAITS-2810-1"], "test_ids": ["AT-FLAKY-WAITS-2810-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/tests/evidence-notifications.spec.ts", "frontend/tests/evidence-tenants-lobby-poster-warning-2750.spec.ts", "frontend/tests/evidence-viewing-report-2640.spec.ts", "docs/changes/FLAKY-WAITS-2810.md"],
 "evidence": ["docs/changes/FLAKY-WAITS-2810.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FLAKY-WAITS-2810-1", "requirement_ids": ["R-FLAKY-WAITS-2810-1"], "task_ids": ["FLAKY-WAITS-2810"],
 "title": "The lobby link, the row menu of the notifications and the viewing report are tested without a race", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && SW_LOAD_FETCH='link/replace=1500' npx playwright test tests/evidence-tenants-lobby-poster-warning-2750.spec.ts", "cd frontend && SW_LOAD_CPU=4 npx playwright test tests/evidence-notifications.spec.ts -g 'the row menu' --repeat-each=10", "cd frontend && npx playwright test tests/evidence-viewing-report-2640.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
