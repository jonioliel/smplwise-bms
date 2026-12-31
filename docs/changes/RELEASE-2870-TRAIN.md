# RELEASE-2870-TRAIN - the train of 2.87.0

DRAFT. Branch `pilot/TRAIN-2870`, made on `370ba75acd` of `pilot/TRAIN-2860`; its head `7806222ec3`, with the built interface of 2.86.0, is merged in e6773ac314, `7b25666590` in ca1cfea5b0, and the
final one, `c64fae8048`, in 71108f74d0. If the gate of 2.86.0 asks for more, it is merged here when it is published. Plain merges only. Nothing of this branch is on GitHub before the publish.
The built interface under `smplwise_vms/www/` is the one of 2.86.0. The one of 2.87.0 is built on the server at the cut.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | OWNER-ANSWERS-SMALL-2870: BILL-YEAR-2870, HOME-SENDING-2870, WHATSAPP-WHO-GETS-2870, MAIN-UNAVAILABLE-2870 over MAIN-REFUSED-SUB-2840 | `a63a22413b` | merge 641d3c6f88 |
| 2 | SAFETY-SHIFT-RESTORE-2870: RESTORE-SIGNIN-NOTICE-2870, SAFETY-LINK-SHIFT-2870 | `7b3cfe131c` | merge 839dbcc6b4 |
| 3 | EMERGENCY-UNLOCK-FIRST-2870 | `1d1ffc36d9` | merge 5cfd9076ea |
| 4 | WALL-ALARM-STATE-2870 | `2ab3f0cee5` | merge 3f57967909 |
| 5 | BILL-CARD-LOW-2870 | made on the train | 830ba61ba8 |
| 6 | After the review of the draft: LIMIT-TAG-ENDS-2870 (in `MAIN-UNAVAILABLE-2870.md`), a sentence of the safety row, a long name in the WhatsApp window | made on the train | fe88d4af71, 806256c2b7, 79b1318182 |
| 7 | EMERGENCY-SENDING-FIX-2870 | `5d548efe13`, then `6cd3248abb` (a test only) | merges 432074cad1, e3e878b817 |
<!-- end of the rows in the train -->

One conflict, in WALL-ALARM-STATE-2870: `contracts/API_INVENTORY.md`, which is generated again on the merged tree (2365 routes). Changed by the first two and merged by git: `frontend/src/api/notifications.ts` and `frontend/src/i18n/lang/en/i18n/msg/api-notify.ts`. `error_text_en.json` was changed by
the first one and by the wall, in different lines.

## 1. What each one is

- BILL-YEAR-2870: the dates of a bill in the home interface always say the year
- HOME-SENDING-2870: from the press until the answer, the button of a door or a scene says "sending" and turns
- WHATSAPP-WHO-GETS-2870: who receives alerts in WhatsApp is chosen by name, or everyone who confirmed, as before
- MAIN-REFUSED-SUB-2840, MAIN-UNAVAILABLE-2870: a camera whose high quality stream the recorder refuses plays in regular quality and says so; the limit of the recorder is named only when it
  listed a main stream for that camera
- RESTORE-SIGNIN-NOTICE-2870: after a restore on another installation, the page says that sign-in settings are to be chosen again
- SAFETY-LINK-SHIFT-2870: "no connection to the safety detectors" is an alert of its own and reaches whoever is on shift
- EMERGENCY-UNLOCK-FIRST-2870: an emergency open that cancels an active emergency lock leaves at once, with no wait and no limit
- EMERGENCY-SENDING-FIX-2870: a lock that is on its way stays "sending" when the question of the open is cancelled, and its failure is always told
- WALL-ALARM-STATE-2870: a wall screen can show the state of the alarm, as a small tag or as a large bar; off by default
- BILL-CARD-LOW-2870: on a low phone the card of the running bill is seen whole, with its sum
- LIMIT-TAG-ENDS-2870: a camera in regular quality stops saying that the recorder is at its limit five minutes after the refusal

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0285 | RENAME-PLACES-2860 | the last one of 2.86.0 |
| 0286 | WALL-ALARM-STATE-2870 | in; two columns in `wall_profiles`; guarded in `db.py` |
| 0287 | the schedule on a place itself | not merged yet; 0284 on its branch, changed when it boards |
| 0288 | PLATFORM-PASSWORD-2870 | not merged yet |

## 3. Trial merges, not in the train

On 839dbcc6b4, before the later merges.

| Row | Head | Conflicts |
|---|---|---|
| the schedule on a place itself, with SCHEDULE-ONCE-MISSED-2870 | `59683d8270` | `smplwise/db.py`, `services/notify_sources.py` and `frontend/src/screens/schedules-logic.ts`; its migration becomes 0287; it boards last |

## 4. The scope of the gate

Full.

## 5. Before the cut

- [ ] 2.86.0 is published, and this branch holds `v2.86.0`
- [ ] the rows of section 3 are final and merged
- [ ] the rows are registered in `management/tasks.json`
- [ ] the section of 2.87.0 in the changelog
- [ ] `GUIDE_ALL_HE.html` is generated again
- [ ] the generated files (`contracts/API_INVENTORY.md`, the completeness of Arabic and Russian) are written again on the merged tree

## 6. The checks after each merge
On a PC, one job at a time, up to e284938b5a.

| Check | Result |
|---|---|
| types of the application and of the tests, the style of the changed files | PASS |
| the wire types and the refusal texts of the server | PASS |
| exports that nobody uses | FAIL on three names of WALL-ALARM-STATE-2870; fixed in e284938b5a, not run again |
| `unit-home-bill-card-2870` | 15 of 15 |
| the interface files that two branches touched, with `unit-whatsapp-who-gets-2870`, `unit-shift-not-chosen-2870` and `unit-safety-link-2870` | PASS but one: "in English" of the last one made the page before its words arrived; fixed in 5dd99037e0, not run again |
| server: `test_mfa_stepup_gates_2490`, `test_gate_always_run`, `test_backup_left_out_2820`, `test_restore_keeps_removed_2810`, `test_wall_alarm_state_2870`, `test_page_routes_2770`, `test_safety_link_2870`, `test_whatsapp_who_gets_2870`, `test_emergency_unlock_first_2870`, `test_main_refused_sub_2840` | PASS |
| server: `test_get_routes_read_conn`, `test_restore_signin_notice_2870` | stopped after 10 minutes on a busy PC, no result |

On the server, a round of its own (not the gate) on 3e0098e2c0, in the night of 31.12.2026. It still runs; the parts that ended:

| Part | Result |
|---|---|
| emergency: `unit-emergency-sending-fix-2870`, `unit-emergency-unlock-first-2870`, `unit-emergency-never-waits-2850`, `unit-emergency`, `unit-door-emergency-roles-emrole-295`, `unit-i18n-arru-completeness-2550` | 108 passed, 1 failed: `i18n/wall-alarm` was not in the list of the catalogues of four languages; listed in df8ebf09c4 |
| `unit-wall-alarm-2870` | 43 passed |
| server: the 28 most important files, the two that stopped on the PC among them | 1362 passed |
| `unit-safety-link-2870` ("in English" too), `unit-notifications`, `unit-alerts-reach-2820` | 62 passed |
| `unit-whatsapp-who-gets-2870`, `unit-shift-not-chosen-2870`, `unit-notify-whatsapp` | 26 passed |
| `unit-home-sending-2870`, `unit-home-bill-year-2870`, `unit-home-bill-card-2870` | 49 passed |

No result yet: the build, the specs that need it (the end of the sentence about the limit is one of them), the pictures of the interface, the other 137 files of the server's tests. NOT_RUN: the full gate, a real device.
