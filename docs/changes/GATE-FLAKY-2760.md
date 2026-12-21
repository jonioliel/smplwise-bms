# GATE-FLAKY-2760 - the flaky tests of the 2.74 and 2.75 gates: one cause in the harness, one in a test, two in the product

## State and next step

| | |
|---|---|
| Branch | `pilot/GATE-FLAKY-2760`, from `origin/pilot/TRAIN-2750-VERSION-BUMP` `50b538b90` |
| Commits | see "Commits" |
| Status | REVIEW proposed (section "Registry lines") |
| Next step | the 2.76 train merges it; the next full gate is the proof that the ENOENT rows are gone |

## Input: what was flaky

Read on the test server (read-only): the JSON reports of the full and targeted gates of 2.72, 2.73, 2.74 and 2.75, their logs where
they still exist (2.75 only; the older log folders are pruned), and every older report for the history of the same tests.

| gate | flaky |
|---|---|
| 2.72 `bc0652bb2`, `da23ffb1e` | 0, 0 |
| 2.73 `6ceda1edb`, `935d17395` | 0, 0 |
| 2.74 `c96831794`, `25b565e5c` | 1, 0 |
| 2.75 `46908340f`, `f28528167` | 4, 3 |
| 2.75 `b23a74c6c` (two runs on 2026-12-21, without this branch) | the same ENOENT again: `evidence-tenants-floor-fit-by-height-2750:414` [tablet] in the full run, `:236` (3) and `:414` (1) [mobile] in the second; and a backend failure, `test_util3_replace_2571::test_an_outlier_needs_a_confirmation...` (cause D) |

No single test was flaky twice in the gates of 2.72 to 2.74. The **cause** behind six of the eight rows did come back: the same ENOENT
hit `evidence-tickets-device` (5 gates, 2.30 to 2.36), `pixel-notice-tv-portrait-chips` (6 runs), `evidence-access-events` and now the two
tenants floor specs.

| test | rows | failure | cause | kind |
|---|---|---|---|---|
| `evidence-tenants-floor-fit-by-height-2750:236` [mobile] he 390x700, he 390x885, en 390x700 | 3 | `ENOENT ... test-results/tenants-floor-fit-2750/measure-*.json` | A | harness |
| `evidence-tenants-floor-paging-phone-2750:157` [mobile] en 390x844, en 412x915; `:219` [desktop] he | 3 | `ENOENT ... test-results/tenants-floor-paging-2750/measure-*.json` | A | harness |
| `unit-arx-local-login:284` [desktop] | 1 | reads: expected 2, received 1 | B | product |
| `evidence-resident-committee-2740:332` [desktop] (2.74) | 1 | `toContainText` failed | C | product, already fixed in 2.75 |
| `test_util3_replace_2571` "an outlier needs a confirmation" (backend) | 1 | `45 <= expected_kwh <= 51` with 51.006 | D | test |

## Cause A: a Playwright run that starts deletes the files of the runs in progress

* Playwright empties its output folder when a run starts (`createRemoveOutputDirsTask`, before it loads any test). No config named an
  output folder, so every run used the default, `frontend/test-results/`.
* The gate runs many Playwright processes at a time **in one checkout** (`release_gate.py run_pw`: the pool, then the retries). Each
  process that starts empties the folder under all the others.
* 65 spec files name `test-results/` (most write pictures or measurements to a folder of their own under it), and 47 use
  `testInfo.outputPath()` or `outputDir`. A spec that makes its
  folder once (`beforeAll`) and writes later fails with ENOENT when another process starts in between. The two floor specs write
  files all through tests of 3 to 7 seconds, so they were hit most.
* "Passed alone" follows: alone, nothing else starts. In the 2.75.0 full gate even a retry was hit (`p6_retry_desktop`), because the
  retries run beside each other too.
* It also deleted evidence silently: the pictures, traces and error contexts of a finished process went when the next one started.
* Earlier fixes worked around it in single specs (`evidence-tickets-device` makes the folder again before every picture). That narrows
  the window and does not close it, and it does nothing for `outputPath()` or for Playwright's own download folder.

**Fix** (`frontend/tests/helpers/run-output.ts`, one line in each of the ten configs that had no output folder): every run gets a folder
of its own, `test-results/runs/<pid>-<start>/`. Playwright empties only that one. The workers of a run read the config again and get the
same folder (an inherited variable, trusted only when it names the parent process); a run started from inside a test gets another one.
Folders of runs that ended are removed by a later run after a day. `test-results/<name>/` is now emptied by nobody: a spec overwrites
its own pictures.

Two things relied on the emptying, and were changed:
* the accessibility sweep appends rows to one file per project; a row now names its sweep and `scripts/a11y-report.mjs` reads the last
  sweep only;
* `pixel-notice-tv-mock` appended to one `report.txt`; it now writes one report per case.

`npx playwright test --last-failed` reads the last run from the output folder, so it no longer finds it with these configs. Nothing in
the repository or on the test server uses it (`--last-failed-file=<path>` still works).

No spec file of the two floor rows was changed: no wait, no retry, no longer timeout.

## Cause B: "Arx users were turned on" beside "Arx users are off" (product)

`screens/system-local-users.ts` `applySwitch()` set the message when the PATCH was answered and only then read the tab's data again. Until
the read was answered the tab said "Arx users were turned on" above the old "Arx users are off" line and its button. On a slow link that
lasts as long as the read. The test waited for the message and then counted the reads: under load the second read had not reached the
test's server yet.

**Fix:** the message is set after the read, with the new state. When the read fails the error is shown with the message, as before. The
flaky test is unchanged. **Permanent proof:** two new tests hold the second read and look at the tab meanwhile (on and off).

## Cause C: a press is lost when an answer draws the page again (product, fixed in 2.75)

The 2.74 log is gone, so this one rests on the code and on a reproduction, not on the original log. In 2.74 the message screen opened
and read its "left today" line; the answer replaced every node of the page (`root.replaceChildren`). The test presses "see who gets it"
right after opening the screen: with the answer between the press and the release, the button under the pointer is a new node and the
browser sends no click. "Write a title" then never appears. `TENANTS-COMMITTEE-MODE-REDRAW-2750` fixed exactly that in 2.75 (an answer draws only what
changed), and its spec `evidence-resident-committee-redraw-2750` holds the answer over a press that is down. Nothing to change here;
the reproduction below confirms it on both builds.

## Cause D: the test's gap depends on the time of day (backend test)

The test feeds readings up to twelve hours before the start of the current quarter hour, and the server dates the replacement by its own
clock. The gap is therefore twelve hours, plus how far the quarter hour has gone, plus the time the test has run. 51.006 kWh is a gap of
12 h 14 min 57 s at 99.936 kWh a day. So load is only a part of it: the ceiling is crossed 14 min 52 s into a quarter hour, even on an idle
machine, and earlier when the test runs slowly.

**Fix:** the energy router's clock stands still at exactly twelve hours after the last reading in this test. The range is unchanged. The
test now also runs as if it had begun 20 minutes earlier, which failed every time on the real clock. The product is right and unchanged.

## Proof

The PC runs went through the heavy-job limiter with two workers, on a machine that other sessions kept busy. "Page CPU / 2" is
`Emulation.setCPUThrottlingRate` through CDP, from a scratch config that is not committed. RED = `cb78415a2` (tests only), GREEN = `b32f672a8`; for D the
test without and with the fixed clock (`ddfe2bb2c`).

| what | RED | GREEN |
|---|---|---|
| A, deterministic: `unit-pw-run-output-2760` starts a second run beside itself and looks for its own files | 4 of 4 failed | 4 of 4 passed |
| A, the six rows of the gates, unchanged, while other runs keep starting in the same checkout | 14 of 24 failed, all with the gate's ENOENT (14 runs started beside it) | 180 of 180 passed, 30 of each (90 runs started beside it) |
| B, deterministic: the read of the tab is held (two new tests) | 2 of 2 failed | 2 of 2 passed; 80 of 80 with page CPU / 2 |
| B, the flaky test itself (unchanged), every request reaching its mocked server 60 ms late | 10 of 10 failed with the gate's message (expected 2, received 1) | 40 of 40 passed |
| B, the flaky test itself, page CPU / 2 | 40 of 40 passed: load alone did not reproduce it | 40 of 40 passed |
| D, as if the test had begun now / 20 minutes earlier, on the real clock and on the fixed one | the "20 minutes earlier" case failed (51.479 against 51) | the file: 12 of 12 passed; 30 of 30 with starting points 0 to 58 minutes earlier |
| C, the first presses of `:332` with the answer between press and release | the 2.74 build: 5 of 5 failed with the gate's `toContainText` error ("write a title" never shown) | this branch's build: 30 of 30 passed |
| C, `:332` itself, page CPU / 2 | the 2.74 build: 40 of 40 passed: load alone did not reproduce it | 40 of 40 passed |
| C, the existing spec "while a press is down", page CPU / 2 | the 2.74 build: 3 of 3 failed (at its focus check) | 30 of 30 passed |

Page CPU / 6 on the busy PC was tried first for B and stopped: the page did not come up within the 5 s of its first assertion, which
says nothing about this row.

Other checks on the PC: `unit-arx-local-login` 20 passed (desktop); `unit-pw-server-reuse-2550` 3 passed; the accessibility report's
unit tests 3 of 4 passed (`tagFiles`, unchanged, was left out: reading every source file took over a minute there); `tsc -p
tsconfig.tests.json` clean; eslint on the changed files clean.

## Files

* `frontend/tests/helpers/run-output.ts` (new), `frontend/playwright.config.ts` and the nine other configs that had no output folder
* `frontend/src/screens/system-local-users.ts`
* tests: `frontend/tests/unit-pw-run-output-2760.spec.ts` (new), `frontend/tests/unit-arx-local-login.spec.ts` (two tests added)
* `frontend/tests/a11y-sweep-2490.spec.ts`, `frontend/scripts/a11y-report.mjs`, `frontend/scripts/a11y-report.test.mjs`,
  `frontend/tests/pixel-notice-tv-mock.spec.ts`, `smplwise_vms/backend/tests/test_util3_replace_2571.py`

## For the train

* `frontend/playwright.config.ts` changed: a targeted gate counts that file as suite-wide (`scripts/gate/targeted_plan.py` `SUITE_WIDE`),
  so this row belongs in a train that runs the full front-end side anyway.
* A new config needs `outputDir: runOutputDir()`; `unit-pw-run-output-2760` fails when one has no output folder of its own.
* No migration, no API, no wording and no style change; no pixel baseline moves. `www`, `www-public` and `www-resident` are not rebuilt here.
* Rollback: revert the two fix commits; nothing is stored.

## Known limits

* About 90 lines of the specs count a recorded list of requests without polling (`expect(calls.filter(...).length)`). They are safe when
  the wait before them is for an effect of the last request, as here after the fix. They were not reviewed one by one.

## Commits

* `3f7d2b21c` test, red first: a run that starts beside another one leaves its files alone
* `cb78415a2` test, red first: the Arx users switch, on and off, with the second read held
* `04966c38d` fix: an output folder per Playwright run; the two readers that relied on the emptying
* `b32f672a8` fix: the switch's message is set with the new state
* `ddfe2bb2c` test fix: the replacement test's server clock is fixed

## Not run

* The test server: its entry check passed on `b32f672a8` (tsc ok, backend skipped: no backend file had changed yet) and runs again by
  itself on the head. The proofs above were not repeated on Linux (NOT_RUN): gates of 2.75.0 held the server for the whole session.
* The full front-end suite, the full `npm run lint` and `npm run typecheck`, and the full backend suite: NOT_RUN (the row's files only).
* `unit-arx-local-login` in the tablet and mobile projects: NOT_RUN.
* `a11y-report.test.mjs` `tagFiles` (unchanged): NOT_RUN to its end.

## Open questions

1. **How long to keep the output folders of finished runs?** Built: **a) one day**, enough to look at a gate's failures. b) Remove them
   when the next run starts; saves disk, loses the evidence.
2. **The other specs that count requests without polling?** Built: **a) nothing now**, each is looked at when it flakes. b) A row of its
   own that goes over them.

## Registry lines (management/*.json not edited)

`management/tasks.json`, new row `GATE-FLAKY-2760`:

* `status`: `REVIEW`
* `branch`: `pilot/GATE-FLAKY-2760`, base `50b538b90`
* `evidence` (one line): `2026-12-21: branch pilot/GATE-FLAKY-2760 from 50b538b90; tests 3f7d2b21c and cb78415a2 first (red: 4 of 4 and
  2 of 2), fixes 04966c38d and b32f672a8, backend test fix ddfe2bb2c, change note docs/changes/GATE-FLAKY-2760.md. PC through run_heavy: the six ENOENT
  rows 14 of 24 failed before and 180 of 180 passed after with other runs starting beside them; the Arx users tests 120 of 120 with
  page CPU / 2; the 2.74 press 5 of 5 lost on the old build and 30 of 30 kept now. The server's entry check passed on b32f672a8.
  Not run: the full gate and the proofs on Linux.`

`management/test_catalog.json`, new row `AT-GATE-FLAKY-2760-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the next full gate is the proof)
* `commit`: `b32f672a8`
* `evidence`: `["docs/changes/GATE-FLAKY-2760.md"]`
* test files: `frontend/tests/unit-pw-run-output-2760.spec.ts`, `frontend/tests/unit-arx-local-login.spec.ts`,
  `smplwise_vms/backend/tests/test_util3_replace_2571.py`
