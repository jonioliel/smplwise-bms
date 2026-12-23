# METER-TOTALS-2790 - the same number on every screen

Row `METER-TOTALS-2790`, version 2.79, the server side. Branch `pilot/METER-TOTALS-2790` on `pilot/METER-RESTORE-KEEP-2790` (`70d5a5986`), with 2.78.0 (`e7b0db713`) and
`pilot/TRAIN-2790` (`b2a9838cf`) merged into it. No migration.
The screens and the mockup are row `ELEC-ONE-PLACE-2790`.

The electricity of a building was added up in several places, each by a rule of its own: the meters page added the units, the control page read the
main meter, the home page added the twelve biggest meters, the monthly report rounded each meter first. So one building could show 290 on one page
and 300 on the next. Now one place on the server computes the sum, and shows both numbers and the difference.

## The contract

Two shapes (`smplwise/wire/energy_totals.py`), the same wherever a sum is shown.

`EnergyTotal`, one period of some meters:

```json total
{"total": 350.0, "of": "main", "main": 300.0, "units": 340.0, "gap": 10.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false}
```

Two buildings: one has a main meter (300) with units behind it (290), the other has no main meter and one shop (50).

| field | what it says |
|---|---|
| `total` | the number a screen shows |
| `of` | `main`: what the main meters measured, the meters no main meter covers, and the units behind a main meter that has no number. `units`: the meters that feed no other, alone. null: nothing is known |
| `main` | the main meters alone; null when one of them is not in `total` |
| `units` | the known ones of the meters that feed no other meter. A board that feeds flats is not one of them |
| `gap` | `total - units`, only when `of` is `main`. It can be below zero (the units measured more than the main meter) |
| `missing` | how many meters that belong in `total` have no number, or, for a main meter, not for the whole of the period: the units are in `total` instead |
| `units_missing` | the same for `units`. What these meters used is inside `gap` |
| `behind` | how many meters in `total` stopped reporting. Their number is in it, up to their last report |
| `late` | (may be left out: false) a main meter was connected after the period began and measured less than the units behind it, so the units are in `total` |

A paused meter is never counted as missing. If it has a number for the period, that number is in the sum.

`EnergyTotals`, the sums of some meters:

```json totals
{"reason": null, "main_ids": ["m1"], "unit_ids": ["m2", "m3"],
 "now": {"total": 20.0, "of": "main", "main": 20.0, "units": 18.5, "gap": 1.5, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "today": {"total": 300.0, "of": "main", "main": 300.0, "units": 290.0, "gap": 10.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "yesterday": {"total": 285.0, "of": "main", "main": 285.0, "units": 276.0, "gap": 9.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "month": {"total": 6100.0, "of": "main", "main": 6100.0, "units": 5890.0, "gap": 210.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "main_silent_since": null}
```

- `now` is the load in kW, null when no meter measures power. The others are kWh.
- Each period stands on its own: `today.of` and `month.of` can differ (a main meter that is silent today and has a number for the month).
- `yesterday` is yesterday until this time of day, of the same meters that made `today`, so the two can be compared.
- `reason`: `no_meters`, or `several_mains`: main meters of one building that the tree does not put above or beside one another. Nobody knows what they
  measured together, so `main` and `gap` are null and `total` has the units of that building. Another building of the site keeps its main meter.
- `main_silent_since` (may be left out: null; ELEC-VIRTUAL-METER-2790): the last report of a main meter that ceased to report, the first to cease when there are
  several. Null when they all report, and when one of them never did. The screens show a dash for a silent main meter, and `total`, the sum of the units, under it as a
  virtual meter.

### Where it is

| request | new | permission and pages |
|---|---|---|
| `GET /energy/control` | `summary.totals`: of the whole site, or the chosen `building`. `power_kw`, `missing`, `today_kwh`, `yesterday_kwh` are the ones in it | as before |
| `GET /energy/totals` | new, below | `energy.view`; home, meters, control |
| the monthly report | `energy.totals`, `energy.prev_totals`; `total_kwh`, `prev_total_kwh` are their `total` | as before |

`GET /energy/totals?building=&area=&from=&to=&by=`

- `area`: a chosen place, by the key the meters page has in its address: `floor:<id>`, `unit:<id>`, `shared:<id>`, the id of an area, `_none`; and by the key of the
  control page: `floor:<id>|<kind>`, with `board`, `shared` or the kind of a unit (`apartment`, `shop`). A meter that feeds
  others is in the sum of a place only when everything it feeds stands there too: the main meter in the electricity room does not measure that room. Where
  nothing else stands, it is shown as what the place has.
- `from`, `to`: ISO UTC instants; without `to`, until now. With them the answer has `range`.
- `by=hour` (at most 10 days) or `by=day` (at most 400 days): `points`, of the same meters that made `range.total`.

```json totals-page
{"reason": null, "main_ids": ["m1"], "unit_ids": ["m2", "m3"],
 "now": {"total": 20.0, "of": "main", "main": 20.0, "units": 18.5, "gap": 1.5, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "today": {"total": 300.0, "of": "main", "main": 300.0, "units": 290.0, "gap": 10.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "yesterday": {"total": 285.0, "of": "main", "main": 285.0, "units": 276.0, "gap": 9.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "month": {"total": 6100.0, "of": "main", "main": 6100.0, "units": 5890.0, "gap": 210.0, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "area": null,
 "range": {"start": "2026-12-21T22:00:00Z", "end": "2026-12-22T12:45:00Z", "total": 300.0, "of": "main", "main": 300.0, "units": 290.0, "gap": 10.0,
           "missing": 0, "units_missing": 0, "behind": 0, "late": false},
 "points": [{"t": "2026-12-21T22:00:00Z", "total": 12.4, "main": 12.4, "units": 12.0, "gap": 0.4, "missing": 0}],
 "areas": [{"id": "unit:u1", "name": null, "floor_id": "f1", "floor_name": "Floor 1", "unit_kind": "apartment", "unit_label": "1", "today": 150.0, "missing": 0},
           {"id": "shared:f1", "name": null, "floor_id": "f1", "floor_name": "Floor 1", "unit_kind": null, "unit_label": null, "today": 140.0, "missing": 0}]}
```

`areas` is what the units of each place used today; together they are `today.units`. A person who may not see the units of a building gets their floor.

## Every place that shows a sum

| place | before | now |
|---|---|---|
| the tiles of the meters page (`frontend/src/api/electricity-meters.ts`, `summarize`) | the units, a main meter left out | `GET /energy/totals` with the chosen building and place (the screen: `ELEC-ONE-PLACE-2790`) |
| the control page (`services/meter_control.py`) | the main meter; no sum when it is silent | `summary.totals`; the older fields are read from it |
| the home page (`frontend/src/home/home-api.ts`, `loadEnergy`) | the twelve biggest meters only | `GET /energy/totals` by the hour and by the day, and `areas` (the screen: `ELEC-ONE-PLACE-2790`) |
| the monthly report, on screen, in the PDF and in the email (`services/building_report.py`, `building_report_layout.py`) | the main meter, from numbers rounded to 0.1 for each meter, without the calibration | the same sums, for the month and the month before |
| the difference of each board on the control page (`MeterGap`) | a board against the meters right under it, now | not changed: it is of one board and not a sum of the building |
| the consumption of an account (`services/energy_consumption.py`), the bills | the formula of the account | not changed: they are of meters and never of a sum |
| the waste report (`services/insights_waste.py`) | each meter against itself | not changed: no sum |

The screens still compute their sums until `ELEC-ONE-PLACE-2790` lands. This row changes what the server answers and prints.

## What changes for a person

1. **A silent main meter.** The control page showed no sum. Now the units behind it stand for it, and it is counted in `missing`. On a site with several
   buildings only its own building changes: the others keep their main meter, so the site is still the sum of its buildings.
2. **Several main meters that nobody placed in the tree.** There was no sum. Now `total` is the sum of the units and `reason` says why there is no main. The report
   does the same, with a sentence.
3. **A meter without a load sensor** is counted in `missing` of the load now. Before it was left out in silence.
4. **The monthly report** has a sentence under the total: what the main meter measured, the units and the difference, and how many meters have no reading. Its numbers
   now include the calibration of a meter, as every screen and the bills do. The total is rounded once, so it can differ from the sum of the rounded column by up to
   0.05 kWh for each meter.
5. **Today and this month on the meters page** go up to the last reading. Before, the quarter hour that runs now was counted in part only, so a meter could show up to
   four minutes of consumption less than it had measured.
6. **A meter that was retired this month** is in the sum of the month on every screen, as it was in the report.

1 and 2 are for the product owner to confirm together with the mockup of `ELEC-ONE-PLACE-2790`. Each is one line in `services/meter_parts.py`
(`SILENT_MAIN_SHOWS_UNITS`, `UNKNOWN_MAINS_SHOW_UNITS`): `False` brings back the empty answer of 2.78, in every place at once.

7. **A main meter that was connected in the middle of the month** measured a part of it. When the units behind it measured more, the units are the sum of that
   month, and `late` says why. From the next month the main meter is the sum.
   The same goes for a main meter that stopped reporting and did not come back: when the units measured more than it did until then, they are the sum, and
   it is counted in `missing`.
8. **A main meter that was replaced by another** (one retired, one connected) is counted with the new one, in the month, in every hour and day of a chart and in
   the month before of the report. A board that was retired while the meters it fed stay is not added: they measured the same all the time.
9. **A board marked as main that feeds no meter**, and stands under another in the tree, is one more unit. Before, what it measured looked like a difference.
10. **A tree that is not finished** never counts twice. A meter marked as main whose own place was not saved, beside another main of its building, makes that building
    `several_mains` also when it is known what the meter feeds. Before, both were added.
11. **Yesterday until this hour** goes by the clock on the wall, also on the two days of the year that have 23 or 25 hours.
12. **A month before with no reading at all** is a dash in the monthly report. It was 0 kWh.

A site whose main meter reports, or that has none, sees the same totals as before (compared below).

## How it is computed

- `services/meter_parts.py` is the rule, without a database. `parts` sorts the meters into the mains at the top, the units behind each of them, and the meters no main
  covers. `total` adds them, one main meter at a time. `same` keeps the meters of one time for another one (yesterday, the points of a chart), so a
  comparison is never the units against a main meter. `within` is the rule of a chosen place. It replaces `meter_tree.tops`.
- A meter is at the top when none of the meters above it is there, not only the nearest: a unit whose board stands in another building is still inside its main.
- `services/meter_totals.py` reads the meters and asks the rule. A retired meter is put back in the tree where it stood, for the time in which it has a number.
- `Scope` moved from `meter_control.py` to `meter_totals.py`, with the meters retired since the first of the month.
- `EnergyProvider.hours` and `EnergyStore.hours` add the quarter hours of a chart in the database. A calibrated meter is added in Python, by its factor.
- `Database._open` closes a connection that failed to open. A damaged `measure.db` stayed open on Windows and could not be put aside.

## Together with METER-READ-SPEED-2790

The branch holds that row (merged from `pilot/TRAIN-2790`). `meter_totals.measured` asks for today, the month and yesterday of all the meters in one
`EnergyProvider.consumption_live_many`, so a page is one read of the consumption, however many meters there are. The control page took yesterday in a read of its own
and takes it from the sums now. `GET /energy/meters` keeps the read of that row, up to `meter_totals.until(now)`.

## Limits

- One request asks for at most 240 hours or 400 days. The points of a chart are of the meters that made the sum of the whole range.
- A tree that nobody saved is not guessed. A board that is not marked as main and is not in the tree is counted as one more unit, as before: the proposals of the
  page say where it probably belongs.
- When a main meter was connected with its history, its sum is compared with the units; when it was connected without, `late` says so until the period is over.

## Rollback

No migration and nothing new is stored. An older version shows its own sums again.

## Time

107 meters with 60 days of readings, on the test server while other jobs ran on it, five calls each, median. "Before" is `pilot/TRAIN-2790` (b2a9838cf), "after"
the merge (03b8d0ae0), in turn and twice, so each cell has two numbers.

| read | before | after |
|---|---|---|
| `GET /energy/meters` | 101 ms, 94 ms | 84 ms, 96 ms |
| `GET /energy/control` | 100 ms, 80 ms | 161 ms, 155 ms |
| the electricity of the monthly report | 95 ms, 157 ms | 202 ms, 155 ms |
| `GET /energy/totals` | | 176 ms, 151 ms |
| `GET /energy/totals`, 8 days by the hour | | 232 ms, 248 ms |
| `GET /energy/totals`, 29 days by the day | | 234 ms, 245 ms |
| `GET /energy/totals`, 60 days without points | | 355 ms, 391 ms |

The control page is slower than before: it reads the month of every meter too now, and computes the sums. Without METER-READ-SPEED-2790 the same reads took 466 ms
(meters), 510 ms (control) and 472 ms (totals).

## Tests

All on the test server unless it says otherwise.

- **On the merge with `pilot/TRAIN-2790`:** 26 files, 645 passed, 0 failed. The row: `test_meter_parts_2790` 42, `test_meter_totals_2790` 33, `test_meter_totals_bills_2790` 2,
  `test_damaged_file_closed_2790` 1. With them the reading speed 14, the control page 35 and 30, the restore 8, the ratio 14, the history 37 and 33, the bills, the monthly
  report, the page routes, and the generated types against `scripts/gen_wire_types.py`.
- **Neighbours, before the merges** (967e7207a): 138 files. 135 passed at once (6 tests in them are skipped). The two of the English texts failed because the copy on the server lacked a file, and passed
  on the merge with 2.78 (17 tests). `test_get_routes_read_conn` was stopped after 371 tests that passed, because it filled the memory of the server; its 38 tests of
  electricity passed in a run of their own, the rest of it is NOT_RUN on this branch.
- **On the workstation (Windows):** `test_damaged_file_closed_2790` 1, `test_meter_control_review_2780` 30, `test_meter_control_server_2780` 35, `test_meter_totals_2790` 31 (before
  the test of the one read was added), `test_meter_totals_bills_2790` 2: all passed.
- **Red first:** the tests of the row against the code before it (3d9668a87): `test_meter_parts_2790`, `test_meter_totals_2790` and `test_meter_totals_bills_2790` cannot be imported, 11 tests of the control page fail.
- **Before against after:** eleven sites (no main, one main, several, a tree, a partial tree, paused and silent meters), the control page, the list and the monthly report
  field by field against b2a9838cf. Nine are the same but for change 12. The other two are the silent main (change 1) and the several mains (change 2).
- **At random:** buildings made at random against their true sum. 450 of them are in `test_meter_parts_2790`; some thousands more ran outside the repository, also with meters that
  were taken out, replaced and connected in the middle.
- NOT_RUN: the full gate, the browser tests, a real site.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METER-TOTALS-2790`:

* `title`: `One place on the server that adds the electricity meters: the same sum, its units, its difference and what is missing, on every screen and in the monthly report`
* `status`: `REVIEW`
* `branch`: `pilot/METER-TOTALS-2790`
* `evidence`: `docs/changes/METER-TOTALS-2790.md`

`management/test_catalog.json`, row `AT-METER-TOTALS-2790-1`:

* title: `The same building has the same sum in GET /energy/totals, on the control page and in the monthly report; a silent, replaced or late main meter; a bill that does not change`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meter_parts_2790.py`, `test_meter_totals_2790.py`, `test_meter_totals_bills_2790.py`, `test_damaged_file_closed_2790.py`
