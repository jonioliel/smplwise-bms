# TEST-LOAD-SENSITIVE-2820 - seven tests that failed only on the loaded server

Branch `pilot/TEST-LOAD-SENSITIVE-2820`, base `pilot/TRIAL-2810` (925480bf55). Version 2.82. Tests only: no product code is changed. Follows FLAKY-WAITS-2800 and FLAKY-WAITS-2810.

Each of the seven failed in the night of 25.12 while the server ran many jobs, and cost a round. For each: is it the test, or can the screen stand still for a person too?

## 1. What was found

| Test | What the failure shows | Whose fault | The change |
|---|---|---|---|
| `test_db_gate`, a holder still inside BEGIN | only its name was kept, so the cause is from reading: a lock let go after 1.6 s against a limit of 3 s | the test | the lock is let go when the check has looked |
| `unit-read-back-2780`, line 197 | the page that was saved with the failure already shows the right row | the test | waits for the end of the second read, then for the drawing |
| `unit-resident-2690`, line 673 | 30 s over, no page | the test | the packages are out of the larger build, and the build has its own time |
| `unit-arx-resilience-2540`, line 152 | the page that was saved with the failure already shows the sign-in form | the test | waits for the refusal, then moves the page's clock |
| `elec-existing-abilities-2780`, line 320, tablet | "try again" was pressed, and the list stood in its loading state for 25 s | the test may have caused it, and **the product can do the same**: section 2 | one demo server that recovers, instead of a second one put in its place |
| `pixel-access-status` | the browser did not finish one picture in 5 s; the page had settled before | the machine | 20 s for the picture; 20 other picture calls already have 15 or 20 s |
| `bills-new-number-2800`, line 286 | the demo server held the first read instead of the one after the word | the test | none here: fixed in 2.81 (0b30c52411) |

### The lock of the database

The test wants the check for a forgotten COMMIT to look at a writer that is still inside BEGIN. The check looks after a second of waiting. The test let the lock go after 1.6 s, and the
writer's limit was 3 s. It now lets go after the check has looked. It also says that the check did look while the writer was inside BEGIN, which the old test did not know.

### The second read (`unit-read-back-2780`)

The write, the read after it and the drawing shared the 5 s of one expectation. The test now waits for the read to end (failed, or answered), and only the drawing has the 5 s. The three
kinds of case in the file go through the same step.

### The bundles (`unit-resident-2690`)

There is no event to wait for: two builds, one of them of the whole operator app. The packages are left out of that one, because a package cannot import a file of ours; the build of the
residents' page keeps them, because there the claim is that it reaches none. The test also checks that the graph of the operator app was really read (more than 500 files), and has 180 s.

What the test guards is that no file of the operator app leads to a file of `src/resident`. The smaller build still sees that:

- Only an import that names a package is left out. An import of a file of ours is written with a relative path, static or dynamic, and it stays in the graph. There are no path aliases in
  `tsconfig.json` or `vite.config.ts`, and no `imports` in `package.json`, that could give a file of ours the name of a package.
- A package has no path to our source, so nothing that was left out could have led there.
- If one day files of ours were left out as packages, the graph would shrink, and the check of 500 files is there for that.

Proved on the night's tree of 2.82 (d885474f58, PC, 27.12): with a static import of a resident file in `components/sw-pager.ts` the test fails, and with a dynamic one too.

The graph has one gap, and it was there before this row: the 18 page and settings files of the electricity and the water are collected by `import.meta.glob`, which only Vite knows, so esbuild does not
reach them. An import of a resident file in `screens/electricity/page-meters.ts` passes this test. The test before it in the file ("imports nothing outside src/resident") reads the text of every file
of the source, and fails on it, static and dynamic. The two guards stand together; neither may be taken away because of the other.

### "Try now" (`unit-arx-resilience-2540`)

FLAKY-WAITS-2800 stopped the page's clock until the press and let it run after it. The answer, the second that the page waits for another tab, and the drawing then shared 5 s of the
machine. The test now waits for the refusal and moves the clock over that second itself.

### The picture (`pixel-access-status`)

This one is a longer limit, because nothing else is left to wait for: `settlePage` has already waited until the page stands, and the call takes two equal pictures. What is compared is
unchanged. 78 other calls in the tests still have the 5 s; they did not fail and are not changed.

### Two more, 27.12

Both failed once on a loaded PC (413961d9f0, built app). Only the waits are changed.

* `electricity-meter-rename`, a conflict (phone): "the data was refreshed, save again" is written before the fresh data came, and until then the button to save is off. The test pressed it while it
  was off. It now waits for the button. A person sees a grey button for that moment.
* `meters-easy-connect-2780`, choose all: the wizard is a file of its own, fetched at the first press, and had not come after 5 s. That one wait has 20 s.

## 2. The electricity meters list waits for reads it can do without (fixed in METERS-LIST-SLOW-2820, not here)

Read from the code, not measured. The list of the meters (`http.list` in `src/api/electricity-meters.ts`) is drawn only after three reads: the meters, the tree of the floors, and after both
the consumption since the start of the month. The last two are extras: when they **fail**, the list is drawn without floors or with a dash for the month. When they are only **slow**,
the whole screen stays in its loading state, for up to 60 s each (`GET_DEADLINE_MS`). "Try again" does not help either: it joins a read of the floors that is still on its way.

The water meters list waits for its open alerts in the same way (`fetchMeters` in `src/screens/water/page-meters.ts`).

Which of the three reads was late in the failure is not known: the log of that run was replaced by the next one. The change of the test takes away the one thing the test did that a server
does not do. It does not prove that this was the cause.

## 3. Runs

| What | Result |
|---|---|
| The changed tests again and again beside other jobs | NOT_RUN: no result was handed to this row |
| The proof of the smaller build: the two guards of `unit-resident-2690` on d885474f58 (PC, 27.12), as it is and with four imports of a resident file | as it is: 2 passed. In a shared component, static and dynamic: both fail. In a page that Vite collects, static and dynamic: the guard of the text fails, the graph does not see it |
| Types, and eslint on the two tests of 27.12 | PASS on 63c06c497a (PC, 27.12) |
| The two of 27.12 with their new waits, six times each (three sizes; desktop), PC, built app | 18 passed; 6 passed |

Planned: each changed test again and again beside other jobs, the whole of every changed file, and the types.

Merged into the tree of 2.82. What did not run is marked above.

No check was removed and nothing was put in quarantine. Four limits are longer: the bundles and the picture, for the work of the machine, and the two waits of 27.12.

## 4. Registry lines

`management/tasks.json`:

```json
{"id": "TEST-LOAD-SENSITIVE-2820", "title": "Six tests that failed only under load wait for the event and not for the time", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-WAITS-2810"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Each changed test passes every time when it is repeated beside other jobs", "No check removed, nothing quarantined, no product code changed"],
 "requirement_ids": ["R-TEST-LOAD-SENSITIVE-2820-1"], "test_ids": ["AT-TEST-LOAD-SENSITIVE-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P3", "deliverables": ["smplwise_vms/backend/tests/test_db_gate.py", "frontend/tests/unit-read-back-2780.spec.ts", "frontend/tests/unit-resident-2690.spec.ts", "frontend/tests/unit-arx-resilience-2540.spec.ts", "frontend/tests/elec-existing-abilities-2780.spec.ts", "frontend/tests/pixel-access-status.spec.ts", "docs/changes/TEST-LOAD-SENSITIVE-2820.md"],
 "evidence": ["docs/changes/TEST-LOAD-SENSITIVE-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-TEST-LOAD-SENSITIVE-2820-1", "requirement_ids": ["R-TEST-LOAD-SENSITIVE-2820-1"], "task_ids": ["TEST-LOAD-SENSITIVE-2820"],
 "title": "The tests that failed under load pass when they are repeated beside other jobs", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_db_gate.py", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-read-back-2780.spec.ts tests/unit-resident-2690.spec.ts tests/unit-arx-resilience-2540.spec.ts --repeat-each=10", "cd frontend && npx playwright test tests/elec-existing-abilities-2780.spec.ts:320 --project=tablet --repeat-each=8", "cd frontend && npx playwright test tests/pixel-access-status.spec.ts --project=desktop --project=mobile"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
