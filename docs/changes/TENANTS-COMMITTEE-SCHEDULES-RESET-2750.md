# TENANTS-COMMITTEE-SCHEDULES-RESET-2750

The phone app's "committee schedules" part (`frontend/src/resident/committee-schedules.ts`) is reset together with committee mode
(`committee-mode.ts`). Source: finding R10 (Info) of the security review of TENANTS-COMMITTEE-SCHEDULES-UI-2750
(`private/review/REVIEW_TENANTS_COMMITTEE_SCHEDULES_UI_2750_2026-12-20.md`).

## The problem

The part keeps its answer (the list of schedule values, the open draft, a confirmation step, the polling timer, the page context) in
module variables. Committee mode's own reset, which runs when another person or a new sign-in is drawn, did not reach them; the part
reset itself only the next time it was drawn. The data was never drawn for another person and never stored, but "nothing of the
previous one stays" was true by the owner check, not by the reset.

## The change

* `committee-schedules.ts`: a new export `resetSchedules()` - the one function. It clears the owner, the page context (`live`, `goHome`)
  and calls the part's existing `reset()` (epoch bump so late answers are dropped, polling timer cleared, list, draft, notices).
* `committee-mode.ts`: `reset()` calls `schedulesPart?.resetSchedules()`. The part is only loaded by committee mode's dynamic import,
  so a part that was never loaded has nothing to reset and is not loaded for it.
* No change in behaviour otherwise; no wire, text, style or catalog change.

Branch base: `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750` (head `e729ab145`), merged with `origin/pilot/TRAIN-2750` (merge commit
`4f08a804d`) to get the 2.74 committee mode.

### Merge conflicts (4 files), resolved by the intent of both sides

* `contracts/API_INVENTORY.md`: a generated file; the train's version kept (2.74.0, 2164 routes).
* `smplwise_vms/backend/smplwise/services/tenants/backup_lists.py`: a comment only; the train's text kept.
* `smplwise_vms/backend/tests/test_tenants_gate_attacks_2690.py`: `per_file` import allowance - the train's `gate_app.py: logo | request_line`
  kept, together with this branch's `gate_committee_items.py: committee_items` entry (which sits on the line after the conflict);
  the train's comment line kept.
* `frontend/src/i18n/lang/en/i18n/msg/tenants-committee.ts`: both blocks of keys kept (the schedule-values panel words and the
  commercial-site "representatives" words); no duplicate key.

## Commits

| Commit | What |
|---|---|
| `4f08a804d` | merge of `origin/pilot/TRAIN-2750` |
| `4b9a32e7a` | red: `frontend/tests/unit-resident-committee-schedules-reset-2750.spec.ts` (4 tests) |
| `941827b96` | green: `resetSchedules()` and its call in committee mode's reset |

## Tests (all on the PC, through `run_heavy.sh`, one queue ticket; nothing on the server)

The spec is Node only. It uses a tiny DOM stand-in and a counting timer stub, opens committee mode, goes to the schedules screen of a
member whose request is moving (the part holds a list and a polling timer), then draws committee mode for the next person and checks
that no polling timer is left and that the part must read its list again.

| Run | Result |
|---|---|
| Red, on the red commit's tree (base code + the spec) | 4 failed / 0 passed: a polling timer was left running after each of sign-out, ended device and another building (3), and `resetSchedules` is not exported (1) |
| Green, at `941827b96` | 4 passed |
| Mutant M1: `resetSchedules` does not call `reset()` (list and timer kept) | 4 failed - killed |
| Mutant M2: `reset()` does not clear the polling timer | 4 failed - killed |
| Mutant M3: committee mode's reset does not call the part's reset | 3 failed, 1 passed (the direct call of `resetSchedules`, by design) - killed |
| Neighbours: committee-mode unit, schedules unit, schedules review unit, and the new spec | 26 passed |
| `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json`, `eslint` on the 3 files | see the section "tsc and eslint" below |

### tsc and eslint

* `tsc --noEmit -p tsconfig.json` (the app): exit 0 (the PC, in the same queue job as the runs above, at `941827b96`).
* `eslint` on `committee-mode.ts` and `committee-schedules.ts`: exit 0, no message. The repo's eslint config ignores `tests/`, so the spec is not linted.
* `tsc --noEmit -p tsconfig.tests.json`: the first run flagged one unused interface (`Rig`) in the new spec (TS6196); it was removed in the
  doc commit together with two whitespace lines. The re-run of `tsc -p tsconfig.tests.json` and of the spec was queued on the PC and had not
  started when this note was written: NOT_RUN after the fix. Command (PC): `bash run_heavy.sh bash -c "cd frontend && npx tsc --noEmit -p tsconfig.tests.json && npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-reset-2750.spec.ts --workers=1"`.

### NOT_RUN

* The server's targeted unit run and the release gate: the test server is closed until the 2.74 gate ends. Command for the server, after
  the gate, from the checked-out branch: `~/work/slotb.sh npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-schedules-reset-2750.spec.ts tests/unit-resident-committee-2740.spec.ts tests/unit-resident-committee-schedules-2750.spec.ts tests/unit-resident-committee-schedules-review-2750.spec.ts --workers=1`.
* The backend neighbours of the merge (`test_tenants_gate_attacks_2690.py`, `test_tenants_committee_*`): the merge touched them, nothing in this row
  changes the backend; NOT_RUN here. Server command: `~/smplwisebms/.venv/bin/python -m pytest tests/test_tenants_gate_attacks_2690.py tests/test_tenants_committee_schedules_2740.py tests/test_tenants_committee_schedules_ui_2750.py -q` (from `smplwise_vms/backend`).
* Phone screenshots: not needed, no screen change.

## Known limit

The reset runs when committee mode is drawn for a new owner (a new sign-in, another device, another building), as committee mode's own
reset does. A sign-out that is never followed by a draw of the committee tab leaves the part's memory until that next draw; it is never
drawn for anyone else (the part's own owner check also resets first). Resetting at the moment of sign-out would need a hook in the page's
sign-out path, a separate row.

## Rollback

Revert `941827b96` (the spec then fails by design).

## Registry lines (for the lead; `management/*.json` is not edited here)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-RESET-2750`:

* `status`: `REVIEW`
* `commit`: `941827b96` (green; the doc commit follows it)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-RESET-2750.md"]`
* note: R10 closed in code; known limit above.

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-SCHEDULES-RESET-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the PC runs are in this note; the release gate is the proof)
* `commit`: `941827b96`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-RESET-2750.md"]`
* test file: `frontend/tests/unit-resident-committee-schedules-reset-2750.spec.ts`
