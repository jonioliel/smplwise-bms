# DEVICES-ROLLBACK-4XX-2720 - the 4xx rollback test of evidence-devices revoked the binding before the area screen's catch-up read

## State and next step (18.12)

**Stands:** one test changed on `pilot/DEVICES-ROLLBACK-4XX-2720` (from `origin/release/2710-all`, `6e65fd33c`):
`frontend/tests/evidence-devices.spec.ts`, the test "through the REAL action route (fixture bridge): a 4xx answer rolls the control back
with the reason, and nothing changes". It now waits for the area screen's catch-up read before it revokes the binding. Test drift, NOT a
product regression and not a 2.66 -> 2.71 regression: the unedited test fails on the PC on the 2.66-era tree too, 9 runs of 9 (section 5).
The edited test passed on the PC 15 runs of 15 on desktop, tablet and phone (cmp C ran the committed file). No product file, no gate
engine file, no fixture-group file, no pixel baseline changed.

**Next step:** the lead merges the branch into the 2.72 train (one test file) and, when the runner is free, runs the devices fixture group
(section 6). The group list change of DEVICES-MOCK-VIEWPORTS no longer has this red on its way.

---

## 1. What failed

Reported by DEVICES-MOCK-VIEWPORTS (`origin/pilot/DEVICES-MOCK-VIEWPORTS-2720`, its section 2): red on desktop, tablet and phone on the PC
(18.12, build of `6e65fd33c`). After the operator's binding is deleted the area screen ends on "אין לך הרשאת צפייה בחשמל והתקנים"
(`data-devices-state="no_permission"`); the toggle is detached and the tap never reaches the action route (desktop, tablet), or it does
(403) but the tile that would show the rollback note is gone (phone).

## 2. Root cause

The area screen (`frontend/src/screens/devices-area.ts`, `connectedCallback`) opens its own `/ha/ws` and, when that socket opens, schedules
one more read of the area (`scheduleReload`, `ReloadThrottle` of `REFRESH_WINDOW_MS` = 400 ms): the catch-up read for whatever changed
between its first read and the subscription. That code is from 28.09 (`a79154ddb`) and was not changed since.

The test draws the screen (first read -> the toggle is visible) and deletes the binding at once. The diagnostic run (a copy of the test
that logs every API request and answer and every socket the page opens; `-g`, one worker, PC, 18.12, build of `6e65fd33c`) shows the
order on desktop (milliseconds from the page's creation):

| ms | what |
|---|---|
| 3925 | the area screen mounts: `GET /devices/layouts/area/cr007_lobby`, its own `/ha/ws` created |
| 3967 / 4080 | `GET /devices/areas/cr007_lobby` sent / answered 200 (first read) |
| 4160 | the toggle is visible - the test goes on |
| 4164 | the area's `/ha/ws` opens -> catch-up read booked for +400 ms |
| 4502 | screen state: `loading=false`, reload pending, `forbidden=false` |
| 4532 | the binding is deleted |
| 4603 / 4604 | catch-up read sent / answered **403** -> `forbidden = true` -> the "no permission" panel; the toggle is gone |
| 12551 | the click gives up; the page shows `data-devices-state="no_permission"` |

Tablet: the same order (first read 4397, socket open 4596, toggle visible 4597, revoke 4782, catch-up read 403 at 5033). Phone passed in
this run only because the diagnostic's own state read delayed the revoke past the catch-up read (4513 answered, revoke 4566); the unedited
test was red on the phone in the DEVICES-MOCK-VIEWPORTS run and its backend log shows the same order (socket accepted after the first read,
then the DELETE, then `GET /devices/areas/cr007_lobby` 403, then the action POST 403). No `/me` was read after the revoke in any run
(`/me/ws` is swallowed by the test, as designed): the panel comes from the area screen's own 403, not from a session re-read or a re-mount.

**Why it was green on 15-16.12 and red now - log diff 2.66 era vs 2.71.** The green run (DEVICES-LIVE-REDS-2670, `2c492d4a5`, on the runner)
and the red runs (`6e65fd33c`, on the PC) share:

- the test itself (byte-identical between `2c492d4a5` and `6e65fd33c`);
- every file on the path: `screens/devices-area.ts`, `screens/devices-shared.ts`, `api/ha.ts`, `api/session.ts`,
  `api/reconnecting-socket.ts`, `routers/ha.py`, `routers/devices.py`, `tests/fixtures/devices_fake_ha.py`, `playwright.config.ts`,
  `vite.config.ts` (no diff);
- the page's start-up: the API requests and sockets up to the revoke are the same, in the same order, on a build of each (diagnostic runs
  of both, same PC, 18.12); the entry chunk grew by 20 KB (0.9 %).

**The decisive check (section 5, cmp A / cmp B):** the unedited test on a build of the green point `2c492d4a5` fails on the PC exactly
like on `6e65fd33c`: 0 of 9 on each (three sizes, three times each, back to back in one slot), the same way every time (toggle detached,
and in the backend log every one of the 9 DELETEs is followed by `GET /devices/areas/cr007_lobby` 403). So nothing between 2.66 and 2.71
broke it; the machine did. The green of 15-16.12 was on the runner; the reds of 18.12 are all on the PC. Most likely on the runner the
`open()` helper's fixed 1.2 s wait (after `sw-app` appears) already covered the socket open and the catch-up read, while on the loaded PC
(two heavy slots busy, a dozen jobs queued) the area chunk arrives later, the fixed wait has run out by the first paint, and the revoke
falls inside the 400 ms window. A `git bisect` was not run: there is nothing to bisect - the old tree is red on the same machine.

## 3. Product or test?

**Test.** The product does what it should:

- the catch-up read is deliberate (it closes the gap between the first read and the subscription) and older than the test's last green run;
- after the revoke the operator's only binding is gone, so the user may not even view the area; a read that is answered 403 is shown as
  "אין לך הרשאת צפייה בחשמל והתקנים" instead of controls that no longer work - the honest state;
- the 4xx rollback itself still works on the real route: in every green run below the tap is answered 403 by the real action route, the
  control rolls back with the reason, the tile stays off and the fake device is not touched.

The test means "an operator whose control was withdrawn after the page loaded and who has not been told yet" (its own comment). Revoking
before the screen's start-up reads are over is not that scenario; waiting for the catch-up read is.

## 4. The change

`frontend/tests/evidence-devices.spec.ts`, the 4xx test only: the page's answered `GET /devices/areas/cr007_lobby` reads are counted; after
the toggle is visible the test waits (`expect.poll`, 30 s, with a message) until there are two of them - the first read and the live
channel's catch-up read - and that the toggle is still visible, then revokes. Everything else is unchanged (the `/me/ws` swallow, the real
action route, the 403, the rollback note, the toggle not checked, the tile off, the device state).

Considered and not taken: keeping a viewer binding so that a re-read stays 200 - the area answer carries `can_control` per row, so a re-read
would remove the toggle and the test would no longer test the rollback; faking the area read after the revoke - the test promises that
every REST call reaches the real backend.

## 5. Results (PC, 18.12; `vite build` + `vite preview`, `tests/fixtures/devices_fake_ha.py` with an empty data dir, `SW_LIVE=1 SW_DEVICES_FIXTURE=1`, one worker, `--retries=0`, all inside `run_heavy.sh`, `-g` on the one test)

| run | tree | what | desktop | tablet | phone |
|---|---|---|---|---|---|
| diag 1 | `6e65fd33c` | unedited test + logging | red | red | green (delayed by the logging, see section 2) |
| diag 1 | `6e65fd33c` | the wait for the catch-up read + logging | green | green | green |
| diag 2 | `2c492d4a5` (green point) | unedited test + logging | green | green | green |
| diag 2 | `2c492d4a5` | the wait + logging | green | green | green |
| fix 1 | `6e65fd33c` + this change | the edited test, `--repeat-each=2` | 2/2 | 2/2 | 2/2 |
| cmp A | `2c492d4a5` | unedited test, `--repeat-each=3`, `--timeout=45000` | 0/3 | 0/3 | 0/3 |
| cmp B | `6e65fd33c` | unedited test, `--repeat-each=3`, `--timeout=45000` | 0/3 | 0/3 | 0/3 |
| cmp C | `6e65fd33c` + this change | the edited test, `--repeat-each=3` | 3/3 | 3/3 | 3/3 |

`tsc --noEmit -p tsconfig.tests.json` (src + tests, through `run_heavy.sh`): rc 0, no error. `eslint tests/evidence-devices.spec.ts`: rc 0,
but the file is not linted - `eslint.config.mjs` ignores `tests/**` ("File ignored because of a matching ignore pattern"), so there is no
lint result for test files at all.

In cmp A and cmp B every failure is the same: the click waits on a toggle that is "not stable" / "detached from the DOM" until the test
ends (desktop, tablet), or the tap is answered 403 and `.rollback-note` is not found (phone); in both backends' logs each of the 9 DELETEs
is followed by the area read answered 403. cmp A, B and C ran one after the other in one `run_heavy.sh` slot (18.12, about 18:25-18:55 Israel time).

Diag 2 (the 2.66-era tree) was green only because the logging's own state read before the revoke (about 100 to 300 ms) let the catch-up
reads win by 20 to 80 ms; without the logging the same tree is 0/9 (cmp A).

Logs on the PC: `C:\cloude\devrb-logs` (diag: `head-diag-diag2-pw.log`, `old-diag-pw.log`; fix: `head-diag-fix-pw.log`; cmp: `cmpA-pw.log`,
`cmpB-pw.log`, `cmpC-pw.log`; the backends' logs beside them). Every backend and preview started for these runs was stopped by its
Windows pid at the end of its run (checked: no process, ports free).

## 6. NOT_RUN

- The runner: the devices fixture group (`GATE_LANE=fixture` / `scripts/gate/fixture_lane.sh <branch> --groups devices --now`) on desktop,
  tablet and phone, with this change and DEVICES-MOCK-VIEWPORTS' group list. Not started: the server is reserved for the 2.71 gate.
- The rest of `evidence-devices.spec.ts` on the PC (only the changed test was run, by rule).
- No pixel baseline (no UI change), no GPU run.

## 7. Findings and questions

1. **Recommended (no change made): the `forbidden` flag of the area screen never clears.** `devices-area.ts` `load()` sets `forbidden` on a
   403 but a later successful read does not reset it, and `willUpdate` does not read while it is set. In the product a permission change
   re-mounts the screen (T055 `/me/ws`), so a user who gets the right back sees the screen again; only with `/me/ws` down would the panel stay
   until a navigation. Options: (a, recommended) leave it - the re-mount covers it; (b) reset `forbidden` on a successful read (a product
   row of its own, with a unit test).
2. **The `open()` helper's fixed 1.2 s wait** is a timing guess other tests of the spec share. Options: (a, recommended) leave it and add a
   wait where a test depends on a settled screen, as here; (b) replace it with a wait for the area's catch-up read in every area test.

Registry lines (for the lead; `management/*.json` not edited):
- tasks.json: `DEVICES-ROLLBACK-4XX-2720` - "evidence-devices 4xx rollback test waits for the area screen's catch-up read before the revoke
  (test drift, not a product regression)", status DONE on the branch, evidence `docs/changes/DEVICES-ROLLBACK-4XX-2720.md`.
- test_catalog.json: `evidence-devices.spec.ts` "a 4xx answer rolls the control back" - PC 18.12: PASS on desktop, tablet, phone (fix 1, cmp C);
  runner: NOT_RUN. The unedited form of the test is red on the PC on 2.66-era code too (cmp A): no regression row is needed.
