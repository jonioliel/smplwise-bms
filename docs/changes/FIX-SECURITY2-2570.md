# FIX-SECURITY2-2570 - second deep review 2.57, security / admin: SA2-03, SA2-04, SA2-05 (b, c)

Source: `docs/review/DEEP-REVIEW-2570-SECURITY-ADMIN.md` (branch `review/DEEP2-2570-SECURITY-ADMIN`). Base: `release/2570-train`
(rebased onto 553194542). SA2-05 (a) - `paramiko` on the runner - was done by the lead (not in this branch).

## SA2-03 - branding cards: a failed first read left a savable default form

- `frontend/src/screens/system-brand-installer.ts`: `canEdit` is true only after the stored profile was read (`allowed` keeps the
  permission alone, so a failed read is never shown as "view only"). A failed read shows the error with "try again" (`data-wl-load-error`,
  `data-wl-retry`); every field, the accent buttons, the logo / pack actions and the save stay closed until a read succeeds. The save
  sends only the fields that differ from the stored ones (`PUT /brand/white-label` already takes a partial body).
- `frontend/src/screens/system-brand-colors.ts`: the same (`data-brand-load-error`, `data-brand-retry`); the swatches were editable
  from `can('system.configure')` before the read answered - now only after it, from the read's `can_edit`. The save PATCHes only the
  colour that changed, so picking the accent alone never rewrites the stored switch colour.
- New text (he + en; these two modules have no ar / ru): `whiteLabel.loadFailed`, `whiteLabel.retry`, `brandColors.loadFailed`,
  `brandColors.retry`.
- Look: unchanged once the read succeeds (no pixel baseline touched); the new state is the error line. Compare page:
  `private/planning/sec2_brand_compare_2026-11-28.html`.

## SA2-04 - hand-written authorization refusals are audited

- New shared helper `rbac.audited_refusal(conn, principal, exc, *, action, resource_type, resource_id, reason, request_id, details)`:
  writes the `denied` audit row `rbac.require` would have written and returns the SAME error, so every answer (status, code, text,
  details) is byte-for-byte as before. The row survives: an ApiError commits the request transaction; a read-mode request writes it
  through `write_aside` (audit.audit).
- Review's confirmed places, fixed: `door_automations.py` (both refusals of `access.doors.automate`), `wall.py` (`wall.view`; the import
  is local to the function because the import block is another row's edit), `devices.py` (a lock / alarm panel's activity, and the alarm's
  `alarm.view`), `home_family.py` (home tickets), `home_wall_events.py` (no family calendar to book).
- Review's confirmed places NOT changed:
  - `automations.py:387-388` (scene capture): already audited - the raise is inside `with w.audited("automation.capture", "scene")`
    (services/automation_ops.py `audited`: every ApiError inside writes a `denied` row with its code). Left as is.
  - `playback.py:76-77` (another user's playback session) and `views.py:138-139` (deleting another user's saved view; also `:83`, `:125`):
    files FIX-VIDEO2-2570 is changing (hunks next to these lines). For that row / the train: wrap each in `audited_refusal`
    (actions `video.playback` / `views.edit`, `reason="not_owner"`).
- Sweep of the other suspects (56 at the base by the review's measure; 35 after this change), fixed: `home_family.py` presence
  (`presence.report`, twice), `plan_view.py` (`map.read`), `door_windows.py` (door calendar, emergency state, emergency incident),
  `exports.py` (another user's export job), `playback_groups.py` (another user's playback group), `devices.py` (another user's bulk run),
  `incidents.py` (live video withheld), `access_control_station_people.py` (station user numbers are sensitive), `calendar_feeds.py`
  (a feed's remote switch), `wiskey_validation.py` (witness by a non-administrator).
- Real refusals left for the rows that own the files (listed, not edited): `ha.py:541` (another user's action poll - FIX-AUTOMATION-2570 and
  FIX-MAPS2-2570 change ha.py), `presence.py:109` (FIX-UTIL-B-2570), `tickets_budgets.py:178`, `tickets_contacts.py:85`, `tickets_rfq.py:78`
  (tickets, FIX-TICKETS2-2570), plus playback.py / views.py above.
- Not permission refusals (left as they are): wrong / malformed codes, step-up challenges, "Arx users only", the public sign-in guards
  (feature off, https, CSRF), CSRF of system update, interactive-only channel rules, `identity_unmapped`, feature switches, wall profile
  configuration and photo-folder validation, WisKey's own refusal of a read, the wall panel's own rules.
- Guard: `tests/test_audited_refusals_sa2_04.py` - the helper, six fixed routes and the playback group (403 of before + exactly one
  `denied` row), and a RATCHET: per router file, the hand-written 403s with no audit call in the six lines before them may only go down
  (baseline 35, each file's reason in the test).

## SA2-05 - security tests that no gate runs

- (b) The three passkey ceremony tests (`unit-mfa-ha-passkey-2520.spec.ts` "the ceremony", `unit-mfa-reset-channel-ui-2520.spec.ts`
  "the ceremony" and "a cancelled ceremony") skipped themselves when the page was not `localhost`; every lane serves `127.0.0.1`. New
  helper `frontend/tests/helpers/localhost-origin.ts` (the technique unit-mfa-passkeys-2490 already uses): on a non-localhost base the
  page opens at `http://localhost:<port>` and every request the spec does not mock is fetched from the real base URL. The skip is now an
  assertion: a ceremony that cannot get a localhost page FAILS instead of skipping.
- (c) `fixture_specs.json`, group `arx` (fake HA + throwaway backend, no real server): `evidence-arx-second-factor`,
  `evidence-local-user-create-2438` and the newly listed `evidence-arx-admin-default` are `"gate": true`. `evidence-arx-remote` is now
  listed in the group but stays `"gate": false`, with `evidence-arx-sessions`: run together on the group's shared backend, the sessions
  spec counted 4 sign-ins (expects 3: the other specs leave theirs), and the remote spec's sign-out step timed out once on the user menu
  (it passed in the other run). Stale steps settled on the way: the second-factor spec's reset now sends the typed username
  (`{"confirm"}`, MFA-RESET-HARDENING-2510); the remote spec's owner-screenshots test leaves the users screen before signing out (the open
  drawer intercepted the avatar). `tests/test_fixture_job.py` and `docs/operations/RUNNER_FIXTURE_JOB.md` follow the flags.

## Tests (runner, slot B; REAL results)

| Run | Before (base 553194542) | After (branch) |
|---|---|---|
| `tests/test_audited_refusals_sa2_04.py` | 9 failed (helper missing; 6 routes + the playback group without the audit row; ratchet 56 > 35) | passed |
| Backend affected: test_rbac, test_fixture_job, test_door_automation_295, test_calendar_feed_review_2351 (+ the new file) | - | 144 passed, exit 0 |
| Backend affected, 5 more processes: test_wall, test_wall_alerts, test_plan_view_settings, test_lows_backend_2550_security, test_route_char_2460 / test_door_emergency, test_doorwin2_calendar, test_doorwin_api, test_home_v3_p2, test_home_followup_b_2431 / test_exports, test_playback_sync, test_device_activity, test_liveevent_100 / test_wiskey_station_people_2390, test_calendar_connect_2330, test_wiskey_live_validation_2390, test_mfa_stepup_gates_2490, test_async_routes_hold_no_write_conn / test_devices | - | all passed (the one failure of that run, test_calendar_feed_review_2351, read every `calendar.feed.remote` row; the refusal now audits as `calendar.feed.remote_switch` and the file passed in the rerun above) |
| Page specs (Vite dev on 127.0.0.1, `SW_UNIT_PAGES=1`): unit-brand-load-2570, unit-mfa-ha-passkey-2520, unit-mfa-reset-channel-ui-2520 | 2 failed (both SA2-03 tests), 3 skipped (the three ceremonies), 13 passed | 18 passed, 0 skipped |
| Node-only unit specs: token lint, i18n core / en ratchet / lang packs / ar-ru completeness, switch contrast, dark polish beds, diag tabs | - | 54 passed |
| `tsc --noEmit`, `npm run typecheck`, eslint on the changed sources | - | exit 0 |
| `scripts/fixture_job.py`, all five arx specs | run 1: 8 passed, 3 failed (second-factor reset 422, sessions, remote screenshots), 1 not run | run 2 (after the spec fixes): 7 passed, 2 failed (sessions 4 != 3, remote sign-out timeout), 3 not run |
| `scripts/fixture_job.py`, the gate's arx set (3 specs) | - | FIXTURE_PASS, 5 passed |

NOT_RUN: the full backend suite, the full page / pixel suites, the release gate (not this row's to run). No pixel baseline changed.
