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

**The rule does not make an ordinary write longer** (`--states 3000`: one state of a meter, from asking for the lock to the end of the commit; before and after in
turns, in one process, on two databases of the same 199,020 old rows, so both meet the same load; test runner, real fsync, load 34 to 23, waiting for the disk 1%):

| 3,000 writes each | half under | 99% under | longest | mean | rows added |
|---|---|---|---|---|---|
| before | 22.9 ms | 54 ms | 229 ms | 24.04 ms | 3,000 |
| after | 23.1 ms | 50 ms | 282 ms | 23.96 ms | 1,284 |

Correction of 23.12 (HISTORY-DELETE-2800): the script opened the database without the connection pool of the app, so these times contain opening the file (about 22 ms),
and so do the waits "next to it" below. Measured again with the pool, 3,000 writes each, 107 meters, waiting for the disk 17 to 19%: before 0.8 ms in half of them,
mean 3.77, longest 2,081; after 1.0 ms, mean 3.02, longest 1,958. A second run at 35 to 51%: 1.1 ms and mean 11.37 before, 1.2 ms and 10.04 after. The conclusion
stands: the rule costs 0.1 to 0.2 ms a write and saves more than that on average. The times the deletion holds the lock do not contain the opening.

**The deletion after 30 days** (`prune_db`, one transaction in every pass of 30 seconds, in every published version; this row does not change it). `--aged`, 107 meters,
test runner, real fsync, load 20 to 24, waiting for the disk 0.4 to 3%, one state of the feed written all the time next to it:

| rows that are too old in one pass | when that happens | holds the write lock: half under / longest | longest write next to it (alone) |
|---|---|---|---|
| 1,284 | every pass, 107 meters read once in 30 seconds | 53 / 135 ms | 157 ms (145) |
| 6,420 | 107 meters at one a minute, after the add-on was off for 5 minutes | 246 / 525 ms | 594 ms (236) |
| 100,152 | the same, after 78 minutes off (or 6.5 hours at one in 5 minutes) | 4.6 s (longest of 2) | 4.9 s (0.3) |

So it is an existing weakness of the same kind, for a large pass only: the lock is held about 46 microseconds a row, and a writer gives up after 10 seconds. By this
pace that takes some 220,000 rows in one pass (calculated): 107 meters at one a minute after about 3 hours off, or at one in 5 minutes after 14 hours. It then
happens once, in the first pass after the start. A normal pass, and a restart of a few minutes, do not come near it. The rule of this row removes the cause for the
meters 30 days after the update. The short transactions of the 2.80 cleaning fit this deletion too.

On a busy disk (load 25 to 31, waiting for the disk 83% of the time at the start of the run and 12% when the deletion began) the pass of 1,284 rows held the lock
0.9 seconds in half of 10 passes, 1.13 at most; a pass of 6,420 rows 1.55 and 2.71 (waiting for the disk 4%). Nobody was refused. In the same run an ordinary write of the version before took 36 ms in half of 600 and 22.3
seconds at most: on such a disk any write may meet the limit of 10 seconds, with or without this row.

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

**What was stored before** stays as it is and is deleted when it is 30 days old, as in every version (`ha_history.prune_db`). The first version of this row also
cleaned the old rows in the background (`thin_meters`) and rebuilt the file at night (`Database.compact`). Both were taken out of 2.79:

- the cleaning held the write lock too long on a busy disk: half of its transactions more than 11.4 seconds and the longest 28.6 (test runner, load 31,
  somebody waiting for the disk 55% of the time), 1.07 and 1.49 seconds on the workstation; another writer gets an error after 10 seconds. The 0.2 seconds
  this document gave before were wrong: they did not include the commit, where SQLite copies the pages into the file (the checkpoint) and waits for the disk;
- the time of the rebuild on a full-size file was not proven.

Both are 2.80, the cleaning with short transactions and its checkpoint between them. **The file does not shrink:** SQLite keeps the pages of deleted rows for
the rows to come. On a site that already stored a lot the file and its backups stay as large as they are; the freed space is used for the next readings.

**For a page that shows the volume:** `ha_history.meters_estimate(conn)` gives the days, the sensors, the rows and the bytes the rule leads to. No route calls
it in this row; the settings page of the meters (`METER-SETTINGS-2790`) may.

## Limits

- A meter that was connected before 2.78 without its measurements has none in `energy_meter_sensors`; its sensors are stored as before until its
  measurements are added on the page.
- A sensor that is placed on a map later has one value an hour for the time before.
- The file of a site that already stored a lot does not get smaller, and its old rows take up to 30 days to go.

## Rollback

An older version reads the table as it is and stores every change again. What was not stored does not come back; `measure.db` has it.

## Tests

All on the test runner, light lane, one process each. No browser test: no screen changed.

| What | Result |
|---|---|
| on the base code (`a2c54fc31`): the first version of `tests/test_history_size_2790.py` + `test_janitor.py` - red | 18 passed, 22 failed, 5 errors |
| **what 2.79 has** (this commit on `3d3e698f8`): `test_history_size_2790`, `test_ha_history`, `test_janitor`, `test_singletons_registered`, `test_timescrub_295`, `test_ha_state_reconcile_2550`, `test_ha_state_shapes`, `test_tickets_device`, `test_util3_report_2571`, `test_wire_plans_anchors_2450`, `test_sql_boundary_report`, `test_router_sql_ratchet_2620`, `test_wire_ratchet_2480`, `test_docs_config_consistency` | 100 passed |
| the same: `test_insight215_*` (4), `test_insights_hold_2580`, `test_energy_integration`, `test_meter_history_server_2780`, `test_meter_control_server_2780`, `test_meters_easy_connect_2780`, `test_meter_restore_keep_2790`, `test_db_gate`, `test_db_lock_storm`, `test_db_pools_closed`, `test_db_conn_pool`, `test_soak_dbgrowth_2412` | 337 passed, 1 skipped (the opt-in stress test) |

Backend lint (`scripts/gate/lint_backend.py`): exit 0.

NOT_RUN:

- the lock stress test: `SW_PERF=1 python -m pytest tests/test_db_lock_storm.py`
- the whole backend suite and the release gate;
- anything on a small computer, and on a database of a real site;
- the calculated 2.15 GB of a full month was not written.

## Release note (proposal)

- **English:** Duplicate readings of the electricity meters are no longer stored: the main database keeps one value an hour of each measurement (every five
  minutes when the sensor is on a map), and the whole history stays in the files of the meters. What was stored before the update is deleted after 30 days, as before.
  Charts and bills do not change.
- **עברית:** קריאות כפולות של מונים לא נשמרות יותר: במסד הראשי נשמר ערך אחד לשעה מכל מדידה (כל חמש דקות אם החיישן במפה), וההיסטוריה המלאה נשארת בקבצים של המונים. מה שנשמר
  לפני העדכון נמחק אחרי 30 יום, כמו קודם. התרשימים והחשבונות לא משתנים.

## Registry lines (for `management/*.json`; this row does not edit them)

```json
{
  "tasks.json": {
    "id": "HISTORY-SIZE-2790",
    "title": "The state history keeps the numbers of the electricity meters thinned",
    "status": "REVIEW",
    "branch": "pilot/HISTORY-SIZE-2790",
    "evidence": "docs/changes/HISTORY-SIZE-2790.md"
  },
  "test_catalog.json": {
    "id": "AT-HISTORY-SIZE-2790-1",
    "title": "A connected meter keeps one value an hour (five minutes on a map) in the state history; every other entity, every outage, the map, the tickets, the reports and the bills are as before; what was stored before stays until it is 30 days old",
    "status": "NOT_RUN",
    "tests": ["smplwise_vms/backend/tests/test_history_size_2790.py", "smplwise_vms/backend/tests/test_ha_history.py"]
  }
}
```
