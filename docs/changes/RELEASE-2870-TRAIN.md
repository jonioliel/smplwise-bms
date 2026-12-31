# RELEASE-2870-TRAIN - the train of 2.87.0

Branch `pilot/TRAIN-2870`, made on `370ba75acd` of `pilot/TRAIN-2860`; its head `7806222ec3`, with the built interface of 2.86.0, is merged in e6773ac314, `7b25666590` in ca1cfea5b0, and the
final one, `c64fae8048`, in 71108f74d0. 2.86.0 as it was published, `308629cdc9`, is merged in 7c45641dc3. Plain merges only. Nothing of this branch is on GitHub before the publish.
The built interface under `smplwise_vms/www/` is the one of 2.86.0. The one of 2.87.0 is built on the server at the cut.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | BILL-YEAR-2870, HOME-SENDING-2870, WHATSAPP-WHO-GETS-2870, MAIN-UNAVAILABLE-2870 over MAIN-REFUSED-SUB-2840 | `a63a22413b` (the small answers of the owner) | merge 641d3c6f88 |
| 2 | RESTORE-SIGNIN-NOTICE-2870, SAFETY-LINK-SHIFT-2870 | `7b3cfe131c` | merge 839dbcc6b4 |
| 3 | EMERGENCY-UNLOCK-FIRST-2870 | `1d1ffc36d9` | merge 5cfd9076ea |
| 4 | WALL-ALARM-STATE-2870 | `2ab3f0cee5` | merge 3f57967909 |
| 5 | BILL-CARD-LOW-2870 | made on the train | 830ba61ba8 |
| 6 | After the review of the draft: LIMIT-TAG-ENDS-2870 (in `MAIN-UNAVAILABLE-2870.md`), a sentence of the safety row, a long name in the WhatsApp window | made on the train | fe88d4af71, 806256c2b7, 79b1318182 |
| 7 | EMERGENCY-SENDING-FIX-2870 | `5d548efe13`, then `6cd3248abb` (a test only) | merges 432074cad1, e3e878b817 |
| 8 | SCHEDULE-AREA-CLIMATE, with SCHEDULE-AREA-TARGET-2850, SCHEDULE-AREA-SCREEN-2850 and SCHEDULE-ONCE-MISSED-2870 | `6e5ba31228` | merge 70ba4d423e |
| 9 | WALL-ALARM-DIM-2870 (in `WALL-ALARM-STATE-2870.md`) | `d517d27373` | merge db73f3c6ce |
| 10 | ALARM-STATE-FULL-2870 | `1558b9df6e` | merge 936b767756 |
| 11 | No row of its own: gaps and paddings use the spacing tokens, in the same sizes, so the design ratchet is level again | `4f66dc5505` | merge 47fd6c4a04 |
| 12 | PLACES-TREE-READER-2870 | `e1268466df` | merge b9f8e6d610 |
| 13 | CALL-CARD-STALE-2870 | `5efa3c186c` | merge 7c75449e1d |
| 14 | REVIEW-FIXES-2870 | `d181982317` | merge 48238f2d55 |
| 15 | No row of its own: tests that measured a page before it came to rest, and the statement list of the bill ledger | `76cddc3427` | merge a5b4a58736 |
| 16 | No row of its own: the wire types of the schedule on a place are compared with those of the screens | `1a04c5a886` | merge 9fff55f215 |
<!-- end of the rows in the train -->

Conflicts. In WALL-ALARM-STATE-2870: `contracts/API_INVENTORY.md`, which is generated again on the merged tree (2365 routes then, 2368 with the schedule on a place). In SCHEDULE-AREA-CLIMATE: `i18n/lang/ar.ts` and `ru.ts` (both sides stay), `db.py` (the comments of the numbers; its migration is 0287 here) and the
imports of `services/notify_sources.py`. The documents of EMERGENCY-SENDING-FIX-2870 (`249da4c89e`) and of STEADY-SPECS-2870 (`fa691011bc`) are in too. Changed by the first two and merged by git: `frontend/src/api/notifications.ts` and `frontend/src/i18n/lang/en/i18n/msg/api-notify.ts`. `error_text_en.json` was changed by
the first one and by the wall, in different lines.

## 1. What each one is

- BILL-YEAR-2870: the dates of a bill in the home interface always say the year
- HOME-SENDING-2870: from the press until the answer, the button of a door or a scene says "sending" and turns
- WHATSAPP-WHO-GETS-2870: who receives alerts in WhatsApp is chosen by name, or everyone who confirmed, as before
- MAIN-REFUSED-SUB-2840, MAIN-UNAVAILABLE-2870: a camera whose high quality stream the recorder refuses plays in regular quality and says so; the limit of the recorder is named only when it had listed a main stream for that camera
- RESTORE-SIGNIN-NOTICE-2870: after a restore on another installation, the page says that sign-in settings are to be chosen again
- SAFETY-LINK-SHIFT-2870: "no connection to the safety detectors" is an alert of its own and reaches whoever is on shift
- EMERGENCY-UNLOCK-FIRST-2870: an emergency open that cancels an active emergency lock leaves at once, with no wait and no limit
- EMERGENCY-SENDING-FIX-2870: a lock that is on its way stays "sending" when the question of the open is cancelled, and its failure is always told
- WALL-ALARM-STATE-2870: a wall screen can show the state of the alarm, as a small tag or as a large bar; off by default
- SCHEDULE-AREA-TARGET-2850: a schedule names a place and kinds of devices; who it acts for is worked out when the hour comes, with the rights of whoever saved it
- SCHEDULE-AREA-SCREEN-2850: the choice of a whole area in the schedule editor, who is in it, and what each run did
- SCHEDULE-AREA-CLIMATE: such a schedule also turns air conditioners on, with a mode, a temperature and a fan speed
- SCHEDULE-ONCE-MISSED-2870: a one-time schedule that was missed while there was no connection runs when the connection returns within ten minutes
- WALL-ALARM-DIM-2870: a wall screen is not dimmed while the alarm rings, or while a critical alert or an emergency announcement holds it
- ALARM-STATE-FULL-2870: on the home screen the state of the alarm is read whole in its card, in every size
- PLACES-TREE-READER-2870: the tree of places, the platform links and the places of the event search are read with one evaluator; server only
- BILL-CARD-LOW-2870: on a low phone the card of the running bill is seen whole, with its sum
- LIMIT-TAG-ENDS-2870: a camera in regular quality stops saying that the recorder is at its limit five minutes after the refusal
- CALL-CARD-STALE-2870: an old call leaves a wall display and a kiosk page when the server is lost
- REVIEW-FIXES-2870: an emergency lock that was done is always told, its window waits for the answer, and the last runs of a schedule stay when one reading fails

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0285 | RENAME-PLACES-2860 | the last one of 2.86.0 |
| 0286 | WALL-ALARM-STATE-2870 | in; two columns in `wall_profiles`; guarded in `db.py` |
| 0287 | SCHEDULE-AREA-TARGET-2850 | in; 0284 and then 0286 on its branches; guarded in `db.py`, and `IF NOT EXISTS` |
| 0288 | PLATFORM-PASSWORD-2870 | kept for it; not in this train |

## 3. Not in the train yet

The train is closed for new rows. PLATFORM-PASSWORD-2870 keeps the number 0288 and is not in it.

For the version after 2.87: on the shift screens a list keeps the number of its page when its box changes, and not the rows, so whoever turned the device on page 2 sees other people. No data is lost. It is so since 2.82.0.
Measured on the page of the team with 15 workers, from page 2:

| Change | Page | Rows that are still seen |
|---|---|---|
| phone, 390x844 to 844x390 | 2 / 3 to 2 / 15 | 0 of 6 |
| tablet, 768x1024 to 1024x768 | 2 / 2 to 2 / 3 | 2 of 5 |
| window, 1440x900 to 1440x560 | 2 / 2 to 2 / 5 | 0 of 7 |
| window, 1440x560 to 1440x900 | 2 / 5 to 2 / 2 | 0 of 3 |

Not measured: a phone from 844x390 back to 390x844, and the board and the "now" page, which use the same list (`components/control-screen.ts`). `pageAfter` of `components/fit-rows.ts` keeps the first row elsewhere.

## 4. The scope of the gate

Full.

## 5. Before the cut

- [x] 2.86.0 is published, and this branch holds `v2.86.0` (merge 7c45641dc3)
- [x] every row is merged; the train is closed
- [x] the rows are registered in `management/tasks.json`
- [x] the section of 2.87.0 in the changelog, a draft without a date until the version commit
- [x] the chapters of the guide, its known limits, and `GUIDE_ALL_HE.html` generated again
- [x] the generated files are written again on the merged tree: the views of the registry, the limit of kept Hebrew words, and `contracts/API_INVENTORY.md` in the version commit; Arabic and Russian needed no change

## 6. The checks after each merge
Nothing here is the gate. Rounds of their own on the server and single runs on a PC, in the night of 31.12.2026.

On 3e0098e2c0 (before the schedule on a place), on the server: 22 parts, 20 PASS, 6616 tests passed.

| Part | Result |
|---|---|
| the emergency (5 files), the wall, the alerts, WhatsApp, the home interface and its bills, the build, the live player, the restore, the off-site backup on a tablet, two sets of pictures, the shifts, the words | PASS |
| server: 165 files that the train touches | PASS |
| `unit-i18n-arru-completeness-2550` | 1 of its tests FAILED: `i18n/wall-alarm` was not listed; listed in df8ebf09c4; PASS on 70ba4d423e |
| `bill-catch-up-setting-2820`, desktop and mobile | RUN ERROR, 12 failures, no result about the product: it needs the Vite DEV server and was run on the build, where its harness page does not exist. Not PASS here |

On 70ba4d423e (all that is in the table above):

| Check | Where | Result |
|---|---|---|
| types of the application and of the tests, the style of the changed files, exports that nobody uses | PC | PASS |
| `unit-i18n-arru-completeness-2550`, `unit-lows-frontend-2550-doors` | PC and server | PASS |
| `unit-whatsapp-who-gets-2870`, the two dark cases | PC | PASS |
| `test_migration_numbers_2860`, `test_backup_left_out_2820`, `test_wall_alarm_state_2870`, `test_schedule_area_target_numbers_2870`, `test_notify_sources` | server | 90 passed |
| `unit-schedule-target-langs-2870` | server | PASS |
| the build | server | PASS |
| 22 files of the bridge and of what the schedule changed outside itself | server | 879 passed |

On db73f3c6ce, the closed train, on a PC:

| Check | Result |
|---|---|
| types of the application and of the tests, the style of the changed files, exports that nobody uses | PASS |
| `unit-wall-alarm-2870`, with the four cases of the dimming | 47 passed |
| `bill-catch-up-setting-2820` on a DEV server, desktop, tablet and mobile | 30 passed |

On 16ad8cc8de, with 2.86.0 as published and the version commit, on the server, 31.12.2026: 39 parts.

| Part | Result |
|---|---|
| 36 of them, with the build, the release check on the built interface, types, style, the home pictures (8 of 8 the same) and the server's files that the train touches | PASS; types and style only when they ran again with more memory |
| `unit-shift-not-chosen-2870`, 320x568 | FAILED, a fault of the test: it looked for a worker before the list had measured itself. Fixed in `76cddc3427`; on a slowed browser 10 of 24 failed before, 0 of 24 after |
| `test_bill_ledger_lifecycle_b`, energy and water | FAILED, old test data: the list did not know the default policy `schedule.partial`. Fixed in `b39b507f92`, 25 passed |
| the ratchets | RUN ERROR, no `docs/design` in that checkout; PASS when they ran again |

The spec lint of the gate was in no round before; it had 6 findings in the specs of this version, fixed in `76cddc3427`.

NOT_RUN on db73f3c6ce: the other files of the schedules and of the air conditioners (they passed on their own branch), `evidence-schedules-editor`, the build with the dimming, and the parts of the first round again.
NOT_RUN at all: the full gate, a real device.
