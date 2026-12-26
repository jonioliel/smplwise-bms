# LAYOUT-BOOT-LIMIT-2820 - a long sweep whose application did not start says so after a minute

Branch `pilot/LAYOUT-BOOT-LIMIT-2820`, base `pilot/TRAIN-2810` (`f2a8a6a7ca`). For 2.82. Tests only.

## What happened

In the full gate of 2.81 (`tr2810r1`, 2026-12-25) `layout-update-screens.spec.ts:68`, classic / light, waited for its whole limit of 30 minutes at its first page: `<sw-app>` was on the
page and stayed empty, so the code of the application had not loaded from the dev server. The log of that server gives no reason, and the cause is not known. The next three schemes of
the same run passed, and the test passed in 1.1 minutes when the gate ran it again. In the gate of 2.80 it took 55 seconds.

The wait was `page.waitForSelector('sw-app')`, which has no limit of its own, in a test that is allowed 30 minutes.

## The change

`appBoots(page)` in `tests/helpers/app-ready.ts` waits a minute at most, and then says that the application did not start, whether `<sw-app>` was empty or missing, and at which address.
It does not open the page again: a start that failed stays a failure.

It takes the place of the wait in 60 places in 48 files: the 33 specs with a limit of five minutes or more that had it, and 15 helpers that such specs may use. Nothing else in them changed.

## What was looked for and left

* 340 test files have such a wait. Most have the usual limit of one minute for the whole test, so they cannot hang for longer.
* Eight waits of the same kind name something inside the application (`sw-app devices-area ...`, `sw-app system-access`) or wait by a function. They can still hang in a long test.
* `appReady()` / `gotoApp()` have no limit of their own, on purpose (FLAKY-SWEEP-2480). Two specs of five minutes or more use them: `evidence-automations-builder` (7) and
  `evidence-calmsg-polish-2331` (5).

## Runs

On the workstation, 2026-12-26, on `1cbbea3f4b` (the preview of the built UI, desktop, one worker):

* Types of the tests: exit 0. eslint of the 49 changed files: exit 0.
* Spec lint of the 33 changed specs: 6 findings (a measurement after a click without a wait for the animation), in 5 of the specs. The base has the same 6, one line higher; this row adds none
  and does not fix them.
* A page whose entry chunk is refused: 1 passed. After 60 seconds it said "the application did not start within 60 s: <sw-app> is on the page and empty". The probe is not in the branch.
* `layout-update-screens`, `layout-material`, `layout-nvr-cameras`, `layout-wiskey-people`, `uxrest-focus`, `evidence-device-cards`: 17 passed, 3 skipped.

NOT_RUN: the other 27 changed specs and the specs that use the 15 helpers; tablet and phone; the dev server, where the hang was seen.
