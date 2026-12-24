# METER-LIMIT-FIELD-2800 - the limit of a meter has a field

Row `METER-LIMIT-FIELD-2800`, version 2.80. Branch `pilot/METER-LIMIT-FIELD-2800` on 2.79.0. Electricity and water. No migration.

The limit says the most a meter can measure. A reading above it waits for the next one. Until now only the interface of the server could set it: a meter has 100 kW, or what
the connection wizard found, and nobody could see or change it.

| Where | Before | Now |
|---|---|---|
| The page and the card of a meter, the facts | - | "Power limit" in kW; for water "Flow limit" in L/h |
| The same, Manage | - | "Power limit" / "Flow limit" opens a dialog with one number |
| A meter behind a transformer | - | The dialog says how much the transformer can carry, and one press takes that number |
| The audit trail | "the limit was changed" | what it was and what it is now |

The number of the transformer is the rule the server uses when a meter is connected (`services/meter_connect.power_limit`): the ratio times 5 A on the secondary side, three
phases, 230 V, rounded up to tens. A ratio of 40 (200/5) gives 140 kW. A transformer with a secondary of 1 A is not known apart, and the number is five times too high there. It is
an offer only, and nothing is changed until a person saves.

The connection wizard has no field. It sets the limit by itself, by the same rule and by three times the power the meter shows, never under 100 kW.

A change holds from the next reading. What was counted, and a bill that was issued, do not change. The dialog says so before anything is saved.

Three mistakes that the dialog does not let through:

- **A number in another unit.** Ten times the limit that is stored or more, or a tenth of it or less, is said with how many times it is, and the first press (or Enter) asks
  "Save 0.69 kW?". Only the second one saves.
- **A decimal comma.** A comma is between thousands where one can be, as the screens show numbers (`1,000`, `1,125` = 1125), and otherwise a decimal point: `0,125` is an
  eighth. It was read as 125.
- **Two people.** A limit that somebody else saved since the meter was opened is said, and is replaced only when the person saves again. Another change of the meter, as
  its name, is kept and nobody is asked.

Enter on the number that is stored already saves nothing.

**A dialog is about the meter that is on the card.** Every dialog closes when the card, or the page of a meter, goes to another meter, and none is open until that one is here. What
was typed or confirmed in it is never saved for another meter. What the server answers about one meter (what a replacement would do, an error, a removal) is not shown on another one.
The dialog that removes a meter says its name. It is one rule for electricity and water (`electricity/meter-card-base.ts`).

Rules: `electricity/meter-limit.ts`. Screen: `electricity/limit-dialog.ts`, used by `electricity/meter-card.ts` and `water/meter-card.ts`. The answers of the server are the same.
In the audit trail `energy.meter.update` and `infra.water.meter.update` have `limit_from` and `limit_to`.

## What is not here

- An offer by the highest power that was measured, the alert "the limit is probably too low" and a button from it to this dialog: with `METER-LEVEL-MEMORY-2800`.

## Tests

`tests/test_meter_limit_field_2800.py`, `frontend/tests/unit-meter-limit-2800.spec.ts`, `frontend/tests/unit-meter-limit-pages-2800.spec.ts`,
`frontend/tests/meter-card-other-meter-2800.spec.ts` (these two against the development server).

On the test server: `meter-card-other-meter-2800.spec.ts` has 14 tests. 6 of them (a dialog that is open when the card goes to another meter) fail on `da16a57ab` and pass since
`85137eee7`; the other 8 (the page of a meter while the next one is on its way, and an answer that arrives late) fail on `85137eee7` and pass now. With them the other specs of the card
(`meters-ratio-2790`, `meter-place-empty-2790`, `electricity-meters`, `electricity-meter-rename`, `electricity-readings`): 153 passed in all. The unit and the page specs of the limit, and
the ones of the page of a meter and of the two cards (`unit-meter-settings-pages-2790`, `unit-meters-a11y-extreme-2790`, `unit-meter-control-pages-2780`, `unit-fix-fe4-2572-ui`,
`unit-fix-util3-2571-ui`): 36 passed. The type checks of the source and of the tests and the lint: no error. **Not run:** the full gate.

## Register rows

`management/tasks.json`:

```json
{"id": "METER-LIMIT-FIELD-2800", "title": "The limit of a meter has a field, with what its transformer can carry", "epic": "UX",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": ["#/infra/electricity/control", "#/infra/electricity/meters", "#/infra/water/meters"],
 "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["The limit of an electricity meter and of a water meter is seen and set from the page of the meter", "A meter behind a transformer is offered what the transformer can carry",
  "The audit trail says the old number and the new one"],
 "requirement_ids": ["R-METER-LIMIT-FIELD-2800-1"], "test_ids": ["AT-METER-LIMIT-FIELD-2800-1"], "status": "IN_PROGRESS", "blocker": null, "priority": "P2",
 "deliverables": ["frontend/src/electricity/limit-dialog.ts", "frontend/src/electricity/meter-limit.ts", "docs/changes/METER-LIMIT-FIELD-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-LIMIT-FIELD-2800-1", "requirement_ids": ["R-METER-LIMIT-FIELD-2800-1"], "task_ids": ["METER-LIMIT-FIELD-2800"],
 "title": "The limit of a meter: the field, the offer of the transformer, the range, the permission and the audit trail", "kind": "integration", "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -q tests/test_meter_limit_field_2800.py", "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-meter-limit-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "The branch run is in the report of the row.", "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
