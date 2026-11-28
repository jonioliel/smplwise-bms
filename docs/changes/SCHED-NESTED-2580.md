# SCHED-NESTED-2580 - a schedule's "run now" judged for what its script / scene reaches; insights holds (CU2-20) (2.58)

Base: origin/release/2570-train (9e6ba5902). Branch pilot/SCHED-NESTED-2580.

## 1. "Run now" of a schedule that runs a script or a scene

Before: `schedule_ops.run` judged a scheduled script / scene with `schedule_view.item_run_reasons` - the item's OWN typed steps only
(`automation_scope.run_reasons`); a script that calls a scene / script / automation which disarms an alarm panel or unlocks a lock ran
from "run now" without `alarm.disarm` / `door.unlock`, and a scene known only by its member list (or not at all) needed control of the
scene entity only. No step-up was asked on a schedule's run-now at all. FIX-AUTOMATION2-2570 had left this open ("The schedules' run now
of a script ... is not in this row").

Now (`schedule_ops.nested_run_gate`, `schedule_ops.run_now_step_up`), for the slot being run, reusing the FIX-AUTOMATION2-2570 helpers
unchanged:

- A scheduled script: `automation_scope.run_closure` over its facts (transitive, depth `EFFECT_DEPTH`, cycle-safe) and
  `automation_scope.closure_reasons` - every sensitive step a called scene / script / triggered automation reaches needs what its own
  manual action needs (403 `grant_required` with `details.grant` / `path: "calls"`, 403 `entity_not_controllable`, or the remote
  channel's alarm code). A call whose content cannot be read fails closed exactly as there (VD2-01): 403 `forbidden`,
  `details.reason = "scene_members_unknown"`, unless the caller holds `ha.entity.control`, `door.unlock` and `alarm.disarm`
  installation-wide.
- A scheduled scene: `automation_scope.scene_sensitive_steps` (its readable config, else its member list judged as each member's
  strictest action, else - not an integration's own scene - unknown, the same fail-closed rule), as the device route's `scene.turn_on`.
- Refusals use `automation_ops.reason_error` (the same codes and details as running the script directly), are audited by the route
  (`schedule.run` denied; `details.nested_entities` / `nested_classes` / `nested_unknown`), and nothing is recorded or sent.
- Confirmation: a run whose items reach something sensitive asks 409 `confirmation_required` (a script / scene slot already did:
  `script.turn_on` / `scene.turn_on` are "attention" actions; the nested flag is added to the same check).
- Step-up: after the grants and the confirmation, before the creator's alarm code is checked and before anything is sent, a run-now that
  disarms (`alarm.disarm`), bypass-arms (`alarm.bypass`) or unlocks (`door.open`) - in the slot itself or through the scheduled script /
  scene, or a call that cannot be read (both) - asks the same fresh step-up proof as the manual action (`automation_ops.SCENE_STEP_UP`;
  403 `step_up_required`; only when the administrator turned step-up on; nothing queued or retried). The schedule writer now carries the
  HTTP request (`W.request`, set by `routers/schedules._writer`). The component's own timed runs are not Arx requests and are never asked.
- Not changed: a scheduled script WITHOUT a readable config keeps its earlier rule (`script.run` installation-wide and the owner's
  mark, decision 2), as on the automations screen (FIX-AUTOMATION2-2570 open question). Saving / enabling a schedule keeps its rules
  (the new checks are for human-started runs, as for automations). Automations are not schedulable (`ITEM_CLASSES` = script, scene).

## 2. CU2-20 - the monthly report's WhatsApp delivery no longer burns its attempts on transient states

Before: `channel_down` (the account not sendable) and `rate_limited` (the shared pacing said "not now") counted as attempts; four
attempts 5, 10 and 15 minutes apart failed the month for good after about 30 minutes of downtime or an alert storm.

Now (`insights_delivery._hold_or_fail`): both states are HOLDS - nothing was tried, so `attempts` is not counted; the row is `held`
with that reason and `not_before` = now + half its age, bounded 5 to 60 minutes (`HOLD_STEP_MIN_S` / `HOLD_STEP_MAX_S`); a row held
`HOLD_MAX_S` (3 days) after it was planned is settled `failed` with the hold's reason (honest: the report did not leave - not
"unknown", nothing was sent; never retried for ever). A row without a readable plan time is never held without a bound (settled at
once). Real attempts are unchanged: a transient mail error, a WhatsApp `NOT_SENT` and an error before the send still count against
`MAX_ATTEMPTS`; anything that may have left stays `unknown_outcome`, never retried (CU2-19).

## Tests

The runner was unreachable / out of memory tonight (SSH banner timeouts, < 1.3 GB free; the slot B job never started), so these ran on the PC, ONE test file per process, the main checkout's venv. New: `tests/test_sched_nested_2580.py` (8),
`tests/test_insights_hold_2580.py` (5).

| Run | Result |
|---|---|
| new `test_sched_nested_2580.py` on the base 831da0898 (fix files at the base) | 6 failed, 2 passed (the run went out: 202 where 403 is due; the 2 pin unchanged behaviour: the confirmation, a plain script) |
| new `test_sched_nested_2580.py` after (54b006b3b) | 8 passed |
| new `test_insights_hold_2580.py` on the base | 5 failed (attempts burned: `failed` after 4, `rate_limited` attempts 4; no hold constants) |
| new `test_insights_hold_2580.py` after | 5 passed |
| test_schedules_more_actions / scope / api / review | 25 / 17 / 31 / 22 passed |
| test_fix_automation2_2570, test_schedimpact_295_addon | 14 / 17 passed |
| test_insight215_slice3, test_notify_lang_senders_2520 | 38 / 15 passed |

NOT_RUN: the full backend suite and the other schedule / automation / step-up files (test_schedules_state / trash_runs / conditions / mirror / p0 / settings / followup / review2, test_fix_automation_2570, test_mfa_stepup_gates_2490, test_janitor), frontend (no frontend change), any lab / Home Assistant contact.
