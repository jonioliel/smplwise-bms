# TENANTS-COMMITTEE-SCHEDULES-2740 - schedule values the committee may change (Tenant Relations 1B, 2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-2740`, from `origin/pilot/TENANTS-COMMITTEE-SCREEN-2740` 5f65b409c |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 4.1, 5.3, 5.5, 5.6, 6, 7 and 12 (questions Q6, Q7, Q8, Q9, Q11, Q13, Q14) |
| Status | **Built, server side and operator API; no operator panel and no phone screen in this row** (see "What is not in this row"). Independent security review 2026-12-19: **approved with fixes**; the fixes are in (red tests `0b86417df`, fixes `2e4b82469`; section "Security review - what was done"). The numbers under "Tests" are from real runs on the PC through the heavy-job limiter |
| Physical effect | **Yes** - a carried-out change edits a schedule that drives devices. Every test runs against the fake scheduler component and bridge (`tests/fake_scheduler.py`); nothing in this row was run against a real system |
| Migration | **0258_tenants_committee_items.sql**, provisional (the change request named 0256; the lead assigned 0258). Train 2.73 holds 0254 and 0255 (other tables), so row SCREEN's 0254 moves too: the 2.74 train sets this row's final number after SCREEN's and MODE's. Nothing reads the number; no foreign key to another committee table; every statement is `IF NOT EXISTS` |
| Owner questions | CR section 12: none answered; the row is built on recommendation (a) of each. New questions at the end of this note |
| Next step | 1. the 2.74 train merges the branch after rows SCREEN and MODE and sets the migration number (merge notes below); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. a follow-up row for the operator panel and the committee's phone screen - with its own security review, and showing the warnings listed under "For the follow-up row"; 4. a lab trial only with the owner's explicit approval |

## What changed

### Server

* **Migration 0258** - two tables, six triggers, additive only:
  * `tenant_committee_items`: one value (`start`, `stop` or `duration`, in minutes) of one slot of one schedule, exposed to one
    building's committee, with the bound (`value_min`, `value_max`, `step` from a closed list), the names the committee sees, `sensitive`
    / `lowering` as classified at exposure, the fingerprint of the rest of the schedule, the exposing administrator and the state
    (`active`, `paused`, `needs_exposure`, `withdrawn`). One live item per schedule (a partial unique index).
  * `tenant_committee_changes`: one request (a change or an undo) of a committee seat (membership id and device id) or of a manager, with
    `from` / `to`, the state, why it waits / failed / was declined (closed words), who decided, whose rights carried it out (`authority`),
    the schedule operation that wrote it, and `sent_at` (when it was handed to the schedule update path).
  * Triggers, worded as exactly what they hold: an UPDATE moves the state **forward only** (`queued` -> `waiting_approval` / `applying` /
    `failed` / `expired` / `withdrawn`; `waiting_approval` -> `applying` / `declined` / `expired` / `withdrawn`; `applying` -> `applied` /
    `failed` / `unknown`; `unknown` -> `applied` / `failed`; `applied` -> `undone`), never changes what was asked, and writes `authority`,
    `decided_by`, `decided_at`, `op_id`, `sent_at` once; an INSERT of an id that exists is skipped in both tables (so `INSERT OR REPLACE`
    rewrites nothing), and so is a request of an item that is not there; a live request, or any row of the last 28 days, is never deleted.
    A row may be inserted in any state (a restore merges the archive's rows as they were and then closes the open ones); the items table
    has no update trigger (its edits are the application's, judged on a fresh read of the schedule).
* **`services/tenants/committee_items.py`** (new, inside the tenants package, safe for the gate): the value kinds, the bound and step
  rules, the rows and their forward moves, the daily cap (a rolling 24 hours per item; an undo is not counted), the undo window
  (`committee.undo_hours`), where a request starts (`waiting_approval` for a sensitive item or a building in `approval` mode, else
  `queued`), the "limited" log row (one per item, kind and day), `after_restore`, and the executor's wake-up hook. It imports nothing of
  the schedules, identities or routers.
* **`services/tenants/gate_committee_items.py`** (new; the name was reserved in `registry.GATE_ROUTER_MODULES` by row SCREEN) - four
  gate routes under `/r/api/c/items`: the list, ask for a value, ask to undo, withdraw a request. **They only record**: 202 with the
  request's state, never "applied". The seat is read again on every call (`committee.seat`: membership, approved phone, committee mode,
  `committee.schedules`, the capacity) and, while `committee.schedules_devices` is `app`, only an attested app key passes; anything else
  is the uniform 404. `from` must be the current value (409 `value_moved` with the current value), `to` inside the bound (422
  `out_of_bound`) and on the step (422 `off_step`); one open request per item (409 `change_pending`); the daily cap (429 `limited`); the
  client request id is answered once (`write_once`). The executor is woken after the transaction closed.
* **`services/committee_schedules.py`** (new, deliberately OUTSIDE the tenants package so no gate module can import it) - the operator
  side and the executor:
  * exposing: `tenants.committee.expose` on the building and `schedule.manage` / the schedule rights over every action (via
    `schedule_view.core_reasons`: `schedule.sensitive` for a sensitive one, the control rights); refused: alarm, siren and lock actions (by
    class or by domain), scripts, scenes and anything not fully understood, a sun time, a point action's stop or duration, a bound that
    does not hold the current value on its step or that could cross another fixed slot, a second live item of the schedule, a stale
    revision. Helpers (`input_*`, counters, timers) are opaque like scripts: automations the product does not see may read them. A
    schedule acting on a device that carries the switch-protection mark is sensitive for the committee (every change waits for a
    manager). The schedule is read fresh for every exposure.
  * changing a bound: a bound that offers a value the old one did not moves the responsibility (`exposed_by`, the standing authority of
    later immediate changes) to the administrator who widened it, with the log row; narrowing, names and pause do not.
  * carrying a change out (`run_due`): every rule again (seat, phone kind, item state, mode, bound, step, cap, the exposer's standing
    authority) - before the schedule read AND again after it, because the read releases the write lock - and on the fresh read the
    schedule's presence, class, sensitivity and fingerprint and `from` = current value. Any mismatch fails closed; a schedule changed
    outside, gone, or an exposer who lost the rights stops the item (`needs_exposure`) until a system administrator exposes it again.
    Then the edit goes through the **existing** `schedule_ops.update` (rights, validation, door guard, identity check, lowering
    confirmation, step-up, the signed bridge call, the audit row) in an empty context, on the exposer's standing authority. Never that
    way: a sensitive or lowering content (a protected device included) and a **disabled** schedule (an edit may leave it enabled) - both
    wait for a manager. When the update path answers that a disabled schedule stayed enabled (`not_disabled`), the item stops
    (`left_enabled`) with its log row.
  * unknown outcomes: nothing was sent unless the schedule operation row exists (written right before the bridge call). A refusal of the
    component is a plain failure; a lost answer makes the request `unknown`, settled by a read - the new value = applied; anything
    other than the old value = the value moved; the old value = not applied only once 180 seconds passed since the hand-over
    (`UNKNOWN_HOLD_S`: the component may apply it late, so the janitor reads again first). **Never sent again.** Unreadable: stays
    `unknown`; the janitor reads it again.
  * approving, declining (a closed reason) and a manager's undo: synchronous, on the manager's own rights and request (his step-up, his
    explicit lowering confirmation), with `tenants.committee.approve` on the building.
  * the janitor step: queued requests nothing took, requests nobody approved within 24 hours expire, stale `applying` rows become
    `unknown` and are read, the items' values are refreshed from the cache (a value changed outside inside the bound is learned; any other
    change stops the item), settled rows are pruned after `retention.activity_months`.
* **`routers/tenants_committee_items.py`** + **`wire/tenants_committee_items.py`** (new) - ten operator routes under
  `/tenants/committee/`: items, candidates, preview, expose, change (bound, names, pause), withdraw, the requests list, approve, decline,
  undo. The module's uniform 404 while it is off comes first. Generated: `frontend/src/api/generated/wire-tenants-committee-items.ts`,
  `contracts/API_INVENTORY.md`.
* The schedule audit row of a committee change carries `via: tenants.committee`, `committee_item`, `committee_change`,
  `committee_member` and `committee_kind`.

### What is not in this row

* **No operator panel** in the committee screen's third column (the registry `committee-panels.ts` stays empty: "no exposed items"). The
  ten routes are ready for it. Not built here: a UI change needs its pixel baselines refreshed on the runner before it joins a train,
  and the runner is off in this wave; the panel also needs a new language catalogue and its packs (recommendation in the questions).
* **No phone screen** for committee mode (the residents' page and the app): the four gate routes are ready.

### For the follow-up row (the operator panel)

* The exposure preview shows an explicit warning when the schedule is sensitive for the committee because a device carries the
  switch-protection mark ("a protected relay: every change will wait for a manager"), and when the schedule is disabled (every change
  waits for a manager; an item stops if a change left it enabled). The preview answer has `sensitive` and `enabled` today; the panel row
  may add the reason.
* The review's opinion on question 3: the preview should also say when a device of the schedule is placed in another building.
* In `approval` mode a member's undo waits for a manager and may be approved after the undo window: one line in the panel's text.

## Security

* **The gate only records.** The gate module imports only the tenants' own rules (`committee`, `committee_items`, allowed for that file
  alone in `tests/test_tenants_gate_attacks_2690.py`); a test of this row also parses both modules and refuses any schedule, rbac,
  router, identity, auth or bridge import. The executor lives outside the tenants package.
* **No borrowed authority.** An immediate change runs on the exposer's standing authority, re-checked at every change, before and after
  the schedule read (an active account, `tenants.committee.expose` on the building, `schedule.manage`, the rights over the CURRENT
  content), in an empty context: no request, no session, no step-up proof of anyone is borrowed. Sensitive or lowering content, a
  protected device and a disabled schedule never run that way.
* **Fail closed.** Every mismatch at the second check fails the request without sending; a schedule changed outside stops the item.
* **Never sent twice.** One operation key per request (`tc-<change id>`): a repeat is answered by the schedule path's own replay; an
  unknown outcome is decided by a read only.
* **Uniform 404** for every gate route without a seat that may change schedules, and for an item of another building.
* **Content-free logs.** The activity rows carry ids, closed words and minutes only (no names, no numbers); the change request itself is
  not in the audit log, every decision is.
* **Privacy decisions.** Both tables are "not about a person" for the copy (a schedule value; the committee seat's act, whose person part
  is the activity row on the card); a request keeps an opaque membership id and device id after the card's erasure (nothing links them
  back). Backup: in the project's archive, merged by every restore (never emptied, like the activity log); after a restore every item
  needs re-exposure and every open request expires.
* **Limits.** One open request per item; the daily cap per item (`committee.schedules_per_day`); the "limited" row once per item, kind
  and day; the gate's own body cap per route (512 / 256 bytes).

## Security review - what was done

The independent security review (2026-12-19, kept outside the repository) approved the row **with fixes**. Each finding, what this row
did, and the test that pins it (`tests/test_tenants_committee_schedules_2740.py`; written red first in `0b86417df`, fixed in
`2e4b82469`):

| Finding | What was done | Test |
|---|---|---|
| F1 (high) - a `replace` restore was refused once one committee request existed (the requests' delete trigger) | Both tables are merged by every restore, like the activity log (`backup_lists.APPEND_ONLY`): a row that is there stays as it is (its state included); the migration skips an archive row of an id that exists or of an item that is not there; `after_restore` then stops every item and expires every open request | `test_a_restore_merges_the_committee_rows_and_closes_the_open_ones_in_both_modes[replace, merge]` - through the real restore route, twice per mode |
| F2 - a relay or a helper was plain content | Helpers (`input_*`, counters, timers) are opaque like scripts and scenes: never exposed. A device carrying the switch-protection mark (any mark) makes the schedule sensitive for the committee: at exposure, in the candidates and the preview, and on every change. The follow-up panel's preview shows an explicit warning (section "For the follow-up row") | `test_a_helper_is_never_exposed`, `test_a_protected_switch_is_sensitive_for_the_committee` |
| F3 - a change of a disabled schedule could leave it enabled, silently | On standing authority a disabled schedule waits for a manager (wait reason `disabled`); when the update path answers `not_disabled`, the item stops (`left_enabled`) with its log row | `test_a_disabled_schedule_is_never_changed_on_standing_authority`, `test_a_disabled_schedule_the_update_path_left_enabled_stops_the_item` |
| F4 - the second check ran before the read released the lock | The seat, the item state, the bound and step, the daily cap and the standing authority are judged again after the schedule read, on the rows as they are then | `test_what_changed_while_the_schedule_was_read_is_judged_again[bound, seat]` (a second connection writes while the read is in flight) |
| F5 - the triggers did not hold everything the header said | The header now says exactly what is enforced; an INSERT of an existing id is skipped in both tables (no `INSERT OR REPLACE` rewrite); `authority`, `decided_by`, `decided_at`, `op_id`, `sent_at` are written once. The items table stays without an update trigger (recorded in the header) | `test_the_rows_are_written_once_whatever_the_insert_says` |
| F6 - a widened bound still ran on the first exposer's name | A bound that offers a value the old one did not moves `exposed_by` to the administrator who widened it (narrowing, names and pause do not); the log row lists it | `test_a_wider_bound_moves_the_responsibility_to_the_one_who_widened_it` |
| F7 - an unknown outcome was settled by one immediate read | Question 7 changed to (b): an old value read within 180 seconds of the hand-over keeps the request `unknown`; the janitor reads again; never sent again | `test_a_timeout_before_the_change_is_held_then_failed_by_a_later_read_and_never_retried` (was the "failed at once" test), `test_a_change_the_component_made_late_is_found_by_the_next_read_and_never_sent_again` |
| F8 - four mutants survived | Four tests, each red under its mutant (run 4 below): step-up on approve and decline (M3) and on expose (M3b); a plain item whose device became a gate (M4); an exposer who keeps the schedule rights but loses only `tenants.committee.expose` (M7) | `test_approving_asks_for_step_up_when_it_is_on_and_nothing_moves`, `test_exposing_asks_for_step_up_when_it_is_on_and_nothing_is_written`, `test_a_plain_item_whose_device_became_a_door_waits_and_turns_sensitive`, `test_an_exposer_who_keeps_the_schedule_rights_but_loses_the_expose_permission_stops_the_item` |
| F9 - immediate changes spend the exposer's own write limit and carry his name in the schedule audit | Recorded, not changed: the audit details already say `via: tenants.committee` with the item, change and member. Recommended for a follow-up row: a rate bucket of its own for `via: tenants.committee`, and the audit views showing the `via` next to the actor | - |
| I1 - the import test saw direct imports only | Added: a fresh interpreter imports the gate module alone; no schedule, rbac, router, auth, step-up, bridge or service-identity module is loaded and no wake hook is registered | `test_importing_the_gate_module_alone_loads_no_schedule_identity_or_router_code` |
| I2 - a malformed body answers 422 before the uniform 404 | Recorded: it reveals only that the route exists (the source is public); the gate family validates the body first everywhere | - |
| I3 - "one open request per item" is a rule of the code | Recorded: a manager's undo racing a member's request ends safely (the later one fails `value_moved`); a partial unique index on the open states would make it a fact - a follow-up | - |
| I4 - an archive's `applying` / `unknown` rows | Recorded: they are settled by a read only, never by a write (the hold does not apply: they carry an old hand-over time) | - |
| I5 / I5b - an undo that waits; a manager's undo that could not start | Recorded: I5 is a line in the follow-up panel's text; I5b (the row stays waiting when the second pass raised, a manager can decline it) - to be closed in the error path by the follow-up row | - |
| I6 - a replaced device behind the same entity id | Recorded: inherent to the platform; the class is judged again on every change | - |
| I7 - the migration number | Merge notes | - |

## Physical impact

* A carried-out request **changes when devices act** (the start, the stop or the length of one slot of one schedule) - never which device,
  which action, which days or which conditions: everything else of the schedule is covered by the fingerprint and kept as stored.
* What may be exposed is limited to classes the product fully understands, **never alarm, siren or lock**; a door, gate or garage is
  sensitive: **every change of it waits for a manager**, who confirms the lowering explicitly.
* A change is applied only through the existing schedule path, with its door guard and its sensitive flag to the bridge.
* On standing authority a change never edits a disabled schedule (an edit may leave it enabled) and never acts on a device carrying the
  switch-protection mark: both wait for a manager. Helpers are never exposed.
* An unknown outcome is read, never resent; a failure leaves the schedule as it was.
* **Nothing in this row touched a real system.** Every lab step is NOT_RUN and needs the owner's explicit approval (below).

## Tests

All runs on the PC through the heavy-job limiter (`run_heavy.sh`), against the fake scheduler component and bridge only; nothing
reached a network, Home Assistant or a device.

| Run | Files | Result |
|---|---|---|
| red | `test_tenants_committee_schedules_2740.py` at `7434e27cb` (before the code) | NOT recorded: the job was killed while it waited in the queue |
| 1 | the row's file and twelve neighbours | stopped after 30 failures: every exposure test failed at the test world's revision read (the schedules cache was still empty: it fills on the first read). Fixed in the world |
| 2 | the row's file (40 tests) and 14 neighbour files: committee, privacy, gate, gate attacks, core, janitor, migrations, migration downgrade, singletons, step-up gates, routers table, wire ratchet, wire route coverage, wire consumption | **398 tests: 394 passed, 4 failed** - two from the test's role helper (a sensitive permission given in the plain list), one from the tenants registry test that lists the present gate modules (now names this row's), and the migration contiguity test (below) |
| 3 | the row's file (40 tests) and the registry test, after the fixes (`dc1695d7b`) | **41 passed** |
| review: red | the row's file (56 tests) on a snapshot of `0b86417df` (the review's tests, the code before the fixes) | **11 failed, 45 passed** - exactly the fix tests, each for its finding: the `replace` restore refused (`restore_refused` / `tenant_committee_change_kept`); `INSERT OR REPLACE` rewrote both rows and the orphan request raised a foreign-key error; the helper exposed (201); the protected switch's preview not sensitive; the disabled schedule applied on standing authority; the item left active after `not_disabled`; the narrowed bound and the suspended seat both `applied`; `exposed_by` still the first exposer; after the timeout `failed` instead of `unknown` (twice). The `merge` restore, the four F8 tests and the import test passed (they pin behaviour the code already had; their red is the mutation runs) |
| review: mutants | each mutant on a snapshot of `2e4b82469`, only its tests | **5 of 5 killed**: M3 (no step-up guard on approve / decline / undo) - `test_approving_asks_for_step_up...` failed; M3b (none on expose / change / withdraw) - `test_exposing_asks_for_step_up...` failed; M4 (sensitive content on the fresh read no longer waits) - the door test (the change went out and was refused) and the protected-switch test (applied) failed; M7 (`tenants.committee.expose` not re-checked) - `applied` instead of `authority_lost`; MI1 (a schedule import added to `settings_doc`, which the gate module imports) - the run-time import test failed, the AST import test passed (it cannot see it) |
| review: green | the worktree at `2e4b82469`: the row's file (56) and 14 neighbour files - committee, core, privacy, privacy on behalf, gate attacks, janitor, step-up gates, singletons, migrations, migration downgrade, backup, backup drill, restore safety, restore foreign keys | **417 tests: 416 passed, 1 failed** - the expected migration contiguity test only (0258 provisional: "at index 254: 258 != 255"). `ruff check` clean |

**The one expected failure:** `test_tenants_privacy_2690.py::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`
fails on this branch alone because the provisional number 0258 leaves a gap; it passes once the train renumbers (merge notes).

Static: `ruff check` (the package's pyflakes lane) clean on every changed Python file.

## Not run

* **The first red run** of the new test file (`7434e27cb`) was killed in the heavy-job queue; the reviewer ran it afterwards: 0 passed,
  1 failed, 35 errors, all the same missing module (uniform: "no code, no pass"). The review's tests have their own red run above.
* **Any lab or real-system step**: no schedule of a real installation was read or changed. NOT_RUN; a trial needs the owner's explicit,
  task-specific approval (a non-sensitive light schedule, one change, one undo, with the owner watching).
* **The full gate** (the whole server suite and the browser suite): the train's gate runs it.
* **How the real scheduler component behaves** on an edit of a disabled schedule (F3), on a late answer (F7) and with a slow read (F4):
  the fixes rest on the update path's own comments and on the fake; not measured on a real system.
* **Frontend** checks (eslint, tsc, unit, Playwright): no frontend source changed except the generated wire file.

## Merge notes

* Migration number 0258 is provisional. Train 2.73 holds 0254 and 0255 (other tables), so row SCREEN's 0254 moves too; the 2.74 train
  renumbers this row's migration into the next free number after SCREEN's and MODE's (nothing reads the number; no foreign key to another
  committee table). `scripts/release_check.py` ("migrations contiguous") and the privacy contiguity test fail on this branch alone until
  then.
* The review fixes add one line to the shared `services/tenants/backup_lists.py` (`APPEND_ONLY` lists the two committee tables) and its
  docstring.
* Small edits in shared files (one or two lines each): `routers/__init__.py` (the Mount), `services/janitors.py` (one step) and
  `tests/test_janitor.py` (its golden line), `services/tenants/retention.py` (two rules), `services/tenants/backup_lists.py` (two PROJECT
  tables and the `after_restore` call), `services/tenants/gate_privacy_data.py` (two NOT_ABOUT_A_PERSON tables),
  `tests/test_tenants_core_2690.py` (the present gate modules now include this row's), `tests/test_tenants_gate_attacks_2690.py` (a per-file allowance for `gate_committee_items.py`, and the tenants branch of the check now
  reads the per-file list), `scripts/gen_wire_types.py` (one line), `tests/singletons_constant_tables.txt` (one line: the executor's wake-up registry). Generated: `wire-tenants-committee-items.ts`, `API_INVENTORY.md` -
  a conflict is resolved by re-running the generator.
* Row MODE edits the same allow-list test (its own gate module) and may add `committee` to the common list; either way this row's
  per-file line stays valid.

## Questions for the owner (recommendation first)

Built on the recommendation (first option) of each; an unanswered question keeps it.

1. **How many values of one schedule may be exposed?** (a) one per schedule - the fingerprint of one value would break with every change
   of another; (b) several, each with its own fingerprint rule.
2. **Scripts and scenes in a schedule.** (a) never exposed - what they drive can change without the schedule changing; (b) allowed when
   the script or scene is not sensitive.
3. **Must the schedule's devices be in the committee's building?** (a) no check - the system administrator who exposes decides; (b) every
   device of the schedule must be placed in that building.
4. **A request nobody approved.** (a) expires after 24 hours (a stale value is never applied days later); (b) a setting.
5. **The daily cap.** (a) per item, a rolling 24 hours, committee changes only (an undo is not counted; a declined or withdrawn request
   is); (b) a calendar day.
6. **A manager's undo.** (a) no time window (the manager holds the schedule rights anyway), but only the item's last applied change while
   its value is still current; (b) the committee's window too.
7. **A timeout after which the read shows the old value.** **Changed to (b) after the security review** (the lead's decision): the
   request stays `unknown` (the item busy) for a short hold - 180 seconds after it was handed over - and is read again before it counts
   as "not applied"; never sent again. The other option was (a) "not applied" at once.
8. **The operator panel and the committee's phone screen.** (a) a follow-up row: the exposure dialog, the waiting requests with approve /
   decline, and the phone screen together with row MODE's committee mode; (b) add the operator panel to this row before the merge.
9. **The migration number.** (a) the train sets it at the merge (0258 now); (b) keep 0256 as the change request said.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-2740`:

* `status`: `REVIEW` (the independent security review approved it with fixes, which are in; the merge is the 2.74 train's)
* `evidence` (one line): `2026-12-19: branch pilot/TENANTS-COMMITTEE-SCHEDULES-2740; security review approved with fixes - F1-F8 and I1 addressed (red tests 0b86417df, fixes 2e4b82469); PC through run_heavy, fake scheduler only: red 11 failed / 45 passed (exactly the fix tests), 5 of 5 mutants killed (M3, M3b, M4, M7, MI1), green the row's file and 14 neighbour files 417 tests, 416 passed, 1 failed (expected: migration contiguity, provisional 0258). API only (no operator panel, no phone screen). Not run: full gate, any lab step. Change note docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-2740-1`:

* `title`: committee schedule values - exposure rules, the gate records only, the executor checks again (also after the read) and fails
  closed, unknown outcomes held and read never resent, approval, decline, undo, the janitor, restore merges
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.74 release gate is the proof)
* `commit`: the branch head (review fixes `2e4b82469`; code `ab723fe8c`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py` (world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - needs the owner's explicit approval (one non-sensitive light schedule, one change and one undo, the owner watching)
