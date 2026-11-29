# Deep review 6 (2.57 train) - group SECURITY-MAPS (R6SM)

Read-only review of the fix rows written from review passes 3-5, before they join `release/2570-train`.
Train head read: `9688a783b`. Nothing was run (brief: no tests anywhere); every statement below comes from reading the code.

Heads read:

| Row | Head | Merge base with the train | State |
|---|---|---|---|
| `pilot/FIX-SA3-2571` | `b20cbfa48` | `831da0898` | not merged (contains `-screens` via `ef350e32d`) |
| `pilot/FIX-SA3-2571-screens` | `0cf40af84` | `831da0898` | not merged |
| `pilot/FIX-SA4-2572` | `d2e6d4aeb` | - | merged into the train (`eaeb753a0`); merged diff read |
| `pilot/FIX-SA4-2572-screen` | `20c254a68` | `831da0898` | not merged (on top of `0cf40af84`) |
| `pilot/FIX-SA5-2573` | `f3a97ddaa` | `4a0548a07` | not merged; carries an OLD copy of FIX-WA3-2572 (`0870e0e29`) |
| `pilot/FIX-MH5-2573` | `b425575a5` | `ec260ba93` | not merged (contains `-siteoff`) |
| `pilot/FIX-MH5-2573-siteoff` | `882355898` | `70ed20405` | contained in FIX-MH5-2573 |

Depth, honestly: the backend hunks of every row were read end to end with their callers (step-up, device keys, presence token
refusal, door emergency release / reads, cast sessions, schedule writes, public listener budget, parity checklist, circuit placement,
home link, calendar / wall request ids, who-is-home, SA4 anchors / cases / pulse / cast relay). The web hunks of the phone key, the
step-up path, the admin screens of SA3 / SA4, the home-link dialog, site turn-off, bake runner and prepared stills were read. The
Android hunks were read but cannot be compiled or run here. NOT read end to end (skimmed or not opened): the partner webhook hunk of
SA5-04 (latent - webhooks cannot be switched on), `temperature.py` beyond the two hunks, the MH5 web hunks for the plan-editor leave
prompt, stairs undo, guest window, calendar defaults, speaker groups, section widget, and the test files of all rows (so "tests that
cannot fail" was NOT audited).

## Summary

| Id | Row | Severity | Status | One line |
|---|---|---|---|---|
| R6SM-01 | FIX-SA5-2573 | high | CONFIRMED | The branch carries a superseded copy of FIX-WA3-2572; it conflicts with that row's current head in five files, one of them the emergency door sender |
| R6SM-02 | FIX-MH5-2573 | medium | CONFIRMED | Restoring an archived plan VERSION republishes its circuits without the new placement rule |
| R6SM-03 | FIX-SA3-2571 | medium | CONFIRMED | A phone-key proof is now good for one request, but the web still shares one confirmation between parallel requests of the same action: one of them fails |
| R6SM-04 | FIX-SA3-2571 | medium | PLAUSIBLE | Deleting a server in the Android app does not remove the sign-in cookie (`__Secure-` name, expiry written without `Secure`) |
| R6SM-05 | SA3 / SA5 / MH5 | medium | CONFIRMED | No test results in any of the three change notes (two still say `RESULTS_PLACEHOLDER`) |
| R6SM-06 | FIX-SA3-2571 | low | CONFIRMED | Textual conflict with the train in `i18n/lang/en/i18n/msg/mfa.ts`; the audited-refusal baselines were counted at an older base |
| R6SM-07 | FIX-MH5-2573 | low | PLAUSIBLE | The calendar / wall-event request memory stores "created" before the transaction commits |
| R6SM-08 | FIX-SA5-2573 | low | CONFIRMED | `hidden_doors` of an emergency incident is sent but no screen shows it |
| R6SM-09 | FIX-SA5-2573 | low | CONFIRMED | A schedule preview is still lost on the second 429 (the per-station limit) |
| R6SM-10 | FIX-SA3-2571 | low | CONFIRMED | Adding a second phone key must finish within 60 s of the confirmation (was the 5-minute window) |
| R6SM-11 | FIX-SA5-2573 | low | CONFIRMED | The parity checklist is saved whole with no revision: two administrators overwrite each other |
| R6SM-12 | FIX-SA3-2571 | low | CONFIRMED | A second "add" after a lost answer deletes the waiting key the server may already have registered |

Counts: critical 0, high 1, medium 4, low 7.

## Findings

### R6SM-01 (high, CONFIRMED) - FIX-SA5-2573 carries a superseded FIX-WA3-2572

- Where: merge `0870e0e29` on `pilot/FIX-SA5-2573` brings in `4616c4cc1` (marked "(WIP)") and `c6c331a8e`. The row
  `pilot/FIX-WA3-2572` was rewritten since: its head is now `15f195ff4` (`3355d9d1f`, `6ed109718`, `bddd42c53`, `15f195ff4`), not an
  ancestor of FIX-SA5-2573, and not on the train.
- Checked with `git merge-tree`: FIX-SA5-2573 merges cleanly into the train head, but FIX-SA5-2573 against the current FIX-WA3-2572
  head conflicts in `smplwise_vms/backend/smplwise/services/wiskey_emergency_direct.py`, `smplwise_vms/backend/smplwise/wire/door_windows.py`,
  `frontend/src/i18n/door-windows.ts`, `smplwise_vms/backend/tests/test_fix_wa3_2572.py`, `frontend/tests/evidence-release-again-2572.spec.ts`.
- Failure: merging FIX-SA5-2573 as it is puts the WIP version of the emergency retry / release-again code (door commands) on the
  train under the SA5 name, without that row's later fix `bddd42c53` ("a new OPEN attempt Arx cannot authorize leaves the door
  unknown"). The real FIX-WA3-2572 then conflicts in the file that sends emergency door commands, and whoever resolves it by hand
  decides door behaviour during a merge. The branch also carries migration `0229_door_emergency_attempt_by.sql` while its change note
  says "no migration".
- Fix: merge FIX-WA3-2572 (`15f195ff4`) to the train first, then rebuild FIX-SA5-2573 on the train (its own commits are `969a2ba0c`,
  `afa0db160`, `d03365394`, `f3a97ddaa`) and re-run its tests there.

### R6SM-02 (medium, CONFIRMED) - plan-version restore bypasses the circuit rule

- Where: `smplwise_vms/backend/smplwise/routers/plans.py:416-453` at `b425575a5` (`rollback_version` ->
  `geometry_store.copy_published`, `services/geometry_store.py:231`).
- The row guards the structure save, structure publish, structure rollback (`_require_restored_switches`), plan-version publish and
  the package import. Restoring an archived plan version creates a new PUBLISHED version and copies the archived version's published
  structure - circuits included - with no `require_circuit_switches`.
- Failure: a floor whose older plan version had a circuit switched by another building's switch (published before this fix, then
  replaced - for example the clean-up of the reported finding itself). A holder of the floor's publish right restores that version:
  the foreign switch is placed on the floor again (`geometry_store.circuit_switches` -> `ha_scope.placements`), so every viewer of the
  floor reads it and every device-control holder of the floor switches it. Nothing is refused or audited as a placement.
- Fix: in `rollback_version`, before the first write, call `require_circuit_switches(conn, principal, request, v["floor_id"],
  load_doc(published_row(v)), "plan.version.rollback")`.

### R6SM-03 (medium, CONFIRMED) - one phone confirmation, two parallel requests

- Where: `smplwise_vms/backend/smplwise/routers/device_keys.py:281-285` at `b20cbfa48` (a named action -> `step_up.mark_action`, one
  request) against `frontend/src/shell/step-up.ts:14-25` (unchanged by the row): requests refused at the same moment for the SAME
  action share one dialog, and each is retried once (`frontend/src/api/client.ts`, "retry the request ONCE ... never a second prompt").
- Failure: a screen sends two gated writes of the same action together (the comment in `step-up.ts` names the case: "two saves of
  settings: one confirmation"). The person confirms once on the phone; the first retry spends the proof, the second gets 403
  `step_up_required` again and is shown as a failure. The screen is left half saved. With the authenticator code this worked (a
  window); it is new for every phone-key user, which is the default method inside the Android app.
- Not a security hole (it fails closed). Fix options: (a) in `step-up.ts` key a phone-key answer like a once-action (each refused
  request gets its own confirmation); (b) the dialog retries the shared requests one after another, asking again for the second.

### R6SM-04 (medium, PLAUSIBLE - platform behaviour not run) - the session cookie survives "delete server"

- Where: `mobile/android-shell/app/src/main/java/com/smplwise/arx/app/ShellPolicies.kt:92` (`SiteForget.expiry`) and
  `ServersActivity.kt:313-333` (`forgetSite`) at `b20cbfa48`.
- The expiry string is `name=; Max-Age=0; Expires=...; Path=...` with no `Secure`. The remote sign-in cookie is
  `__Secure-arx_session` (`smplwise/services/ha_user_auth.py:70`, also `__Secure-arx_pending`, `__Secure-arx_vp`). Chromium's cookie
  store (the WebView's) rejects a cookie whose name starts with `__Secure-` when the line has no `Secure` attribute, so the expiry is
  dropped and the cookie stays. `WebStorage.deleteOrigin` does not touch cookies.
- Failure: the person deletes a server from the app's list to sign out of it on a shared or handed-over phone (the SA3-05 case). The
  dialog says the sign-in is removed. Adding the same address again opens the system signed in.
- Fix: append `; Secure` (and `; SameSite=Strict`) to the expiry for an https origin; add a `ShellPoliciesTest` case with a
  `__Secure-` name. Needs a check on a real phone (the row's Android part was never built or run - its own note says so).

### R6SM-05 (medium, CONFIRMED) - no test evidence in the change notes

- `docs/changes/FIX-SA5-2573.md:102` and `docs/changes/FIX-MH5-2573.md:73` still read `RESULTS_PLACEHOLDER`.
  `docs/changes/FIX-SA3-2571.md:102-104` says "See the section filled in after the runs below" and no section follows.
- By the project rule ("never say a test passed unless it was actually run") these three rows have no recorded result. FIX-SA3-2571
  additionally states that no Android build and no Kotlin test ran.
- Fix: the authors fill in the real runner results (or NOT_RUN) before the rows join.

### R6SM-06 (low, CONFIRMED) - FIX-SA3-2571 against the train

- `git merge-tree origin/release/2570-train origin/pilot/FIX-SA3-2571`: content conflict in
  `frontend/src/i18n/lang/en/i18n/msg/mfa.ts`. `smplwise_vms/backend/tests/test_audited_refusals_sa2_04.py` auto-merges, but its
  baselines (routers 25, services 102) were counted at `831da0898`; rows merged since (FIX-SA4-2572 and others) added hand-written
  403s, so the ratchet number has to be recounted on the merged tree.
- FIX-SA4-2572-screen, FIX-MH5-2573 merge cleanly into the train; SA3 x SA5, SA3 x MH5, SA5 x MH5, SA3 x SA4-screen merge cleanly
  with each other.

### R6SM-07 (low, PLAUSIBLE) - "created" remembered before the commit

- Where: `smplwise_vms/backend/smplwise/routers/calendar.py:363`, `routers/home_wall_events.py:86` at `b425575a5`.
- `memo.done(key, out)` runs inside the handler; the write transaction commits after the handler returns. If that commit fails, the
  memory answers the person's retry (same `client_request_id`, for 10 minutes) with the first "created" answer for an event that was
  never stored.
- Fix: store the answer after the commit (`commit_now(conn)` before `memo.done`), or drop the entry when the request ends in error.

### R6SM-08 (low, CONFIRMED) - `hidden_doors` is not shown

- Where: `smplwise_vms/backend/smplwise/routers/door_windows.py:613-620` at `f3a97ddaa`; no use in `frontend/src` outside the
  generated types.
- A building-scoped emergency holder who looks at an installation-wide incident now sees only his doors. The totals
  (`counts.failed` / `counts.unknown`) are still of the whole incident, so the list can show "all my doors fine" under a header that
  counts unknown doors, with nothing saying that other doors exist.
- Fix: one line on the incident strip ("and N doors you are not allowed to see").

### R6SM-09 (low, CONFIRMED) - the preview is still spent on the second limit

- Where: `smplwise_vms/backend/smplwise/routers/access_control_schedule_writes.py:621-629` at `f3a97ddaa`.
- The preview is consumed after `_limits` but before `sw.LIMITS.admit_device`, which can also answer 429 ("another station read is
  still running"). That 429 loses the preview - the case SA5-07 item 7 set out to remove.
- Fix: consume after `admit_device` as well.

### R6SM-10 (low, CONFIRMED) - 60 seconds for a second phone key

- Where: `services/step_up.py:74` (`ONE_SHOT_S = 60.0`), `routers/device_keys.py:119,187`.
- A user who already has a factor confirms "add a phone key" (proof bound to that action, 60 s), then the app creates a Keystore key
  (StrongBox can take seconds), shows a second biometric prompt and posts. Past 60 s the registration is refused and the person starts
  again. Before the row the 5-minute window covered it.
- Fix: a longer life for the `auth.device_key.register` action proof, or leave as is and say so on the screen.

### R6SM-11 (low, CONFIRMED) - parity checklist without a revision

- Where: `smplwise_vms/backend/smplwise/routers/access_control_reads.py:472-497` at `f3a97ddaa`. `PUT` replaces the whole set; a page
  opened earlier clears the ticks another administrator made meanwhile (audited as "cleared" by the second person).
- Fix: send only the changed item (tick / clear), or a revision.

### R6SM-12 (low, CONFIRMED) - a second "add" drops a key the server may hold

- Where: `frontend/src/api/factor-screens.ts:204-215` at `b20cbfa48`, `DeviceKey.kt` `create` -> `dropPending`.
- The registration got no answer and the list did not show the key yet (the server finished later). The error is shown and the add
  stays offered; a second press creates a new waiting key and deletes the first one, which the server registered. The account keeps
  a key row no phone can use (it counts towards the maximum until revoked by hand).
- Fix: after an unknown outcome, re-read the list once more before `create`, or hide the add until the next visit.

## Per row

- **FIX-SA3-2571** (`b20cbfa48`): verified - SA3-02 binding on the server (all five `fresh_proof` call sites pass their action; push
  and alarm code still cannot prove a factor change), SA3-03 peek spends nothing, SA3-04 refusal audit, SA3-01 web flow. Incomplete -
  R6SM-04 (cookie), R6SM-03 (the web step-up path was not adapted). Regression - R6SM-03, R6SM-10. Conflict - R6SM-06. Android never
  built or run.
- **FIX-SA3-2571-screens** (`0cf40af84`): verified by reading (privacy masks send the reviewed drafts, wall drawer 409, tickets grant
  per scope with a second press). No finding. Joins through FIX-SA3-2571.
- **FIX-SA4-2572** (merged, `d2e6d4aeb`): verified - one anchor insert path, guarded; whole-case writes guarded; standalone pulse
  asked again under the run lock; cast relay window. Note: the pin rule looks only at pins (`entity_anchor_floors`), FIX-MH5-2573's
  circuit rule looks at pins and published circuits - no exploitable gap found (an entity placed only by a circuit can be pinned
  only by an installation-wide holder), but the two rules should share one "where is it now" helper.
- **FIX-SA4-2572-screen** (`20c254a68`): verified - the pulse route is synchronous, so the kept pulse shows its final outcome. No
  finding. Must join after FIX-SA3-2571 (it sits on `0cf40af84`).
- **FIX-SA5-2573** (`f3a97ddaa`): verified - SA5-02 (the mismatch is refused before anything is consumed; the backstop rolls back),
  SA5-01 (switch asks every start rule; end-on-switch-off sends one stop, no retry), SA5-03, SA5-05 reads. Incomplete - R6SM-09,
  R6SM-08. Conflict - R6SM-01. SA5-04 (webhooks) not reviewed in depth.
- **FIX-MH5-2573** (`b425575a5`): verified - MH5-01 on save / publish / structure rollback / plan publish / import / shared room,
  MH5-02 on both sides, MH5-10, MH5-04, MH5-05, site turn-off note. Incomplete - R6SM-02. Low - R6SM-07.
- **FIX-MH5-2573-siteoff** (`882355898`): verified; contained in FIX-MH5-2573, no separate merge.

## Checked and fine

- No new path sends a door, alarm or siren command twice: the emergency release check is read-only and comes before the token is
  consumed; a cast ended by a switch gets one stop and one off, never retried; the standalone pulse is refused within 10 minutes and
  again under the lock.
- The phone-key proof for a named action cannot open another action or the window; a challenge without an action still gives the
  window and the phone says so.
- The register challenge peek does not spend a one-shot proof; the registration spends it.
- The device-token refusal answers the same 403 every time; a busy write lock only skips the audit row of that try.
- An empty platform-floor list no longer deletes hand-made links without `clear_ha_floors`; the dialog does not save rows it did not
  read.
- Additive fields only (`fp`, `stopped`, `hidden_doors`, `seen_at`, `unknown_count`, `clear_ha_floors`, `client_request_id`).
  `home` of "who is home" changes from false to null for an unknown person - a value change inside an existing field; the web of the
  same row handles it.
- No time-zone or unit mistake found in the hunks read (the tickets grant date now uses the local day).

## Rows that must not join as they are

- `pilot/FIX-SA5-2573` - R6SM-01 (rebuild on the train after FIX-WA3-2572), R6SM-05.
- `pilot/FIX-MH5-2573` - R6SM-02 (one more guarded route), R6SM-05.
- `pilot/FIX-SA3-2571` - R6SM-03 decision, R6SM-04, R6SM-05, R6SM-06; the Android part needs a build and a phone.
- `pilot/FIX-SA4-2572-screen` may join once FIX-SA3-2571 (or its `-screens` half) is on the train.
