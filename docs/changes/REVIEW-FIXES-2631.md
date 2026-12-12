# REVIEW-FIXES-2631 - fixes for the 2.63.0 senior review (M1, M2, M4, L1-L6)

Row REVIEW-FIXES-2631 (target 2.63.x train). Branch `pilot/REVIEW-FIXES-2631`, cut from `origin/release/2630-all` (0c348b87f; it already
contains `fix/2630-onbytes`, so the known `test_rbac_camera_scope` failure is not on this base). Input: the senior review of 2.63.0
(private review file of 11.12; line numbers there refer to `origin/release/2630-all`). One commit per finding, each test-first: the new
test was run against the committed code first and failed (counts below), then the fix.

M3 (WisKey start-up install before the HA version is known) and L7 (refused automatic install retried every check) are not in this
row's scope.

## 1. Finding -> fix -> test

| finding | fix | test (RED on the base -> GREEN) | commit |
|---|---|---|---|
| **M1** door: a relay that did not read back at rest (`relay_returned_to_initial_state: false`, or both samples known and different) read as the plain green "accepted" / "completed" | New level `relay_not_restored` (backend `services/intercom_sync.py` `relay_not_restored` / `release_level`, frontend `api/door-result.ts` `doorLevel`): only when the station acknowledged. Amber (`warn`) on every door surface - stations screen, banner, home door, room card, tile / map, entry centre, notification dialog: "פתיחה נשלחה · הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה" / "Open sent · the station accepted the command, but the relay did not read back at rest · check that the door is locked". The route note is the catalogue note `note.door.relay_not_restored` (Hebrew + English; the system-notes ratchet stays at its baseline). `DoorLevel` gained the value; no existing level renamed. | 2 contradicted vectors now `relay_not_restored` + 3 new vectors (`akuvox_relay_not_restored_accepted`, `_samples_unknown`, `_nc_relay`); `test_a_relay_that_did_not_come_back_to_rest_is_never_the_plain_success_line`; frontend unit (`unit-door-result-2630`, `unit-akuvox-unlock-2621`). RED: 13 backend, 5 frontend failures. | 1c683965b, be0e0f82b |
| **M1** (phone) the home door's amber line was cut on a phone (one line with an ellipsis), hiding "check that the door is locked" (the same held for the "unknown" line since DOOR-RESULT-2630) | `home/home-styles.ts`: an amber (`warn`) toast wraps instead of being cut; other toasts unchanged. | evidence `home door: relay-not-at-rest` / `proxy-4xx-unknown` assert the whole line is on screen. RED: 2 failures on the phone (desktop fitted). | 50cb3ed00 |
| **L2** door: a `verification` that is not an object (`false`, `"failed"`, `[]`) read as "no facts" (green) | `project_release` raises (504 `intercom_outcome_unknown`, relay held, never retried) like a wrong-typed acknowledgement; only absent / null is "no facts". Frontend reads one defensively as `received`. | 3 vectors `akuvox_unknown_verification_false/_string/_array`; `test_a_verification_that_is_not_an_object_is_unknown_like_an_acknowledgement_of_the_wrong_type`; frontend unit. RED: 7 failures. | bb879f83f |
| **L3** door wording: `outcome` without `verification` read green "accepted at the station", the same answer with `station_acknowledged: null` read neutral; the signed transport's `{accepted: true}` read "accepted at the station" in green while its note said "WisKey received" | Lead decision: both neutral `received`, never green. Backend `release_level`: an `outcome` without facts -> `received`; the signed transport's answer is marked `release.signed: true` (wire `AccessControlDoorReleaseAccepted.signed`, generated TS regenerated) -> `received`; the release route's note comes from `release_note` for both transports (unchanged text for the signed one). Frontend `doorLevel` mirrors it; the stations screen's result line gained the neutral `info` tone for `received` (it was green). A Hikvision `{accepted: true}` is unchanged (`accepted`). The UI words stay "פתיחה נשלחה · הפקודה התקבלה" / "Open sent · the command was received" - the screens' copy rule forbids vendor names in these lines, so "WisKey" stays in the route's note only. | vector `akuvox_success_outcome_without_facts` -> `received`; `test_review_2630_l3_an_acknowledgement_not_reported_reads_received_with_or_without_the_verification_key`; `test_review_2630_l3_the_signed_answer_is_marked_and_every_surface_words_it_as_received` (release route + door tile, signed fake bridge); frontend unit L3 test + stations tone. RED: 4 backend, 2 frontend failures. | edd884c36 |
| **L4** door tile: a 4xx without the server's error body (`http_<status>`: proxy page, empty answer) read "refused / not sent" on tile / map / home card | `api/door-result.ts` `failureOutcome` (tile route): `http_*` -> `unknown` (amber, held `DOOR_HOLD_FALLBACK_MS`); the server's own 4xx answers keep their refusal; `api/device-commands.ts` takes the door's unknown flag from the door rule. Release route unchanged (it already had no gap). | unit `review 2630 L4` (408 / 413 / 429 / 499 / 400 / 404 without body -> unknown; 403 forbidden / 422 validation stay refused); evidence home door `proxy-4xx-unknown`. RED: 1 failure. | dafab56cb |
| **L1** door: the relay hold had a window between the call's done-callback (`settle`) and the request marking an unreadable answer unknown - a concurrent release was admitted and sent | `_RelayGuard` entries carry `decided`; acquire refuses until settled AND decided (`finish`, called by `open_door` once the transport call returned or raised); `remaining` keeps at least the unknown hold while undecided; still capped by `GUARD_MAX_S`. | `tests/test_review_fixes_2631.py`: guard unit test + a concurrent release fired exactly in the window (409 `intercom_release_in_progress` / not_sent; first 504 unknown with the hold; exactly one `test_unlock`). RED: on the base the second release was sent (504 instead of 409). | f607b75d7 |
| **M2** colour guard: an idle / stalled live socket counted "no answer" for 15 s and marked the colour filter suspect | `no_answer` counts only from the moment the viewer's MSE / WebRTC request was forwarded upstream: `relay.relay_ws(on_up=...)` observes client frames after forwarding; `live_diag.LiveDiag.asked_seconds()`; `media.py` passes it to `colour_evidence.note_session(asked_seconds=...)`; a session that never asked never marks the filter. | 4 tests in `test_color_followup_2621.py` (`test_m2_*`), relay observer in `test_video_secfix_2520.py`. RED: 5 failures. | c1505a8e3 |
| **M4** migrations: a database that ran the pilot numbering (note keys as 0232) skipped `camera_rooms` and failed on 0233 ("duplicate column") | `db.py`: 0232 and 0233 join `GUARDED_MIGRATIONS`; a guarded migration's `ADD COLUMN` whose column exists is skipped; `ensure_migration_objects` creates a missing guarded table and adds missing guarded columns once the version is recorded (the old 0036 rule, generalised). | `test_migrations.py`: pilot history (232 = note keys), the other order (233 = camera rooms) and the normal history - complete schema, idempotent, room routes work. RED: 4 failures (with the L6 test below). | 260390086 |
| **L6** (part 3) deleting a camera left its `camera_rooms` row | `services/camera_sources.delete_standalone` deletes it. | `test_review_2630_l6_removing_a_camera_forgets_the_room_chosen_for_it` | 260390086 |
| **L6** (part 2) "add camera": the UI needs `sources.configure` AND `system.configure`, the server only `system.configure` | `routers/camera_sources.py` `ADD_PERMISSIONS` / `require_add_camera`: `POST /cameras/standalone` and `POST /cameras/discovery/scans/{id}/add` require both, on a read connection before the body is read (audited 403, nothing written). The settings card "cameras without a recorder" offers add / network search only with `sources.configure` too (it still lists, edits and removes). | `test_review_2630_l6_adding_a_camera_needs_sources_configure_as_well` (custom roles: system.configure only / sources.configure only -> 403 + audited denial, both -> 201; a non-JSON body still 403); `camera-discovery-2500.spec.ts` "review 2630 L6" (no add / search buttons, no discovery request). RED: backend 201 instead of 403; frontend 1 failure. | 75dc48326 |
| **L6** (part 1) `GET /cameras` returns room names to every caller who can list a camera | No change (lead decision): a viewer may see the room names of the cameras it can see; `floor_id` stays limited to readable floors. | - | - |
| **L5** system notes: the fallback matcher (anchored lazy regex) was quadratic on person-typed notes (15 s for 48k characters, 60 s worst case) | `sysnote._split`: the same leftmost split by `startswith` / `endswith` / `str.find`, linear, no regex. | `test_l5_a_long_person_typed_note_is_matched_in_linear_time` (124 texts of 48k, each < 50 ms, best of three; slowest 2.5 ms here); `test_l5_the_linear_split_takes_exactly_what_the_pattern_took`. RED: 60.9 s for one text. | f0d125e64 |

## 2. Decisions and notes

- **L3 wording.** "WisKey received" is the meaning; the on-screen line is the existing neutral `received` text ("the command was
  received"), because the stations screen's copy rule (unit spec "the new texts keep the screen's copy rules") forbids vendor names in
  door lines. The route's `note` keeps "WisKey קיבל את הפקודה".
- **L3 stations tone.** Before this row the stations screen showed `received` with the green result box (the other surfaces already used
  a neutral tone). It now uses a neutral `info` box (`--sw-surface-2` / `--sw-text-2`), so `received` is never green anywhere.
- **L6 stream test.** `POST /cameras/source/test` and `PUT /cameras/{id}/source` keep `system.configure` alone: the test is shared by the
  add dialog and the source editor of an existing camera; adding is what needs both permissions.
- **L6 room names (part 1).** Kept as is, by decision: viewers may see room names.
- **Compatibility with SMALL-FIXES-2631.** `api/door-result.ts` only gained a level (`relay_not_restored`), a `signed` reading and the
  tile `http_*` rule; no export was renamed or removed.
- **M2 clock.** `asked_seconds` is measured with the monotonic clock in the live route; the route test bounds it loosely (`0 <= s < 5`)
  because Windows wall and monotonic clocks differ.

## 3. Tests run (this workstation, 11-12.12, final code; not the runner)

Backend (`.venv`, pytest, three groups on the final code):

| group | files | result |
|---|---|---|
| door / intercom / access control | test_review_fixes_2631, test_akuvox_unlock_2621, test_door_result_2630, test_intercom, test_wiskey_door_path / _signed / _gate / _enable / _inventory / _overrides, test_door_automation_295, test_wxd10_door_jobs, test_security_review_wxd_fixes, test_bridge_key_pause_295, test_outage_run_t035, test_wire_access_2580, test_access_control_wire, test_mfa_stepup_gates_2490 | 620 passed |
| video / colour / system notes | test_color_flag_2620, test_color_followup_2621, test_video_secfix_2520, test_ha_camera_live, test_intercom_media, test_live_h265, test_live_socket_caps_2440, test_video_transport_2400, test_i18n_sysnotes_2630 | 354 passed |
| migrations / cameras / rooms | test_migrations, test_migrations_263_upgrade, test_migration_downgrade_check, test_camera_sources_2410, test_camera_discovery_2500, test_camera_discovery_api_2500, test_onvif_client_2500, test_wall_rooms_2630 | 254 passed |

One intermediate run of the door group (before the L1 commit) showed `test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed`
failing because the L6 router files were being edited while the scanner read them; alone on the settled files it passed, and it is in
the final group above.

Frontend (Node 24):
- unit specs (21 files: door result, Akuvox unlock, notifications, door path / tool / windows / settings / automation, physical confirm,
  stations, camera frame (mayAddCamera), the English i18n ratchet): 239 passed.
- browser specs on a fresh build, desktop + phone: `camera-discovery-2500`, `evidence-review-fixes-2631`, `evidence-door-result-2630`:
  54 passed; after the amber-toast style, `evidence-review-fixes-2631` + `evidence-door-result-2630` again: 42 passed.
- `typecheck:app` 0, `typecheck` (tests + scripts) 0, `lint` 0, `gate:unused-exports` OK, `scripts/i18n_missing_keys.mjs` 0
  (missing 20 / gap 4 / placeholder 1 / hard-coded 0, unchanged; the ratchet spec passed in the unit run).

Ratchets / generators: `scripts/design_ratchet.py` no count above the baseline; `scripts/gen_wire_types.py --check` OK (regenerated
for `release.signed`); `scripts/wire_ratchet.py` 897 = baseline; `scripts/error_contract_inventory.py --check` 0 legacy 422 sites;
`scripts/request_strict_ratchet.py --check` 144 (holds); `scripts/i18n_backend_errors.py --check` 0 without English;
`scripts/i18n_system_notes.py` + `test_i18n_sysnotes_2630` at the baseline (the new release note is a catalogue note).

## 4. Not run

- The runner release gate and the full backend / frontend suites (the runner is busy with the release gate; only the files above ran).
- The tablet project and the dark scheme of the new evidence spec; every pixel spec (see section 6).
- Anything on a device (no station, relay, recorder, go2rtc or home system was touched).

## 5. Draft CHANGELOG lines (for the train owner; `smplwise_vms/CHANGELOG.md` is not edited here)

```
### תוקן - Fixed
- פתיחת דלת: כשהעמדה אישרה את הפקודה אבל הממסר לא נקרא שוב במצב מנוחה, השורה כתומה ואומרת "בדקו שהדלת נעולה" (במקום שורת הצלחה ירוקה), בכל מקום שפותח דלת ובטלפון בשלמותה; תשובה שלא מדווחת אם העמדה אישרה, ופתיחה בנתיב החתום, נקראות "הפקודה התקבלה" בצבע ניטרלי; תשובה לא קריאה מהעמדה, ותשובת שגיאה באריח הדלת שאינה של השרת (למשל של שרת ביניים), נקראות "לא ידוע" ולא "נדחה"; לחיצה נוספת על אותה דלת בזמן שהתשובה הראשונה עוד נקראת נדחית ולא נשלחת. - Opening a door: when the station acknowledged the command but the relay did not read back at rest, the line is amber and says "check that the door is locked" (instead of a green success line), on every place that opens a door and whole on a phone; an answer that does not report whether the station acknowledged it, and an opening through the signed path, read "the command was received" in a neutral colour; an unreadable answer from the station, and an error answer on the door tile that is not the server's own (for example a proxy's), read "unknown", not "refused"; another press on the same door while the first answer is still being read is refused and not sent.
- תיקון הצבעים של Provision-ISR: צופה שעוד לא ביקש וידאו (חיבור פתוח ושקט) כבר לא מסמן את התיקון כחשוד. - Provision-ISR colour fix: a viewer that has not asked for video yet (an open, quiet connection) no longer marks the fix as suspect.
- שדרוג: מסד נתונים שהריץ את גרסת הניסוי של הערות המערכת עולה ל־2.63 בלי שגיאה; מצלמה שהוסרה שוכחת את החדר שנבחר לה. - Upgrade: a database that ran the pilot of the system notes upgrades to 2.63 without an error; a removed camera forgets the room chosen for it.
- הערות מערכת: הערה ארוכה שאדם כתב כבר לא מאטה את הקריאה. - System notes: a long note a person wrote no longer slows reading down.
- הוספת מצלמה דורשת גם בשרת את שתי ההרשאות שהתפריט דורש (הגדרת מקורות והגדרות מערכת). - Adding a camera requires on the server too both permissions the menu requires (sources and system configuration).

### שינוי בממשק השרת - API change
- `POST /cameras/standalone` and `POST /cameras/discovery/scans/{scan_id}/add` require `sources.configure` as well as `system.configure` (an audited 403 before the body is read). The signed transport's release answer carries `release.signed: true` (wire `AccessControlDoorReleaseAccepted.signed`).
```

## 6. Pixel baselines

No pixel baseline is expected to change: every pixel spec that opens a door mocks `{release: {accepted: true}}` (level `accepted`,
unchanged; the stations screen's new `info` box is used only by `received`), no home pixel spec shows an amber toast (the only toast
style changed), and the administrator in the camera-settings pixels holds both permissions. None were refreshed here; a runner pixel run
was NOT_RUN (the runner is busy with the release gate). The new evidence screenshots are in
`docs/design/evidence/REVIEW-FIXES-2631/` (desktop and phone).
