# GATE-RUN3-FIX-2570 - gate run 3 (release/2570-train @ c3a352e63, targeted): 4 failures in 2 tests

Gate report: `gate_release-2570-train_c3a352e63.md` on the runner (4 failures, 2 tests; backend 4241 passed, 7 flaky).
Both tests passed in gate run 2 (aaadfbb3d, --full, about 14:30-17:50 Israel time). Between aaadfbb3d and c3a352e63 only tests,
the wire baseline and docs changed (GATE-RUN2-FIX-2570), no product code.
No product code changes here either. Both changes are test-only. Each test still asserts the same rule:
a passed guest window is refused with its message and nothing is sent. A wrong TOTP code is refused and the step stays. A spent code
is refused, the next code signs in, and the administrator's reset is audited and lets the user in without a code.

## Table

| failure | cause | change | evidence (PC) |
|---|---|---|---|
| `evidence-fix-mh4-2572.spec.ts:147` MH4-05, desktop / tablet / mobile: `'השעות שבחרתם כבר עברו'` not shown; the sheet showed `משעה13:00 עד שעה00:00` | **test time-bomb**. The guest sheet correctly reads the INSTALLATION clock (`serverNow()`, learned from the answers' `server_time_ms`, FIX-MH4-2572). The test pinned only the browser clock (`page.clock.setFixedTime`, 18:00 Israel). `mockHome()` answered `server_time_ms = Date.now()` of the test process, which is the real time. Run 3 ran at about 21:15 Israel time, so the sheet opened at 22:00 instead of 19:00. Nine steps down gave 13:00, ten steps down from 01:00 clamped at 00:00, and that window has begun but not passed, so it is correctly accepted. Before about 21:00 real time the same steps still gave a passed window, so the test passed by daytime. | `mockHome(page, { now: AT, ... })` with the same instant as the browser clock (`AT` = 2026-11-29T16:00:00Z). New guard assertions check that the sheet opens on 19:00 and 22:00, so a clock that is not pinned fails loudly at the start. | Before: failed in all 3 viewports at 22:47 local, same text as the gate (`14:00 / 00:00`). Proof of the cause: the unchanged test with the Node test clock shifted -8 h (to about 14:50) passed in 3 viewports; at the real time (22:5x) it failed in 3 viewports. After: passed in 3 viewports with the Node clock shifted -8 h, 0 and +6 h (next day, about 04:5x). Whole file, 3 viewports: 16 passed, 17 skipped (skips by design), 0 failed. |
| `evidence-arx-second-factor.spec.ts:64` (fixture lane `arx`), desktop: `[data-arx-error]` "element(s) not found" after the wrong code `000000` (line 108); the retry failed at line 72 (`sw-app` not visible) | **not time of day** (the hypothesis was tested and refuted). (1) The backend refused correctly: the run 3 fixture database (read-only) has `auth.second_factor.failed / second_factor_invalid` for dana, and `auth_totp_failures` has one attempt. (2) The answer was slow. The wrong code was counted at 19:13:42.095 UTC, but its refusal audit row was written only at 19:13:44, about 2 s later inside the same request, under the gate's load. On the PC the wrong code and the replay are both audited within the same second. The UI waited 5 s (the default) for the message. (3) The "failed again alone" retry was not independent: it ran on the same fixture backend, where the first attempt had already enrolled dana, so the retry got the code step instead of the shell at line 72. (4) TOTP step boundaries cannot explain line 108, because `000000` is fixed. The replay and next-step codes stay valid within the server's ±1 step drift. | The code-step assertions wait for the server's answer up to `ANSWER_MS` = 20 s (same assertions). A new `afterEach` runs only after a failed desktop attempt: the administrator removes dana's factor, so a retry starts like the first run. The audit check now counts `auth.second_factor.reset` before and after the reset (+1 exactly), so a reset left by that cleanup can never satisfy it. | The gate failure did not reproduce at the same hour on the PC: 1 run alone and 3 lane rounds (the gate's three `arx` specs, a fresh backend each) all passed at 22:55-23:03. A slow answer reproduces the gate's exact symptom: the unchanged test with the wrong-code answer delayed 6 s (a temporary `page.route`) failed at line 108 with "element(s) not found". The changed test with the same 6 s delay passed. Retry independence: a temporary copy that throws right after enrolment, run with `--retries=1` on one backend, failed both times at the injected throw, not at line 72, so the retry enrolled again. The real spec then passed on that same backend. |
| `evidence-arx-second-factor.spec.ts` step 1 (not a gate failure; it showed on the PC under load) | **test race**. A late shell refresh closed the user menu after the `toPass` block had seen the account level. The click on the second-factor summary then waited for a menu that had closed (`locator.click: Test ended`, old line 83). | The second-factor summary is opened inside the same `toPass` retry, and the retry ends only when its state shows. The menu is reopened, the account level is chosen only when not shown, and the section is opened only when it is closed. The assertions after it are unchanged. | Before: 1 of 5 solo/lane runs of the unchanged spec failed there, and 1 of 2 lane rounds on the loaded PC after the first change. After: see "After the changes" below. |

## Tests run (PC, Windows, Node 24, Playwright from `npm ci`, a local `vite build` of this branch; Python 3.12 venv for the fixture)
- `evidence-fix-mh4-2572.spec.ts -g MH4-05`, desktop/tablet/mobile: before 3 failed; after 3 passed at three test-process clocks (-8 h, 0, +6 h).
- `evidence-fix-mh4-2572.spec.ts` whole file, desktop/tablet/mobile: 16 passed, 17 skipped, 0 failed.
- `arx` lane (`evidence-arx-admin-default`, `evidence-arx-second-factor`, `evidence-local-user-create-2438`), desktop, fresh fixture backend per round: before the change 3 rounds x 5 passed (the gate failure did not reproduce).
- `tsc --noEmit -p tsconfig.tests.json`: clean.
- The proof helpers (clock-shift preload, slow-answer and injected-failure copies of the spec) were temporary and are not committed.

## After the changes (final spec, PC under heavy load from other work: the spec took 43-47 s instead of 15 s)
- `arx` lane, 3 rounds, a fresh fixture backend each (23:24-23:35 local): `evidence-arx-second-factor.spec.ts` passed 3 of 3;
  `evidence-arx-admin-default.spec.ts` passed 3 of 3. `evidence-local-user-create-2438.spec.ts`: 14 of 15 passed; its `:204` failed once
  in the slowest round ("Execution context was destroyed", line 228). That spec is not changed here. It passed in gate runs 2 and 3, and
  it is noted as a load-sensitive test for the lead.
- A 6 s slow answer to the wrong code (temporary route): the unchanged test failed at line 108 ("element(s) not found", the gate's
  symptom). The changed test passed. This proof was run before the step-1 menu change.
- Injected failure after enrolment, `--retries=1`, one backend: the retry enrolled again (both attempts stopped at the injected throw,
  neither at the old line 72), and the real spec then passed on that same backend. This proof was run before the step-1 menu change.

## Not run
- The runner (it is quiet on purpose; the targeted gate re-run is the lead's).
- The second-factor spec on tablet/mobile: it is desktop only by design (`test.skip` and `fixture_specs.json`).

## Note (not changed, the train is frozen)
- The replay check proves the replay guard only while the confirmation code is still inside the ±1 step window, that is, within 30-60 s of enrolment. Under very heavy load the check could pass because the code is too old rather than because it was used. Proposed for 2.58: replay the code that has just signed in.
