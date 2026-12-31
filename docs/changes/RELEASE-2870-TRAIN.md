# RELEASE-2870-TRAIN - the train of 2.87.0

Branch `pilot/TRAIN-2870`, made on `370ba75acd` of `pilot/TRAIN-2860`; its head `7806222ec3`, with the built interface of 2.86.0, is merged in e6773ac314, `7b25666590` in ca1cfea5b0, and the
final one, `c64fae8048`, in 71108f74d0. 2.86.0 as it was published, `308629cdc9`, is merged in 7c45641dc3. Plain merges only. Nothing of this branch is on GitHub before the publish.
The built interface under `smplwise_vms/www/` is the one of 2.87.0, built on the server at 8d37a65b7 and committed in 220a55fcb1.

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

## 7. From the last merges to the head of the gate (2026-12-31)

After the round on 16ad8cc8de four branches were merged: CALL-CARD-STALE-2870 (7c75449e1d), REVIEW-FIXES-2870 (48238f2d55), ROUND-TESTS-2870 (a5b4a58736) and the unused wire types of the schedules (9fff55f215).
The head that went to the full gate is `1dd9ec9386`. The interface was built at 8d37a65b7 and committed in 220a55fcb1; since then only the date of the changelog, test files and documents changed.

What the checks found between these merges and the head of the gate. All of it was in the tests or in what they count; the product did not change for any of it.

| Found by | What | Corrected in |
|---|---|---|
| `unit-fix-fe2-2570` | a new file of wire types that nothing imported | 9fff55f215 |
| `unit-page-globals-2800`, in the full unit specs | a new spec did not say that it leaves nothing behind on the page | ab34579d5c |
| `unit-i18n-api-2442`, in the full unit specs | the count of the Hebrew sentences of the server that stay as they are: 11 and not 1 | 8d37a65b71 |
| the phone run of the gate's list: 9 tests of the schedules | the pages that three specs build had no viewport line, so a phone laid them out 980 wide | 891a3925b6 |
| `home-bill-period-2850`, English, tablet | the spec expected the dates of a bill on one line; with the year they take two lines in a narrow list. The screen was looked at and is right: nothing is cut | 1dd9ec9386 |

The last one is stricter than before: it was seen to fail when a line is hidden (tablet, both languages) and when the year is missing (all sizes, both languages).

What ran, and on which head:

| Head | Check | Result |
|---|---|---|
| 8d37a65b71 | types, build, version, style, exports, budget, Python style, ratchets, the image, the marks, both lints | PASS |
| 8d37a65b71 | the new unit specs, 172; the new pages, 45; the bills, 38; the calls, 401 units, 191 pages and 10 pictures; the emergency, 179; the schedules, 104 units and 267 pages; the words, 15 | PASS |
| the merged tree, before the two corrections | all the unit specs, in eight parts | 6 parts PASS; parts 2 and 5 had one failure each (above). Each was corrected and passed alone; the two parts did not run again whole |
| 34506c0e6b | 2,559 server tests of the files that the version changed | PASS |
| 34506c0e6b | the pages on the development server | 221 passed, 125 skipped |
| 34506c0e6b | the tablet list, two halves | 778 passed; 1,099 passed and 1 failed (the bill, above) |
| 891a3925b6 | the three specs with the viewport line | phone 81, tablet and desktop 162, units 81 passed |
| 1dd9ec9386 | `home-bill-period-2850` on a desktop, a tablet and a phone | 2 passed on each |
| 1dd9ec9386 | the phone list of the gate | 336 passed, 93 skipped |
| 1dd9ec9386 | the unit specs that the version changed | 429 passed |
| 1dd9ec9386 | the tests of the gate itself, 508; the release check on the built interface, 3; the leaks, 3; the water alerts, 140 and 1 skipped | PASS |
| 1dd9ec9386 | the static checks, the types of the tests and of the scripts, the style of 131 files, the spec lint of 18 specs, the ratchets, the registry | PASS; 2,368 routes in the inventory, unchanged |

New in the preparation of a release: a spec that builds its own page and runs on a phone has to give it a viewport line; the static checks look for it.

NOT_RUN before the gate: the tab and page specs on this head, which the gate runs; a real device; a real site.

### Found by the full gate on 1dd9ec9386

The full gate of 31.12.2026 took 302 minutes and is red: one failure and three FLAKY. Server 64,593 passed, 1 failed, 41 skipped. Screens on the build 42,651 passed, on the development server 2,215, on the
fixture server 323; pictures 542 by pixels and 72 more. The types, the builds, the static checks and the release check passed.

| Test | What | What was done |
|---|---|---|
| `test_wka_295_lease_port` | failed: it asked the root of the bridge package for a line that imports `lease_service` alone, and the same line imports `schedule_policy` too since bridge 0.11.0. The old path still works | the test, 592578b589: `lease_service` has to be among the names, under its own name. It was seen to fail when the name is taken out, renamed or taken from elsewhere |
| `evidence-mb-home-2500`, line 117 ("turn everything off" of a building) | FLAKY: it fell once and passed when it ran again alone. It presses the button without waiting for it | not corrected in 2.87.0: `FLAKY-HOUSE-OFF-2880`, for 2.87.1 |
| `evidence-map-live-2820`, line 126 (a wall display takes a new plan by itself) | FLAKY: after five seconds the old plan was still there; it passed when it ran again alone. The cause is not known | not corrected in 2.87.0: `FLAKY-WALL-PLAN-2880`, for 2.87.1 |
| `evidence-arx-admin-default`, line 27, on the fixture server | FLAKY: it ran out of its 60 seconds; it passed when it ran again alone. Which step was slow is not known | not corrected in 2.87.0: `FLAKY-ARX-DEFAULT-2880`, for 2.87.1 |

Why no round before the gate found the first one: the rounds took the server tests that changed, that import a changed module, or that walk the whole source. This one did not change, and it reads a file of the
package as text. The tests that read the bridge package are a group of their own now, and it runs before a gate whenever the package changed.

### Seven page specs that skipped themselves in the gate

The report of the gate does not name them. These seven need the invented building, which only the development server has, and their headers do not have the words by which the gate sends a spec there. They ran on the build and
skipped themselves: five of them whole, `unit-meter-control-pages-2780` 11 of its 12 tests, `elec-one-number-2790` 12 to 14 of its 17. So the gate of 2.87.0 did not check what they check. The same in the nightly runs of 2.83.1 and
2.85.0. `SPECS-SKIP-SILENT-2880`, for the version after 2.87.1.

After the gate they ran by themselves on the test server, on a development server (31.12.2026). Passed on each size:

| Spec | Desktop | Tablet | Phone | On |
|---|---|---|---|---|
| `unit-meter-now-fit-2790` | 14 | 14 | 14 | 1dd9ec9386 |
| `unit-meter-settings-pages-2790` | 3 | 3 | 3 | 1dd9ec9386 |
| `elec-one-number-2790` | 13, 4 skipped | 12, 5 skipped | 16, 1 skipped | 1dd9ec9386; the skipped ones are for another size |
| `unit-meters-table-fit-2820` | 6 | 6 | 6 | 1dd9ec9386 |
| `unit-meters-a11y-extreme-2790` | 10 | 10 | 10 | 1dd9ec9386 |
| `unit-meter-control-pages-2780` | 12 | 7, **5 failed** | NOT_RUN | 34506c0e6b |
| `meter-sum-settings-2800` | 5, **1 failed** | 6 | NOT_RUN | 34506c0e6b |

Between 34506c0e6b and 1dd9ec9386 no file of the interface and neither of the two specs changed.

- The five: the test looks for a chart on the page of a meter, on the tablet. The test is wrong, not the page.
- The one: the settings page of the meters ends at 925 of 900 pixels, so it scrolls by 25. By comparing the code it is so in 2.86.0 too; it was not run there.

### The tests of wall-clock time

Every gate leaves these tests out (`timing_lane`), and the run of their own that should follow it is started by another script than the one the releases use. They did not run for 2.85.0 and 2.86.0: the script that is installed
on the test server does not start them, and their last run there is of 29.10.2026. `TIMING-LANE-GATE2-2880`, for 2.87.1.

For 2.87.0 the six tests of the server were measured by hand after the gate, on the quiet test server, in turns, twice on each version:

| Test | v2.86.0 | 1dd9ec9386 | Limit |
|---|---|---|---|
| `test_camwall_snapshot_sec2590`: `/me` while 128 pictures of a slow recorder are asked for | **failed**, 3.33 and 3.32 s | **failed**, 3.37 and 3.37 s | 1 s |
| `test_lat1_toggle_latency`: a command after the write lock is free | passed, 1,524 and 1,521 ms | passed, 1,526 and 1,515 ms | 1,900 ms |
| `test_lat1_toggle_latency`: 20 presses, `test_core10_eventloop_load_2560`, `test_f3a_doorwin_dw03_295`, `test_plan_detect_baseline` | passed | passed | |

Nothing fails only in 2.87.0. The one failure is known and open: `ME-SNAPSHOT-WAIT-2880`, for 2.87.1. NOT_RUN: the tests of time in the browser (`@timing-lane`, five files).

## 8. The release gate and the publish (2026-12-31)

* **Run 1, full (`tr2870r1`):** at `1dd9ec9386`, 31.12 10:31 to 15:33 UTC, 302 min: **FAIL**, 1 server test.
  Server 64,593 passed, 1 failed, 41 skipped. Screens on the build 42,651 passed, on the development server 2,215, on the fixture server 323; pictures 542 compared by pixels and 72 more; the types, the static checks, the build of the application and of the residents' page and the release check passed.
  * `test_wka_295_lease_port` (1), the test: it asked the root of the bridge package for a line that imports `lease_service` alone, and since bridge 0.11.0 the same line imports `schedule_policy` too. The old path still works. Corrected in `592578b589`: `lease_service` has to be among the names, under its own name.
  * Three browser tests failed once and passed when they ran again alone: `evidence-mb-home-2500:117` and `evidence-map-live-2820:126` on a desktop, and `evidence-arx-admin-default:27` on the fixture server. They are not corrected in 2.87.0; section 7 says what is known of each.
* **Why no round before the gate found it:** the rounds took the server tests that changed, that import a changed module, or that walk the whole source. This one did not change, and reads a file of the package as text. The tests that read the bridge package are a group of their own now, and it runs before a gate whenever the package changed.
* **Between the runs** one check of one server test and its comment changed. No product file, screen, migration or built file.
* **Run 2, targeted (`tr2870r2`, `--after` run 1):** at `592578b589`, 31.12 21:20 to 21:40 UTC, 19 min: **PASS**.
  Server 6,078 passed, none failed, 11 skipped. Screens on the build 1,167 passed, on the development server 20, on the fixture server 1. The types, the static checks, both builds, the release check and the build of the add-on passed. No failure, and no test had to run twice. The test that failed in run 1 ran and passed. The rest of the server tests, of the pages and the pictures were not run again: they stand on run 1.
* **NOT_RUN:** what needs a live system or a backend of its own: the tests that skip themselves without one, in the skipped counts above. Seven page specs skipped themselves in run 1 although they could have run; section 7 says what they showed when they ran by themselves.
* **Not measured:** no real site and no real device; what a real system, an air conditioner or a recorder would answer was simulated.
* Nothing was installed at a site.
