# METERS-CONNECT-MIXED-2800 - a device that counts electricity and water, and a device that is not understood

Release 2.80. Base: `pilot/TRAIN-2800`. No migration, no setting, no text, no screen.

## 1. What changed

Connecting meters (METERS-EASY-CONNECT-2780) looks for meters on every device of the mirror and sorts the sensors of each by what they measure.

- **A device with an electricity counter and a water counter** - or two sensors of no device whose names differ only in what they measure - is two meters. Each is listed with its
  own kind, value and unit, and each can be connected. Water is never a measurement of an electricity meter.
- **A device that is not understood** is left out, and the other devices are listed. The log has one line for it, with what went wrong, once for as long as the system runs: these
  lists are read again and again. Its sensors can still be connected one by one.

- **A board whose integration says exactly what its sensors are** is read by that layout also when a helper of another kind sits on the same device and its name comes first.
  Only the meters of the layout are listed then; a counter of another integration on that device, a water counter too, is connected by its sensor.
- **Readings that carry the transformer ratio already** never get a ratio typed over them, also when their device was left out of the list: the integration of the counter says it.

The same reading is used by the check and the connection of a meter, by its measurements, and by the correction of its transformer ratio, so they are covered by the same rule.

## 2. Where

`services/meter_discovery.py`. `_electric_meters` looks at everything but water. `_group` reads each device by itself (`_one`), from the names of its sensors to their order;
`_of_device` takes the layout from whichever sensor has one. `included` answers for a counter whether its readings carry the ratio, and is what the connection of a meter, its
replacement and the correction of its ratio ask (`meter_connect.py`, `meter_ratio_fix.py`).

## 3. The same pattern elsewhere

Every other place that puts sensors together by their device was read: the generators (`generator_core.detect`, the list of candidates), the alarm zones, the power of an outlet
(`devices.py`), the protection of switches. None of them sorts by a table that a kind of sensor may be missing from, and none hands the sensors of one kind to the code of another. The
other sort by the same table, `meter_measurements.of_meters`, takes its keys from the list that is fixed here and from saved measurements, whose kind is checked when they are saved.

## 4. Tests

`tests/test_meters_connect_mixed_2800.py`, eight cases: both kinds on one device and on none, listed and connected; the measurements of a meter
on such a device; a device, and a sensor of no device, that fail in two different steps, three readings of the list, and one line for each in the log; a helper on the device of a known layout, energy and power; a ratio that is refused although the device was left out.

On the workstation, one process: this file, `test_meters_easy_connect_2780.py`, `test_meters_ratio_2780.py`, `test_meters_ratio_2790.py` and `test_gate_always_run.py` - 150 passed, none
failed. The first five cases failed on `1e7831abe`. The full gate and the browser tests did not run (NOT_RUN); no file of the interface changed.

## 5. For the register

`management/tasks.json`:

```json
{"id": "METERS-CONNECT-MIXED-2800", "title": "Connecting meters: a device that counts electricity and water is two meters, and a device that is not understood does not hide the others", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["METERS-EASY-CONNECT-2780"], "chapters": [], "screens": ["#/infra/electricity/meters"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A device with both counters is listed as an electricity meter and a water meter, and each can be connected", "A device that cannot be read is left out with one line in the log, and the others are listed", "A ratio is refused over readings that carry it, also when the device was left out"],
 "requirement_ids": ["R-METERS-CONNECT-MIXED-2800-1"], "test_ids": ["AT-METERS-CONNECT-MIXED-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/meter_discovery.py", "docs/changes/METERS-CONNECT-MIXED-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METERS-CONNECT-MIXED-2800-1", "requirement_ids": ["R-METERS-CONNECT-MIXED-2800-1"], "task_ids": ["METERS-CONNECT-MIXED-2800"],
 "title": "Meters found on a device with electricity and water, and beside a device that is not understood", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_meters_connect_mixed_2800.py smplwise_vms/backend/tests/test_meters_easy_connect_2780.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
