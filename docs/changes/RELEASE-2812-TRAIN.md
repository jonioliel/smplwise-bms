# RELEASE-2812-TRAIN - the train of 2.81.2

The electricity diagram with every meter at once, and the small rows that were ready with it. Branch `pilot/TRAIN-2812`, on 2.81.1 (`v2.81.1`, `46ba27fab8`). No migration, no new package and no change of the bridge.
The commits were picked one by one from the branches of the rows (`assemble_2812.sh`), because those branches also stand on parts of other versions.

## 0. In the train

| # | Row | Commits |
|---|---|---|
<!-- in the train -->
| 1 | METERS-DIAGRAM-ALL-2830 | `c8b816f113`, `ac4bb95857`, `c93640f535`, `53aa734e1d`, `64c0d359a4`, `4465392780`, `4de6603b11`, `6a2dc31132`, `1bf7a958b4`, `db7cba982e`, `f7e9b8c5c7`, `afa25bd966`, `ce06961e3b`, `b54d5a3eac`, `4f82e75e96`, `9b26581102`, `e7ef089419`, `0846443871`, `845c60ee43`, `91fa207054`, `045fee10a6`, `a7b5ae42fc`, `d363d5d136`, `94933d9783`, `ce95d4a361`, `abc1f8be22`, `c70583a328`, `481f720964` |
| 2 | UNBILLED-CHANGE-2820 | `a75fafa41d`, `9755277c60`, `218427dd0b`, `f5db6f98b8`, `f57effa388`, `f05e1581d1` |
| 3 | FLOOR-FIT-PHONE-2810 | `b17fa62c39`, `c6fa9e010a`, `dcb666cfab`, `0b8d74ee69` |
| 4 | SEARCH-FILTER-COUNT-2810 | `a936413b26`, `b5a0decc5d`, `9b9d954bda`, `d770fbb00c`, `ec27178514` |
| 5 | RETRY-KEEPS-FOCUS-2820 | `96a3e4dcc1`, `e0a9d88f91`, `0467474f21`, `ca55e594e9`, `3ad16be1dc` |
| 6 | FORM-ERROR-SEEN-2820 | `e2bc7f2496`, `bfe2d055f9`, `d96b757de3`, `c08c78c1bc`, `59bbe13c38` |
| 7 | DANGER-NEGATION-2812 | `82d36ed4b2`, `f2ef5eea06`, `8d7b3e13b0`, `9d5a3f8203`, `9bf487a535`, `26d4cc96f9`, `b4a813b326` |
| 8 | INTAKE-CAP-URGENT-2812 | `7681ef7045`, `f1d8c481c3`, `d01fa9fc15`, `d1ca976a13` |
| 9 | METERS-TILE-CUT-2812 | `e02c9c8e15`, `e5db68787e`, `02030679d6`, `e164f00c39`, `d729455d77`, `4fcf8449d0`, `fd6ebb12af` |
<!-- end of the rows in the train -->

What each one is:

- METERS-DIAGRAM-ALL-2830: the electrical diagram with every meter at once
- UNBILLED-CHANGE-2820: what a correction really does to the bill that has hours missing
- FLOOR-FIT-PHONE-2810: two tests that could turn the gate red without a fault in the product
- SEARCH-FILTER-COUNT-2810: the badge of the filters key showed "-1"
- RETRY-KEEPS-FOCUS-2820: the keyboard stays on "try again" when a resident's card goes into pages for a moment
- FORM-ERROR-SEEN-2820: what the server answers to Save is on the screen
- DANGER-NEGATION-2812: "full of" is not "no"
- INTAKE-CAP-URGENT-2812: room for a message of danger
- METERS-TILE-CUT-2812: a number on a tile of meter control is never cut

## 1. The commits

- `c8b816f113` METERS-DIAGRAM-ALL-2830: what the whole tree needs of the server, before the code
- `ac4bb95857` METERS-DIAGRAM-ALL-2830: the electrical diagram with every meter at once
- `c93640f535` METERS-DIAGRAM-ALL-2830: a tree with no board at all is drawn, sizes in tokens, a test that asked for one alert of two
- `53aa734e1d` METERS-DIAGRAM-ALL-2830: the rows of the meters are read together, a folded board says how many are under it, the arrows stay in their row
- `64c0d359a4` METERS-DIAGRAM-ALL-2830: a low screen: 118 meters on one page, and never an empty place
- `4465392780` METERS-DIAGRAM-ALL-2830: what ran and what did not; pictures and a test of the low windows
- `4de6603b11` METERS-DIAGRAM-ALL-2830: the types check came before the last edits of two test files
- `6a2dc31132` METERS-DIAGRAM-ALL-2830: the whole tree is for facility managers alone, and every worked-out sum says so
- `1bf7a958b4` METERS-DIAGRAM-ALL-2830: no percent of an old number, and what the permission does and does not hide
- `db7cba982e` METERS-DIAGRAM-ALL-2830: an operator sees the whole tree; the limit is the page permission of meter control
- `f7e9b8c5c7` METERS-DIAGRAM-ALL-2830: a sum says when a part is missing, a paused meter counts alike in the alert, and no meter leaves the phone uncounted
- `afa25bd966` METERS-DIAGRAM-ALL-2830: the version is 2.81.2, and the table is of this code only
- `ce06961e3b` METERS-DIAGRAM-ALL-2830: the page tests wait for the phone at every phone size, and count every meter
- `b54d5a3eac` METERS-DIAGRAM-ALL-2830: an import nobody uses
- `4f82e75e96` METERS-DIAGRAM-ALL-2830: a tablet shows the tower on two pages, and the test turns to the board it asks about
- `9b26581102` METERS-DIAGRAM-ALL-2830: on a low phone the meters nobody placed stay beside an open board, and the page tests follow the frame of the application
- `e7ef089419` METERS-DIAGRAM-ALL-2830: the invented building answers without a window too, as the unit tests read it
- `0846443871` METERS-DIAGRAM-ALL-2830: a narrow board that does not report shows the sum of its meters, marked, and not only how many are measured
- `845c60ee43` METERS-DIAGRAM-ALL-2830: in Hebrew the unit of the small numbers stands after the number, as beside the large ones
- `91fa207054` METERS-DIAGRAM-ALL-2830: on a narrow board the mark of a sum is whole or a sign is in its place, never a part of a number
- `045fee10a6` METERS-DIAGRAM-ALL-2830: one rule for a narrow board and a folded one: a number, an hour or a mark is whole or is not there
- `a7b5ae42fc` METERS-DIAGRAM-ALL-2830: the time the sweep of the widths may take
- `d363d5d136` METERS-DIAGRAM-ALL-2830: the room in a board is counted by the root of the page, and a paused board that is narrow says so by a sign
- `94933d9783` METERS-DIAGRAM-ALL-2830: a sum that has no room gives its place to a sign by what is on the screen, the wide board keeps the meters to check, and the texts of the head are in the catalogue
- `ce95d4a361` METERS-DIAGRAM-ALL-2830: in a board of one line what is missing from the sum is said before the difference and the hour, and a paused word keeps its place before the percent
- `abc1f8be22` METERS-DIAGRAM-ALL-2830: what is written on a tile is a part of its name for a reader, and the count of the meters that are not placed yet reads right for every number
- `c70583a328` METERS-DIAGRAM-ALL-2830: the results of the tests on the last code
- `481f720964` METERS-DIAGRAM-ALL-2830: the results of the tests on the assembled 2.81.2
- `a75fafa41d` UNBILLED-CHANGE-2820: the hours nobody pays for say what a correction really does to the bill
- `9755277c60` UNBILLED-CHANGE-2820: at most two bills are told how a correction changes them, and then how many more
- `218427dd0b` UNBILLED-CHANGE-2820: the change counts what this draft takes off, opens the correction that is there, and never stops an issue
- `f5db6f98b8` UNBILLED-CHANGE-2820: a cut list tells one meter beside the bill, and the hand count of a removal
- `f57effa388` UNBILLED-CHANGE-2820: the checks of d44e10b14c
- `f05e1581d1` UNBILLED-CHANGE-2820: the checks in the tree of 2.81.2
- `b17fa62c39` FLOOR-FIT-PHONE-2810: the states of the floor step in one test for each size, not 24 loads in one
- `c6fa9e010a` FLOOR-FIT-PHONE-2810: the generation fence tests no longer depend on how fast the machine ends a transaction
- `dcb666cfab` FLOOR-FIT-PHONE-2810: the change, what ran on the test server, and what has not run yet
- `0b8d74ee69` FLOOR-FIT-PHONE-2810: the runs that waited for the server
- `a936413b26` SEARCH-FILTER-COUNT-2810: the badge of the filters key counts filters, not the search text (red)
- `b5a0decc5d` SEARCH-FILTER-COUNT-2810: the badge took the search text off a count that never held it
- `9b9d954bda` SEARCH-FILTER-COUNT-2810: the change, what ran on the test server, and what has not run yet
- `d770fbb00c` SEARCH-FILTER-COUNT-2810: the test types once the building is there, and measures the badge only
- `ec27178514` SEARCH-FILTER-COUNT-2810: the runs that waited for the server
- `96a3e4dcc1` RETRY-KEEPS-FOCUS-2820: the keyboard stays on "try again" when the resident's card is in pages for a moment
- `e0a9d88f91` RETRY-KEEPS-FOCUS-2820: a card that goes into pages opens the page of the line that has the keyboard
- `0467474f21` RETRY-KEEPS-FOCUS-2820: what ran
- `ca55e594e9` RETRY-KEEPS-FOCUS-2820: the test of a card without a new number waits for the application after a reload, and counts the reads of its own resident
- `3ad16be1dc` RETRY-KEEPS-FOCUS-2820: the unstable test and what ran on it
- `e2bc7f2496` FORM-ERROR-SEEN-2820: what the server answers to Save is on the screen, whole (NOT_RUN)
- `bfe2d055f9` FORM-ERROR-SEEN-2820: the refusal of a save is shown whole (NOT_RUN)
- `d96b757de3` FORM-ERROR-SEEN-2820: the water account of the test is the one the server sends
- `c08c78c1bc` FORM-ERROR-SEEN-2820: what ran on cf05f52917 for 2.81.2, and what did not
- `59bbe13c38` FORM-ERROR-SEEN-2820: the runs on the workstation and on the assembled tree of 2.81.2
- `82d36ed4b2` DANGER-NEGATION-2812: "full of smoke" is read as it is written; only "and", "that" and "with" come off a negation word
- `f2ef5eea06` DANGER-NEGATION-2812: more sentences: a corridor, a room that filled, "with no fire"
- `8d7b3e13b0` DANGER-NEGATION-2812: the difference from 2.82 is intended
- `9d5a3f8203` DANGER-NEGATION-2812: a negation does not pass a comma, a full stop, a dash or a new line
- `9bf487a535` DANGER-NEGATION-2812: a message that joins a waiting request is read by itself as well
- `26d4cc96f9` DANGER-NEGATION-2812: the mark of the emergency services comes with the message that joins
- `b4a813b326` DANGER-NEGATION-2812: results
- `7681ef7045` INTAKE-CAP-URGENT-2812: a message of danger has room above the allowances, and one past its own bounds is counted in a notification
- `f1d8c481c3` INTAKE-CAP-URGENT-2812: the first danger of a number in an hour always has a place; the notification of the hour closes a day later
- `d01fa9fc15` INTAKE-CAP-URGENT-2812: a second WhatsApp message to one person may wait for its pace
- `d1ca976a13` INTAKE-CAP-URGENT-2812: results
- `e02c9c8e15` METERS-TILE-CUT-2812: a number on a tile of meter control is never cut
- `e5db68787e` METERS-TILE-CUT-2812: how many meters of a sum were counted stands beside its name
- `02030679d6` METERS-TILE-CUT-2812: what was wrong, what it does now, and what ran
- `e164f00c39` METERS-TILE-CUT-2812: the type of a box that may be the last one
- `d729455d77` METERS-TILE-CUT-2812: the types are clean
- `4fcf8449d0` METERS-TILE-CUT-2812: the unit that gives way to a long number leaves the tile whole
- `fd6ebb12af` METERS-TILE-CUT-2812: what failed on the test server, the mend and its runs

## 2. Where the rows meet

What `assemble_2812.sh` said on the trial: every row merges on the one before it without a conflict. What the rows touch together is run on the tree of the train and not only on their own branches.

## 3. The scope of the gate

- [x] the lead chose, 2026-12-25: full
- [x] a green full gate is what the standing approval of the owner is for

The first run (r1, `f54f31217`, 26.12 09:43) was stopped at 10:15. `unit-diagram-all-pages-2830` needs the development server and the gate gave it the build, where each of its tests waits five minutes. In `66791e8922` the header of that spec and of `unit-meters-tile-cut-2812` says what the gate reads, and on a build they are skipped at once (150 of 150). Only these two test files changed. The second run is a full one.

After a red full gate and a fix, `start_gate.sh after` runs what failed, what the fix touches and the core. A targeted gate runs what the engine selects for these files and the core. `prepare_2812.sh` adds all unit specs, the types and the scans.

## 4. 2.82 and 2.83

The same commits are on the branches of the rows. 2.82 gets them with `release/2812-all`, never a second time from the branches.

## 5. Before the cut

An open line stops the publish (`rel2812.py rows`).

- [x] 2.81.1 is published, and this branch stands on `v2.81.1`
- [x] every writer called the last head green and reviewed, and the tree has it. One line of style of METERS-TILE-CUT-2812 (`5adb297012`) came after its review; it was read at the assembly
- [x] the documents of the rows are pushed, with their verification filled in
- [x] the specs of the rows are green together on this tree, in three sizes: 26.12 on `d729455d77` and, after the one line of style in `overview.ts`, on `4fcf8449d0` (tiles and accessibility 34 passed; bills 170 passed, 10 skipped). Only documents changed since. The account screens ran on the development server, the others on the built interface. The short checks run again on the final tree before the gate
- [x] the count of the languages was run on this tree (new texts in Hebrew and in English), on `d729455d77`; no text of the interface changed since

## 8. The release gate and the publish (2026-12-26)

* **Run 1, full (`tr2812r1`), stopped with the owner's approval:** at `f54f31217b`, 07:43 to 08:15 UTC, 31 min. The three tests of `unit-diagram-all-pages-2830` that ran were red: they need the development server and were run on the build. The groups that did not finish count as not run.
* **Run 2, full (`tr2812r2`):** at `effe0b033b`, 08:22 to 12:26 UTC, 243 min: **FAIL, one test.**
  Server 57,174 passed; screens on the build 36,809; on the development server 1,466; on the fixture server 324; pictures 542 compared by pixels and 72 more. The 42 page tests of the electricity diagram and the 8 of the cut number ran on the development server, and none was skipped.
  Red: `test_turnover_seal_2790::test_a_draft_over_days_of_an_issued_bill_waits_for_nobody`, twice. The test had a fixed date, and from 09:00 UTC of this day it was less than 30 days away. It fails on the old commit on another computer too, and passes with the fix.
  Flaky: `test_tenants_structure_2690::test_a_merge_refused_for_a_shared_number_says_which_card_and_unit`. It looked for three digits, which may also be in a random id. It passed alone.
* **The fix, `aec24108cf`:** `test_turnover_seal_2790`, `test_customer_turnover_2780` (the same date in three more places) and `test_tenants_structure_2690`. No file of the product changed.
* **Run 3, follow-up (`tr2812r3`):** at `aec24108cf`, 12:44 to 13:00 UTC, 16 min: **PASS**.
  Server 5,928 passed in 212 files, screens on the build 1,113, on the development server 21, on the fixture server 1, and the static checks. No failure and nothing flaky. The pictures were not run again: no source of the screens changed since run 2.
  The three files as a whole: 32, 133 and 33 tests, all passed and none skipped.
* **The time:** the plan at the start of run 2 said about 330 min, over its limit of 300. It ended after 243, and nothing was cut.
* **What this version changes on the server:** the answer of meter control, the alert of a difference at a board, the reading of the meters together, what is said before a bill is issued, and the reading of a message of danger. No migration, no new package and no change of the bridge.
* **Not measured:** the electricity diagram was tested on invented towers only. No real site, and no real WhatsApp message.
* Nothing was installed at a site.
