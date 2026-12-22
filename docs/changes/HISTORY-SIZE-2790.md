# HISTORY-SIZE-2790 - the state history keeps the numbers of the electricity meters thinned

Row `HISTORY-SIZE-2790`, version 2.79. Branch `pilot/HISTORY-SIZE-2790` on `pilot/ELEC-METERS-2780` (`a2c54fc31`). No migration, no new setting,
no change of a route or a screen.

## Why

`services/ha_history.record` kept every state change of every entity in `ha_state_history`, in the main database, for 30 days. A three-phase meter
gives about 12 measurements, so 107 meters are 1,284 sensors that change at every reading. Since 2.78 the same measurements are also kept
in a file of their own (`measure.db`, `services/meter_history.py`), so they were stored twice, and the main database goes into every backup, also the
one before an upgrade.

## Measured

`scripts/measure_ha_history.py`: synthetic values, through the real `record`, 12 measurements a meter, kept 30 days. Machine: the test runner (i7-1260P,
15 GB, SSD) under heavy load of other tests, so **the times are upper bounds that vary; rows and bytes do not depend on the load**. About 400,000 readings
were written for each size; the months of "before" are calculated from the measured 204-208 bytes a row (the row and its two indexes), the months of
"after" were really written.

| 30 days | a change every | before: rows | before: size | after: rows | after: size |
|---|---|---|---|---|---|
| 20 meters | 10 s | 62.2 M | 11.8 GB | 0.17 M | 34 MB |
| | 60 s | 10.4 M | 2.0 GB | 0.17 M | 34 MB |
| | 5 min | 2.1 M | 0.39 GB | 0.17 M | 34 MB |
| 107 meters | 10 s | 332.8 M | 64.6 GB | 0.92 M | 181 MB |
| | 60 s | 55.5 M | 10.8 GB | 0.92 M | 181 MB |
| | 5 min | 11.1 M | 2.15 GB | 0.92 M | 181 MB |

**The estimate of 0.7-4.8 GB** for 107 meters holds only when a reading arrives every 2 to 15 minutes. At one a minute it is 10.8 GB, at one every ten
seconds 64.6 GB. The pace is a setting of the gateway, not of this product, so the size had no bound; now it has one.

| the database of 107 meters | before, 5 min | before, 60 s | after, any pace |
|---|---|---|---|
| packed in a backup | 0.24 GB | 1.2 GB | 22 MB |
| copying it (at the 430 MB/s of the quiet moment) | 5 s | 25 s | 1.0 s (measured) |
| packing it (at 42 MB/s) | 51 s | 4.3 min | 4.4 s (measured) |

Writing: 142 us a reading before and 118 us after with 20 meters; the runs with 107 meters (689 and 186 us) differ mostly by the load. Read it as: not slower.
A single state change with its commit took 17-33 ms in both.

**Cleaning what is there** (107 meters, 600,912 old rows of one a minute, 125 MB): 588,072 rows deleted in 17.5 seconds of work, so 16 passes of 30
seconds. 60 write transactions, half of them under 104 ms, the longest 206 ms on the loaded machine. 688 MB were written to the disk for it. By the same pace the
11.1 million rows of a month at a reading every 5 minutes take about two and a half hours in the background (calculated).

**The rebuild of that file**: 0.27 seconds, 115 of 125 MB given back; 0.18 seconds of it can still be given up.

## Who reads `ha_state_history`

Every statement of the server that names the table, and what it needs:

| Reader | Entities | What it needs | After this row |
|---|---|---|---|
| the map at an instant, `routers/anchors.py` -> `state_at` | what stands on the floor (and the switches of its circuits) | the last change before the instant, with its time | a meter sensor on a map: a value at most 5 minutes old, with its time. Everything else: as before |
| the time scrub, `services/timescrub.py` (`snapshot`, `history_range`) | what stands on the floor | the same, and every change of a period | the same. A line of a day has 288 points instead of up to 8,640, so it is not cut into buckets |
| coverage: `ha_history.coverage` in the map, the time scrub and the building report (`history_cover`) | the whole table | the first and the last receipt time | unchanged: the first value and the newest one are always kept |
| the building report and the insights: doors (`insights_doors.py`), lights and air conditioning in empty rooms (`insights_waste.py`), through `insights_common.timeline` | door contacts, locks, exit buttons, presence sensors, lights, climate | every change | unchanged: none of them is a meter |
| a ticket on a device, `services/tickets/store.state_history` | any sensor that has no activity log | the last 24 hours, at most 200 rows | a meter sensor: the whole 24 hours, a value an hour and every outage (it was the last 33 minutes at a change every 10 seconds) |
| the shortened presence history, `prune_presence` | presence sensors | - | unchanged |
| the storage page, `services/db_usage.py` | the table as a whole | its size | shows the smaller table |

No other module reads it. The electricity and water pages, the consumption and the bills read `energy.db`, `measure.db`, `water.db` and the state
mirror (`ha_entities`), never this table. `test_no_bill_reads_the_state_history` proves it: with the table closed by the database itself, the
sampler takes a reading, a bill is drafted and issued, and the meter pages answer.

## What changed

**One rule** (`ha_history.meter_step`): the numbers of a connected meter that was not removed - its counter (`energy_meters.source_ref`) and its measurements
(`energy_meter_sensors`, without the sensor that tells when the meter was read) - are kept as the **last value of every hour**, or of every **five
minutes** when the sensor stands, or once stood, on a map. Every other entity is stored exactly as before, also other numeric sensors: a temperature,
a plug's power, a water meter. A ticket or the map may show any of them, and nothing else keeps their history.

Always kept, so that nothing that is read becomes untrue:

- the first value and the newest one, with their real times;
- every state that is no number (`unavailable`, `unknown`), the last number before it and the first one after it, so an outage has its real length;
- an older change that arrives late is a row of its own and never replaces a newer one.

`record` replaces the newest row of the sensor instead of adding one. So the number of rows is bounded, whatever the pace of the gateway; the
number of writes is not lower than before.

**What was stored before** (`ha_history.thin_meters`, a step of the housekeeping pass): one second of work in every pass of 30 seconds. A part looks at 10,000
rows without a lock and deletes from them in one short write transaction, so everybody who waits gets a turn between two parts. The parts follow the order
in which the rows were stored: a first version went sensor by sensor and touched some 2,000 scattered pages for every 1,000 rows. It ends at exactly the rows
`record` would have kept (a test compares the two on random sequences). It goes on after a restart, and cleans a meter that is connected later. Only rows
of `energy_meter_sensors` are deleted; the old rows of the counters age out by themselves within 30 days.

**The space** (`ha_history.give_back`, `Database.compact`): SQLite keeps deleted pages in the file, so the file is rebuilt once (VACUUM), between 02:00 and
04:00 local time, only when the cleaning is done, at least 64 MB and a quarter of the file are unused, the disk has room, and nobody writes or waits.
Readers go on. Writers wait for the length of the rebuild; when its first part takes more than 3 seconds it is given up and nothing changed: the space
then stays in the file for new rows, one line in the log says so, and it is tried again a week later. Row ids and the order of rows stay.

**For a page that shows the volume:** `ha_history.meters_estimate(conn)` gives the days, the sensors, the rows and the bytes the rule leads to. No route calls
it in this row; the settings page of the meters (`METER-SETTINGS-2790`) may.

## Limits

- **The time of the rebuild on a small computer was not measured.** The limit of 3 seconds is there for it. A site whose remaining data is too large for it
  keeps the file size it has; the file does not grow further.
- A meter that was connected before 2.78 without its measurements has none in `energy_meter_sensors`; its sensors are stored as before until its
  measurements are added on the page.
- A sensor that is placed on a map later has one value an hour for the time before.
- The energy database has its own rebuild (`energy_store.vacuum_if_sparse`) without the time limit. It was not touched.

## Rollback

An older version reads the table as it is and stores every change again. What was deleted does not come back; `measure.db` still has it.

## Tests

All on the test runner, light lane, one process each. No browser test: no screen changed.

| What | Result |
|---|---|
| `tests/test_history_size_2790.py` + `test_janitor.py` on the base code (`a2c54fc31`) - red | 18 passed, 22 failed, 5 errors |
| `tests/test_history_size_2790.py` on `a962afa75` - green | 33 passed |
| `test_ha_history`, `test_janitor`, `test_singletons_registered`, `test_timescrub_295`, `test_ha_state_reconcile_2550`, `test_ha_state_shapes`, `test_tickets_device`, `test_util3_report_2571`, `test_wire_plans_anchors_2450`, `test_sql_boundary_report`, `test_router_sql_ratchet_2620`, `test_wire_ratchet_2480`, `test_docs_config_consistency` | 81 passed |
| `test_insight215_*` (4), `test_insights_hold_2580`, `test_energy_integration`, `test_meter_history_server_2780`, `test_meter_control_server_2780`, `test_meters_easy_connect_2780`, `test_db_gate`, `test_db_lock_storm`, `test_db_pools_closed`, `test_soak_dbgrowth_2412` | 301 passed, 1 skipped (the opt-in stress test) |
| backend lint (ruff F) | 0 findings |

The two neighbour runs were made just before `meters_estimate` (a function nobody calls yet) was added; the rest of the code is the same.

NOT_RUN:

- the lock stress test: `SW_PERF=1 python -m pytest tests/test_db_lock_storm.py`
- the whole backend suite and the release gate;
- the cleaning and the rebuild on a small computer, and on a database of a real site;
- the calculated 2.15 GB of a full month was not written; the largest file that was cleaned is 125 MB.

## Release note (proposal)

- **English:** On a site with many electricity meters the main database, and with it every backup, is much smaller: every measurement of the meters is kept
  only in their own file. What was stored before is cleaned in the background, and the space goes back to the disk at night. Charts and bills do not change.
- **עברית:** באתר עם הרבה מוני חשמל המסד הראשי, ואיתו כל גיבוי, קטן בהרבה: כל מדידות המונים נשמרות רק בקובץ משלהן. מה שכבר נצבר מתנקה ברקע, והמקום חוזר
  לדיסק בלילה. התרשימים והחשבונות לא משתנים.

## Registry lines (for `management/*.json`; this row does not edit them)

```json
{
  "tasks.json": {
    "id": "HISTORY-SIZE-2790",
    "title": "The state history keeps the numbers of the electricity meters thinned; the old rows are cleaned and the space is given back",
    "status": "REVIEW",
    "branch": "pilot/HISTORY-SIZE-2790",
    "evidence": "docs/changes/HISTORY-SIZE-2790.md"
  },
  "test_catalog.json": {
    "id": "AT-HISTORY-SIZE-2790-1",
    "title": "A connected meter keeps one value an hour (five minutes on a map) in the state history; every other entity, every outage, the map, the tickets, the reports and the bills are as before; old rows are cleaned in small parts and the file shrinks at night",
    "status": "NOT_RUN",
    "tests": ["smplwise_vms/backend/tests/test_history_size_2790.py", "smplwise_vms/backend/tests/test_ha_history.py", "smplwise_vms/backend/tests/test_janitor.py"]
  }
}
```
