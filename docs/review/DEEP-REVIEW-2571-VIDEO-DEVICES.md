# DEEP-REVIEW-2571-VIDEO-DEVICES - third deep review pass, area 4 (id prefix `VD3`)

Reviewed source: `39135709a` (the 2.57 train with all rows; read-only worktree). Two jobs, as the brief orders them:
(1) every hunk of `git diff 6ea807b2e..39135709a` in the area's paths, with its callers - rows FIX-VIDEO-2570, FIX-VIDEO2-2570,
FIX-AUTOMATION-2570, FIX-AUTOMATION2-2570 (and the frontend halves FIX-FE2-2570 wrote for them); (2) the "still not covered" list of
`DEEP-REVIEW-2570-VIDEO-DEVICES.md`. Findings of `DEEP-REVIEW-2560-VIDEO-DEVICES.md` (VD-01..04) and `DEEP-REVIEW-2570-VIDEO-DEVICES.md`
(VD2-01..11) are not repeated; where a 2.57 fix of one of them is incomplete the new finding says which.
Method: reading each path end to end; confirmation probes on the runner (one throw-away test file, not committed, section 4).
`file:line` refer to `39135709a`; backend paths are under `smplwise_vms/backend/smplwise/`.

The question the lead asked - "can a resident still open a door or disarm the alarm through any path?" - has this answer:
**a typed, readable step is now closed on every human-started path** (scene apply, script run, automation run-now, tile / map card,
nested calls to depth 3, deeper = fail closed). **Four paths stay open** and are the first four findings: a step Arx cannot type (a
disarm that carries a code, `lock.open`, a generic `homeassistant.turn_on` of a scene) is never judged (VD3-01); an automation SAVED
around a sensitive scene / script runs it unattended (VD3-02); the alarm's zone-bypass switches are ordinary members for scenes and
automations (VD3-03); and the schedules path was left out of both rows (VD3-04). WisKey doors are not affected by VD3-01 / 02 / 04:
they have their own static resolver on every run and save path (`services/door_run_guard.py`, `door_path.py`), which was re-read
and holds.

## 1. Summary

| Id | Severity | Status | Title | file:line |
|---|---|---|---|---|
| VD3-01 | high | CONFIRMED (probes P1, P2, P3, P5, P8; the device-action case by reading) | A sensitive step Arx reads as a LOCKED block - a disarm / unlock that carries a `code`, `lock.open`, a device action, a generic `homeassistant.turn_on` / `script.toggle` of a scene or script - is never judged by the manual grant (`alarm.disarm`, `door.unlock`) nor by the step-up, on the script / automation run routes, the tile route, the nested-call closure and the schedules | `services/automation_scope.py:364-365,515,549,656`; `services/automation_model.py:119-139,151-163`; `services/automation_policy.py:184` |
| VD3-02 | high | CONFIRMED (probe P6) | Saving (and enabling) an automation that calls a scene / script which unlocks or disarms needs no `door.unlock` / `alarm.disarm`: the new closure judges human-started runs only, so an `automation.manage` holder wraps the sensitive item in his own trigger and Home Assistant runs it unattended | `services/automation_scope.py:699-716`; `services/automation_ops.py:546-555,1016-1044` |
| VD3-03 | high | CONFIRMED (reading) | The alarm section's own controls (a zone's bypass switch / select) are ordinary devices for scenes, scripts and automations: a scene with `switch.<zone>_bypass: on` is created and applied with device control only - no `alarm.*` permission, no code, no confirmation, no step-up - while the tile route refuses the same switch for everybody | `services/automation_scope.py:375-391,688-696`; `services/automation_model.py:1371`; `services/automation_policy.py:217,234`; `routers/ha.py:494-506` |
| VD3-04 | medium | CONFIRMED (reading) | Schedules were left out of both automation rows: a scheduled script is judged without the nested-call closure; a scene with no readable configuration needs only control of the scene entity (VD2-01 still open here, also for `POST /home/schedules`); "run now" of a disarm / unlock asks no step-up; the run-now gap is released after a time-out that may have run it | `services/schedule_view.py:357-410,426-430,579-605`; `services/schedule_ops.py:336-362,756-824` |
| VD3-05 | medium | CONFIRMED (probe P7) | Recording search: a window that itself lies in or straddles the hour the autumn change repeats is sent to the recorder as ambiguous - or REVERSED - wall-clock digits; with no file returned the answer is still `coverage: complete` | `services/recordings.py:100-101,105,163-190`; `services/timeutil.py:101-104` |
| VD3-06 | low | CONFIRMED (reading) | Export: a clip cut from a file whose start or end was guessed (repeated hour) states `actual_from` / `actual_to` in the evidence manifest as facts; the guess (`coverage: partial`) never reaches the manifest | `services/exports.py:93-110,719-760` |
| VD3-07 | low | PLAUSIBLE | Run of a script / scene / automation and the tile action: a 5xx STATUS answer from the Home Assistant side after the request left (a proxy 502 / 504, HA 500) is `bridge_error` -> recorded `failed`, audited `denied`, run gap released - the VD2-03 fix covers transport errors and time-outs only | `services/ha_client.py:270-273`; `services/automation_ops.py:296-306`; `routers/ha.py:415` |
| VD3-08 | low | CONFIRMED (reading) | NVR reboot / disk check: after an `unknown` outcome nothing holds a second press (no cooldown, no request id), and an `unknown` settings change is never settled - it cannot be undone and nothing re-reads the recorder to close it | `services/nvr_system.py:397-460`; `services/nvr_write.py:244-252`; `routers/nvr_write.py:352-382` |
| VD3-09 | low | CONFIRMED (reading) | Multimedia commands: a command whose answer was lost after it left is recorded `refused` / `failed` (never `unknown`) and answered as a plain 503 - the rule every other command path now follows | `services/media_commands.py:827-836` |
| VD3-10 | low | PLAUSIBLE | A scene member of a domain that RUNS something when its state is reproduced (`script.*: on`, a `group.*` of locks) is an ordinary member: its content is not judged | `services/automation_scope.py:375-391` |
| VD3-11 | low | CONFIRMED (reading) | Copy / restore of an automation: written enabled, then disabled by a second call - live between the two, and left live when the second call fails (a warning only) | `services/automation_ops.py:631-657` |

Counts: critical 0, high 3, medium 2, low 6.

## 2. Findings

### VD3-01 (high) - a sensitive step read as a locked block is never judged by the manual grant or the step-up

- What a locked block is. `automation_model` types only the builder's closed forms. Anything else is kept as a `locked` block
  (`mk_locked`, `automation_model.py:130-139`): a step with a secret-like key (`_preflight`, `:151-163` - **every disarm or unlock that
  carries `code:`**, which is how Home Assistant scripts disarm a panel that needs a code; the typed form can never carry one), a
  service outside `BUILDER_ACTIONS` (`lock.open`), a never-typed service (`homeassistant.*`, `automation_policy.py:184`;
  `script.toggle`), a device action (`{device_id, domain: lock, type: unlock}` - the Home Assistant editor's default way to write
  "unlock"), a template, `parallel:` / `sequence:` / the `scene:` shorthand. `sensitive` is true only when the service name itself
  matches `SENSITIVE_ACTION_RE`; `effects` is the explicit entity list when there is one, else `"unknown"` (`_static_effects`, `:119-127`).
- How it is judged. `facts_of` turns a sensitive locked block into `{"role": "locked", "sens": "locked", "entity_id": ""}`
  (`automation_scope.py:364-365`). `grant_reasons` skips every step whose role is not `device` (`:656`); `control_reasons` skips an
  alarm panel on purpose (`:691-692`); `run_closure` builds `own` and `nested` from `role == "device"` steps only (`:515`, `:510`) and
  treats a called item's locked sensitive block as "ask a confirmation" (`:511`); `item_closure_reasons` (the tile) the same (`:549`);
  `run_step_up` reads `closure["step_up"]`, which holds none of them. A locked block that is NOT flagged sensitive (a generic
  `homeassistant.turn_on` of a scene, `script.toggle`, a device action) asks nothing at all beyond control of the entity it names, or
  - with unknown effects - the run permission installation-wide and a confirmation.
- Failure scenarios (each one a probe, section 4):
  1. `script.leave_home` = `alarm_control_panel.alarm_disarm` on the panel with `code: "1234"` (written in Home Assistant by the
     installer). A resident with `script.run` on the floor, `alarm.view`, and deliberately NO `alarm.disarm` runs it from the scripts
     panel: 202, the panel is disarmed; no grant asked, no step-up (P1). The same script as a tile / map card: sent (P2) - there a
     Home Assistant user needs only control of the script entity.
  2. `lock.open` on a lock: a caller with control of the lock and no `door.unlock` runs it (P3). (The manual `lock.unlock` needs
     `door.unlock`; `lock.open` is the stronger action - it unlatches.)
  3. A device-action unlock (effects unknown, not flagged sensitive): the only rule is `script.run` installation-wide and a
     confirmation - no `door.unlock`, no step-up (by reading: `run_reasons` `:766-771`; its probe P4 was not run).
  4. A script that CALLS such a script: the closure of FIX-AUTOMATION2-2570 walks into it and finds no `device` step (P5).
  5. `homeassistant.turn_on` of a scene that disarms: the scene's own apply route refuses the caller (403 `grant_required`), the
     wrapper script runs with no confirmation at all (P8).
- Why high. The disarm with a code is the normal shape of an existing installation's "leaving / arriving" scripts, and this product is
  installed onto existing Home Assistant systems. The Arx alarm section's whole authority (alarm.* permissions, the code policy, the
  lockout, the remote rule, the step-up) is skipped by any holder of `script.run` near the panel. WisKey doors are NOT reachable this
  way (the door resolver reads device actions, lock groups and called items); ordinary `lock.*` entities, door-class covers and the
  alarm panel are.
- Fix. Judge a locked ACTION block by what it names, never by its role: (a) when its service matches `SENSITIVE_ACTION_RE` and
  `effects` is an entity list, synthesize one `device` step per entity (`alarm_disarm` -> `alarm.disarm`, `lock.unlock` / `lock.open`
  -> `door.unlock`, arm -> `alarm.arm`), so the grant, the remote rule and the step-up apply; (b) a locked block whose targets are
  `scene.*` / `script.*` / `automation.*` (generic `homeassistant.turn_on|toggle`, `script.toggle`, `scene.turn_on` with extra keys)
  becomes a ref the closure walks; (c) any other locked action with unknown effects - a device action, a template, `parallel` - takes
  the VD2-01 "unknown" rule (`unknown_scene_reasons` + both step-ups) on every human-started run, own or nested (today
  `inner["unknown_effects"]` is dropped by `run_closure`). The same on the save path: `change_reasons` uses the same `grant_reasons`,
  so a floor editor may re-save an administrator's automation that holds such a block with a trigger of his own
  (`automation_draft.sanitise` keeps a stored locked block by its fingerprint). Tests: the six probes with the opposite assertion.

### VD3-02 (high) - an automation saved around a sensitive scene / script runs it unattended

- Code. `change_reasons` (`automation_scope.py:699-716`) - the rule of create, update, code save, version restore, copy and restore -
  asks the manage permission at every target, control there, and `grant_reasons(side["steps"])`: the item's OWN typed steps. A called
  scene's / script's sensitive steps are not steps of the caller; `ref_reasons` looks at `automation.*` refs only and asks manage.
  `set_enabled` (`automation_ops.py:1016-1044`) uses `run_reasons` without the closure. FIX-AUTOMATION2-2570 added the closure to
  `run_automation` / `run_script` only and writes this down as "unchanged, documented" - but it is the same hole one step later: the
  run that matters for an automation is the one Home Assistant starts.
- Failure scenario (P6). The administrator keeps `script.open_up` (`lock.unlock` on the front door). A floor editor holds
  `automation.manage` and device control on the floor, NOT `door.unlock`; the delegation switch is on (the designed way for him to
  save). He saves an automation with the action `lock.unlock`: 403 `grant_required` (correct). He saves "when `light.office` turns
  on -> `script.turn_on script.open_up`": 201, enabled. He turns the light on from his phone: the door unlocks - no grant, no
  confirmation, no step-up, and the audit trail holds an `automation.create` row and nothing that says "door". The same with a scene
  that disarms the panel, and with `automation.trigger` of an administrator's automation.
- Fix. Apply the closure in `change_reasons` for the NEW content (`run_closure` over `j.facts`; `closure_reasons`; a nested unknown =
  the VD2-01 rule) and in `set_enabled(enable=True)`; require `confirm` when the closure is sensitive. A stored automation that
  already reaches a sensitive item keeps running (no retroactive block) but an edit of it by a caller without the grants is refused.
  The step-up cannot apply to an unattended run; asking it at save / enable time of such an automation is the nearest equivalent.

### VD3-03 (high) - the alarm's own controls are ordinary members for scenes, scripts and automations

- Code. `services/alarm.managed_controls` lists every entity the alarm section owns: each panel, each zone's bypass switch / select,
  unpaired bypass-like controls, override targets. `routers/ha.py:494-506` refuses them on the tile route for every caller (409
  `use_alarm_screen`), `device_bulk.py:267` excludes them, `schedule_policy.classify_entity` (`:283-284`) refuses to schedule them.
  The automations modules never read that list (`grep managed_controls services/automation*.py routers/automations.py` = nothing):
  `switch` is a scene capture domain (`automation_model.py:1371`), `switch.turn_on` / `select.select_option` are builder actions
  (`automation_policy.py:217,234`), `scene_member_step` returns None for a switch (`automation_scope.py:375-391`), `Access.control`
  lets `devices.control` reach a switch (`:114-121`).
- Failure scenario. A person with `scene.manage` and everyday device control on the floor (no alarm permission) creates the scene
  "evening" with `switch.back_door_bypassed: on` and applies it: 202, no confirmation, the back-door zone is bypassed; the panel
  later arms "normally" with the zone out. Or an automation "at 22:00 -> switch.turn_on <bypass>" saved under delegation. A zone
  bypass by hand needs the alarm bypass permission, the confirmation, the code policy and (when on) the `alarm.bypass` step-up.
- Probe P9 was written (an override row makes a switch alarm-owned; the tile answers 409 `use_alarm_screen`; the scene is applied by a
  caller with `devices.control` + `scene.manage`) but NOT_RUN (section 4); the finding is confirmed by reading the four modules.
- Fix. In `facts_of` / `scene_member_step` / the typed device step: an entity in `alarm.managed_controls(conn)` is a sensitive step
  of class `alarm`; simplest safe rule = refuse it outright in authored content (422 `alarm_managed_control`, the schedules' code and
  text) and refuse to run / apply an existing item that holds one unless the caller holds the alarm bypass permission at the panel,
  with the confirmation and the `alarm.bypass` step-up. Hide those entities from the automations catalogue.

### VD3-04 (medium) - the schedules path was left out of both automation rows

Four gaps, one place:
1. **Scripts.** `schedule_view.item_run_reasons` (`:579-605`) calls `run_reasons` without `run_closure`; `_config_facts` derives
   `sensitive` and `lowering` from the script's own steps (`:404-405`, `_lowering_step` `:426-430`). A script that calls a disarming
   scene is therefore not sensitive (no `schedule.sensitive`), not "lowering" (no administrator approval mark, `_approval`
   `:375-381`), and needs no `alarm.disarm`: a `schedule.manage` + `script.run` holder schedules it, or presses "run now"
   (`schedule_ops.run`, `:756-824`). The change note of FIX-AUTOMATION2-2570 names this as "not in this row".
2. **Scenes Arx cannot read** (VD2-01 again). For a YAML / id-less scene `_config_facts` returns `_facts = None` (`:393-394`), and
   `item_run_reasons` then answers `[] if a.control(entity_id)` (`:589-591`) - control of the scene entity only, `sensitive` false.
   The apply route now fails such a scene closed; the schedule of it (also the home screen's `POST /home/schedules`,
   `routers/home_family.py:289-298`) does not. FIX-AUTOMATION-2570's note says "schedules ... inherit the member grants": true for
   readable scenes only.
3. **No step-up.** "Run now" of a schedule that disarms or unlocks is a human-started physical action; `schedule_ops.run` never calls
   `step_up.guard_action` (no reference in `schedule_ops.py`, `schedule_view.py`, `routers/schedules.py`), while the tile, the
   scene, the script and the automation now do.
4. **Unknown outcome.** `schedule_ops.bridge_call` records a `scheduler_timeout` as `unknown` (`:350-352`) but `run` gives the
   10-second gap back on every `ApiError` (`:819-822`) and the `audited` wrapper writes `denied` - exactly VD2-03, unfixed here.
- Fix. One shared "judge a run" function for the three callers (automations run, tile, schedules): `run_reasons` + `run_closure` +
  `closure_reasons`; a scene / script with `_facts is None` = the VD2-01 unknown rule; `sensitive` / `lowering` / the approval mark
  computed from the closure; `step_up.guard_action` in `run` for the closure's steps; keep the gap and audit `allowed / unknown`
  after `scheduler_timeout`.

### VD3-05 (medium) - a search window inside or across the repeated hour: ambiguous or reversed digits, answer "complete"

- Code. `list_matches_why` turns the UTC window into the recorder's wall clock with `utc_to_nvr_wall` (`recordings.py:100-101`,
  `timeutil.py:101-104`). FIX-VIDEO2-2570 flags `partial` only when a RETURNED file touches the repeated hour
  (`_search_uncached`, `:163-190`); the window itself is never looked at, and `coverage` starts as `complete` (`:105`).
- Failure scenario (P7). Israel, 25.10.2026. A screen asks for 22:45Z - 23:15Z (a playback around an event at 23:00Z = 01:00, the
  second time). The window is sent as `01:45:00 -> 01:15:00`: the end is before the start. The recorder returns nothing (or an
  error); the answer is `segments: []`, `coverage: complete` - "no recording" stated as a fact for half an hour the recorder was
  never asked about. A window wholly inside the second occurrence (23:00Z - 23:30Z = 01:00 - 01:30) is sent with the same digits as
  the first occurrence; when the recorder has files only in the other occurrence the answer is again "complete, nothing".
- Fix. Before the search: if `instant_in_repeated_hour(start)` or `(end)` - or the wall window is reversed - widen the wall window to
  the whole repeated hour (start of the first occurrence .. end of the second), let `nvr_span_to_utc` place the files against the
  real UTC window, and always answer `partial` with the repeated-hour note. Same in `exports._files_for`.

### VD3-06 (low) - the export manifest states a guessed time as a fact

`_files_for` marks the job `partial` when a file's reading was a guess (`exports.py:93-110`), but the cut (`-ss` from
`first_start`, `:719-723`) and the manifest (`actual_from`, `actual_to`, the files' `start_at` / `end_at`, `:743-760`) use the guessed
instants with no mark; the output file name is the local time, identical for both occurrences. An evidence clip from the repeated
hour can be an hour off what its manifest says. Fix: carry `ambiguous` per file into the manifest (`"time_basis": "wall_clock,
repeated hour - occurrence not known"`), add a manifest note, and put the UTC instant in the file name for such an export.

### VD3-07 (low, PLAUSIBLE) - a 5xx status after the request left is "failed"

`_bridge_post` maps any HTTP status >= 400 to 503 `bridge_error` (`ha_client.py:270-273`). `automation_ops.bridge_call` treats only
`config_timeout` and `ha_unavailable` (transport) as unknown (`:296-306`); `routers/ha.py:415` the same for the tile. When the add-on
talks to Home Assistant through a proxy that answers 502 / 504 after it forwarded the request (Home Assistant restarting mid-run), or
HA answers 500 from inside the service, the run is recorded `failed`, audited `denied`, the gap is released and the client is told
it did not run. Not reproduced (no proxy in the fakes). Fix: `bridge_error` with `details.status >= 500` on a run op / an execute =
unknown, as `nvr_write.put_outcome_unknown` already rules for the recorder.

### VD3-08 (low) - after "unknown": nothing holds the second press, nothing settles the row

- `nvr_system.reboot` and `start_smart_test` (`:418-460`) answer 504 `action_outcome_unknown` and say "wait a few minutes", but a
  second POST is sent at once: no cooldown and no `client_request_id` (the pulse has both; the camera reboot holds its 5-minute
  cooldown for `unknown`). A recorder that took the first reboot and is slow to drop the link takes a second one.
- An `unknown` settings change (`nvr_write.apply_change`, `:244-252`) stays `unknown` for ever: the generic undo refuses it, and no
  path re-reads the document to settle it `applied` / `failed`. If it was applied, the operator has a change he cannot roll back
  from the change log (the `before` document is stored). Fix: a "check now" on an unknown row (GET, compare with `after` / `before`,
  settle), after which the ordinary undo applies; a 60-second hold per recorder after an unknown reboot.

### VD3-09 (low) - multimedia commands: a lost answer is "refused"

`media_commands.run` (`:827-836`): any `ApiError` from `call_bridge_execute` sets the command `refused` and the action `failed`, and
re-raises the 503. A read time-out after the command left (power on of a receiver, a volume step, play) is thus "failed"; the person
presses again and the step is applied twice / the toggle-like source command flips back. Fix: the `maybe_sent` rule of
`routers/ha.py:415` (`unknown`, 504 `action_outcome_unknown`, not retryable).

### VD3-10 (low, PLAUSIBLE) - scene members that run something

Home Assistant reproduces a scene member by its domain: `script.x: "on"` starts the script, an old-style `group.*` forwards the state
to its members (locks included). `scene_member_step` knows lock, alarm panel, siren and door-class cover only; a scene written in
Home Assistant with such a member is judged by control of the member entity. Arx itself cannot create one
(`SCENE_CAPTURE_DOMAINS`). Fix: a member of domain `script` / `automation` / `group` = a ref for the closure, else unknown.

### VD3-11 (low) - copy / restore: live between the write and the disable

`_after_write` (`automation_ops.py:652-657`): the upsert creates the automation (Home Assistant loads it enabled), then a second
bridge call disables it. Between the two a time or state trigger can fire; when the second call fails the copy stays live with a
`not_disabled` warning - for a restored automation that reaches a door or the alarm this is the CD2-04 case again. Fix: write
`initial_state: false` in the config of a copy / restore (removed by the enable route), or disable first and report an error (not a
warning) when the disable fails.

## 3. The 2.57 rows of the area

| Row | Item | Verdict |
|---|---|---|
| FIX-AUTOMATION-2570 | CD2-02 scene members judged as the manual action (apply route, tile route) | fix verified (reading + its tests); incomplete for the alarm's bypass controls (VD3-03) and run-something members (VD3-10) |
| | VD2-01 unreadable scene fails closed | fix verified on the apply route and the tile; **incomplete in schedules** (VD3-04 item 2) |
| | VD2-03 unknown outcome 504 + gap kept | fix verified for transport errors, time-outs and mid-run exceptions; incomplete for a 5xx status (VD3-07) and for schedules' run-now (VD3-04 item 4). The gap that is kept is the ordinary one (10 s run, 3 s scene): short for a door |
| | CD2-04 copy / restore disabled | fix verified; a live window remains (VD3-11) |
| | CD2-05 pending settled after 10 min | fix verified (settled `unknown`, never re-sent; the in-flight checks stop counting it) |
| | CD2-07 trace calls outside the write lock | fix verified |
| | CD2-11 / CD2-16 / CD2-19 schedule lows | fix verified |
| FIX-AUTOMATION2-2570 | nested calls judged, depth 3, deeper = unknown | fix verified for typed steps (cycle-safe, depth 4 fails closed); **incomplete**: locked sensitive blocks own and nested (VD3-01), save / enable (VD3-02), schedules (VD3-04 item 1) |
| | step-up for runs | fix verified for typed steps; none for locked blocks (VD3-01) and schedules (VD3-04 item 3) |
| | "turn on now" after copy / restore (frontend) | read; consistent with the enable route (the confirmation comes from the server's 409) |
| FIX-VIDEO-2570 | NVR settings / reboot / disk check / camera reboot: lost answer = unknown | fix verified; follow-up VD3-08 (no hold after unknown, unknown rows never settled) |
| | media card `serverNow`, alarm `expires_too_far`, OSD re-read, schedules bulk on the page | fix verified (reading) |
| FIX-VIDEO2-2570 | VD2-02 detect outside the write lock, one listen per caller | fix verified |
| | VD2-04 DST fold in the recordings search | fix verified for files that touch the repeated hour; **incomplete** for the window itself (VD3-05), the export manifest (VD3-06); declared open by the row: the playback screen does not show `clock_change_note`, the history map cannot address the repeated hour |
| | VD2-06 repeated page, VD2-07 impossible date 422, VD2-08 midnight split, VD2-09 smart partial write, VD2-10 hidden members, VD2-11 reviewed per recorder | fix verified (reading; VD2-08 still needs the lab answer on what the recorder writes) |

No regression of behaviour that used to be right was found in these rows. One behaviour change to know: the owner of a shared view
who lost the right to manage shared views can no longer edit or un-share it (he can still delete it) - intended by VD2-10.

## 4. Tests run (real results)

All on the runner (slot B, `~/work/slotb.sh`), a detached worktree of `39135709a`, night 28-29.11. The probe files were throw-away
(`tests/test_p2571r_vd_confirm.py`, `tests/test_p2571r_vd_confirm3.py`; not committed; jobs `p2571r_vd_confirm*.sh`). Each probe asserts
the CURRENT behaviour a finding names, on the project's own fixtures (`automations_fixture.autos_app`, the fake bridge; `test_recordings`
fake recorder). "omer" = a Home Assistant non-administrator with a floor-scoped role.

| Probe | What it does | Result |
|---|---|---|
| P1 (VD3-01) | script = `alarm_disarm` on the panel with `code`; omer: `script.run`, control, `alarm.view`, `alarm.arm` on the floor, NO `alarm.disarm`; `POST /automations/script/leave_home/run` `confirm: true` | **passed**: 202, one `run_script` sent |
| P2 (VD3-01) | the same script from the tile route (`POST /ha/entities/script.leave_home/actions`) | **passed**: 202, one `execute` sent |
| P3 (VD3-01) | script = `lock.open` on the front-door lock; omer without `door.unlock` | **passed**: 202, sent |
| P4 (VD3-01) | script = a device-action unlock; a caller with `script.run` installation-wide, no `door.unlock` | **NOT_RUN** (queued again after its set-up error; slot B did not come free in over an hour, the job was withdrawn) - VD3-01 item 3 stands on reading only |
| P5 (VD3-01) | script `outer` calls `script.inner_unlatch` (`lock.open`); omer without `door.unlock` | **passed**: 202 (the closure finds nothing to judge) |
| P8 (VD3-01) | scene that disarms: its own apply route answers omer 403 `grant_required`; a script whose step is `homeassistant.turn_on` of that scene, run by omer WITHOUT `confirm` | **passed**: 403 for the scene, 202 for the wrapper |
| P6 (VD3-02) | delegation on; omer (`automation.manage` + control on the floor, no `door.unlock`) creates an automation: (a) `lock.unlock` typed; (b) `script.turn_on` of the administrator's unlocking script | **passed**: (a) 403 `grant_required` `door.unlock`; (b) 201, enabled, one `upsert` sent |
| P7 (VD3-05) | `GET /cameras/{id}/recordings?from=2026-10-24T22:45:00Z&to=2026-10-24T23:15:00Z` (Asia/Jerusalem), the fake recorder answers no match | **passed**: the search was sent as `2026-10-25T01:45:00Z` -> `2026-10-25T01:15:00Z` (reversed); answer `segments: []`, `coverage: complete`, empty note |
| P9 (VD3-03) | a switch made an alarm-owned bypass control (override row); the tile route as the administrator; then a scene holding it applied by a caller with `devices.control` + `scene.manage` only | **NOT_RUN** (written and queued; withdrawn for the same reason) - VD3-03 stands on reading only |

First run of the first file: 7 passed, 1 failed in 20 s - the failure was P4's own set-up (a role name already used by the fixture,
`role_name_taken`), not a product answer. P4 with the name fixed and P9 were queued as two more jobs; neither got slot B within
about 70 minutes (20-27 jobs of the night's other agents waiting), so both were withdrawn and are reported NOT_RUN.

NOT_RUN in this pass: the area's backend files and frontend unit specs as a whole (the second pass ran them at v2.56.0: 115 backend
files 13,700 passed, 850 frontend unit tests; the 2.57 rows' own new tests were run by their authors and by the train gate, not
re-run here), browser page specs, pixel baselines, anything on a device or the lab.

Assertion strength of the rows' new tests (sampled: `test_fix_automation_2570.py` 26 tests, `test_fix_automation2_2570.py` 14,
`test_fix_video_2570.py`, `test_fix_video2_2570.py` 9): concrete status codes, error codes, grants, audit rows and "nothing was sent"
counts; two `status_code in (200, 202)` are followed by a sent-call count. No test that cannot fail was found. What they do not cover
is exactly the findings: no test holds a locked sensitive step (every disarm / unlock in them is a typed step), none saves an
automation around a sensitive item as a non-holder, none schedules such a script or an unreadable scene, none asks for a recordings
window narrower than the repeated hour.

## 5. Checked and fine

- Scene apply (`automation_ops.apply_scene`), tile `scene.turn_on` / `script.turn_on` (`routers/ha.py:255-330,536-557`): order is
  permission -> other refusals -> member / closure grants (audited 403) -> confirmation -> step-up -> identity -> record -> send;
  nothing is recorded or sent before a refusal; idempotent by `(user, client_request_id)`; the bulk route never takes a scene, a
  script, a lock, a panel, a siren or a button (`device_bulk.NEVER_BULK_DOMAINS`); no `automation.*` action exists on the tile route.
- `run_closure` (`automation_scope.py:468-518`): `script.turn_off`, `automation.turn_on|off` not walked; a script's own service
  (`script.<key>`) walked; `seen` ends cycles; depth 4 = unknown = strongest rights + both step-ups; an item missing from the mirror
  or with an unparseable config = unknown.
- Quick launcher, area quick sheet, scenes panel, home scene buttons (`api/run-confirm.ts`, `home/home-scene-run.ts`): one request,
  one more with `confirm: true` and the SAME request id only after an explicit yes to the server's 409; an unknown outcome is amber
  "unknown", never re-sent. They all use the automations routes above - no separate path to a scene.
- WisKey doors: `door_run_guard.judge_entity_action` / `judge_item` / `check_config` resolve device actions, lock groups, called
  items and scene member states on tile, run, enable and save - re-read, unchanged by 2.57.
- A local (Arx-only) identity runs only items on the runnable allowlist (`service_identity.subject`, `automation_ops.bridge_body`).
- `timeutil.nvr_span_to_utc` / `wall_is_repeated`: the spring gap is not "repeated"; a file across the change is placed on the
  second occurrence; inside a window the first overlapping reading wins; every guessed file sets `partial`.
- `nvr_schedule._split_action`: same-day, next-day-00:00, multi-day and week-wrap cases; the writer writes each range as its own action.
- `nvr_write.apply_change` unknown branch, `camera_reboot.finish` (cooldown counts `unknown`), `set_notify` per-document `unknown`,
  `smart_partial_error` (nothing written before = the original refusal).
- `routers/views.py` `_keep_hidden`: hidden cameras keep their places, the 16 limit is checked after the merge, the answer hides them.
- `automation_ext.detect_press`: `_LISTENING` released in `finally`, the listen and the trigger read inside `unlocked(conn)`.
- Still-not-covered items read in this pass: `media_commands.run` (envelope, permission at the anchor, public rule, leader / fan-out
  rights, power gate, record-then-send, idempotency - fine except VD3-09); `ma_direct.py` (allow-listed commands, LAN-only pinned
  address, no redirects, one hard budget, token never logged - fine); `recorders/provision_time.py` (device POSIX rule, both folds,
  `ambiguous` flags - fine by reading; `vendor_io` / `provision_playback` not traced call by call).

## 6. Still not covered (honest)

- `api/automations.ts` (172 KB) and the authoring services beyond what the findings needed: `automation_draft.sanitise` /
  `builder_expressible`, `automation_blueprints`, `automation_text*`, the code-view save path (who may introduce a NEW locked block
  was read only at `judge`: code view + Home Assistant administrator).
- `media_query.py`, `media_groups` / `media_queue` beyond the second pass's read.
- `recorders/provision_playback.py`, `vendor_io.search` end to end.
- Frontend: `scene-editor.ts`, `live-overview.ts`, `investigate-reviews.ts` beyond the mark path, the automation drawer's "turn on
  now" banner - read as diffs only, no browser run in this pass.
- VD3-03 (probe P9 written, not run), VD3-04 and the device-action case of VD3-01 (P4) have no runner result - reading only. The
  first thing a fixing row should do is turn them into failing tests. VD3-07 needs a proxy between the add-on and Home Assistant.
- Lab questions carried over: how the recorder names files across the autumn change and which occurrence a wall-clock search / RTSP
  playback returns (VD2-04, VD3-05); whether the recorder writes cross-midnight schedule actions (VD2-08).
