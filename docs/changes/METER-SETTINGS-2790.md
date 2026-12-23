# METER-SETTINGS-2790 - the time until a meter is not reporting, and how long the data is kept

Row `METER-SETTINGS-2790`, version 2.79. Branch `pilot/METER-SETTINGS-2790` on `pilot/TRAIN-2780`, with `pilot/HISTORY-SIZE-2790` merged (its
`ha_history.meters_estimate` is read here). Migration `0266_meter_own_time.sql`, guarded: the number
follows the order of release, and is written here, in the name of the file and in `db.GUARDED_MIGRATIONS` only. It closes the follow-up `METER-CONTROL-SETTINGS-2790` of `METER-CONTROL-2780.md`.

Built by the recommendation of the two questions of `METER-CONTROL-2780` (1a, 2a), which the owner has not answered yet.

## What changed for the person

| Where | Before | Now |
| --- | --- | --- |
| Settings > Infrastructure > Meter alerts, "Not reporting" | "by the setting of the time without a reading", with no field anywhere | the field "Not reporting after" (60 minutes; 15 to 1440), beside the alert it opens |
| The same row | - | the meters with a time of their own, each opens its time; "A different time for a meter" gives one to another meter |
| The page and the card of a meter, Manage | - | "Reporting time": as all the meters, or its own time (15 minutes to 14 days). Its own time is a line in the facts |
| Settings > Infrastructure > Data retention | four fields; the measurements were kept 90 days and 26 months with no field | also "Measurements, every 5 minutes" and "Hourly summary"; three tiles: in use now, the most it can be when the times are full, free on the disk; what the state history of the installation keeps (a fixed time) |
| A shorter time | was saved at once, and deleted within the hour | the date is next to the field, and a question with the same date comes before it is saved |

Without a change every meter is judged exactly as before: the column is empty for every meter, and the setting keeps its value.

## One time, everywhere

`energy_meters.silent_minutes(row, general)` is the only place that decides: the meter's own time, or `energy.stale_after_minutes`.

| What asks | Where |
| --- | --- |
| the state in the meters list, on the page of a meter and in the counts of the control page | `energy_provider.statuses` |
| the measurements: a value is late, then old | `meter_measurements.of_meters`; each item says its `not_reporting_after_seconds` |
| the alert and its message | `meter_watch.run`, by the same state |
| the bill (its note, `reported_to_end`), the account so far, the check of a formula | `energy_billing.stale_after(conn, meter_id)` |
| the reading clock that is offered to meters connected earlier | `meter_connect.clocks` |

The time changes what is said of a meter. It never changes a reading, a sum or an issued bill (a bill is sealed when it is issued).

A value that is older than 20 minutes is still "late" for a meter with a long time: it is shown with its hour, and never as the value of now.

Water meters have a setting of their own (`water.stale_after_minutes`), and are not in this row.

A backup of 2.78 or older does not know the time of a meter. Restoring it keeps the time each meter has now, as `METER-RESTORE-KEEP-2790` does for the place and the main mark
(`energy_backup.METER_COLUMNS`); a backup of 2.79 brings its own.

## The answers of the server

Additions only.

| Answer | Field |
| --- | --- |
| `GET /energy/meters`, `GET /energy/meters/{id}` | `stale_after_minutes`: the meter's own time, null = as all the meters |
| `PATCH /energy/meters/{id}` (energy.manage, by revision, audited) | `stale_after_minutes`: 15 to 20160, null = as all the meters |
| `GET /energy/measurements` | `not_reporting_after_seconds` in every item |
| `GET, PATCH /energy/settings` | `storage.classes.<kind>.oldest_at`, `storage.disk_free_bytes`, `storage.state_history` (`days`, `sensors`, `rows`, `bytes`) |

`oldest_at` of the bills is the first of three: the daily totals, the electricity bills and the water bills, because one time deletes all of them. An automatic draft
is deleted by the time of the bills and not of the drafts, so it is counted with the bills (`bill_ledger.retention`).

`oldest_at` is read meter by meter through the key of the table. The table is not read whole.

## What a shorter time says

`electricity/retention-logic.ts`: a time deletes when it is shorter than the saved one and the oldest thing of its kind is before the new moment. The moment is the server's:
days and months of 30.44 days back from now, and for the bills the same day some years ago. A bill is deleted by the first of that month, so on the page the date can be up to
a month later than what is deleted at once; it never says less than what is deleted. When the server does not name the oldest, a shorter time counts as one that deletes.

The period of an open draft is kept, as before; the line at the bottom of the page still says so.

The file of the measurements (`measure.db`) is not made smaller after a deletion: it stops growing, and the space serves the next readings. The page says so next to the two times of
that file. The file of the counters (`energy.db`) is rebuilt at night when a fifth of it is free, as before. Giving the space of `measure.db` back to the disk waits for 2.80, with
the rebuild of `HISTORY-SIZE-2790`.

## Not in this row

- The time of the state history (30 days) is a constant for every kind of device. It is shown without a field.
- The times of the water meters' own data.

## Going back to 2.78

The older version ignores the column: a meter with a time of its own is judged by the time of all the meters again. The settings keep their values.

## Checks

| What | Where | Result |
| --- | --- | --- |
| to be filled when they run | | NOT_RUN |

## Register rows

The follow-up row `METER-CONTROL-SETTINGS-2790` of `METER-CONTROL-2780.md` is closed by this one, and is not registered apart.

`management/tasks.json`:

```json
{"id": "METER-SETTINGS-2790", "title": "One time until a meter is not reporting, a time of its own for a meter, and how long the electricity data is kept with what a shorter time deletes", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-CONTROL-2780", "METER-CONTROL-SERVER-2780", "HISTORY-SIZE-2790"], "chapters": [],
 "screens": ["#/system/infra/meter-alerts", "#/system/infra/retention", "#/infra/electricity/control", "#/infra/electricity/meters"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["Without a change every meter is judged as before", "The list, the control page, the measurements, the alert and the bill use one time, and the meter's own time when it has one",
  "A shorter time names the date before which it deletes and asks before it is saved", "The size is estimated by the number of the meters, beside the free space and what the main database keeps"],
 "requirement_ids": ["R-METER-SETTINGS-2790-1"], "test_ids": ["AT-METER-SETTINGS-2790-1", "AT-METER-SETTINGS-2790-2", "AT-METER-SETTINGS-2790-3"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/energy_meters.py", "frontend/src/screens/electricity/settings-retention.ts", "frontend/src/screens/electricity/settings-alerts.ts", "frontend/src/electricity/silent-dialog.ts",
  "docs/user-guide/he/53-meter-control_HE.md", "docs/changes/METER-SETTINGS-2790.md"],
 "evidence": ["docs/design/evidence/METER-SETTINGS-2790/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-METER-SETTINGS-2790-1", "requirement_ids": ["R-METER-SETTINGS-2790-1"], "task_ids": ["METER-SETTINGS-2790"],
  "title": "The time of a meter in every answer, the bill, the oldest of each kind, the migration", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_settings_2790.py"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-SETTINGS-2790.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-METER-SETTINGS-2790-2", "requirement_ids": ["R-METER-SETTINGS-2790-1"], "task_ids": ["METER-SETTINGS-2790"],
  "title": "What a time deletes, the estimate and the words of the times", "kind": "unit", "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-meter-settings-2790.spec.ts --workers=1"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-SETTINGS-2790.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-METER-SETTINGS-2790-3", "requirement_ids": ["R-METER-SETTINGS-2790-1"], "task_ids": ["METER-SETTINGS-2790"],
  "title": "The settings pages: the field beside the alert, a meter with its own time, a shorter time asks first", "kind": "ui", "preconditions": ["A development server for the pages spec; SW_UNIT_PAGES=1"],
  "procedure": ["npx playwright test tests/electricity-meters.spec.ts", "SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meter-settings-pages-2790.spec.ts"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-SETTINGS-2790.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
