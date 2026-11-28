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
- (c) `fixture_specs.json`, group `arx`: see the results below for which specs became `"gate": true`.

## Tests (runner, slot B; REAL results)

RESULTS_PLACEHOLDER
