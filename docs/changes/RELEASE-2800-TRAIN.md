# RELEASE-2800-TRAIN - where the branches of 2.80 meet

Trial merges of 2026-12-23, 10:00 to 10:55. Only git: `git merge-tree`, nothing was checked out, no merge was kept or pushed. **No test ran on a merged tree** (NOT_RUN). The heads move; the
table says which ones were read. Rows 7 and 8, and what stands against them, were read again at 12:20 on `b6295bba8`, with the heads of that hour; row 8b at 15:05, on `df8cd1dc3`.

**The base** was what 2.79 was expected to be: `pilot/TRAIN-2790` at `6c7852298`, the customers `d0e380a20`, BILL-PAPER-2790 `c7e9610a7`, METER-FALSE-READING-2790 `8c2c80a60`, ELEC-VIRTUAL-METER-2790
`80f897167`. All of them are in the train now (`7fe7b947f`), with METER-ORACLE-2790, which left this list.

## 0. In the train

Worktree `C:\cloude\wt-train-2800`, branch `pilot/TRAIN-2800`, on 2.79.0 as released (`v2.79.0`, `274dab673`). Plain merges only. A row boards when it is green on the test server, and read by somebody else when it touches
money or permissions. The list closes on 2026-12-24 at 20:00 and the full gate starts that evening (the release lead moved both forward by a day);
what is not green by then goes to 2.81.

| # | Row | Branch head | Commit in the train |
|---|---|---|---|
<!-- in the train -->
| 1 | SMALL-FINDINGS-2800 | `8ebd2beec` | `f3be04413` |
| 2 | PRE-UPGRADE-COPY-2800 | `d8c82bf63` | `21d7f2dc8` |
| 3 | NAV-SHIFT-FONT-2800 | `d83177c2e` | `fb2a280a0` |
| 4 | METERS-RATIO-2790, and after it a replacement that is written down late (`7ee8cead0`) and a ratio forgotten on two meters in a row (`1fbf0f747`); all three approved | `2b901cd75`, `7ee8cead0`, `1fbf0f747` | `6ae8fb398`, `8fb0ef7ac`, `ba940bf85` |
| 5 | BILL-CORRECT-CUSTOMER-2800 | `f29619916` | `2e6801250` |
| 6 | BILL-DRAFT-CLEANUP-2800 | `f29619916` | `2e6801250` |
| 7 | RESIDENT-BILLS-2790 | `2db1da498` | `50acdb325` |
| 8 | RESIDENT-BILLS-PHONE-OK-2800 | `2db1da498` | `50acdb325` |
| 9 | RESIDENT-BILLS-UI-2800 | `0b071dc97` | `41d422a25` |
| 10 | BILL-PAPER-WATER-2800 | `4324adde3` | `d7b0883c3` |
| 11 | CUSTOMER-ROLE-2800 | `f96c4047f` | `cc123adf0` |
| 12 | ANNOUNCE-CARD-SAVE-2800 | `bb0137e78` | `32e06659c` |
| 13 | TURNOVER-HOUR-AND-CARD-2800, and after it the reading of a meter that was replaced shortly after the customer (`ae3b70e8b`; read by somebody else, no blocker), and the hour on the office screen of a water bill (`6cbd52eed`; the same) | `9ed5818ee`, `e851be9aa`, `6cbd52eed` | `2cd738793`, `ef197a2e0`, `da68410de` |
| 14 | PAY-DETAILS-CONFIRM-2800 | `c0447610f` | `7c3904881` |
| 15 | BILL-PAPER-HOW-TO-PAY-2800 | `3a300aed3` | `7c3904881` |
| 16 | BILL-HOW-TO-PAY-2800: rows 9 and 15 together are all of it | `0b071dc97`, `3a300aed3` | `41d422a25`, `7c3904881` |
| 17 | EMPTY-DAYS-SUM-2800 | `43cc297cb`, `60b0f9f91` | `9ead078fe`, `d7cfb2538` |
| 18 | TENANT-COUNT-2800, and after it a former resident with several units (`14f5a790c`; read by somebody else) | `62c4cb5a2`, `14f5a790c`, `0ed2e41f1` | `6f5304588`, `cda5dc9a4`, `f7371d920` |
| 19 | A11Y-EXTREME-2800, and after it the two small findings of its review (`c42ae75a7`) | `9c9ef65f1`, `c42ae75a7`, `9750417c0` | `070f868d6`, `5dd9eb942`, `4f38f86c7` |
| 20 | METER-NAME-ORDER-2800 | `41d72877c` | `cbcb6d4c9` |
| 21 | METER-TREE-ONLY-MAIN-2800 | `865753286`, `e7530e6fc` | `e23a2a350`, `42ee4ba4b` |
| 22 | METERS-CONNECT-MIXED-2800 | `9a26cd4e2` | `e8b173042` |
| 23 | RESIDENT-BILLS-PHONE-OK-UI-2800 | `81a528f92` | `826191ae1` |
| 24 | DOOR-NAMES-AND-STALE-2800 | `b4bf21db4` | `610648990` |
| 25 | BILL-SAME-DAYS-WARN-2800 | `5febe2223` | `77c1c878a` |
| 26 | BILL-JUMP-HOLD-2800 | `d69befb3e` | `afcd711ef` |
| 27 | BILL-JUMP-REMOVE-2800 | `d69befb3e` | `afcd711ef` |
| 28 | METER-REPLACE-START-2800 | `d69befb3e` | `afcd711ef` |
| 29 | MAIL-BY-PERSON-2800 | `d69befb3e` | `afcd711ef` |
| 30 | UNIT-WINDOW-LEAK-2800 | `5ecc2389f` | `e36e49d7c` |
| 31 | FLAKY-WAITS-2800 | `4690c1a07`, `5533425ad` | `51adc1bbd`, `57b1a679d` |
| 32 | CUSTOMER-PHONE-SCOPE-2800 | `c36e1d456` | `1aa8703c0` |
| 33 | METER-LEVEL-MEMORY-2800, and after it: a false jump leaves a bill once | `f7c471a14`, `916937b15` | `5bd2f32f6`, `55401585f` |
| 34 | METER-LIMIT-FIELD-2800 | `da16a57ab`, `d89ef0db7` | `4460ec9ca`, `70141828f` |
| 35 | METER-SETTINGS-OLDEST-2800 | `15d19b59e` | `753883943` |
| 36 | BILL-WHOLE-STORY-2800 | `dfbd00cb8` | `2a37e48df` |
| 37 | METER-SUM-SETTINGS-2800 | `0a154ead4` | `47fea780a` |
| 38 | WATER-BILL-WORDS-2800 | `c0e59d808`, `7c08276ab` | `35632c151`, `c00afed5c`, `7d7d60548` |
| 39 | BILL-REVIEW-FIXES-2800 | `533cf5eb9`, `86cb6cecc`, `8db287876`, `a723eb3f0` | `e89f0a136`, `baca1322e`, `d979c425d`, `c77c16399` |
| 40 | BILL-WORDS-CLEAR-2800 | `c5e5f4a55`, `4686636b6` | `410e93cf9`, `2d7f74cbf` |
| 41 | ROLLBACK-ORDER-2800 | `8b224663d` | `037781bdf` |
| 42 | CUSTOMER-RESTORE-CONTACT-2800 | `a843bc1e7` | `cc123adf0` |
| 43 | BILLS-PAGE-ACCESS-2800 | `569038654` | `cc123adf0` |
| 44 | RESIDENT-BILLS-TURNOVER-HOUR-2810 | `e3768a19a`, and `27c8a47c7` (document) | `a81188b86` |
<!-- end of the rows in the train -->

Rows 26 to 29 are one branch, `pilot/BILL-JUMP-ALL-2800`; it held the code of row 25 too, and `5febe2223` after it is a document only. Rows 30 and 31 are tests only. The code of row 30 came in with
`f311fef91` (`ba046cf9b`): a unit spec leaves the globals of its worker as it found them, and fails when it does not. `test_bill_hours_2800` writes a replacement without a start reading as 2.79 did, because the server asks for that reading now (`340cb8ecb`).

Rows 42 and 43 came in with the branch of row 11, which holds their commits; their tests are of their own. The rest of their document, `CUSTOMER-RESTORE-ACCESS-2800.md`, is for 2.81 (section 4).

Rows 33 and 39 met in three tests of the water bills (`19f1808cc`): row 39 took 3 m3 of false water off a bill, and since row 33 a step above fifty times the limit (here 2.5 m3) is not counted at all, so
there was nothing to take off. The tests use 1 m3 now, with the sums by hand. Only tests and the demo changed.

Rows 33 to 35 are three merges of their own, so each of them can be taken out alone. Row 33 brings migration 0268. In `settings-alerts.ts` both sides are kept: the kinds that have a time (`TIMED_KINDS`) of row 33 and the
common row with its name for a screen reader of row 19. Two shapes of a test follow from the two together (`7b7305728`).

Row 36 is tests and a document only: every bill row of 2.80 on the same meters, with the amounts worked out by hand. It was read by somebody else, who worked the amounts out again.

Row 37 was read by somebody else, who found one thing and approved its correction (`66582f78a`). In `api/electricity-control.ts` and `electricity/control-mock.ts` both sides are kept: the two settings of row 37, and the messages of the alerts
that have times of row 33. The guide in one page is made again.

Row 39 comes from the review of the money of the whole version. Its bills and its notice about the mail were read by two others. In `services/energy_billing.py` the notes of rows 33 and 39 stand beside each other
(`subtracted_note`, `kept_notes`).

Row 40 is words only. The sentence about the days without a bill has other words now, so the list of the reviewed counts does not name the old ones any more (`contracts/count_bare_reviewed.json`).

Checks on the merged tree, on the test server:

| Group | On | Result |
|---|---|---|
| 1: rows 1 to 3 | `fb2a280a0` (rows 1 and 3), then `b1ce169e5` (with row 2) | build, types, lint, wire types, ratchets, inventory (2,211 routes): clean. Unit specs: all four parts pass; part 2 fell once on a spec of row 3 that answered a page in two steps, corrected in `bd351d19e`. The specs of the tabs, the 62 server files that scan the code, the wire files, the monthly report with `frontend/` in the tree, and backup: pass. **Two browser specs fall now and then, also on 2.79.0**: see below |
| 2: rows 4 to 10 | `319c31fd2`, then `68513361d` for the texts, the registry and what was corrected | build, types, lint, wire types, ratchets, inventory (2,223 routes): clean. Unit specs: all four parts pass; three specs of the words, the counts and the translations fell and were corrected in `ab5febd6e` and `68513361d`. The specs of the tabs, the 62 server files that scan the code, the bills, water, the paper bill, the turnover, the residents and their security matrix: pass. The screens of the group, 116 files on desktop and phone: 2,059 passed, 6 fell. **What fell once, and what stays:** see below |
| 3: rows 11 and 12, and the two late corrections of row 4 | `cc123adf0`, `8b80c315e`, `f4cff9fe8`, and `ba940bf85` for the last correction of row 4 | build, types, lint, wire types, ratchets, inventory (2,224 routes): clean. Unit specs: 7,573 passed, 1 fell once. The specs of the tabs, the 62 server files that scan the code, 103 files of the roles and the permissions, the restore, the residents and their bills, the turnover, the ratio of a meter: pass. The screens the two rows touch, desktop and phone: 516 passed. Not run again on `ba940bf85`: the screens, which it does not change |
| 4: row 13, and the two commits that were taken out (`29696372c`) | `13b27beb2`, `b1167ab71`, `cfa39b5f0`, and `85ae0d150` for the text that was corrected | build, types, lint, wire types, ratchets, inventory (2,224 routes): clean. Unit specs: 7,580 passed, 6 fell once. The specs of the tabs (37), the files that every gate runs, the role, all the files of the customers, the residents' privacy, the restore and the residents' bills on the server: pass. The screens of the bills, the customers and the turnover, desktop and phone: 581 passed, 3 fell once; the hour of the turnover on the three sizes: 21 passed |
| 5: rows 14 to 17 | `c0447610f`, `3a300aed3`, `43cc297cb`; the train at `d30c961aa` | build, types, lint, wire types, ratchets, inventory (2,224 routes), count forms: clean. Before the last correction, on a trial merge with three more rows: unit specs 7,601 passed and 2 fell (a key that was twice in the English table, and the count of the Hebrew that is kept on purpose); after it both files ran again, 21 passed. The specs of the tabs (37), the role, the files that every gate runs, the customers, the backup and the bills on the server: pass. The one bill that was not the same to the letter was corrected (the style of "how to pay" is on the page only when the bill has it) and its files ran again: pass. The screens on a desktop and a phone: 502 passed, none fell |
| 6: rows 18 to 22, and the late corrections of rows 13 and 17 | a trial merge with two more rows (`7ff80201f`), the train at `26cd99dc7`, and row 22 with the last correction of row 21 on a copy of the server part (`387ee30b3`) | build, types, lint, wire types, ratchets, inventory (2,224 routes), count forms: clean. Unit specs, on the trial merge: all four parts pass (7,613). The specs of the tabs (37), the files that every gate runs, the customers, the residents, the bills, the meters and the 63 server files that scan the code: pass. The screens of the turnover and the empty days: 170 passed. The tree of the meters and the connection of meters on the server: pass |
| 7: row 23 | the train at `5abd46cbc` | build, types, lint, wire types, ratchets, inventory (2,224 routes), count forms: clean. The new number of a resident, the card of the customer, its figures and its amounts on three sizes: 198 passed, none fell. The specs of the tabs (37): pass. The unit specs ran on a trial merge with the head of row 23 from before its last correction (`898383a79`): 7,617 passed, and one fell on a text of a row that was not in the train |
| 8: row 24 | `f311fef91` | build, types, lint, wire types, ratchets, inventory: clean. Unit specs: 7,608 passed; three of `unit-read-back-2780` waited for the bundle inside the time of the first test, and it is made before the tests now (`71edcdb0d`). The doors, the calls, the entry log, the stations and the home screens on three sizes: 680 passed; two recorded pictures of the intercom said "Door 1" and were recorded again after a look at them (`0090f5e8e`). The server files of the doors, the calls and the signed path: pass. |
| 9: rows 25 to 29 | `340cb8ecb` | build, types, lint, wire types, ratchets, inventory (2,230 routes), count forms: clean. Unit specs: 7,632 passed, none fell. The specs of the tabs (37): pass. Bills, meters, customers, notifications, doors and the files that every gate runs, on the server: pass, but one: a store of row 22 was not in the list of what a test resets (`95c43e8f1`). Bills, meters, turnovers and mail on the screen: 367 passed. |
| 10: rows 30 to 32 | `0090f5e8e` | build, types, lint, wire types, ratchets, inventory (2,230 routes), count forms: clean. The customers and the intercom on three sizes: 92 passed. The server files of row 32: one fell, the test that counts the sentences of a turnover card; there are eight since row 32 (`615657ab4`). The recorded pictures: half of them ran, 301 passed; eight showed "Door N" where the screen says "Lock N" since row 24. The three files were recorded again and then ran against the new pictures: 43 passed; twelve pictures changed, only in that name. On a phone the longer word cuts the end of one line of the entry log ("Main gate, Lock 1, ca…"). The other half: 322 passed, none fell. |
| 11: rows 33 to 40 | `8f565f55d` (rows 33 to 35), `65407ed50` (all), `19f1808cc` and `db304a781` for what was corrected | build, types, lint, wire types, ratchets, inventory (2,230 routes), count forms: clean. Unit specs: 7,650 passed, 3 fell: two tests of row 40 (`0bf140cbb`), and the start-up without a connection, which passed twice afterwards. The specs of the tabs (37): pass. Meters, bills, water, turnovers, customers and mail on the server: pass, but three tests of the water of row 39 (`19f1808cc`, above) and two of the card of a turnover (`615657ab4`, `5804b42eb`). On the screen: 739 passed, 3 fell: the demo of a jump that is taken off, on two sizes, and a line of an address that was counted on a phone (`8db287876`). All of these ran again: pass |
| 12: rows 41 to 43 and the later heads of rows 1 to 40 | `db304a781`, `b02929d42`, `d01269181`, `36b7b0ebc` | build, types, lint, wire types, ratchets, inventory (2,230 routes), count forms: clean. The specs of the tabs (37): pass. The customers on ten files: 263 passed. Water, notifications, the wizard and the bills on the screen: 184 passed. The meters on three sizes: 118 passed, 2 fell: a test of row 34 replaced a meter without its first reading, which row 28 asks for (`36b7b0ebc`); it ran again: pass. The hour of a turnover on the server, with the payment details on the paper: 80 passed, none skipped. **Every recorded picture:** the pixel specs and the layout audits 676 passed, the visual matrix 75, the pages of an update and of the lobby 130. No picture differs. 2 fell on time, on a server under load: a drawer that took more than a minute, and a home screen that had no colours yet after five seconds. Both files again, three times each test: 83 passed, and the same wait of five seconds fell once, in the first tests of the run. It is in `GATE-FLAKES-2640.md` from before; 2.80 does not change when the home screen gets its colours |
| 13: the last head of row 19 | `aef8844e6` | lint of 432 files, types, build: clean. The wizard and the window of a turnover on three sizes, and the card of a meter: 44 passed, 88 skipped (one project) |
| 14: the last head of row 33 | `942932bcf` | types, build, wire types, ratchets, inventory (2,230 routes), count forms: clean. On the server: the bills 879 passed, the meters, water, turnovers and the bills of the residents 2,319, and the tests that scan the code 1,961; none fell. On the screen: 52 passed. Unit specs: 40 passed |
| 15: row 44 | `5dcec48c6` | The bills, the payments and the gate of the residents: 423 passed. The turnovers: 279 passed. Unit specs: 10 passed. `gate_payments.py` had two functions of one name after the merge, an import and its own; the import was taken out, and nothing else changes. The short checks before the gate run on the head of the release |

`evidence-shift-handover-2640` ("history") and `evidence-announceb-295` ("the screens card") were run turn by turn on the interface of 2.79.0 and on the one of the train, on a busy server: 10 and 16 of 110 runs
fell on 2.79.0, 6 and 20 of 110 on the train. The first counts requests before the second one was sent; it waits for it now (`9f866156b`: 45 of 45 on the three sizes, and the whole file). The second chooses a room and at once a media screen, and the answer of the first
choice was not back yet: the page saves the second one with the list from before it. No row of the train changes that page; it is reported to the release lead and is not corrected here.

What fell in group 2, and is not in the code of its rows:

* `test_wiskey_m12_s3_maintenance` (a wait of 3 seconds for a lock, load 35 to 43): the whole file passed three times afterwards. Nothing of WisKey is changed by the train.
* `customer-card-on-2780`, two tests that wait 5 seconds for a page of the development server, at the same load: 36 of 36 passed in three rounds afterwards.
* `evidence-tenants-structure-2690` ("keeps its area", phone): the second save was not sent in 5 seconds. The screen, the mock and the test are those of 2.79.0. It ran again on its own, eight rounds on two sizes: 16 of 16 passed.
* `evidence-announce-target-2790`, which fell once on the branch of ANNOUNCE-CARD-SAVE-2800 on the page of the stations: 150 of 150 passed in five rounds on two sizes.
* `evidence-customer-card-today-2780` (phone, three looks) presses a step by the name it had before 2.79.0. It runs only when pictures are taken, so no gate saw it. The test is corrected with group 3.
* `test_whats_new_2640::test_every_bundled_section_parses_within_the_caps` asks that the first section of the changelog is the version of the code. It falls until the version is raised to 2.80.0 at the cut.

What fell in group 3: the list of the roles on the card of the door grants, and the list of the tests that every gate runs, did not know the new role and its test; both know them now (`f4cff9fe8`). `unit-arx-resilience-2540`
(a wait of 5 seconds for the sign-in form) fell once and passed 42 of 42 afterwards. One test of `test_wiskey_wa_queue_2400` could not start in its time and passed when the file ran again.

What fell in group 4: `test_count_forms_2660` named three texts of row 13; one said "1 telephones" where a building allows one phone in a unit, and is corrected, and two are verbs after a name, listed as such (`85ae0d150`).
The rest are waits, at a load of 20 to 40, and passed when their files ran again on `cfa39b5f0`: six unit specs in four files the group does not touch (79 of 79), and four browser tests in `customer-turnover-2780`, `customer-card-on-2780`
and `evidence-tenants-privacy-2690` (203 passed on desktop and phone).

What fell in group 6, and why:

* `test_meters_ratio_2790` ("every bill the same to the letter"): the meters of a bill are in counting order since row 20. The test asks for that order and the recorded page has the two meters in it; the numbers of the recorded
  bills were not touched (`26cd99dc7`).
* `test_intercom` (an opening that is refused is written in the log): row 24, corrected on its branch (`84270c4ce`) before it boarded.
* `customer-figures-2800`: eight tests on the development server, in the minutes in which the nightly run installed the shared `node_modules` again. It passed on `5abd46cbc` with group 7. No browser runs from the sources in the
  first five minutes of the nightly run.
* `evidence-tenants-inbox-2690`, `evidence-door-automation` and `home-v3-p1` fell at a load of 40 and passed when they ran again.

What fell in groups 8 to 10 and is not in the code of a row: `test_turnover_card_2800` ("a telephone of a hidden building") compared two statements that carry the second of the clock (`5804b42eb`), and
`pixel-time-correct-2540` (phone, dark) waited 5 seconds for the home screen at a load of 30; it runs again with the pictures.

`test_page_access_sweep_2770` (an open event socket closes within ten seconds) took 10.2 seconds once, on the trial merge `898383a79` beside eleven other jobs; the whole file passed on `5abd46cbc`.

## 1. The order

The row that boards later adapts itself. Every row first merges the train as it is then, on its own branch, runs its tests there, and only then boards.

| # | Row | Head read | At its step |
|---|---|---|---|
| 1 | SMALL-FINDINGS-2800 | `8ebd2beec` | clean |
| 2 | NAV-SHIFT-FONT-2800 | `67e37342d` | clean |
| 3 | TENANT-COUNT-2800 | `62c4cb5a2`; read by somebody else, no blocker | in the train. `frontend/tests/customer-card-residents-mock.ts`: what the role may see (`keeps`) with the counts of the floors |
| 4 | HISTORY-DELETE-2800 | `04730dba2`; moved to 2.81 by the release lead on 24 December | `db.py`. It changes how a database is locked, and was not measured on its last head |
| 5 | METERS-RATIO-2790, migration 0266 | `2b901cd75`; approved | in the train, clean |
| 6 | BILL-SAME-DAYS-WARN-2800 | `acf08af9c` | 7 files |
| 7 | BILL-CORRECT-CUSTOMER-2800, as a small branch of its own: `pilot/BILL-CORRECT-CUSTOMER-2800-ONLY` | `074a0f5c2` | in the train, with 8b |
| 8 | BILL-DRAFT-CLEANUP-2800 | `23d9bd5d0` | in the train, with 8b |
| 8b | BILL-CORRECT-CUSTOMER-2800, the rest of it: `pilot/BILL-CORRECT-CUSTOMER-2800-DETAILS` | `f29619916`; approved | in the train; it holds 7 and 8. Only `API_INVENTORY.md`, made again |
| 9 | RESIDENT-BILLS-PHONE-OK-2800, which holds all of RESIDENT-BILLS-2790 (`eac27cd30`), and RESIDENT-BILLS-UI-2800 with it | `2db1da498`, `0b071dc97`; approved | in the train. `API_INVENTORY.md`, made again, and the three files of its pair with 5 in section 2 |
| 10 | CUSTOMER-ROLE-2800 | `f96c4047f`; approved | in the train. The files of its pairs in section 2, and three decisions on the merged tree: see 4 |
| free | DOOR-NAMES-AND-STALE-2800 | `b4bf21db4`; approved | in the train. The word "lock N" stands on more screens, so the recorded pictures of the entry events, the weekly schedules, the entry check and the settings of a door are made again on the runner before the full gate |

Why this order:

* METER-ORACLE-2790 is in 2.79 already, so every row that touches the counting is measured by it on its own branch.
* BILL-CORRECT-CUSTOMER-2800 before the bills of the residents: they show a bill to the customer that it names.
* 7, 8 and 8b in this order, as the release lead set it: 8b stands on both and brings them with it. All three were run and read by somebody else. When 5 and 6 are not green by 24 December, 10:00, they board before
  them, and 5 and 6 adapt themselves.
* METERS-RATIO-2790 before the other bill rows. It changes the most shared files (35 of the server and of the meter screens), it is the only one with a migration, and its branch holds the train already.
  Boarding last it would conflict in about twice as many files (9 were counted).
* BILL-SAME-DAYS-WARN-2800 before the bills of the residents: the reverse is no harder for git (one file between the two), and what is said before a bill is issued has to be there before residents see bills.
* CUSTOMER-ROLE-2800 last of these: it asks at every route, so it has to see the routes of the rows before it.

After them, each on a head that holds what it stands on:

| Row | After | Why |
|---|---|---|
| BILLS-PAGE-ACCESS-2800, CUSTOMER-RESTORE-CONTACT-2800 | 9, 10 | the same routes and the same permissions. RESTORE-ERASED-2790 meets the second one; it is in 2.79 (`72d496e0f`) |
| BILL-ADDRESS-APPROVAL-2800 (waits for the owner) | 10 | needs the permission of the bills |
| The screen of the office for a new number (RESIDENT-BILLS-PHONE-OK-2800) | 9 | in the train: its server part with 9, and the screen at `81a528f92` |
| ANNOUNCE-CARD-SAVE-2800 (`bb0137e78`; approved) | any | in the train, clean. The maps of the source of a published version are not replaced by a build of a branch any more |
| CAMERA-DENY-SESSIONS-2800 | any | stands on 2.79 only |
| BILL-PAPER-WATER-2800, for the staff (`pilot/BILL-PAPER-WATER-2800-STAFF`, `4324adde3`; approved) | 9 | in the train. `API_INVENTORY.md`, made again, and the imports of `screens/water/page-bills.ts`: `ApiError` of this row with both imports of the residents' bills |
| PAY-DETAILS-CONFIRM-2800 and BILL-PAPER-HOW-TO-PAY-2800 (`3a300aed3`, which holds both; approved). With them all of BILL-HOW-TO-PAY-2800 is in | 9 | in the train. `bill_ledger.py` and `bill_pdf_model.py`: both sides. `routers/energy_billing.py`: the imports of the train, without `how_to_pay`, whose row in the log is written by `energy_notify.pay_details_saved` now. `wkwater-mocks.ts`: the answers of the PDF stay, and the bill in them takes `opts.pay`. `wire-consumption.ts`: made again. Two rows brought the same English key (`'עכשיו'`), and git kept both: one is left. The Hebrew kept on purpose goes from 1005 to 1012, for the printed bill |
| BILL-JUMP-HOLD-2800, then BILL-JUMP-REMOVE-2800 | 6 | what is said before a bill is issued, and the automatic bill that stays a draft (`auto_held`), are there |
| METER-LEVEL-MEMORY-2800, METER-CLOCK-JUMP-2800, METERS-DIRTY-DATA-2800, METER-BELL-DEFAULT-2800 | 5 | the counter and the store of the readings |
| METER-REPLACE-START-2800 | 5 | `routers/energy_meters.py`, `routers/water.py`, `energy_calibration.py` and both `meter-card.ts`, all of them changed by 5 |
| METER-TOTALS-CHOICE-2800 | 5 | the totals and their demo data |
| TURNOVER-HOUR-AND-CARD-2800 (`9ed5818ee`; approved) | 5 to 10, and the rows of its table in section 2 | in the train, on `38fd56f7c`, which it had merged itself: no conflict. Migration 0267 |
| CUSTOMER-SEPARATE-DETAILS-2800 | 7, 8, 8b, 10 | the card |
| HISTORY-SIZE-2800 | 4 | see 3 |
| PRE-UPGRADE-COPY-2800 (`d8c82bf63`) | any | `services/backup.py` is changed by 5 too; `d8c82bf63` and 5 (`66b62d2e3`) merge without a conflict in either order, so it boards before 5 |
| EMPTY-DAYS-SUM-2800 (`43cc297cb`; approved, in the train) | 7, 8, 8b, 10 | the customer's card. It holds the corrections of A11Y-EXTREME-2800 for the card of a large customer. No migration. One file conflicts, already with 2.79 (section 2) |
| MAIL-BY-PERSON-2800 | any | no branch to read yet |

## 2. The conflicts and how each is solved

### Against 2.79

| Row that adapts | File | What to keep |
|---|---|---|
| TENANT-COUNT-2800 | `frontend/src/tenants/tenants-structure.ts`, `routers/tenants_structure.py`, `services/tenants/structure.py` | the types of the units (`default_type`, `fallback_type`, `_unit_view(u, namer)`, `_placed`) and, in the same places, `cards` of a floor and `total` counted once |
| HISTORY-DELETE-2800 | `db.py`, the opening of a connection | the `try` that closes a damaged file, with `wal_autocheckpoint` for the pool inside it |
| METERS-RATIO-2790 | `db.py`, `GUARDED_MIGRATIONS` | `"0264", "0265", "0266"`, all three |
| | `routers/water.py`, two places | the one reading of all counters (`_used`, `store.reading`) of CUSTOMERS-SPEED-2790, with `_placed` and `_place_text` beside it. **Taking the text of this row whole breaks the file:** `_consumption()` is then called with 7 arguments and takes 4 |
| | `services/bill_pdf_html.py` | `typed(m.name)` of BILL-PAPER-2790, with `under(ratio_text(..))` and `on_meter(..)` |
| | `services/energy_billing.py`, two places | both imports, and both conditions: `not w.uncounted and not ratio_changed` |
| | `frontend/tests/electricity-mocks.ts` | both additions |
| BILL-SAME-DAYS-WARN-2800 | `i18n/lang/en/i18n/msg/electricity.ts` | both additions |
| RESIDENT-BILLS-2790 (`4021a7980`) | `services/backup.py`, `services/tenants/backup_lists.py` | both: `forget_again` and `leave_out_erased` of RESTORE-ERASED-2790, with `marked_now` / `marked` of `after_restore`. A resident who was erased stays out also with the marks |
| EMPTY-DAYS-SUM-2800 | `customer-card/turnover-dialog.ts`, the line of the dialog in `render` | `.locked=${this.locked}` of 2.79, and on the stage `@pointerdown=${this.onPress} @keydown=${this.onUseKey}` of this row |
| RESIDENT-BILLS-2790 | `services/bill_pdf_html.py` | `class='r'`, `typed`, `num(..)` of BILL-PAPER-2790, with `s.qty(..)` and `s.unit` |

### Between two rows of 2.80

| Pair | Adapts | Files | What to keep |
|---|---|---|---|
| METERS-RATIO-2790, BILL-SAME-DAYS-WARN-2800 | the second | `api/electricity-billing.ts`, `msg/api-electricity.ts`, `tests/electricity-ui.ts`, `tests/wkwater-mocks.ts`, `GUARDED_MIGRATIONS` in `db.py` | both additions; the list of migrations of the train |
| METERS-RATIO-2790, RESIDENT-BILLS-2790 / -UI-2800 | the second | `bill_pdf_engine.py`, `bill_pdf_html.py`, `energy_billing.py` | the lines of the ratio (`start_face`, `end_face`), with the quantity and the unit of the bill (`s.qty(..)`, `s.unit`) in place of `kwh(..)`; both imports |
| BILL-SAME-DAYS-WARN-2800, RESIDENT-BILLS-UI-2800 | the second | `screens/water/page-bills.ts` | one line, `EVENT_KEY`: `issue_confirmed`, `auto_held`, `readings_unchecked` and `resident_reported`, `resident_report_declined` |

| BILL-SAME-DAYS-WARN-2800 (`87155de2c`), BILL-DRAFT-CLEANUP-2800 | the second | the `from .. import` lines of `bill_ledger.py`, `water_billing.py`, `routers/energy_billing.py`, `routers/water_billing.py` | all the names: `before_issue`, `bill_readings` and `bill_gaps` |
| BILL-DRAFT-CLEANUP-2800, RESIDENT-BILLS-2790 / -UI-2800 (`4021a7980`, `b5c93cdfc`) | the second | the import line of `routers/energy_billing.py`; the same with 8b | all the names: `bill_gaps`, `how_to_pay`, and `bill_ledger as bl` of 8b |
| BILL-SAME-DAYS-WARN-2800 (`f90b4467b`), 8b | the second | the import lines of the pair with 8, and `api/electricity-billing-mock.ts`, `electricity/elec-bill-page.ts`, `tests/wkwater-mocks.ts` | both: `waits_for` with `aboutCustomer(b)`; the box of `waits_for` and then `billCustomerNotes(b)`; the answer of `before-issue`, and `waiting(..)` around the draft with `opts.draft` |
| 8b, CUSTOMER-ROLE-2800 (`9c6764a91`) | the second | one place in `routers/energy_billing.py` and one in `routers/water_billing.py`; the import lines of `services/customer_turnover.py` | both lines, in this order: `rights.on_draft(..)`, then `acc = bl.owned(..)`. **The check of the right must not be lost here:** the tests of the role run after this merge |
| BILL-PAPER-WATER-2800 (`4324adde3`), CUSTOMER-ROLE-2800 | the second | `bill_pdf` in `routers/water_billing.py` | the body of the water row, with `Depends(_issuing)` of the role and not `_bills`: the file of a bill is for whoever may issue it. Conflicts also in `page_routes.json`, `routers/energy_billing.py`, `services/customer_restore.py`, `services/customer_turnover.py` and `frontend/src/api/backup.ts` |
| BILL-DRAFT-CLEANUP-2800, CUSTOMER-ROLE-2800 (`bc190bedf`) | the second | the import lines of `services/customer_turnover.py` | `bill_gaps`, and `customer_rights` in place of `require` if nothing uses `require` any more |
| CUSTOMER-ROLE-2800, CUSTOMER-RESTORE-ACCESS-2800 (`68ad3ca40`; for 2.81, see section 4) | the second | `services/customers.py` (`view` and the imports), the import lines of `services/backup.py` and `routers/tenants_privacy.py`, `msg/customer-card.ts` | in `view`: `all(reach.keeps(x["building_id"]) ...)` of the role, with `head = _head(reach, c)` and `left_over` of the other row; taking its side whole takes the separation away from the role. Everywhere else both sides. The wire types are made again. As tried by its reviewer on `d39bbc598` |

Every other pair of the rows of the first table merges without a conflict, as read at 10:24.

### TURNOVER-HOUR-AND-CARD-2800 with the rows before it

Read on 2026-12-23 at 17:50, on `d3a44b11d`. It holds 7, 8, 8b and 2.79 (`8ffb75ce7`), where nothing is left to solve. The rows below were merged with it, one after the other, in a tree that is not pushed,
and the tests of section 4 ran there. This row adapts in all of them.

| Row | Files | What to keep |
|---|---|---|
| METERS-RATIO-2790 | `db.py` | both migrations in `GUARDED_MIGRATIONS`; this row takes the next free number (section 5) |
| | the imports of `routers/energy_meters.py` and `services/energy_billing.py` | all the names: `account_span`, `billing`; `QUARTER_S`, `Anchor`, `between`, `meter_ratio as mr` |
| | `services/energy_provider.py`, `consumption_many` | `store.reading(.., interval_floor=floor, split=..)`, and `_calibrated_by(read, m, a, b, floor)` |
| | `services/energy_consumption.py` | `closing_on` of this row reads through `closing_at` of the other one, and the closing `Anchor` keeps the instant that was read (`read_at`) for `face_of`, so that the last number of the old meter is not said with the ratio of the new one |
| RESIDENT-BILLS-PHONE-OK-2800 (`2db1da498`) | `services/bill_pdf_model.py`, and `API_INVENTORY.md`, which is made again | `start_time`, `end_time` and `water` |
| CUSTOMER-ROLE-2800 | the recalculation in both billing routers | `rights.on_draft(..)`, then `acc = bl.owned(..)` |
| | `services/customer_doors.py` | `units_of(..)` of this row with `reach.registers(..)` of the other one |
| BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800, BILL-JUMP-REMOVE-2800 | `compute` of both utilities | both arguments, `until` and `removals`; `compute_tou` takes `caps` and then `removals` |
| | `energy_consumption.meter_window` | `measured(a, b, between(..) if the edge is an hour else c)` |
| | `services/customer_turnover.py`, two places | `view["final"]` with `_billed(..)`, and after it `final_waits` of the other row |
| | `customer-card/turnover-logic.ts` | `opens` for `draft_waits` and for `final_waits` |
| | `api/electricity-billing-mock.ts`, `electricity/elec-bill-page.ts`, `tests/wkwater-mocks.ts` | as in the pair with 8b above |
| A11Y-EXTREME-2800, the part EMPTY-DAYS-SUM-2800 | `customer-card/turnover-dialog.ts`, `turnover-logic.ts`, `turnover-styles.ts` | `line(..)` of this row with its hours, and `counted: this.used(v)` of the other one; `onPress` and `onUseKey` on the window |

### Generated files

`GUIDE_ALL_HE.html`, `frontend/src/api/generated/wire-*.ts`, `contracts/API_INVENTORY.md`, STATUS, TRACEABILITY and PROJECT_BOARD are never merged by hand. They are made again after each merge, also after a clean one:
with BILL-DRAFT-CLEANUP-2800 the merged `API_INVENTORY.md` said 2,214 routes and the tree has 2,215 (reported by its author). The same holds for `wire-consumption.ts` (`scripts/gen_wire_types.py`) and for
`bill_ledger_b_sql_golden.json` (`SW_BILL_LEDGER_GOLDEN_WRITE=1` on `test_bill_ledger_lifecycle_b.py`).

## 3. Branches that are not merged as they are

* **HISTORY-SIZE-2800** (`96c2ef967`) stands on an old state of the train and carries the parts that left 2.79: 12 files conflict. It is cut again from the train, after HISTORY-DELETE-2800, with only what is
  still wanted.
* **RESIDENT-BILLS water draft** (`c8bcd1ef5`): RESIDENT-BILLS-2790 took its place.
* **METERS-DIRTY-DATA-2800** has no commit. Its worktree stands at `eb3c6aa06`, where the reporting time of a meter is still 0266. It merges the train before its first commit.
* **VIRTUAL-METER-2810** is not in 2.80: it was approved for 2.81 only. Its row in the registry was VIRTUAL-METER-2800 and has the new name now.
* **For 2.81**, registered as BACKLOG: CUSTOMER-RESTORE-ACCESS-2800, METER-UNIT-FLIP-2810, CUSTOMER-CARD-RESIDENT-VIEW-2810, METERS-RATIO-REST-2810
  and CUSTOMER-ROLE-MIXED-RIGHTS-2810 (the button of a turnover for whoever holds a mix of permissions).

## 4. What git does not say

* **What the branches brought from other rows.** Before a merge the commits of the branch are listed by the row their subject names (`brings.py`, beside `board_2800.py`), and what has no approval of its own is marked. The four
  groups were read this way on 24 December. One thing was found: the branch of CUSTOMER-ROLE-2800 holds the first four commits of CUSTOMER-RESTORE-ACCESS-2800. `a843bc1e7` (CUSTOMER-RESTORE-CONTACT-2800) and `569038654`
  (BILLS-PAGE-ACCESS-2800) have no open finding. `6eee110fc` and `b2fb482b6` (CUSTOMER-ERASE-FORMER-2800) had no
  approval, their review is open, and they were taken out in `29696372c` by the rule of the release lead. **The row is for 2.81** (the release lead,
  24 December): on the merged tree two ways to take "receives bills" off after a restore meet, and they have to become one. The commit `29696372c` stays in 2.80.
  **When it boards:** git holds the two commits as merged, so a merge of the branch does not bring them back. First `git revert 29696372c`, and then the merge; the files of the row
  are compared with the head that was approved. Then `customer_left_over.somebody_has` runs beside TURNOVER-HOUR-AND-CARD-2800: who lives in a place is asked by the hour (`customers.NOT_OVER` with `today_now`), and git does not mark it.
* **The test that compares every bill letter by letter** stops when METERS-RATIO-2790 and BILL-SAME-DAYS-WARN-2800 are together: it has two accounts on one meter, and such a bill now asks for a confirmation. The second of
  the two adapts the test, and no amount changes.
* **CUSTOMER-ROLE-2800 on the merged tree.** Its test asks for a decision on every route, also on those of the rows before it. The six new ones are closed to the role: `days-without-bill` (electricity and water, POST and
  DELETE), and `GET` and `POST` of the ratio of a meter. The screen follows the permission and not the name of the role: "no bill is needed for these days" and its undo are shown to whoever holds the permission of the
  bills itself for the whole installation (`settles`), and "prepare a draft" stays for the role. Why days stay without a bill is read by whoever sees the bills, in the electricity as in the water. A bill that is
  not a draft is not changed by the role: `test_a_bill_that_went_out_is_not_changed_by_the_role`. Two tests of `test_resident_bills_office_2790.py` follow both rules of a restore that merges: a person who was
  taken off the customer stays off, and is counted there and not under the marks. The next row that adds a route:
  The rule: to look follows the permission of the bills; to write is only for whoever may write bills; the ratio of a meter is only for whoever manages meters. A route that the rule does not fit is asked about.
* **After the bills of the residents board (row 9), these run again on the merged tree,** because they ran on an earlier commit: the turnover, the bills, water, the paper bill and the file of the bill, and the
  security matrix of the residents.
* **The bills of the residents with CUSTOMER-ROLE-2800.** The check of the role's permission comes first. The role may mark "receives bills" on a card, and may not confirm a new number.
* **The bills of the residents are off by default** on an installation, and only the system administrator turns them on. The changelog of 2.80 says so. They are opened to residents only after the full gate and
  a round in the lab.
* **TURNOVER-HOUR-AND-CARD-2800 without 0266 in the tree** falls in three tests that ask for numbers without a gap. With METERS-RATIO-2790 they pass, as its author says.
* **`frontend/src/api/electricity-billing.ts` and its mock** are changed by METERS-RATIO-2790, BILL-SAME-DAYS-WARN-2800, RESIDENT-BILLS-UI-2800 and CUSTOMER-ROLE-2800. The types are checked after each merge.
* **CUSTOMER-ROLE-2800 is clean only because its change is not committed.** Its worktree changes the access files of electricity and water, the account pages, `shell/nav.ts`, `tenants-residents.ts` and the
  customer card. It will meet NAV-SHIFT-FONT-2800, TENANT-COUNT-2800, BILL-SAME-DAYS-WARN-2800 and RESIDENT-BILLS-UI-2800. It merges the train before it goes on.
* **A jump of a meter is said in two places:** in a note on the bill (METER-FALSE-READING-2790) and before the bill is issued (BILL-SAME-DAYS-WARN-2800). Both have to name the same day and the same quantity.
  They read the same readings; a test that holds both together was not found in the two branches' documents.
* **A day that a turnover split at an hour is on two bills** (TURNOVER-HOUR-AND-CARD-2800 with BILL-SAME-DAYS-WARN-2800). `services/bill_same_days.py` compares days, so without a change every first bill
  after such a turnover asks about "days that were billed", and an automatic one stays a draft. It has to compare the hours too: `period.from_time` and `period.to_time` of the snapshot.
  Test: `test_turnover_hour_beside_2800.py`, `test_a_day_that_was_split_is_not_billed_twice` and `test_somebody_who_shares_the_meter_meets_only_one_of_them_at_a_time`.
* **Whoever keeps the customers registers no new resident by a turnover** (TURNOVER-HOUR-AND-CARD-2800 with CUSTOMER-ROLE-2800). The rule is in `services/turnover_card.py` already: a new card needs
  `tenants.manage` in the building. It must stay there when the role is merged.
  Test: `test_turnover_hour_beside_2800.py`, `test_whoever_keeps_the_customers_registers_no_resident_by_a_turnover`.
* **The meter and the customer change on one day** (TURNOVER-HOUR-AND-CARD-2800 with METERS-RATIO-2790). Each cuts the day by its own rule. The second of the two boards only with this test green:
  `test_meter_and_customer_same_day_2800.py`. Inside one quarter of an hour the split is by the time, and both bills say that it is an estimate.
* **These tests are in the branch of TURNOVER-HOUR-AND-CARD-2800** with `test_resident_bills_hour_2800.py`. Each is skipped while its other row is not in the tree. In the train with all the rows
  **none of them may be skipped**: a skip there means that a row was lost.
* **Recorded answers:** BILL-NUMBER-RESTORE-2790 wrote two statement traces again (`bill_ledger_sql_golden.json`, `bill_ledger_b_sql_golden.json`). A row of the bills that wrote them from an older head
  writes them again after it merges the train.
* **`test_count_forms_2660.py`** fails in one case also without rows 8 and 8b, as their author says: on four texts of other rows. The release lead checks it on the head of 2.79.
* A search for names defined twice, calls with other arguments than the function takes, and texts with one key twice, over the tree of the whole order, found nothing but the `_consumption()` above. It ran on
  the heads of 10:24.

* **Tests that fall only when two rows are together.** `pilot/TRIAL-GATE-2800` has what they need in `9b06d4d39`, in tests only: `test_bill_hours_2800` when METER-REPLACE-START-2800 boards (a replacement is asked for the first reading of the new meter);
  `test_bill_jump_hour_2800` and `test_bill_note_and_question_2800` only when METER-LEVEL-MEMORY-2800 boards (a jump over fifty times the limit is not counted any more). `GUIDE_ALL_HE.html` is made again at the cut.

## 5. Migrations

2.79 ends at 0265 (0263 the customers, 0264 the unit types, 0265 the reporting time).

| Number | Row |
|---|---|
| 0266 | METERS-RATIO-2790 |
| 0267 | TURNOVER-HOUR-AND-CARD-2800 |
| 0268 | METER-LEVEL-MEMORY-2800 |

* The release lead gave these three numbers on 23 December. A row that boards takes its number in the file name, `GUARDED_MIGRATIONS` in `db.py`, the tests and its document.
* **A gap is skipped for ever on an installation.** When one of the three does not board, the numbers after it move down before the train is closed. A row with a migration that is not in the list takes the next free
  number when it boards.
* None of the other branches that were read has a migration. The rows that are not written yet were not asked.
* `energy.db` and the measurements have series of their own (`migrations_energy`, now E001; `migrations_measure`, now M001), with the same rule. METER-LEVEL-MEMORY-2800 may need E002; then
  `SCHEMA_VERSION` in `energy_store.py` rises with it, because the restore of a backup looks at it.

## 5a. Going back to 2.79.0

* **First way:** the add-on is restored from the backup that Home Assistant made before the upgrade. The version and the data come back together.
* **Without such a backup, the data first and the version after it:** while 2.80 still runs, the `auto-pre-upgrade` copy whose note is `before upgrade 2.79.0 -> 2.80.0` is restored with "Replace"; when the restore has ended,
  2.79.0 is installed. This whole order ran with a ratio that was corrected in 2.80 (ROLLBACK-ORDER-2800): twelve readings and three more after it, and every meter counted what was used.
* **The other order is not safe after the ratio of a meter was corrected.** 2.79 multiplies the whole counter with the ratio of today. Within minutes it takes the difference as consumption, and a restore that comes later brings
  the ratio back and leaves that consumption on the day. Only when 2.80 does not start at all is 2.79 installed first; the copy is then restored at once, and the day of a corrected meter is looked at before a bill is made.
* **Without a corrected ratio** 2.79 runs on the data of 2.80, and its bills are the same. A turnover with an hour counts as the whole day for both customers in a draft that is worked out there.
* Six starts of 2.80 that fail after the migrations push the copy of 2.79 out of the five that are kept (PRE-UPGRADE-COPY-KEEP-2810 closes this in 2.81). A manual backup is downloaded before the upgrade.
* Said in the CHANGELOG, in `docs/operations/PILOT_ROLLBACK_RUNBOOK_HE.md` (chapters 3 and 5), in the guide pages 60 and 83, in `smplwise_vms/DOCS.md`, and on the two screens that speak of it: the run of an update, and the page
  of the backups.

## 6. To check at the cut of the train

- [x] The heads of table 1 again (24 December): every branch is in the train to its last commit, but for a first draft of the water bill (`c8bcd1ef5`), which the row itself replaced. The rows that had no branch then are in, or go to 2.81
- [x] Every row ran on the merged tree of the train (the groups of section 0). Not every row merged the train on its own branch first; the merged tree is what counts
- [x] The migrations have no gap: 0266, 0267 and 0268 follow 0265 and stand in `GUARDED_MIGRATIONS`; `energy.db` stays at E001 and the measurements at M001
- [x] The generated files are made again: the inventory and the wire types do not change on `36b7b0ebc`, and the registry views are written after each change of the registry
- [x] The changelog of 2.80, in both languages, holds the lines that each change document gives for it (METERS-RATIO-2790 has them under "For the merge"), and says that the bills of the residents are off by default. Compared row by row on 24 December. UNIT-WINDOW-LEAK, FLAKY-WAITS and BILL-WHOLE-STORY are tests, and METER-SETTINGS-OLDEST changes no answer: they have no line
- [x] `GUIDE_ALL_HE.html` is made again (`037781bdf`): PRE-UPGRADE-COPY-2800 changed page 60 of the guide, and ROLLBACK-ORDER-2800 the pages 60 and 83
- [x] The three files of TURNOVER-HOUR-AND-CARD-2800 in section 4 ran on the train (`36b7b0ebc`), and no test in them was skipped

## 7. Lines for the release notes of 2.80

The rows in the train have their lines in `smplwise_vms/CHANGELOG.md`, in the section of 2.80.0 (DRAFT until the release). Here stand the lines of the rows that did not board yet, in both languages.

None now: TURNOVER-HOUR-AND-CARD-2800 was the last one.

## 8. The release gate and the publish (2026-12-24)

* **Run 1, full:** at `962b3f9180`, 24 December 10:20 to 14:00 UTC, 219 min: **FAIL**.
  requirements 1 pass; tsc 1 pass; build 1 pass; build_resident 1 pass; fe_static 4 pass; release_check 1 pass; preview 36115 pass, 1 fail, 2 flaky, 12350 skipped; dev 1304 pass, 188 skipped; fixture 322 pass, 2 fail, 173 skipped; visual 72 pass; pixel 536 pass, 6 fail, 89 skipped; addon_build 1 pass; backend 55906 pass, 2 fail, 39 skipped.
  11 failures in 6 places, all fixed in `01bb0be9e`:
  * fixture: `evidence-local-user-create-2438.spec.ts` (2): **a fault of the product.** The pickers of a user offered a site, a building or a floor for the role of the customers, and the server refused it. They offer the whole installation only, and the test reads the scopes of each role.
  * pixel: `evidence-wiskey-installer.spec.ts` (4) and `evidence-wiskey-live-validation-2390.spec.ts` (2): the pictures were from before DOOR-NAMES-AND-STALE-2800, which says "lock 1". Taken again.
  * preview: `meters-ratio-2790.spec.ts` (1): the bill of a meter with a ratio opens the billing harness, which only the dev server has. The test is now `meters-ratio-bill-2790.spec.ts`, a file of the dev server.
  * backend: `test_presence.py` (1): `customers_manager` is an add-on role, like the roles of the tenants, and has no `presence.report`. The test knows it now.
  * backend: `test_wall_rooms_2630.py` (1): `scripts/migration_downgrade_check.py` did not apply a guarded migration as the start-up does. It does now, and has a test of its own.
* **Run 2, targeted (`--after` run 1):** at `3970af4e3d` (`01bb0be9e` and the UI built from it), 24 December 14:51 to 15:12 UTC, 20 min: **PASS**. It ran what fell, what the fix touches and the core, not the whole gate again.
  requirements 1 pass; tsc 1 pass; build 1 pass; build_resident 1 pass; fe_static 4 pass; release_check 1 pass; preview 3856 pass, 1092 skipped; dev 22 pass, 4 skipped; fixture 11 pass; visual 72 pass; pixel 25 pass, 1 skipped; addon_build 1 pass; backend 5990 pass, 12 skipped.
* Tested on invented data only. Nothing was installed at a site.
