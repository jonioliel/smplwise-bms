# UNIT-WINDOW-LEAK-2800 - a unit spec leaves the globals as it found them

Branch `pilot/UNIT-WINDOW-LEAK-2800`, base `pilot/TRAIN-2800` (38fd56f7c1). Version 2.80. Tests only: no product code is changed.

In the full gate of 2.79 `unit-public-rfq`, "the client reads a refusal's fields and version", failed once on the phone project ("offline" in place of
the 409) and passed when the file ran alone.

## 1. The cause

A Playwright worker runs many node-only specs in one process, one after another, and `globalThis` is the same for all of them. The results of the
gate name the worker and the order. Before the spec that failed, the same worker ran these two, and three steps led to the failure:

1. `unit-load-lab-2790` (new in 2.79) put its fake page back with `g.window = had`. There had been no `window`, so the value was undefined, but the
   name stayed: from here on `'window' in globalThis` is true.
2. `unit-perf-2490` asks exactly that, "was there a window before me?". It took the empty name for a window of somebody else and did not delete its own
   `new EventTarget()`.
3. `unit-public-rfq` calls the public page's client. `withBase` sees a `window` and reads `window.location.pathname`; this window has no
   `location`, the call throws, and the client reports every throw of a request as "offline".

Each of the two files alone does no harm, so the failure needed the same worker to get both, in this order.

## 2. The fix

* `tests/helpers/page-globals.ts`: `keepGlobals('window', ...)` returns the function that puts the names back exactly as they were, an absent one to
  absent. `withGlobals({...}, fn)` does the same around a function.
* On the base 20 files left something, and all of them now put it back as it was. 18 left an empty name (`window`, `document`, `location`, `HTMLElement`,
  `sessionStorage` or `MediaSource`), most of them through one of the two shared fake documents (`helpers/fake-document.ts`, `helpers/mini-dom.ts`).
  `unit-row-fit-2670` left its own `requestAnimationFrame`, and `unit-perf-2490` its `window`, when another file had been there before it.
* `unit-public-rfq` has a `window` of its own for the test that failed, with the path the test is about.

## 3. The guard

`leavesNoGlobals()`, the last line of a spec, compares the globals at the end of the file with those of the worker before its first such file, and fails
the file that leaves something, with the names. It has to be the last line because Playwright runs the `afterAll` hooks in the order they are written:
the file's own ones put things back first. It watches the names a page has and Node does not, the ones the specs replace (`fetch`, the timers, `Date`,
`navigator`) and a few functions (`Date.now`, `Math.random`, `console.*`, `URL.createObjectURL`). An empty name counts. lit's own element registry may
appear, since the first spec of a worker that imports a component brings it, but it may not disappear.

`unit-page-globals-2800` reads every unit spec: one that touches a global has to end with the guard, and may write only names the guard watches. 79 do today.
So a new spec cannot leave this rule by accident. A branch that brings such a spec into the train without the last line fails here, and the message says
what to add.

## 4. Runs

On the PC, `playwright.unit.config.ts`. "Base" is 38fd56f7c1.

| What | Result |
|---|---|
| Base, one worker: `unit-load-lab-2790`, `unit-perf-2490`, `unit-public-rfq` in this order | red as expected: the failure of the gate, "offline" in place of the 409 (1 failed, 24 passed) |
| Base, one worker: each of the first two alone with `unit-public-rfq`, and `unit-public-rfq` alone | passed (21, 20 and 16) |
| Base, the guard alone added to 24 old files | red as expected: 18 files leave something |
| Branch, one worker: the three files in the order that failed, and the guard's own tests | passed (30) |
| Branch, three workers: every file with the guard, and the guard's own tests | passed (1,020) |
| `tsc -p tsconfig.tests.json` | passed |
| `eslint` over the changed files | passed (83 files) |
| The full gate on the server | NOT_RUN: it belongs to the train |

## 5. Registry lines

`management/tasks.json`:

```json
{"id": "UNIT-WINDOW-LEAK-2800", "title": "A unit spec leaves the globals as it found them, and a guard fails the file that does not", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-LOAD-2790"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The order of the specs that failed the 2.79 gate fails on the base and passes on the branch", "Every unit spec that touches a global calls the guard and leaves nothing behind", "No product code is changed and no check is weakened"],
 "requirement_ids": ["R-UNIT-WINDOW-LEAK-2800-1"], "test_ids": ["AT-UNIT-WINDOW-LEAK-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/tests/helpers/page-globals.ts", "frontend/tests/unit-page-globals-2800.spec.ts", "docs/changes/UNIT-WINDOW-LEAK-2800.md"],
 "evidence": ["docs/changes/UNIT-WINDOW-LEAK-2800.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-UNIT-WINDOW-LEAK-2800-1", "requirement_ids": ["R-UNIT-WINDOW-LEAK-2800-1"], "task_ids": ["UNIT-WINDOW-LEAK-2800"],
 "title": "The unit specs leave no global behind, in the order that failed the gate and all in one worker", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-page-globals-2800.spec.ts", "cd frontend && npx playwright test -c playwright.unit.config.ts --workers=1 tests/unit-load-lab-2790.spec.ts tests/unit-perf-2490.spec.ts tests/unit-public-rfq.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24; the runs of the branch are in section 4 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
