# TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 - the relay confirmation is the server's rule, recorded in the exposure's log row

## State and next step

| | |
|---|---|
| Row | `TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750` (backend; the board's line is listed below for the train), train 2.75 (the 2.74 train `pilot/TRAIN-2740` closed at `c96831794`; the 2750 rows ride `pilot/TRAIN-2750`) |
| Title | Committee schedules: an exposure of a schedule with a relay needs `relay_ack`, recorded with who and when |
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750`, from `pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750` at `9331c3d53` (its code head; it contains row UNKNOWN); that branch's head `dbd7c7574` (its change note) merged in at `bd873caec`, and its head after the chain review `8bb13137c` at `2c43050cd` |
| Commits | red tests `817343e19`, the rule `a5e58a935`, the merge `bd873caec`, note `8b9c5fa92`; after the chain review (2026-12-20, findings C5 and C6): test `7967e7e98`, the merge `2c43050cd`, this note's update (the branch head) |
| Source | finding **R6** (Low) of the security review of row `TENANTS-COMMITTEE-SCHEDULES-UI-2750` (private review file of 2026-12-20), its question 1 = **a** |
| Physical effect | **None.** Exposing writes rows only; the new rule refuses more and sends nothing. Every test runs against the fake scheduler component; nothing ran against a real system |
| Migration | **None** (the confirmation lives in the existing log row's detail) |
| Board | **Not changed here** - see "What the board must send" and "Merge order (binding)" |
| Next step | 1. the 2.75 train merges this branch after LEFT-ENABLED; 2. **in the same train, before its gate**, the board's lines below (or the UI branch's agent adds them); 3. the registry lines at the end go into `management/*.json` |

## The finding (R6)

Review F2 (c) of row SCHEDULES asked that the exposing administrator confirm knowingly that nothing dangerous hangs on a plain relay. Row UI-2750
built it as a check box on the management board (`tenants/committee-items-panel.ts`, the `data-relay-confirm` box gating the
`data-expose-run` button). The server neither asked for it nor recorded it: an exposure sent any other way skipped it, and after an
incident nothing showed that the administrator had been warned and had confirmed. An audit gap, not a bypass (the exposer holds every
right over the schedule either way).

## What changed (server)

`smplwise_vms/backend/smplwise/routers/tenants_committee_items.py`:

* the exposure body (`ExposeIn`) gains **`relay_ack`** - a strict boolean, default `false`, passed to the service; `PreviewIn` is unchanged;
* the refusal's text for `tenants_committee_relay_ack` (Hebrew and English);
* the route list in the module text names the field.

`smplwise_vms/backend/smplwise/services/committee_schedules.py`:

* **`has_relay(cls)`** (new) - an action of any slot classed `switch`, plain or protected. The same rule as the preview's `relay` warning of
  row UI-2750 (`preview_warnings`: `res.get("class") == "switch"`).
* **`expose(..., relay_ack=False)`** - right after the content's own rules (`check_exposure`: rights, refused classes, the bound), a schedule
  with a relay and no `relay_ack: true` is refused **422 `tenants_committee_relay_ack`** - before the revision check, before anything is
  written (no item, no log row, no audit row).
* the **`committee.item_exposed`** log row of a relay schedule carries `relay_ack: true` in its detail. **Who**: the row's user
  (`actor_kind = user`, `actor_ref` = the exposer's user id); **when**: the row's time (`at`). The row is an audited word, so the same
  detail is in the installation's audit row `tenants.committee.item_exposed` (with `actor_user_id` and its own time). The user id is not
  copied into the detail on purpose: the detail is content-free (`activity.content_free`) and a long id with a run of digits would be
  refused there.
* a schedule **without** a relay needs no confirmation; one sent anyway is accepted and **not** recorded (nothing was confirmed).

The confirmation stands in for no other rule: a relay schedule with `relay_ack: true` is still refused for its bound, its classes or the
rights, and an unmarked relay stays plain (`sensitive: false`).

## What the board must send (for the train or the UI branch's agent)

The board is in the branch `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750` (now in its review fixes), so this branch does not change it. The
exact change, after both branches are merged:

1. `frontend/src/tenants/committee-items-api.ts`, the exposure body type:
   ```ts
   export interface ExposeBody extends BoundBody { name_he: string; name_en: string; base_revision: string; relay_ack?: boolean }
   ```
2. `frontend/src/tenants/committee-items-panel.ts`, `expose()` - the one call that posts the exposure:
   ```ts
   await exposeItem({ ...this.body(), name_he: this.draft.nameHe.trim(), name_en: this.draft.nameEn.trim(), base_revision: p.revision,
     relay_ack: needsRelayConfirm(p.warnings) && this.relayChecked });
   ```
   **Field:** `relay_ack`. **When:** on every exposure post; it is `true` exactly when the preview's warnings hold `relay` and the
   administrator ticked `data-relay-confirm` (the button is disabled until then), else `false`. The preview body does **not** carry it
   (`PreviewIn` forbids unknown fields).
3. `frontend/tests/evidence-tenants-committee-items-2750.spec.ts`, the test "exposing in three steps ... a relay asks for a confirmation":
   the expected POST body (`toEqual({... base_revision: 'rev-r' })`) gains `relay_ack: true`.
4. `smplwise_vms/backend/tests/test_tenants_committee_schedules_ui_2750.py`, `test_the_warnings_change_no_rule`: its relay exposure becomes
   `w.expose("relay", lo=420, hi=540, step=15, relay_ack=True)` (its text "exposed as before" -> "exposed with its confirmation").

Optional, after the merge: `preview_warnings` may call `has_relay(cls)` for its `relay` word, so the warning and the rule are one function.

## What breaks without the board's line - stated plainly

* **This branch merged, the board's line missing:** an exposure of a schedule with a relay from the board is **refused 422
  `tenants_committee_relay_ack`** - the administrator ticks the box, presses "expose", and the dialog shows the server's refusal; the value
  is not exposed. Exposures of schedules without a relay are unaffected. In the merged tree the UI branch's backend test
  `test_the_warnings_change_no_rule` fails (it exposes a relay without the confirmation) - the train's gate is red until item 4 above.
* **The board's line merged without this branch:** **every** exposure from the board is refused 422 `validation` - relay or not - because the
  exposure body forbids unknown fields (`extra="forbid"`).

## Merge order (binding)

1. `pilot/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750`, then `pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750`, then **this branch**
   (each contains the one before; merging this one brings all three).
2. `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750` with its review fixes (before or after step 1 - the merge is clean either way, see below).
3. **One train commit with items 1-4 of "What the board must send"**, after both 1 and 2 and **before the train's gate**.
4. No release, tag or add-on build may hold this branch without that commit, or that commit without this branch.

Checked on 2026-12-20 with `git merge-tree`: this branch (`8b9c5fa92`, and again at `2c43050cd` after the chain review's tests) and `origin/pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750` at its
current head **`e729ab145`** (R5's name validators in `ExposeIn` included) merge without a conflict; the independent chain review
(private review file of 2026-12-20, C1) found the same. This branch adds its field at the top of `ExposeIn`, away from those validators.
The relay rule is one expression on both sides (`res.get("class") == "switch"` in `preview_warnings` and in `has_relay`), so the board
shows its check box exactly when the server asks for the confirmation; the train's optional step 5 (`preview_warnings` calls
`has_relay`) keeps them from drifting apart - it is the train's, not this branch's.

## Security and physical impact

* Closes the audit gap of R6: the confirmation is required by the server for every exposure path and is recorded with who and when.
* No new device call or write path; a refusal writes nothing.
* No new log word (`committee.item_exposed` exists); the detail stays content-free (a boolean).
* The gate's import boundary is untouched (no file of `services/tenants` changed).

## Tests

New file `smplwise_vms/backend/tests/test_tenants_committee_schedules_relay_ack_2750.py` (fake scheduler, `tests/committee_items_world.py`):

| Test | What it pins |
|---|---|
| `test_a_relay_schedule_is_not_exposed_without_the_confirmation[left_out-plain / left_out-protected / false-plain / false-protected]` | no `relay_ack` or `relay_ack: false`, on a plain and on a protected relay: 422 `tenants_committee_relay_ack` with its English text; no item, no log row, no audit row |
| `test_a_relay_schedule_with_the_confirmation_is_exposed_and_the_log_says_who_and_when` | with `relay_ack: true`: exposed (still plain); the log row has `relay_ack: true`, `actor_kind = user`, `actor_ref` = the item's `exposed_by`, `at` within seconds of `exposed_at`; the audit row has it too, with `actor_user_id` |
| `test_a_schedule_without_a_relay_needs_no_confirmation_and_records_none[left_out / sent]` | a light schedule: exposed without it; one sent anyway is not recorded |
| `test_the_confirmation_stands_in_for_no_other_rule` | with `relay_ack: true` a bound off its step is still refused for the bound; `relay_ack: "yes"` is a 422 (strict boolean); nothing written |
| `test_a_relay_anywhere_in_the_schedule_needs_the_confirmation[second_slot / second_action]` (added after the chain review, C5 (a)) | the exposed value belongs to a light; the relay is in the second slot, or the second action of the same slot: refused without the confirmation (nothing written), exposed with it and recorded |

Changed: `test_tenants_committee_schedules_2740.py::test_a_protected_switch_is_sensitive_for_the_committee` (review F2) exposes its unmarked
relay with `relay_ack=True`.

### Runs

Every run is real, **on the test server** (2026-12-20, 01:58-02:10 UTC), through its memory-aware queue (`slotb`), with
`~/smplwisebms/.venv/bin/python`, in temporary detached copies that were removed afterwards. Nothing ran on the PC; no gate, Docker,
Playwright or WisKey job.

| Run | Where, what | Result |
|---|---|---|
| red | server, copy at `817343e19` (the tests alone on the base code): the new file (8 tests) and `test_tenants_committee_schedules_2740.py` (62) | **8 failed, 62 passed** - the 7 new tests that need the rule (a relay exposed without the confirmation answered 201; every body with `relay_ack` refused 422 `validation`, "extra_forbidden") and the review F2 test (its exposure now sends `relay_ack`); the control "no relay, left out" passes, as it pins what the base already did |
| green | server, copy at `a5e58a935`: the same two files | **70 passed** |
| neighbours | the same copy: `test_tenants_committee_2740.py`, `test_tenants_core_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_janitor.py`, `test_singletons_registered.py`, `test_restore_safety.py`, `test_migrations.py`, `test_tenants_privacy_2690.py`, `test_wire_consumption_2450.py`, `test_routers_table_2440.py` | **261 tests: 260 passed, 1 failed** - the expected migration contiguity test only (`test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`, the provisional `0258` of row SCHEDULES), as on rows UNKNOWN and LEFT-ENABLED |
| static | `ruff check` on `services/committee_schedules.py`, `routers/tenants_committee_items.py` and both test files | clean ("All checks passed!") |

The merge commit `bd873caec` adds only row LEFT-ENABLED's change note (no code), so the runs at `a5e58a935` hold for its code; the
merge `2c43050cd` adds that row's two chain-review tests and its note (no code either) - see the PC runs below.

### Mutations of the rule

Each applied in the green copy (the script refuses a text that does not match exactly once - each reported "APPLIED"), the new test file
run, then restored with `git checkout` (the copy was clean after).

| Mutation | Result | Killed by |
|---|---|---|
| R1 - the check removed (a relay is exposed without the confirmation) | KILLED (4 failed) | the four refusal cases (left out / false x plain / protected) |
| R2 - the confirmation not recorded in the log row | KILLED (1 failed) | "with the confirmation ... who and when" |
| R3 - the confirmation asked of every schedule | KILLED (1 failed) | "a schedule without a relay ... [left_out]" |
| R4 - the router does not pass the body's `relay_ack` on to the service | KILLED (1 failed) | "with the confirmation ... who and when" |

### Runs after the chain review (finding C5 (a), PC, 2026-12-20)

The test server was not available (and not allowed) for this round, and the PC's heavy-job queue was stuck, so - as the coordinator
allowed - the runs below are **on the PC directly**, with the repository's `.venv` (`C:\cloude\smplwisebms\.venv\Scripts\python.exe`,
pytest 9.1.1), from the worktree's `smplwise_vms/backend` (the worktree's own code is the one imported), fake scheduler only, as
`python -m pytest -o addopts= -q -p no:cacheprovider <files> [-k ...]`. The mutants were applied by a script that refuses a text which
does not match exactly once (each reported "APPLIED") and restored with `git checkout -- smplwise/services/committee_schedules.py` after
each run (the worktree was clean after, only the change notes left modified).

| Run | Code | Result |
|---|---|---|
| the new test, `-k relay_anywhere` | the branch code (`8b9c5fa92` + the test) | **2 passed**, 8 deselected |
| N9 - `has_relay` reads the first slot only (`for slot in (cls.get("slots") or ())[:1]`) | mutant, the whole new file | **1 failed, 9 passed** - `[second_slot]` |
| N9b - `has_relay` reads the first action of each slot only (`for res in (slot.get("actions") or ())[:1]`) | mutant, the whole new file | **1 failed, 9 passed** - `[second_action]` |
| both chain files at the merged head `2c43050cd` | `test_tenants_committee_schedules_2740.py` and `test_tenants_committee_schedules_relay_ack_2750.py` | **74 passed** (64 + 10; 10:40 on the loaded PC) - the code of all three rows with every chain-review test |

### Not run

* **This round, on the test server** (not available): the wide neighbours, `ruff` and the full mutation run at the new head. The
  commands, for a detached copy at the branch head on the server (`git worktree add --detach ~/work/ra2750c <head>`, then from its
  `smplwise_vms/backend`):
  * both chain files: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_schedules_2740.py tests/test_tenants_committee_schedules_relay_ack_2750.py`
  * neighbours: `~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q -p no:cacheprovider tests/test_tenants_committee_2740.py tests/test_tenants_core_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_janitor.py tests/test_singletons_registered.py tests/test_restore_safety.py tests/test_migrations.py tests/test_tenants_privacy_2690.py tests/test_schedules_state.py tests/test_wire_consumption_2450.py tests/test_routers_table_2440.py` (expected: one failure, the migration contiguity test, as above)
  * static: `~/smplwisebms/.venv/bin/ruff check smplwise/services/committee_schedules.py smplwise/routers/tenants_committee_items.py smplwise/services/tenants/committee_items.py tests/test_tenants_committee_schedules_2740.py tests/test_tenants_committee_schedules_relay_ack_2750.py`
  * mutants R1-R4, N9, N9b against the new file and L1-L3, N3, N4 against `test_tenants_committee_schedules_2740.py` (the same script), each restored with `git checkout --`
* The board's lines (items 1-4 above) and every frontend check (tsc, eslint, the unit and evidence specs of the board): not this branch.
* The full release gate (the 2.75 train's).
* Any lab, device or real schedule step - not needed and not allowed for this row.

## Migration and rollback

No migration. Rollback: revert `a5e58a935` (and the tests, `817343e19`) **together with** the board's line, else the board's exposures
fail `validation` (see above). Log rows already written keep `relay_ack` in their detail - plain JSON, readable by the older code.

## Questions

None. Built on question 1 = a of the review.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750`:

* `status`: `REVIEW` (built and tested on the branch; the merge, and the board's lines in the same train, are the 2.75 train's)
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 from pilot/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 9331c3d53 (its head dbd7c7574 merged in at bd873caec); review R6 of row UI-2750, question 1 = a - the exposure body gains relay_ack (strict boolean); a schedule with a relay (an action classed switch, plain or protected) is refused 422 tenants_committee_relay_ack without relay_ack true, nothing written; the committee.item_exposed log row and its audit row carry relay_ack true (who = the row's user, when = the row's time); no migration. The board is NOT changed here: until its lines are added (change note, "What the board must send") a relay exposure from the board is refused 422 - binding merge order in the change note. Test server through slotb, fake scheduler only: red 8 failed / 62 passed at 817343e19, green 70 passed at a5e58a935, neighbours 261 tests 260 passed 1 failed (expected: migration contiguity, provisional 0258), ruff clean, 4 of 4 mutants killed (R1-R4). Chain review C5 (a) at 7967e7e98, on the PC directly (the server unavailable), fake scheduler only: a relay in the second slot or as the second action also needs the confirmation - 2 passed; mutants N9 (first slot only) and N9b (first action only) each 1 failed / 9 passed; both chain files at the merged head 2c43050cd 74 passed. Not run: on the server this round (neighbours, ruff, full mutants at the new head - commands in the note), the board's lines and every frontend check, full gate, any lab step. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750-1`:

* `title`: committee schedules - an exposure of a schedule with a relay (plain or protected) needs `relay_ack: true` (else 422
  `tenants_committee_relay_ack`, nothing written); the confirmation is recorded in the `committee.item_exposed` log row and its audit row
  with who and when; a schedule without a relay needs none and records none; the confirmation replaces no other rule
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: the branch head (the rule `a5e58a935`, red tests `817343e19`, chain review test `7967e7e98`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750.md"]`
* test file: `smplwise_vms/backend/tests/test_tenants_committee_schedules_relay_ack_2750.py` (world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - not needed for this row
