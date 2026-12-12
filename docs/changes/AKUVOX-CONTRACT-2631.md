# AKUVOX-CONTRACT-2631 - Arx's reading of WisKey's Akuvox door-release answer, aligned with WisKey's contract of 12.12

Branch `pilot/AKUVOX-CONTRACT-2631`, cut from `origin/release/2631-all` (`3905906fe`), worktree `C:\cloude\wt-akcontract-2631`. Target:
the 2.63.1 train if it still takes it, else the next one. Not merged. Code and tests only: no device, lab, station, WisKey or home-system
contact; the Ubuntu runner was not used.

Inputs: WisKey's message of 12.12 (relayed by the lead); WisKey's delivery `dec12-regression-6ca5cbe5` (source `6ca5cbe5`, ref
`codex/akuvox-installed-firmware-2026-12-10`), read only - the bundle was fetched into a new scratch clone of the local WisKey review base
(the bundle needs base `a7546f58`), and only `docs/AKUVOX_DOOR_RELEASE_WIRE.md`, `akuvox_release_wire.py`, the `stations/test_unlock`
branch of `websocket.py` and `runtime.async_unlock` were read. Nothing of it was run. No WisKey code, key, address or firmware value is in
this repository. Arx's side as of `release/2631-all`: AKUVOX-UNLOCK-2621, REVIEW-FIXES-2631 (M1 `relay_not_restored`, L2, L3
`release.signed`, L4), SMALL-FIXES-2631 (the device test's door step), I18N-SYSNOTES-2631 (the release notes as catalogue notes).

## 1. WisKey's contract (12.12) as read from its source

- Success, Akuvox: `{accepted: true, outcome, verification}` with `outcome` `accepted` or `completed` only. `completed` = the station
  acknowledged AND two reliable relay samples that are equal (WisKey's `project_release`: `completed` only when its adapter said so and
  `returned is True`). `verification` is in every Akuvox success: `station_acknowledged` always `true`; `relay_state_before` (the raw state
  at the preparation read) and `relay_state_after` (the raw state at the read after the pulse), each `0`, `1` or `null` (no reliable
  sample); `relay_returned_to_initial_state` `true` (both known, equal), `false` (both known, different), `null` (one missing). Equal
  samples are the relay at two moments, never proof that the door moved.
- No reliable acknowledgement after a possible send: `success: false`, `release_unconfirmed` - unknown, terminal, never retried.
- Success, Hikvision: `{accepted: true}`, unchanged.
- Twelve pre-send refusal codes (nothing sent): `station_offline`, `unrecognized_model_or_firmware`, `firmware_below_unified_api_threshold`,
  `akuvox_legacy_profile_unsupported`, `akuvox_relay_level_not_commissioned`, `lock_not_managed`, `connection_closed`, `release_in_progress`,
  `akuvox_write_not_authorized`, `authentication_or_permission_refused`, `station_identity_changed`, `release_preflight_failed`; plus the
  handler's `unauthorized`, `invalid_fields`, `api_incompatible`, `request_too_large`, `rate_limited`, `unknown_command`. Four of the
  twelve (`station_offline`, `lock_not_managed`, `connection_closed`, `release_in_progress`) are also raised by WisKey's Hikvision release,
  there too before anything is sent (`runtime.async_unlock` raises them before the relay is reserved).

## 2. Contract case -> Arx on `release/2631-all` -> this row

Levels and words are the same on every door surface (backend `intercom_sync.release_level` / the route's `note`; frontend
`api/door-result.ts` `doorLevel`: stations screen and drawer, incoming-call banner and home sheet, home door, room card, devices tile /
tiles panel / map card, entry centre, notification door dialog, automation device test). Green = `ok` tone; neutral = `info` (grey, the
device test's `sent` step); amber = `warn`.

| # | WisKey answer | Arx on release/2631-all | verdict | after this row |
|---|---|---|---|---|
| 1 | `completed`, ack true, `0`/`0`, returned true (the document's example; also `1`/`1`) | `completed`, green: "פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי" / "...accepted the command and it completed: the relay read back in its initial state"; note `door.release_completed` | match | unchanged |
| 2 | `accepted`, ack true, one sample null, returned null | `accepted`, **green** "פתיחה נשלחה · הפקודה התקבלה בעמדה" / "the station accepted the command"; note `door.release_accepted`; device test green check | **gap** (null sample read green) | `received`, neutral: "פתיחה נשלחה · הפקודה התקבלה" / "Open sent · the command was received"; note `door.release_received`; device test neutral `sent` |
| 3 | `accepted`, ack true, both samples null, returned null | as 2, green | **gap** | as 2, neutral |
| 4 | `accepted`, ack true, both samples known and equal, returned true (WisKey: verification inconclusive - its `project_release` can send this) | `accepted`, green | **gap** (WisKey did not say `completed`; green claimed more than WisKey) | `received`, neutral |
| 5 | `completed` beside a missing sample (a contradiction; also wrong-typed samples, which Arx reads as null) | backend downgraded to `outcome: accepted` -> **green** `accepted`; the browser alone checked only `returned === true`, so an unprojected `completed` with a null sample read green `completed` | **gap** | backend and browser: green `completed` only with both samples known and equal and returned true (`relay_agrees` / `relayAgrees`); otherwise neutral `received` |
| 6 | `accepted` or `completed`, both samples known and different, returned false | `relay_not_restored`, amber "...הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה · בדקו שהדלת נעולה" | match | unchanged |
| 7 | compatibility: `station_acknowledged` null / absent, or an `outcome` without `verification` | `received`, neutral | match ("a partial answer at a neutral level") | unchanged |
| 8 | `station_acknowledged` false or of the wrong type, `verification` not an object, an undocumented `outcome` | 504 `intercom_outcome_unknown`, amber, relay held, never resent | match | unchanged |
| 9 | `success: false`, `release_unconfirmed` | 504 `intercom_outcome_unknown` (outcome `unknown`), amber "לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת", relay held, a second press refused 409 `intercom_release_in_progress` before anything is sent | match | unchanged (pinned again through the route) |
| 10 | eight Akuvox-only pre-send codes | 409, own code, own vendor-neutral text, outcome `refused`, not retryable | match | unchanged |
| 11 | four shared pre-send codes on an Akuvox station | 502 `intercom_action_refused`, outcome `refused` (classification right) but the text "WisKey דחה את הפקודה ({code}). לפי WisKey היא לא בוצעה." - a vendor name and the internal code in a door message | **gap** (wording) | status, code, outcome unchanged; own plain words (section 4) |
| 12 | routing / auth codes | refused (PRE_DISPATCH): 422 / 429 / 502 | match | unchanged |
| 13 | Hikvision `{accepted: true}` (interim transport) | `accepted`, green "פתיחה נשלחה · הפקודה התקבלה בעמדה"; note `door.release_accepted` | match | unchanged |
| 14 | the four shared codes on a Hikvision station | 502 `intercom_action_refused`, the generic text | - | **unchanged** on purpose (section 3); pinned by a test |
| 15 | an Akuvox station answering `{accepted: true}` without `verification` (not a contract case: WisKey never sends it) | green `accepted` (indistinguishable from Hikvision by the answer) | gap by the lead's rule "never green without facts" | follow-up: marked `release.unverified: true` by the door path, neutral `received` everywhere; Hikvision unchanged |

Lead decisions of 12.12 (after the first push):

- **Neutral cases (lead decision):** keep the existing `received` level ("the command was received") and add no new level. It is true for
  every neutral case, keeps one neutral line on every surface, and needs no new text, tone or style. WisKey's document also says "show
  station acknowledgment and any verified relay status"; the acknowledgement and the samples stay in `release.verification` and the audit
  outcome row.
- **Never green without facts (lead decision, follow-up commit):** an Akuvox station answering `{accepted: true}` without `verification`
  (WisKey's contract and source say it never does: its `project_release` always adds `outcome` and `verification`) read the green
  `accepted`, because the answer alone looks like Hikvision's. Now the one door path (`routers/access_control_door.open_door`, interim
  transport) marks it `release.unverified: true` when Arx knows the station as Akuvox (the same identification as the four shared codes:
  `akuvox_readonly.provider_of`), and every door surface reads it `received` (backend `release_level`, frontend `doorLevel`; wire
  `AccessControlDoorReleaseAccepted.unverified`, optional, TS regenerated). Defensive only. The audit keeps WisKey's answer as projected
  (`{accepted: true}`); an `outcome` without facts is already `received` and is not marked; a Hikvision station's `{accepted: true}` is
  unchanged (no marker, green `accepted`), pinned by a test. Vector `akuvox_success_without_facts` gained a `route` expectation (the pieces,
  which know no station, keep `accepted`; the release route and the door tile mark it).

## 3. Hikvision `{accepted: true}` and 2.63.1's L3

- **Interim transport** (`doors.trusted_path` off - the default, and the only transport reachable in 2.63.1): a Hikvision success is
  projected as `{accepted: true}` exactly as before (no `signed`, no `outcome`), level `accepted`, green "פתיחה נשלחה · הפקודה התקבלה בעמדה"
  / "Open sent · the station accepted the command" on every door surface, note "הפקודה התקבלה בעמדה. זה אינו אישור שהדלת נפתחה בפועל.",
  device test green check. L3 did not change it; neither does this row.
- **Signed transport** (`doors.trusted_path` on): L3 (REVIEW-FIXES-2631, recorded there as a lead decision; no owner decision found in the
  notes read for this row) marks the signed answer `{accepted: true, signed: true}` and reads it `received`. That answer is built by Arx
  (`_perform_signed`) for every station on that path, Hikvision included. Before L3: level `accepted`, green "פתיחה נשלחה · הפקודה התקבלה
  בעמדה" on every door surface, the stations screen's green box, the device test's green check. After L3: level `received`, neutral grey
  "פתיחה נשלחה · הפקודה התקבלה" / "Open sent · the command was received", the stations screen's grey `info` box, the device test's neutral
  door-icon step. The route's note did not change ("WisKey קיבל את הפקודה. זה אינו אישור שהדלת נפתחה בפועל." before and after). Screens:
  the stations screen and drawer, the incoming-call banner and its home sheet, the home door, the room card, the devices tile / tiles
  panel / map card, the entry centre, a notification's door dialog, the automation / schedule device test.
- **Reach today: none.** `doors.trusted_path` cannot be switched on in 2.63.1: `MIN_BRIDGE_FOR_TRUSTED_PATH` is `None`, so
  `PUT /doors/settings {trusted_path: on}` is refused (409 `trusted_path_unavailable`); the default is `off` and a backup never restores it.
  No Hikvision door on any site shows the change now; it shows the day the signed path is enabled (an owner-approved step). Not changed
  here, by instruction (lead, 12.12: leave it as is).
- **Open owner question (lead, 12.12 - the lead puts it to the owner later):** on the signed path, should a Hikvision door's success keep
  L3's neutral "פתיחה נשלחה · הפקודה התקבלה" (the bridge reports only that WisKey received it), or go back to the green "פתיחה נשלחה ·
  הפקודה התקבלה בעמדה" it showed before L3? Unreachable in 2.63.1.
- The four shared refusal codes keep their existing Hikvision text (section 4): changing a Hikvision refusal's words is not this row's call.

## 4. The twelve pre-send codes and their words

All twelve: outcome `refused`, nothing sent, `retryable: false`, no vendor name, no internal code, never "opened", never "try again".

| code | HTTP / code | Hebrew | English |
|---|---|---|---|
| `firmware_below_unified_api_threshold` | 409 `intercom_firmware_too_old` | קושחת העמדה ישנה מדי לפתיחת דלת מ־Arx... (unchanged) | The station's firmware is too old for opening a door from Arx... |
| `unrecognized_model_or_firmware` | 409 `intercom_firmware_unrecognized` | unchanged | ...model or firmware version is not recognised for opening a door from Arx... |
| `akuvox_legacy_profile_unsupported` | 409 `intercom_station_profile_unsupported` | unchanged | Access control has no door-release setup for this station's model and firmware version... |
| `akuvox_relay_level_not_commissioned` | 409 `intercom_relay_not_commissioned` | unchanged | The wiring of this door's relay has not been approved in access control yet... |
| `akuvox_write_not_authorized` | 409 `intercom_release_not_authorized` | unchanged | Opening a door at this station is not allowed in access control... |
| `authentication_or_permission_refused` | 409 `intercom_station_login_refused` | unchanged | The station did not accept access control's sign-in... |
| `station_identity_changed` | 409 `intercom_station_identity_changed` | unchanged | The station that answered is not the station that was set up... |
| `release_preflight_failed` | 409 `intercom_release_preflight_failed` | unchanged | The check before opening the door could not be completed safely... |
| `station_offline` | 502 `intercom_action_refused` (kept) | **new:** העמדה אינה מחוברת כרגע, או שלא ניתן היה לאמת את זהותה. הפקודה לא נשלחה לעמדה. פתחו את הדלת בדרך אחרת ובדקו את חיבור העמדה במסך העמדות. | The station is not connected right now, or its identity could not be verified. Nothing was sent to the station. Open the door another way and check the station's connection on the stations screen. |
| `lock_not_managed` | 502 `intercom_action_refused` (kept) | **new:** הממסר של הדלת הזו אינו מנוהל בבקרת הכניסה לעמדה הזו. הפקודה לא נשלחה לעמדה, וניסיון חוזר לא יעזור. פתחו את הדלת בדרך אחרת ובדקו את שיוך הממסרים של העמדה בבקרת הכניסה. | This door's relay is not managed in access control for this station. Nothing was sent to the station, and trying again will not help. Open the door another way and check the station's relay mapping in access control. |
| `connection_closed` | 502 `intercom_action_refused` (kept) | **new:** החיבור של בקרת הכניסה לעמדה נסגר לפני שהפתיחה התחילה. הפקודה לא נשלחה לעמדה. פתחו את הדלת בדרך אחרת ובדקו את חיבור העמדה במסך העמדות. | Access control's connection to the station closed before the opening started. Nothing was sent to the station. Open the door another way and check the station's connection on the stations screen. |
| `release_in_progress` | 502 `intercom_action_refused` (kept) | **new:** פתיחה קודמת בעמדה הזו עדיין בטיפול. הפקודה לא נשלחה לעמדה. פתחו את הדלת בדרך אחרת, או המתינו עד שהפתיחה הקודמת תסתיים. | An earlier opening at this station is still being handled. Nothing was sent to the station. Open the door another way, or wait until the earlier opening has finished. |

The four new texts are used for an Akuvox station only (`routers/access_control_door.open_door` -> `intercom_sync.akuvox_refusal_words`,
by the station's verified provider, `akuvox_readonly.provider_of`); the status, code and details are kept so no client or API contract
changes. English is in `smplwise/error_text_en.json` (the existing catalogue). WisKey's own `release_in_progress` stays a plain refusal
(Arx's own relay hold, 409 `intercom_release_in_progress`, is separate and unchanged).

## 5. What changed

| file | change |
|---|---|
| `smplwise/services/intercom_sync.py` | `relay_agrees` (the facts behind `completed`, shared by `release_outcome` and `release_level`); `release_level`: with facts, anything short of `completed` + `relay_agrees` is `received` (amber `relay_not_restored` and the ack rules unchanged; no facts and no outcome stays `accepted`); `RELEASE_SHARED_REFUSALS`, `akuvox_refusal_words`; follow-up: `unverified: true` reads `received` |
| `smplwise/routers/access_control_door.py` | `open_door`: an Akuvox station's refusal with a shared code gets its words (interim transport); follow-up: an Akuvox station's `{accepted: true}` is marked `unverified: true`; `_akuvox` (the identification both use) |
| `smplwise/wire/access_control_door.py` + `frontend/src/api/generated/wire-access-control-door.ts`, `wire-ha.ts` | follow-up: `AccessControlDoorReleaseAccepted.unverified` (optional), TS regenerated |
| `smplwise/error_text_en.json` | the English of the four texts |
| `frontend/src/api/door-result.ts` | `relayAgrees`; `doorLevel`: facts short of `completed` read `received`; follow-up: `unverified: true` reads `received` |
| tests | new `tests/test_akuvox_contract_2631.py`, `frontend/tests/unit-akuvox-contract-2631.spec.ts`; vectors +8 (`akuvox_contract_*` x5, `akuvox_refused_{station_offline,connection_closed,release_in_progress}`), two vectors now `received` (`akuvox_success_accepted_inconclusive`, `akuvox_success_relay_facts_of_the_wrong_type`), the browser fixture regenerated; the old expectations that pinned green for those answers updated in `test_akuvox_unlock_2621.py`, `unit-akuvox-unlock-2621.spec.ts`, `unit-door-result-2630.spec.ts` |

No route, setting, migration, style, pixel baseline or new UI text key (the neutral line is the existing `received` text). One optional wire field (the follow-up's `release.unverified`); absent everywhere it was absent before except an Akuvox station's `{accepted: true}`.

## 6. Tests

PC, 2026-12-12 (Python 3.12 venv, `SW_WIRE_STRICT=1`, `-p no:xdist`; Node 24.21.0). The PC was overloaded (other agents testing): one
suite at a time, Playwright with at most two workers, targeted files only.

Tests first (the new and updated tests against the unchanged code):

| suite | result before the fix |
|---|---|
| `tests/test_akuvox_contract_2631.py` | 24 failed (the seven neutral success rows, the null-sample sweep, the twelve-code mapping, the four shared-code texts, the four route texts, the seven neutral route notes) |
| `tests/test_akuvox_unlock_2621.py` (8 new vectors, 2 vectors now `received`) | 16 failed (7 pieces, 7 route, the M1 test's two neutral expectations, the browser fixture) |
| frontend `unit-akuvox-contract-2631`, `unit-akuvox-unlock-2621`, `unit-door-result-2630`, `unit-small-fixes-2631` (fixture regenerated) | 9 failed, 15 passed |

After the fix:

| check | command | result |
|---|---|---|
| backend door / intercom / access group | `pytest` on `test_akuvox_contract_2631`, `test_akuvox_unlock_2621`, `test_review_fixes_2631`, `test_door_result_2630`, `test_intercom`, `test_wiskey_door_{path,signed,gate,enable,inventory,overrides}`, `test_door_automation_295`, `test_wxd10_door_jobs`, `test_security_review_wxd_fixes`, `test_bridge_key_pause_295`, `test_outage_run_t035`, `test_wire_access_2580`, `test_access_control_wire`, `test_mfa_stepup_gates_2490`, `test_i18n_errors_en_2520`, `test_error_contract_inventory_2490`, `test_i18n_sysnotes_2630`, `test_wire_ratchet_2480`, `test_wire_drift_2550` | **761 passed** in 22 min (`test_akuvox_contract_2631` 52, `test_akuvox_unlock_2621` 117) |
| frontend unit | `npx playwright test -c playwright.unit.config.ts --workers=1` on `unit-akuvox-contract-2631`, `unit-akuvox-unlock-2621`, `unit-door-result-2630`, `unit-small-fixes-2631` | 24 passed |
| frontend unit (neighbours) | same config, `--workers=2`: `unit-wiskey-stations`, `unit-wiskey-stations-nav`, `unit-physical-confirm-2540`, `unit-i18n-en-ratchet-2490`, `unit-akuvox-open-2620`, `unit-akuvox-readonly-2610`, `unit-notifications`, `unit-wire-access-2580` + the four above | **162 passed** |
| app types | `tsc --noEmit -p tsconfig.json` | exit 0 |
| tests / scripts types | `tsc --noEmit -p tsconfig.tests.json`, `-p tsconfig.scripts.json` | exit 0, exit 0 |
| lint | `eslint src --pass-on-unpruned-suppressions` | exit 0 |
| i18n ratchet | `node scripts/i18n_missing_keys.mjs --ratchet` | exit 0: missing 20, identical 3, hebrew 0, gap 4, placeholder 1, hard-coded 0 (unchanged; `EN_RATCHET.json` unchanged) |
| backend i18n | `scripts/i18n_backend_errors.py --check` | without English 0 |
| system notes | `scripts/i18n_system_notes.py` (+ `test_i18n_sysnotes_2630` in the group) | 4 Hebrew-only sites in 4 modules (no note added) |
| wire | `scripts/gen_wire_types.py --check`; `scripts/wire_ratchet.py` | exit 0 (no wire change); 897 = baseline |
| error contract | `scripts/error_contract_inventory.py --check`; `scripts/request_strict_ratchet.py --check` | 0 legacy 422 sites; 144 (holds) |
| design ratchet | `scripts/design_ratchet.py` | no count above the baseline |
| ruff F | `ruff check --select F` on the changed backend files | clean |
| registry | `scripts/project_status.py --write` | PASS, 927 tasks, 1041 requirements (CRLF output converted back to LF) |

Follow-up (lead, 12.12 - never green without facts), the same PC and limits:

| check | result |
|---|---|
| before the fix: the five new backend tests (`-k "unverified or without_verification or accepted_true_is_unchanged"`) | 3 failed (the marker's level, the release route, the door tile), 2 passed (Hikvision unchanged, an outcome without facts not marked) |
| before the fix: frontend `unit-akuvox-contract-2631` | 1 failed (the new test), 4 passed |
| after: the backend door / intercom / access group (the same 24 files) | **766 passed** in 20 min (`test_akuvox_contract_2631` 57, `test_akuvox_unlock_2621` 117, `test_door_result_2630` 49) |
| after: frontend unit, the same 12 files, `--workers=2` | **163 passed** |
| after: `tsc` app / tests / scripts, `eslint src` | exit 0 each |
| after: `gen_wire_types.py` (regenerated `wire-access-control-door.ts`, `wire-ha.ts`), `--check`, `wire_ratchet.py`, ruff F | regenerated; `--check`, `wire_ratchet.py` and ruff were still running when this was committed (NOT_RUN at this commit) |

NOT_RUN: the full backend and frontend suites and the runner gate (the train's gate runs them); browser evidence and pixel specs (no
pixel or evidence spec mocks an Akuvox answer whose level changes: their mocks are `completed` with agreeing facts, a stuck relay, an
acknowledgement not reported, or Hikvision's plain answer - none expected to change); anything against a real station, WisKey or the lab.

## 7. Migration and rollback

No migration. Rollback: revert the branch's commits; the neutral cases read green `accepted` again and the four shared codes return to the
generic text.

## 8. DRAFT CHANGELOG line (for the train owner; `CHANGELOG.md` not edited here)

- פתיחת דלת בעמדת Akuvox: כשמצב הממסר לא נקרא לפני הפעימה או אחריה, או כשבקרת הכניסה לא אישרה שהפתיחה הושלמה, השורה ניטרלית ("פתיחה נשלחה · הפקודה התקבלה") ולא ירוקה; ירוק רק כשהפתיחה הושלמה ושתי קריאות הממסר שוות. עמדה לא מחוברת, ממסר לא מנוהל, חיבור שנסגר ופתיחה קודמת שעדיין בטיפול נדחים בהודעה ברורה, בלי שם ספק ובלי קוד. - An Akuvox door release: when the relay's state was not read before or after the pulse, or access control did not confirm the release completed, the line is neutral ("Open sent · the command was received"), not green; green only when it completed and both relay reads agree. A station that is not connected, a relay that is not managed, a closed connection and an earlier opening still being handled are refused with a clear message, without a vendor name or a code.
