# SMALLFIX-SAFETY-2580 - six small safety fixes for 2.58

Row of the 2.58 train. Base: `origin/release/2570-train` at `aaadfbb3d`. Branch `pilot/SMALLFIX-SAFETY-2580`.
Owner answers of 29.11, all = the recommendation (a): FIX-SA5-2573 Q2 / Q3 / Q4, FIX-WA3-2572 Q3, FIX-CD5-2573 Q1, and review
`DEEP6-2574-R258A` R6RA-07. Each item was confirmed at the base before the fix (the new tests fail there - see the results).

Physical rules unchanged: no retry, no queue; an UNKNOWN outcome stays UNKNOWN (never "failed", never "done").

## What changed

### 1. Cast: approval withdrawn / multimedia off ends the casts at once (FIX-SA5-2573 Q2)
- `PUT /multimedia/admin/devices/{key}` with `approved: false` and `POST /multimedia/admin/approve` with `approved: false` call
  `cast_sessions.end_outlawed` in the same request (new helper `routers/multimedia._end_unapproved_casts`).
- `PATCH /settings` with `multimedia.enabled = false`: new step `settings_patch/effects.multimedia_switched_off` (after the values are
  stored) calls `end_outlawed` too.
- Same behaviour as the cast switches of FIX-SA5-2573: token revoked, ONE stop (and the restore rule's off), never retried, stop
  reason `admin`, `lost` = `not_approved` / `module_off` in the `media.cast.stop` audit row. The janitor's 30 s round stays as the
  safety net. No response shape changed (these routes do not report a count).

### 2. Emergency: a release that reached no door keeps the incident in effect (FIX-SA5-2573 Q3)
- `door_emergency._recount`: when every release row of an incident ended UNKNOWN with a `not_sent:*` code (nothing was sent), the
  incident goes back to `in_effect` (all doors acknowledged at apply) or `in_effect_partial` - not `released_partial`. The doors'
  programs stay paused, no "ended" notification is sent, the "started" alert stays open.
- Audited `door.emergency.release_failed` (decision `failed`, reason `not_sent`, the codes, the releaser, the release id) and a new
  notification source `door.emergency.release_failed` (critical, managers; he + en: "חירום: השחרור נכשל" / "Emergency: release failed";
  resolved when the incident is released). The notification texts of this module exist in he + en only.
- `age_pending`: a RELEASE row aged while still `pending` (never claimed, so never sent) gets the code `not_sent:deadline` (was
  `deadline`); a `sent` row keeps `deadline` (a command may have gone out). Apply rows unchanged.
- `release()`: a new release of an incident that went back to in effect makes its UNKNOWN / refused release rows `pending` again
  (upsert; the attempt count goes on) - before, `INSERT OR IGNORE` would have left them unknown and nothing would be sent.
- Not applied to a LOCK released as part of an OPEN's step over it (`superseded_by` set): that path keeps its rule.
- Never retried: nothing goes out until a person presses release again.

### 3. Emergency: the dead automatic release retry is removed (FIX-WA3-2572 Q3)
- `_retryable(..., "release")` is always False (was True for an OPEN's release): no `next_at`, `retry_planned: false` in the audit row.
- `retry_tick` follows apply rows only (its release branch never ran: `_recount` leaves `releasing` at the first settle).
- The operator's "release again" (FIX-WA3-2572) is the only way to send another release. Docstrings of `release_again_doors` updated.
- `tests/test_door_emergency.py::test_dw09_...` pinned `_retryable({"kind": "open"}, "release") is True`; now `False`.

### 4. Automations: floor-scoped schedule grants (FIX-CD5-2573 Q1)
- `routers/automation_ext._require_any`: a permission outside the automation module's own list (`scope.PERMS`: `schedule.view`,
  `schedule.manage`) is read by its own reach (`ha_scope.visible_floors`), as the restore route already did. A schedule manager on a
  floor now reads `GET/POST /automations-ext/conflicts` (schedule source) and asks the schedule device-test plan; before, only an
  installation-wide grant passed (and for the conflicts GET not even that: `perms[0]` was `automation.manage`). Nothing else widened:
  the automation source still needs `automation.manage`; a caller with none of them gets the same audited 403.

### 5. Cast: the view of a withdrawn screen keeps the contract (FIX-SA5-2573 Q4)
- `cast_sessions.view`: a screen no longer in the catalog of targets (approval withdrawn) is named from its own row
  (`load_catalog(approved_only=False, only=key)`); `screen_name` is always text (empty only for a screen gone from the media table).
  The permissions of the view (`can`) still use the approved catalog only.
- Wire models `CastSessionsSession`, `CastSession`, `CastStopSessionSession`: `floor_name`, `area_name`, `camera_name` are
  `str | None` (a screen placed on no floor / area; a reader without `video.live`) - the values the routes already sent and the
  client's own type (`frontend/src/api/cast.ts`) already declared. `frontend/src/api/generated/wire-cast.ts` regenerated (no client
  imports these generated types).

### 6. Step-up: a proof bound to one action passes that action only (R6RA-07)
- `step_up.guard`: the request-wide latch `request.state.sw_step_up = "ok"` is set only by a proof that covers every action (the
  window / a general one-shot proof) or when step-up does not apply to the caller at all. An action-bound proof (`push`, `alarm_pin`,
  `device_key`) - and "no method for THIS action" (`not_applicable` = `no_method`, judged per action) - now records only that action
  (`request.state.sw_step_up_actions`). A run-now / scene / run that asks `alarm.disarm` then `door.open` asks each one.

## Files
- backend: `routers/automation_ext.py`, `routers/multimedia.py`, `routers/settings_patch/__init__.py`, `routers/settings_patch/effects.py`,
  `services/cast_sessions.py`, `services/door_emergency.py`, `services/notify_policy.py`, `services/notify_policy_en.py`,
  `services/notify_policy_text.py`, `services/step_up.py`, `wire/cast.py`.
- frontend: `src/api/generated/wire-cast.ts` (generated).
- tests: `tests/test_smallfix_safety_2580.py` (new, 12 tests), `tests/test_door_emergency.py` (the `_retryable` pin),
  `tests/test_settings_patch_audit_order.py` (the AFTER table pin), `tests/fixtures/bill_ledger_b_sql_golden.json` (the seeded
  `notify_policies` row of the new source, two traces).

## Tests (real results)

A full release gate held the runner (slot B waits while it runs), so the row's own runs were made on the PC, one test file at a time
(`C:\cloude\smplwisebms\.venv`, Python 3.12, `SW_WIRE_STRICT=1` from conftest), 29.11 afternoon.

New tests `tests/test_smallfix_safety_2580.py`:
- BEFORE (the base's sources `aaadfbb3d` + this file): **9 failed, 3 passed** - every fix test fails (items 1 x3, 2, 3, 4, 5, 6 x2);
  the 3 that pass are the guards that must not change (an approval given ends nothing; a release with one door answered UNKNOWN is
  still `released_partial`; a window proof still covers the whole request). Item 5 failed with `ResponseValidationError` on
  `GET /multimedia/cast/sessions/{id}`.
- AFTER (branch head): **12 passed**.

Related suites, AFTER, PC: `test_door_emergency` 26 passed; `test_fix_wa3_2572` 27; `test_fix_sa5_2573` 19; `test_door_emergency_retry_open_295` 6;
`test_wkr5_295_emergency` 4; `test_doorwin2_review2` 11; `test_quiet103` 15; `test_bill_ledger_lifecycle_b` 25 (golden with the new
source's row); `test_cast_sessions` 35; `test_cast_access_lost_2540` 8; `test_media_admin_list` 3; `test_settings_patch_audit_order` 8
(after the AFTER-table pin; 1 failed before the pin - expected); `test_mfa_t095_rest_2530` 26; `test_mfa_stepup_2490` 22;
`test_mfa_stepup_gates_2490` 19; `test_sched_nested_2580` 15; `test_fix_cd5_2573` 22; `test_wire_routers_e_2480` 95.
`scripts/gen_wire_types.py --check`: exit 0. `ruff check` of the changed Python files: clean.

Queued on the runner (slot B, `~/work/p2580_safety_be.sh`, waits for the gate to end): the same before/after pair plus ten groups of
related suites (door emergency / WisKey emergency, cast / media, settings, step-up / MFA, automations, notify / i18n, wire) and the
wire ratchet. NOT_RUN at the time of this note; its summary lands in `~/work/p2580_safety_out/summary_be.txt`.

NOT_RUN: frontend (no UI text or look changed; the regenerated `wire-cast.ts` is not imported by any client module - `tsc` not run);
no lab.

## Rollback
Revert the row's commits. No migration, no setting. The new notification source's policy row (seeded on first use) is harmless if left.
