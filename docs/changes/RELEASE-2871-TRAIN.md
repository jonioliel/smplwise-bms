# RELEASE-2871-TRAIN - the train of 2.87.1

Branch `pilot/TRAIN-2871`, made on `1dd9ec9386`, the head of the first full gate of 2.87.0. The correction of the one test that fell there (`592578b589`, a test only) is merge 563087b2d1. Plain merges only. On 2027-01-01 at 01:43 a preparation script pushed the branch to GitHub at `86bc2af2e3`, before the publish and by mistake; it stays there as it is, and what came after it reached the test server only as a private bundle.
The built interface under `smplwise_vms/www/` was built on the test server from `ae1181d71c`, in commit `9cdbafd9b9`. The gate tested `ff99140565`, which changes one file of test data after it: the simulated people have their periods relative to today, because one of them ended on 2027-01-01.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | SCREEN-FIXES-2880 | `5477856f80`, `30d18c2e4a`, `6ee5659604` | merge 2222ecfd2e, merge d86c6c9e67, merge 13495ad685 |
| 2 | STEADY-SPECS-2880 | `aec53e5451` | merge 3bb9f27fde |
| 3 | BOARD-CLOCK-TEST-2871 | `53dca1a74d` | merge db833a458e |
| 4 | PLACE-NAME-FLOORS-2880 | `41dc59d1fb` | merge dcbd7d66c7 |
| 5 | PAGE-KEEPS-ROW-2880 | `b487fc0102` | merge fd0fc0e8af |
| 6 | TABLE-MARK-2880 | `9884454ea7` | merge 463b4b51c0 |
| 7 | LANDING-KEEPS-CHOICE-2871 | `cc4c4ba67b` | merge dd08b611bc |
| 8 | SMALL-LEFTOVERS-2880 | `9c3c37aa12` | merge 1c8355a479 |
| 9 | ROW-UNDER-FINGER-2880 | `d1a12458b6` | merge 2efbe98c08 |
| 10 | METER-PAGE-SPECS-2871 | `f796901eb3` | merge 509fdd5ecd |
| 11 | MAP-NEW-PLAN-2871 | `36703d6f28` | merge f2c3877802 |
| 12 | PAGE-FIT-SETTLES-2871 | `c90ad5cd83`, `dee5dbe9fa` | merge 8ab9c7b6ac, merge 76347a8d12 |
<!-- end of the rows in the train -->

`v2.87.0` was merged on 2027-01-01, before row 12 (929a560998): no conflict, and no file of the product, of a script or of a test came with it.

The list was closed on 2026-12-31, 21:50. Row 12 joined after that, with the word of the lead (2027-01-01): it corrects a failure that the round found, and that row 5 brought. Nothing more joins 2.87.1.

## 1. What each one is

- SCREEN-FIXES-2880: turning the device keeps the rows that were looked at on the shift screens; the editor of a schedule opens again after a save without an answer; the "now" screen of a shift always shows at least one person, and a handover that waits for the reader is said in every state of it; "rings at night" is said only when something can ring
- STEADY-SPECS-2880: three specs that failed now and then beside other work wait for what they press or measure; tests only
- BOARD-CLOCK-TEST-2871: a test that compared two readings of the board fell when a second passed between them; a test only
- PLACE-NAME-FLOORS-2880: a floor of the home system that is linked to no floor of the map is named by the floors its rooms stand on; server code, no migration, no new text, no change of the API
- PAGE-KEEPS-ROW-2880: the shared lists with pages keep the row a person turned to when the window changes its size or rows come and go; the marked ticket stays the same ticket
- TABLE-MARK-2880: the mark of the keyboard in the shared table stays on its item when a row comes in above it
- LANDING-KEEPS-CHOICE-2871: a screen that is chosen while the settings are read stays, and the start screen does not take its place; it answers FLAKY-ARX-DEFAULT-2880; its document is `LANDING-KEEPS-CHOICE-2880.md`
- SMALL-LEFTOVERS-2880: the last row of the meter overview is whole on a wide touch screen; a name of a floor or a room that holds only signs nobody can see is no name; the link of the electricity diagram keeps its width; the installation pages give the address with `#addon` and say that the recorder is set inside Arx (`DOCS-INSTALL-SOURCE-2880.md`)
- ROW-UNDER-FINGER-2880: in the water alerts, the generator alerts and the notification centre, a press right after the rows moved does not reach the alert that took the place of another one; the alert of a shift had this rule since 2.82 and now uses the shared one
- METER-PAGE-SPECS-2871: the test of the page of a meter presses the tabs that a tablet and a phone have; a test only
- MAP-NEW-PLAN-2871: a plan that is published while the map reads its floor is not missed; the map reads its floor one reading at a time; it answers FLAKY-WALL-PLAN-2880
- PAGE-FIT-SETTLES-2871: a list with pages whose height follows its own rows always comes to rest; since row 5 the external access screen, with technicians who wait and more than one page of grants, could go on measuring without an end. It was never in a published version, so the release message does not tell of it

## 2. Migrations

| Number | Row | State |
|---|---|---|
| 0287 | SCHEDULE-AREA-TARGET-2850 | the last one of 2.87.0 |

None in this train yet. 0288 is of RESIDENT-DANGER-2880, and PLATFORM-PASSWORD-2870 moves to 0289 (decided on 2026-12-31).

## 3. Not in the train

Each waits for its own approval; none was merged. The all-buildings screen is not in this version.

| Row | Head when this was written | Note |
|---|---|---|
| STALE-SCREEN-2880 | | does not come in; two branches take its place, for the other two FLAKY of the gate of 2.87.0 |
| ME-SNAPSHOT-WAIT-2880 | | not in 2.87.1: the version after it |
| TIMING-LANE-GATE2-2880 | | not in 2.87.1: the version after it |
| OLD-ROWS-NO-PRESS-2880 | `b259e92fc7` | |
| RESIDENT-DANGER-2880 | `252faa1ad8` | a migration; waits for the owner too |

## 4. The scope of the gate

Not decided.

## 5. Before the cut

- [x] 2.87.0 is published, and this branch holds `v2.87.0`
- [x] every approved row is merged; the train is closed
- [x] the rows are registered in `management/tasks.json` (after `v2.87.0` is in, so that the views of the registry are written once)
- [x] FLAKY-HOUSE-OFF-2880, FLAKY-ARX-DEFAULT-2880 and FLAKY-WALL-PLAN-2880 stay open in the registry over the cut: each asks for 30 runs in a row, and those were not made. They do not hold the version
- [x] the three specs of STEADY-SPECS-2880 ran on the server: `evidence-tenants-payments-2690` and `layout-alarm-state-full-2870` in the round; `evidence-mb-home-2500` runs on the desktop alone, was skipped in the round, and ran by itself (section 7)
- [x] `test_tickets_list_statement_guard.py` ran on the server in the round (BOARD-CLOCK-TEST-2871)
- [x] the three test files of PLACE-NAME-FLOORS-2880 and the wide scan of the permissions (`test_page_access*`, `test_customer_page_access_2800`, `test_rbac*`, `test_nvr_stream_batch_rbac`) ran on the server in the round
- [x] `landing-keeps-choice-2880` on the three sizes, `evidence-arx-admin-default` on its fixture server and `unit-operate-once-2850` ran on the server in the round
- [x] `unit-meters-touch-rows-2880`, `unit-meters-width-pages-2820`, `unit-schedule-target-langs-2870` and `test_place_names_2860.py` ran on the server in the round, on the merged tree (SMALL-LEFTOVERS-2880)
- [x] `unit-row-under-finger-2880` ran on the three sizes on the server in the round, on the merged tree, before everything else
- [x] `unit-meter-control-pages-2780` ran on the invented building on the three sizes in the round (METER-PAGE-SPECS-2871); the style check of its last wording was NOT_RUN on the branch, and `lint` of the round reads it
- [x] `evidence-map-live-2820` on the three sizes, `evidence-plan-stills` on a development server, and the 73 specs of the map and of the wall display that did not run on the desktop on the branch ran in the round (MAP-NEW-PLAN-2871)
- [x] the line about the languages (`SMALL-LEFTOVERS-2880.md`, the last part) is taken out of the release message of 2.87.1; the owner is asked about it by itself
- [x] the five specs of the permissions and the server part of `evidence-alarm` ran in the round, and again on the gated commit before the publish (SPECS-SKIP-SILENT-2880)
- [x] the section of 2.87.1 in the changelog
- [x] the guide, its known limits, and `GUIDE_ALL_HE.html`

## 6. The checks after each merge

The checks of SCREEN-FIXES-2880 on its own branch are in its document. On the merged tree:

| Check | Result |
|---|---|
| what the merge holds | after the merge of SCREEN-FIXES-2880: against `30d18c2e4a` only three specs and one server test differ, and they are those of `592578b589`; no file differs from both sides. STEADY-SPECS-2880 changes three specs that no other row touches. So every file is one that ran on one of the two heads |
| spec lint of 21 specs, the design ratchet, the wire types, the viewport line, the marks of the unit specs; on a PC | PASS |
| `test_schedule_unknown_2830.py`, on a PC | 40 passed |
| 316 specs on the desktop and tablet sizes, on the server, on the heads of rows 5 and 6 together with the first part of row 1 (not on the merged tree) | 6 failed tests, the same as on the code before; the table is in `PAGE-KEEPS-ROW-2880.md` |
| rows 5 and 6 against the train | no file was changed on both sides |
| row 8 against the train | `routers/place_names.py` and `test_place_names_2860.py` were changed by rows 4 and 8, in other lines; both changes are in the merged files, read by eye |
| row 9 against the train | no file was changed on both sides |
| `unit-meters-width-pages-2820`, 9 failures on the phone project in the document of row 9, reported as passed in the runs of row 8 | read, not run again: the spec sets its own four sizes and the gate runs it on the desktop project alone, as row 8 did. The phone project adds a touch device to all four sizes. Eight of the nine are 2 px of the clear touch area of a checkbox, at every size, and nothing drawn is wider; the ninth is the link of the electricity diagram, upright in English, which row 8 corrected and the head of row 9 does not hold. The round runs it on the desktop project |
| row 10 against the train | no file was changed on both sides; on the branch 12 passed on each of the three sizes, on the server |
| row 11 against the train | no file was changed on both sides |

NOT_RUN on the merged tree: the types, the style and the unit specs of this row. They passed on the head of the row; the specs of STEADY-SPECS-2880 ran on a PC only; the round before the gate runs them here.

## 7. The round before the gate (2026-12-31, 22:05, to 2027-01-01)

On the test server, on 39797b1652 unless another head is named. The gate of 2.87.0 and the release came in the middle, so the round stood still from 23:20 to 23:42 and from 00:25 to 00:40. From 00:15 other work ran beside it, and
the load went up to 60 on 16 cores.

| What | Result |
|---|---|
| `unit-row-under-finger-2880`, three sizes, first | 54 passed on each |
| the static checks, the types, the style of 60 files, the ratchets, the wire types, the registry | PASS |
| the unit specs, and those that changed on the phone project | 633 passed, 8 skipped; 170 passed |
| the server tests, with the wide scan of the permissions | 611 passed, 1 skipped |
| the pages that the change draws: desktop only; tablet; phone | 84 passed; 1,256 passed, 1 failed; 1,411 passed, 1 failed |
| the map and the wall display on the desktop | 635 passed, 2 failed |
| the pages of the development server on the desktop | 850 passed, 1 failed |
| the same on the tablet and on the phone | 73 passed; 100 passed, 1 failed |
| `unit-operate-once-2850` and what waits for real seconds | 303 passed |
| the specs with a server of data; the permissions and the server part of the alarm | PASS; PASS |
| the pages that only show something of the change, the first half: tablet; phone | 1,374 passed, 1 failed; 1,585 passed, 2 failed |
| the big window, a browser with 400 MB | 42 passed |

What fell, and what it was:

| Spec | Cause |
|---|---|
| `evidence-pwa-push` (tablet, phone), `evidence-fix-mh3-2571` (desktop, 2) | the tree of the round had no `frontend/dist`. With it, alone: no failure |
| `evidence-secfix2-295` (desktop) | the product: a list that never came to rest, brought by row 5. Alone, five times each test: 10 of 10 passed on 2.87.0, 3 of 10 failed on 39797b1652. Corrected by row 12 |
| `evidence-mobile-scroll` (phone), `evidence-alarm-procedure-2660` (tablet) | time ran out under the load. Alone, twice, on 8ab9c7b6ac: passed |
| `evidence-recorder-push-apply-2620`, `evidence-shift-nav-2820` (phone) | fell under the load. Alone, twice, on 8ab9c7b6ac: passed |

On 8ab9c7b6ac, the merged train with 2.87.0 and row 12, in a tree of its own:

| What | Result |
|---|---|
| the build, the types, the style of 61 files | PASS |
| `unit-page-settles-2871`, `unit-page-keeps-row-2880`, `unit-noscroll-lists-2443` | 24 passed on each of the three sizes |
| `evidence-secfix2-295` | 6 passed on the built interface; three times on the development server: 18 passed |
| `evidence-mb-home-2500`, desktop, alone, five times | 30 passed |
| the specs of the development server that open such a screen | 239 passed, 30 skipped |
| the 92 specs that open a screen with pages of this kind, tablet; phone | 830 passed; 844 passed |
| the same, desktop | 1,024 passed, 2 failed: `evidence-system-multimedia` and `evidence-nn1-p2`, time ran out under the load. Alone, twice: passed |

On 9cdbafd9b9, the version with its built interface:

| What | Result |
|---|---|
| the static checks, the types, the style of 61 files, the ratchets, the registry, the release check, the three scans | PASS |
| the server tests of water; the changed server tests; the changed unit specs; those on the phone project | 140 passed, 1 skipped; 132 passed; 185 passed; 185 passed |
| the pictures; the matrix of looks | 590 passed; 75 passed |
| the invented building, desktop; tablet; phone | 63 passed, 1 failed; 63 passed; 67 passed. What fell is `meter-sum-settings-2800`, on the development server only, and it falls the same way on 1dd9ec9386 |
| the second half of the pages that only show something of the change, tablet; phone | 744 passed; 867 passed |
| the pages of the development server, desktop | the first 280 of 622 without a failure, then stopped for its length; the second half 260 passed, 33 skipped; about 30 did not run here |

The nightly of 2027-01-01 on 2.87.0 fell in one place, `evidence-wiskey-people`: a simulated person's period ended on that day. ff99140565 counts those periods from today; no code of the product changed.
On ff99140565: the group of the simulated access system that the gate runs, 22 passed and 15 skipped, and the one without a home system, 5 passed; then again the static checks, the types, the style, the ratchets, the registry, the water tests (140 passed, 1 skipped), the unit specs on the phone (185 passed) and the three scans: PASS.

The full gate, and what did not run, is in section 8.

## 8. The release gate and the publish (2027-01-01)

* **Run 1, full (`tr2871r1`):** at `ff99140565`, 2027-01-01 08:07 to 13:02 UTC, 295 min: **PASS**.
  Server 64,612 passed, 0 failed, 41 skipped. Screens on the build 43,145 passed, on the development server 2,221, on the fixture server 324; pictures 542 compared by pixels and 72 more; the types, the static checks, the build of the application and of the residents' page and the release check passed.
  No failure.
  Six tests fell once in the full run and passed when they ran again alone. None of them is one of the three of 2.87.0, and none is on a file that 2.87.1 changed:
  * `unit-floor-sub-areas-filters-2850:156`, desktop and phone: the test counts the rows of the tree once, without waiting until they are drawn.
  * `offbox-backup-ui:324`, desktop: the line about the payments did not appear within five seconds. The cause is not known.
  * `test_templink_2320`, a link over the daily limit: the test takes its time from the next day when it runs after 10:00 UTC, so between 10:00 and 11:00 UTC the links it prepared are more than a day old and are not counted. It fell the same way in a trial with that time; the limit itself is right.
  * `test_schedule_area_target_writes_2850`, a schedule that is run now: right after the start, the run said that it had sent to no device. The cause is not established.
  * `test_akuvox_unlock_2621`, one of the answers: the simulated feed was not ready within five seconds, in the third minute of the gate, when everything starts together.
  The phase of the early unit tests took 1,584 seconds where 1,315 were planned. The plan is from 2.85.0, when it took 1,052; it took 1,339 in the full gate of 2.86.0 and 1,815 in the one of 2.87.0. The gate blames low memory (1,961 MB free at the lowest), but 2.85.0 was faster with 819 MB and 2.87.0 slower with 2,571; the cause was not measured.
* **After the gate, on the same commit:** the five specs of the permissions against a server, 7 passed; the server part of `evidence-alarm`, 4 passed, 11 skipped (they run on demo data only).
* **NOT_RUN:** what needs a live system or a backend of its own: the tests that skip themselves without one, in the skipped counts above.
* **Not measured:** no real site and no real device; what a real system would answer was simulated.
* Nothing was installed at a site.
