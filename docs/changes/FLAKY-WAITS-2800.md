# FLAKY-WAITS-2800 - two unit specs measured the machine instead of the page

Branch `pilot/FLAKY-WAITS-2800`, base `pilot/TRAIN-2800` (38fd56f7c1). Version 2.80. Tests only: no product code is changed. Follows FLAKY-LOAD-2790.

## 1. "Try now" (`unit-arx-resilience-2540`)

It failed once on the loaded server, in a round of BILL-JUMP-ALL-2800: the click on the button of the "no connection" panel waited 30 s, "element was
detached from the DOM".

**The cause.** After a try without a connection `boot.ts` tries again by itself after 5 s. The test lets the server refuse from here on and presses "try
now". On a loaded machine the 5 s were over before the press: the page's own try met the refusal, the panel gave way to the sign-in form, as it should,
and there was no button left to press. The test measured which of the two came first.

**The fix.** The page's clock stands still (`page.clock`) from before the page is loaded, so the only try of the test is the one that is pressed. What the
clock no longer checks by the way has a test of its own: without a press the page tries again after 5 s, not before, and once. The clock runs again right
after the press, because the page believes a refusal only after it waited a second for a newer sign-in of another tab.

## 2. The sign-in through the platform (`unit-arx-platform-signin-2700`)

Found by reading, it has not failed yet. The mocked answer to "who am I" was held for 4 s. One test gave the shell half of that to come up, the other slept
half of it and then expected the shell to be absent. A machine that stops for a few seconds is late for either.

The answer now leaves when the test lets it go. In the first test it never does, so the shell cannot have waited for it. In the second the test sees
the page take the sign-in, sees that there is no shell, lets the answer go, and sees the shell.

## 3. The proof

Copies of the two old specs, with a pause of 6 s at the place where a loaded machine pauses, fail. Copies of the new ones with the same pause pass. The
copies are not in the branch.

## 4. Runs

On the PC, `playwright.unit.config.ts`. "Base" is 38fd56f7c1.

| What | Result |
|---|---|
| Base, the copies with the pause of 6 s | red as expected: "try now" and the local sign-in fail (2 failed, 7 passed, 4 picture tests skipped) |
| Branch, the copies with the same pause | passed (10, and 4 picture tests skipped) |
| Branch, the two specs as they are | passed (10, and 4 picture tests skipped) |
| `tsc -p tsconfig.tests.json` | passed |
| `eslint` over the two files | passed |
| The two specs on the loaded server | NOT_RUN: the nightly run had the server |

## 5. What was read and left

* Every `waitForTimeout` and every sleep of the unit specs. The rest either checks that nothing happens (a longer pause can only make such a check
  stricter), or lets a picture settle, or orders two timers of the same process, where a slow machine delays both.
* `unit-devices-tiles`, the focus after a panel closes, sleeps 200 ms and reads once. No failure is known and none was provoked, so it is not changed.
* `bill-same-days-2800`, two failures of the same night: a dialog 62 px too tall on a tablet. It was a real cut and its own branch fixed it.
* `evidence-insights`, three tests of its settings page failed together in one run of ELEC-ONE-PLACE-2790 (an element not found in 5 s, 92 passed). The cause
  is not known. It was not reproduced and not looked into further, so it stays open.
* No wait time was raised, nothing was put in quarantine, and no check was removed.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "FLAKY-WAITS-2800", "title": "Two unit specs wait for the event and not for the time a loaded machine takes", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-LOAD-2790"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["With a pause of 6 s where a loaded machine pauses, the old specs fail and the new ones pass", "The page's own retry after five seconds has a test of its own", "No wait time raised, nothing quarantined, no product code changed"],
 "requirement_ids": ["R-FLAKY-WAITS-2800-1"], "test_ids": ["AT-FLAKY-WAITS-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/tests/unit-arx-resilience-2540.spec.ts", "frontend/tests/unit-arx-platform-signin-2700.spec.ts", "docs/changes/FLAKY-WAITS-2800.md"],
 "evidence": ["docs/changes/FLAKY-WAITS-2800.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FLAKY-WAITS-2800-1", "requirement_ids": ["R-FLAKY-WAITS-2800-1"], "task_ids": ["FLAKY-WAITS-2800"],
 "title": "The reconnect panel and the platform sign-in are tested without a race against the machine", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-arx-resilience-2540.spec.ts tests/unit-arx-platform-signin-2700.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in section 4 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
