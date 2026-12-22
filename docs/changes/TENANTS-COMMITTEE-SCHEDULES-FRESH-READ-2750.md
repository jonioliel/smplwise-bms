# TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 - after every answered edit, a fresh read decides how the change ends

## State and next step

| | |
|---|---|
| Row | `TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750` (P2, backend), train 2.75 (`pilot/TRAIN-2750`) |
| Title | Committee schedules: after every answered edit, a fresh read of the schedule decides how the change ends |
| Source | the chain review of 2026-12-20 (`private/review/REVIEW_COMMITTEE_SCHEDULES_CHAIN_2750_2026-12-20.md`), findings **C2**, **C3** and **I1**, question 2 = **a** |
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750`, on a local base (below) |
| Commits | red tests `90b21f4ce`, fix `6304b0de3`, this note (the branch head) |
| Physical effect | **None new.** One more **read** of the schedule after an answered edit; nothing new is sent (no change, no disable, no retry). Every test runs against the fake scheduler component and bridge (`tests/fake_scheduler.py`); nothing ran against a real system |
| Migration | **None** |
| Screen part | **None.** The closed words this row can end on (`left_enabled`, `not_applied`, `changed_outside`, `item_gone`, `unknown`) are worded already (rows UI-2750, UNKNOWN-2750, LEFT-ENABLED-2750) |
| Next step | 1. the 2.75 train takes this row after RELAY-ACK (step 9 of `docs/changes/RELEASE-2750-TRAIN.md` section 10) and its fix-ups `6ba1e7517` / `d15627089` - recommended: at the end of the list (after step 16), by cherry-pick (question 2); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the branch `pilot/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750` is built on this one |

## The local base

Local branch `scratch/csched-base-2750` at `a177132c4`, not pushed as a branch of its own (its commits travel in this branch's history).

The row depends on LEFT-ENABLED (through RELAY-ACK, which contains it); the executor file is also touched by SCHEDULES-UI and RESET. So the
branch starts from a local base built in the train's order (`RELEASE-2750-TRAIN.md` section 10, steps 7-9), on `d91ffac59`
(`origin/pilot/TRAIN-2750`):

| Commit | What |
|---|---|
| `d602899c5` | merge `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750` at `e729ab145` (rerere replayed the dry run's resolutions of `backup_lists.py`, `test_tenants_gate_attacks_2690.py` and the English catalogue; `contracts/API_INVENTORY.md` regenerated with `scripts/api_inventory.py`, 2166 routes - identical to the rehearsal's `22225e4b5`) |
| `2a4be5f5f` | merge `pilot/TENANTS-COMMITTEE-SCHEDULES-RESET-2750` at `a8dc66533` (the inventory regenerated: the same 2166 routes) |
| `98e6a99e0` | merge `pilot/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750` at `5b169242d` (no conflict; it carries LEFT-ENABLED and UNKNOWN) |
| `821e1b73b` | cherry-pick -x `6ba1e7517` (the board sends `relay_ack` on the exposure) |
| `a177132c4` | cherry-pick -x `d15627089` (five types of SCHEDULES-UI file-local, unused-exports) - **after** `6ba1e7517`, see the finding below |

Left out on purpose (not needed by this row, and they would only widen the diff): PICKER and the other rows of steps 1-6, the coupling
part 2 `bf98171d0` (step 13: `preview_warnings` and the phone; its language-pack hunks need `977de82a2`), the fixed 2.74 train.

**Finding for the train (section 10, step 7):** the cherry-pick of `d15627089` right after the SCHEDULES-UI merge conflicts in
`frontend/src/tenants/committee-items-api.ts` - its context already holds `relay_ack?` from `6ba1e7517`, which section 10 puts in step 9.
In the order RESET, RELAY-ACK, `6ba1e7517`, `d15627089` (the rehearsal `scratch/train2750-rehearsal` uses that order too) both apply
cleanly. Question 1 below.

## The gap (chain review C2, C3, I1)

After an **answered** edit the executor trusted three things that do not say what the schedule holds now:

* **C2 - the cache.** The update path re-reads the schedule after the edit; when that re-read fails, the cache keeps its old copy. A
  schedule the component enabled by the edit still looks disabled there, so the update path tries no disable and raises no warning, and
  the executor recorded `applied` with a schedule left running.
* **C3 - an `ok` answer.** The component may answer `ok` and leave the slot as it was. The executor recorded `applied` with the old value.
* **I1 - the `not_disabled` warning.** The update path's own disable may have worked while its answer was lost (a time-out). The warning
  then says "left enabled" of a schedule that is disabled and holds the new value, and the executor failed a change that was carried out.

## What changed

`smplwise_vms/backend/smplwise/services/committee_schedules.py` (the executor):

* **`carry_out`, the answered path** - neither the answer, its warnings nor the cache decides any more: the executor calls `_settle_read`
  from `applying`, with the operation id of the answer. That read is a `scheduler/item` read (`store.MIRROR.fetch_item`), never a write.
* **`_settle_read`** - the lost-answer path's own decision function, now with two ways in: `from_state` `unknown` (no answer: the inline
  read after a lost answer, and the janitor) and `applying` (answered), plus the answer's `op_id`. The decision is unchanged:

| The fresh read finds | The change ends |
|---|---|
| the new value, the schedule enabled, and it was disabled at the hand-over (the executor's inline read, or the operation row's `{"enabled": false}`) | `failed` `left_enabled`; the item takes the value and stops (`left_enabled`); nothing is sent (rows UNKNOWN, LEFT-ENABLED) |
| the new value, otherwise | `applied` (with the answer's operation id) |
| the old value, inside `UNKNOWN_HOLD_S` (180 s) of the hand-over | `unknown` (an answered change moves there with its operation id); the janitor reads again |
| the old value, after the hold | `failed` `not_applied` |
| another value | `failed` `changed_outside`; the item learns the value (inside its bound, on its step, the rest unchanged) or stops |
| no schedule | `failed` `item_gone`; the item stops `schedule_gone` |
| no read possible | `unknown` with its operation id, for the janitor |

* `_left_enabled`'s text and the module text say so. The lost-answer path, the inline settling read and the janitor behave as before
  (they pass `from_state` `unknown` and no operation id, as before).

### What this replaces of row LEFT-ENABLED

Row LEFT-ENABLED decided the answered path from the `not_disabled` warning and kept the cache out of it on purpose ("after a disable that
worked, a failed re-read keeps the cache saying enabled"). Both reasons stay true, and a third source settles it: the executor's own
fresh read after the answer. A schedule left running with the new value still ends `left_enabled`; a disable that worked ends `applied`
(I1); a failed read ends `unknown`, never `applied` or `failed` on a guess.

### Cost

One more `scheduler/item` read per answered change (the update path's own re-read stays). The committee changes are a few a day per
building (the daily cap), so the cost is negligible; it is the same read the lost-answer path already pays.

## Security and physical impact

* Fewer things are claimed done: an answered change is `applied` only when a read shows the new value in a schedule that is as it
  should be.
* No new write path, no new device call, no retry; the extra step is a read.
* No new state, word or log row: the endings and their log rows (`committee.change_applied`, `committee.change_failed`,
  `committee.item_broken`) exist. No route, permission or API shape changed, so no `docs/security/` file changes.
* The gate's import boundary is untouched (no file of `services/tenants` changed).

## Tests

New file `smplwise_vms/backend/tests/test_tenants_committee_schedules_fresh_read_2750.py` (fake scheduler and bridge,
`tests/committee_items_world.py`; a helper counts and fails the `scheduler/item` reads after the edit, another answers an edit `ok`
without applying it):

| Test | What it pins |
|---|---|
| `test_a_failed_re_read_after_a_good_answer_is_decided_by_a_fresh_read` | C2: a disabled schedule the edit enabled, the update path's re-read fails (so no disable, no warning); the executor's own read finds it running: `failed` `left_enabled` with the operation id, the item stops; two reads after the edit; only the edit sent |
| `test_no_read_after_a_good_answer_leaves_the_change_unknown_with_its_operation_for_the_janitor[enabled / disabled_left_on]` | no read possible: `unknown` with the operation id; the janitor's read later ends it `applied` (enabled) or `left_enabled` (a disabled schedule left on); only the edit sent |
| `test_an_ok_answer_without_the_value_in_the_schedule_is_not_applied_and_fails_after_the_hold` | C3: `ok` and the old value: `unknown`, still `unknown` inside the hold, `failed` `not_applied` after it; one edit, never sent again |
| `test_an_ok_answer_the_component_applied_late_is_applied_by_the_next_read` | C3: the value arrives late: the janitor's next read ends it `applied` |
| `test_another_value_after_a_good_answer_is_changed_outside[inside_the_bound / outside_the_bound]` | another value: `failed` `changed_outside`; the item learns a value inside its bound and stays active, or stops `changed_outside` |
| `test_a_disable_that_worked_but_whose_answer_was_lost_is_applied` | I1: the update path's disable takes effect and its answer times out (`not_disabled`); the fresh read finds the schedule disabled with the new value: `applied`; edit and disable sent once each |
| `test_a_good_answer_is_applied_after_the_executors_own_read_and_nothing_else_is_sent` | the ordinary case: two reads after the edit, `applied` with `revision_after`, only the edit sent |

The existing tests of rows LEFT-ENABLED (the `not_disabled` answer, the stopped process, the unexpected failure), UNKNOWN, RESET,
RELAY-ACK and UI pass unchanged.

### Runs (on the PC through `run_heavy.sh`; the test server is not connected this round)

| Run | Head | Result |
|---|---|---|
| red: the new file alone on the base code | `90b21f4ce` | **9 failed** (9 of 9), 79 s |
| green: the new file and the chain's files (`..._fresh_read_2750`, `..._schedules_2740`, `..._relay_ack_2750`, `..._ui_2750`, `..._ui_guards_2750`) | `6304b0de3` | **101 passed** |
| green: neighbours (`test_tenants_committee_2740.py`, `test_tenants_committee_stepup_2740.py`, `test_janitor.py`, `test_schedules_state.py`) | `6304b0de3` | **60 passed** |
| ruff (`py -3.12 -m ruff check`, 0.17.5) on the executor and the new test file | `6304b0de3` | clean |

### Mutants (each applied alone to the executor, the new file run, restored with `git checkout --`)

At `6304b0de3`, each mutant alone against the new file (9 tests), restored with `git checkout --` (the worktree clean after):

| Mutant | Result | Caught by |
|---|---|---|
| M0 control: the code as committed | 9 passed (as it must) | - |
| FM1 the answered path records `applied` from the answer, no read (the code before this row, without the warning) | **KILLED**, 8 failed | every test but I1's (the warning's test, FM7) |
| FM2 no read possible: an answered change stays `applying` (never moved to `unknown`) | **KILLED**, 2 failed | the "no read ... for the janitor" pair |
| FM3 the move to `unknown` forgets the operation id | **KILLED**, 3 failed | the "no read" pair, the C3 test |
| FM4 the hold only for a lost answer: an answered old value fails `not_applied` at once | **KILLED**, 2 failed | the C3 test, the "applied late" test |
| FM5a the answered path does not pass what the executor saw (`disabled=False`) | survived - **equivalent** | the operation row says the same: the update path writes `{"enabled": false}` on its row before the bridge call and an ok finish keeps it, and `_sent_disabled` finds the row by the authority and the request id. The same as mutant N4 of row LEFT-ENABLED |
| FM5b FM5a and the operation row not asked either | **KILLED**, 2 failed | the C2 test, "no read ... [disabled_left_on]" |
| FM6 `changed_outside` without learning the value | **KILLED**, 2 failed | the `changed_outside` pair |
| FM7 the update path's `not_disabled` warning decides before the read (row LEFT-ENABLED's code) | **KILLED**, 1 failed | the I1 test |
| FM8 `applied` without the answer's operation id | **KILLED**, 2 failed | the I1 test, the ordinary case |

8 of 8 non-equivalent mutants killed; FM5a equivalent (recorded). Two earlier runs of the same mutants are not counted: the harness gave
pytest a `--basetemp` whose parent folder did not exist, so every test errored at setup (fixed: the folder is made first, and the control
M0 now proves the harness).

## Not run

* On the test server (not connected this round; to run there when the lead allows):
  * the new file and the chain's files: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_schedules_fresh_read_2750.py tests/test_tenants_committee_schedules_2740.py tests/test_tenants_committee_schedules_relay_ack_2750.py tests/test_tenants_committee_schedules_ui_2750.py tests/test_tenants_committee_schedules_ui_guards_2750.py`
  * neighbours: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_2740.py tests/test_tenants_committee_stepup_2740.py tests/test_janitor.py tests/test_schedules_state.py tests/test_tenants_core_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_singletons_registered.py tests/test_restore_safety.py tests/test_migrations.py`
  * static: `~/smplwisebms/.venv/bin/ruff check smplwise/services/committee_schedules.py tests/test_tenants_committee_schedules_fresh_read_2750.py`
* The full release gate (the 2.75 train's).
* Any lab, device or real schedule step - not needed and not allowed for this row.
* The frontend: this branch changes none of it.

## Migration and rollback

No migration. Rollback: revert `6304b0de3` (and the tests, `90b21f4ce`); the answered path then trusts the answer again, as in row
LEFT-ENABLED. Rows written by this code stay readable by the older code: every ending already existed.

## Questions

1. Train section 10, step 7: `d15627089` does not apply right after the SCHEDULES-UI merge (its context holds `relay_ack?` of
   `6ba1e7517`). (a, recommended) take it after `6ba1e7517` (step 9), as the rehearsal does; (b) keep step 7 and resolve the conflict by
   hand.
2. How the train takes this row. (a, recommended) cherry-pick -x the row's own commits (`90b21f4ce`, `6304b0de3`, this note) - the local
   base is scaffolding; (b) merge the branch. Checked without touching any worktree (`git merge-tree`, objects only) against the
   rehearsal head `scratch/train2750-rehearsal` `63f90f9d8`: the cherry-picks of this row and then of row WIDEN-RELAY-ACK apply with no
   conflict; a merge of the branch head conflicts in `frontend/src/tenants/committee-items-api.ts` (the base took `d15627089` after
   `6ba1e7517`, the rehearsal in the other order). The tree of the simulated cherry-picks was not built or tested.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750`:

* `status`: `REVIEW` (built and tested on the branch; the merge is the 2.75 train's)
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 on a local base (d91ffac59 + SCHEDULES-UI e729ab145 + RESET a8dc66533 + RELAY-ACK 5b169242d + 6ba1e7517 + d15627089 = a177132c4); chain review C2, C3, I1 (question 2 = a): after an answered edit the executor reads the schedule fresh (a read, never a write) and ends the change with the lost-answer path's decision function (_settle_read from applying with the answer's op_id): left_enabled / applied / unknown then not_applied after the hold / changed_outside / item_gone / unknown with the op id when no read; no migration, no route or API change. PC through run_heavy, fake scheduler and bridge only: red 9 of 9 failed at 90b21f4ce; green 101 passed (the new file and the chain's files) at 6304b0de3, neighbours 60 passed (committee, step-up, janitor, schedule state); ruff clean; mutants 8 of 8 killed (FM5a equivalent: the operation row gives the same answer). Not run: the test server (not connected), the full gate, any lab step. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750-1`:

* `title`: committee schedules - after an answered edit a fresh read decides the ending with the lost-answer path's decision function
  (a failed re-read after a good answer, an ok answer without the value, a disable that worked but whose answer was lost)
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: the branch head (fix `6304b0de3`, red tests `90b21f4ce`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md"]`
* test file: `smplwise_vms/backend/tests/test_tenants_committee_schedules_fresh_read_2750.py` (world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - not needed for this row
