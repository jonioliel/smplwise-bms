# METER-REPLACE-START-2800 - a meter is replaced with the start reading of the new one

Release 2.80. Base: 2.79.0. No migration.
Rules: `services/energy_calibration.py` (`start_check`, `shows_old_meter`, `shows_new_meter`), shared by electricity and water. Screens: the card of a meter, Replace meter.

The count of a new meter begins at its start reading. Until now the reading could be left out, and then the first number the source sent was taken for it. Right after a
replacement that is often still the number of the old meter. In the dialog the field came filled with 0, also for a meter that did not begin at 0.

## 1. The rule

- **The start reading is required**, in electricity and in water, in the replacement and in its preview.
- **It is compared with what the source shows now**, for every meter (2.78 did it only for a meter behind a current transformer). A start reading above the shown
  number, or one below it by more than an ordinary day's use since the replacement, needs an explicit confirmation. Without a history to judge by: 1 kWh on the face of
  the meter, 100 litres.
- **While the source still shows the old meter there is nothing to compare with.** That is its final reading, or what it may have reached since the last reading the counter
  took. The preview says that the old number still arrives, and no confirmation is asked for.
- **The dialog opens with an empty field.** When the source already shows a number that the old meter cannot have reached, one press takes it. The old meter's number is never
  offered. Right after a replacement the source may still send it, so nothing is offered until the new meter has reported once.
- Nothing changes in meters that were replaced before.
- **Beside METERS-RATIO-2790:** the dialog asks for the start reading and for the ratio of the new meter, and the energy under the start reading follows the typed ratio. After a
  correction of the ratio the counter stays on the scale it began with, so the number of the old meter is looked for on that scale and not by the ratio the meter has now.

## 2. API

- `POST /energy/meters/{id}/replace` and `/replace/preview`, `POST /infra/water/meters/{id}/replace` and `/replace/preview`: without `new_start_reading_kwh` /
  `new_start_reading_l` the answer is 422 `start_reading_required` with the field.
- The preview always has `start`: the start reading, the shown one, what the first sample adds, and `old_meter_shown` (then the shown one is null). In water `start` and the
  warning `start_jump` are new.
- One meter (`GET .../meters/{id}`): `new_meter_kwh` / `new_meter_l`, the number to offer, or null.

## 3. Release notes

- **עברית:** בהחלפת מונה חשמל או מים צריך להזין את קריאת ההתחלה של המונה החדש. אם המונה החדש כבר מדווח, אפשר לקחת את המספר שלו בלחיצה. קריאה רחוקה ממה שהמונה
  מראה דורשת אישור.
- **English:** Replacing an electricity or water meter now requires the start reading of the new meter. If the new meter already reports, one press takes its number. A
  reading far from what the meter shows needs a confirmation.

## 4. Tests

On the test server, all pass: the replacement and its neighbours 130, the routes and the texts 77, the counting of meters with every recorded and made-up meter 402 (2 skipped), water 42;
the types of the app and of the tests; 193 screen tests in three sizes (32 of them skipped by their size). The new tests failed before the rule, and the two about the number that the
source still sends right after a replacement failed before `CursorInfo.typed`.

Changed with intent: `test_energy_api.py` and `test_route_char_consumption_2460.py` replace a meter with a start reading far from what its sensor shows, so they confirm it.
`test_meters_ratio_2780.py` compares every answer with the ones of 2.77: they differ only by `start` and by the number that is offered.

## 5. For the register

`management/tasks.json`:

```json
{"id": "METER-REPLACE-START-2800", "title": "A meter is replaced only with the start reading of the new one", "epic": "OPS",
 "phase": "V2", "dependencies": ["METER-FALSE-READING-2790"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/water"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A replacement without a start reading is refused, in electricity and in water", "A start reading far from what the new meter shows needs an explicit confirmation", "The number of the old meter is never offered as the start reading of the new one"],
 "requirement_ids": ["R-METER-REPLACE-START-2800-1"], "test_ids": ["AT-METER-REPLACE-START-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/energy_calibration.py", "smplwise_vms/backend/smplwise/routers/energy_meters.py", "smplwise_vms/backend/smplwise/routers/water.py", "frontend/src/electricity/meter-card.ts", "frontend/src/water/meter-card.ts", "docs/changes/METER-REPLACE-START-2800.md"],
 "evidence": ["docs/design/evidence/METER-REPLACE-START-2800"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-REPLACE-START-2800-1", "requirement_ids": ["R-METER-REPLACE-START-2800-1"], "task_ids": ["METER-REPLACE-START-2800"],
 "title": "The start reading of a replaced meter: required, compared with what the source shows, the old meter's number, and the number that is offered", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_meter_replace_start_2800.py smplwise_vms/backend/tests/test_meters_ratio_2780.py smplwise_vms/backend/tests/test_util3_replace_2571.py smplwise_vms/backend/tests/test_meter_oracle_2790.py", "npx playwright test tests/unit-fix-util3-2571-ui.spec.ts tests/meter-replace-start-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
