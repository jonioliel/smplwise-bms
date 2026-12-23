# FLAKY-LOAD-2790 - tests that fail only on a busy server

Branch `pilot/FLAKY-LOAD-2790`, base `release/2780-all` (e7b0db713). Version 2.79.

Five failures of the 2.77 / 2.78 gates and branch runs that passed when run alone. For each: what is known about the cause, what was made to
happen on demand, and what changed. No wait time was raised, nothing was quarantined.

## 1. Results

| # | Test | Cause | Made to fail on demand | Passes after the change |
|---|---|---|---|---|
| 1 | `layout-alarm-stats-2670` "fits 390x844 he" | product: the page waited for the disk (3.1) | yes | yes |
| 2 | `evidence-wiskey-people` "a selected row reads the person" | test: counted before the last answer (3.2) | NOT_RUN, the cause is read from the code | NOT_RUN |
| 3 | `pixel-wiskey-people-writes` "the photo ready to save", phone | test: pressed before the dialog took the focus (3.3) | yes, the focus ring; the comparison with the baseline NOT_RUN | yes, no ring; the comparison NOT_RUN |
| 4 | `layout-wiskey-messaging` "domus light" | **no known cause** (3.4) | no | nothing was fixed; a log was added |
| 5 | "Unable to capture screenshot", residents' page | the existing guard was not installed there (3.5) | NOT_RUN | NOT_RUN |

The lines marked NOT_RUN were taken off the runner's queue on 23 December to free it. The full 2.79 gate runs these tests, which shows that they
still pass; it does not show that the failure under load is gone.

## 2. A loaded machine on demand

`frontend/tests/helpers/load-lab.ts`, installed from `playwright.config.ts`, a no-op without these variables:

| Variable | What it does |
|---|---|
| `SW_LOAD_FETCH="<pattern>=<ms>[;...]"` | a request of the page whose address matches leaves that much later, mocked or real |
| `SW_LOAD_FRAME=<ms>` | what the page asked for "on the next frame" comes that much later |
| `SW_LOAD_CPU=<n>` | every page runs n times slower |

A test that acts before something arrived fails every time under the matching variable, and passes once it waits for the right thing. This
replaces "run it again and hope".

## 3. The causes

### 3.1 `layout-alarm-stats-2670` "fits 390x844 he" - a small product fault

Original message (2.77 gate, first run): `[data-stats-advice]` "element(s) not found" after 5000 ms, at the second page load of the test.
The page snapshot shows the shell drawn and an empty main area: the screen's own file had not arrived.

The second load is the first one the service worker controls. The worker wrote its copy of each file **before** it handed the file to the
page (`await cache.put(...)`, then `return`). On a busy disk a screen stays empty until its file is stored; when the copy cannot be written
at all (no room), the file itself failed, and for the page's own HTML this was taken for "no connection".

This is what a user meets too: the first time a screen is opened after an update, on a slow or full disk.

Fix: `frontend/src/pwa/shell-cache.ts` (new), used by `sw.ts`. The page gets the file as soon as the network gave it; the copy is written
beside it, inside the event's lifetime; a copy that fails is only a missing copy. The caching rules themselves did not change. What no longer
waits is the WRITING of a copy: a hashed file is still looked for in the store before the network is asked, and so waits for that reading.

**The store itself** (found in the lead's review of this branch). The store is named after the release, so the first start after an update has to
create it, and a full disk can refuse that for every request: no screen would open, with the network there. A store that cannot be opened or read
now counts as "no copy", and the network answers with nothing kept (`storeOf`); with no network and no store the page is the "no connection" page.
`unit-sw-no-store-2790.spec.ts` asks the real worker through its own `fetch` listener for a hashed file, a file without a hash and the page.
On the code before this change 6 of its 8 tests failed; the 2 that passed are the two ways that do not read the store while the network answers.

What was kept on purpose:

* **No connection.** The page itself, the fonts and the icons have a stored copy to fall back to. They are still answered only once all of
  the file came from the network, so a connection that breaks in the middle ends in the stored copy and not in half a page.
* **Half a copy.** A file that breaks on the network is not kept: the store takes the whole body or nothing. A disk that fails in the middle of a
  write cannot be made to happen in a test; for that this relies on the browser, as before.
* **A new release.** The copies are part of the old worker's work, so the browser lets it finish them before the new worker takes over, and the
  old release's store is deleted by the new one as before.

The test also waits for the application to be up (`helpers/app-ready.ts`) before the 5 s that belong to the statistics.

Proof. The same built user interface is served twice and the only difference is the worker's file, old (as released) or new. PC, 23 December 04:17
(2.77.0 interface, before the store was dealt with) and runner, 05:59 - 06:04 (the interface the 2.78 gate built, the final worker):

| Situation | Old worker | New worker |
|---|---|---|
| **The original test, unchanged**, storing each copy takes 6 s (runner) | failed with the gate's own message: `[data-stats-advice]` not found in 5000 ms | passed, 7.1 s |
| The copy is never finished: the next screen opens | failed, the page did not load in 30 s (PC) | passed (PC and runner) |
| No room for the copy: the next screen opens | failed, test timeout of 40 s (runner) | passed (PC and runner) |
| No store can be opened: the next screen opens | failed at once, `net::ERR_FAILED` for the page itself (runner) | passed (runner) |
| No connection, or half of the page arrives: opens from the stored copy | passed (runner) | passed (PC and runner) |
| A file that breaks in the middle leaves no copy | passed (runner) | passed (PC and runner) |
| A new release takes over while copies take 1.5 s each, and nothing of the old one is left | passed (runner) | passed (runner) |

The last three lines are what had to stay as it was. All but the first are `evidence-sw-slow-disk-2790.spec.ts`.

**What this does not prove:** that this is what happened on the night of the 2.77 gate. The fault is real and gives the same message at the same
step, but a server that is simply slow to start the application would give it too. That is why the test changed as well.

### 3.2 `evidence-wiskey-people` "a selected row reads the person" - a race in the test

Original message (2.77 gate, fixture backend): "another person changed: u002 is not read again", expected 1, received 2.

The test opens u002 twice, and each opening reads the person. Before counting, it waited for "at least one read of u002", which the FIRST
opening had already satisfied, so the read of the second opening arrived after the count and looked like an unwanted one.

Fix: the wait is for a read later than the ones already counted.

Red and green under load (`SW_LOAD_FETCH="access-control/people/u002=1200"`, fixture backend): NOT_RUN, see section 5.

### 3.3 `pixel-wiskey-people-writes` "the photo ready to save" (phone) - a race in the test

Original finding (runner, 22 December, recorded in `STATION-AKUVOX-NO-ACCOUNT-2780.md`): a focus ring around one button in the picture.

A dialog takes the focus on the frame after it opened. The test opened the menu and at once pressed "photo". When the press came before that
frame, the focus went to the first control of the NEXT step, "choose a picture", which shows a ring while it holds the focus. The baseline
was taken in the usual order: the menu takes the focus, its item is pressed and goes away, nothing holds a ring.

Fix: a menu item is pressed once the menu holds the focus. While reading the test a second race was found and closed the same way: the
"remove the photo" button comes with the person's own data, which may arrive after the picture is ready.

Proof (PC, 23 December 04:22, `SW_LOAD_FRAME=500`, phone): when the menu item is pressed at once, the file field holds the focus and the button
"choose a picture" has a solid 2 px ring; when the menu's focus is awaited there is no ring and nothing holds the focus, as in the baseline.

The comparison with the Linux baselines, with and without the late frame: NOT_RUN, see section 5.

### 3.4 `layout-wiskey-messaging` "domus light" - no known cause

Original message (branch run on the runner, 22 December): in `openBulk`, after "message to the chosen" was pressed, `[data-msg-preview]`
"element(s) not found" for 5000 ms. The page snapshot of that run no longer exists.

What is known:

* The preview is drawn only after two answers (the messaging settings and the recipients). So "not found" fits three different things: the
  dialog never opened, it opened and closed, or it stood there loading.
* From the code, nothing closes this dialog by itself; only its own close event does.
* The same path (a page per round in one context, five people chosen) was run 11 times on the PC: 5 at normal speed, 5 with the page 6 times
  slower and 1 at 12 times (that run was cut by its time limit after the first round). The dialog opened every time, within 481 ms at most. A
  slow page alone does not reproduce it.

What changed: only a log. The page keeps where each press landed and when the dialog came and went, and a failure prints it with the number
of people chosen and the line the dialog shows. No wait and no second try was added. The next failure will tell the three apart.

The log was tried on the PC (`SW_LOAD_FETCH="messaging/recipients=8000"`, the bulk part of the test only): the test fails with the same message as
in the original run, and the log says "chosen: 5; dialogs in the page: 1; its line: loading" and when the dialog came. So a late answer CAN give
that message; whether it did on that night is not known.

### 3.5 "Unable to capture screenshot" on the residents' page - a guard that was not installed

The guarded retry of a refused picture (FLAKY-CAPTURE-SCREENSHOT-2490) is installed by the configuration file, and only
`playwright.config.ts` did it. The residents' page, the public pages and the guide have configurations of their own (12 files), so a
refusal there failed the test at once.

Fix: every configuration that takes pictures installs the guard; `unit-load-lab-2790.spec.ts` fails when a new one does not. Only this one
message is retried, never an assertion.

Whether the guard is what this page needed was not shown by a run: NOT_RUN, see section 5.

## 4. The same patterns elsewhere

A static count over the 1707 spec files of `frontend/tests`. It is a heuristic (a pattern on the text of a test, not a run): a line in this
table is a place where the same kind of fault is possible, not a fault.

| Pattern | Places | Files | Of these, the riskier ones |
|---|---|---|---|
| A wait for a fixed time | 1464 | 534 | 381 of a second or more; 238 (154 files) are followed by one reading that is not repeated |
| `count()` read once | 311 | 164 | 100 (70 files) with nothing waited for in the 5 lines before |
| `boundingBox()` read once | 566 | 219 | 143 (80 files) with nothing waited for before it |
| "at least one request" as the sign that the LAST action was answered (3.2) | 78 | 56 | a second, narrower search found 13 more places (9 files) that remember a count right after an action and expect it not to grow; only the lines around them were read, and none is known to have failed |
| A page load followed at once by an assertion with the ordinary 5 s (3.1) | 296 | 91 | the whole application starts inside those 5 s; `helpers/app-ready.ts` exists for this |
| Two page loads in one test, the second through the service worker (3.1) | - | 389 | helped by the fix in the product, no test change needed |
| A picture with no wait for the fonts | - | 10 pixel files, 321 evidence files | the pixel files are the ones that can fail |
| A click on an item whose list is still loading | not countable from the text | | |

Only places with a proof were changed.

## 5. Tests

Runs of 23 December. "Runner" is the interface the 2.78 gate built (d3a0f3331) with the worker of this branch in it: the worker is the only
product code this branch changes.

| What | Where | Result |
|---|---|---|
| `evidence-sw-slow-disk-2790` | runner | 6 passed |
| The same file against the old worker | runner, PC | 3 failed (the three "next screen opens"), 3 passed (what had to stay) |
| `layout-alarm-stats-2670` "fits 390x844 he" as it was before this branch, slow copies | runner | old worker failed, new worker passed |
| The same test as it is now, slow copies, new worker | PC | passed |
| `evidence-pwa-push`, desktop and phone | runner | 19 passed, 3 skipped |
| `unit-sw-no-store-2790`, before the fix of the store | PC | 6 failed, 2 passed |
| The unit specs `unit-sw-no-store-2790`, `unit-sw-shell-cache-2790`, `unit-load-lab-2790`, `unit-review-2610-lows`, `unit-capture-guard`, `unit-pwa-deeplink` | PC | 28 passed, 4 skipped |
| Types (`npm run typecheck`) | runner | 0 errors |
| Lint of the changed files | runner | 0 errors in the 13 files of `src` and `tests`; the 13 configuration files are outside the lint by its own settings |
| Unused exports (`scripts/unused-exports.mjs --enforce`) | runner | OK, no export outside the baseline |
| `--list` with the changed configurations | PC | all 12 list their tests (`playwright.config.ts` itself ran above) |

NOT_RUN, taken off the runner's queue; the full 2.79 gate covers the ordinary run of these files:

| What | Command (in `frontend/`) |
|---|---|
| 3.2 under load | fixture backend up, `SW_LOAD_FETCH="access-control/people/u002=1200" npx playwright test tests/evidence-wiskey-people.spec.ts --project=desktop -g "selected row reads the person"` |
| 3.3 against the baselines | `SW_LOAD_FRAME=500 npx playwright test tests/pixel-wiskey-people-writes.spec.ts --project=mobile -g "photo ready"` |
| 3.4 with a slow page and a trace | `SW_LOAD_CPU=6 npx playwright test tests/layout-wiskey-messaging.spec.ts --project=desktop -g "domus light" --trace=retain-on-failure` |
| 3.5 with and without the guard | `SW_CAPTURE_GUARD=0 npx playwright test -c playwright.resident.config.ts --repeat-each=3`, then with `=1` |
| The other specs of the changed screens | `npx playwright test tests/layout-alarm-stats-2670.spec.ts tests/layout-wiskey-people.spec.ts tests/evidence-wiskey-people-native.spec.ts tests/evidence-wiskey-people-writes.spec.ts --project=desktop` |
| A full build of the branch | `npm run build` |

## 6. Findings that are not fixed here

* `settlePage` (`tests/pixel-settle.ts`) waits for `networkidle`, which Playwright reports once per page load. After the first load it returns
  at once, so an answer that comes later is not waited for; what is left is 400 ms of quiet. This is why the second race of 3.3 was possible.
  A real "nothing is on its way" would touch every pixel spec, so it is a proposal for a row of its own.
* In the person's actions dialog, choosing an item of the menu removes the item that held the focus and nothing takes it: it falls to the page,
  and the next Tab starts at the dialog's first control. Not a cause of a failure; an accessibility point for a row of its own.

## 7. Compatibility and rollback

The worker's file changes with every release anyway, so browsers take the new one as usual. Cache names, keys and the list of what is
cached are unchanged. Rollback is a revert; nothing is stored in a new form.

## 8. Registry lines

`management/tasks.json`:

```json
{"id": "FLAKY-LOAD-2790", "title": "Tests that fail only on a busy server: the cause of each, and the app's own files no longer wait for their stored copy", "epic": "QA",
 "phase": "V2", "dependencies": ["FLAKY-CAPTURE-SCREENSHOT-2490"], "chapters": [], "screens": ["#/investigate/incidents", "#/wiskey/people"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Each failure is made to happen on demand and passes after the fix, or is written down as not reproduced", "A slow or full disk does not hold or fail the next screen", "Every browser configuration installs the guard of a refused picture", "No wait time raised, nothing quarantined"],
 "requirement_ids": ["R-FLAKY-LOAD-2790-1"], "test_ids": ["AT-FLAKY-LOAD-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/pwa/shell-cache.ts", "frontend/src/pwa/sw.ts", "frontend/tests/helpers/load-lab.ts", "docs/changes/FLAKY-LOAD-2790.md"],
 "evidence": ["docs/changes/FLAKY-LOAD-2790.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-FLAKY-LOAD-2790-1", "requirement_ids": ["R-FLAKY-LOAD-2790-1"], "task_ids": ["FLAKY-LOAD-2790"],
 "title": "The next screen opens while its stored copy is late or refused; the load-dependent tests pass under the load that failed them", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-sw-shell-cache-2790.spec.ts tests/unit-sw-no-store-2790.spec.ts tests/unit-load-lab-2790.spec.ts", "cd frontend && npx playwright test tests/evidence-sw-slow-disk-2790.spec.ts --project=desktop"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 9. Line for the add-on's change log (written at the cut)

* Hebrew: "מסך שנפתח בפעם הראשונה אחרי עדכון גרסה כבר לא ממתין לדיסק: הקובץ מוצג מיד והעותק נשמר לצדו, ודיסק מלא כבר לא מונע את פתיחת המסך."
* English: "A screen opened for the first time after an update no longer waits for the disk: the file is shown at once and its copy is stored beside it, and a full disk no longer prevents the screen from opening."
