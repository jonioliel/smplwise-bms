# DEEP-REVIEW-2572-VIDEO-DEVICES - fourth deep review pass, area video / devices (id prefix `VD4`)

Reviewed source, read-only:
- the train head `57e454601` (`origin/release/2570-train`) for everything outside the two fix rows;
- `origin/pilot/FIX-AUTOMATION3-2571` at `9f79aa7f0` and `origin/pilot/FIX-VIDEO3-2571` at `e311d9130`, each read end to end as
  `git diff origin/release/2570-train...<branch>` plus the changed modules in full (both are cut from `831da0898` and are NOT yet in the
  train head).

`file:line` say which head they refer to: **[A3]** = `9f79aa7f0`, **[V3]** = `e311d9130`, **[T]** = `57e454601`. Backend paths are under
`smplwise_vms/backend/smplwise/`. Findings of `DEEP-REVIEW-2560 / 2570 / 2571-VIDEO-DEVICES.md` are not repeated.
Method: reading only. **No test was run in this pass** (section 4): slot B of the runner had about twenty jobs waiting, among them the two
fix rows' own test jobs, so every finding below is "confirmed by reading" or PLAUSIBLE - none has a runner result.

## 0. The lead's question

"After these rows, is there ANY remaining path for a user without the grant to open a door, disarm / arm with bypass, or sound a siren?"

**Yes - fewer and narrower, but not none.** What FIX-AUTOMATION3-2571 closes was read and holds: a step that NAMES an alarm / lock / siren
service is judged by the manual grant whatever its shape (stored code, `lock.open`, target + top-level + `data` entity ids together, a
device action on a lock or a panel, a templated service name, `scene.apply`, nesting inside `parallel` / `sequence`); a literal call of a
scene / script / automation - typed, locked, the `scene:` shorthand or a generic `homeassistant.turn_on|toggle` - is walked on run, on the
tile, on save, on enable and in schedules, to depth 3, deeper or unreadable = the strongest rights; the alarm's own bypass controls are
sensitive and may not be added; bypass arming needs `alarm.bypass`.

The paths that stay open, by the vector the lead listed:

| Vector | State after the rows |
|---|---|
| Tile / map card | closed for readable scripts and scenes. OPEN: a blueprint-based script (VD4-01); a script whose call has a non-literal target (VD4-02); a script the mirror holds no config for - YAML / package script, or the automations feature off (VD4-04, the undecided open question of FIX-AUTOMATION2-2570). The step-up of a bypass control is not asked here (VD4-05) |
| Schedule (create / enable / run now, also `POST /home/schedules`) | closed for readable items, unreadable scenes fail closed. Residual: the administrator's mark is bound to the script's own text, not to what it calls (VD4-08) |
| Quick launcher, scenes panel, home scene buttons | the automations run routes: same state as "HA-side scene / script id" below |
| HA-side scene / script id | a scene without readable content fails closed. OPEN: blueprint-based items read as empty (VD4-01); a config-less script (VD4-04) |
| Templates | a templated SERVICE NAME and a templated target of an alarm / lock service fail closed. OPEN: a templated TARGET of `scene.turn_on` / `script.turn_on` / `homeassistant.turn_on` / `automation.trigger` (VD4-02) |
| `device_id` / `area_id` / `label_id` / `floor_id` targets | closed for alarm / lock / siren services. OPEN for call services and for any other service that reaches a bypass control this way (VD4-02, VD4-07) |
| Nested beyond the depth | calls deeper than 3 = unknown = strongest rights (holds). A step nested more than 12 levels inside ONE locked container is silently not judged (VD4-06) |
| Automation triggered by a device the user controls | new saves and the enable route are judged by the closure. OPEN: `automation.turn_on` as a STEP enables somebody else's disabled automation without the enable route's checks (VD4-03); a called item that gains a sensitive step AFTER the caller was saved is never re-judged (VD4-09); automations saved before 2.57 keep running (owner decision, documented) |

WisKey doors were not re-read in this pass (their own resolver, unchanged by both rows).

## 1. Summary

| Id | Severity | Status | Title | file:line |
|---|---|---|---|---|
| VD4-01 | high | confirmed by reading | A blueprint-based automation / script (`use_blueprint`) is read as an EMPTY item: no targets, no steps, effects "known". Run-now / enable ask no grant, no confirmation, no step-up; the closure of any caller sees nothing (not even "unknown"); a blueprint script on a tile needs control of the script entity only | `services/automation_model.py:767-784` [T]; `services/automation_view.py:58-76` [T]; `services/automation_scope.py:699-711,738-750` [A3] |
| VD4-02 | medium | confirmed by reading | A CALL whose target is not a literal entity list (template, `area_id` / `device_id` / `label_id` / `floor_id`, `all`, `data_template`) is not walked: only the "unknown effects" rule applies - installation-wide run permission and a confirmation on the automations screen, NOTHING on the tile route, nothing on save | `services/automation_scope.py:487-516,732-750,928-952,1008-1009` [A3] |
| VD4-03 | medium | confirmed by reading | `automation.turn_on` as a step (typed in the builder; also `automation.toggle` / generic `homeassistant.turn_on` of an automation in stored content) enables another automation without what the enable route asks: the sensitive grants, the closure, the confirmation | `services/automation_scope.py:657-664,955-976,1013-1014` [A3]; `services/automation_ops.py:1045-1058` [A3] |
| VD4-04 | medium | known open question, still open | The item ITSELF without a readable config (a YAML / package script; every script while the automations feature is off): tile = control of the script entity; automations screen = `script.run` installation-wide, no confirmation, no step-up | `services/automation_scope.py:738-744` [A3]; `services/automation_view.py:60-74` [T]; `docs/changes/FIX-AUTOMATION2-2570.md:33-37` |
| VD4-05 | low | confirmed by reading | The tile route does not use `step_up_actions`: a script / scene that drives an alarm bypass control asks no `alarm.bypass` step-up there, and an unknown-target step with another action none - the change note says it does | `routers/ha.py:324-329` [A3] |
| VD4-06 | low | confirmed by reading | `_steps_in` returns nothing below depth 12: a step nested deeper inside one locked container is not judged (fail open; should be "unknown") | `services/automation_scope.py:403-417` [A3] |
| VD4-07 | low | confirmed by reading | Smaller typing gaps: a device action of a `switch` / `select` on a bypass control; an old-style `group.*` as the target of a step (judged by the group's own placement, not its members'); a scene member `automation.*: on`; an unreadable alarm discovery makes every bypass control an ordinary switch | `services/automation_scope.py:199-212,444-446,460-465,540-543` [A3] |
| VD4-08 | low | confirmed by reading | Schedules: the administrator's "allowed in schedules" mark is bound to the script's OWN config hash while `approval_required` now follows the closure; a step on a bypass control is not "lowering" | `services/schedule_view.py:384-390,419-421,442-446,981-992` [A3] |
| VD4-09 | low | design gap | Nothing re-judges the callers when a called scene / script gains a sensitive step later: the caller's author never held the grant, and the editor of the called item is not told who calls it | `services/automation_scope.py:928-952` [A3] |
| VD4-10 | low | confirmed by reading | "Lost answer = unknown" is still missing on: the alarm panel's own arm / disarm route (failed, 503 retryable), a 5xx status on multimedia commands (the tile got the rule, media kept transport-only), queue edits of the multimedia queue | `routers/alarm.py:502-508` [T]; `services/media_commands.py:115-118` [V3]; `services/media_queue.py:289-298` [T] |
| VD4-11 | low | confirmed by reading | Provision recorders: FIX-VIDEO3's VD3-05 / VD3-06 do not reach this path, and the new manifest fields now state `actual_times: from_recorder` / `time_basis: wall_clock, one reading` for a Provision file placed by a guess; a truncated page whose cursor cannot advance ends `complete` | `services/recorders/provision_playback.py:381-382,393-405,488-490` [T]; `services/exports.py:771-775` [V3] |
| VD4-12 | low | confirmed by reading | NVR "unknown settle": up to 10 device reads per 30-second pass, each with the full device time-out, for an hour while the recorder is down; one process-wide lock is held across the reboot / disk-check PUT of every recorder | `services/nvr_write.py:309-334,347-358` [V3]; `services/nvr_system.py:424,464,492` [V3] |
| VD4-13 | low | process | Both change notes at the reviewed heads carry NO test results (`(filled in below)`, `RESULTS_PLACEHOLDER`); the bridge copy changed without a version bump; FIX-VIDEO3 has no frontend half for its new answers | `docs/changes/FIX-AUTOMATION3-2571.md:118-122` [A3]; `docs/changes/FIX-VIDEO3-2571.md:59` [V3] |

Counts: critical 0, high 1, medium 3, low 9.

## 2. Findings

### VD4-01 (high) - a blueprint-based item is read as an empty item

- Code. The bridge mirrors the UI files as they are stored (`custom_components/smplwise_bridge/config_store.py:27`). Home Assistant stores
  an automation or a script made from a blueprint as `{id, alias, use_blueprint: {path, input}}` - its triggers and actions live in the
  blueprint file. `config_to_draft` (`automation_model.py:767-784` [T]) reads `triggers` / `actions` / `sequence`, finds none, and
  carries `use_blueprint` as an "extra" key. `facts_of` then returns no targets, no steps, no refs, `unknown_effects: False`,
  `sensitive: False`. Nothing in `automation_scope`, `automation_view` or `automation_ops` looks at `extras`.
- What follows.
  1. Run-now and enable of a blueprint automation (`run_automation`, `set_enabled`): the only rule is `automation.manage`
     installation-wide (no target). No `door.unlock` / `alarm.disarm`, `_risky` is false so no confirmation, `run_closure` is empty so no
     step-up. "Unlock when somebody arrives" and "disarm on arrival" are among the most common community blueprints.
  2. A blueprint SCRIPT on a tile / map card (`item_closure_reasons`, `:738-750` [A3]): the config parses, the facts are empty - control
     of the script entity is all that is asked.
  3. Any caller. `run_closure.walk` (`:699-711` [A3]) reads the called blueprint item, finds no step and no call, and adds nothing -
     neither `nested` nor `unknown`. A floor editor (delegation on, `script.manage` + everyday control on his floor, no `door.unlock`)
     saves a script "light on -> `script.turn_on script.<blueprint script>`" and runs it, or saves an automation around it with his own
     trigger: 201, no grant asked. (`automation.trigger` of a blueprint automation additionally needs installation-wide
     `automation.manage`: `ref_reasons`.) The same through a scene member `script.x: on` (`member_steps`) and through a schedule.
- Why high. It is the one place where content Arx cannot see is judged as "does nothing" instead of "may do anything" - the opposite of
  the VD2-01 rule every other unreadable item now follows.
- Fix. In `facts_of` (or `drafts.read`): an automation / script whose config holds `use_blueprint` (any top-level key that supplies the
  actions) has `unknown_effects = True` and one `_unknown_pair()` of steps; `run_closure.walk` appends such an item to `unknown`;
  `item_closure_reasons` returns `unknown_scene_reasons` for it. Tests: a blueprint script run from the tile by a caller without the
  grants; a wrapper saved by a floor editor; run-now of a blueprint automation without `confirm`.

### VD4-02 (medium) - a call with a non-literal target is not a call

- Code. `_step_calls` (`:487-516` [A3]) builds references from `step_entity_union(raw)`; when that is None (a template in `entity_id`,
  an `area_id` / `device_id` / `label_id` / `floor_id` selector, `entity_id: all`, a legacy `data_template`) it returns nothing - the
  comment says "already makes the effects unknown". `_step_sensitive` returns nothing either: the service name (`scene.turn_on`,
  `script.turn_on`, `homeassistant.turn_on|toggle`, `automation.trigger`) is not an alarm / lock / siren name. What is left is
  `unknown_effects`, and that flag is weak:
  - automations screen (`run_reasons`, `:1008-1009`): the run permission installation-wide plus a confirmation. No `door.unlock` /
    `alarm.disarm`, no step-up;
  - tile / map card (`item_closure_reasons`, `:745-750`): `facts["unknown_effects"]` is not read at all - control of the script entity;
  - a caller of such an item: `run_closure` drops `inner["unknown_effects"]` (`:708-711`); only `_finish` carries it to the outer
    flag, i.e. to the weak rule above;
  - save (`change_reasons`, `:928-952`): never reads `unknown_effects` (a confirmation only, `automation_ops.confirmations`), so a
    floor editor may change the trigger of a stored automation that holds such a step.
- Failure scenario. The installer's `script.activate_mode`: `scene.turn_on` with `entity_id: "scene.{{ states('input_select.house_mode') }}"`
  (a usual Home Assistant pattern); one of the scenes sets the panel to `disarmed`. Applying that scene directly answers 403
  `grant_required`. Pressing the script's tile needs control of the script entity; from the scripts panel `script.run`
  installation-wide and "yes". With `scene.turn_on` / `script.turn_on` / `homeassistant.turn_on` and `area_id:` Home Assistant runs every
  scene / script of the area - and `homeassistant.turn_on` also turns on its sirens and bypass switches.
- Fix (what VD3-01 proposed as item (c)). A step whose service is a call service (the `_step_calls` list) and whose target is not
  literal = an unknown call: `closure["unknown"]` (strongest rights, both step-ups) on run, tile, save, enable and schedules. For any
  other locked step with unknown effects at least make the tile route apply the automations screen's rule (installation-wide run
  permission) instead of nothing.

### VD4-03 (medium) - `automation.turn_on` as a step is an unjudged enable

- Code. `_runs_content` (`:657-664` [A3]) walks `automation.trigger` only; `automation.turn_on` / `toggle` "switch it, they run
  nothing". `ref_reasons` (`:955-976`) asks `automation.manage` at the referenced automation's targets and nothing else; for a script
  it is asked on save only (`run_reasons` calls it for automations only, `:1013-1014`). The enable ROUTE now asks the grants of the
  automation's own steps, the closure and a confirmation (`set_enabled`, `automation_ops.py:1045-1058`).
- Failure scenario. The administrator keeps `automation.unlock_on_arrival` (`lock.unlock` on the front door) switched off. A floor
  editor with `automation.manage`, `script.manage` and device control on that floor, without `door.unlock`: the enable route answers
  403 `grant_required`. He saves a script with two builder steps - a light, and `automation.turn_on` of that automation - and runs it:
  the automation is live, and its trigger does the rest. The audit trail holds `automation.create` and `automation.run` of his script;
  no row says "enable" or "door".
- Fix. A reference with `automation.turn_on` / `automation.toggle` (typed, locked, or generic `homeassistant.turn_on|toggle` of an
  automation) is judged as the enable route judges that automation: its own sensitive steps and its closure join the caller's
  `nested` / `unknown` on save and on run, and the confirmation is due. Also call the door guard's enable rule for it (not verified
  here whether `door_run_guard.check_config` already covers this shape).

### VD4-04 (medium, known and still open) - a script the mirror holds no content for

`item_closure_reasons` returns `([], [])` when there is no parsable config (`:738-744` [A3]); `analyse_row` gives a config-less script
empty facts (`automation_view.py:60-74` [T]: only scenes get the unknown rule). So a YAML / package script - and EVERY script while the
automations feature is off - runs from a tile with control of the script entity, and from the scripts panel with `script.run`
installation-wide, no confirmation, no step-up. FIX-AUTOMATION2-2570 wrote this down as an open question ("failing it closed refused the
bootstrap administrator's tile with the mirror off") and no decision followed; it is repeated here because it is a direct answer to the
lead's question. Recommendation: (a) when the automations feature is ON and the script exists in Home Assistant without readable
content - fail closed like an unreadable scene (strongest rights, both step-ups); (b) when the feature is OFF keep today's rule but
ask the confirmation; (c) let a system administrator mark one such script "safe to run", reusing the schedules' mark.

### VD4-05 (low) - the tile route's step-up misses two step kinds

`routers/ha.py:328` [A3] still reads `SCENE_STEP_UP[s["action"]]` for steps whose action is in that table. `step_up_actions`
(`automation_ops.py:1267-1281`) - used by the scene apply, the runs and the schedules' run-now - also maps `alarm_control` steps to
`alarm.bypass` and every `unknown_target` step to disarm + door. On the tile a stored script / scene that drives a zone's bypass switch
therefore asks no step-up (the grant IS asked), and an unknown-target `alarm_trigger` none. The change note lists "the tile" among the
users of `step_up_actions`. Fix: call `automation_ops.step_up_actions(scene_steps)` there.

### VD4-06 (low) - nesting deeper than 12 inside one locked block

`_steps_in` (`:403-417` [A3]) returns `[]` when `depth > 12`. Each `parallel:` / `sequence:` level costs two (the mapping and its list),
so an unlock under seven nested containers yields no step; the block's effects are "unknown", i.e. the weak rule of VD4-02. Only a Home
Assistant administrator can write such a block, so this is a robustness gap, not an attack - but it is the one place where "too deep"
means "nothing" instead of "unknown". Fix: at the limit return a marker that makes `locked_sensitive_steps` add `_unknown_pair()`.

### VD4-07 (low) - smaller typing gaps (stored content only)

- A device action `{device_id, domain: switch|select, type: turn_on|select_option}` on a zone's bypass control: `_step_sensitive`
  knows the `lock` and `alarm_control_panel` domains only (`:444-446`); the registry id is not matched against `alarm_control`.
- A `group.*` entity as a step's target (`lock.unlock` on `group.entrance_locks`, `switch.turn_on` on a group of bypass switches): Home
  Assistant expands the group; Arx judges the grant at the GROUP entity's placement (`:460-465`) and never asks `alarm_control` of its
  members. `member_steps` already expands groups for scene members - the same expansion belongs here, unreadable = unknown.
- A scene member `automation.x: on` (written in Home Assistant) switches the automation on: not judged (`:540-543`; see VD4-03).
- `Ctx.alarm_control` swallows any error of the alarm discovery and answers "no control is alarm-owned" (`:208-211`): fail open, while
  the tile route's `_refuse_alarm_managed` fails with the error. Fix: on error treat every `switch` / `select` the step names as
  alarm-owned for sensitive purposes (or let the error surface on write paths).

### VD4-08 (low) - the schedules' administrator mark and the closure

`_approval` (`schedule_view.py:384-390` [A3]) compares the mark with `script_content_hash` - the script's own config (`:981-992`).
`approval_required` now also comes from what the script CALLS (`:419-421`), but a change of a called scene / script does not change the
hash: a mark given for "script A -> scene S (unlocks door 1)" still holds after S was edited to disarm the panel. Fix: hash the closure
too (the configs of every item `run_closure` walks, sorted), or drop the mark when `closure` differs from the one stored with it.
Also `_lowering_step` (`:442-446`) does not count an `alarm_control` step, `alarm_arm_custom_bypass` or `alarm_trigger`: a script that
turns a zone bypass on needs no mark.

### VD4-09 (low, design) - the callers are not re-judged when the called item changes

`change_reasons` judges the closure of the item being saved. When `script.evening` is called by a floor editor's automation and an
authorised person later adds an unlock to `script.evening`, the automation keeps running and now reaches the door; its author never held
`door.unlock`, and the person who edited the script saw nothing about its callers. No retroactive block is wanted (owner decision
DR-7), but the save of an item that GAINS a sensitive step should list the automations and schedules that call it (transitively) in
its confirmation, and the administrator's review list should show "reaches a sensitive step through a call, author without the grant".

### VD4-10 (low) - "lost answer = unknown" still missing on three paths

- `routers/alarm.py:502-508` [T] - the alarm section's own arm / disarm / bypass: any `ApiError` of the bridge call is
  `store.fail_action` + audit `status: failed` and the original 503 with `retryable` as given (true for a transport error). A read
  time-out after the disarm left is "failed, try again". The panel's state comes from the mirror, so the person sees the truth a
  moment later - hence low - but the action row and the audit row are wrong.
- `media_commands.maybe_sent` [V3] is transport-only by design; FIX-AUTOMATION3 gave the tile and the runs the 5xx-status rule in the
  same release. Two rules for the same bridge call.
- `media_queue.edit` (`:289-298` [T]): a `MaError` that is not `refused` (also a time-out after the edit left) is audited `denied`,
  answered 503, and the request id is not kept (`ma.note_done` is not called): a second press of a relative `move` shifts the row
  twice. Fix: `unknown` + keep the id, as VD3-09 did for commands.

### VD4-11 (low) - Provision recorders are outside FIX-VIDEO3's DST fixes

- `ProvisionPlayback.search` (`provision_playback.py:393-405` [T]): segments of the repeated hour are "placed by assumption" (a note)
  but `coverage` stays `complete` - the Hikvision path answers `partial` since FIX-VIDEO2-2570.
- `export_files` (`:488-490` [T]) builds `ExportFile` without the new `ambiguous` flag although the search (`r.ambiguous`) and the
  playback request (`req.ambiguous`) both know it. With FIX-VIDEO3 the manifest now SAYS `actual_times: from_recorder` and, per file,
  `time_basis: wall_clock, one reading` (`exports.py:771-775` [V3]) - for a Provision clip of the repeated hour that is a new false
  statement in an evidence document (before the row the manifest said nothing).
- Paging (`:381-382` [T]): `if nxt <= cursor or nxt >= we: break` - a truncated page whose last section cannot move the cursor ends
  the search with `coverage: complete`. Should be `partial`.
- Fix: set `coverage = "partial"` when `ambiguous`; pass `ambiguous` into `ExportFile`; `partial` on the stuck cursor.

### VD4-12 (low) - cost of the unknown settle and of the command lock

`settle_unknown` reads up to `UNKNOWN_SETTLE_PER_PASS = 10` rows per housekeeping pass (30 s), each with a fresh client and the full
device time-out, and retries rows of an unreachable recorder on every pass for an hour: with several unknown rows (they appear exactly
when the recorder is unreachable) one pass can take minutes and delays the steps after it. Fix: after the first failed read of a
recorder skip its other rows in this pass. `_COMMAND_LOCK` (`nvr_system.py:424` [V3]) is one process-wide lock held across the PUT:
a reboot of recorder 1 that hangs blocks the disk check of recorder 2 for the time-out. Fix: one lock per recorder id.

### VD4-13 (low, process)

- `docs/changes/FIX-AUTOMATION3-2571.md` ends its test section with an empty table ("(filled in below)"), `FIX-VIDEO3-2571.md` with the
  literal `RESULTS_PLACEHOLDER`. At the reviewed heads neither row states one real test result; on the runner both rows' jobs were
  still queued / just starting when this pass looked. They must not board the train as "tested" on these notes.
- The bridge's `config_policy.py` changed in both copies (identical) with no version bump: the bridge half of CD3-19 (`action_authorable`
  refuses `target` + `entity_id`, `step_targets` returns the union) is not live on an installation until a bridge version and a Home
  Assistant restart - the add-on half is.
- FIX-VIDEO3 has no frontend change: the 429 hold of the reboot / disk check (`retry_after_s`), the settled `no_effect` rows and the
  multimedia 504 `action_outcome_unknown` reach the screens as generic errors. Not looked at in a browser.

## 3. The fix rows

| Row | Item | Verdict |
|---|---|---|
| FIX-AUTOMATION3-2571 | CD3-19 every entity a step touches (`step_entity_union`, typed never with `target` + `entity_id`, frontend twin, bridge copies) | fix verified by reading; the three readers agree; the bridge half needs a version bump (VD4-13) |
| | CD3-20 / VD3-01 locked sensitive steps by their grant, unknown target = strongest rights, `lock.open`, containers | fix verified; incomplete for non-literal CALL targets (VD4-02), depth > 12 (VD4-06), device actions of other domains and groups (VD4-07), the tile's step-up (VD4-05) |
| | CD3-21 / VD3-02 save, enable and schedules judge the closure | fix verified (create, update, code save, version restore, copy, trash restore, enable; `can.edit` deliberately without it); incomplete: `automation.turn_on` as a step (VD4-03), blueprint items invisible to the closure (VD4-01), no re-judgement of callers (VD4-09) |
| | CD3-22 bypass arming needs `alarm.bypass` | fix verified (scene member, typed / locked step, schedule action) |
| | VD3-03 the alarm's own controls | fix verified (sensitive step, 422 `alarm_managed_control` for new content, catalogue hides them); gaps VD4-05, VD4-07 |
| | VD3-04 schedules (closure, unreadable scene, run-now step-up, unknown outcome) | fix verified; residual VD4-08 |
| | VD3-07 5xx status = unknown | fix verified for runs and the tile; not multimedia, not the alarm route (VD4-10) |
| | VD3-10 scene members that run something | fix verified for `script.*` and `group.*`; `automation.*` not (VD4-07) |
| | VD3-11 copy / restore live window | NOT changed (stated; needs a bridge change) - still open |
| | CD4-11 dry-run leak | fix verified: a state / numeric condition on an entity outside the reach (a panel: also `alarm.view`) is "cannot check"; the effects list already hid such entities for a draft |
| FIX-VIDEO3-2571 | VD3-05 search window per stretch of one UTC offset | fix verified for the Hikvision path (split at the fold, never reversed, `repeated_window` = partial also when empty); Provision path unchanged (VD4-11) |
| | VD3-06 export manifest marks guessed times | fix verified for the Hikvision path; wrong positive statement on the Provision path (VD4-11) |
| | VD3-08 reboot / disk-check hold, unknown settings change settled | fix verified (the hold row is committed with the 504; settle = one read, never a write; clock writes stay not rollbackable); cost VD4-12 |
| | VD3-09 multimedia lost answer = unknown | fix verified (transport errors; same request id answers the same 504); 5xx not (VD4-10) |

No regression of behaviour that used to be right was found in either row. Behaviour changes to know before release: (1) a stored
automation / script holding a disarm with a code, `lock.open` or a bypass control can no longer be SAVED or run by people without
the matching grant - their `can.edit` in the list may still say yes (the closure is not computed there) and the save answers 403;
(2) copying or restoring an item that holds a bypass control answers 422; (3) enabling an automation that reaches a sensitive step
through a call now asks a confirmation.

## 4. Tests run (real results)

None. NOT_RUN: confirming probes for VD4-01 .. VD4-03 (not written - slot B had about twenty jobs waiting and the third pass's probes
did not start within 70 minutes under the same load), the rows' own test files (`tests/test_fix_automation3_2571.py` 24 tests,
`tests/test_sched_nested_2580.py` 9, `tests/test_fix_video3_2571.py` 16 by its note - read, not run; their jobs were queued on the runner), the
backend and frontend suites, browser specs, anything on a device or the lab.
The rows' tests were read for strength: concrete status codes, error codes, grants and "nothing sent" counts. Not covered by them, and
the first thing a fixing row should add as failing tests: a `use_blueprint` item on each path; a call with a templated / area target;
`automation.turn_on` as a step; the tile's step-up for a bypass control; a Provision export in the repeated hour.

## 5. Checked and fine

- `locked_sensitive_steps` / `_step_sensitive` / `locked_calls`: conditions and triggers nested in a container are skipped by key, never
  the inside of `data` / `target`; `script.toggle` and a script's own service are runs; `homeassistant.turn_off` of a scene is not.
- `grant_reasons` unknown target = the step's grants AND control, `door.unlock`, `alarm.disarm` installation-wide; mapped to 403
  `forbidden` / `sensitive_target_unknown` on runs, saves, the tile and schedules.
- `member_steps`: the context-local nesting counter ends scene -> script -> scene loops at depth 3 with the unknown pair.
- `automation_draft.sanitise` / `builder_expressible` / the code-view save: a locked block is accepted only by the fingerprint of a raw
  the STORED item holds; every judgement is made on the config re-read after the draft was written back, so a block moved between
  sections or re-labelled by the client is judged by what it is; a NEW locked block needs the code view and a Home Assistant
  administrator, and its grants are now asked too. Copy / trash restore of an item with locked blocks needs the same.
- `automation_blueprints` (Arx's own built-in blueprints, not Home Assistant's): closed format, no lock / alarm / siren / cover /
  script / automation service; its one call (`scene.turn_on`) goes through `automation_ops.create`, i.e. the closure check.
- Schedules: create / edit / enable / bulk enable / run-now and the home screen's two routes all pass `action_reasons` ->
  `item_run_reasons`; the run-now order is rights -> nested gate -> confirmation -> step-up -> codes -> gap -> send.
- `nvr_wall_windows` / `_fold_cuts`: a change exactly at the window's end is not a cut, a spring change is not a cut, parts are
  de-duplicated across, the page cap is per part.
- `media_queue.edit`: permissions at the device's and every follower's anchor, locked rows, `confirmed` for whole-queue edits.

## 6. Still not covered (honest)

- Everything above has no runner result (section 4).
- `api/automations.ts` beyond the CD3-19 twin; `scene-editor.ts`, `live-overview.ts`, `investigate-reviews.ts`, the automation drawer's
  "turn on now" banner - not read in this pass, no browser run.
- `media_query.py`, `media_groups.py` - not read beyond the third pass; `media_queue.py` read for `edit` only.
- `recorders/provision_time.py` / `resolve_sections` were not traced call by call; `provision_playback.rtsp_download` not read.
- WisKey door resolver (`door_run_guard`, `door_path`) against the new step shapes (VD4-03's shape in particular) - not re-read.
- A script whose entity id was renamed away from its key: the closure looks a `script.<key>` service call up by entity id - a rename
  makes it "unknown" (fail closed), but two scripts whose key and renamed entity id cross could be judged as each other. Not traced.
- Home Assistant's own behaviour is taken from knowledge, not executed: group expansion of service targets, `homeassistant.turn_on`
  per domain, how blueprint instances are stored, `data_template` merging.
- Lab questions carried over unchanged: how the recorder names files across the autumn change and which occurrence a wall-clock
  search / RTSP playback returns; whether the recorder writes cross-midnight schedule actions.
