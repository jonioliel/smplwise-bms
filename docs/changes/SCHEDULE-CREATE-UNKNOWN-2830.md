# SCHEDULE-CREATE-UNKNOWN-2830 - a schedule write whose answer was lost is unknown, read back and never sent twice

- Head: the commit that adds this file, on `local/SCHEDULE-CREATE-UNKNOWN-2830` (from `869db57948`); the tests came first, in `9c1534403c`. The rule is in `docs/architecture/SCHEDULER_API.md` §3.6 and §3.19.
- The commits up to `58f436668d` were read; the reader's findings are answered on top of it, tests first:
  - The screens took "not known" for success. The quick create, the editor and the schedule sheet of the home stay open and say "it is not known whether
    the schedule was set, check the list"; a copy and a restore say the same. The next press is a new request, which the server answers from the list.
  - A second press compares the enabled state too: asked enabled and that schedule is off now, a new one is made; asked disabled and it is on, the
    answer carries the warning `not_disabled`.
  - Several lost requests for the same schedule: none takes a schedule that another one is waiting for, nothing is switched off on a guess, and one that was
    asked for disabled and is on is listed in the review and says so on the schedule itself.
  - A schedule that was only found after a lost answer is not switched off (this changed one test of this branch: it is on, with the warning).
- Verification, PC, 27.12: the new server tests on `58f436668d`: 5 failed, 33 passed. With the fix at `f5ce99add4`: 37 passed, 1 failed; `test_schedules_review.py`: 21 passed, 1 failed. Both failures were in the tests (the list was down before the second press; a stub without the new argument), were corrected and NOT_RUN again. Eight neighbours passed: review2, api, mirror, trash_runs, followup, state, more_actions, nested_2580. `tests/schedule-unknown-2830.spec.ts` (screens): NOT_RUN, on the old code too.
- NOT_RUN: the other schedule and committee suites with the fix, types, eslint, build, test server, full gate, lab. The committee file `test_tenants_committee_schedules_2740.py` was cut by the 10-minute limit of the PC.
- Left: run those; confirm the changed time-out test in `test_schedules_review.py`; a second reading of the new commits; release note and registry rows. A copy has no protection from a second press (as before).
- How the new schedule is recognised: the only new one since the request whose name and content (days, slots, conditions) equal what was sent. Found at once: 201 with the schedule. Otherwise 504 `scheduler_timeout` with `details.outcome: "unknown"`; the same request pressed again: 201 when it is there, 202 `unknown` when it may still arrive.
- How long until it is in the list: with the component's event, at once; when the event was lost, `GET /schedules` reads the component again at most every 30 s for 10 minutes, then the 10-minute pull. After 90 s, a read that worked and does not show it means it was not made, and a new press makes it.
