# FIX-AUTOMATION3-2571 - every entity a step touches, locked sensitive steps, save / enable / schedules by the closure, alarm bypass (2.57)

Base: origin/release/2570-train (831da0898; contains FIX-AUTOMATION-2570 and FIX-AUTOMATION2-2570 - their change notes were read first).
Findings: docs/review/DEEP-REVIEW-2571-CORE-DATA-RELEASE.md (branch review/DEEP3-2571-CORE-DATA-RELEASE) CD3-19, CD3-20, CD3-21, CD3-22;
and, forwarded by the lead (owner decisions = the recommendations), docs/review/DEEP-REVIEW-2571-VIDEO-DEVICES.md (branch
review/DEEP3-2571-VIDEO-DEVICES) VD3-01, VD3-02, VD3-03, VD3-04, VD3-07, VD3-10, VD3-11. Every finding was re-read at the base before the
fix; the new tests below fail on the base (section "Tests").

## CD3-19 - a step is judged for EVERY entity Home Assistant may act on

- `automation_model._action_service`: a service step that names both `target` and a top-level `entity_id` is never typed (Home Assistant
  merges the top-level key into the target, so the typed block - which shows and judges the target only - would lie). It is a locked block.
- `automation_model.step_entity_union` (new): the entities a service step can act on are `target.entity_id`, a top-level `entity_id` and
  `data.entity_id` TOGETHER; an `area_id` / `device_id` / `floor_id` / `label_id` anywhere (target, top level, data), an `entity_id` that is
  not a literal entity list (`all`, a template), a `target` / `data` that is not a mapping, or no entity at all = not known (`None`).
  `_static_effects` (a locked block's `effects`) uses it: before, it read `target.entity_id` alone (or the top-level key only without a
  target) and ignored selectors and `data.entity_id`.
- The frontend twin (`frontend/src/api/automations.ts`: `stepEntityUnion`, `staticEffects`, `serviceAction`) follows in behaviour.
- **The bridge is NOT changed in 2.57** (lead decision: the bridge component loads only after an owner-approved Home Assistant restart).
  An earlier commit of this row changed `config_policy.action_authorable` / `step_targets`; it was reverted (both copies are byte-identical to
  the base). **2.58 bridge item:** the bridge's independent check should also refuse a step with `target` + top-level `entity_id` in the
  builder profile and judge `step_targets` as the union. Until then the add-on refuses it first: such a step is a locked block, so a
  delegated (builder) save can only keep it, never author it.
- A step whose sensitive target is not known statically is judged by the fail-closed rule (CD3-20 below).

## CD3-20 / VD3-01 - a sensitive step the builder cannot type is judged by the manual grant

`automation_scope.locked_sensitive_steps` (new; called by `facts_of` for every locked ACTION block). The block and every step nested in it
(`_steps_in`: a `parallel` / `sequence` / untyped `choose` / `if` / `repeat`, bounded depth, never inside `data` / `target`; conditions and
triggers skipped) give real `device` steps, judged exactly as the typed ones by `grant_reasons`, `control_reasons`, the closure, the tile
route (`item_closure_reasons`), the schedules and the step-up:

- an alarm / lock / siren service (`SENSITIVE_ACTION_RE`: a disarm with a stored `code`, `lock.open`, a bypass arming, `alarm_trigger`, ...):
  one step per entity of `step_entity_union`;
- a device action on a lock / an alarm panel (its `entity_id` is a registry id): unknown target, as the domain's strictest action;
- a service whose NAME is a template (`service_template`, `{{ ... }}`) and `scene.apply` without literal `entities`: unknown, as a disarm and
  as an unlock; `scene.apply` with literal entities: each member as a scene member (CD2-02 rules);
- the grants (`step_grants`, shared by `grant_reasons` and `sensitive_steps_view`): disarm `alarm.disarm`; an arm mode `alarm.arm`; bypass
  arming `alarm.arm` + `alarm.bypass` (CD3-22); any other panel service (`alarm_trigger`, an integration's own) all three; `lock.unlock` and
  **`lock.open` `door.unlock`**; lock.lock / siren / door-class cover: control.
- **unknown target** (`unknown_target`): the VD2-01 rule - the step's own grants AND `ha.entity.control`, `door.unlock`, `alarm.disarm`
  installation-wide, else **403 `forbidden`, `details.reason = "sensitive_target_unknown"`** (new reason; text `ascope.sensitive_target_unknown`,
  he + en); the confirmation (the item is sensitive) and the step-up of a disarm AND of a door opening (`automation_ops.step_up_actions`).
- the step-up (`automation_ops.step_up_actions`, used by scenes, runs, the tile and the schedules' run-now): `lock.open` asks `door.open`
  (added to `SCENE_STEP_UP`).
- a locked call is a call (`locked_calls`): `scene.turn_on` / `script.turn_on|turn_off|toggle` / a script's own service /
  `automation.trigger|turn_on|turn_off|toggle` with a literal target, the `scene:` shorthand, and the generic
  `homeassistant.turn_on|toggle|turn_off` of a scene / script / automation (VD3-01: the wrapper around a disarming scene) become references,
  walked by the closure exactly as typed calls. `script.toggle` starts a script that is not running: it is a run of its content.
- the classes of these steps join the item's `sensitive_classes`.

## CD3-21 / VD3-02 - save, enable and schedules judge what the items called reach

- `automation_scope.change_reasons` (create, update, code save, version restore, copy, trash restore): the NEW content of an automation /
  script is also judged by `run_closure` + `closure_reasons` (transitive, depth `EFFECT_DEPTH`, cycle-safe; an unreadable call = the VD2-01
  rule). A user without `alarm.disarm` can no longer save "light X turns on -> run the disarming script / scene / automation". The list /
  detail `can.edit` does not compute it (`closure=False`: the closure of every listed item would read every called config per list
  request; the save always judges it and its 403 names the grant) - the same choice FIX-AUTOMATION2-2570 made for `can.run`.
- `automation_ops.set_enabled(enable=True)`: the closure's reasons too, and **409 `confirmation_required`** when the closure is sensitive
  (the client's toggle already asks and retries with `confirm: true`). Disabling is never gated by it.
- Schedules (`schedule_view`): a script's / scene's item facts carry its closure (`_closure`): `sensitive`, `lowering` (so the administrator's
  approval mark is due for a script that disarms / unlocks through a call) and `effects_known` (a call that cannot be read = not known)
  follow it; `item_run_reasons` (create / edit / enable of a schedule, `POST /home/schedules` too) adds `closure_reasons`.
- Run-now of a schedule (VD3-04 items 1 and 3): the SCHED-NESTED-2580 commit's schedule part is reused unchanged
  (11bd100b5: `schedule_ops.nested_run_gate`, `run_now_step_up`, `W.request`; its tests 3ecefdb05 `tests/test_sched_nested_2580.py`), with
  `run_now_step_up` now using `automation_ops.step_up_actions`. The insights part of that commit (CU2-20) is NOT taken.
- **Existing automations saved before this change** (decision, as recommended): they keep running - a run Home Assistant starts on its own
  is not an Arx request and is never gated (DR-7). The next save, enable or schedule of such an item is checked; a human "run now" was
  already checked since FIX-AUTOMATION2-2570. Which existing items are affected cannot be listed here: this row has no lab access (NOT_RUN).
  How to list them on an installation: the automations whose `run_closure` (or own locked steps) reach a sensitive step while their author
  lacked the grant are exactly the items whose "run now" by that author answers 403 `grant_required` / `forbidden`; see the open question
  for a review-list follow-up.

## CD3-22 - bypass arming needs `alarm.bypass`

`alarm.bypass` joins the reach of `automation_scope.Access` and `schedule_view.Access`. A scene member `armed_custom_bypass`, a typed /
locked `alarm_arm_custom_bypass` step (`step_grants`) and a schedule's `alarm_arm_custom_bypass` action (`schedule_view.action_reasons`,
403 `grant_required` naming the bypass permission) need `alarm.bypass` in addition to `alarm.arm`, as manual control (routers/alarm.py).

## VD3-03 - the alarm's own controls in scenes, scripts and automations

- `Ctx.alarm_control(e)`: a switch / select in `services/alarm.managed_controls` (a zone's bypass control, an unpaired bypass-like control, an
  override target), read once per request; an unreadable alarm discovery = none known.
- A typed device step, a scene member and a locked step's entity that is such a control is a sensitive `alarm` step (`alarm_control_step`):
  `alarm.bypass` at the control, the remote channel's bypass rule (`bypass_on`), the confirmation and the `alarm.bypass` step-up.
- **New content may not add one** (owner decision a): `automation_ops.alarm_controls_guard` -> **422 `alarm_managed_control`** (text
  `ascope.alarm_managed_control`, he + en), audited by the write's `audited` wrapper; an item that already holds one keeps it (changing or
  running it needs `alarm.bypass`). The builder catalogue offers no action for such an entity (it can still be a trigger).

## VD3-04 items 2 and 4 - schedules

- A scene without a readable config, scheduled (`item_run_reasons`, also `POST /home/schedules`): control of the scene entity AND its
  state's sensitive members by their grants; no member list and not an integration's own = the VD2-01 strongest rights (before: control of
  the scene entity only). Its item facts are `sensitive` when it has sensitive members or none are known.
- Run-now: a `scheduler_timeout` (the run may have started) keeps the run gap (429 `run_too_soon` on an immediate second press) and is
  audited `allowed` with `outcome: unknown` (before: the gap was released and the row said `denied`).

## VD3-07 - a 5xx status after the request left is unknown

`automation_ops.bridge_call` (run ops `trigger` / `run_script` / `apply_scene`) and the tile route (`routers/ha.py`): `bridge_error` with
`details.status >= 500` (a proxy 502 / 504, HA's own 500) is `unknown` - 504 `config_timeout` with `outcome: unknown` (run ops; the gap stays)
and 504 `action_outcome_unknown` (tile; the row `unknown`). Never retried.

## VD3-10 - scene members that run something

`automation_scope.member_steps` (scene configs, member lists, `scene.apply`): a `script.*` member set on (or to a state that is not known)
counts every sensitive step the script reaches (its own and through its calls); an old-style `group.*` member counts each of its members
with the same state; content that cannot be read, or a nesting deeper than `EFFECT_DEPTH` (a context-local counter, so a scene -> script ->
scene loop ends), is unknown (the strongest rights).

## VD3-11 - NOT changed (open question)

Writing a copy / restore disabled "in the first place" needs the automation's config to carry `initial_state: false`: the bridge's builder
profile refuses any added top-level key (`preserved_mismatch`), and the enable route would have to remove the key again with a second
write (else the automation turns itself off after every Home Assistant restart). Both are bridge changes (a new bridge version and a Home
Assistant restart in the lab): not done here. Unchanged: the copy is written, then disabled; a failed disable is the `not_disabled` warning.

## Fourth review (lead-forwarded): CD4-11 and VD4-01..09 (docs/review/DEEP-REVIEW-2572-*.md)

- **CD4-11** (`automation_view.evaluate_condition`): a dry-run state / numeric condition on an entity the caller may not read (state read; a
  panel also `alarm.view` at its own placement) answers `passed: null` ("cannot check") - no state and no value by moving a threshold.
- **VD4-01** (`facts_of`): an automation / script made from a blueprint (`use_blueprint`) is unreadable - unknown effects and a sensitive
  step of unknown target: the strongest rights, the confirmation, both step-ups; the same when it is called, a scene member or on a tile.
- **VD4-02** (`_step_sensitive`): a `scene.turn_on` / `script.turn_on|toggle` / `automation.trigger|turn_on|toggle` /
  `homeassistant.turn_on|toggle` whose target is not a literal list (template, area / device / floor / label, `all`) is unknown (403
  `sensitive_target_unknown` unless the strongest rights). The tile (`item_closure_reasons`) now also asks the run permission
  installation-wide for an item with unknown effects, as the scripts panel does.
- **VD4-03** (`_RUNS_CONTENT`): `automation.turn_on` / `toggle` of another automation (typed, locked, generic, a scene member set on) is
  judged by what that automation runs - its own sensitive steps and its closure - on save, enable, run, tile and schedules. (The door
  guard's enable rule for the referenced automation is not called from here: `door_path_guard.check_config` resolves called items; not
  verified for this shape - open question.)
- **VD4-04** (decision a; `unreadable_script_rule`): a script whose content Arx cannot read while the automations module is ON: 403
  `forbidden`, `details.reason = "script_content_unknown"` (text `ascope.script_content_unknown`, he + en) unless the caller holds control,
  `door.unlock` and `alarm.disarm` installation-wide; both step-ups. A system administrator's "allowed" mark (the schedules' mark,
  `POST /schedules/scripts/{id}/mark`, audited, bound to the content) lifts it. Module OFF: the tile keeps control of the script entity and
  its own confirmation (`confirmation_grant: "confirmed"` - every script tile already asks it); the scripts panel is not reachable.
- **VD4-05** (`routers/ha.py`): the tile's step-up uses `automation_ops.step_up_actions` (bypass control -> `alarm.bypass`, unknown target
  -> disarm + door).
- **VD4-06** (`_steps_in`): deeper than the bound (40) = an unknown sensitive step, never "nothing".
- **VD4-07**: a device action is resolved by its registry id (`ha_entities.registry_id`): a lock / panel at that entity, a bypass switch /
  select as a zone bypass, unresolved = unknown; a `group.*` target is judged by its members (unreadable = unknown); a scene member
  `automation.x: on` is judged by its content; an alarm discovery that cannot be read fails CLOSED (every switch / select is an alarm
  control - new content holding one is refused 422 until the discovery reads again).
- **VD4-08** (`schedule_view`): the schedules' mark of a script that calls other items is bound to their configurations too (a change of a
  called scene / script revokes it; a script that calls nothing hashes as before - existing marks of scripts WITH calls must be given
  again once). A bypass control, a bypass arming, any other panel service and an unknown target count as lowering.
- **VD4-09** (`automation_ops._callers_warning`, `automation_scope.callers_of`): a save that makes an item sensitive (its own steps or its
  closure) lists the automations / scripts / scenes that run it (transitively, bounded) in a warning `callers_reach_sensitive` (with
  `entities`; wire model `AutomationsItemWarning` gains optional `path` / `entities`, generated TS updated by hand to the generator's form)
  and on the audit row. Callers keep running (DR-7); their next edit / enable / human run is judged with the new content. Schedules that
  run the item are not listed (open question).

## Sixth review (DEEP-REVIEW-2574-AUTOMATION-DEVICES-FE) R6AD-03 / 04 / 08 / 09

- **R6AD-03** (decision a; `automation_ops.set_enabled`): turning an automation OFF is judged by the manage permission only (at its targets
  and over the automations it controls; audited as before) - never by the grants of its sensitive steps nor by the strongest-rights rule of
  a blueprint / unknown target. Run, turn on and edit stay strict. Release-note line: automations / scripts made from a Home Assistant
  blueprint now need control, `door.unlock` and `alarm.disarm` installation-wide to run, turn on or edit from Arx (or an administrator's
  "allowed" mark for a script without content).
- **R6AD-04** (decision a; `schedule_ops`): a schedule run-now whose answer was lost - a time-out, a transport error after the connection was
  made, or a 5xx status - is unknown: the op `unknown`, 504 `scheduler_timeout` with `outcome: unknown`, `retryable: false`, audited
  `allowed` / `outcome: unknown`, the run gap kept (429 on an immediate second press), and the NEXT run-now of that schedule asks a fresh
  explicit confirmation (409 `confirmation_required`, `details.previous_outcome = "unknown"`) - never re-run without it.
- **R6AD-08** (`schedule_ops.nested_run_gate`): the empty entity id of an unknown step is no longer passed to the control check - the
  refusal is the strongest-rights rule (403 `forbidden`, `sensitive_target_unknown`), not "no control of ''". A run-now refused by the
  item rights now also names what the scripts / scenes reach on its audit row (`nested_*`).
- **R6AD-09** (`_step_sensitive`): a generic `homeassistant.turn_on|turn_off|toggle` is judged per target as the target domain's own action
  (`member_steps`): a siren, a door-class cover, a lock, a group, an alarm-owned control - sensitive, the confirmation, the class in
  `sensitive_classes`.

## Sixth review R258A (DEEP-REVIEW-2574-R258A) R6RA-02 / 06 / 08

- **R6RA-02**: saving (create, edit of an enabled schedule) and enabling a schedule judge what its scripts / scenes reach - the grants
  through `item_run_reasons` with the closure (CD3-21, refused audited) and now also the step-up (`schedule_ops.save_step_up`: the disarm /
  bypass / door-opening proof of the slot's own actions and of everything a scheduled script / scene reaches), since an enabled schedule
  runs it unattended. Existing ACTIVE schedules of that kind (decision a): listed in the schedules review as a new issue
  `needs_admin_approval` ("פעיל, ומפעיל סקריפט שמנטרל או פותח בלי אישור מנהל מערכת" / en) - never disabled silently; their run-now and
  any change are refused until the administrator's mark is given.
- **R6RA-06**: a scheduled script whose content Arx cannot read (it runs by the administrator's mark) asks BOTH step-ups on run-now (the
  disarm's and the door opening's), as a nested call that cannot be read does.
- **R6RA-08**: `lock.open` needs `door.unlock` (and asks `door.open`) - in `GRANT_FOR` / `SCENE_STEP_UP` (automations, scenes, the
  closure of a scheduled script) and in a schedule's own lock action (`schedule_view.action_reasons`).
- R6RA-07 (step-up per request, not per action): not touched (2.58, lead).

## Tests

Runner, slot B (`~/work/slotb.sh`), one pytest process per file (`~/work/p2571_fa3_t2.sh`). Every result below is a real run.

| Run | Result |
|---|---|
| BEFORE - base 831da0898 (+ the row's test file at 955a4675e) `tests/test_fix_automation3_2571.py` | **35 failed** (every CD3-19..22, VD3-01/03/04/07/10, CD4-11, VD4-01..09 test) |
| BEFORE - base 831da0898 `tests/test_sched_nested_2580.py` (SCHED-NESTED tests + this row's VD3-04 item 4 test) | 7 failed, 2 passed |
| BEFORE - 58940ef64 (before review 6) + the review 6 tests (5bff0ef6f) | `test_fix_automation3_2571.py`: 3 failed (R6AD-03 / 08 / 09), 35 passed; `test_sched_nested_2580.py`: the R6AD-04 tests fail (5 failed, 6 passed) |
| BEFORE - f1ffb4a5f + the R258A tests (5321894e5) `tests/test_sched_nested_2580.py` | 6 failed (R6AD-04 x3, R6RA-02 step-up, R6RA-02 review, R6RA-06), 9 passed |
| AFTER - **ed23622f6** (rebased on release/2570-train 58432934e), 55 files | **11137 passed, 0 failed** |
| ... of which: `test_fix_automation3_2571` 38, `test_sched_nested_2580` 15, `test_fix_automation2_2570` 14, `test_fix_automation_2570` 26, the characterisation corpora (parse_action 5151, parse_condition 3649, validate_draft 720, blueprints 379), automations api / access / extra / mirror / notify / preview / scope / writes / blueprints_80, bridge config policy / drift / service / store, kav079, door automation / doorwrite / wiskey door path / inventory, mfa_stepup_gates, security_review_wxd, home_scene_manage, ha, devices, service_identity (+ extended), schedules api / scope / review / review2 / more_actions / followup / trash_runs, wiskey schedule writes / reads / execution, alarm, wire_routers_e / wire_consumption, singletons_registered, fix_fe4_2572, fix_vd4_2572, fix_cd5_2573 | all passed |
| Frontend BEFORE - base 831da0898 + `tests/unit-fix-automation3-2571.spec.ts` | 2 failed, 1 passed (the third pins unchanged behaviour) |
| Frontend AFTER - ed23622f6: `tsc -p tsconfig.json`, `npm run typecheck`, `eslint src/api/automations.ts`, `unused-exports --enforce` | all exit 0 |
| Frontend AFTER - unit-fix-automation3-2571 + unit-automations + unit-automation-builder + unit-automations-list | 128 passed |

Changed test files of other rows (each because a rule of this row is stricter, never a loosened assertion): `test_sched_nested_2580.py`
(taken from SCHED-NESTED-2580-v2; its schedules are created with the administrator's `door.unlock`, the scripts' mark and
`confirm_lowering`, its step-up fixture gives the save-time proof), `test_automation_blueprints_80.py` (the `scheduled_scene` blueprint:
`door.unlock` granted - the strongest-rights rule at save), `test_mfa_stepup_gates_2490.py` (`step_grants` listed as a judging function;
`grant_reasons` / `sensitive_steps_view` no longer name a permission themselves), `fixtures/automation_parse_action_char_2480.json`
(97 locked-effects answers re-recorded by a checker that refused any other change: duplicates removed, a `data` that is not a mapping =
unknown).

NOT_RUN: the full backend suite outside the 55 files above, the frontend page / pixel suites (no look changed), any lab / Home
Assistant contact (so the existing automations of the lab that are now judged more strictly are not listed).

## Open questions (recommendation first)

1. VD3-11 (a copy / restore written disabled in the first place): (a) a 2.58 bridge item - the builder upsert accepts `initial_state:
   false` for a new item and the enable route removes it; (b) keep the write-then-disable with the `not_disabled` warning.
2. The 2.58 bridge twin of CD3-19 (refuse `target` + top-level `entity_id` in the builder profile, union in `step_targets`): (a) with the
   next bridge version; (b) never (the add-on refuses it first).
3. VD4-03 door guard: (a) a 2.58 check that `door_path_guard.check_config` covers `automation.turn_on` of a door automation from a
   script; (b) accept the closure's grant check as enough.
4. VD4-09: (a) list the schedules that run the item too (2.58); (b) automations / scripts / scenes only.
