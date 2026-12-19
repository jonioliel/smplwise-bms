# TENANTS-COMMITTEE-SCHEDULES-2740 - schedule values the committee may change (Tenant Relations 1B, 2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-2740`, from `origin/pilot/TENANTS-COMMITTEE-SCREEN-2740` 5f65b409c |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 4.1, 5.3, 5.5, 5.6, 6, 7 and 12 (questions Q6, Q7, Q8, Q9, Q11, Q13, Q14) |
| Status | **Built, server side and operator API; no operator panel and no phone screen in this row** (see "What is not in this row"). The server tests were committed before the code (`7434e27cb`); the numbers under "Tests" are from real runs on the PC through the heavy-job limiter |
| Physical effect | **Yes** - a carried-out change edits a schedule that drives devices. Every test runs against the fake scheduler component and bridge (`tests/fake_scheduler.py`); nothing in this row was run against a real system |
| Migration | **0258_tenants_committee_items.sql**, provisional (the change request named 0256; the lead assigned 0258). The train sets the final number at the merge; nothing reads it |
| Owner questions | CR section 12: none answered; the row is built on recommendation (a) of each. New questions at the end of this note |
| Next step | 1. the independent security review (the lead orders it; this row has a physical effect); 2. the train merges the branch after rows SCREEN and MODE (merge notes below); 3. the registry lines at the end go into `management/*.json` (this row does not edit them); 4. a follow-up row for the operator panel and the committee's phone screen; 5. a lab trial only with the owner's explicit approval |

## What changed

### Server

* **Migration 0258** - two tables, three triggers, additive only:
  * `tenant_committee_items`: one value (`start`, `stop` or `duration`, in minutes) of one slot of one schedule, exposed to one
    building's committee, with the bound (`value_min`, `value_max`, `step` from a closed list), the names the committee sees, `sensitive`
    / `lowering` as classified at exposure, the fingerprint of the rest of the schedule, the exposing administrator and the state
    (`active`, `paused`, `needs_exposure`, `withdrawn`). One live item per schedule (a partial unique index).
  * `tenant_committee_changes`: one request (a change or an undo) of a committee seat (membership id and device id) or of a manager, with
    `from` / `to`, the state, why it waits / failed / was declined (closed words), who decided, whose rights carried it out (`authority`),
    and the schedule operation that wrote it.
  * Triggers: the state moves **forward only** (`queued` -> `waiting_approval` / `applying` / `failed` / `expired` / `withdrawn`;
    `waiting_approval` -> `applying` / `declined` / `expired` / `withdrawn`; `applying` -> `applied` / `failed` / `unknown`; `unknown` ->
    `applied` / `failed`; `applied` -> `undone`); what was asked never changes; a live request, or any row of the last 28 days, is never
    deleted.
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
    revision. The schedule is read fresh for every exposure.
  * carrying a change out (`run_due`): every rule again on a fresh read (seat, phone kind, item state, mode, sensitivity, bound, step,
    cap, the exposer's standing authority, the schedule's presence, class and fingerprint, `from` = current value). Any mismatch fails
    closed; a schedule changed outside, gone, or an exposer who lost the rights stops the item (`needs_exposure`) until a system
    administrator exposes it again. Then the edit goes through the **existing** `schedule_ops.update` (rights, validation, door guard,
    identity check, lowering confirmation, step-up, the signed bridge call, the audit row) in an empty context, on the exposer's standing
    authority; a sensitive or lowering content never runs that way (it waits for a manager).
  * unknown outcomes: nothing was sent unless the schedule operation row exists (written right before the bridge call). A refusal of the
    component is a plain failure; a lost answer makes the request `unknown`, settled by ONE read (the new value = applied, the old value
    = not applied, anything else = the value moved) - **never sent again**. Unreadable: stays `unknown`; the janitor reads it again.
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

## Security

* **The gate only records.** The gate module imports only the tenants' own rules (`committee`, `committee_items`, allowed for that file
  alone in `tests/test_tenants_gate_attacks_2690.py`); a test of this row also parses both modules and refuses any schedule, rbac,
  router, identity, auth or bridge import. The executor lives outside the tenants package.
* **No borrowed authority.** An immediate change runs on the exposer's standing authority, re-checked at every change (an active account,
  `tenants.committee.expose` on the building, `schedule.manage`, the rights over the CURRENT content), in an empty context: no request,
  no session, no step-up proof of anyone is borrowed. Sensitive or lowering content never runs that way.
* **Fail closed.** Every mismatch at the second check fails the request without sending; a schedule changed outside stops the item.
* **Never sent twice.** One operation key per request (`tc-<change id>`): a repeat is answered by the schedule path's own replay; an
  unknown outcome is decided by a read only.
* **Uniform 404** for every gate route without a seat that may change schedules, and for an item of another building.
* **Content-free logs.** The activity rows carry ids, closed words and minutes only (no names, no numbers); the change request itself is
  not in the audit log, every decision is.
* **Privacy decisions.** Both tables are "not about a person" for the copy (a schedule value; the committee seat's act, whose person part
  is the activity row on the card); a request keeps an opaque membership id and device id after the card's erasure (nothing links them
  back). Backup: in the project's archive; after a restore every item needs re-exposure and every open request expires.
* **Limits.** One open request per item; the daily cap per item (`committee.schedules_per_day`); the "limited" row once per item, kind
  and day; the gate's own body cap per route (512 / 256 bytes).

## Physical impact

* A carried-out request **changes when devices act** (the start, the stop or the length of one slot of one schedule) - never which device,
  which action, which days or which conditions: everything else of the schedule is covered by the fingerprint and kept as stored.
* What may be exposed is limited to classes the product fully understands, **never alarm, siren or lock**; a door, gate or garage is
  sensitive: **every change of it waits for a manager**, who confirms the lowering explicitly.
* A change is applied only through the existing schedule path, with its door guard and its sensitive flag to the bridge.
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

**The one expected failure:** `test_tenants_privacy_2690.py::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`
fails on this branch alone because the provisional number 0258 leaves 0255-0257 free; it passes once the train renumbers (merge notes).

Static: `ruff check` (the package's pyflakes lane) clean on every changed Python file.

## Not run

* **The red run** of the new test file: committed before the code (`7434e27cb`), but the run was killed while it waited in the heavy-job
  queue (both slots busy); not recorded.
* **Any lab or real-system step**: no schedule of a real installation was read or changed. NOT_RUN; a trial needs the owner's explicit,
  task-specific approval (a non-sensitive light schedule, one change, one undo, with the owner watching).
* **The full gate** (the whole server suite and the browser suite): the train's gate runs it.
* **The independent security review**: required before the merge (physical effect); the lead orders it.
* **Frontend** checks (eslint, tsc, unit, Playwright): no frontend source changed except the generated wire file.

## Merge notes

* Migration number 0258 is provisional. `scripts/release_check.py` ("migrations contiguous") fails while 0255-0257 are free: the train
  renumbers it into the next free number after rows MODE and STEPUP (nothing reads the number).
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
7. **A timeout after which the read shows the old value.** (a) "not applied" at once - the member may ask again; (b) keep it unknown for
   ten minutes and read again.
8. **The operator panel and the committee's phone screen.** (a) a follow-up row: the exposure dialog, the waiting requests with approve /
   decline, and the phone screen together with row MODE's committee mode; (b) add the operator panel to this row before the merge.
9. **The migration number.** (a) the train sets it at the merge (0258 now); (b) keep 0256 as the change request said.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-2740`:

* `status`: `REVIEW` (the independent security review is required before the merge: physical effect)
* `evidence` (one line): `2026-12-19: branch pilot/TENANTS-COMMITTEE-SCHEDULES-2740, red tests 7434e27cb (run NOT recorded: killed in
  the heavy-job queue), code ab723fe8c, fixes dc1695d7b; PC through run_heavy, against the fake scheduler only: the row's file and 14 neighbour files 398 tests, 394 passed, 4 failed (fixed: 2 test-helper, 1 registry list; 1 expected: migration contiguity, from the provisional number); after the fixes the row's file and the registry test 41 passed. Migration 0258 provisional.
  API only (no operator panel, no phone screen). Not run: full gate, any lab step, security review. Change note
  docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md.`

`management/test_catalog.json`, a new row `AT-TENANTS-COMMITTEE-SCHEDULES-2740-1`:

* `title`: committee schedule values - exposure rules, the gate records only, the executor checks again and fails closed, unknown
  outcomes read never resent, approval, decline, undo, the janitor
* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.74 release gate is the proof)
* `commit`: `dc1695d7b` (code `ab723fe8c`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_schedules_2740.py` (world: `tests/committee_items_world.py`)
* lab: `NOT_RUN` - needs the owner's explicit approval (one non-sensitive light schedule, one change and one undo, the owner watching)
