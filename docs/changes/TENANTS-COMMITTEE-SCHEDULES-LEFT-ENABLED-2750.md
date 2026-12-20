# TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 - an answered edit that left a disabled schedule enabled is not done

## State and next step

| | |
|---|---|
| Row | `TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` (backend part only), train 2.75 (the 2.74 train `pilot/TRAIN-2740` closed at `c96831794`; the 2750 rows ride `pilot/TRAIN-2750`) |
| Title | Committee schedules: when the answered path finds the schedule was off and is now on, the request fails `left_enabled` like the unknown path |
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750`, from `origin/pilot/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750` `5da36704d` |
| Commits | red tests `b39dbfa1f`, fix `9331c3d53`, note `dbd7c7574`; after the chain review (2026-12-20, finding C5): tests `55a1a6020`, this note's update (the branch head) |
| Source | question 1 of row `TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750`, answered **a** by the lead (2026-12-20) |
| Physical effect | **None new.** The fix changes how an answer that already arrived is recorded; it sends nothing (no change, no disable, no retry). Every test runs against the fake scheduler component (`tests/fake_scheduler.py`); nothing ran against a real system |
| Migration | **None** |
| Screen part | **Not here.** The words for the fail reason (`FAIL_WORDS.left_enabled` on the board, `fail.left_enabled` on the phone) are the branch `TENANTS-COMMITTEE-SCHEDULES-UI-2750`'s (its red tests at `eb3d1d577` already ask for them; its head at the chain review is `e729ab145`, and a merge with this branch is clean). This branch does not touch the frontend |
| Next step | 1. the 2.75 train merges this branch after row UNKNOWN (it contains it); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the branch `pilot/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750` is built on this one |

## The gap

Row UNKNOWN made a **lost** answer that found a disabled schedule left running fail with `left_enabled` (never `applied`). The **answered**
path of review F3 still recorded the same physical outcome as `applied`: the schedule update path answered with its `not_disabled` warning
(the schedule was disabled before the edit, the component left it enabled and the update path's own disable was refused), the executor
called `_applied` (change `applied`, a `committee.change_applied` row, an undo marked the change it reversed `undone`) and then stopped the
item. Two different change states for one physical outcome, depending only on whether the answer arrived.

## What changed

`smplwise_vms/backend/smplwise/services/committee_schedules.py` (the executor):

* **`carry_out`, the answered path** - when the update path's answer holds the `not_disabled` warning, the executor calls `_left_enabled`
  (from `applying`, with the operation id of the answer) **instead of** `_applied` and returns. Every other answer is `_applied` as before.
* **`_left_enabled`** (row UNKNOWN's ending, now shared) - takes `from_state` (`unknown` for the lost answer, `applying` for the answered
  one) and the operation id (written once: the unknown path stored it already, so it passes none). The ending is the same on both ways in:
  the change moves to `failed` with the closed word `left_enabled` (log row `committee.change_failed`), the item takes the value the
  schedule holds and stops - `needs_exposure` with `broken_reason = left_enabled` (log row `committee.item_broken`). No
  `committee.change_applied` row, no `applied_at`, no `revision_after`. Nothing is sent.
* **`_fail`** passes extra columns to the move (here: the operation id).
* The module text says the answered path ends the same way.

`smplwise_vms/backend/smplwise/services/tenants/committee_items.py`: the comment of `FAIL_REASONS` names both rows (`left_enabled` was
already in the tuple - row UNKNOWN; the tuple itself is unchanged, so the gate module and the board's word test read the same list).

### The signal is the update path's answer, not the cache

The answered path decides from the `not_disabled` warning only - the update path's own report that its disable was refused. It does not
also look at the cache row after the write: after a disable that **worked**, the update path re-reads the schedule, and a failed re-read
keeps the cache saying "enabled" - that would stop an item whose change was done and fail a request that was carried out as approved.

### What an undo does now (the same as on the unknown path)

A manager's undo answered with `not_disabled` fails `left_enabled` and stops the item; the change it reversed **stays `applied`** (it is no
longer marked `undone`), although the old value is back in the schedule. This is known limit 2 of row UNKNOWN, now on both paths. The
item is stopped either way, so nothing can be asked or undone on it until a system administrator exposes it again. Pinned by a test.

## Security and physical impact

* No new write path, no new device call, no retry: only the recording of an answer that already arrived changed.
* Fewer things are claimed done: a request that left a disabled schedule running is never `applied` - on either path.
* The gate's import boundary is untouched (`committee_items.py`: one comment).

## Tests

All in `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py`, with the fake scheduler component:

| Test | What it pins |
|---|---|
| `test_a_disabled_schedule_the_update_path_left_enabled_stops_the_item` (review F3, **changed**) | the approve answered with `not_disabled` now ends `failed` / `left_enabled` (it expected `applied`); the item stops with its log row |
| `test_an_answered_edit_that_left_a_disabled_schedule_enabled_ends_like_a_lost_answer` (new) | the same through row UNKNOWN's helper `_stopped_left_enabled`: change `failed` / `left_enabled`, item `needs_exposure` / `left_enabled` with value 450, both log rows, no `change_applied` row, no `applied_at` / `revision_after`; the request keeps the operation id of `tc-<change id>`; nothing sent again after the janitor runs |
| `test_an_answered_undo_that_left_a_disabled_schedule_enabled_fails_and_stops_the_item` (new) | a manager's undo answered with `not_disabled`: the undo `failed` / `left_enabled`, the item stopped with value 480, the reversed change stays `applied`, no `change_undone` and no `change_applied` row for the undo |
| `test_a_process_stopped_after_the_edit_of_a_disabled_schedule_is_settled_left_enabled` (chain review C5 b, `55a1a6020`) | the process stops (a `BaseException`) right after the component took the edit of a disabled schedule and turned it on: the request stays `applying` with no operation id; past the stale window one janitor run settles it through `_sent_disabled`'s lookup by the acting user and `tc-<change id>` (the update path's operation row recorded `{"enabled": false}`): `failed` / `left_enabled`, the item stopped, nothing sent again on a second run |
| `test_an_unexpected_failure_after_the_edit_of_a_disabled_schedule_left_enabled_stops_the_item` (chain review C5 c, `55a1a6020`) | the bridge raises an unexpected error (not an `ApiError`) after the component took the same edit: the unexpected-failure path moves the request to `unknown` and the settling read, told the schedule was disabled, ends it `failed` / `left_enabled`, the item stopped, nothing sent again |

Unchanged and still pinning the other side: `test_a_disabled_schedule_is_never_changed_on_standing_authority` (an approve whose disable
held is `applied`) and row UNKNOWN's four tests.

### Runs

Every run is real, **on the test server** (2026-12-20, 01:46-01:58 UTC), through its memory-aware queue (`slotb`), with
`~/smplwisebms/.venv/bin/python`, in temporary detached copies that were removed afterwards. Nothing ran on the PC; no gate, Docker,
Playwright or WisKey job.

| Run | Where, what | Result |
|---|---|---|
| red | server, copy at `b39dbfa1f` (the tests alone on the base code): `test_tenants_committee_schedules_2740.py`, 62 tests | **3 failed, 59 passed** - exactly the three tests of this row, each failing on `('applied', None) == ('failed', 'left_enabled')` (the undo: `('undo', 'applied', None)`) |
| green | server, copy at `9331c3d53`: the same file | **62 passed** |
| neighbours | the same copy: `test_tenants_committee_2740.py`, `test_tenants_core_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_janitor.py`, `test_singletons_registered.py`, `test_restore_safety.py`, `test_migrations.py`, `test_tenants_privacy_2690.py`, `test_schedules_state.py` | **246 tests: 245 passed, 1 failed** - the expected migration contiguity test only (`test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`: the provisional `0258` of row SCHEDULES leaves a gap - "at index 254 diff: 258 != 255"; it passes once the train renumbers), as on row UNKNOWN |
| static | `ruff check` on `services/committee_schedules.py`, `services/tenants/committee_items.py` and the test file | clean ("All checks passed!") |

### Mutations of the fix

Each applied to `services/committee_schedules.py` in the green copy (the script refuses a text that does not match exactly once - each
reported "APPLIED"), the row's whole test file run, then restored with `git checkout` (the copy was clean after).

| Mutation | Result | Killed by |
|---|---|---|
| L1 - the answered path records `applied` again and only stops the item (the code before this row) | KILLED (3 failed) | the F3 test, the answered approve, the answered undo |
| L2 - the request does not keep the operation id of the answer | KILLED (1 failed) | the answered approve (`op_id`) |
| L3 - the `left_enabled` ending without the update path's warning (every answered edit fails) | KILLED (15 failed) | the control (`test_a_disabled_schedule_is_never_changed_on_standing_authority`) and every test of an applied change |

### Runs after the chain review (finding C5, PC, 2026-12-20)

The test server was not available (and not allowed) for this round, and the PC's heavy-job queue was stuck, so - as the coordinator
allowed - the two new tests ran **on the PC directly**, with the repository's `.venv` (`C:\cloude\smplwisebms\.venv\Scripts\python.exe`,
pytest 9.1.1), from the worktree's `smplwise_vms/backend` (the worktree's own code is the one imported), fake scheduler only:
`python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_schedules_2740.py -k "process_stopped or unexpected_failure"`.
The mutants were applied by a script that refuses a text which does not match exactly once (each reported "APPLIED") and restored with
`git checkout -- smplwise/services/committee_schedules.py` after each run (the worktree was clean after, only this note left modified).

| Run | Code | Result |
|---|---|---|
| green | the branch code (`dbd7c7574` + the tests) | **2 passed**, 62 deselected |
| N3 - `_sent_disabled` never looks a request up by the acting user and the request id (`if row is None and ch.get("authority"):` -> `if False:`) | mutant | **1 failed, 1 passed** - test (b) fails (the stopped request is never read as disabled); (c) still passes (see N4) |
| N3 + N4 - and the unexpected-failure path does not pass `disabled` to the settling read | mutant | **2 failed** - both new tests |
| N4 alone | mutant | **2 passed** - survives, as the review expected: on that path `bridge_call` rewrites the operation row only for an `ApiError`, so the row always keeps the `{"enabled": false}` written before the call and `_sent_disabled` gives the settling read the same answer. N4 is equivalent while that holds; test (c) pins the outcome, and kills N4 the moment the lookup is gone (N3 + N4) |

### Not run

* **This round, on the test server** (not available): the wide neighbours, `ruff` and the full mutation run on the new head. The
  commands, for a detached copy at the branch head on the server (`git worktree add --detach ~/work/le2750c <head>`, then from its
  `smplwise_vms/backend`):
  * all chain files: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_schedules_2740.py`
  * neighbours: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_2740.py tests/test_tenants_core_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_janitor.py tests/test_singletons_registered.py tests/test_restore_safety.py tests/test_migrations.py tests/test_tenants_privacy_2690.py tests/test_schedules_state.py` (expected: one failure, the migration contiguity test, as above)
  * static: `~/smplwisebms/.venv/bin/ruff check smplwise/services/committee_schedules.py smplwise/services/tenants/committee_items.py tests/test_tenants_committee_schedules_2740.py`
  * mutants L1-L3, N3, N4 against the whole file (the same script), each restored with `git checkout --`
* The full release gate (the 2.75 train's).
* Any lab, device or real schedule step - not needed and not allowed for this row.
* The frontend: this branch changes none of it; the screen words are the UI branch's.

## Migration and rollback

No migration. Rollback: revert `9331c3d53` (and the tests, `b39dbfa1f`). Rows already written stay readable by the older code: a change
`failed` with `left_enabled` was already possible (row UNKNOWN).

## Questions

None. Built on question 1 = a of row UNKNOWN.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750`:

* `status`: `REVIEW` (built and tested on the branch; the merge is the 2.75 train's)
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 from pilot/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 5da36704d (question 1 = a of row UNKNOWN); backend part only - an answered edit whose update path says the disabled schedule stayed enabled (not_disabled) now ends like a lost answer: the change fails left_enabled (never applied, the operation id kept), the item stops left_enabled, nothing is sent again; an undo leaves the change it reversed applied, as on the unknown path; no migration; the screen words are the UI branch's. Test server through slotb, fake scheduler only: red 3 failed / 59 passed at b39dbfa1f (exactly this row's tests), green 62 passed at 9331c3d53, neighbours 246 tests 245 passed 1 failed (expected: migration contiguity, provisional 0258), ruff clean, 3 of 3 mutants killed (L1-L3). Chain review C5 (b, c) at 55a1a6020, on the PC directly (the server unavailable), fake scheduler only: a process stopped after the edit of a disabled schedule and an unexpected failure after it both end failed left_enabled with nothing sent again - 2 passed; mutant N3 (no lookup by user and request id) 1 failed, N3 + N4 2 failed, N4 alone survives (equivalent while the operation row keeps enabled false on that path). Not run: on the server this round (neighbours, ruff, full mutants at the new head - commands in the note), full gate, any lab step, the frontend. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750-1`:

* `title`: committee schedules - an answered edit (approve or a manager's undo) that left a disabled schedule enabled (`not_disabled`)
  fails with `left_enabled` like a lost answer: never `applied`, the item stops, the operation id is kept, nothing sent again
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: the branch head (fix `9331c3d53`, red tests `b39dbfa1f`, chain review tests `55a1a6020`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750.md"]`
* test file: `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py` (section "TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750"
  and the review F3 test; world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - not needed for this row
