# RELEASE-2850-TRAIN - the train of 2.85.0

Branch `pilot/TRAIN-2850`, on 2.83.1 (`e8ab9be4fa`). One migration, 0283. No new setting, no new package and no change of the bridge. Ten new routes: five of the upload of a backup in parts,
behind the permission of the backups, and five of the sub-areas of a floor. Plain merges only. The infrastructure work (BASE-IMAGE-2840) is not in this release; its version has no number yet.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | CALENDAR-REST-2850 | `8756dd7672` | `f552193b35` |
| 2 | REPORT-PAGE-PLACES-2850 | `2339ad3748`, `aafd56f202` | `ee17a2c557`, `a02be2fbd1` |
| 3 | ISSUE-DIALOG-EN-2850 | `6da102fc38` | `98eb91e9bf`, `fb34bc1cd3`, `0dbb927678` |
| 4 | SELECT-SELECTED-2850 | `1fd3110ecd` | `922e0a4429`, `981b9340a8` |
| 5 | BACKUP-UPLOAD-NAME-2850 | `ae4bb5c1fe` | `bbc4419e09` |
| 6 | ROLE-LISTS-2850 | `75989838ed` | `fc86853d97` |
| 7 | SIGN-OUT-WAIT-2850 | `a3a805754c` | `e0b829c3a4` |
| 8 | SEND-ONCE-2820 | `410af4cc7f`, `a3e6ef2ac3` | `6a59509eb3` |
| 9 | BACKUP-UPLOAD-PARTS-2850 | `9f3003c5ab` | `af91642026`, `45f27fa041`, `9f3003c5ab` |
| 10 | SELECT-SAVED-REST-2850 | `4c148a2b61`, `397981d73f` | `c2b09d2b25` |
| 11 | SELECT-REFUSED-2850 | `4c148a2b61`, `397981d73f` | `c2b09d2b25` |
| 12 | ALARM-USER-CLEAN-2850 | `4c148a2b61`, `397981d73f` | `c2b09d2b25` |
| 13 | CONTACT-COMPANY-2850 | `6f605de124`, `4c148a2b61` | `055f22f0ac` |
| 14 | SPEC-LANE-CHECK-2850 | `a5ddf441d3` | `8b2bc4086b` |
| 15 | FORM-LISTS-2850 | `b401fe0057` | `e50afdda2f` |
| 16 | FLOOR-LISTS-2850 | `d894df21d2` | `4dc16ccb75` |
| 17 | TESTS-YEAR-TURN-2850 | `b893369f92` | `ca51126c2f` |
| 18 | HOME-ONCE-2850 | `0bf5bccde0` | `841936a8e0` |
| 19 | FLOOR-MAP-UNITS-REST-2850 | `e8fa7cf1aa` | `e431cd6d4c` |
| 20 | FLOOR-MAP-UNIT-NUMBERS-2850 | `e8fa7cf1aa` | `e431cd6d4c` |
| 21 | HOME-BILL-PERIOD-2850 | `3e1b4602c9` | `8e5a02ee45` |
| 22 | CAMERAS-OFF-ZERO-2850 | `68cc40a5a3` | `58812faf1e` |
| 23 | INTAKE-LIST-2850 | `ad5e01adda` | `344a9203a7` |
| 24 | OPERATE-ONCE-2850 | `4a89fae8b2`, `7c13674352` | `b4a6706dc0`, `a129198aab` |
| 25 | LIST-RATCHET-2850 | `af417994dd` | `3c1c4257fe` |
| 26 | ALARM-SINCE-NOW-2850 | `a4f1a277fc` | `d7c8d44645` |
| 27 | PRESENCE-COUNT-2850 | `a608005235` | `8ea21c50b9` |
| 28 | UPDATE-SWITCH-RESTORE-2850 | `b317fb7e75` | `718292ceef` |
| 29 | BACKUP-SIGNIN-CHOICES-2850 | `b317fb7e75` | `718292ceef` |
| 30 | MAP-STATION-DOOR-2850 | `7c13674352` | `a129198aab` |
| 31 | FIRE-BAR-ON-TOP-2850 | `fd4efc2178` | `cdaa54b89e` |
| 32 | INTAKE-SAVE-LIMIT-2850 | `a6568f7d9b` | `b6a565e8c1` |
| 33 | AUTOMATIONS-WRITE-UNKNOWN-2850 | `782f5b92d1` | `d283e4914f` |
| 34 | STEP-UP-LOCAL-METHOD-2850 | `7634203027`, `42c2b82a62` | `5fea444a58`, `9c3f2de5e4` |
| 35 | CAMERA-BIG-CSP-2850 | `c558ceeebd` | `5030bd5edc` |
| 36 | CUSTOMER-NEW-SPEC-2850 | `6aef0853b5` | `0c45f07804` |
| 37 | BILLS-LIST-GUESS-2850 | `a0045013c3` | `d250bca650` |
| 38 | RESIDENT-CARD-LOW-PHONE-2850 | `5ff03f13ac` | `beaff6bb73` |
| 39 | REVIEW-FIXES-2850 | `980754f21d` | `434ee7c52e` |
| 40 | ALERT-TYPES-ROWS-2850 | `3d9760bf0b` | `cc2ca511b1` |
| 41 | SHIFT-AREA-SWITCH-2850 | `b2371d3452` | `2795fb7795` |
| 42 | RED-SPECS-2850 | `6bba83648e` | `f9f4087166` |
| 43 | REVIEW-FIXES-UI-2850 | `b098e44cb0` | `e9adbaf884` |
| 44 | NIGHTLY-SPECS-2850 | `fca0128fc6` | `7fc00214c6` |
| 45 | PAGER-TOUCH-2850 | `cd78006763` | `01ac9f9be5` |
| 46 | PICK-WHOLE-ROOM-2850 | `07a28c9034` | `457e81f771`, `7b25b63a63` |
| 47 | FLOOR-SUBAREAS-2850 | `4ae2b96596` | `918f5ccfa6` |
| 48 | RESTORE-ONE-MESSAGE-2850 | `59b9b8a663` | `6bc5f2ae39`, `59b9b8a663` |
<!-- end of the rows in the train -->

Rows that went out with 2.83.1 and stand under some of these: BACKUP-KEEPS-RULES-2850, DISARM-NOT-CURRENT-2850, EMERGENCY-NEVER-WAITS-2850, HA-CONNECT-HANG-2850, TESTS-SILENT-STALE-2850, UPGRADE-NOTICE-2850.

## 1. What each one is

- CALENDAR-REST-2850: "this and following" keeps the dates that were taken out of a series, the screens name the whole series when it is cancelled, and a series is compared on the dates that it holds
- REPORT-PAGE-PLACES-2850: the public report page reads the words of a report before its photo, a report of danger is taken also when every place is full, and a photo of a second try joins the report
- ISSUE-DIALOG-EN-2850: the dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water (`BILL-NO-PAY-DETAILS-2830.md`)
- SELECT-SELECTED-2850: the lists of 19 more files show the value that is saved, also after a save that was refused
- BACKUP-UPLOAD-NAME-2850: two backup files that are uploaded in the same second are both kept, and an upload counts the space that a backup beside it has still to take
- ROLE-LISTS-2850: a list whose options change shows the value of the form: who handles a shift event, and the place in the user forms
- SIGN-OUT-WAIT-2850: the page says "signing out" from the press, the wait is bounded, and the sign-in page says when the server did not confirm
- SEND-ONCE-2820: a notice, a message to a vendor, a note that is forwarded, an update or a link of a ticket and a message of a price request leave once when the same press comes again after a lost answer
- BACKUP-UPLOAD-PARTS-2850: a backup file of any size goes up in parts, with the progress on the page, and goes on after a cut
- SELECT-SAVED-REST-2850: the special days of the electricity, the presence places and the contact card show the value that is saved, also after a save that was refused
- SELECT-REFUSED-2850: the lists that save at once go back to the saved value when the save was not accepted
- ALARM-USER-CLEAN-2850: the alarm card of a user opens clean
- CONTACT-COMPANY-2850: the list of the contacts names the company of a person, and the manager of a department chooses one of the companies that he reads
- SPEC-LANE-CHECK-2850: a check that says in seconds which spec the gate would run on the wrong server or on a desktop only. No product code
- FORM-LISTS-2850: the lists of a request, of a new department member, of a maintenance task and of the name mapping rules show what will be saved
- FLOOR-LISTS-2850: the lists of the plan editor show the selected item as it is saved
- TESTS-YEAR-TURN-2850: the customer specs have a clock of their own, so the turn of the year does not change them. Tests only
- HOME-ONCE-2850: one press in the home interface sends a physical action once
- FLOOR-MAP-UNITS-REST-2850: the number of every unit is read in the picture of the payments too
- FLOOR-MAP-UNIT-NUMBERS-2850: the number of every unit is read in the picture of the residents
- HOME-BILL-PERIOD-2850: an electricity bill of a part of a month is named by its days in the home app
- CAMERAS-OFF-ZERO-2850: the tile of the disconnected cameras is red only while there is one
- INTAKE-LIST-2850: a request that waits for approval shows the category that is saved on it
- OPERATE-ONCE-2850: one press in the full interface sends a physical action once; a command without an answer ends after 20 seconds, the door of a station after 36, and the screen says that it is not known
- LIST-RATCHET-2850: a check: the number of the lists in the old writing may not grow. No product code
- ALARM-SINCE-NOW-2850: without an answer of the server the alarm screen says since what time
- PRESENCE-COUNT-2850: the people in a place that is closed to the viewer are counted, without names and without the floor
- UPDATE-SWITCH-RESTORE-2850: "install updates from Arx" that was off is off on a new computer that is restored from a backup
- BACKUP-SIGNIN-CHOICES-2850: the stricter choices about signing in are part of a backup and come back on a new computer
- MAP-STATION-DOOR-2850: a station's door on the floor map waits 36 seconds for its answer, as on the other screens
- FIRE-BAR-ON-TOP-2850: the bar of a fire alarm stays above an open window, drawer, editor and player. It is drawn in the labelled demo only for now
- INTAKE-SAVE-LIMIT-2850: a save in the queue of requests ends after 20 seconds without an answer, and the screen reads what happened
- AUTOMATIONS-WRITE-UNKNOWN-2850: when the answer to a write of an automation is lost, the server reads whether it was done
- STEP-UP-LOCAL-METHOD-2850: asking on the local network also needs an authenticator code, and "My account" says so after the code was removed
- CAMERA-BIG-CSP-2850: the enlarged picture of a camera card keeps its look under the strict policy
- CUSTOMER-NEW-SPEC-2850: the pictures of a new resident answer like the server. Tests only
- BILLS-LIST-GUESS-2850: the first page of the electricity bills fits the window of a computer
- RESIDENT-CARD-LOW-PHONE-2850: the card of a resident is whole on a low phone; at 360x620 it is still cut
- REVIEW-FIXES-2850: four small corrections of the server after the review of the train
- ALERT-TYPES-ROWS-2850: every alert that can go to a shift has its row on the page of the notifications
- SHIFT-AREA-SWITCH-2850: the page access screen reads the switch of the shift area
- RED-SPECS-2850: the specs that fell in the round of the train. Tests only
- REVIEW-FIXES-UI-2850: the end of a backup upload, the save of two multimedia devices together, and disarming with several panels
- NIGHTLY-SPECS-2850: the browser specs that run on request get a place in the nightly check. Tests and tooling only
- PAGER-TOUCH-2850: the keys that turn the pages of a list are large enough for a finger
- PICK-WHOLE-ROOM-2850: one press marks a whole room or floor in the pickers of a schedule, an automation and a scene
- FLOOR-SUBAREAS-2850: a floor with many rooms is divided into sub-areas in the settings, and they are seen on the home screen, in the choice of a room and in the filters of the lists; migration 0283
- RESTORE-ONE-MESSAGE-2850: a restore that failed or was refused is told in one message on the page of the backups and not in two

## 2. Migrations

0283 (FLOOR-SUBAREAS-2850): two new tables. No row that exists is changed.

## 3. The scope of the gate

Full.

## 4. Not in the train

- UPGRADE-REHEARSAL-2850: a document only: what the rehearsal of an upgrade still has to expect of a full restore. The work itself moves to a later version
- a schedule on a place itself: a later version
- BASE-IMAGE-2840 and the other infrastructure work: a later version, its number is not set

## 5. What a person sees

The section of 2.85.0 in the changelog, in Hebrew and in English.

## 6. Before the cut

An open line stops the publish (`rel2850.py rows`).

- [x] 2.83.1 is published, and this branch holds `v2.83.1`
- [x] the new texts: they go in as they were proposed; the owner has not answered about them yet (2026-12-29)
- [x] the rows are registered

## 7. Checks so far

The documents of the rows say what ran on the workstation and on the test server for each branch. The short checks and the full gate run on the test server after this commit; their
results are section 8. Until it is written, the full gate of this head is NOT_RUN.

## 8. The release gate and the publish (2026-12-30)

* **Run 1, full (`tr2850r1`):** at `45bda15f65`, 29.12, 34 min: **FAIL**, stopped by its early stage. 18 browser tests at the width of a phone in `unit-pick-whole-idle-2850` and `unit-pick-whole-room-2850`, and a type error in a test of a script: the specs, not the product.
* **Run 2, full (`tr2850r2`):** at `8a256307fd`: **FAIL, 10 browser tests.** The larger keys of the pager on a tablet moved rows, and one spec expected something else. Corrected in `1949f574a2`.
* **Run 3, full (`tr2850r3`):** at `89d8a426c7`, stopped after 26 min: 25,417 passed, 8 failed, all in `page-access-worst-2770` on a tablet and a phone. The transparent press area of the pager keys went 2 to 5 px below its row. Corrected in `f4659e5657`: the area grows only up and towards the number between the keys.
* **Before run 4**, the browser tests at the two other sizes: on a tablet 1,065 passed, 726 skipped, none failed; on a phone 1,088 passed, 695 skipped, 1 failed, 7 did not run; on the development server 281 passed, 55 skipped, 2 failed. The three failures: `evidence-camera-card` needs a server of its own, `unit-diagram-all-pages-2830:91` passed alone twice, and `unit-meters-a11y-extreme-2800:399` on a phone in the wide tablet size fails with the pager of 2.83.1 too (the gate runs it on a desktop only).
* **Run 4, full (`tr2850r4`):** at `038a04c18e`, 30.12 08:19 to 13:04 UTC, 285 min: **PASS**.
  Server 63,792 passed, none failed, 41 skipped. Screens on the build 41,694 passed, on the development server 2,207, on the fixture server 323; pictures 542 compared by pixels and 72 more; the types, the static checks, the build of the application and of the residents' page, the release check and the build of the add-on. No failure.
  Ten tests failed once under load and passed when they ran again alone. `bill-catch-up-setting-2820:94` is three of them, one on each device: it has to be made steady in the next version.
* **NOT_RUN:** what needs a live system or a backend of its own (section 7).
* **Not measured:** no real site, no real alarm panel, loudspeaker or door, and no real WhatsApp message; they were simulated.
* Nothing was installed at a site.
