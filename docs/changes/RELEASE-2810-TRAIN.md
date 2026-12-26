# RELEASE-2810-TRAIN - the train of 2.81.0

Branch `pilot/TRAIN-2810`, on 2.80.0 as released (`v2.80.0`, `647109dc58`). Plain merges only. All the branches met first on a trial tree (`pilot/TRIAL-2810`), where the conflicts were solved and the wide
round ran; the train repeats the same merges, takes the files in conflict as they were solved there, and ends with the same tree. A row that touches money or permissions was read by somebody else.

One new migration: `0269_virtual_meters.sql`, after `0268`.

## 0. In the train

| # | Row | Branch heads | Commits in the train |
|---|---|---|---|
<!-- in the train -->
| 2 | PRE-UPGRADE-COPY-KEEP-2810 | `9c9088a55a` | `8f0a31f914` |
| 3 | DASH-CARD-WAKE-2810 | `8f73a84f7e` | `8b5c24914c` |
| 4 | HA-2701-READY-2810 | `8f73a84f7e` | `8b5c24914c` |
| 5 | BILLS-TOGETHER-2810 | `fe1ede3e21`, `81e7f0d5c9`, `f4ba646973`, `68812eec10`, `405ec229bf`, `fe82cc5214` | `7a16b6554f`, `467a70f833`, `bfe68818a2`, `b744b432d0`, `866881a12c`, `310e890ead` |
| 6 | BILL-SAME-DAYS-REST-2810 | `fe1ede3e21`, `81e7f0d5c9`, `f4ba646973`, `68812eec10`, `405ec229bf`, `fe82cc5214` | `7a16b6554f`, `467a70f833`, `bfe68818a2`, `b744b432d0`, `866881a12c`, `310e890ead` |
| 7 | METERS-RATIO-REST-2810 | `fe1ede3e21`, `81e7f0d5c9`, `f4ba646973`, `68812eec10`, `405ec229bf`, `fe82cc5214` | `7a16b6554f`, `467a70f833`, `bfe68818a2`, `b744b432d0`, `866881a12c`, `310e890ead` |
| 8 | TURNOVER-HOUR-REST-2810 | `fe1ede3e21`, `81e7f0d5c9`, `f4ba646973`, `68812eec10`, `405ec229bf`, `fe82cc5214` | `7a16b6554f`, `467a70f833`, `bfe68818a2`, `b744b432d0`, `866881a12c`, `310e890ead` |
| 9 | TURNOVER-RATIO-SAME-DAY-2810 | `fe1ede3e21`, `81e7f0d5c9`, `f4ba646973`, `68812eec10`, `405ec229bf`, `fe82cc5214` | `7a16b6554f`, `467a70f833`, `bfe68818a2`, `b744b432d0`, `866881a12c`, `310e890ead` |
| 11 | PRICE-MOVED-BACK-2810 | `36576fa13e` | `8ac1de6b1a` |
| 12 | BILL-JUMP-MIDNIGHT-2810 | `6525972c0b` | `e24f9a8ba5` |
| 13 | CUSTOMER-ROLE-BUILDING-2810 | `2b0e33efdf`, `8da1fcf842`, `24c6ed84f3`, `2ddeb673be`, `49c6bba53c`, `1a52312f3f` | `fbc51ca750`, `085657bccf`, `da7045a440`, `74e190afbf`, `44ee4146a4`, `c4c699d7cb` |
| 14 | CUSTOMER-ROLE-MIXED-RIGHTS-2810 | `2b0e33efdf`, `8da1fcf842`, `24c6ed84f3`, `2ddeb673be`, `49c6bba53c`, `1a52312f3f` | `fbc51ca750`, `085657bccf`, `da7045a440`, `74e190afbf`, `44ee4146a4`, `c4c699d7cb` |
| 15 | RESTORE-KEEPS-REMOVED-2810 | `2b0e33efdf`, `8da1fcf842`, `24c6ed84f3`, `2ddeb673be`, `49c6bba53c`, `1a52312f3f` | `fbc51ca750`, `085657bccf`, `da7045a440`, `74e190afbf`, `44ee4146a4`, `c4c699d7cb` |
| 16 | CUSTOMER-RESTORE-ACCESS-2800 | `2b0e33efdf`, `8da1fcf842`, `24c6ed84f3`, `2ddeb673be`, `49c6bba53c`, `1a52312f3f` | `fbc51ca750`, `085657bccf`, `da7045a440`, `74e190afbf`, `44ee4146a4`, `c4c699d7cb` |
| 17 | METER-UNIT-FLIP-2810 | `b5bddbc48b`, `492e675879` | `77471188da`, `55f826829f` |
| 18 | METER-CLOCK-JUMP-2810 | `9afad68df2`, `cd49c6be3d` | `f8b336a6b6`, `a42de58ef0` |
| 19 | METER-REPLACE-REFUSED-READING-2810 | `fbe1e57594`, `d47ad4885a` | `c8b7ac92f2`, `49fbbbeb89` |
| 20 | METER-LEVEL-SPEED-2810 | `e4a72daf37`, `ae591d8994` | `89e5792571`, `786deaed73` |
| 21 | SENSOR-PICK-FAST-2810 | `df71847350`, `097641279b` | `20c7f17839`, `ef06e52d68` |
| 22 | VIRTUAL-METER-2810 | `0c43fbcfb5`, `706f74e962`, `f1e1cd1919`, `b91f61aa2d` | `3fd414d82b`, `e31e44cdaf`, `e3261072e9`, `6266fcc112` |
| 23 | VIRTUAL-METER-UI-2810 | `0c43fbcfb5`, `706f74e962`, `f1e1cd1919`, `b91f61aa2d` | `3fd414d82b`, `e31e44cdaf`, `e3261072e9`, `6266fcc112` |
| 24 | FORMULA-TEXT-2810 | `0c43fbcfb5`, `706f74e962`, `f1e1cd1919`, `b91f61aa2d` | `3fd414d82b`, `e31e44cdaf`, `e3261072e9`, `6266fcc112` |
| 25 | SILENT-METER-QUARTER-2810 | `77917492fe`, `1480d06f33`, `2ed8bcaa97`, `6630188a38`, `859f21c004` | `370d4259a7`, `a5bc00b580`, `6218b39584`, `e80c0ae048`, `8a385d0b58` |
| 26 | LATE-BILL-WORDS-2810 | `cf744bcf4d`, `476fa3f134`, `33e5792064` | `691bc83fd3`, `fc2a2943d8`, `bf9517a8d0` |
| 27 | WATER-CLIMB-WARN-2810 | `169a58bb51`, `2582f78dd4`, `0057db778a`, `ca8bf71dc9`, `6e599be311` | `55fb5c3779`, `b52d89e596`, `50c2255f47`, `ba7fa80a84`, `4062714d41` |
| 28 | BILL-NOTE-OK-2810 | `3e7acd523c`, `b91a5e18f5` | `0130164bc2`, `f90c1e9640` |
| 29 | BILL-CORRECTION-PAID-2810 | `4b48a645f8`, `2d6668d871`, `ab1699f98b`, `469927cbe3`, `5cec7610e9`, `039465f9c8`, `956edd6666`, `d16eb986a0` | `a8429fdb72`, `cdbe6718a0`, `fbd9bda679`, `1291a96c4d`, `c2cb5d1670`, `26fd69f630`, `f6229352bd`, `c7a1c1a09b` |
| 30 | BILL-PDF-ENGLISH-2810 | `be4829f44c`, `c2b38467cd`, `4ee3944a96`, `fac456480a`, `1b8e94c134` | `510b41f6e0`, `2af3e33fd4`, `60424a696a`, `66c754bb19`, `ab94e30344` |
| 31 | RESIDENT-BILLS-PHONE-OK-REST-2810 | `fadb25ef3b`, `b93aa0f0cf`, `f331449550` | `f9bcecd6ee`, `2bc91b6975`, `f9f91922f6` |
| 32 | CUSTOMER-NUMBER-CHANGED-2810 | `bcb1315002` | `003ba1da1f` |
| 33 | RESIDENT-BANK-AS-PRINTED-2810 | `1cff889a40` | `f1f2c426c8` |
| 34 | LOW-SCREEN-CUTS-2810 | `9c4f7085f2`, `b48dfc6f81` | `f0d37bebda`, `d25a12e44f` |
| 35 | SMALL-FINDINGS-2810 | `6230cdb2ae`, `87d16e762f`, `f14cabc8d7` | `0b5a4f3e43`, `cc113238db`, `059381dc1d` |
| 36 | DOOR-FINDINGS-2810 | `9f0a5e46d8` | `9900bc838c` |
| 37 | FLAKY-WAITS-2810 | `5c6f946bba` | `a59ef9e4c6` |
| 38 | CUSTOMER-FORM-ASK-2810 | `5c6f946bba` | `a59ef9e4c6` |
| 39 | BILL-ONE-WORD-2810 | `75304165fc`, `f277c9677a`, `acac40ffbf`, `6cdd1113c8`, `abfd2b7ed8` | `c0a137c5f9`, `c08b8b5eaa`, `b326b13cea`, `b680667652`, `f0ae71f5a3` |
| 40 | STATION-SAME-NAME-2810 | `3fc2afd4e3` | `ef5c9185f1` |
| 41 | COUNT-BY-TYPE-2810 | `5173b83bd1` | `09abd6f9d4` |
| 42 | BILL-REMOVED-TAKER-2810 | `5e4edb46af` | `8f0ad3d47b` |
| 43 | ELEC-CLIMB-WARN-2810 | `9d6908e953`, `c5617fc24b` | `b598c2955a`, `bc479dbbaf` |
| 44 | UNIT-STRIP-RESTLESS-2810 | `0b30c52411` | `8ad712c32c` |
<!-- end of the rows in the train -->

Numbers 1 and 10 are not in the table, because both rows were released in 2.80. DOOR-NAMES-AND-STALE-2800 (`19c12e8cd0`, merged as `863247f31f`) brings its document only.
RESIDENT-BILLS-TURNOVER-HOUR-2810 came again as a part of the joined branch of the bills (rows 5 to 9).

With the rows of the customers came their own tests of what a role does not show (`23f7c9a9d4`, merged as `0a89689245`).

## 1. What was born in the merges

`8a0b007258` holds what no single branch has: the fixes where two rows met for the first time, and the tests that go with them. Its message names the files.
The trial tree has them one by one, each with its reason.

## 2. Before the full gate: what ran on which head

A commit that changes tests or documents alone was not a reason to run everything again. So the checks before the gate stand on two heads:

| Head | What ran there | Result |
|---|---|---|
| `086ce6ba60` | the server tests of bills, meters and customers in three parts; `presence`, `always-run`, `wire`, `user-create`, `ratio`; the specs that need the sources; the unit specs that open a page | green |
| `086ce6ba60` | `screens-1` | red: UNIT-STRIP-RESTLESS-2810, which is in 2.80 too. Its first part came aboard as row 44 |
| `086ce6ba60` | `screens-4`, `pictures-2` | one red each at a high load; both passed alone, and both parts are green on `f2a8a6a7ca` |
| `cf554b0cae` (trial tree) | row 44: the 12 sweeps, `bills-new-number-2800` 8 times (816 passed, 48 skipped), the neighbours (243 passed, 54 skipped), types and eslint | green |
| `69b9dca0f5` | the unit specs, part 3 | red: the new spec of row 44 ran without a server. It says `@unit-page-spec` now |
| `f2a8a6a7ca` | types, eslint, spec lint, the ratchets, tabs, the scans, `screens-1` to `4`, `pictures-1` and `2`, `matrix`, the sweeps of row 44 on the built interface | green |
| `f2a8a6a7ca` | the unit specs, parts 2 and 4 | green |
| `f2a8a6a7ca` | the unit specs, parts 1 and 3 | three tests out of time while the memory of the server was full (four parts, three scans and browsers at once); each passed five times alone, and then both parts passed whole |

The three tests are sensitive to load, and are left for 2.82: `unit-read-back-2780` line 197, `unit-resident-2690` line 673, `unit-arx-resilience-2540` line 152.

## 3. The first full run did not have the time for everything

Run `tr2810r1` at `f2a8a6a7ca`, 25 December 05:23 to 09:17 UTC, 234 min: red, without a test that failed. Three groups of the dev server were cut off at the time limit, and one of them had not begun:
`dev_desktop-mobile_p0`, `dev_desktop-mobile_p1` and `dev_desktop-tablet-mobile_p0`, ten specs together. What did not run there has to run before the release.

`layout-update-screens.spec.ts` line 68 (desktop, classic, light) stood for 30 minutes at its first page: `<sw-app>` stayed empty, and the log of the dev server says nothing about it. It passed when it ran
again, in 1.1 minutes. The gate calls it flaky; the reason is not known. A limit on the wait for the application to start is ready for 2.82 (LAYOUT-BOOT-LIMIT-2820).

## 8. The release gate and the publish (2026-12-25)

* **Run 1, full (`tr2810r1`):** at `f2a8a6a7ca`, 25 December 05:23 to 09:17 UTC, 234 min: **FAIL**, without a test that failed.
  backend 57034 pass; preview 36583 pass; dev 1277 pass, 3 fail, 1 flaky; fixture 324 pass; visual 72 pass; pixel 542 pass.
  The three failures are groups of the dev server that were cut off at the time limit, ten specs together (section 3). The build of the add-on's image did not run, because docker did not answer within 20 seconds.
* **Run 2, full, continued (`tr2810r2`):** at the same commit, 25 December 09:24 to 12:22 UTC, 178 min: **PASS**.
  requirements 1 pass; backend 57034 pass, 39 skipped; tsc 1 pass; build 1 pass; build_resident 1 pass; fe_static 4 pass; release_check 1 pass; preview 36579 pass, 4 flaky, 12332 skipped; dev 1407 pass, 275 skipped; fixture 324 pass, 173 skipped; visual 72 pass; pixel 542 pass, 89 skipped; addon_build 1 pass.
  The results of the backend are those of run 1, taken over for the same commit. Most of the browser specs ran again: the gate takes a group over only when it holds the same specs, and it divides them by the times of the last runs.
  The three groups ran to their end: 129 passed, 16 skipped. The image of the add-on was built and its server answered `/healthz`, 14 steps of 14.
* **Four tests of run 2 failed once and passed when they ran again alone.** All four passed in run 1, at the same commit. The gate calls them flaky; two of them are open faults:
  * `bills-new-number-2800.spec.ts` line 319, tablet: **an open fault of the keyboard focus, for 2.82.** After a reading that failed, "try again" was pressed on the keyboard, and the button was on the screen without the focus. The likely reason, from reading the code and not proven: the card is measured anew while the line of the customer above it opens, goes over to pages for a moment, and the hidden button loses the focus. No data and no bill is touched.
  * `unit-fix-fe3-2571-ui.spec.ts` line 193, tablet: **an open fault of the layout, there since 2.79.** The sentence of the server in the form of a water account was only 74% in view.
  * `evidence-wiskey-stations-skins.spec.ts` line 42, desktop: the browser answered "Unable to capture screenshot" at a load of 39. What the test reads before the picture was right.
  * `evidence-media-players.spec.ts` line 355, tablet: the test reads the invented server before the write of the reset has arrived there. The test has to wait for it.
* In run 1 `layout-update-screens.spec.ts` line 68 stood for 30 minutes at its first page and passed when it ran again (section 3). In run 2 it passed at once.
* Tested on invented data only. Nothing was installed at a site.
