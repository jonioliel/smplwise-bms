# SCHEDULE-CREATE-UNKNOWN-2830 - a schedule write whose answer was lost is unknown, read back and never sent twice

- Head: the commit that adds this file, on `local/SCHEDULE-CREATE-UNKNOWN-2830` (from `869db57948`); the tests came first, in `9c1534403c`. The rule is in `docs/architecture/SCHEDULER_API.md` §3.6 and §3.19.
- Verification: `tests/test_schedule_unknown_2830.py` on the previous code: 31 failed, 2 passed. With the fix: NOT_RUN. Neighbouring schedule and committee suites, static checks, test server, full gate, lab: NOT_RUN.
- Left: run those, one file at a time; confirm the changed time-out test in `test_schedules_review.py`; rebase over the final 2.82; review by a second reader; release note and registry rows.
- How the new schedule is recognised: the only new one since the request whose name and content (days, slots, conditions) equal what was sent. Found at once: 201 with the schedule. Otherwise 504 `scheduler_timeout` with `details.outcome: "unknown"`; the same request pressed again: 201 when it is there, 202 `unknown` when it may still arrive.
- How long until it is in the list: with the component's event, at once; when the event was lost, `GET /schedules` reads the component again at most every 30 s for 10 minutes, then the 10-minute pull. After 90 s, a read that worked and does not show it means it was not made, and a new press makes it.
