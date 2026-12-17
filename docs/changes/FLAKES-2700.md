# FLAKES-2700 - the three tests that passed only on a second try in the 2.67 gate, and the one kept under watch

Branch `pilot/FLAKES-2700` (worktree `C:\cloude\wt-flakes-2700`), cut from `origin/release/2670-all` at `c75a1f33e`. No install, no site or device
contact, no write to a recorder, camera, go2rtc, Home Assistant or WisKey. `management/*.json` is not edited (registry lines at the end).

## State and next step

**State: done and pushed. Nothing is merged; the lead decides what joins a train.** Two of the four items are test-only fixes with a proven cause
(2 backend tests), one has a small product change plus a test hardening (the second-factor sign-in), one is not reproduced and only its test
is hardened (the tickets board). Section 5 lists what was and was not run.

Next step: the lead merges the branch into the next train. Nothing else is waiting on it. If the second-factor spec or the board spec fails again
in a gate, take the failure message first: the spec now prints what the sign-in page said (second-factor) and the settle ceiling is 20 s (board).

## 1. `test_an_origin_not_heard_of_for_too_long_counts_as_unknown` (backend) - a test bug, floating point on the uptime

**Root cause.** `current_origin(now)` is `now - at <= ORIGIN_MAX_AGE_S`, with `at = time.monotonic()` (the machine's uptime in seconds). The test
sat exactly on the limit: `current_origin(at + MAX) == ORIGIN`. In floating point `(at + 600.0) - at` is not exactly `600.0` when the sum crosses a
power of two. Measured: `at = 1048560.41` gives `600.0000000001`, so the origin counts as stale and the assertion fails. 2**20 s is 12.1 days of
uptime, so on a runner that has been up about 12.1 days (and again around 2**19, 2**21 ... s) the test fails for the ten minutes before the crossing
and passes before and after it - exactly "failed once, passed on the retry, product code unchanged". Not a product defect: nobody depends on the
float edge.

**Fix (test only).** The test checks one second inside and one second outside the limit instead of the limit itself. A new parametrized test,
`test_the_freshness_limit_holds_whatever_the_machine_uptime_is`, runs the same check for five uptimes including the failing ones (1048560.41,
1048572.849, 261855.269, 32568.607, 500000.0).

**Proof.** Red: with the old assertion, `current_origin(at + MAX)` returns `None` for `at = 1048560.41` (run by hand against the module,
`bridge_loader`). Green: 20 of 20 runs of the original test and 20 of 20 of the new one, each as its own pytest process, while six busy processes held
the cores (`run_heavy.sh`).

## 2. `test_recordings_by_camera_cache_fresh_and_estimate` (backend) - a test bug, the app's startup work races the test

**Root cause.** The `rec_app` fixture starts the real app (`create_app` + `TestClient`) with `nvr_host` set. Its startup discovery of `nvr.example`
fails, and after it the app runs, in the background: `events_derive.run_once` (it searches the recordings of TODAY through
`recordings.list_matches`, which calls `list_matches_why`, which the fixture replaced with its fake - so a call lands in `calls` with another day's
window) and `storage.warm(force=True)` (a thread that rebuilds the storage report and then REPLACES `storage._cache["report"]`). How long the failing
discovery takes depends on the load, so on a loaded machine these land in the middle of a test. The test puts its own report in `storage._cache` and
counts `rec_app.calls`, so it failed two ways:

* the warm replaced the report: the camera lost its `retention_days` (shown by a probe, below);
* `calls` held one search more than the report made: found in a loaded run of this work, `9 == 2 * 4`, the extra entry a search of track 501 over
  today's day (`2026-12-16T22:00Z .. 2026-12-17T22:00Z`) between the two reports of the test, whose window is `2026-12-07`. The caller is inferred
  (the only code that searches today's recordings through the patched seam is `events_derive`), not caught in the act.

**Fix (test only).** The fixture patches `autosync.run_once`, `events_derive.run_once` and `storage.warm` to nothing before the app starts (these tests
are about the recordings report, not the start-up work), and waits until a warm thread left by an earlier test has ended. A new test,
`test_the_startup_work_never_runs_beside_these_tests`, pins it: none of the three does anything, and `calls` stays empty.

**Proof.** Red (probe, not committed): after the test's injection, `storage.warm(force=True)` - what the startup does late under load - leaves the
cache without the injected retention (assertion `late warm replaced the report` failed). With only the warm-up patched, a loaded series failed once in 20
(`9 == 2 * 4`). Green: 20 of 20 runs of the two tests together (each run its own pytest process) with the cores held busy, then both whole files
once.

## 3. `evidence-arx-second-factor.spec.ts:90` [desktop] - the product path is clean; the spec's 5 s budget was spent on server answers

**Question asked:** did SUPPORT-WINDOW-2670's change of the sign-in code (`boot.ts`, `arx-login.ts`, `local-auth.ts`) introduce a double redirect or a wait
for a request that is not needed?

**Findings.**

* On the fixture (the spec's backend) the local-identity feature is OFF, and `boot.startApp` only does the new lookup (`GET api/v1/me`, "is this a
  support-window installer?") when it is ON. The measured request order of a platform sign-in on the fixture is: `remote-config`, `providers`,
  `login_flow` x2, `token`, `auth/session`, then the shell (`me`, `me/prefs`) - one each, no repeat, no redirect. So the 2.67 code did not slow *this*
  spec's path.
* On a site with the feature ON the new code did add a real wait: every sign-in through the platform's own login (password step, second factor,
  passkey) ended with `startApp()`, which asked `GET api/v1/me` first and mounted the shell only after the answer - a round trip on the critical
  path that can only answer "no" for such a user (a support-window installer is always a local user). **Fixed** (product, small):
  `arx-login.ts` marks those sign-ins (`arx-signed-in` with `detail.platform`) and `boot.ts` mounts the shell at once for them; a local user's sign-in
  still asks first. New spec `unit-arx-platform-signin-2700.spec.ts` (bundles the real `boot.ts`, holds the `me` answer for 4 s): red on the old
  `boot.ts` (the shell did not mount within 2 s), green on the new one; the local-user case is the second test.
* Timing of the fixture's sign-in as measured here (10 runs under six busy processes): the click to `sw-app` took 0.7 - 1.2 s, once 3.6 s. The
  failing gate run took 24 s for the whole test under the full run's load. The spec's own checks after a sign-in were a bare `toBeVisible()` (5 s),
  while the same file already gives every wait for a server answer `ANSWER_MS` (20 s, GATE-RUN3-FIX-2570). It is the same kind of wait.

**Fix (test).** `shellShown(page)`: waits for the shell as a state (`expect.poll`, `ANSWER_MS`) and, if it never comes, fails with what the sign-in
page said (`[data-arx-error]`) instead of a bare "not visible". Used at the three bare waits (first sign-in, the reload after it, the administrator's
sign-in, dana's last sign-in). The form's first wait also gets `ANSWER_MS`, because the form appears after the page's first answer. Assertions are
unchanged. This is a longer budget for a wait on server answers, with the product's path checked and one real wait removed - not a blind increase.

**Proof.** Section 5: 21 runs in a row on fresh backends, with and without load, all passed. The spec was not seen failing here (the original failure was
not reproduced), so this proves the hardened spec is stable, not that the old one failed; the cause stays "the budget was spent on server answers"
from the measured timings and the gate's 24 s run.

## 4. TICKETS-NOSCROLL-FLAKE-2670 (`layout-noscroll-1366.spec.ts:129`, tickets board at 1440x900) - not reproduced; the test's one wait hardened

The note in `STATE_LEAD_2026-12-15.md` (16.12 ~07:05): vertical scroll in the tickets board at 1440x900 in one run of 2.66, passing alone. The owner's
rule: a control screen never scrolls, so a scroll that shows up now and then would be a product defect.

**What was done to find one.** The board pages its cards by measuring (`list-view-base.watchFit` / `tickets-board.measureFit`: the first draw shows
everything once, then the groups are cut into pages that fit the room; a ResizeObserver on the pages box and a measure after every draw). A
screen that has not yet measured would overflow, and the spec waits for it to fit.

* 20 runs of the board case at 1440x900 (and of the long-lists-scroll variant, so 40 tests) with the cores held busy by six processes and two
  workers: 40 passed, every measurement 0.
* A probe (not committed) that samples the overflow of the board every 250 ms for 10 s after the spec's own `open()` returns, in 5 skins, with the
  page's CPU throttled 4x and 10x (3 repeats each, 30 boards): the overflow was 0 at the first sample every time, although `open()` itself took up to 17 s at
  10x. So under heavy load the board is already fitted when the spec starts to measure; no intermittent scroll was found.

**Conclusion: not reproduced, no product defect found.** The one place where load can still make the spec fail is its settle poll, which gave up
after 6 s (`.catch(() => undefined)` then used whatever the last sample was). Hardened (test only): the ceiling is 20 s - the poll ends the moment the
layout fits, so a passing run pays nothing and only a screen that really overflows waits it out - and the fit is measured once more 150 ms later,
the worse of the two counting. Both polls of the file (the 13 screens, and the long-lists-scroll cases). **Open:** if it fails again, take the
printed `bad` line (skin, scheme, the panel's tag) first; it names the element.

## 5. Results (what was actually run)

All through `run_heavy.sh`; "load" = six busy python processes on the 8 cores, started and stopped by the run itself.

| item | what | result |
| --- | --- | --- |
| 1 | `test_an_origin_not_heard_of_for_too_long_counts_as_unknown`, 20 pytest processes, load | 20 passed, 0 failed |
| 1 | `test_the_freshness_limit_holds_whatever_the_machine_uptime_is` (5 cases), 20 processes, load | 20 passed, 0 failed |
| 2 | `test_recordings_by_camera_cache_fresh_and_estimate` + `test_the_startup_work_never_runs_beside_these_tests`, 20 processes, load | 20 passed, 0 failed (before the final fix: 19 passed, 1 failed in 20, the `9 == 2 * 4`) |
| 1, 2 | `test_bridge_cast_policy.py` and `test_recdb_card_2600.py` whole, once each, load | passed, passed |
| 3 | `unit-arx-platform-signin-2700.spec.ts` (2 tests) | new boot.ts: 2 passed, then 20 of 20 (10 repeats); old boot.ts: first test failed, second passed |
| 3 | `evidence-arx-second-factor.spec.ts`, fixture backend, desktop | 21 runs in a row (7 fresh fixture backends x 3 runs): no extra load 21 passed, 0 failed; six busy processes 21 passed, 0 failed (each run about 25-50 s) |
| 4 | `layout-noscroll-1366.spec.ts` tickets board 1440x900 (+ scroll variant), 20 repeats, load, unchanged spec | 40 passed |
| 4 | the same with the hardened spec | 40 passed (20 repeats x 2 tests), six busy processes, two workers |
| - | `tsc --noEmit` (tests config and app config), eslint on the two changed `src/arx` files | all clean (eslint on `boot.ts` and `arx-login.ts`: no findings; `tsc` tests config and app config: no errors; the build ran `tsc` + `vite build` once before the spec edits) |

**NOT_RUN:** the pixel baselines (no UI change), the release gate, the runner (the lead's remote machine was not used: everything ran on the PC through
`run_heavy.sh`). A real-device sign-in with the local-identity feature ON was not run; its only proof is the bundled-boot spec in item 3.

**Lesson recorded while measuring:** one fixture backend serves at most THREE runs of `evidence-arx-second-factor.spec.ts` in an hour: the
administrator's reset of dana's second factor (step 3 of the spec) is rate limited by the product to three users an hour
(`factor_reset_rate_limited`, HTTP 429). A fourth run on the same backend fails at step 3, leaves dana enrolled, and every run after it stops at
step 1 on the code step ("waiting"). So `--repeat-each=20` against one backend proves nothing (it was tried: 2 of 20 passed, and 3 of 20 in a second
try); the 20-in-a-row proof below uses a fresh backend for every three runs. The gate is not affected (one run, and one retry whose `afterEach`
reset is the one allowed reset).

## 6. Files

* `frontend/src/arx/arx-login.ts`, `frontend/src/arx/boot.ts` - the platform sign-in marks itself; the shell is mounted without the lookup.
* `frontend/tests/unit-arx-platform-signin-2700.spec.ts` (new), `frontend/tests/evidence-arx-second-factor.spec.ts`, `frontend/tests/layout-noscroll-1366.spec.ts`.
* `smplwise_vms/backend/tests/test_bridge_cast_policy.py`, `smplwise_vms/backend/tests/test_recdb_card_2600.py`.

## 7. Registry lines for the lead (not edited here)

* FLAKES-2700: done (2 backend test fixes with a proven cause; second-factor sign-in: one small product change + test; board: not reproduced, test hardened).
* TICKETS-NOSCROLL-FLAKE-2670: closed as "not reproduced, no scroll found", test hardened; reopen on the next failure with its `bad` line.
