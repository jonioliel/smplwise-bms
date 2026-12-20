# TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 - an unknown outcome that left a disabled schedule enabled stops the exposed value

## State and next step

| | |
|---|---|
| Row | `TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750` (P3, backend), train 2.75 (the 2.74 train `pilot/TRAIN-2740` closed at `c96831794`; the 2750 rows ride `pilot/TRAIN-2750`) |
| Title | Committee schedules: an unknown outcome on a schedule that was off and is now on stops the exposed value |
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750`, from `origin/pilot/TENANTS-COMMITTEE-SCHEDULES-2740` `fe5418dc8` |
| Commits | red tests `9c2245fd1`, fix `16106b995`, this note (the branch head) |
| Source | the security recheck of row SCHEDULES (private review file, chapter "Recheck", finding **R1**, Low) |
| Physical effect | **Fewer claims, no new write.** The fix decides an unknown outcome differently; it sends nothing (no change, no disable). Every test runs against the fake scheduler component (`tests/fake_scheduler.py`); nothing ran against a real system |
| Migration | **None.** The branch's migration stays `0258`; no `0272` was needed (see "Where the earlier state comes from") |
| Next step | 1. the 2.75 train merges the branch (row SCHEDULES, its base, rides 2.74); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the UI row adds the words for the new fail reason (see "For the UI row"); 4. the follow-up row `TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` aligns the answered path (question 1 = a) |

## The finding (R1)

`left_enabled` was raised only from the schedule update path's `not_disabled` warning - that is, only when the edit was **answered**.
A manager approves a change of a **disabled** schedule; the component enables the schedule while editing (the update path's own named
worst case: "whether the component's `edit` keeps a disabled schedule disabled is UNVERIFIED"); the answer is lost (a timeout, or the link
drops after the request left). The update path never reaches its `keep_disabled` step, the change becomes `unknown`, and the read that
settles it finds the new value: until now the change became `applied`, the item stayed `active`, and nothing recorded that the schedule now
runs. The reviewer reproduced it with the fake component.

## What changed

`smplwise_vms/backend/smplwise/services/committee_schedules.py` (the executor):

* **`_settle_read`** - when the read finds the new value AND the schedule enabled AND the schedule was disabled when the change was handed
  over, it calls `_left_enabled` instead of `_applied`. The other outcomes (the old value, a moved value, the schedule gone, no read) are
  unchanged.
* **`_left_enabled`** (new) - the change moves `unknown -> failed` with the closed word `left_enabled` (log row `committee.change_failed`);
  the item takes the value the schedule holds (`value` = the new value - the item tells the truth about the schedule) and stops:
  `needs_exposure` with `broken_reason = left_enabled` (log row `committee.item_broken`), until a system administrator looks at it again.
  Nothing is sent: not the change again, not a disable.
* **`_sent_disabled`** (new) and a `disabled` flag through `_after_error` and the unexpected-failure path - see the next section.
* **`_crid`** (new) - the client request id `tc-<change id>` in one place (the hand-over and the later lookup must agree).

`smplwise_vms/backend/smplwise/services/tenants/committee_items.py`: `left_enabled` joins `FAIL_REASONS` (it already was a broken reason).

### Where "disabled when handed over" comes from - without a migration

Two sources, so neither a new column nor a migration is needed:

1. **The inline read** (right after the update path broke, in the same call): the executor's own fresh read of the schedule, taken just
   before the hand-over (`core["enabled"]`), passed as `disabled` to `_after_error` / `_settle_read`. This covers every lost answer the
   first read settles - a timeout, a dropped link, an unexpected failure.
2. **A later read** (the next executor pass or the janitor, after a change held `unknown` - review F7): the schedule update path's own
   operation row. `schedule_ops.update` records `{"enabled": false}` on its operation row **before** the bridge call when the schedule is
   disabled (the same record the mirror's adoption uses as "requested disabled"), and a timeout (`unknown`) keeps it (`finish_op` uses
   `COALESCE`). The row is found by the change's `op_id`, else by its `authority` and the request id `tc-<change id>` (a change left
   `applying` by a stopped process has no `op_id`).

### The decision on the change's state - recorded, with a question

The acceptance of this row says the request is **not** recorded as "done". From `unknown` the forward-only trigger allows only `applied`
or `failed`, so the change **fails** with `left_enabled` - read as "the value is in, but the schedule was left running; not done as
approved". The resident's page and the operator panel never show it as saved.

This differs from the **answered** path of review F3 (`test_a_disabled_schedule_the_update_path_left_enabled_stops_the_item`, unchanged):
there the update path's `not_disabled` warning stops the item but the change stays `applied` (the reviewer's reading: "the change stays
`applied`, truthfully"). The same physical outcome now ends in two different change states depending on whether the answer arrived. This
row does not change the answered path (outside its scope and already reviewed). **Decided (question 1 = a):** the follow-up row
`TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` makes the answered path fail with `left_enabled` too; its screen part (the word for the
new fail reason) is added by the branch `TENANTS-COMMITTEE-SCHEDULES-UI-2750`.

### Known limits (recorded, not fixed)

1. **A failure other than a timeout, settled only by a later read.** When the bridge call breaks with anything but a timeout after the
   request left (for example `ha_unavailable` from a dropped link), the update path writes the error code over the operation row's
   record. The inline read still knows (source 1). But if that first read still shows the old value (inside the 180-second hold) and the
   component applies the change only afterwards, the later read cannot tell that the schedule was disabled, and the change is `applied`
   as before. This needs three rare things on top of R1's three; closing it would need a column on the change row (a migration).
   **Decided (question 2 = a): accepted as a known limit**; no migration.
2. **An undo that ends `left_enabled`.** The undo fails; the change it reversed stays `applied` although the old value is back. The item
   is stopped either way, so nothing can be undone or asked on it until it is exposed again.
3. **The old value with the schedule enabled now** ("not applied" after the hold): the change fails `not_applied` and the item is **not**
   stopped. The edit did not happen, so the enable was not this product's write; an enable made outside never stops an item elsewhere
   either (the fingerprint leaves `enabled` out).
4. **Fail closed when the two reads disagree.** If the executor's read saw the schedule disabled and someone enabled it before the update
   path's own read, the inline read still stops the item. Conservative by intent.

### For the UI row (`TENANTS-COMMITTEE-SCHEDULES-UI-2750`, a separate branch)

`left_enabled` is a new **fail** reason (it already was a broken reason). The UI branch's word lists read an unknown word as nothing:
the operator panel's `FAIL_WORDS` (`frontend/src/tenants/committee-items-words.ts`) and the resident page's `fail.*` words
(`frontend/src/resident/committee-schedules.ts`) need a `left_enabled` entry, Hebrew and English, through the catalogue. Until then the
request shows as failed with no reason text. The wire is unaffected (`reason` is a plain string).

## Security and physical impact

* No new write path, no new device call, no retry: the settling read already existed; only its decision changed.
* Fewer things are claimed done: a change that left a disabled schedule running is never `applied`, and the exposed value stops.
* The new lookup reads `schedule_ops` by id or by (user, request id) - the same lookup `_after_error` already makes; no new data is kept.
* The gate's import boundary is untouched: `committee_items.py` gained one closed word only.

## Tests

All new tests are in `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py` (section "TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750"),
with the fake scheduler component:

| Test | What it pins |
|---|---|
| `test_an_unknown_outcome_that_left_a_disabled_schedule_enabled_stops_the_item_and_is_not_done[scheduler_timeout]` | the answer lost as a timeout: change `failed` / `left_enabled`, item `needs_exposure` / `left_enabled` with value 450, both log rows, no `change_applied` row, no second bridge call |
| `...[ha_unavailable]` | the same with the link dropped after the request left (the operation row's record is overwritten: source 1 alone) |
| `test_a_later_read_that_finds_a_disabled_schedule_left_enabled_stops_the_item` | the timeout before any answer, `unknown` inside the hold, the component applies late and enables: the janitor's read decides from the operation row (source 2) |
| `test_an_unknown_outcome_on_a_disabled_schedule_that_stayed_disabled_is_applied` | the control: a lost answer on a disabled schedule that stayed disabled is `applied`, the item stays `active` |

### Runs

Every run is real, **on the test server** (16 cores), through its memory-aware queue (`slotb`), with `~/smplwisebms/.venv/bin/python`, in
temporary detached copies that were removed afterwards. Nothing ran on the PC; no gate, Docker, Playwright or WisKey job.

| Run | Where, what | Result |
|---|---|---|
| red | server, copy at `9c2245fd1` (the tests alone on the base code): the row's test file, 60 tests | **3 failed, 57 passed** - exactly the three R1 tests, each with the change `applied` where `failed` / `left_enabled` was expected; the control passes (it pins what the base already did) |
| green | server, copy at `16106b995`: the row's test file | **60 passed** (the 56 of row SCHEDULES and the 4 new) |
| neighbours | the same copy: `test_tenants_committee_2740.py`, `test_tenants_core_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_janitor.py`, `test_singletons_registered.py`, `test_restore_safety.py`, `test_migrations.py`, `test_tenants_privacy_2690.py` | **238 tests: 237 passed, 1 failed** - the expected migration contiguity test only (`test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`: the provisional 0258 of row SCHEDULES leaves a gap; it passes once the train renumbers). No pytest error (two `ERROR` lines in the output are captured log lines of tests that inject a failure on purpose) |
| static | `ruff check` on the two changed modules and the test file | clean ("All checks passed!") |

### Mutations of the fix

Each applied to `services/committee_schedules.py` at `16106b995`, the row's file run with `-k disabled` (the four new tests and the two
F3 tests), then restored (the copy was clean after).

| Mutation | Result | Killed by |
|---|---|---|
| M1 - no left-enabled check in the settling read | KILLED | both lost-answer cases and the later read (3 failed) |
| M2 - the inline read's "disabled" not used | KILLED | the dropped-link case `[ha_unavailable]` (its operation row lost the record) |
| M3 - the operation row's "disabled" not used | KILLED | the later read |
| M4 - the schedule's state now not read (stops whenever it was disabled) | KILLED | the control (a schedule that stayed disabled must be `applied`) |
| M5 - the item not stopped | KILLED (the first run did not apply it - its text was not unique; the corrected mutant, run on its own on the server) | both lost-answer cases and the later read (3 failed) |
| M6 - the reviewer's minimal fix: the item stops but the change stays `applied` | KILLED | both lost-answer cases and the later read (3 failed) - the acceptance "not recorded as done" |

### After the chain review (2026-12-20, findings C5 and C6)

This paragraph and the train number (2.75, not 2.74) were corrected in the branch `pilot/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750`
(which contains this branch), not here: this branch belongs to another agent. The independent chain review found two paths of this row's
code that no test walked (C5); their tests are in the branch `pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` at `55a1a6020`, in the
same file (section "the chain review (2026-12-20), finding C5"):

* a process stopped right after the edit of a disabled schedule (the request `applying`, no operation id): `_sent_disabled` finds the
  operation row by the acting user and `tc-<change id>` - mutant N3 (that lookup removed) fails it;
* an unexpected (non-`ApiError`) failure after the same edit: the unexpected-failure path passes `disabled` to the settling read -
  mutant N4 (`disabled` not passed) survives alone and fails with N3: on that path the operation row always keeps `{"enabled": false}`, so
  the lookup gives the same answer (equivalent while that holds).

Their runs (on the PC; the server was unavailable) are in that branch's note `TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750.md`.

### Not run

* The full release gate (the 2.75 train's).
* Any lab, device or real schedule step - not needed and not allowed for this row.
* The UI branch with the new word (`TENANTS-COMMITTEE-SCHEDULES-UI-2750`): not this row.

## Migration and rollback

No migration. Rollback: revert `16106b995` (and the tests, `9c2245fd1`). Rows already written stay readable by the older code: a change
`failed` with `left_enabled` is a plain string in `reason`, and an item `needs_exposure` with `left_enabled` was already possible.

## Questions (recommendation first) - answered 2026-12-20

Built on the first option of each. **The lead answered 1 = a and 2 = a.** Question 1 is carried by the follow-up row
`TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` (its screen part is in the branch `TENANTS-COMMITTEE-SCHEDULES-UI-2750`); question 2 is
known limit 1 above.

1. **The answered path and the unknown path end differently.** When the answer arrives with "the schedule stayed enabled", the request is
   `applied` and the value stops; when the answer is lost, the request now **fails** (`left_enabled`) and the value stops.
   (a) a small follow-up row makes the answered path fail with `left_enabled` too, so both read "not done as approved";
   (b) this row returns to `applied` like the answered path (the value is in, truthfully) - one line; the value still stops;
   (c) keep the two as they are.
2. **The rare case of known limit 1** (a dropped link, not a timeout, and the change made only after the first read). (a) accept it as a
   recorded limit; (b) a new column on the change row ("disabled when handed over"), which needs a migration (provisional number 0272).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750`:

* `status`: `REVIEW` (built and tested on the branch; the merge is the 2.75 train's)
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 from pilot/TENANTS-COMMITTEE-SCHEDULES-2740 fe5418dc8; recheck finding R1 - an unknown outcome whose settling read finds the new value in a schedule that was disabled when handed over and is enabled now: the change fails left_enabled (never applied), the item stops left_enabled with its log row, nothing is sent again; no migration. Test server through slotb, fake scheduler only: red 3 failed / 57 passed at 9c2245fd1 (exactly the R1 tests), green 60 passed at 16106b995, neighbours 238 tests 237 passed 1 failed (expected: migration contiguity, provisional 0258), ruff clean, 6 of 6 mutants killed (M1-M6). Decisions: question 1 = a (follow-up row TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750), question 2 = a (known limit). Not run: full gate, any lab step. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750-1`:

* `title`: committee schedules - an unknown outcome that left a disabled schedule enabled (lost answer as a timeout or a dropped link,
  or applied late and read by the janitor) stops the item with `left_enabled` and is never `applied`; a disabled schedule that stayed
  disabled is `applied`; never sent again
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: the branch head (fix `16106b995`, red tests `9c2245fd1`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750.md"]`
* test file: `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py` (section "TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750";
  world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - not needed for this row
