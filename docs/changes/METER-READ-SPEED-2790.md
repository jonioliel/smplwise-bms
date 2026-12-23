# METER-READ-SPEED-2790 - the consumption of all the meters in one read

Row `METER-READ-SPEED-2790`, version 2.79. Branch `pilot/METER-READ-SPEED-2790` on `pilot/ELEC-METERS-2780` (`062badbec`). No migration, no change in any
answer, no new text.

`GET /energy/meters` (the list, today and the month) and `GET /energy/control` (the building now) took most of their time in the consumption of today, yesterday
and the month. Bills use the same code, so the rule of this row is: every number stays exactly what it was.

## Where the time went

107 meters, 31 days of readings, one request on the test runner, before the change. Each part was timed by itself in five requests (median), so the parts
do not add up exactly, and the runner was busy.

| part | `/energy/control` | `/energy/meters` |
|---|---|---|
| consumption, 214 questions | 622 ms | 1,168 ms |
| of it: opening and closing 214 connections to `energy.db` | 652 ms | 78 ms |
| of it: turning every quarter hour of the month into a local date (is this day held by its daily total only?) | 5 ms | 443 ms |
| of it: adding the quarter hours in Python | 13 ms | 243 ms |
| the statuses of the meters | 13 ms | 16 ms |
| the measurements now (`of_meters`) | 46 ms | - |
| the load of 48 hours (`quarter_hours`) | 90 ms | - |

So the connection was the reason on the control page only. On the list it was the month: about 2,900 rows for each meter, read into Python to be added, and each
turned into a date. One connection alone would not have been enough there.

## What changed

- `EnergyStore.reading()`: `consumption` for as many meters and windows as asked, on one connection and as of one moment. `consumption()` itself is one
  question to it.
- `EnergyStore._from_intervals()`: SQLite adds the quarter hours that lie inside the window (whole numbers, so the sum is exact). The one or two at the edges are
  still read as rows and prorated by time in Python, by the same lines as before. The rounding is the same, once, at the end.
- `EnergyStore._fill_restored_days()`: for each day with a daily total, the database is asked whether the day has a quarter hour of its own.
- `EnergyStore._counter_at()` (an opening reading before the first one that is kept) had a copy of the same read and uses `_from_intervals()` now.
- `EnergyProvider.consumption_live_many()` replaces `consumption_live()`, which has no caller left. The two pages ask once for all their meters.

Not changed: the bill's split by time of use (`consumption_windows`, one read for each meter already), events, readings, statuses, water routes. Water, bills and
`GET /energy/consumption` use the shorter sum too, but still open a connection for each question; they were not measured.

## Measured

Test runner (i7-1260P, 15 GB, SSD), 23.12.2026, very busy (load 25 to 50 on 16 threads). Every version ran in a process of its own on the same invented data, and the requests
took turns in the same minutes, so **the ratios say more than the milliseconds**. The minimum is the closest to a quiet machine. Milliseconds, median / minimum.

| | 2.78 (`45f1c4aff`) | this row | ratio of the medians | ratio of the minimums |
|---|---|---|---|---|
| `/energy/control`, 107 meters, 40 rounds | 718 / 255 | 183 / 114 | 0.26 | 0.45 |
| `/energy/meters`, 107 meters, 40 rounds | 2,814 / 1,761 | 203 / 113 | 0.07 | 0.06 |
| `/energy/control`, 20 meters, 40 rounds | 315 / 36 | 52 / 28 | 0.16 | 0.77 |
| `/energy/meters`, 20 meters, 40 rounds | 479 / 319 | 59 / 28 | 0.12 | 0.09 |

The goal was at least half of the time with 107 meters: reached on both routes, by the median and by the minimum. With 20 meters on a quiet machine the control page
gains about a quarter only; there was little to gain.

**Against 2.77.0** (`97669d080`), the same rows in all three versions (a meter and its one sensor; 2.77 knows no meters behind a gateway), `/energy/meters`:

| | 2.77.0 | 2.78 | this row |
|---|---|---|---|
| 107 meters, 20 rounds | 2,186 / 1,536 | 2,417 / 1,365 | 141 / 97 |
| 20 meters, 30 rounds | 457 / 318 | 455 / 239 | 62 / 37 |

The list was as slow in 2.77 as in 2.78 (median of the pairs: 0.92 with 107 meters, 0.97 with 20).

**A correction.** `METER-CONTROL-SERVER-2780.md` gives 190 ms for `/energy/meters`, and the 394 ms of `/energy/control` stand beside it. With a month of counter readings in
`energy.db` the list takes about ten times that. The 31 days of that measurement were probably the history of the measurements (`measure.db`) and not the
counter readings; its script was not checked. The number to use for 2.78 is the one in the table above.

What is left in `/energy/control` after the change (107 meters): the load of 48 hours 63 ms, the measurements now 50 ms, consumption 12 ms, statuses 12 ms. In
`/energy/meters`: consumption 108 ms, half of it the question about restored days.

A small computer was not measured.

## The same numbers

`tests/test_meter_read_speed_2790.py` holds the computation of 2.78, copied as it was, and compares it with the product:

- fourteen meters: plain, reset, silent for three days, replaced, calibrated, calibrated and replaced, behind a current transformer (ratio 40), connected in the
  middle of the month, restored from a backup with daily totals only, silent since, with a manual reading, a counter that stands still, never reported, retired;
- the days the clock goes back (25.10.2026) and forward (27.3.2026), midnight, the first of a month, and a second before and after each;
- 140 other windows for each meter, on and off the quarter hour, down to one second, also older than the time the quarter hours are kept; the whole answer is
  compared (energy, coverage, source, a refusal);
- four zones whose clock changes near midnight or by half an hour;
- the answers of `/energy/meters`, `/energy/meters/{id}` and `/energy/control`, field by field;
- a draft, the history of an account, and an issued bill with its fingerprint;
- the number of connections of both pages is the same for two meters and for nine.

In the measurement with 20 meters the two versions gave the same `/energy/meters` and `/energy/control`, except `created_at` (each version made its own meters). Against 2.77.0 only
the three fields that are new in 2.78 differ (`main`, `place`, `ratio`).

## Tests

Test runner, 22 and 23.12.2026.

| what | code | result |
|---|---|---|
| `test_meter_read_speed_2790.py` before the change | base (`45f1c4aff`) | 7 passed (the copy of the computation says what the product said), 5 failed: the read of many meters was not there, and a page opened two connections for each meter |
| the same file, 14 tests | the row, merged with `062badbec` | 14 passed |
| electricity, bills of electricity, calibration, replacement, manual readings | the same | 288 passed, 1 skipped |
| water, bills of water, the ledger of bills, wire models of consumption | the same | 162 passed |
| meters of 2.78, monthly report, page access, wire coverage, error texts, scans of the source | the same | 716 passed |
| `scripts/gate/lint_backend.py --strict` | the same | 0 findings |

The first run of the neighbours found a mistake of this row: `_counter_at` still called a helper the old way (`test_fix_cu5_2573.py`). It was fixed, and
`test_the_counter_before_the_first_kept_reading_is_the_same` was added.

On the workstation the first version of the row's tests passed as well (9 of the 9 chosen); that process was stopped by its time limit after it had printed the result.

NOT_RUN: the full suite, the screens (nothing in them changed), a small computer, real meters.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`:

```json
{
  "id": "METER-READ-SPEED-2790",
  "title": "The meters page and the control page read the consumption of all their meters at once",
  "epic": "PERF",
  "phase": "V2",
  "dependencies": ["METER-CONTROL-SERVER-2780"],
  "chapters": [],
  "screens": [],
  "owner_role": "backend",
  "requires_hardware": false,
  "acceptance": ["With 107 meters and a month of readings GET /energy/meters and GET /energy/control take at most half of the time of 2.78, and every consumption and bill is the same"],
  "requirement_ids": ["R-METER-READ-SPEED-2790-1"],
  "test_ids": ["AT-METER-READ-SPEED-2790-1"],
  "status": "REVIEW",
  "blocker": null,
  "priority": "P2",
  "deliverables": ["docs/changes/METER-READ-SPEED-2790.md"],
  "evidence": ["docs/changes/METER-READ-SPEED-2790.md"],
  "owner": null
}
```

`management/test_catalog.json`:

```json
{
  "id": "AT-METER-READ-SPEED-2790-1",
  "requirement_ids": ["R-METER-READ-SPEED-2790-1"],
  "task_ids": ["METER-READ-SPEED-2790"],
  "title": "The consumption of 2.78 and the new one are the same for every kind of meter, on the days the clock changes, at midnight, and in a draft and an issued bill",
  "kind": "unit/integration",
  "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["python -m pytest tests/test_meter_read_speed_2790.py"],
  "expected": "No difference in any number; the two pages open the same number of connections for two meters and for nine",
  "status": "NOT_RUN",
  "notes": "The runs of the branch are in the change document; the release gate is the proof."
}
```
