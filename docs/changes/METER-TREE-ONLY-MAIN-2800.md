# METER-TREE-ONLY-MAIN-2800 - "the only main meter" is proposed only where it can be true

Branch `pilot/METER-TREE-ONLY-MAIN-2800`, on `pilot/TRAIN-2800`. The screen is "which meter feeds which" (METER-CONTROL-2780), the proposals are
those of `services/meter_tree.py`.

## What was wrong

A meter nobody placed gets a proposal: who probably feeds it. When a building has exactly one meter marked as main, that meter was proposed for
all the others, and nothing else was looked at. Where a board of one system was marked as main by mistake, it was proposed as the feeder of the
whole building, although the meters that really stand at the top were already saved there. "Take all suggestions" then put every meter under it,
one press before the save. The reason of a proposal was only in the tooltip of its row, and the list shows 13 rows at a time.

## What changed

**The server** (`meter_tree.suggest`). The proposal `only_main` is not given:

* when the main meter is known to be in another building than the meter;
* when another meter stands at the top of the tree in the same building: it was saved there, or it feeds others and nothing feeds it. A meter
  whose building is not known can be in any building, so it counts. The top of another building says nothing;
* when the main meter measured clearly less than the meters under it would have measured together. The last 24 whole hours are compared, only
  the hours in which the main meter was read, and only from three such hours on. "Clearly" is more than a tenth and more than 1 kWh. The meters
  that are under it already are counted too. Without measurements nothing changes. When `energy.db` cannot be read it is the same, with a warning in
  the log: the page opens and the tree is saved.

The other proposals (by the name, the kind of the unit, the floor, a shared system) are as they were. What was measured is read only when a
proposal rests on it: one read of the quarter hours of `energy.db` for each meter.

**The screen.** "Take all suggestions" asks first when a proposal rests only on there being one main meter: how many meters, under which one, the
first twelve names and how many more, and that the main meter itself becomes main supply. "Cancel" changes nothing. It is the system's own
question (`confirmDialog`); no new control, no new style. Proposals that rest on the meter itself are taken as before, and so is one proposal
taken from its own row.

The contract is the same: no new field, no new route, no migration.

## Limits

* A main meter with its own solar production behind it measures less than the meters under it. It loses the proposal; the meters are placed by hand.
* A board between that nobody marked as main is counted together with the meters it feeds, as long as those were not placed under it: main 100, a
  board of 60 that feeds two flats of 30, a lift of 35 - 155 against 100, and nothing is proposed. Once the flats are placed under the board
  and the board under the main meter, only the board is counted and the lift gets the proposal again. Before this row it had it from the start.
* A board that feeds others while nobody said what feeds the board itself counts as another meter at the top. Whoever builds the tree from the
  bottom sees no such proposals in that building until the board has its place.
* A main meter whose transformer ratio was not set yet measures too little, so it loses the proposal until the ratio is set.
* A floor without a meter of its own still gets no proposal. That is METER-TREE-MEASURED-2810.
* Where nobody said in which building a meter is, it may be in any, so it still gets the proposal. It is asked about before it is taken.

## Tests

`smplwise_vms/backend/tests/test_meter_tree_only_main_2800.py`, `frontend/tests/meter-tree-weak-offers-2800.spec.ts`,
`frontend/tests/unit-meter-control-2780.spec.ts` (one case added). The buildings are invented. What was run is in the table below.

| Check | Result |
|---|---|
| `test_meter_tree_only_main_2800.py` on the released rule | FAILED, as it should |
| the four cases the review added (another building, pure and by the page; measurements that cannot be read, two ways) on `aa4fe2e55f` | FAILED, as they should |
| the same file and `test_meter_control_server_2780.py` on the corrected code | PASS, 56 of 56 |
| `meter-tree-weak-offers-2800.spec.ts`, desktop, tablet and phone | PASS, 12 of 12 |
| 17 unit specs: this model, the texts in all languages, their numbers and their style | PASS, 176 of 176 |
| `tsc`; `eslint` on the changed files | PASS |

Pictures, from invented meters: `docs/design/evidence/METER-TREE-ONLY-MAIN-2800/` - the page before the press, and the question on a desktop, a
tablet and a phone, in Hebrew and in English with long names. With twelve long names the question still fits a phone without scrolling.

NOT_RUN on the last code of this branch: the wide set of server tests (it waits in the queue of the test server). The page and unit specs ran on
the first commit; the frontend did not change after it.

## Rows for the register (the lead adds them; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{
 "id": "METER-TREE-ONLY-MAIN-2800",
 "title": "The only main meter is proposed as the feeder of the others only where it can be true, and taking such proposals together asks first",
 "epic": "PLATFORM",
 "phase": "V2",
 "dependencies": [
  "METER-CONTROL-SERVER-2780",
  "METER-CONTROL-2780"
 ],
 "chapters": [],
 "screens": [],
 "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": [
  "The main meter is not proposed when another meter stands at the top of the tree in the building, when it is in another building, or when it measured clearly less in the last day than the meters it would feed; Take all suggestions asks first, with the names, when a proposal rests only on there being one main meter; a refusal changes nothing; The other proposals are as they were"
 ],
 "requirement_ids": [
  "R-METER-TREE-ONLY-MAIN-2800-1"
 ],
 "test_ids": [
  "AT-METER-TREE-ONLY-MAIN-2800-1"
 ],
 "status": "REVIEW",
 "blocker": null,
 "priority": "P1",
 "model_policy": {
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
 },
 "deliverables": [
  "smplwise_vms/backend/smplwise/services/meter_tree.py",
  "smplwise_vms/backend/smplwise/routers/energy_control.py",
  "frontend/src/electricity/meter-tree-model.ts",
  "frontend/src/screens/electricity/settings-tree.ts",
  "docs/changes/METER-TREE-ONLY-MAIN-2800.md"
 ],
 "evidence": [
  "docs/changes/METER-TREE-ONLY-MAIN-2800.md"
 ],
 "owner": null,
 "commit": null,
 "actual_cost_usd": null
}
```

`management/test_catalog.json`:

```json
{
 "id": "AT-METER-TREE-ONLY-MAIN-2800-1",
 "requirement_ids": [
  "R-METER-TREE-ONLY-MAIN-2800-1"
 ],
 "task_ids": [
  "METER-TREE-ONLY-MAIN-2800"
 ],
 "title": "The only main meter is proposed only where it can feed the others; weak proposals are asked about before they are taken together",
 "kind": "unit/integration",
 "preconditions": [
  "Build tied to a recorded commit"
 ],
 "procedure": [
  "cd smplwise_vms/backend && python -m pytest tests/test_meter_tree_only_main_2800.py tests/test_meter_control_server_2780.py",
  "cd frontend && npx playwright test tests/meter-tree-weak-offers-2800.spec.ts",
  "cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-2780.spec.ts"
 ],
 "expected": "All tests pass",
 "status": "NOT_RUN",
 "notes": "Registered 2026-12-24 for 2.80.",
 "commit": null,
 "environment": null,
 "evidence": [],
 "executed_at": null
}
```

## Rollback

Revert the commits of this row. Nothing is stored differently.
