# METERS-EASY-CONNECT-2780 - connecting many meters in one action

Row `METERS-EASY-CONNECT-2780`, version 2.78. Branch `pilot/METERS-EASY-CONNECT-2780`, cut from `pilot/PAGE-ACCESS-2770` and
merged with 2.77.0 (`97669d080`). Migration `0261`.

The owner has sites with tens of meters behind one gateway and wants them in the product without adding each by hand. The product now finds
the meters among the devices it already mirrors, proposes a name, a place and whether each is a main meter, shows the reading each gives
now, and connects all of them in one action. The rules follow what a device reports, not who made it. One integration (a gateway with about a
hundred SATEC meters) was read closely and is supported in full.

## What there was

| Question | Before |
| --- | --- |
| 20 meters | one dialog: search, tick, type every name; one request per meter, and when one failed the rest had to be found again |
| more than 50 sensors | the list stopped at 50 rows and scrolled |
| place in the building | none; only the area of the sensor |
| the reading before saving | not shown |
| the counter resets | handled (services/energy_counter.py): a fall to under 10 % or under 1 kWh is a reset |
| the meter is replaced | handled (`/replace`): both counter lives stay |
| no reading for an hour | the gap is closed by the next reading and shown as spread over it; the meter is "not reporting" after 60 minutes |
| Wh or MWh instead of kWh | converted; a unit that changes later pauses the meter. `mWh` was read as MWh (now refused) |
| a transformer ratio | not supported: a meter that counts on the secondary side showed 1/40 or 1/80 of the energy |

## What is new

### Finding (`services/meter_discovery.py`)

Reads the mirror only. A sensor is judged by its device class, state class and unit. A device with a cumulative energy or water counter is a
meter; its other sensors are given roles (power, reactive and apparent power, power factor, voltage, current, frequency, returned energy,
tariffs) and a slot (the whole meter, a phase, between phases). Every proposal has a confidence and a reason code. When the device names each
measurement in its unique id (`...:total:energy_import`, `...:l1:voltage`), the unique id decides, and never the display name.

Meters that share a serial number are separate meters: the identity is the device, not the serial.

### Connecting (`services/meter_connect.py`)

`check` and `connect` apply the same rules, and `connect` applies them again. Each meter has its own savepoint: the meter, its counter life, its
place, its ratio, its measurements and the audit row are saved together or not at all. A counter that is already a meter answers `exists`,
so a repeated call never makes a second one.

| Problem | When |
| --- | --- |
| `exists`, `duplicate_ref` | already a meter; twice in the request |
| `no_reading` | nothing to start from. Can be accepted explicitly (`accept_no_reading`) |
| `reading_changed` | the counter went down since the person saw it |
| `ratio_included` | a ratio was typed for a meter whose readings are already on the primary side |
| `name_taken`, `place_missing`, `source_missing`, `sensor_missing`, `sensor_unsuitable`, `water_off`, `water_denied`, `ratio_not_supported`, `not_saved` | as named |

Warnings (`resets`, `no_device_class`, `power_mismatch`, `no_reading` when accepted) do not stop the save.

The plausibility limit of a new meter (`max_kw`) is set from what the meter shows: at least 100 kW, room for a full transformer secondary, three
times the present power, and at least 1,000 kW for a main meter (it may be connected on a quiet night). The fixed default held every reading of a
feeder above 150 kW.

### The transformer ratio

`energy_meters.ratio` multiplies each reading when it is taken, so everything stored is real energy. It is asked for only when the readings
are not known to be on the primary side. It can be typed as printed (`200/5`). It belongs to the physical meter: it changes with a
replacement (`/replace`, field `ratio`) and not on a running meter, because that would change consumption that was already billed.

**A number a person reads off the face of a meter is raw, and the server multiplies it** (`energy_calibration.primary_wh`), as the sampler does
with every reading it takes. This holds for the final and the start reading of a replacement, an opening reading, a reading by hand and the
reading a calibration is anchored to. `typed_value` keeps what was typed and `value_wh` is the energy. A final reading takes the ratio of the
old meter and a start reading the one of the new meter; a reading of an earlier counter life takes the ratio that life had
(`energy_meter_epochs.ratio`, written when the meter is replaced). The offset of a calibration that is typed directly is a difference in energy
and is not multiplied. When the readings of a new source carry the ratio already, the meter's ratio becomes 1, and a ratio sent with it is
refused (422 `ratio_included`).

With a ratio, the preview of a replacement also has `start` (the start reading as energy, what the source shows now, the energy the first sample
would add) and the warning `start_jump`, which needs `confirm`: the start reading is above what the meter shows, or below it by more than a normal
day's use (with no history: by more than 1 kWh on the face). While the source still shows the final reading of the old meter there is nothing to
compare with. On the screen the two readings of a replacement and the reading by hand say "as shown on the meter", with the energy after the
ratio beside it; the final reading is filled in as the face of the meter shows it.

Without a ratio every answer is the one of 2.77.0: `tests/ratio_story_2780.py` connects, reads, reads by hand, calibrates and replaces one meter;
its answers, readings and counter lives were recorded on the code of 2.77.0 and are compared as they are. Only the fields this row adds
(`ratio`, `main`, `place`) are left out of the comparison.

### A replacement by another source

The measurements and the reading sensor of the old device are deleted and the ones of the new device are connected in the same transaction
(`meter_connect.follow_device`). Before, the old reading sensor stayed, and the counter stopped 20 minutes after that device was last read. A
meter that had no measurements gets none by moving.

### The place, and the connection to a customer (`services/meter_places.py`)

`floor_id` is `floors.id` and `unit_id` is `tenant_units.id`, on electricity and on water meters. A meter with a floor and no unit is a shared
one (a lift, the stairs): a normal state. The one read for other modules:

```python
placed_meters(conn, *, unit_id: str | None = None, floor_id: str | None = None) -> list[PlacedMeter]
# PlacedMeter: medium ('electricity' | 'water'), id, name, status ('active' | 'paused'), floor_id, unit_id (None = shared)
```

`unit_id`: the meters of the unit. `floor_id`: every meter of the floor, of its units and shared. Neither: all placed meters in one read. A
merged unit leads to the one it was merged into, a moved unit to its present floor, a removed unit leaves the floor. It checks no permission:
the caller checks `energy.view`, `water.view` and `tenants.view` before showing anything.

A person without `tenants.view` sees the floor only. When that person saves the same floor again, the unit the screen did not show is kept.

The proposal comes from the words of the meter's name (floor, ground, office, shop, apartment and their like, with a number) against the
floors and units that exist, then from the floor of the device's area. "Main", "feeder" and their like propose a main meter. A proposal is never
saved before the person approves it.

### Main meters

A main meter also measures the meters behind it. `is_main` keeps it out of the totals of the meters page and of the home page when there are
other meters in the same building; alone, it is the total. Bills are not touched: an account's formula names its meters.

The wizard proposes at most one main meter for a building and medium, by name, and none where the building has one already. A name that says main
goes before one that only says feeder, and a meter whose building is not known counts for every building. A feeder that is not proposed is not
offered a floor or a unit either, and it stays in the total until a person marks it.

### Every measurement in one read (`services/meter_measurements.py`)

`GET /api/v1/energy/measurements?meter_ids=a,b` (`energy.view`; no ids = every active and paused meter; up to 500):

```json
{"connected": true, "fresh_for_seconds": 1200, "not_reporting_after_seconds": 3600,
 "items": [{"meter_id": "m1", "name": "Shop 3", "status": "active", "state": "reporting", "main": false,
   "place": {"floor_id": "f1", "floor_name": "Ground", "building_id": "b1", "building_name": "A", "unit_id": "u3", "unit_label": "3", "unit_kind": "shop"},
   "link": {"state": "ok", "power_read_at": "2026-12-22T10:04:30Z", "detail_read_at": "2026-12-22T10:01:00Z"},
   "values": [{"key": "voltage", "slot": "1", "value": 231.4, "unit": "V", "state": "ok", "reason": null, "read_at": "2026-12-22T10:01:00Z", "last_value": null}]}]}
```

- `key`: `power` kW, `reactive_power` kvar, `apparent_power` kVA, `power_factor` (-1..1), `voltage` V, `current` A, `frequency` Hz,
  `energy_import`, `energy_export`, `tariff` kWh. The unit of a key never changes.
- `slot`: null = the whole meter, `1` `2` `3` `n` = a phase, `12` `23` `31` = between phases; for `tariff` its name.
- `state` of a meter: `reporting`, `not_reporting`, `paused`, the values and the calculation of the meters list.
- `state` of a value: `ok`: `value` is a number, and 0 is a real 0. Otherwise `value` is null and `reason` says why. `late` (20 to 60 minutes old, no
  fault) and `stale` (older) also have `last_value`. The 60 minutes are the setting "a meter does not report after"; when it is under 20 minutes
  nothing is ever `late`.
- `reason`: `communication_error`, `serial_mismatch`, `model_mismatch`, `identity_error`, `format_detection_pending`, `waiting`, `read_error`,
  `unavailable`, `never_read`, `late_reading`, `old_reading`, `sensor_removed`, `sensor_disabled`, `export_off`.
- `link.state` is what the meter's own reading sensor says; `none` = it has no such sensor.

Freshness comes from the time the meter was read (power from the power read, everything else from the detail read), never from the time a value
last changed. A meter that was not read for 20 minutes gives no sample, and "not reporting" is counted from its last real reading, on the meters page
and here alike. A meter without a reading sensor of its own, and every meter that was connected before this version, keeps the state it had.
A reading sensor that was disabled or removed says nothing any more: the meter goes on counting by the time of its own updates.
Bills are not touched.

### The reading clock of meters connected earlier

A meter connected before this version does not know the reading sensor of its device, so it can say "reporting" while its measurements are
old. Nothing is changed by itself. `GET /energy/connect` lists these meters in `clocks` (name, last real reading, the state now and the state
after), the first step of the wizard shows them in one line, and `POST /energy/connect/clocks {"meter_ids": [...]}` completes the ones that were
approved. It needs `energy.manage`, writes one `energy.meter.update` audit row per meter (`"via": "connect", "fields": ["reading_clock"]`), and a
repeated call does nothing.

It adds rows to `energy_meter_sensors` only. The registry row, the stored readings, the consumption and the bills stay as they are, and
measurements a person chose are kept. From then on the meter follows the rules above: when its device was not read for 20 minutes no sample is
taken, and the next real reading closes the gap, so the total is the same.

A page that calls this route has to be added to its rule in `page_routes.json` (today: `#/infra/electricity/meters`).

### A read every five minutes

Nothing in the product takes five minutes of silence for a fault. The sampler looks at the mirror every minute and a constant value is a reading;
"not reporting" starts after 60 minutes (a setting); a held jump is settled by the next minute's sample. Tested.

### The screen

The add button of the meters page opens a wizard of three steps inside the page: choose, name and place, check and connect. The lists are split
into pages that fit the window, so nothing scrolls with 3 meters or with 107. Choosing one sensor by hand (the old dialog) is a step aside in the
wizard. The meter card shows the place, the main mark and the ratio, and can change the first two. The tree of the page shows a placed meter under
its floor, by unit or as "shared"; the area of its device stays on the card and in the search. Hebrew and English.

A save of more than 200 meters is sent in several requests; each is complete in itself, and what was already saved is not repeated.

## Limits

- The ratio of a running meter cannot be corrected without a replacement.
- Units are proposed and shown only to a person who may see them (`tenants.view`, the module on); others see floors.
- Water meters need the water module and `water.manage`. The place is stored for them too, and the water pages do not show it yet.
- Consumption starts at the connection; earlier history is not imported.
- The state history of the platform mirror stores every change of every sensor. A gateway of 107 meters has about 2,800 sensors; at one read in five
  minutes that is between about 120 thousand and 800 thousand rows a day. Not changed here.

## Time and load

107 meters with 26 sensors each (2,782 sensors in the mirror), in process, on a loaded workstation:

| Step | Time |
| --- | --- |
| find the meters and propose names and places | 1.06 s |
| check all 107 | 0.26 s |
| save all 107 in one request | 0.80 s |
| every measurement of all 107 | 0.39 s |

On the screen, approving the suggestions of 107 meters at once takes under 0.1 s, because only the rows of the current page are drawn.

## Tests

Written first and committed red, then the code. "PC" is the owner's workstation, "server" the test server.

Passed:

| Files | Commit | Machine | Result |
| --- | --- | --- | --- |
| `test_meters_easy_connect_2780` (81), `test_page_routes_2770` (27) | `57e158cc0` | PC | 108 passed |
| `test_backup`, `test_backup_drill`, `test_core_reliability_2540_backup`, `test_data_rules_2_water_2550`, `test_data_rules_water_2540`, `test_energy_api`, `test_energy_billing_api`, `test_energy_counter`, `test_energy_elecbill77`, `test_energy_integration`, `test_energy_manual_readings` | `57e158cc0` | PC | 142 passed, 1 skipped |
| `unit-meters-connect-2780.spec.ts`, in plain Node without the Playwright runner | after `a2e4aa89e` | PC | 12 passed |
| `test_meters_easy_connect_2780` (81), `test_page_routes_2770` (27), after the merge of 2.77.0 | `37688b78c` | server | 108 passed |
| `test_page_access_2770`, `test_page_access_review_2770`, `test_page_access_sweep_2770` | `ef79195fe` | server | 134 passed, 1 skipped |
| `test_wire_consumption_2450`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_wire_route_coverage_2460` | `37688b78c` | server | 40 passed |
| `test_energy_store`, `test_util_a_electricity_2570` | `37688b78c` | server | 18 passed |
| `test_meters_easy_connect_2780` (83), `test_migration_numbers_2750`, `test_migrations_263_upgrade`, `test_i18n_errors_en_2520`, `test_i18n_runtime_errors_2520` | `6e5f0338c` | server | 106 passed |
| `test_migrations`, `test_migration_numbers_2740`, `test_migration_downgrade_check`, `test_calendar_attendees_2343`, `test_calendar_feed_review_2351` | `6e5f0338c` | server | 77 passed |
| `test_backup`, `test_backup_drill`, `test_core_reliability_2540_backup` | `6e5f0338c` | server | 25 passed |
| `meters-easy-connect-2780.spec.ts` (13), `unit-meters-connect-2780.spec.ts` (12) | `6e5f0338c` | server | 25 passed |
| `evidence-meters-easy-connect-2780.spec.ts` | `ef79195fe` | server | 15 passed |
| `electricity-meters`, `electricity-meter-device-name`, `electricity-meter-rename`, `layout-electricity-meters` | `ef79195fe` | server | 31 passed |
| `electricity-accounts`, `electricity-readings`, `electricity-bills`, `electricity-tou`, `electricity-wizard` | `37688b78c` | server | 59 passed |
| `home-perms-warn-2550`, `home-v3-followup-a` | `37688b78c` | server | 19 passed, 4 skipped |
| the unit specs of the texts, the water, the electricity, the page access and the infrastructure pages | `37688b78c` | server | 177 passed, 1 skipped |
| `tsc` on the sources; `unused-exports.mjs --enforce`; `design_ratchet.py` | `6e5f0338c` and the three exports taken back | server; server; PC | no error; OK; no count above the baseline |
| 76 of the 80 server files the entry check of the branch picks, the others being in the rows above | `d92cfd9be` | server | 1,556 passed, 3 skipped, 1 failed: `test_db_gate::test_a_waiting_writer_...` measured 0.504 s against its limit of 0.5 s on a full machine |

After the review (red: 9 of the first 13 cases of `test_meters_ratio_2780` failed on `d92cfd9be`), on `a584acd42`, all on the server:

| Files | Result |
| --- | --- |
| `test_meters_ratio_2780` | 14 passed (on the PC: 13, before the last case was added) |
| `test_meters_easy_connect_2780` (83), `test_page_routes_2770` (27) | 110 passed |
| `test_energy_manual_readings`, `test_energy_api`, `test_energy_integration` | 38 passed |
| `test_energy_store`, `test_util_a_electricity_2570`; the four wire files; `test_ha_sync_1000` with the two language and contract files | 18, 40 and 17 passed |
| the migration files of the two rows above; the backup files | 106 and 77; 25 passed |
| `meters-easy-connect-2780.spec.ts` (14) and `unit-meters-connect-2780.spec.ts` (13); the evidence | 27; 18 passed |
| the meters screens; the unit specs | 31; 177 passed, 1 skipped |
| `electricity-accounts`, `-readings`, `-bills`, `-tou`, `-wizard` | 58 passed, 1 failed: the loading state of the accounts list, a screen this row does not touch, was over before it was looked at |
| `tsc` on the sources and the tests, `eslint` on the changed files | no error |

The one skipped on the PC is `test_engine_self_check_reports_the_real_engine` (`test_energy_integration`): it needs the package `fpdf`, which this
workstation does not have. It is about the PDF of a bill, not about meters. That run was stopped on purpose after its eleventh file, so it has
no summary line of its own; the numbers are counted from its output.

Before the migration had its final number, a trial merge with `pilot/CUSTOMER-CARD-2780` (never pushed) ran the five migration files on the server:
45 passed, 2 skipped. In that merge `test_page_routes_2770::test_a_page_keeps_every_read_its_own_routes_ask_for` failed on the reads of
`GET /customers/{customer_id}/parts`, a route of the customer card and not of this row.

Two files were red on the first server run because of this row, and `6e5f0338c` fixed both: `test_water_meters_s1` (the gap in the migration
numbers; the rest of its group, with `test_water_alerts_s2`, `test_water_billing_s3`, `test_util_a_water_2570` and `test_fix_fe4_2572_water`: 66 passed)
and `test_i18n_errors_en_2520` (two refusals without English; with `test_ha_sync_1000` and `test_error_contract_inventory_2490`: 16 passed).

NOT_RUN: the full gate, the pixel comparison of all screens, a real browser other than Chromium, and any real site or meter.

## Migration and rollback

`0261_meters_easy_connect.sql` adds columns (with defaults, or empty) and one table; existing meters read exactly as before. The table is part of the backup.

The numbers of the round follow the order in which its rows are released, with no gap (a restore compares the highest number). This row is the
first, so its migration, 0262 on the branch until 22.12, is 0261. It is guarded: a database that ran the branch under the earlier number, or
that recorded 261 for another row's file, gets what is missing at start-up. Such a database keeps 262 recorded.

Rollback: an older version ignores the columns and the table. A meter with a ratio other than 1 would then be read on its secondary scale again:
pause those meters before going back.

## For the merge

- `UNIT-TYPES-2780` gives every unit one name for display (`unit_name` beside `unit_label`; on the screen `i18n/unit-name.ts`). This branch was cut
  before it and names a unit from its kind and label in one place, `frontend/src/electricity/unit-name.ts`. When both are merged, `Reader` in
  `services/meter_places.py` should add `unit_name` to its answers and that file should be replaced by the shared one.
- `METER-CONTROL-2780` calls `GET /energy/measurements` from a new page: add the page to the rule in `page_routes.json`.
- `ELEC-ONE-PLACE-2780` keeps an inventory of what the electricity screens can do (`frontend/tests/helpers/elec-abilities-2780.ts`). The rows
  `EM-11`, `EM-12` and `EM-13` (a sensor chosen by hand) are reached one click later than before: the add button opens the wizard, and
  `[data-connect-manual]` in it opens the same dialog. They need `moved` with that control as `via`. The button is in the first step, while the
  list loads, when nothing was found and when the search failed. Every other row of the meters and of the meter card is where it was.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METERS-EASY-CONNECT-2780`:

* `status`: `REVIEW`
* `branch`: `pilot/METERS-EASY-CONNECT-2780`
* `evidence`: `docs/changes/METERS-EASY-CONNECT-2780.md`, `docs/design/evidence/METERS-EASY-CONNECT-2780/`

`management/test_catalog.json`, row `AT-METERS-EASY-CONNECT-2780-1`:

* title: `Meters are found, checked and connected together; a place, a ratio, a main meter; every measurement with its reading time`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meters_easy_connect_2780.py`, `frontend/tests/unit-meters-connect-2780.spec.ts`,
  `frontend/tests/meters-easy-connect-2780.spec.ts`, `frontend/tests/layout-electricity-meters.spec.ts`
