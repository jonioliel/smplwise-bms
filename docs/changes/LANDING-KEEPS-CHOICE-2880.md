# LANDING-KEEPS-CHOICE-2880 - the start screen does not take the place of a screen that was chosen

Branch `local/LANDING-KEEPS-CHOICE-2871`, over the train of 2.87.1. Found by a spec that failed once in the gate of 2.87 and passed alone
(`evidence-arx-admin-default`). The fault is in 2.86.0 as well.

An address without a screen opens the start screen after the settings were read. Whoever moved to another screen in that time was sent back to the start
screen. `landDefault()` (`shell/sw-app.ts`) looks at the address once more, and lands only while it is still without a screen. The same goes for settings that
cannot be read.

As before: a link to a screen, the start screen of the settings, the checklist of a fresh installation, an account that is only a wall display, a person of the
home screen. Each has a test.

## Runs

- `landing-keeps-choice-2880`, on a tree that joins 36e6cc929f with MAP-NEW-PLAN-2871 (6190d73823), on the server: phone 7, tablet 7, desktop 7 passed. On the
  code of before three of the seven failed on the desktop (PC): they are the proof of the fix. The other four keep what was there.
- Unit, the same tree, on the server: 205 of the 206 specs that touch the shell, the routes, the client or the map, 2110 passed and 2 failed. Both failures came from the
  tests of MAP-NEW-PLAN-2871, not from this branch; they are mended there. `unit-operate-once-2850` was left out (NOT_RUN). `unit-onboarding-2530` passed.
- Types of the product and of the tests, on the train at 16c6424958 with both branches (855b9cd4ab): no error. eslint of the four files on that tree: clean.
- `evidence-arx-admin-default`, which found the fault, asks for the backend with the Arx fixture and was skipped: NOT_RUN.
