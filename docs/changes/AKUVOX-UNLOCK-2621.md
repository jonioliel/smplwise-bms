# AKUVOX-UNLOCK-2621 - the Arx consumer of `stations/test_unlock` for an Akuvox door release

Branch `pilot/AKUVOX-UNLOCK-2621`, cut from `v2.61.0` (`25ba15b82`). Target version: 2.62.1.
Inputs: WisKey's message of 10.12 (relayed by the owner); WisKey's Akuvox release contract of 10.12 (`docs/AKUVOX_DOOR_RELEASE_WIRE.md`
of WisKey's delivery `installed-firmware-1ca9a33`, read only, with the candidate source it describes); lead decisions of 10.12 (the
historical access log is out of scope, its events stay `unknown`; the owner's stations keep their installed firmware, so a firmware
refusal must be clear, refused, nothing sent, never retried). Code and tests only: no device, lab, WisKey or station contact. No WisKey
code, key, address, or site firmware version is in this repository.

## 1. Who sends `stations/test_unlock`, and who reads its answer

One sender: `services/intercom_client.release_door` (WS `hikvision_intercom/stations/test_unlock {station_id, lock, api_contract: 1}` on
the feed's service channel). One reader: `routers/access_control_door.open_door` -> `routers/access_control_command._perform` ->
`IntercomSync.action` / `_settle` -> `intercom_client._action_result` + `intercom_sync.project_release` (success) or
`intercom_sync.action_error` (failure). It is used while `doors.trusted_path` is `off` (the interim transport; with it `on` the signed
`door_open` through the bridge is used instead - not changed here).

| Entry point | Path | Uses `stations/test_unlock`? |
|---|---|---|
| Stations screen and its drawer (`screens/wiskey-stations.ts` -> `StationActions`), the old entry centre (`screens/wiskey-overview.ts`), the incoming-call banner (`components/sw-incoming-call.ts`), a notification's "open the door" (`api/notifications.ts`) | `POST /intercom/stations/{id}/release` -> `open_door` (`wiskey_screen` / `notification`) | yes |
| Devices tile, tiles-panel dialog, map card, home card / door drawer (`lock.unlock` of a WisKey lock) | `POST /ha/entities/{id}/actions` -> `open_from_tile` -> `open_door` (`devices_tile`) | yes |
| A converted Arx automation / schedule run that opens a door | `door_run_guard.open_plan_doors` -> `open_door` (`run`) | yes |
| Arx's own door automations (`services/door_automation.py`) | WisKey Native `door_automations` (`LiveSender`) | no |
| Door windows, emergency open / lock-secure | the program engine (`technical_program_*`) | no |
| Live validation's witnessed pulse | WisKey Native `live_validation` | no |
| Installer mapping step (`test_unlock: true`) | WisKey's config-flow relay test (a flow field, not this command) | no |

Every `open_door` caller passes the same gates first, unchanged here: the read-only rule (`akuvox_readonly.read_only_refusal` - an Akuvox
station is refused unless `access.akuvox_writes_allowed` is `on`), step-up, the station copy (an active relay of the station mapping), the
relay guard, the attempt row.

Classification before this row (v2.61.0):

| WisKey answer | Arx |
|---|---|
| `success: true`, `{accepted: true}` | 200, `release: {accepted: true}`, note "WisKey קיבל את הפקודה..." - "sent", never "opened" |
| `success: true`, any other shape (extra keys were dropped; `accepted` not `true`) | 504 `intercom_outcome_unknown` (`invalid_response`) |
| `success: false`, `station_offline` / `connection_closed` / `lock_not_managed` / `release_in_progress`, or a pre-dispatch code | refused: 502 `intercom_action_refused` (`invalid_fields` 422, `rate_limited` 429) |
| `success: false`, any other code (`release_unconfirmed`, `action_failed`, every code not on the list) | 504 `intercom_outcome_unknown`, the relay held, never retried |

So WisKey's Akuvox `outcome` and `verification` would have been dropped (read as plain "accepted"), and every Akuvox pre-send refusal
(the firmware one among them) read as `unknown`: amber, the relay held, "check on site", although nothing was sent.

## 2. WisKey's contract (as Arx reads it)

- Success, Akuvox: `{accepted: true, outcome: "accepted" | "completed", verification: {station_acknowledged, relay_state_before,
  relay_state_after, relay_returned_to_initial_state}}`. `accepted` needs the station's acknowledgement; `completed` = acknowledged AND
  the relay's read-back after the timed pulse shows its initial state again. A relay state is the station's raw status `0` / `1`, `null`
  without a trusted sample; `relay_returned_to_initial_state` is `true` / `false` / `null`. The samples cannot show a transition between
  them and never prove that the door moved.
- Success, Hikvision: unchanged, `{accepted: true}`.
- Pre-send refusals (nothing was sent): `station_offline`, `unrecognized_model_or_firmware`, `firmware_below_unified_api_threshold`,
  `akuvox_legacy_profile_unsupported`, `akuvox_relay_level_not_commissioned`, `lock_not_managed`, `connection_closed`,
  `release_in_progress`, `akuvox_write_not_authorized`, `authentication_or_permission_refused`, `station_identity_changed`,
  `release_preflight_failed`; plus the handler's `unauthorized`, `invalid_fields`, `api_incompatible`, `request_too_large`,
  `rate_limited`, `unknown_command`.
- Once the request may have reached the station: `release_unconfirmed` - unknown, terminal, never retried automatically.
- Station availability: `relays.control` of capabilities schema v1 r2 (Arx's `wiskey_station_caps` already reads it as the `relays`
  capability); the relay list stays in the station mapping (Arx's `locks` / `lock_enabled` check, unchanged).
- WisKey notes that `firmware_below_unified_api_threshold` now appears only when the Unified profile is chosen on older firmware; its
  candidate releases the installed firmware through a Legacy local API profile, which needs the owner's relay level commissioned
  (`akuvox_relay_level_not_commissioned` until then).

## 3. What changed

Backend:

| file | change |
|---|---|
| `services/intercom_client.py` | `PRE_DEVICE["stations/test_unlock"]` += WisKey's eight Akuvox pre-send codes. WisKey's Hikvision release never sends them (its handler maps Hikvision failures to `release_in_progress` / `release_unconfirmed` / `connection_closed` / `lock_not_managed` / `action_failed` / `station_offline`) |
| `services/intercom_sync.py` | `project_release` keeps `outcome` and `verification` beside `accepted: true` when the answer carries either; without both the projection is `{accepted: true}` exactly as before. `release_verification` (WisKey's four keys only, each type-checked, wrong type -> null, unknown keys dropped), `release_outcome` (`completed` only when WisKey says so AND the facts agree: acknowledged, both samples known and equal, returned `true`; anything else reads `accepted`); review H1: an undocumented `outcome` or `station_acknowledged: false` raises (unknown) - see section 10, `release_level`, `RELEASE_NOTES`, `release_note`. `RELEASE_REFUSALS` + `action_error`: the eight codes -> 409 with a code and text of their own, outcome `refused`, `retryable: false` |
| `routers/access_control_door.py` | the release route's `note` follows the level on the interim transport ("הפקודה התקבלה בעמדה." / "הפקודה התקבלה בעמדה והושלמה: מצב הממסר נקרא לפני הפעימה ואחריה, והממסר חזר למצבו ההתחלתי."; both end "זה אינו אישור שהדלת נפתחה בפועל."); the signed transport keeps its note |
| `wire/access_control_door.py` | `AccessControlDoorReleaseAccepted.outcome` and `.verification` (optional, absent for Hikvision), `AccessControlDoorReleaseVerification` (WisKey's names); TS regenerated (`frontend/src/api/generated/wire-access-control-door.ts`) |
| `error_text_en.json` | the English of the eight refusal texts |

Frontend:

| file | change |
|---|---|
| `screens/wiskey-stations-actions.ts` | `releaseLevel(reply)` (`release.outcome === 'completed'` -> `completed`, else `accepted`), `releaseText(reply, at)`; the stations screen's result line is worded by it |
| `i18n/wiskey-stations.ts` + `i18n/lang/en/i18n/wiskey-stations.ts` | `door.sent` / `door.sentAt` now say "הפקודה התקבלה בעמדה" / "the station accepted the command"; new `door.completedAt` ("...הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי" / "...the station accepted the command and it completed: the relay read back in its initial state") |

WisKey suggested "הפקודה התקבלה והממסר הופעל וחזר למצבו" / "the relay pulsed and returned". Arx words it as "the relay read back in its
initial state" instead: WisKey's own contract says the two samples cannot show the transition, so "pulsed" would claim more than the facts.

Consumer behaviour after this row:

| WisKey answer | Arx |
|---|---|
| `{accepted: true}` (Hikvision, an older WisKey) | unchanged: 200, `release: {accepted: true}`, "the station accepted the command" |
| `{accepted: true, outcome: "completed", verification}`, facts agree | 200, `release.outcome: "completed"` + the facts, "accepted and completed: the relay read back in its initial state"; kept in the audit outcome row - never "the door opened" |
| `outcome: "accepted"`, a sample missing, a contradiction (`completed` beside different samples or `returned: false`), `completed` without facts | 200, `release.outcome: "accepted"` (+ the facts as sent, wrong types null), worded like plain "accepted" - never "opened" |
| facts with `station_acknowledged` null or absent | 200, `release.outcome: "accepted"`, the older neutral wording "WisKey קיבל את הפקודה" / "the command was received" (review H1) |
| `accepted: true` beside an undocumented `outcome` (`release_unconfirmed`, any other word, null, another type), `station_acknowledged: false`, or a `station_acknowledged` of the wrong type (`1`, `0`, `"false"`, `"true"` ...) | 504 `intercom_outcome_unknown` (`invalid_response`), the relay held, never retried (review H1; wrong type: lead, 11.12) |
| `firmware_below_unified_api_threshold` | 409 `intercom_firmware_too_old`, refused, nothing sent, the relay not held: "קושחת העמדה ישנה מדי לפתיחת דלת מ־Arx. הפקודה לא נשלחה לעמדה, וניסיון חוזר לא יעזור. פתחו את הדלת בדרך אחרת; פתיחה מ־Arx תתאפשר רק אחרי עדכון קושחת העמדה או אחרי שבקרת הכניסה תוגדר לגרסה המותקנת." / "The station's firmware is too old for opening a door from Arx. Nothing was sent to the station, and trying again will not help. Open the door another way; opening from Arx needs a station firmware update, or access control set up for the installed version." |
| `unrecognized_model_or_firmware` | 409 `intercom_firmware_unrecognized` ("...model or firmware version is not recognised for opening a door from Arx...") |
| `akuvox_legacy_profile_unsupported` | 409 `intercom_station_profile_unsupported` ("Access control has no door-release setup for this station's model and firmware version...") |
| `akuvox_relay_level_not_commissioned` | 409 `intercom_relay_not_commissioned` ("The wiring of this door's relay has not been approved in access control yet... needs the owner to approve the relay's wiring") |
| `akuvox_write_not_authorized` | 409 `intercom_release_not_authorized` ("Opening a door at this station is not allowed in access control... needs the owner to allow door release for this station") |
| `authentication_or_permission_refused` | 409 `intercom_station_login_refused` ("The station did not accept access control's sign-in...") |
| `station_identity_changed` | 409 `intercom_station_identity_changed` ("The station that answered is not the station that was set up...") |
| `release_preflight_failed` | 409 `intercom_release_preflight_failed` ("The check before opening the door could not be completed safely... Open the door another way and check the station in access control" - review L1) |
| `station_offline`, `lock_not_managed`, `connection_closed`, `release_in_progress` (shared with Hikvision) | unchanged: 502 `intercom_action_refused` |
| `release_unconfirmed`, an undocumented code, an answer of another shape | unchanged: 504 `intercom_outcome_unknown`, the relay held for its window, a second press refused (409 `intercom_release_in_progress`) before anything is sent - never retried |

Every refusal text says nothing was sent and what to do instead; none names an internal code. The same answers reach the tile / map /
home card (action row `failed` for a refusal, `unknown` for an unknown outcome) and a run's per-door result. Arx never pre-judges firmware
itself: WisKey owns the profiles and thresholds.

## 4. Golden vectors

`smplwise_vms/backend/tests/fixtures/akuvox_unlock_2621/vectors.json` (format `arx-door-release-consumer.v2`, synthetic, 33 vectors after the
review fixes, the expectations written by hand): Akuvox `completed` (relay at rest 0, and at rest 1 with unknown keys dropped), `accepted` inconclusive (no
read-back sample), success without facts, `completed` contradicted twice (`returned: false`; `returned: true` beside different samples),
relay facts of the wrong type, `completed` without facts, the acknowledgement not reported; unknown despite `accepted: true` (review
H1): an undocumented outcome, `release_unconfirmed` as the outcome, another outcome string, a null outcome, `station_acknowledged: false`
with and without an outcome, an acknowledgement of the wrong type (`1` among other wrong facts, `1` alone, `"false"`); the eight pre-send refusals; Akuvox `lock_not_managed`
(generic refusal); `release_unconfirmed`, an undocumented code, an answer of another shape; Hikvision success, `lock_not_managed`,
`release_unconfirmed`. The browser's copy `frontend/tests/fixtures/akuvox_unlock_2621.json` is generated by the backend test
(`python tests/test_akuvox_unlock_2621.py --write`) and pinned equal to it.

## 5. Recommendation: historical access-log rows (out of scope for this delivery - lead, 10.12)

Do not approve the mapping now; events stay `unknown` until after the real test. When it is taken up, approve it only with these rules:
(1) time zone - an Akuvox log row carries no offset, so WisKey must state the zone it applied (the station's configured IANA zone, read
from the station, with the station's clock skew as separate evidence) and mark `time_source` accordingly; a row whose zone cannot be proven
keeps its device-local time as evidence and gets no UTC instant - never a fixed offset; (2) page order - families page differently, so
WisKey must page by a stable key (the row id) and dedupe across pages and against the live events, proven on each unit family, never by
position or by timestamp alone; (3) stage - a log row maps only to the catalog v1 r2 rows that already name an Akuvox source (`access_granted`
/ `access_denied` as `decision`, `door_unlocked` / `door_locked` as `relay_report`, `contact_*` as `physical` only with a verified input
role), always `recovered: true` and never an automation trigger; a log line that names no source keeps `unknown`; no card or PIN value.

## 6. Tests and results

Run on the workstation on 10.12 (Python 3.12 venv, `SW_WIRE_STRICT=1`; Node 24), at the branch head before the commit:

| suite | result |
|---|---|
| `tests/test_akuvox_unlock_2621.py` (vectors through the pieces, the release route and the tile; refusal texts; the browser's fixture) | 64 passed |
| sweep A: every `test_akuvox_*` (read-only 2610 suites + this row), `test_station_caps_2600`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_wire_consumption_2450`, `test_gate_always_run`, `test_i18n_errors_en_2520`, `test_error_contract_inventory_2490` | 337 passed |
| sweep B: door and release - `test_intercom`, `test_wiskey_door_{path,gate,signed,enable,tech,overrides,inventory}`, `test_unlock_reason_2370`, `test_home_interface_doors_2421`, `test_notify_channels`, `test_wire_access_2580`, `test_intercom_calls_2382`, `test_mfa_stepup_gates_2490`, `test_security_review_wxd_fixes`, `test_door_bridge_block_2404`, `test_ha_authority` | 421 passed |
| `scripts/gen_wire_types.py --check` | up to date |
| `scripts/i18n_backend_errors.py` | 0 texts without English |
| ruff F on `smplwise/` (the blocking lane's rule set) | clean |
| frontend `tsc --noEmit` (app, tests, scripts), `eslint src` | 0 errors |
| `node scripts/i18n_missing_keys.mjs` | missing 20 / identical 3 / hebrew 0 / gap 4 / placeholder 1 - the same as the committed report |
| unit specs: `unit-akuvox-unlock-2621`, `unit-wiskey-stations`, `unit-wire-access-2580`, `unit-wxsch`, `unit-i18n-en-ratchet-2490`, `unit-i18n-arru-completeness-2550`, `unit-i18n-lang-packs-2443`, `unit-i18n-core`, `unit-i18n-api-2442` | 121 passed |

NOT_RUN: the full backend tier and the gate (the train's gate runs them); pixel / evidence specs (no visual change beyond a result
line's words); anything against a real station, WisKey or the lab (out of scope: no device or site contact).

## 7. Known limits

- The tile / map / home card and a run report "sent" for every success (their action row has no place for the facts); the outcome and
  facts are kept in the audit outcome row of every path and shown on the stations screen. The old entry centre and the incoming-call
  banner keep their "sent" wording.
- Arx offers the release only for an active relay of the station mapping (`lock_enabled` + `locks`); a station whose relay WisKey does not
  list is refused by Arx before sending (409 `intercom_no_lock`), so WisKey's own refusal text is seen only for a listed relay.
- `release.outcome` is Arx's reading; when WisKey's `completed` is downgraded because the facts disagree, WisKey's own word is not kept
  separately (the facts are).

## 8. DRAFT CHANGELOG line (for the 2.62.1 section; not in `CHANGELOG.md`)

- פתיחת דלת בעמדת Akuvox: כשהעמדה אישרה את הפקודה ומצב הממסר נקרא שוב במצבו ההתחלתי, השורה אומרת "הפקודה התקבלה בעמדה והושלמה" (ולעולם לא "הדלת נפתחה"); עמדה שהקושחה שלה ישנה מדי, שהממסר שלה לא אושר או שהפתיחה בה לא הותרה נדחית בהודעה ברורה ("קושחת העמדה ישנה מדי לפתיחת דלת מ־Arx"), בלי שליחה ובלי ניסיון חוזר. - An Akuvox door release: when the station acknowledged the command and the relay read back in its initial state, the line says "the station accepted the command and it completed" (never "the door opened"); a station whose firmware is too old, whose relay is not approved or where release is not allowed is refused with a clear message ("The station's firmware is too old for opening a door from Arx"), nothing sent and never retried. API: `release.outcome` and `release.verification` (optional) on `POST /intercom/stations/{id}/release`; eight new refusals (409, outcome `refused`).

## 9. Migration and rollback

No migration, no setting, no new route. Rollback: revert the branch's commits; the reply loses the optional `release.outcome` /
`release.verification` and the eight codes go back to `unknown` (504).

## 10. Review fixes (11.12)

A code review of `4832ec677` found these; fixed on this branch, the failing tests written first (20 red before the fix).

**H1 (high) - a success answer short of success read as green.** `{accepted: true, outcome: "release_unconfirmed"}`, any other
undocumented outcome, and `verification.station_acknowledged: false` projected to `release.outcome: "accepted"` -> HTTP 200 and the green
"הפקודה התקבלה בעמדה". The owner's rule: `release_unconfirmed` reads unknown, never success. Now `project_release` raises (the existing path
to "outcome unknown": 504 `intercom_outcome_unknown`, `wiskey_code: invalid_response`, the relay held for its window, a second press
refused before anything is sent) when the `outcome` key is present and is not `accepted` / `completed` (`RELEASE_OUTCOMES`; null and
other types included), or when `station_acknowledged` is `false` - or, by the lead's decision of 11.12, of the wrong type (`1`, `0`,
`"false"`, `"true"`, any non-bool that is not null / absent: a contract violation). Only a verification block whose
`station_acknowledged` is genuinely null or absent keeps the older neutral wording: `release_level` / the browser's `releaseLevel` read it as `received` - note "WisKey קיבל את
הפקודה. זה אינו אישור שהדלת נפתחה בפועל." (the signed transport's note), stations screen "פתיחה נשלחה · הפקודה התקבלה · {at}" /
"Open sent · the command was received · {at}" (new key `door.receivedAt`, he + en). `release.outcome` on the wire is unchanged
(`accepted` | `completed`).

Projection after the fix (interim transport, `POST /intercom/stations/{id}/release`):

| WisKey `result` (with `success: true`) | `release.outcome` | HTTP | wording |
|---|---|---|---|
| `{accepted: true}` (Hikvision, older WisKey) | (absent) | 200 | "הפקודה התקבלה בעמדה" / "the station accepted the command" |
| `outcome: "completed"`, facts agree (ack true, samples equal, returned true) | `completed` | 200 | "הפקודה התקבלה בעמדה והושלמה..." / "...accepted the command and it completed: the relay read back in its initial state" |
| `outcome: "completed"` contradicted / a sample missing; `outcome: "accepted"` with ack true; `completed` or `accepted` without facts | `accepted` | 200 | "הפקודה התקבלה בעמדה" |
| facts with `station_acknowledged` null or absent (any documented outcome) | `accepted` | 200 | neutral: "WisKey קיבל את הפקודה" / "the command was received" |
| `outcome: "release_unconfirmed"` | - | 504 `intercom_outcome_unknown` | unknown, relay held, never retried |
| any other `outcome` (`door_opened`, `pending`, null, a non-string) | - | 504 `intercom_outcome_unknown` | unknown, relay held |
| `station_acknowledged: false` (with or without `outcome`) | - | 504 `intercom_outcome_unknown` | unknown, relay held |
| `station_acknowledged` of the wrong type (`1`, `0`, `"false"`, `"true"`, ...) - lead, 11.12 | - | 504 `intercom_outcome_unknown` | unknown, relay held |
| `accepted` not `true` | - | 504 `intercom_outcome_unknown` | unknown, relay held (unchanged) |

Vectors: `akuvox_success_outcome_not_documented` became `akuvox_unknown_outcome_not_documented` (504); new
`akuvox_unknown_outcome_release_unconfirmed`, `akuvox_unknown_outcome_unrecognized_string`, `akuvox_unknown_outcome_null`,
`akuvox_unknown_station_not_acknowledged`, `akuvox_unknown_not_acknowledged_without_outcome` (504) and
`akuvox_success_acknowledgement_not_reported` (200, `received`). Lead, 11.12: `akuvox_success_facts_of_the_wrong_type` (ack `1`) became
`akuvox_unknown_ack_of_the_wrong_type` (504); new `akuvox_unknown_ack_one` and `akuvox_unknown_ack_string_false` (504) and
`akuvox_success_relay_facts_of_the_wrong_type` (ack `true`, relay facts of the wrong type -> null, 200 `accepted`). 33 vectors. The
browser's fixture regenerated.

**L1 - `release_preflight_failed` text vs flag.** The refusal is `retryable: false` but its text said "or try again from Arx in a moment".
WisKey's contract (AKUVOX_DOOR_RELEASE_WIRE.md, "Refused and unknown") lists it among the pre-send refusals ("No physical command was sent")
and states no retry semantics; the lead's rule for these refusals is "never retried". Kept `retryable: false`; the text now reads "הבדיקה
שלפני פתיחת הדלת לא הושלמה בבטחה. הפקודה לא נשלחה לעמדה. פתחו את הדלת בדרך אחרת ובדקו את העמדה בבקרת הכניסה." / "The check before
opening the door could not be completed safely. Nothing was sent to the station. Open the door another way and check the station in
access control." A test pins that no refusal text of `RELEASE_REFUSALS` invites a retry.

**M4 - merge prep, for the lead.** This branch conflicts with `origin/release/2620-all` in `smplwise_vms/backend/smplwise/error_text_en.json`
only: both append entries at the tail of the object. Do not merge release into this branch. When the train merges it, resolve by keeping
both sides' new entries (the release's recorder entries, ending "The recorder is already being set up. Try again in a moment.", then this
branch's eight Akuvox refusal entries, or the other way round), adding a comma after whichever block is now first so every entry but the
last ends with `,`, and the closing `}` once. Check with `python -c "import json; json.load(open('smplwise_vms/backend/smplwise/error_text_en.json', encoding='utf-8'))"`
and `pytest tests/test_i18n_errors_en_2520.py`.

Tests of the review fixes: see section 11.

## 11. Tests of the review fixes (11.12)

Run on the workstation on 11.12 (Python 3.12 venv; Node 24), at the branch head before the review-fix commit:

| suite | result |
|---|---|
| `tests/test_akuvox_unlock_2621.py` before the fix (new vectors / assertions only) | 20 failed (red as expected) |
| `tests/test_akuvox_unlock_2621.py` after the fix | 77 passed |
| sweep (`SW_WIRE_STRICT=1`): `test_akuvox_unlock_2621`, every `test_akuvox_readonly_*_2610`, `test_i18n_errors_en_2520`, `test_error_contract_inventory_2490`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_intercom`, `test_wiskey_door_path`, `test_wiskey_background`, `test_station_caps_2600` | 538 passed |
| `scripts/gen_wire_types.py --check` | up to date (wire unchanged) |
| `scripts/i18n_backend_errors.py` | 0 texts without English |
| ruff F on `smplwise/` + the test | clean |
| frontend `tsc --noEmit` (app, tests), `eslint` on the changed files | 0 errors |
| `node scripts/i18n_missing_keys.mjs` | missing 20 / identical 3 / hebrew 0 / gap 4 / placeholder 1 - unchanged |
| unit specs: `unit-akuvox-unlock-2621`, `unit-wiskey-stations`, `unit-wire-access-2580`, `unit-wxsch`, `unit-i18n-en-ratchet-2490`, `unit-i18n-arru-completeness-2550`, `unit-i18n-lang-packs-2443`, `unit-i18n-core`, `unit-i18n-api-2442` | 121 passed |

The globs `test_akuvox_open_2620*`, `test_akuvox_*doors*`, `test_akuvox_*bulk*` match no file on this branch (cut from v2.61.0).
NOT_RUN: the full backend tier and the gate; anything against a real station, WisKey or the lab.

Lead decision of 11.12 (a `station_acknowledged` of the wrong type is a contract violation -> unknown), the failing tests first:

| suite | result |
|---|---|
| `tests/test_akuvox_unlock_2621.py -k "pieces or short_of_success or cover"` before the change | 4 failed (the three ack vectors through the pieces, the direct test) |
| `tests/test_akuvox_unlock_2621.py` after the change (`SW_WIRE_STRICT=1`) | 83 passed |
| frontend `unit-akuvox-unlock-2621` | 5 passed |
| ruff F on `intercom_sync.py` + the test | clean |
