# RELEASE-2790-TRAIN - the 2.79 train: one customer card, one number for the use of a building, a reporting time for a single meter, and fixes

Prepared on 2026-12-23. Worktree `C:\cloude\wt-train-2790`, branch `pilot/TRAIN-2790`, on 2.78.0 as published (`v2.78.0`, `e7b0db713`). No
rebase, no force, no stash. No install, no site, meter or device contact.

## State and next step

* **In the train:** the rows of section 1. The registry holds them as REVIEW with the gated commit; their acceptance rows are PASS from the gate.
* **Released** as 2.79.0 on 2026-12-23, gated at `8ffb75ce7` (section 6). The version commit is `30aaeb8e3`, the built interface `f80d852a4`, the engine of the gate `fdda9d952`.
  Nothing is installed at any site by the release.
* **Migrations:** 0263 (customers), 0264 (unit types), 0265 (a reporting time of one meter). The numbers follow the order
  of release, after 0262 of 2.78. **A gap would be skipped for ever on an installation**, because the backup compares the highest number: when a row with a
  migration does not board, the numbers after it move down before the train is closed. The reporting time boarded first (row 11) as 0266 and was given 0265 (`f78978d6d`) when
  METERS-RATIO-2790 moved to 2.80. The customers brought 0263 and 0264 (`525206949`): 0263, 0264 and 0265 are in the train, without a gap.
* **Going back to 2.78.0:** the add-on is restored from the backup that Home Assistant made before the upgrade. Without one, the automatic issuing of bills is turned off, 2.78.0 is installed and the `auto-pre-upgrade` copy is restored at once.
  After a unit passed to another customer in 2.79 there is no other way, and no bill is made before the restore has ended: 2.78 does not know the last day of the customer who left. Restoring that copy over
  data that was upgraded already was run on invented data by the work on UPGRADE-PROOF-2790 (as reported; its document is not in the train). Before the upgrade a manual backup is downloaded and the free space is checked. Said in the CHANGELOG, in
  `docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md` (chapters 2, 3 and 5) and in the guide pages 60 and 83 (`pilot/GUIDES-2790`).
* **Off after the upgrade:** the customer card, behind its setting in Tenant Relations. The unit types work wherever Tenant Relations is in use.

## 1. Contents (merge order)

| # | Row | Branch head | Commit in the train |
|---|---|---|---|
| 1 | METER-READ-SPEED-2790 | `75e7f6704` | `014cae809` |
| 2 | HISTORY-SIZE-2790, then only its rule for new readings: nothing that is stored is thinned or rebuilt | `c5c54c0e9`, `ef168762c` | `1ca2c8995`, `dcd083f29` |
| 3 | METER-RESTORE-KEEP-2790 | `70d5a5986` | `8bbed4e74` |
| 4 | METERS-A11Y-EXTREME-2790: power given back, every floor of the tree, the page of the list; then the numbers of a big meter on a phone and an upright tablet | `68ff13391`, `b9374f5f9` | `b2a9838cf`, `270a1cc4b` |
| 5 | SMALL-FINDINGS-2790, then its document | `b05cbb449`, `0032ea7ce` | `cc85430f2`, `837c24234` |
| 6 | CAMERA-DENY-REST-2790, then one sentence in the notification settings | `13ffc652a`, `2a210d89f` | `f42ba55ed`, `8ee2f2e62` |
| 7 | FLAKY-LOAD-2790 | `c2d9324e9` | `33a3c5745` |
| 8 | ELEC-ONE-PLACE-2790 with METER-TOTALS-2790, then its lines on a phone | `4ba5b6f60`, `7e086cfd1` | `fb02b5c4e`, `1ccbb3fd1` |
| 9 | SMALL-FINDINGS-ROW-2790 | `2c91bc398` | `74023d9c7` |
| 10 | ANNOUNCE-TARGET-2790 | `cd2ebe723` | `ecf2f8d9b` |
| 11 | METER-SETTINGS-2790 | `fad8a0ef3` | `272f8ed8f` |
| 12 | FLAKY-TENANTS-2790 | `7a291952e` | `4c372dfd1` |
| 13 | METERS-RATIO-WORD-2790 | `b08d6b515` | `a5cd8a401` |
| 14 | METER-PLACE-EMPTY-2790 | `28612e831` | `7a7d976e1` |
| 15 | BILL-NUMBER-RESTORE-2790 | `91e3f9335` | `6c7852298` |
| 16 | The customers: CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, CUSTOMER-TURNOVER-UI-2780, TURNOVER-SEAL-2790, CUSTOMER-FIXUPS-2790, CUSTOMERS-2790, CUSTOMER-REVIEW-2790, CUSTOMERS-SPEED-2790, UNIT-TYPES-2780 | `b6e475899` | `525206949` |
| 17 | TURNOVER-LOCK-REASON-2790, with the last corrections of the turnover window | `d0e380a20` | `6fe9a8e06` |
| 18 | BILL-PAPER-2790 | `c7e9610a7` | `072d9dffd` |
| 19 | ELEC-VIRTUAL-METER-2790 | `d64be9d52` | `7515bbd4f` |
| 20 | METER-FALSE-READING-2790, then its known limits written exactly | `786cc4613`, `5f0add0e5` | `98a4c26da`, `e8d721ce0`, `0d3dc8c98` |
| 21 | METER-ORACLE-2790 | `21f047275` | `7fe7b947f` |
| 22 | GUIDES-2790 | `4d0ec861a` | `1121893c5` |
| 23 | SCHED-BAR-FIT-2790 | `41dbdfdab` | `96e261ece` |
| 24 | SCHEDULES-OFF-HINT-2790 | `51d1ed967` | `3b3c391fd` |
| 25 | RESTORE-ERASED-2790 | `7085c0cea` | `72d496e0f` |
| 26 | METER-NOW-FIT-2790 | `7758ef843` | `b6295bba8` |
| 27 | SITE-DELETE-CUSTOMER-2790 | `e0ec62826` | `9cd107a82` |
<!-- end of the contents -->

With them: the last test fixes of the 2.78 train (`31174acb5`), 2.78.0 as published (`3d3e698f8`), and two texts of the electricity that nothing used (`e7997d117`).

**Waiting.** A row leaves this table when it is merged, and stands above with its head and its commit.

<!-- waiting rows -->
| Row | Branch | Stands on |
|---|---|---|
<!-- end of the waiting rows -->

**Not in the train:** METERS-RATIO-2790 (moved to 2.80 on 23 December, after a review of its branch found a fault that has to be corrected first; it takes the next free migration number there), RESIDENT-BILLS and its screen (2.80), the
deletion of old history (2.80). The other rows of 2.80 are in the registry on `pilot/RELEASE-DOCS-2800`.

**Entry checks.** What the rows ran themselves, on their own branches; the full lists are in their documents:

* METER-READ-SPEED-2790, test server: its 14 tests, 288 of the electricity and its bills (1 skipped), 162 of the water, 716 of the meters, the report and the page
  access, all passed; lint 0.
* HISTORY-SIZE-2790, test server, the commit that boarded: 100 passed; 337 passed, 1 skipped (the opt-in stress test); lint 0.
* METER-RESTORE-KEEP-2790, test server: its 8 tests; with every file that restores a backup 93 files, 2,130 passed, 3 expected failures, 0 failed.
* METERS-A11Y-EXTREME-2790, test server, `5363bc9e2`: its spec 10 of 10 (on the code before each change its tests failed: 4 of 4, and 5 of 6); 22 of the 23 tests of the screens
  that were there, and the one that did not load in time at a load of 28 passed twice when it ran again; 39 unit tests, and 76 one step before it; types and lint passed.
* SMALL-FINDINGS-2790, test server: 64 unit tests, 52 of the withheld fields, 342 and 632 neighbours on the server side, 274 unit neighbours, 34 in a browser, all passed;
  the build and the types: 0 errors. The browser screens that did not run are listed in its document.
* CAMERA-DENY-REST-2790, test server: its 16 tests, 327 of the denies and permissions (1 skipped), 169 of the messages and reports, all passed; 767 read answers for
  five people have the same content as before. 87 neighbouring files: NOT_RUN on the branch.
* FLAKY-LOAD-2790: the original failing test fails with the old worker and passes with the new one under the same load; 28 unit tests passed, 4 skipped; types and lint 0.
  Four of its load runs are NOT_RUN and named in its document.
* ELEC-ONE-PLACE-2790 with METER-TOTALS-2790, test server: the server side on the merge with this train 26 files, 645 passed; on the desktop 11 of the one number, 22 of the
  abilities of 2.77 and 67 of the home page and the meters page passed; types, lint and build 0. The tablet and the phone after the merge: NOT_RUN on the branch.
* SMALL-FINDINGS-ROW-2790: nine reference pictures that hold the state row were renewed on the merged tree (`b404d2bbd`), and each was opened beside the old one. The runs are in section 3.
<!-- entry checks of the waiting rows -->
* TURNOVER-SEAL-2790: test server: its 32 tests and 18 of the change of the customer of an account, electricity and water, and the 130 of CUSTOMER-TURNOVER-2780 passed; the turnover screen on the desktop with its unit file: 104 passed, 1 skipped.
* CUSTOMERS-2790: with the six rows under it: the runs of each row are in its own document. Its document, section 5.2, on the test server at several heads: 347 of the migrations, the restore and the seal, 650 of the customers and the turnover, 207 of the backup, 7,482 unit tests (one
  failed on three texts without English, corrected); in the browser, in three sizes, 188 passed on `d0e380a20`, the head that is merged, 154 skipped. The server parts were not run again on that head. One person walked all the
  screens on a real server, in Hebrew and in English. NOT_RUN: the screens beside the customers on a tablet and a phone. The last round of the review is in `CUSTOMER-REVIEW-2790.md`, section 3.
* CUSTOMER-REVIEW-2790: test server, at `637ab95f1`, `572828f0a`, `c9233b494` and `8b4a46039`: 425, 251, 309 (2 skipped), 557, 143, 35 and 907 (2 skipped) on the server side; one failure, of a test that ran in a
  copy without git and passed in a checkout. In the browser every screen of the customers: desktop 197, tablet 120, phone 121 passed; 416 unit tests. NOT_RUN in its document: the full gate and real data.
* TURNOVER-LOCK-REASON-2790: test server, on `d0e380a20`, the one head of the customers with it: its 6 tests passed; with `customer-turnover-2780` and `customers-2790` in three sizes 188 passed, 154 skipped. Build, types and lint are clean.
* CUSTOMERS-SPEED-2790: test server: its own tests and the files of the customers, the energy, the water, the meters and the bills pass; 35 answers are the same as before, byte for byte. One route of the
  recordings answered "busy" at a load of 30 and passes by itself. The wire models ran to 92%, then the time limit; no failure up to there.
* ELEC-VIRTUAL-METER-2790: test server, `80f897167`: `elec-one-number-2790` desktop 13, tablet 12, phone 16 passed; what the meter pages could do before 22, 21 and 21; the home page and the meters page 69, 23 and 22;
  58 unit tests of the sums, 12 of the control and 51 of the texts and the design; the server 164 on `263b04862`, unchanged after it. NOT_RUN there: the pixel pictures, the full check, a real site.
* METERS-RATIO-WORD-2790: its 32 tests and 111 neighbours passed; types and lint 0.
* METER-SETTINGS-2790: test server: 135 on the server side, 255 unit tests (1 skipped), 18 on the invented building, 23 of the meters page, passed; types, lint, ratchets and the count forms are clean.
* METER-FALSE-READING-2790: test server: 12 of the electricity bill and 15 of the water bill passed on `786cc4613`; 311 of the rules and the store, 103 of the counting, 222 of the bills and 345 of the meters on `5e40e76ab`; of
  the customers 390 passed, 0 failed. The independent check on `8c2c80a60`: of 25,200 cases 1,506 have a wrong total, far fewer than before the change, and none of 3,000 healthy meters.
* METER-ORACLE-2790: 64 tests passed, run without the shared `conftest.py`: 1,560 invented meters from a fixed seed, electricity and water, whose right total is known before the counter sees them. No healthy meter may fail; for each other
  kind the exact number that fails today is written with its reason, and it only goes down. Tests only; the product does not change.
* METER-PLACE-EMPTY-2790: test server: the interface before the change failed 19 of its tests and with it 21 passed, in four window sizes, Hebrew and English; 37 and 26 (2 skipped) of the meters, 17 in each of three
  sizes of what the screens could do before, 154 neighbours. The unit tests: 7,434 passed, 36 skipped, 1 failed in a form this change does not touch (`unit-local-user-create-2438`), its second run is not in its document.
* BILL-NUMBER-RESTORE-2790: test server: its 13 tests; with the ledger, the billing, the water, the homes and the utility billing 113 passed, and 211 in eleven more files of bills, PDF, calendar and restore. Two recorded
  statement traces of electricity were written again: two reads of the water bills when a number is chosen.
* SCHEDULES-OFF-HINT-2790: on a workstation, a quick bundle with a mocked server: its 13 cases passed, and all 13 failed before the change. Types of the touched files and lint: exit 0. NOT_RUN in its document: the types of the whole project, a real build, a real installation.
* SCHED-BAR-FIT-2790: test server, on `6c7852298`: its new tests in four sizes 4 passed (one failed before the change), the whole of `evidence-noscroll-295` 29, 60 openings without the extra row; the neighbours 78, 38 and 38 in three sizes, and 157 unit tests passed. Types and lint are clean.
* RESTORE-ERASED-2790: test server, on `7fe7b947f` with it: its 7 tests, 35 of the restore of customers, 294 of the residents, 160 of the meters, the bills and the backup, and 144 of the messages and translations
  passed; types and lint too. NOT_RUN in its document: the backup screen in a browser, a real archive of 2.78.0.
* METER-NOW-FIT-2790: test server, on `7fe7b947f` with it: its new spec 10 of 10 (3 failed before the change), the pages of a meter 33 of 33; types and lint passed. NOT_RUN in its document: the pixel comparison, a real tablet, Arabic and Russian.
* SITE-DELETE-CUSTOMER-2790: test server, on `0d3dc8c98` with it: its 32 tests passed (26 of the first 30 failed before the change), 96 of the customers, 131 of the turnover, 187 of the two doors, the restores and the meters, and
  300 of the tree, the structure and the backups. One speed test of CUSTOMERS-SPEED-2790 failed, on the train without this row as well; it is corrected in the train (`b0220d192`) and passes. NOT_RUN in its document: the full gate, the screens.
* BILL-PAPER-2790: its 13 tests passed on a workstation. The direct neighbours, 37 files on the test server at `f349f540d`: 622 passed; five tests of two files failed there and passed after a
  correction (`db1adf7cd`). The PDF of the regular engine was looked at: ten kinds of a bill, in its document.
  Reported to the release lead on 23 December: 35 stored files stay as they are, and 66 that were drawn again have the same amounts and words in the new design.
* ANNOUNCE-TARGET-2790: test server, `d1569cf0c`: 45 of the new spec in three sizes, 30 of the announcement, 62 of the doors (18 skipped), 22 of the home screen, passed; 166 unit tests
  passed and 1 failed (the English ratchet, two keys of METERS-A11Y-EXTREME-2790 that are corrected there); four pictures of the announcement dialog were refreshed and looked at. Three tests of the
  home screen failed once on a workstation on 2.77.0 with this change, and passed here; the cause is not established.
* FLAKY-TENANTS-2790: test server: the two new tests fail on the interface of 2.78 and pass on this one; the sweep of window heights with a late word of the new size failed before the change of
  the test and passes after it; three whole files in three sizes 59, 59 and 47 passed, five neighbours 21, 39 and 23; 49 unit tests passed, 4 skipped; types and lint 0.
* GUIDES-2790: every quoted name on the pages 53 to 57 was looked up in the code, in the language of the page, and found. Nothing was checked on a running system, and there are no screenshots.
<!-- end of the entry checks -->
* The automatic entry check was paused on the morning of 23 December because of the load on the test server; the runs above stand in its place. It stayed paused until the gate: NOT_RUN on this train.

## 2. Conflicts and their resolution

One so far: METER-RESTORE-KEEP-2790 and HISTORY-SIZE-2790 each added a first line to the change log of `docs/architecture/ELECTRICITY_INTERFACES.md`. Both sides
stayed. The other merges up to `272f8ed8f` have an empty `git show --remerge-diff`. So have the merges after it up to `7fe7b947f`, except `7515bbd4f`: it met `GUIDE_ALL_HE.html`, which is built again from the pages.

Known before the merge, from the rows' documents:

* **`GUARDED_MIGRATIONS`:** both sides are kept: 0264 and 0265 are both in the list on the merged tree.
* Generated files (the wire types, the API inventory, the built UI, the guide) are made again on the merged tree and never merged by hand.

## 3. Checks (real runs, test server)

| Check | At | Result |
|---|---|---|
| `tsc` of the source and of the tests | `30aaeb8e3` | exit 0, both; the source is checked by the build |
| `eslint` on the changed files of `src` and `tests` | `30aaeb8e3` | 352 files, exit 0 |
| The spec lint over every changed spec | `30aaeb8e3` | 105 files, one finding, corrected in `182b28110` |
| The unit specs, in four parts | `30aaeb8e3` | 1,867, 1,888, 1,867 and 1,871 passed; 4 failed, two in the third part and two in the fourth: the first two tests of `unit-read-back-2780` and of `unit-true-results-2780`, each at the limit of 30 seconds. Both files ran again alone, 54 of 54 and 48 of 48 |
| The unit specs, in four parts, again on the last source | `b622e44bc` | 1,867, 1,888, 1,869 and 1,873 passed, none failed |
| Types of the tests, `eslint` (352 files), the spec lint (105 files), the design and translation ratchets, the count forms, the wire types, `project_status.py` | `b622e44bc` | exit 0, no finding |
| The tab and page specs | `b622e44bc` | exit 0; the last group 37 passed |
| The static checks of the server | `30aaeb8e3` | 987 passed, 2 skipped, 1 failed: a word was missing in the lists of the count forms. Added in `b622e44bc`; that file and the false reading ran again there, 427 passed, 2 skipped |
| `npm run build:addon`, again after that word | `b622e44bc` | exit 0; committed in `067c3220c` |
| The server suites of the rows | `30aaeb8e3` | no failure: a floor that is deleted and a resident who was erased 39; the restore of customers 15; meters and bill numbers after a restore 21; a merged backup and the parts 36; the two doors and the customers 99; customers, review and corrections 96; the turnover 131; the speed 17; a false reading 338 (2 skipped); the reads of the energy, the version and what is new 229 and 394 (2 skipped) |
| `npm run build:addon`, with the budgets | `30aaeb8e3` | exit 0 at 10:46 UTC, 2,600 input files, stamp `74b11fe4f69d`; committed in `f80d852a4` |
| `scripts/count_forms_check.mjs`, the check of the translation | `30aaeb8e3` | exit 0 |
| `scripts/design_ratchet.py`, `scripts/gen_wire_types.py --check` | `30aaeb8e3` | exit 0 |
| `scripts/project_status.py` | `30aaeb8e3` | exit 0 |
| `scripts/api_inventory.py` | `6d6ef5ccf` | 2,211 routes (2,184 in 2.78.0) |
| The migrations 0263 to 0265 over a database of 2.78.0, with a restart in the middle of each | `30aaeb8e3` | passed: the copy before the upgrade is written first, 7 cuts and one missing migration are repaired by the next start, a second start changes nothing |
| The bills of a database of 2.78.0 before and after the upgrade | `30aaeb8e3` | passed: every issued bill and draft is the same, and 35 kept PDF files are the same byte for byte. The whole proof is 227 checks, none failed; it holds 922 read routes, 6 restores of an archive, and the way back to 2.78.0 |
| `scripts/release_check.py` | `067c3220c` | ready for approval; the tag does not exist yet, and the green gate is checked on the test server |

### Reference pictures

11 of the 879 pictures were renewed on `30aaeb8e3`, in one commit, `b404d2bbd`. Each was opened beside the old one before it was accepted.

| Spec | Pictures | Why they changed | Row |
|---|---|---|---|
| `evidence-intercom-ops` | `intercom-ops-error`, desktop and phone | (1) | SMALL-FINDINGS-ROW-2790 |
| `pixel-access-schedules` | `schedules-classic-error`, phone | (1) | SMALL-FINDINGS-ROW-2790 |
| `pixel-access-wiskey-status-2520` | `wkstatus-classic-rc10` and `wkstatus-classic-refused`, desktop and phone | (1) | SMALL-FINDINGS-ROW-2790 |
| `pixel-wiskey-messaging` | `tab-error`, desktop and phone | (1) | SMALL-FINDINGS-ROW-2790 |
| `pixel-honest-states-2540` | `honest-home-chips-dark` and `honest-home-chips-light`, desktop | (2) | ELEC-ONE-PLACE-2790 |

(1) The mark of a compact state row is square again and its words begin on one line.
(2) The electricity chip says the sum that the server returns, 10.1 and not 7.8. "1 more" is written in the singular; that is so since 2.66, and was below the limit of the comparison until now.

Four more were renewed with their own row, before the train: `stations-classic-announce` and `stations-classic-announce-sent`, desktop and phone (ANNOUNCE-TARGET-2790, `cd2ebe723`).

| Run, on the test server | At | Result |
|---|---|---|
| Every pixel spec, compare only | `7515bbd4f` | 542 tests: 531 passed, 11 failed. Nine failed on pictures of the table above; two were timeouts on a busy server and passed when run again |
| The visual matrix | `7515bbd4f` | 67 of 72 passed, 5 timeouts; the same screens passed when run again (30 of 30) |
| `evidence-replay-3d` | `7515bbd4f` | 6 passed |
| The visual matrix, whole | `30aaeb8e3` | 72 of 72, no difference |
| `layout-audit30-e-infra`, `pixel-data-rules-2-2550`, compare only | `30aaeb8e3` | 16 passed, 4 skipped |
| The five specs of the first table with the new pictures, compare only | `30aaeb8e3` with the pictures of `b404d2bbd` | 58 passed |

NOT_RUN on `30aaeb8e3`: the other pixel specs. Between `7515bbd4f` and `30aaeb8e3` three screens changed (`meter-now.ts`, `devices-schedules.ts`, `system-schedules.ts`) and one message of the backup screen; of these only
the list of schedules is in a picture, in the matrix. The full gate runs all of them.

## 4. An independent review before the gate

A reviewer who wrote none of the rows read the customers, the bills and the restore, and then wrote eight files of tests of their own. They ran on `30aaeb8e3`, on the test server:
money, migrations, restore, who sees what, two actions at once, a real database and archive of 2.78.0, the hours of the meters, and a resident who was erased. All passed, with no
finding that blocks the release.

| Rule that the review asked for | Outcome |
|---|---|
| Somebody who was erased does not come back from an archive | RESTORE-ERASED-2790 |
| A floor that a customer holds is not deleted, and the answer names the customer | SITE-DELETE-CUSTOMER-2790 |
| The ratio of a meter is corrected without changing days before the replacement of that meter | not in this release: METERS-RATIO-2790 moved to 2.80 |

Known limit: after a return to 2.78.0, a floor removed there, and another upgrade, a stay can point at the removed floor. It is ended on the customer's card (tested).

## 5. NOT_RUN before the gate

* The browser suites on the merged tree: each row ran its own and its neighbours' on its branch; the gate runs them all.
* A real meter, a real gateway, a real site, a real customer and a small computer. Everything was tested on invented data only.
* Four load runs of FLAKY-LOAD-2790. A green gate shows that those tests still pass, and not that the failure under load is gone.
* A meter that begins again under a load above the limit that was set for it: the readings that waited at that moment are not counted, a known difference from 2.78 (METER-FALSE-READING-2790), and
  the bill does not always say all of it.
* RESTORE-ERASED-2790: the backup screen in a browser, and an archive of a real 2.78.0.
* METER-NOW-FIT-2790: a real tablet, Arabic and Russian. On a phone of 360 x 740 the last row of the card hangs out of it and is read by scrolling; it waits for 2.80.

## 6. The release gate and the publish (2026-12-23)

* **Run 1, full:** tr2790r1 (`release_gate2`, full tier, 3 backend shards, 10 Playwright slots) at `067c3220c`, 11:31:07 to 15:02:03 UTC, 210 min.
  Backend 54,527 passed, 4 failed. Browser suites: preview 35,239 passed, 4 failed; dev 1,207, fixture 324, visual 72, pixel 542 passed; tsc, build,
  build_resident, fe_static 4, release_check, requirements and addon_build passed. 1 flaky (`unit-public-rfq` on the phone: failed once, passed alone;
  UNIT-WINDOW-LEAK-2800), 0 quarantined.
* **The failures are in the tests, none is a defect of the product:**

  | Test | Cause | Fix |
  |---|---|---|
  | `evidence-small-findings-2780` (4, phone) | the file import reads the unit types since UNIT-TYPES-2780, and the sample answers of the spec did not have that route | the route is answered, and the editor is wrapped as in the application; `8ffb75ce7` |
  | `test_reports_access_2660` (1) | it still said that a refusal of one camera takes nothing from the certificate of the recordings; CAMERA-DENY-REST-2790 changed that rule on purpose | the new rule is checked, with a role that holds live viewing only; `df8cd1dc3` |
  | `test_reports_scope_2660` (1) | the same rule, in the scope of the reports | the new rule is checked; `4b6fc9ec2` |
  | `test_mfa_stepup_gates_2490` (1) | every write route that uses a guarded permission is guarded or listed; `entry_names` only shapes an answer | listed with its reason; `27f3ca232` |
  | `test_tenants_board_2690` (1) | it reads every module of the server for the kind of the site; the text of migration 0264 names it | that text may name it; `c6c8ab271` |

* **What changed after the full run:** `git diff 067c3220c 8ffb75ce7` holds this document and those five test files, and nothing of the server or of `frontend/src`:
  the built interface is the one run 1 checked.
* **Run 2, targeted** (`--after` run 1): tr2790r2 at `8ffb75ce7`, 15:04:34 to 15:19:39 UTC, 15 min: **PASS**, 0 failed, 0 flaky, 0 quarantined. Backend 5,499
  passed (201 of 1,476 files, the four above among them), preview 1,057 (53 of 1,625 specs), dev 18, fixture 1; lint, tsc, build, build_resident, fe_static 4,
  release_check, requirements and addon_build passed. The visual and the pixel specs were not run again: nothing under `frontend/src` changed since run 1, where they passed.
* From 2.80 on, the tests that read the source of the server, and the specs that answer a screen with samples, run on the merged tree before the full gate: all five files
  would have been seen there in minutes.
* Registry: the rows of this train are REVIEW with the gated commit and a release evidence line; their acceptance rows are PASS; RELEASE-2790-TRAIN is DONE.
* `release/2790-all` starts at the release commit; tag `v2.79.0`, `main` and the add-on branch follow by the publish script.
