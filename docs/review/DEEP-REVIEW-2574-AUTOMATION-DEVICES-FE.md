# DEEP-REVIEW-2574 - AUTOMATION-DEVICES-FE, sixth pass (id prefix `R6AD`)

Read-only review of four fix rows before they join `release/2570-train` (train head read: `9688a783b`). No sub-agents. Nothing was run
anywhere - no pytest, node, tsc, Playwright, runner job: every statement below is **by reading**; "CONFIRMED" means the path was read end
to end with its callers, never that a test was executed (tests: NOT_RUN). The only commands used were `git fetch / show / diff / log /
merge-tree` and `grep`.

| Row | Head read | Merge base with the train | State against the train head |
|---|---|---|---|
| `pilot/FIX-AUTOMATION3-2571` | `58940ef64` (read in full at `09097bed8`, then the one-line commit on top) | `089f63429` | 2 commits behind; merges without a textual conflict |
| `pilot/FIX-VD4-2572` | `7c648ee74` | `4a0548a07` | 43 commits behind; 1 textual conflict (R6AD-11) |
| `pilot/FIX-WA3-2572` | `63c5bec79` (read in full at `15f195ff4`, then the rebase delta) | `9688a783b` | on the train head; merges cleanly; **gate-red as it is (R6AD-01)** |
| `pilot/FIX-FE4-2572` | `d44c4ba9a` | `089f63429` | 2 commits behind; 1 textual conflict (R6AD-11) |

Bridge check asked for FIX-AUTOMATION3-2571: **unchanged**. `custom_components/smplwise_bridge` and
`smplwise_vms/integration/smplwise_bridge` have the same tree id on the row and on the train (`576d80c33...` both, both copies), and no
path of any of the four rows' diffs contains `smplwise_bridge`.

## 1. Summary

| Id | Severity | Status | Row | Title | File:line (at the head read) |
|---|---|---|---|---|---|
| R6AD-01 | high (release gate) | CONFIRMED by reading | FIX-WA3-2572 | Migration `0229` with no `0228` on the train: the contiguity test and `release_check` fail | `smplwise_vms/backend/smplwise/migrations/0229_door_emergency_attempt_by.sql`; `tests/test_migrations_263_upgrade.py:46-48`; `scripts/release_check.py:670-671` |
| R6AD-02 | medium | CONFIRMED by reading | FIX-WA3-2572 | "Release again" is never offered for the door it matters most for: an emergency OPEN whose release ended UNKNOWN | `services/door_emergency.py:508-521`, `:806`, `:844-862`, `:890-899` |
| R6AD-03 | medium | CONFIRMED by reading | FIX-AUTOMATION3-2571 | Turning OFF an automation made from a blueprint (or holding a sensitive step of unknown target) now needs the strongest rights installation-wide | `services/automation_ops.py:1073-1082`; `services/automation_scope.py:370-375`, `:1146-1182`, `:1052-1058` |
| R6AD-04 | medium | CONFIRMED by reading | FIX-AUTOMATION3-2571 | Schedule run-now: only a time-out is "unknown"; a dropped link or a 5xx after the send is audited `denied`, retryable, and the run gap is released | `services/schedule_ops.py:826-836`, `:355-363`; `services/ha_client.py:259-273` |
| R6AD-05 | medium (process) | CONFIRMED by reading | all four | No row states a real test result; FIX-FE4-2572 has no change note; the FIX-AUTOMATION3 head before `58940ef64` did not parse | `docs/changes/FIX-AUTOMATION3-2571.md` ("(filled in below)"), `FIX-VD4-2572.md` ("RESULTS_BELOW"), `FIX-WA3-2572.md` ("RESULTS_PLACEHOLDER"); `services/schedule_view.py:648` at `09097bed8` |
| R6AD-06 | low | CONFIRMED by reading | FIX-VD4-2572 | The unknown-settle back-off is set by ANY failed read, so one row whose own path is not readable holds back every other row of that recorder | `services/nvr_write.py:333-347`, `:361-373`; `services/nvr.py:112-118` |
| R6AD-07 | low | CONFIRMED by reading | FIX-WA3-2572 | The change note contradicts the code in two places (WA3-01 "account need not be active"; WA3-09 "a LOCK refuses a new lease") | `docs/changes/FIX-WA3-2572.md:22,34-36,77`; `services/wiskey_emergency_direct.py:140-142`; `services/capture_lease.py:206-218` |
| R6AD-08 | low | CONFIRMED by reading | FIX-AUTOMATION3-2571 | `nested_run_gate` passes the empty entity id of an unknown-target step to `control_reasons` (the other call sites filter it): fails closed, wrong code and sentence | `services/schedule_ops.py:874` |
| R6AD-09 | low | PLAUSIBLE | FIX-AUTOMATION3-2571 | A locked step `homeassistant.turn_on / toggle` of a siren or a door-class cover is not a sensitive step (no confirmation, not in `sensitive_classes`) | `services/automation_scope.py:498-508` |
| R6AD-10 | low | PLAUSIBLE | FIX-WA3-2572 | `_unverified_back` also runs when the crash happens during the AUTOMATIC rollback, on a tree that was started, without the storage restore | `services/wiskey_managed_install.py:1031-1043`, `:1046-1058`, `:1156-1172` |
| R6AD-11 | low | CONFIRMED (`git merge-tree`) | FIX-VD4-2572, FIX-FE4-2572 | Textual conflicts with the train head | `frontend/src/i18n/lang/en/i18n/msg/media.ts`; `frontend/src/water/access.ts` |
| R6AD-12 | low | CONFIRMED by reading | FIX-FE4-2572 + FIX-VD4-2572 | FE4-07 (alarm "lost answer") is complete only together with FIX-VD4-2572's server half | `frontend/src/api/physical-outcome.ts:58-62`; `routers/alarm.py:507-514` (VD4) |

Counts: critical 0, high 1, medium 4 (1 process), low 7 (2 PLAUSIBLE).

**Rows that must NOT join the train as they are:** `pilot/FIX-WA3-2572` (R6AD-01: the gate fails deterministically until the migration
is `0228`). The other three may join after the trivial conflict resolutions of R6AD-11; R6AD-03 and R6AD-04 should be fixed or decided
before the release, R6AD-05 before anyone calls the rows tested.

## 2. Findings

### R6AD-01 (high, release gate) - FIX-WA3-2572: migration 0229 leaves a hole at 0228

The train's last migration is `0227_mobile_unifiedpush.sql`. The row adds `0229_door_emergency_attempt_by.sql`; its header says "0228 is
taken by pilot/CAL-BILL-2580 (2.58); renumber at the train if another branch takes it". That branch is not part of 2.57, so after the merge
the directory holds 1..227 and 229.

- `smplwise_vms/backend/tests/test_migrations_263_upgrade.py:46-48` `test_the_release_numbers_are_contiguous_and_final`:
  `assert numbers == list(range(1, numbers[-1] + 1))` - fails.
- `scripts/release_check.py:670-671` `check("migrations contiguous", ...)` - fails.

`Database.migrate` itself (`db.py:1016-1035`) tolerates the hole, so the row's own tests can be green while the release gate is red.
A second effect if it shipped like this: an installation records version 229; when 2.58 later adds 0228 it still runs (the runner goes by
"not in done"), so no data risk - the damage is the red gate.
Fix: rename to `0228_door_emergency_attempt_by.sql` in the row (and tell the CAL-BILL-2580 row to take the next number), update the
number in the file header and in the change note (lines 14 and 32).

### R6AD-02 (medium) - FIX-WA3-2572 / WA3-02: an OPEN whose release ended UNKNOWN is not offered "release again"

`release_again_doors` (`door_emergency.py:508-521`) lists the release rows `state IN ('refused','unknown') AND next_at IS NULL`.
For an emergency OPEN the release of an unknown door is "retryable" (`_retryable`, `:806`: `phase == "release" and kind == "open"`), so
`_settle` (`:818-822`) writes `next_at = now + 10 s` on the first unknown. In the same transaction `_recount` (`:859-861`) sees no
`pending / sent` row and moves the incident to `released_partial`. `retry_tick` (`:890-899`) picks release rows only while the incident
is `releasing`. So (this part is older than the row) the bounded retry of a release never runs and the row keeps `state = 'unknown',
next_at = <a past time>` for ever. The new filter `next_at IS NULL` then excludes exactly that door: `release_again_candidate` returns
None, the strip is not drawn, `prepare(action = release)` answers 409 `not_releasable`.

Scenario: evacuation ended; the operator releases the OPEN; station 3 does not answer in 8 s (`deadline`) or the link drops. The headline
says "released, partly", door 3 may still be held open, and the product offers no second release - the dead end WA3-02 describes
("refused or unknown"), still there for the unknown half. The live direct engine sends releases for OPEN only
(`wiskey_emergency_direct._release_budgeted` raises `not_implemented` for a LOCK), so this is the main live case. The row's tests cover a
refused LOCK release only (`test_wa3_02_*`, `lock_secure`, where `_retryable` is False and `next_at` stays NULL).
Nothing is made worse by the row; the claimed fix is half there.
Fix (small): in `release_again_doors` drop `AND next_at IS NULL` (the incident is `released_partial`, so no retry can be running; `release`
already resets `next_at` to NULL), and add the OPEN / unknown case to the test. Better, separately: keep the incident `releasing` while
`retry_left > 0` in `_recount`, so the bounded retry of a release works as documented.

### R6AD-03 (medium) - FIX-AUTOMATION3-2571: the OFF direction is now blocked for blueprint / unknown-target automations

`set_enabled` (`automation_ops.py:1073`) calls `scope.run_reasons` for enable AND disable; only the new closure check is limited to
`enable` ("disabling never is (it lowers nothing)", `:1075-1080`). `run_reasons` (`automation_scope.py:1177-1181`) applies
`grant_reasons(facts["steps"])`. Since this row `facts_of` gives every automation made from a Home Assistant blueprint two
`unknown_target` steps (`:370-375`), and every locked sensitive step whose target is not a literal list one (`:499-510`). For such a step
`grant_reasons` (`:1052-1058`) needs `ha.entity.control`, `door.unlock` and `alarm.disarm` installation-wide, else 403 `forbidden` /
`sensitive_target_unknown`.

Scenario: a blueprint automation ("lights on motion") misbehaves at night. A site manager with `automation.manage` installation-wide,
who could switch it off in 2.56, presses the toggle to turn it OFF: 403. The row's own test note says the administrator roles never
imply `door.unlock` (`tests/test_automation_blueprints_80.py:251-254`), so the system administrator is refused too until somebody
grants `door.unlock` by name. Run and enable being strict is the VD4-01 decision; refusing the stop direction is new and is not in the
change note.
Fix: in `set_enabled`, for `enable is False` judge only the manage permission (the `no_permission` part of `run_reasons`), not
`control_reasons` / `grant_reasons`; or skip `unknown_target` steps there. Also say in the release notes that blueprint automations now
need the three installation-wide permissions to run / enable / edit (owner question 1 in section 5).

### R6AD-04 (medium) - FIX-AUTOMATION3-2571 / VD3-04 item 4: only the time-out became "unknown" on the schedule run-now

`schedule_ops.run` (`:826-836`) keeps the run gap and audits `allowed / outcome: unknown` only for `scheduler_timeout`.
`ha_client._bridge_post` (`:259-273`) raises `scheduler_timeout` only for `httpx.TimeoutException`; a dropped link after the request left
(`ReadError`, `RemoteProtocolError`, a closed socket) is 503 `ha_unavailable` (`retryable: true`) and a proxy / Home Assistant 5xx is 503
`bridge_error`. For both, `run` pops `_LAST_RUN`, the `audited` wrapper writes `schedule.run` **denied**, `bridge_call` (`:355-363`)
stores the op `failed`, and the client is told it may retry.

Scenario: Home Assistant restarts while a schedule slot that disarms the panel (or runs an unlocking script) is run by hand; the bridge
executed the slot, the answer was cut. Audit: "denied". Screen: a retryable failure; an immediate second press is accepted (no 429) and
runs the slot again. The same row made exactly these two cases "unknown, gap kept, never retried" for the automation runs and the tile
(VD3-07, `automation_ops.py:305-308`, `routers/ha.py:417-419`), and FIX-VD4-2572 for the alarm route and multimedia.
Fix: in `schedule_ops.run` treat `media_commands.maybe_sent(exc)` (after FIX-VD4-2572: transport error other than the three connect
errors, or `bridge_error` with a 5xx status) as the time-out is treated - keep the gap, `outcome: unknown`, op `unknown`, not retryable.

### R6AD-05 (medium, process) - none of the four rows shows a real test result

- `docs/changes/FIX-AUTOMATION3-2571.md` "Tests": a table whose only row is "(filled in below)".
- `docs/changes/FIX-VD4-2572.md` ends with `RESULTS_BELOW`; `docs/changes/FIX-WA3-2572.md` with `RESULTS_PLACEHOLDER`.
- `pilot/FIX-FE4-2572` has no `docs/changes/FIX-FE4-2572.md` at all.
- `pilot/FIX-AUTOMATION3-2571` at `09097bed8` (the head for one commit) had `services/schedule_view.py:648` with the closing bracket
  inside a comment (`... "_member": r.get("entity_id")}  # ... only)`): the module does not parse, so the backend cannot be imported at
  that sha. `58940ef64` fixes it. Any result recorded between the two is void; a full run at `58940ef64` is needed.

VD4-13 of the fourth pass reported the same for two of these notes. AGENTS.md / the common rules: a change note carries the tests with
REAL results, NOT_RUN where not run. Until then the honest status of all four rows is "tests: not shown".
Also note for the gate: the row re-records 97 answers of `tests/fixtures/automation_parse_action_char_2480.json` and changes
`test_automation_blueprints_80.py` (a `door.unlock` grant) - both follow the new rules, neither loosens an assertion.

### R6AD-06 (low) - FIX-VD4-2572 / VD4-12: a row that cannot be read by itself starves the other rows of its recorder

`_settle_one_unknown` returns None for any `ApiError` of `nvr._get` (`nvr_write.py:361-373`) - and `_get` raises for every status other
than 200 (`nvr.py:112-118`: a 404 / 400 of that one path, `source_forbidden`), not only for an unreachable recorder. `settle_unknown`
then sets `_SETTLE_BACKOFF[rid]` for 120 s (`:341-342`). Rows are read `ORDER BY created_at`, so the same oldest row is the one tried
after every back-off; the other unknown rows of that recorder are not read until the oldest is closed by the one-hour window. Before
the row each was tried every pass.
Scenario: a channel is removed (its document path now answers 404) while one of its changes is `unknown`; a later, readable `unknown`
change of the same recorder stays "unknown - check on site" for up to an hour instead of settling in about 30 s. Nothing false is shown.
Fix: set the back-off only for the transport codes (`source_unavailable`, `source_timeout`); for other errors skip just that row.

### R6AD-07 (low) - FIX-WA3-2572: the change note says two things the code does not do

- Lines 34-36: "the OPEN direction no longer needs the person's account to be still active ... the account must exist". The code
  (`wiskey_emergency_direct.py:140-142`) still requires `has_active_account` for apply and release; what changed (commit `a0b11d5d4`) is
  that such a retry leaves the door UNKNOWN (`retry_not_authorized:*`) so another person can retry. The code is the safer of the two.
- Line 77 and the table (line 22, "WA3-09 fixed"): "A LOCK in effect now refuses a new lease too". `63c5bec79` took that back
  (`capture_lease.py:206-218`: OPEN only, an owner question); only "marked done after the revoke" remains.
Fix: correct the note before the train coordinator copies it into the changelog.

### R6AD-08 (low) - FIX-AUTOMATION3-2571: `nested_run_gate` and the empty entity id

`schedule_ops.py:874`: `ascope.control_reasons(actx, list(dict.fromkeys(s["entity_id"] for s in sens)))`. Since VD3-10 a scene member
(a script / group whose content is unknown) yields `_unknown_pair()` steps with `entity_id == ""`. Every other call site of this row
filters `if s["entity_id"]` (`automation_scope.py:723`, `:824`, `:848`, `schedule_view.py:629`); this one (taken unchanged from
SCHED-NESTED-2580) does not, so a caller without installation-wide control gets 403 `entity_not_controllable` naming an empty device
instead of 403 `forbidden` / `sensitive_target_unknown`. Refused either way. Fix: the same filter.

### R6AD-09 (low, PLAUSIBLE) - FIX-AUTOMATION3-2571: the generic wrapper around a siren / a door cover

`_step_sensitive` (`automation_scope.py:498-508`): a locked step whose service is not in `SENSITIVE_ACTION_RE` yields only alarm-control
steps. VD3-01 closed `homeassistant.turn_on|toggle` for scenes / scripts / automations (`_step_calls`), not for a `siren.*` target
(`siren.turn_on` exists) or a door-class cover (`cover.toggle` exists). The entity is still a target, so control of it is required to
save and run; what is missing is the confirmation and the class in `sensitive_classes`. Only a code-view author can write such a step
(the builder cannot type it). PLAUSIBLE: Home Assistant's forwarding of the generic service was not checked against the lab.
Fix: for `homeassistant.turn_on|turn_off|toggle` judge each target as the domain's own action (`member_steps(ctx, e, None)` already
does that for a scene member).

### R6AD-10 (low, PLAUSIBLE) - FIX-WA3-2572 / WA3-05: `_unverified_back` during the automatic rollback

`_unverified_back` (`wiskey_managed_install.py:1031-1043`) assumes "the tree in place is the new one, never started nor verified".
`job["swapped"]` stays True for the rest of the run, and `core_down` is True again after the automatic rollback's `stop_core`
(`:1156-1161`). If an unexpected error escapes between that stop and `_restore` (the bookkeeping write of `r.step("rollback")`, `:1162`), the
rescue puts the previous tree back with `restore_storage = False`, although the new tree WAS started and may have migrated the WisKey
storage (the normal rollback restores it when the entry schema changed, `:1163-1170`). Result: the old tree on newer storage until the
owner acts. Needs a database failure at one exact step. Fix: clear `job["swapped"]` once `start_core()` was asked on the new tree, or let
the rescue skip `_unverified_back` when a `start_core` step exists after `swap`.

### R6AD-11 (low) - textual conflicts with the train head (`git merge-tree --write-tree`)

- `pilot/FIX-VD4-2572` x train: `frontend/src/i18n/lang/en/i18n/msg/media.ts` (both append at the end of the table). The same file
  conflicts between FIX-VD4-2572 and FIX-FE4-2572. Keep all lines; the key FE4 adds there
  (`'לא ידוע אם הפקודה בוצעה · בדקו את מצב הלוח לפני שליחה חוזרת'`) must appear once.
- `pilot/FIX-FE4-2572` x train: `frontend/src/water/access.ts` (the train's `9688a783b` made `WATER_DEFAULT_ZONE` file-local; the row
  did the same and added `night: null` on the next two lines). Take the row's side.
- FIX-AUTOMATION3-2571 x FIX-FE4-2572 both edit `automation_ops.bridge_call` around `store_finish(..., "failed")`: merges cleanly and
  the order is right (5xx -> unknown first, then the `not_sent` mark; `bridge_error` is not in `NOT_SENT_CODES`).
- FIX-VD4-2572 is 43 commits behind; nothing it touches on the backend was changed by those commits except
  `error_text_en.json` (auto-merges).

### R6AD-12 (low) - FIX-FE4-2572 / FE4-07: the alarm "lost answer" needs FIX-VD4-2572

`answerLost` (`physical-outcome.ts:58-62`) is true for no answer, an `http_<status>` body, or `details.outcome == "unknown"`. On the
train today a dropped link after the send answers the alarm routes with the server's own 503 `ha_unavailable` (a JSON body, no
`outcome`), so with FE4 alone the alarm screen still shows the generic "infrastructure unavailable" sentence for the case FE4-07 names.
FIX-VD4-2572 (`routers/alarm.py:507-514`) turns that answer into 504 `action_outcome_unknown` with `outcome: unknown`, which `answerLost`
reads. Merge both; nothing to change if both join.

## 3. Per row

### pilot/FIX-AUTOMATION3-2571 @ 58940ef64
- verified: CD3-19 (union of `target` / top-level / `data` entity ids; `target` + top-level is never typed; the frontend twin does the same); CD3-20 (locked sensitive steps judged by the manual grant; unknown target = strongest rights + both step-ups; `lock.open` -> `door.unlock` and the `door.open` step-up); CD3-21 (save / enable / schedule judge the closure; `can.edit` deliberately without it); CD3-22 (`alarm.bypass` for a bypass arming in scenes, steps, schedules); VD3-01, VD3-03, VD3-07 (runs and tile), VD3-10; CD4-11; VD4-01 (blueprint detection reads `rd["config"]`, which `automation_draft.read` always returns), VD4-02..09; the bridge is byte-identical to the train.
- incomplete: R6AD-04 (run-now: only the time-out is unknown), R6AD-08 (empty entity id in `nested_run_gate`), R6AD-09 (generic wrapper on a siren / door cover).
- regression: R6AD-03 (turning OFF a blueprint / unknown-target automation is refused).
- conflict: none textual; R6AD-05 (the previous head did not parse; no results).

### pilot/FIX-VD4-2572 @ 7c648ee74
- verified: VD4-10 alarm route (unknown row, audit `allowed / unknown`, 504 not retryable, the typed-code attempt stays counted, a repeat of the request id answers the stored row), multimedia 5xx, queue edits (request id kept, only an edit command in flight counts, a failed read is not "unknown"); VD4-11 Provision (the guess is always the earlier reading, so comparing with the later one is right; stuck page = partial; export files flagged); VD4-12 per-recorder command lock; the frontend wording.
- incomplete: none found.
- regression: R6AD-06 (back-off set by a per-row read error).
- conflict: R6AD-11 (`en/i18n/msg/media.ts` with the train and with FIX-FE4-2572).

### pilot/FIX-WA3-2572 @ 63c5bec79
- verified: WA3-01 (`attempt_by` set by `retry_open`, read by `incident_context` for the apply and its bounded retries; an attempt Arx cannot authorize sends nothing and leaves the door unknown; RBAC is not bypassed; `acting_for` in the audit row); WA3-03 (a reused release id is 409; the release resolver takes only an incident in `releasing`; the call forms are matched by pattern, `:sup` kept); WA3-02 for a REFUSED release (new confirmation, new id, only the held doors go back to pending, concurrent second press loses on the state check, audited with the earlier releaser); WA3-04 (one start after an unconfirmed stop on both `stop_core` call sites), WA3-06, WA3-07, WA3-11, WA3-12 (a row is never left `releasing`; a message record decides; never sent twice), WA3-13, WA3-15, WA3-16; no new retry or queue of a door command.
- incomplete: R6AD-02 (release again never offered for an OPEN whose release ended unknown).
- regression: none found in behaviour; R6AD-10 (PLAUSIBLE, crash during the automatic rollback).
- conflict: R6AD-01 (migration 0229 without 0228: gate red); R6AD-07 (the note contradicts the code).

### pilot/FIX-FE4-2572 @ d44c4ba9a
- verified: FE4-01 (the server marks the three 503s `outcome: not_sent` in `W.writable`, `W.runtime_ready` and `bridge_call`, so every client that reads `physicalOutcome` shows them as not sent - scenes panel, scripts panel, launcher, quick sheet, home buttons - and the drawer / editor show the server's sentence in red; a run whose request may have left stays 504 `unknown`; the shared error objects are copied, not mutated); FE4-02, FE4-03 (zone helpers: day roll-over, the summer-time change, the window across midnight), FE4-04, FE4-05 (the three routers do ask installation scope: `routers/announcements.py:102-240`, `routers/generator.py:47-59`, `routers/transit.py:36-40`; RFQ needs `tickets.view`), FE4-07 (the confirmed re-send keeps the request id; the server raises `confirmation_required` before it records the op, so the id is not burnt), FE4-08 (`night_from` / `night_to` additive, only for a viewer of an enabled module).
- incomplete: R6AD-12 (the alarm half of FE4-07 depends on FIX-VD4-2572).
- regression: none found.
- conflict: R6AD-11 (`water/access.ts` with the train; `en/i18n/msg/media.ts` with FIX-VD4-2572); R6AD-05 (no change note).

## 4. Checked and fine

- Additive API (ADR-015): `AutomationsItemWarning.path / entities`, `WaterStatus.night_from / night_to`, `coverage_reason`,
  `DwEmergencyState.release_again`, `DwIncident.held_doors`, `details.outcome` on existing errors - all optional additions; new error
  codes only on refusals (`alarm_managed_control`, `duplicate_request`, `sensitive_target_unknown` / `script_content_unknown` as
  `details.reason`).
- No physical command is sent twice by these rows: the alarm route and the queue edit keep the request id on "unknown"; the door
  dispatcher's claim-before-send is untouched; "release again" sends one new release per held door after a fresh hold + confirm and
  only while the incident is the newest real one and none is active; the managed-install start after an unconfirmed stop is one call.
- Step-up: `step_up_actions` returns only `alarm.disarm`, `alarm.bypass`, `door.open` (all in `PHYSICAL_ACTIONS`); the schedules
  writer now carries the request, so the run-now step-up reads the right session.
- `_not_a_step` (a nested condition / trigger is skipped): a service step cannot carry a `condition` / `platform` / `trigger` key past
  Home Assistant's own schema, so it is not a way to hide a step.
- The schedules mark: bound to the called items' configurations when the script calls anything; an unreadable script hashes to its id
  alone (documented, unchanged) - with VD4-04 that mark now also lifts the unreadable-script rule on tiles; acceptable as decided.
- `SendStateTracker`: a failed probe closes the account for another period (the fail count is not reset by the lapse).
- `intercom_consent`: the in-process `_RELEASING` set and the one `Releaser` thread (`release_due` has no other caller) keep `recover_interrupted` from touching a row
  that is being sent now.

## 5. Open questions (recommendation first)

1. Blueprint automations after 2.57 (R6AD-03): (a) turning OFF needs only `automation.manage`, run / enable / edit stay strict -
   recommended; (b) keep everything strict and document that `door.unlock` must be granted by name to whoever manages them.
2. R6AD-02: (a) fix in the row now (one condition + a test) - recommended; (b) a follow-up row in 2.58 with the `_recount` fix.
3. R6AD-04: (a) fix in the row now with `media_commands.maybe_sent` once FIX-VD4-2572 is in - recommended; (b) follow-up row.
