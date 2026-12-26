# METER-CONTROL-SERVER-2780 - the server of the meter control page

Row `METER-CONTROL-SERVER-2780`, version 2.78. Branch `pilot/METER-CONTROL-SERVER-2780` on `pilot/METERS-EASY-CONNECT-2780`. Migration `0262`.

The meter control page (`METER-CONTROL-2780`) shows every electricity meter live, a diagram of what feeds what, a comparison, alerts and
charts. This row gives it what the server did not have: which meter feeds which, the history of power, voltage, current and power factor, alerts
that know when they began, and the reads of the page. Nothing is written to a meter, to its gateway or to the infrastructure. Bills,
readings and consumption are not touched.

## The contract

Models: `smplwise/wire/energy_control.py`; TypeScript: `frontend/src/api/generated/wire-consumption.ts`. After the first commit the contract changes
only by additions. All paths are below `/api/v1`. The examples below are checked against the models by the tests of this row.

| Method | Path | Permission | What it answers |
| --- | --- | --- | --- |
| GET | `/energy/meter-tree` | energy.view | which meter feeds which, with a proposal for the meters nobody placed |
| PUT | `/energy/meter-tree` | energy.manage | saves the whole tree at once, answers the same as the read |
| GET | `/energy/control?building=` | energy.view | the building now, what each meter feeds and whose it is, the alerts that stand |
| GET | `/energy/control/lines?hours=24\|48&building=` | energy.view | the load of every meter by quarter hour |
| GET | `/energy/control/history?meter_ids=a,b&key=&slots=&range=` | energy.view | one measurement of up to four meters |
| GET | `/energy/control/alerts?state=&kind=&meter_id=&building=&limit=&before=` | energy.view | the alerts with their beginning and end |
| GET, PATCH | `/energy/settings` | as today, by key | the limits of the alerts and how long the history is kept (new keys) |
| GET, PUT | `/notify/policies/meters.<kind>` | as today | whether an alert of this kind is also sent, to whom and how (off by default) |

The page still reads the list, today and the month from `GET /energy/meters`, and the values now from `GET /energy/measurements`. They are not repeated
here.

### Rules for every answer

- A value nobody read is `null`, never 0. A fresh 0 is 0.
- `building` narrows as in `GET /energy/meters` (the building filter of a site with several buildings), and then the answer carries
  `building_filter`. On a site with one building the parameter does nothing and the key is absent.
- The name of a customer is sent to everyone with `energy.view` (from 2.82, `OPERATOR-CUSTOMER-NAMES-2820`). While the setting `energy.viewer_names` limits it, a person
  without `energy.bills` and `energy.manage` gets the number of the customer in its place, and `customers_visible: false`.
- From 2.81.2 the numbers of the diagram with all the meters (`below`) are sent to whoever may open the page of meter control. A person whose page is closed
  (page permissions) and who reads this answer from another page gets `below: null` and `whole_tree: false`; the rest of the answer is the same for both.
- A meter that was removed is in no answer.
- An installation without meters, without measurements or without a tree gets a valid, empty answer with a `reason`.

### `GET /energy/meter-tree`

`parent_id` is the meter that feeds this one; null = it is fed from outside, or nobody placed it yet (`placed: false`). When the stored parent was removed,
the parent of the parent stands here, so the meters under it are never lost. `suggested_parent_id` is a proposal: it is never saved
by itself and never used in a calculation. `suggestion` says what it rests on: `only_main` (one main meter; not when it is in another building, when another
meter stands at the top of the tree in the building, or when it measures less than the meters it would feed: METER-TREE-ONLY-MAIN-2800), `main_name` (a board
under the meter whose name says it is the main one), `unit_kind` (a shop and the shops' board), `floor`, `shared`.

```json meter-tree
{"revision": 3, "configured": true, "editable": true, "reason": null, "items": [
  {"meter_id": "m-main", "name": "Main meter", "status": "active", "main": true, "place": null, "parent_id": null, "placed": true,
   "suggested_parent_id": null, "suggestion": null},
  {"meter_id": "m-shops", "name": "Shops board", "status": "active", "main": true, "place": null, "parent_id": "m-main", "placed": true,
   "suggested_parent_id": "m-main", "suggestion": "main_name"},
  {"meter_id": "m-shop3", "name": "Shop 3", "status": "active", "main": false,
   "place": {"floor_id": "f0", "floor_name": "Ground", "building_id": "b1", "building_name": "A", "unit_id": "u3", "unit_label": "3", "unit_kind": "shop"},
   "parent_id": null, "placed": false, "suggested_parent_id": "m-shops", "suggestion": "unit_kind"}]}
```

### `PUT /energy/meter-tree`

```json meter-tree-body
{"revision": 3, "items": [{"meter_id": "m-main", "parent_id": null}, {"meter_id": "m-shops", "parent_id": "m-main"}, {"meter_id": "m-shop3", "parent_id": "m-shops"}]}
```

A meter that is not named keeps what it has, so a meter that was connected while the screen was open does not stop the save. The tree is checked
as a whole after the change. Answers: 200 with the tree; 409 `revision_conflict` (`details.current_revision`); 422 `tree_self`
(`details.meter_ids`), `tree_cycle` (`details.meter_ids`, the meters of the circle), `tree_meter_missing` (`details.meter_ids`), `validation`. One audit row,
`energy.meter_tree.update`, with the number of the meters that moved.

### `GET /energy/control`

`role`: `main` = the top of the building; `board` = feeds other meters; `unit` = stands in a unit; `shared` = the rest. `address` = the address of the
meter on its gateway, when it says one. `yesterday_kwh` = yesterday until this hour. `gap` = the load of a meter against the meters it feeds, null when
it feeds none or has no value now. From 2.81.2 (`METERS-DIAGRAM-ALL-2830`) a meter under it that has no value stands for the meters under that one, and is
`missing` only when not all of them are known; `below` = the meter as the one above it counts it: `load_kw`, its own load or - `worked` - the sum of the
meters under it; and how many of the meters under it, on every level, are `measured` (a paused one is not). Null when it feeds none. `alerts` = the kinds that stand on the meter; the alerts themselves are in the answer's `alerts`.

`summary.source`: `main` = the total is read from the main meter (or from several main meters that nothing feeds); `meters` = there is no one main meter,
so it is the sum of the meters that nothing feeds; it may hold the main meter of one building and the meters of another that has none. `power_kw` is null when
a main meter in it has no value now (`power_reason: "not_reporting"`), also in such a sum, and when nothing measures power (`"no_power"`). In a sum of meters, `missing` says how many have no value now. `"several_mains"` (added 22.12, after the review): more than one
meter of a building is marked as main and the tree does not say how they stand to one another. Then `source` and every number of the building are null,
`meter_ids` is empty, and the page asks for the tree. The meters themselves are answered as always.

```json control
{"now": "2026-12-22T12:36:20Z", "connected": true, "reason": null,
 "tree": {"configured": true, "revision": 3, "not_placed": 1},
 "limits": {"voltage_nominal": 230, "voltage_pct": 10, "voltage_low": 207.0, "voltage_high": 253.0, "spread_pct": 40, "spread_min_a": 5, "pf_min": 0.92,
            "pf_min_kva": 2, "gap_pct": 5, "gap_min_kw": 1, "start_after_minutes": 10, "end_after_minutes": 10, "silent_after_minutes": 60},
 "customers_visible": true, "whole_tree": true,
 "summary": {"source": "main", "meter_ids": ["m-main"], "power_kw": 186.4, "power_reason": null, "power_read_at": "2026-12-22T12:36:12Z", "missing": 0,
             "yesterday_kw": 178.2, "peak_kw": 212.9, "peak_at": "2026-12-22T09:15:00Z", "today_kwh": 1911.4, "yesterday_kwh": 1874.0,
             "totals": {"reason": null, "main_ids": ["m-main"], "unit_ids": ["m-shop3"],
               "now": {"total": 186.4, "of": "main", "main": 186.4, "units": 171.0, "gap": 15.4, "missing": 0, "units_missing": 1, "behind": 0, "late": false},
               "today": {"total": 1911.4, "of": "main", "main": 1911.4, "units": 1840.2, "gap": 71.2, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
               "yesterday": {"total": 1874.0, "of": "main", "main": 1874.0, "units": 1806.5, "gap": 67.5, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
               "month": {"total": 39120.5, "of": "main", "main": 39120.5, "units": 38011.0, "gap": 1109.5, "missing": 0, "units_missing": 0, "behind": 0, "late": false}},
             "meters": {"total": 107, "reporting": 104, "not_reporting": 2, "paused": 1},
             "alerts": {"silent": 2, "voltage": 1, "spread": 0, "pf": 1, "gap": 1, "never": 6, "limit": 0}},
 "meters": [
   {"meter_id": "m-main", "name": "Main meter", "role": "main", "parent_id": null, "placed": true, "feeds": 1, "model": "PM335", "address": 1,
    "customer": null, "accounts": [], "yesterday_kwh": 1874.0,
    "gap": {"own_kw": 186.4, "sum_kw": 171.0, "gap_kw": 15.4, "gap_pct": 8.3, "missing": 1, "count": 7}, "alerts": ["gap"],
    "below": {"load_kw": 186.4, "worked": false, "measured": 38, "count": 41}},
   {"meter_id": "m-shop3", "name": "Shop 3", "role": "unit", "parent_id": "m-shops", "placed": true, "feeds": 0, "model": "BFM136", "address": 14,
    "customer": {"id": "c-3", "name": "Example bakery"}, "accounts": [{"id": "a-3", "name": "Shop 3"}], "yesterday_kwh": 21.7, "gap": null,
    "alerts": ["voltage"]}],
 "alerts": [
   {"id": "al-1", "meter_id": "m-shop3", "meter_name": "Shop 3", "kind": "voltage", "slot": "3", "value": 204.6, "limit": 207.0, "missing": 0,
    "started_at": "2026-12-22T11:58:00Z", "ended_at": null, "end_reason": null}]}
```

No meters:

```json control
{"now": "2026-12-22T12:36:20Z", "connected": true, "reason": "no_meters",
 "tree": {"configured": false, "revision": 0, "not_placed": 0},
 "limits": {"voltage_nominal": 230, "voltage_pct": 10, "voltage_low": 207.0, "voltage_high": 253.0, "spread_pct": 40, "spread_min_a": 5, "pf_min": 0.92,
            "pf_min_kva": 2, "gap_pct": 5, "gap_min_kw": 1, "start_after_minutes": 10, "end_after_minutes": 10, "silent_after_minutes": 60},
 "customers_visible": true, "whole_tree": true,
 "summary": {"source": null, "meter_ids": [], "power_kw": null, "power_reason": "no_power", "power_read_at": null, "missing": 0, "yesterday_kw": null,
             "peak_kw": null, "peak_at": null, "today_kwh": null, "yesterday_kwh": null,
             "totals": {"reason": "no_meters", "main_ids": [], "unit_ids": [], "now": null,
               "today": {"total": null, "of": null, "main": null, "units": null, "gap": null, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
               "yesterday": {"total": null, "of": null, "main": null, "units": null, "gap": null, "missing": 0, "units_missing": 0, "behind": 0, "late": false},
               "month": {"total": null, "of": null, "main": null, "units": null, "gap": null, "missing": 0, "units_missing": 0, "behind": 0, "late": false}},
             "meters": {"total": 0, "reporting": 0, "not_reporting": 0, "paused": 0},
             "alerts": {"silent": 0, "voltage": 0, "spread": 0, "pf": 0, "gap": 0, "never": 0, "limit": 0}},
 "meters": [], "alerts": []}
```

### `GET /energy/control/lines`

`values[i]` is the mean power of the quarter hour that begins at `start + i * step_seconds` (epoch seconds). With `hours=48` the first half is yesterday's line.
Every meter has the same number of values, so a page can add the lines of a floor or a board.

```json lines
{"start": 1797859800, "step_seconds": 900, "unit": "kW", "reason": null, "items": [
  {"meter_id": "m-main", "values": [120.4, 118.9, null, 119.7]},
  {"meter_id": "m-shop3", "values": [0.0, 0.0, 1.42, 1.51]}]}
```

### `GET /energy/control/history`

`key`: `power`, `voltage`, `current`, `power_factor`. `slots`: a list of phases (`1,2,3`; `n` for the neutral current); without it, the whole meter. For voltage
and current of a three-phase meter ask for the phases. `range`: `hour`, `day`, `week`, `month`, up to now; or `from` and `to` (ISO UTC), and then the
step follows the length.

| Length | Step | Read from |
| --- | --- | --- |
| up to 3 hours | the readings themselves (`step_seconds: null`), each at the time it was read | full detail |
| up to 2 days | 15 minutes | full detail (older than its time: the hours) |
| up to 10 days | 1 hour | hours |
| up to 45 days | 6 hours | hours |
| longer | 1 day | hours |

A gap is written as a point with `v: null`: a step in which nothing was read, or, between readings, more than 20 minutes without one. `lo` and `hi` are the least and
the greatest reading of the step. The power factor is given by its size.

```json history
{"key": "voltage", "unit": "V", "start": 1797856200, "end": 1797942600, "step_seconds": 900, "kept_from": 1790166600, "items": [
  {"meter_id": "m-shop3", "slot": "1", "t": [1797856200, 1797857100, 1797858000], "v": [231.2, null, 230.8], "lo": [230.9, null, 230.1],
   "hi": [231.6, null, 231.4], "min": {"t": 1797858000, "v": 230.1}, "max": {"t": 1797856200, "v": 231.6}, "mean": 231.0, "reason": null},
  {"meter_id": "m-shop4", "slot": "1", "t": [], "v": [], "lo": null, "hi": null, "min": null, "max": null, "mean": null, "reason": "not_measured"}]}
```

### `GET /energy/control/alerts`

`state`: `open` (default), `ended`, `all`. The newest first; `before` takes `next_before` of the page before. `counts` are the alerts that stand now, whatever was
asked.

```json alerts
{"items": [
  {"id": "al-1", "meter_id": "m-shop3", "meter_name": "Shop 3", "kind": "voltage", "slot": "3", "value": 204.6, "limit": 207.0, "missing": 0,
   "started_at": "2026-12-22T11:58:00Z", "ended_at": null, "end_reason": null},
  {"id": "al-0", "meter_id": "m-main", "meter_name": "Main meter", "kind": "gap", "slot": null, "value": 9.1, "limit": 5.0, "missing": 1,
   "started_at": "2026-12-21T20:40:00Z", "ended_at": "2026-12-21T22:05:00Z", "end_reason": "back_to_normal"}],
 "counts": {"silent": 2, "voltage": 1, "spread": 0, "pf": 1, "gap": 1, "never": 6, "limit": 0}, "next_before": null}
```

| Kind | When it begins |
| --- | --- |
| `silent` | the meter is `not_reporting` (the setting "a meter does not report after"); it began at the last reading |
| `voltage` | a phase outside nominal ± percent; the phase that is furthest off |
| `spread` | a phase current further than the percent from the mean of the three, when a phase carries at least the least current |
| `pf` | the power factor, by its size, under the limit, when the load is at least the least apparent power |
| `gap` | the load of a meter against the sum of the meters it feeds, in either direction, when the load is at least the least power. From 2.81.2 a silent meter under it stands for the meters under that one |
| `never` | the counter is 0 and no power flows, on a meter that answers: a check of the wiring, not a fault of today |

A reading that is late or old decides nothing: it neither begins an alert nor ends one. When a meter stops reporting, its other alerts end with `silent`,
because nobody knows any more.

### New settings (`GET / PATCH /energy/settings`)

| Key | Default | Range | Who may change |
| --- | --- | --- | --- |
| `energy.measure_detail_days` | 90 | 1..366 | system.configure |
| `energy.measure_summary_months` | 26 | 1..120 | system.configure |
| `energy.alert_voltage_nominal` (V) | 230 | 100..500 | energy.manage |
| `energy.alert_voltage_pct` | 10 | 1..30 | energy.manage |
| `energy.alert_spread_pct` | 40 | 5..200 | energy.manage |
| `energy.alert_spread_min_a` | 5 | 0..1000 | energy.manage |
| `energy.alert_pf_min_pct` | 92 | 50..100 | energy.manage |
| `energy.alert_pf_min_kva` | 2 | 0..1000 | energy.manage |
| `energy.alert_gap_pct` | 5 | 1..100 | energy.manage |
| `energy.alert_gap_min_kw` | 1 | 0..1000 | energy.manage |
| `energy.alert_start_minutes`, `energy.alert_end_minutes` | 10 | 0..120 | energy.manage |
| `energy.alert_keep_months` | 12 | 1..120 | energy.manage |

`storage` of the same answer gains `measure_db_bytes`, `classes.measure_detail`, `classes.measure_summary`, `estimate.measure_detail_bytes` and
`estimate.measure_summary_bytes`; `estimate.total_bytes` includes them.

### Messages

Six notification sources: `meters.silent`, `meters.voltage`, `meters.spread`, `meters.pf`, `meters.gap`, `meters.never`. All are **off** until somebody turns
one on, in the notification settings or from the electricity settings (`GET / PUT /notify/policies/meters.<kind>`, open to `#/system/infra` already). The page shows
the alerts always. Only a person with `energy.view` can get one, whoever is chosen.

### Pages

`#/infra/electricity/control` is a new page of `page_catalogue.json` (after the meters, `energy.view`, installation only). The menu entry itself is in
`METER-CONTROL-2780`; `unit-page-catalogue-2770.spec.ts` passes when both are merged.

## How it works

- **The look.** Every five minutes, in the thread that already samples the counters and after the counters of that minute are stored, every active
  meter is read once from the state mirror. A failure there is logged and never costs a counter reading.
- **History.** `measure.db`, a file of its own beside `energy.db`, with its own migrations (`migrations_measure/`). A reading is stored once, at the
  time the meter was read. A value that is missing, late or old is not stored: no 0 and no copy of the last one. When an hour is over its
  least, mean and greatest become one row. The file is made at the first reading, so an installation without meters has none.
- **Alerts.** `energy_meter_alerts` in the main database. An alert begins at the first reading out of the limits, once that lasted
  `energy.alert_start_minutes` between readings, and ends at the first good one, once that lasted `energy.alert_end_minutes`. After a restart the count begins
  again; alerts that stand go on standing.
- **The building.** One main meter, or the meters at the top of the saved tree, give the load of the building. With neither, it is the sum of all the
  meters. A board is never added to the meter that feeds it. A meter that feeds others is in the tree also when nobody placed the meter itself. Several
  meters marked as main in one building that the tree says nothing of give no sum (`power_reason: "several_mains"`), and so does one beside a main that is
  in the tree: nobody knows which feeds which. Mains of different buildings, by the unit or the floor chosen for them, are added.
- **A site of several buildings.** The meters of a building without a main meter are added to the main meter of another building. A meter with no building counts
  as behind the main. While it is not known in which building a main meter is (no floor, and the tree puts nothing with a floor under it), it may feed them all,
  so nothing is added to it.
- **The monthly report of the building** sums by the same rule (`meter_tree.tops`; since METER-TOTALS-2790 `services/meter_parts.py`): the main meter and the meters behind it are not added together. Without a
  mark and without a tree the report is what it was, to the last field. A month from the main meter is not compared with a month without it.
- **A damaged `measure.db`** stops nothing: it is renamed to `measure.db.damaged-<time>`, said once in the log, and a new history begins. It is never deleted;
  with three of them beside it no new one is begun and there are no charts until somebody removes some. The pages, the alerts, the hourly cleaning and the
  backup go on in every case.
- **The proposal** of the tree is computed on every read from the main marks, the names and the places. It is never stored and used in no number.

## Measured

107 three-phase meters read every five minutes, each with the 14 measurements such a meter usually gives (the power and the power factor of the whole
meter; the power, voltage, current and power factor of each phase), through the code of the product (`services/meter_history.py`), synthetic values.
Machine: the test runner (i7-1260P, 15 GB, SSD), while other tests ran on it. A small computer was not measured; times there will be longer, the volume and
the number of writes are the same.

| | one day | 31 days | 90 days |
|---|---|---|---|
| readings kept | 30,816 | 955,296 | 2,773,440 |
| bytes for each reading / for each hour of a meter | 58.9 / 168.1 | 57.8 / 155.6 | 57.8 / 155.3 |
| size of `measure.db` | 2.5 MB | 75.8 MB | 219.5 MB |
| written to the disk in a day (bytes, writes) | 31.7 MB, 16,855 | 76.2 MB, 34,783 | 79.1 MB, 35,969 |
| storing one look at all the meters: readings + hours, mean | 2.0 + 1.5 ms | 2.4 + 2.2 ms | 2.7 + 3.0 ms |
| the slowest look | 15 ms | 850 ms | 4.9 s |
| history of an hour, 4 meters, 3 phases | 5 ms | 5 ms | 6 ms |
| history of a day | 17 ms | 19 ms | 20 ms |
| history of a week | - | 10 ms | 17 ms |
| history of a month | - | 104 ms | 111 ms |
| lines of 24 / 48 hours, all the meters | 43 / 28 ms | 53 / 77 ms | 43 / 85 ms |
| deleting one day that is past its time | 52 ms | 74 ms | 104 ms |

The history of a week and of a month over a single day of data says nothing and is left out. A meter that gives all 21 measurements takes 70 and 195 bytes.

The routes, with 31 days of history (median of five requests): `/energy/control` 394 ms, `/lines` 95 ms for 24 hours and 157 ms for 48, `/history` of one
measurement of four meters 40 ms (hour), 50 ms (day), 47 ms (week), 67 ms (month), 133 ms for the voltage of three phases in a month, `/alerts` 16 ms,
`/meter-tree` 24 ms. For comparison, what exists today: `/energy/meters` 190 ms, `/energy/measurements` 129 ms. One whole look (reading the mirror, storing,
judging the alerts) takes 91 ms every five minutes.

**The defaults that follow:** 90 days of readings are about 160 MB and 26 months of hours about 315 MB, so 107 meters end at about half a gigabyte, and 20 meters
at about 90 MB. `storage.estimate` of `GET /energy/settings` gives the estimate for the meters of the installation, rounded up. No settings page shows it yet, and none has a field for how long the history is kept or for the time of "not reporting"; both are the follow-up row METER-CONTROL-SETTINGS-2790 in `METER-CONTROL-2780.md`. About 80 MB a day are written, spread over the day.

**The order of the rows on the disk** was chosen by measuring too (one day of readings, without the hours, on a busy computer): with the readings of one meter
together a day costs 210.7 MB in 92,210 writes, with the readings of one moment together 10.1 MB in 4,424 writes, at the same size.

## Migration and rollback

- `0262_meter_control.sql` (main database): two new tables, nothing else is changed. The numbers follow the order of release: `0261` is
  `METERS-EASY-CONNECT-2780`, and the rows that come later take the next ones. It was `0264` on the branch until 22.12. It is guarded
  (`db.GUARDED_MIGRATIONS`): a database that ran the branch under the earlier number, or that recorded 262 for another file, starts with both tables.
- `migrations_measure/M001_core.sql`: the new file `measure.db`. `scripts/migration_downgrade_check.py` and `scripts/gate/gate2_select.py` know the folder.
- Rollback: an older version ignores both tables, the file and the settings. The history stops growing and is not deleted; `measure.db` can be removed
  by hand while the add-on is stopped. After going forward again the time between is a gap in the charts, and a bill is the same in all three.
- As with every version, an archive of this one is refused by an older version. An archive of an older version, restored over this one,
  removes the tree, the alerts, the measurements and the places of the meters with the meters it replaces; `METER-RESTORE-KEEP-2790` (2.79) keeps them.

## Tests

Row, 22.12.2026, test runner: 141 tests passed, 0 failed (`test_meter_control_server_2780.py` 35, `test_meter_history_server_2780.py` 37,
`test_meter_alerts_server_2780.py` 30, `test_meter_control_upgrade_2780.py` 9, `test_meter_control_review_2780.py` 30). The meters in them are simulated; nothing was run against real meters or an
installed add-on.

After the corrections of the independent review (a damaged history, the tree that is not complete, several mains, the monthly report, the beginning of an alert that
could not be written): 57 files of the electricity, the bills, the backup, the databases, the migrations, the translations, the monthly report and the wire
models, 939 tests on the runner: 934 passed, 5 skipped, 0 failed.

After the last correction (a site of several buildings), 23.12.2026: 36 files of the meters, the electricity, the bills, the reports and the wire models, 1,653 tests
on the runner: 1,652 passed, 1 skipped, 0 failed. The page of a site of one building is identical to the one before that correction, to the last field, in 11 cases
(with and without a main, places, a whole tree and a part of one, several mains, a paused meter, a main that is silent).

Before them, with the neighbours (electricity, bills, notifications, translations, backup, migrations, page access, wire models, water, health): 128 files, 2,478 tests, the
last run of each file. 2,471 passed, 5 were skipped or are expected failures, 2 failed for the place they ran in:

| file | on the runner | in a full checkout (workstation) |
|---|---|---|
| `test_no_ip_literals.py` | failed: the copy there is no git repository | passed |
| `test_release_check.py` | failed: the copy there has no built UI | the sequence of the migrations is right; one test fails because `www` is older than the sources, as on every branch that changes the screens. The release build closes it |

The electricity, bills, notifications and wire files ran before the migration got its final number; the migrations, the backup, the page access, the refusal texts
and the row itself ran after it. `scripts/migration_downgrade_check.py --from v2.77.0`: PASS. `scripts/gen_wire_types.py --check`: no difference.

**The same bill before and after.** A bill that was issued, its fingerprint and its stored rows are identical after there is a tree, a history, an alert and a
deletion by age, and so are the counter readings. A new draft of the same period differs in one field, the random id every new draft gets.

NOT_RUN: the full suite, `tsc`, the screens, a small computer, real meters.

## For the merge

- The menu entry, `TAB_SECTIONS` and the page are in `METER-CONTROL-2780`.
- The migration needs `0261` of `METERS-EASY-CONNECT-2780` before it; the sequence has no gap.
- `tests/fixtures/bill_ledger_b_sql_golden.json` got the six new rows of `notify_policies` (a new source adds its row to the seed); no statement of a bill changed.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METER-CONTROL-SERVER-2780`:

* `title`: `The server of the meter control page: the tree of the meters, the history of the measurements, alerts with limits`
* `status`: `REVIEW`
* `branch`: `pilot/METER-CONTROL-SERVER-2780`
* `evidence`: `docs/changes/METER-CONTROL-SERVER-2780.md`

`management/test_catalog.json`, row `AT-METER-CONTROL-SERVER-2780-1`:

* title: `Which meter feeds which; the history of power, voltage, current and power factor; alerts that begin and end; the same bill before and after`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meter_control_server_2780.py`, `test_meter_history_server_2780.py`, `test_meter_alerts_server_2780.py`,
  `test_meter_control_upgrade_2780.py`
