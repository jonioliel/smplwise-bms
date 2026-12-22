# METER-CONTROL-SERVER-2780 - the server of the meter control page

Row `METER-CONTROL-SERVER-2780`, version 2.78. Branch `pilot/METER-CONTROL-SERVER-2780` on `pilot/METERS-EASY-CONNECT-2780`. Migration `0264`.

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
- The name of a customer is sent only to a person with `energy.bills` or `energy.manage`. Everyone else gets `customer: null` and
  `customers_visible: false`.
- A meter that was removed is in no answer.
- An installation without meters, without measurements or without a tree gets a valid, empty answer with a `reason`.

### `GET /energy/meter-tree`

`parent_id` is the meter that feeds this one; null = it is fed from outside, or nobody placed it yet (`placed: false`). When the stored parent was removed,
the parent of the parent stands here, so the meters under it are never lost. `suggested_parent_id` is a proposal: it is never saved
by itself and never used in a calculation. `suggestion` says what it rests on: `only_main` (one main meter in the building), `main_name` (a board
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
it feeds none or has no value now. `alerts` = the kinds that stand on the meter; the alerts themselves are in the answer's `alerts`.

`summary.source`: `main` = the total is read from the main meter (or from several main meters that nothing feeds); `meters` = there is no one main meter,
so it is the sum of the meters that nothing feeds. `power_kw` is null when a main meter has no value now (`power_reason: "not_reporting"`) and when nothing
measures power (`"no_power"`). In a sum of meters, `missing` says how many have no value now.

```json control
{"now": "2026-12-22T12:36:20Z", "connected": true, "reason": null,
 "tree": {"configured": true, "revision": 3, "not_placed": 1},
 "limits": {"voltage_nominal": 230, "voltage_pct": 10, "voltage_low": 207.0, "voltage_high": 253.0, "spread_pct": 40, "spread_min_a": 5, "pf_min": 0.92,
            "pf_min_kva": 2, "gap_pct": 5, "gap_min_kw": 1, "start_after_minutes": 10, "end_after_minutes": 10, "silent_after_minutes": 60},
 "customers_visible": true,
 "summary": {"source": "main", "meter_ids": ["m-main"], "power_kw": 186.4, "power_reason": null, "power_read_at": "2026-12-22T12:36:12Z", "missing": 0,
             "yesterday_kw": 178.2, "peak_kw": 212.9, "peak_at": "2026-12-22T09:15:00Z", "today_kwh": 1911.4, "yesterday_kwh": 1874.0,
             "meters": {"total": 107, "reporting": 104, "not_reporting": 2, "paused": 1},
             "alerts": {"silent": 2, "voltage": 1, "spread": 0, "pf": 1, "gap": 1, "never": 6}},
 "meters": [
   {"meter_id": "m-main", "name": "Main meter", "role": "main", "parent_id": null, "placed": true, "feeds": 1, "model": "PM335", "address": 1,
    "customer": null, "accounts": [], "yesterday_kwh": 1874.0,
    "gap": {"own_kw": 186.4, "sum_kw": 171.0, "gap_kw": 15.4, "gap_pct": 8.3, "missing": 1, "count": 7}, "alerts": ["gap"]},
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
 "customers_visible": true,
 "summary": {"source": null, "meter_ids": [], "power_kw": null, "power_reason": "no_power", "power_read_at": null, "missing": 0, "yesterday_kw": null,
             "peak_kw": null, "peak_at": null, "today_kwh": null, "yesterday_kwh": null,
             "meters": {"total": 0, "reporting": 0, "not_reporting": 0, "paused": 0},
             "alerts": {"silent": 0, "voltage": 0, "spread": 0, "pf": 0, "gap": 0, "never": 0}},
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
 "counts": {"silent": 2, "voltage": 1, "spread": 0, "pf": 1, "gap": 1, "never": 6}, "next_before": null}
```

| Kind | When it begins |
| --- | --- |
| `silent` | the meter is `not_reporting` (the setting "a meter does not report after"); it began at the last reading |
| `voltage` | a phase outside nominal ± percent; the phase that is furthest off |
| `spread` | a phase current further than the percent from the mean of the three, when a phase carries at least the least current |
| `pf` | the power factor, by its size, under the limit, when the load is at least the least apparent power |
| `gap` | the load of a meter against the sum of the meters it feeds, in either direction, when the load is at least the least power |
| `never` | the counter is 0 and no power flows, on a meter that answers: a check of the wiring, not a fault of today |

A reading that is late or old decides nothing: it neither begins an alert nor ends one. When a meter stops reporting, its other alerts end with `silent`,
because nobody knows any more.

### New settings (`GET / PATCH /energy/settings`)

| Key | Default | Range | Who may change |
| --- | --- | --- | --- |
| `energy.measure_detail_days` | see "Measured" | 1..366 | system.configure |
| `energy.measure_summary_months` | see "Measured" | 1..120 | system.configure |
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
