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
- The frontend twin (`frontend/src/api/automations.ts`: `stepEntityUnion`, `staticEffects`, `serviceAction`) follows byte for byte in
  behaviour; the bridge's independent copy (`config_policy.action_authorable` refuses both keys together; `step_targets` returns the union)
  in both copies (`custom_components/` and `smplwise_vms/integration/`, identical). **The bridge version is NOT bumped** (version files are
  the lead's): see the open question.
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

## Tests

Runner, slot B (`~/work/slotb.sh`), one pytest process per file. RESULTS: see the table (filled from the runner logs).

| Run | Result |
|---|---|
| (filled in below) | |

NOT_RUN: the full backend suite, the frontend page / pixel suites (no look changed), any lab / Home Assistant contact (the existing
automations of the lab are therefore not listed).
