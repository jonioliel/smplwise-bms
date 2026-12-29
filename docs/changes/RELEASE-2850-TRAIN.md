# RELEASE-2850-TRAIN - the draft train of 2.85.0

Branch `local/TRAIN-2850-DRAFT`, a trial. It stands on the published 2.83.1, `e8ab9be4fa` (merged at `353fa50337`; before it the base was `442c16bc07`, the candidate of 2.83). 2.84 is not
published yet: its published head is merged into this tree before 2.85 is cut. Plain merges only. Nothing here was pushed.

One new migration, 0283, of the sub-areas of a floor; no new setting. Five new routes of the upload of a backup in parts, behind the permission of the backups, and the routes of the sub-areas (FLOOR-SUBAREAS-2850.md).

This is the branch `local/TRAIN-2850-DRAFT-WITH`: the draft and the row 46. The draft without that row is `local/TRAIN-2850-DRAFT`.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | CALENDAR-REST-2850 | `8756dd7672` | `f552193b35` |
| 2 | REPORT-PAGE-PLACES-2850 | `2339ad3748` | `ee17a2c557` |
| 3 | ISSUE-DIALOG-EN-2850 | `6da102fc38` | `98eb91e9bf` for `fb34bc1cd3`, `0dbb927678` |
| 4 | SELECT-SELECTED-2850 | `1fd3110ecd` | `922e0a4429`, and `981b9340a8` for its spec |
| 5 | BACKUP-UPLOAD-NAME-2850 | `ae4bb5c1fe` | `bbc4419e09` |
| 6 | UPGRADE-REHEARSAL-2850 | `7e3495ac99` | `cfb91e7a72` |
| 7 | ROLE-LISTS-2850 | `75989838ed` | `fc86853d97` |
| 8 | SIGN-OUT-WAIT-2850 | `a3a805754c` | `e0b829c3a4` |
| 9 | SEND-ONCE-2850 (SEND-ONCE-AGAIN-2820, with SEND-ONCE-2820) | `410af4cc7f` (from `a3e6ef2ac3`) | `6a59509eb3` |
| 10 | BACKUP-UPLOAD-PARTS-2850 | `9f3003c5ab` | `af91642026`, and twice again for `45f27fa041` and `9f3003c5ab` |
| 11 | SELECT-SAVED-REST-2850, with SELECT-REFUSED-2850 and ALARM-USER-CLEAN-2850 | `4c148a2b61` (on `397981d73f`) | `c2b09d2b25` |
| 12 | CONTACT-COMPANY-2850 | `6f605de124` (on `4c148a2b61`) | `055f22f0ac` |
| 13 | SPEC-LANE-CHECK-2850 | `a5ddf441d3` | `8b2bc4086b` |
| 14 | FORM-LISTS-2850 | `b401fe0057` | `e50afdda2f` |
| 15 | FLOOR-LISTS-2850 | `d894df21d2` | `4dc16ccb75` |
| 16 | TESTS-YEAR-TURN-2850 | `b893369f92` | `ca51126c2f` |
| 17 | HOME-ONCE-2850 | `0bf5bccde0` | `841936a8e0` |
| 18 | FLOOR-MAP-UNITS-REST-2850, with FLOOR-MAP-UNIT-NUMBERS-2850 | `e8fa7cf1aa` | `e431cd6d4c` |
| 19 | HOME-BILL-PERIOD-2850 | `3e1b4602c9` | `8e5a02ee45` |
| 20 | CAMERAS-OFF-ZERO-2850 | `68cc40a5a3` | `58812faf1e` |
| 21 | INTAKE-LIST-2850 | `ad5e01adda` | `344a9203a7` |
| 22 | OPERATE-ONCE-2850, with EMERGENCY-NEVER-WAITS-2850 | `4a89fae8b2` | `b4a6706dc0` |
| 23 | LIST-RATCHET-2850 | `af417994dd` | `3c1c4257fe` |
| 24 | ALARM-SINCE-NOW-2850 | `a4f1a277fc` | `d7c8d44645` |
| 25 | PRESENCE-COUNT-2850 | `a608005235` | `8ea21c50b9` |
| 26 | UPDATE-SWITCH-RESTORE-2850, with BACKUP-SIGNIN-CHOICES-2850 (`9838c15e68`) and all of `local/TRAIN-2831-DRAFT2` (`1f196a36b4`): UPGRADE-NOTICE-2850, HA-CONNECT-HANG-2850, EMERGENCY-NEVER-WAITS-2850, four choices of BACKUP-KEEPS-RULES-2850 and TESTS-SILENT-STALE-2850 | `b317fb7e75` | `718292ceef` |
| 27 | MAP-STATION-DOOR-2850 (on OPERATE-ONCE-2850, row 22) | `7c13674352` | `a129198aab` |
| 28 | FIRE-BAR-ON-TOP-2850 | `fd4efc2178` | `cdaa54b89e` |
| 29 | INTAKE-SAVE-LIMIT-2850 | `a6568f7d9b` | `b6a565e8c1` |
| 30 | AUTOMATIONS-WRITE-UNKNOWN-2850 | `782f5b92d1` | `d283e4914f` |
| 31 | STEP-UP-LOCAL-METHOD-2850 | `7634203027` | `5fea444a58` |
| 32 | CAMERA-BIG-CSP-2850 | `c558ceeebd` | `5030bd5edc` |
| 33 | REPORT-PAGE-PLACES-2850, its last commit (row 2) | `aafd56f202` | `a02be2fbd1` |
| 34 | CUSTOMER-NEW-SPEC-2850 | `6aef0853b5` | `0c45f07804` |
| 35 | BILLS-LIST-GUESS-2850 | `a0045013c3` | `d250bca650` |
| 36 | RESIDENT-CARD-LOW-PHONE-2850 | `5ff03f13ac` | `beaff6bb73` |
| 37 | REVIEW-FIXES-2850 | `980754f21d` | `434ee7c52e` |
| 38 | ALERT-TYPES-ROWS-2850 | `3d9760bf0b` | `cc2ca511b1` |
| 39 | STEP-UP-LOCAL-METHOD-2850, its last two commits (row 31) | `42c2b82a62` | `9c3f2de5e4` |
| 40 | SHIFT-AREA-SWITCH-2850 | `b2371d3452` | `2795fb7795` |
| 41 | RED-SPECS-2850 | `6bba83648e` | `f9f4087166` |
| 42 | REVIEW-FIXES-UI-2850 | `b098e44cb0` | `e9adbaf884` |
| 43 | NIGHTLY-SPECS-2850, with TESTS-SILENT-STALE-2850 (`7a248120f6`) | `fca0128fc6` | `7fc00214c6` |
| 44 | PAGER-TOUCH-2850 | `cd78006763` | `01ac9f9be5` |
| 45 | PICK-WHOLE-ROOM-2850, with its corrections | `07a28c9034` | `457e81f771`, and `7b25b63a63` for its sizes and two exports |
| 46 | FLOOR-SUBAREAS-2850 | `4ae2b96596` | `918f5ccfa6` |
| 47 | RESTORE-ONE-MESSAGE-2850 | in the train | `6bc5f2ae39`, `59b9b8a663` |
<!-- end of the rows in the train -->

The first eight merged one after the other without a conflict. The ninth was written for 2.82; two files were put together by hand: the imports of `routers/notices.py` (both sides), and the list of
the routes, which is the one of the train (it adds no route). The tenth was built over this train and merged without a conflict. Of the rows from 13 on, INTAKE-LIST-2850 met one conflict, in the list of the categories of `tickets/intake-queue.ts`:
its own side is taken, and the other lists of the file stay as in the train.

## 1. What each one is

- CALENDAR-REST-2850: "this and following" keeps the dates that were taken out of a series, the screens name the whole series when it is cancelled, and a series is compared on the dates that it holds
- REPORT-PAGE-PLACES-2850: the public report page reads the words of a report before its photo, so a report without a photo does not wait for the photos of others; server only
- ISSUE-DIALOG-EN-2850: the dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water; two English texts are shorter (`BILL-NO-PAY-DETAILS-2830.md`). **The two texts are not approved.** They wait for the owner with the texts of 2.85. At `fb34bc1cd3` one case failed on the test server (English, a phone, electricity: 8 px of scrolling). Its last head, `6da102fc38`, is in; it has not run on the test server. In it `reasonField` of `electricity/before-issue.ts` has a fourth parameter, `asked`
- SEND-ONCE-2850: a notice, a message to a vendor, a note that is forwarded, an update or a link of a ticket and a message of a price request leave once when the same press comes again after a lost answer. Shown on the code before: a new notice made two notices and two rings; an update and a link, two messages each; a message of a price request, two lines; a message to a vendor and a forwarded note, two lines in the conversation (of the message to a vendor one message left). "Send again" of a notice was already held back for a minute. **Its two texts are not approved**
- SELECT-SELECTED-2850: the lists of 19 more files show the value that is saved, also after a save that was refused
- SELECT-SAVED-REST-2850, with SELECT-REFUSED-2850 on which it stands: the lists that save at once show the value that is saved also after a save that was refused, in the alarm, the users, the multimedia, the requests, the special days of electricity, the places of presence and the contact card. On the test server, on the merged tree: green
- CONTACT-COMPANY-2850: the list of the contacts names the company of a person, and the manager of a department chooses one of the companies that he reads. SELECT-SAVED-REST-2850, on which it stands, does not go out without it. On the test server, on the merged tree: green
- BACKUP-UPLOAD-NAME-2850: two backup files that are uploaded in the same second are both kept, and an upload counts the space that a backup beside it has still to take
- BACKUP-UPLOAD-PARTS-2850: a backup file of any size goes up in parts, with the progress on the page, and goes on after a cut (`BACKUP-UPLOAD-PARTS-2850.md`). **Its six texts are not approved**
- UPGRADE-REHEARSAL-2850: a document only. What the rehearsal of an upgrade still has to expect of a full restore; the work itself is open
- ROLE-LISTS-2850: a list whose options change shows the value of the form: "who handles it" in a shift event, and the place in the user forms
- SIGN-OUT-WAIT-2850 (**its live spec is not green yet**; it runs on the test server after the full gate of 2.83): the page says "signing out" from the press, the wait is bounded, and the sign-in page says when the server did not confirm. **Its texts are not approved**, and one live spec is **not green** yet (section 7)
- SPEC-LANE-CHECK-2850: a check of the spec files that says in seconds which spec the gate would run on the wrong server or on a desktop only; twenty specs name their three sizes. No product code
- FORM-LISTS-2850, FLOOR-LISTS-2850, INTAKE-LIST-2850: the lists of more forms, of the plan editor and of the requests that wait for approval show what is saved
- LIST-RATCHET-2850: a check only; the number of the lists in the old writing may not grow
- TESTS-YEAR-TURN-2850: tests only, the customer specs have a clock of their own
- HOME-ONCE-2850 and OPERATE-ONCE-2850: one press sends a physical action once, in the home interface and in the full one; a command without an answer ends after 20 seconds, the door of a station after 36, and the screen says that it is not known
- EMERGENCY-NEVER-WAITS-2850 (in OPERATE-ONCE-2850): an emergency and disarming wait for no other command
- ALARM-SINCE-NOW-2850: without an answer of the server the alarm screen says since what time
- FLOOR-MAP-UNITS-REST-2850: the number of every unit is read in the pictures of the building
- HOME-BILL-PERIOD-2850: a bill of a part of a month is named by its days in the home app
- CAMERAS-OFF-ZERO-2850: the tile of the disconnected cameras is red only while there is one. **Two pictures, `mr-kiosk-stats` in `pixel-medium-rest-2540.spec.ts`, have to be taken again on the test server**
- PRESENCE-COUNT-2850: the count of the people in the building is whole for whoever sees the building (`PRESENCE-COUNT-2850.md`). One new sentence
- UPDATE-SWITCH-RESTORE-2850 and what it stands on (section 0): a backup carries more choices of an installation to a new computer, the two notices after an upgrade count from the right release, and the sign-in to the platform has a limit of time. The head of the train before this merge is `d2e4ffb883`
- MAP-STATION-DOOR-2850: a station's door on the floor map waits 36 seconds for its answer, as on the other screens
- FIRE-BAR-ON-TOP-2850: the bar of a fire alarm stays above an open window, drawer, editor and player. The bar is drawn in the labelled demo only for now
- INTAKE-SAVE-LIMIT-2850: a save in the queue of requests ends after 20 seconds without an answer, and the screen reads what happened. **One text is not approved**
- AUTOMATIONS-WRITE-UNKNOWN-2850: when the answer of a write of an automation is lost, the server reads whether it was done; server only
- STEP-UP-LOCAL-METHOD-2850: asking on the local network also needs an authenticator code. Server only. **Its text is not approved**
- CAMERA-BIG-CSP-2850: the enlarged picture of a camera card keeps its look under the strict policy

- REPORT-PAGE-PLACES-2850, the last commit: a photo that comes with the second try of a report joins the report; server only
- CUSTOMER-NEW-SPEC-2850: tests only
- BILLS-LIST-GUESS-2850: the first page of the electricity bills fits the window of a computer
- RESIDENT-CARD-LOW-PHONE-2850: the card of a resident is whole on a low phone; at 360x620 it is still cut
- REVIEW-FIXES-2850: four small corrections of the server after the review of the draft (`REVIEW-FIXES-2850.md`)
- ALERT-TYPES-ROWS-2850: every alert that can go to a shift has its row on the page of the notifications; with a team the page is longer, up to 60 rows
- STEP-UP-LOCAL-METHOD-2850, the last two commits: a message in "My account" after the code was removed. **Its text is not approved**
- SHIFT-AREA-SWITCH-2850: the page access screen reads the switch of the shift area; screens only
- RED-SPECS-2850: tests only, the specs that fell in the round of the draft (`RED-SPECS-2850.md`)
- REVIEW-FIXES-UI-2850: three findings of the review of the screens (`REVIEW-FIXES-UI-2850.md`)
- NIGHTLY-SPECS-2850: tests and test tooling only, the browser specs that run on request run in the nightly check
- PAGER-TOUCH-2850: the keys that turn the pages of every list are large enough for a finger (`PAGER-TOUCH-2850.md`)
- PICK-WHOLE-ROOM-2850: one press marks a whole room or floor in the pickers of a schedule, an automation and a scene (`PICK-WHOLE-ROOM-2850.md`). It adds texts
- in the train itself: the two pictures of the kiosk tiles (`8e6d303eeb`), and `evidence-automations-list`, which pressed twice within the time that OPERATE-ONCE-2850 counts as one press (`eeee889230`)

The head of the train before the rows 44 and 45 is `eeee889230`, kept as the branch `local/TRAIN-2850-DRAFT-BEFORE-PICK`; before the rows 41 to 43 it is `b96f90cf7e`, kept as `local/TRAIN-2850-DRAFT-BEFORE-RED`.
The head of the train before the rows 39 and 40 is `6075c2c16b`, kept as the branch `local/TRAIN-2850-DRAFT-BEFORE-TWO`.
The head of the train before the rows 33 to 38 is `12cc1f45f4`, kept as the branch `local/TRAIN-2850-DRAFT-BEFORE-THREE`.
The head of the train before the rows 27 to 32 is `8aecae52e5`, kept as the branch `local/TRAIN-2850-DRAFT-BEFORE-FOUR`.

## 2. Migrations

`0283_floor_sub_areas.sql`: two new tables, of the sub-areas of a floor and of the rooms in them.

## 3. What was born in the merges

Two small things, found by the checks on the merged tree and corrected in the branch of BACKUP-UPLOAD-PARTS-2850: one answer of the server had no English text (the page does not show it), and one export that nobody used. The checks are in section 7.

## 4. Not in the train

| Row | Head | Why |
|---|---|---|
| PRESENCE-PLACE-2850 | - | No commit. Waits for an answer of the owner |
| BACKUP-KEEPS-RULES-2850 | `9d2b799d50` | Its last commit is not merged: BACKUP-SIGNIN-CHOICES-2850, which is in, takes its place |
| DISARM-NOT-CURRENT-2850, MAIN-REFUSED-SUB-2850 | - | Not in, by the decision of the lead |
| SELECT-SELECTED-REST-2850 | `1711db8938` | The same change as SELECT-SELECTED-2850 (`d0d931d663`), on another base |
| SHIFT-FOLLOWUPS-2850 | `617a57b65d` | Is in 2.83, as SHIFT-FOLLOWUPS-2830 |
| BASE-IMAGE-2840 | `bd28ff74ac` | 2.84, the infrastructure alone. It comes in with 2.84 |
| BILLS-MEASURED-2840 | `d722a68b63` | Closed: it showed fewer rows. In its place a small correction of the count of the rows in electricity, which is not built |
| BACKUP-START-HERE-2830 | `32eb98faba` | In 2.83, with the owner's yes of 28.12. It comes in with 2.83 |

Rows of 2.85 without a branch: another department for a sticker that exists; a bill that was cancelled with money on it; notices whose changing part is long; an upload of a backup that holds the write lock (measured and put aside);
the count of the rows in the list of the electricity bills.

2.83.1 went out on 29.12.2026, and its published head is the base. Two conflicts, both proved on a copy of the tree before the merge: `frontend/src/screens/security-alarm.ts` (the text of 2.83.1 stays) and the generated
`contracts/API_INVENTORY.md` (made again, 2,353 routes). The head before the merge is kept in `local/TRAIN-2850-DRAFT-BEFORE-2831` (`451cfa97bd`).

## 5. What a person sees

Not written yet. There is no section of 2.85.0 in the changelog.

## 6. Before the cut

- [x] 2.83.1 is published and merged into the tree (29.12.2026, `353fa50337`)
- [ ] 2.84.0 is published and merged into the tree
- [ ] every branch of 2.84 and of 2.85 is compared with this list again (`git cherry`), and what is not in it has a reason in section 4
- [ ] after the last merge that changes a list, `python scripts/design_ratchet.py --update` again, in a commit of its own (written on 28.12.2026: `option-old-mark` 615, `option-half-marked` 34)
- [x] the two pictures `mr-kiosk-stats` are taken again on the test server (CAMERAS-OFF-ZERO-2850; 29.12.2026, `8e6d303eeb`)
- [ ] the owner approved the two English texts of ISSUE-DIALOG-EN-2850, the texts of SIGN-OUT-WAIT-2850 and the two of SEND-ONCE-2850 (**not approved** on 28.12.2026)
- [ ] `scripts/gate/lint_spec_lane.py --new-since <base>` finds nothing on the last head. On 28.12.2026, after the merges, with `442c16bc07` as the base: nothing
- [ ] the budget of the entry chunk is measured again on the last head: at `b5c85d1969` it is 694,571 B of 699,000 (gzip), 4,429 B are left
- [ ] the work of UPGRADE-REHEARSAL-2850 is done, or the row moves to a later version
- [ ] the changelog, the release message, the register, the version and the build
- [ ] the full gate

## 7. Checks so far

Each branch alone, before the merge:

| Row | Ran | NOT_RUN |
|---|---|---|
| CALENDAR-REST-2850 | Workstation: the 23 server files of the calendar, 2,240 passed; 87 unit specs; types; ESLint on its files. Test server: its list, 10 of 10 | - |
| REPORT-PAGE-PLACES-2850 | Test server: its list, 26 of 26 | A real phone on a slow network |
| ISSUE-DIALOG-EN-2850 | Workstation: `bill-no-pay-details-2830.spec.ts`, 30 passed in three sizes for electricity; the 12 cases of water passed | The other specs of the dialog, types and ESLint on the last lines of the spec. On the test server one case **failed**, see section 1 |
| SELECT-SELECTED-2850 | Workstation, on `31eaa88525`: `select-shows-saved-2850.spec.ts` 3 of 3, `unit-select-selected-2850.spec.ts` 20 of 20, types and ESLint | The test server, and a screen spec for the other files one by one |
| BACKUP-UPLOAD-NAME-2850 | Workstation: its file, 4 passed, and six files of the backup near it | The test server. `test_singletons_registered.py` was cut after 10 minutes |
| BACKUP-UPLOAD-PARTS-2850 | Workstation: seven server files, 93 passed; the texts, the generated types, the strictness of the requests and the design ratchet | Its screen specs, at every size; the unit set, types and ESLint; `test_singletons_registered.py` |
| SELECT-SAVED-REST-2850, with SELECT-REFUSED-2850 | Workstation, on the branch: its unit specs and those of SELECT-REFUSED-2850, 42 passed; five cases of two server files; types; ESLint on its four files | The lists of both for the test server; the screen specs; everything on the merged tree |
| UPGRADE-REHEARSAL-2850 | Nothing to run: a document | - |
| SIGN-OUT-WAIT-2850 | Workstation: `sign-out-wait-2850.spec.ts` 18 of 18, 46 unit specs, the types and the build | **Not green**: `evidence-arx-sessions.spec.ts` failed three times, each time at another wait of 5 seconds for a page of a fresh server; the waits are 15 seconds now, and it did not run with them. The same spec without this row passed on the test server on 28.12.2026 (8 passed, with its two neighbours), and in the nightly check it takes 16 s; the row itself never ran there. The budget of the entry chunk on the merged tree |
| SEND-ONCE-2850 | Workstation, on the merged tree: its file, 14 passed, and eight files near it: 9, 16, 15, 3, 9, 38, 43 and 43 passed | Its screen spec and its unit spec, the types, ESLint |
| ROLE-LISTS-2850 | Test server: 27 of its list passed and 4 were skipped as a whole. Its unit file: 5 cases failed on the code before, as expected, and 13 of 13 passed on the change | The four that were skipped: `evidence-access`, and the evidence specs of the custom roles, the delegation of groups and the scope of the cameras |

`57326557a6`, on the test server: the whole set of unit specs, 8,131 passed, none failed, and the three type checks.

On the merged tree, on the workstation: the source and the tests compile on CPython 3.14.9 (3,963 files; one known warning, in `test_monthly_report_review_2650.py`).

`test_gate_trust_2570.py` on Python 3.14: NOT_RUN. Three of its cases fail on Windows. A hypothesis from reading, not proved: two of them call `os.killpg`, which Windows has not, and the third
looks for a path with `/`. It runs on the test server after the full gate of 2.83.

On the merged tree, on the workstation: at `93896f604d` the types of the app and of the tests, ESLint on the 96 files that changed since `57326557a6`, the texts, the count forms, the design ratchet, the generated types, the strictness of the requests, the error contract, the inventory of the routes (2,352) and the waits of the specs - all passed. After it came only the two corrections of section 3. At `4b2da12dcc`, with them: the unused exports, nine unit spec files of the rows (100 passed), and four server files (`test_i18n_errors_en_2520`, `test_tickets_dept_handlers`, `test_tickets_s4_directory`, `test_energy_tou_billing`: 9, 34, 41 and 20 passed, 2 skipped in the last). `release_check.py` is red as expected: the UI is not built again yet.

On the test server, on 28.12.2026: the list of the draft at `72ea021c29`, before the base and the rows from 13 on, with the list of BACKUP-UPLOAD-PARTS-2850: 78 lines passed and 2 failed. One was
`select-shows-saved-2850.spec.ts` on a tablet: the spec read the departments before they came (`1fd3110ecd`; not run there since). The other is the proof of the upload on the code before its correction, as expected; the corrected head passed its nine lines.

After all the merges of 28.12.2026, on the workstation, one after the other while the merged tree got two small corrections of its own (`7b7fdb387f`, `e7e051869e`):

- on `718292ceef`: the generated types, the ratchet of the answers without a model (891, as before), the inventory of the routes (2,353, no change), the design ratchet, the texts of the refusals, the
  system notes, the mirrors of the documents, the English texts, the strictness of the requests, the types of the app and of the tests, and ESLint on the 201 files that changed since `442c16bc07` - passed
- the count forms had one finding: the key of a double tap on the map, which nobody sees, read as a number before a word. Corrected in `7b7fdb387f`; on it nothing is found
- the unused exports had one: `followAlarmAction` has had no caller outside its file since HOME-ONCE-2850. Private now (`e7e051869e`); on it the check passes
- on `7b7fdb387f`: the error contract, the lanes of the specs and the waits of the specs - nothing found
- on `e7e051869e`: the types of the app again, and ESLint on the two files of the corrections - passed
- server files: `test_backup_signin_choices_2850` 13, `test_update_switch_restore_2850` 7, `test_backup_keeps_rules_2850` 17, `test_presence_count_2850` 8, `test_operate_once_2850` 3, `test_upgrade_notice_2850` 18, `test_routers_table_2440` 10, `test_gate_spec_lane_2850` 13, `test_backup_upload_name_2850` 4, `test_backup_uploads_2820` 14 - 107 passed, none failed
- the check of the page markers names `unit-home-once-2850.spec.ts`. It is not a fault of the spec: it opens a page that it serves by itself at an address from a helper, needs no server, and stays in the unit lane
- the lint of the server code (ruff): NOT_RUN, it is not installed on the workstation. It is in the list of the test server

After the rows 27 to 32, on the workstation, on `5030bd5edc`: the types of the app and of the tests, ESLint on the files that changed since `8aecae52e5`, the lanes and the waits of the specs, the English
texts of the refusals and the count forms - passed. On `d283e4914f`, before the last two rows: the generated types, the ratchet of the answers without a model (891), the inventory of the routes (2,353),
the design ratchet and the strictness of the requests - passed. The unused exports: NOT_RUN on this head, they are in the list of the test server.

NOT_RUN on the merged tree of today: the test server (one list is ready), the whole set of unit specs, the browser specs, the full gate. Nothing was installed at a site.

After the rows 33 to 37, on the workstation, on `625252fe2e`: `test_report_page_places_2850` 21, `test_review_fixes_2850` 7, `test_customer_new_resident_line_2850` 10 and `test_backup_uploads_2820` 14 - 52 passed,
none failed. The row 38 came after them. NOT_RUN on the merged tree: the screen specs of the rows 35, 36 and 38, which ran on their branches (their documents), and everything else in the list of the test server.

The base 2.83.1, on a copy of the tree with the rows 1 to 38 and `2dcb6ef5d0` (the head that the full gate of 2.83.1 checked; the published head adds only documents and the register): 234 cases of the
screen specs of the alarm, 33 of two server files, the types, ESLint, the unused exports and all the static checks - passed. The copy and the merged tree differ only in documents and the register.

On `b96f90cf7e`, on the test server: 428 lines in two lists and the whole set of unit specs. 18 fell; every one was looked into. All were in the tests (the rows 41 and 43 and the two pictures), but for the keys that
turn the pages, which are the row 44.

The last round, 29.12.2026, after the rows 41 to 45. The code of the product is the same from `7b25b63a63` on; after it came only two pictures and two waits of specs.

| Head | Ran | Result |
|---|---|---|
| `7b25b63a63` | Workstation: the types of the app and of the tests, ESLint, the unused exports, the design ratchet | passed |
| `457e81f771` | Workstation: the other static checks | passed |
| `457e81f771` | Test server: the whole set of unit specs | 8,993 passed, 36 skipped, none failed |
| `457e81f771` | Test server: `layout-electricity`, `customer-strip-one-frame-2820`, `evidence-review-2600c-fixes`, `evidence-device-activity`, `pager-touch-2850`, `bills-list-guess-2850`, and 41 server files | passed |
| `7b25b63a63` | Test server: the editors of a schedule, an automation and a scene, six files | five passed, one case of the sixth fell on a wait (below) |
| `7b25b63a63` | Test server: the browser specs that run on request (`fixture_job.py --nightly`), in six groups | five groups passed; the group of the page access: one case of nine fell under the load, the first screen was not up in 30 seconds. It did not come back: alone on `f1807b3ebb` and beside other jobs on `7b20d8188a` (a load of 26 and of 33), twice each, nine of nine every time. Not explained |
| `7b25b63a63` | Test server: `evidence-devices`, `evidence-home-screen`, `evidence-camera-card`, with their own server | many fell: the fake bridge gave up after a minute, before the backend was up. It waits five minutes now (`e2087182df`). On that head `evidence-home-screen` passed; `evidence-devices` was cut off at its limit of time with four cases that fell. Alone on `05db56a757` one case of 118 fell, a tab bar that changed in 2.82 (`c05c06df8d`); on `c05c06df8d` another one, once: the slider of the brightness on a phone, within its 2 seconds |
| `7b25b63a63`, `f1807b3ebb` | Test server: the 66 pixel files | two pictures changed, by the row 44 (taken again and looked at), and two more on the tablet in `visual-matrix` (`05db56a757`); the files that fell under the load ran again alone, 130 passed |
| `f1807b3ebb` | Test server: the two waits for the schedules page, with eight side by side | 120 of 120; with 5 seconds 9 of 120 fell. When the page is never drawn both specs still fall, at that line |

- the lint of the server code (ruff) has findings in test files only, as before: a fixture that is imported by name
- `test_fix_cd5_2573.py`, the mail cases, fell once on another branch. **Not explained.** It did not come back in 8 runs here, up to a load of 62

The afternoon of 29.12.2026: the files that neither list names, 1,336 of the server and the first 307 of the browser.

| Head | Ran | Result |
|---|---|---|
| several heads up to `05db56a757` | Test server: 1,336 server files | 52,667 passed, 9 fell. Seven were in the tests: addresses in two files and the order of the imports in one, corrected and passed. `test_release_check` waits for the build of the UI. `test_camwall_snapshot_sec2590` measures time, falls the same on 2.83.1, and the gate leaves it to its lane of timing |
| `e2087182df` | Test server: 307 browser files | 5,718 passed, 7 fell. Two were a fault of the product, RESTORE-ONE-MESSAGE-2850 below. Two were waits (`evidence-banner-opaque-2660`, `evidence-wiskey-people-native`), corrected. Three passed twice alone: a case of `evidence-maskui-295`, of `evidence-nvr-cameras-write` and of `evidence-nvr-cameras-batch` |
| `7b20d8188a` | Test server: the types of the app and of the tests, ESLint on what changed since 2.83.1, the unused exports and the static checks | 15 of 15 |

RESTORE-ONE-MESSAGE-2850: a restore that was refused, with its window closed before the list of the backups was read, said so twice on the page. Now one message stays. It was so in 2.83.1. Red before
(`6bc5f2ae39`), green after: the list tells of it, does not tell of it, or is not read; the window closed after the list came; and a restore that worked. With eight side by side 79 of 80 passed; one fell at
the first draw of the page, before the restore, and that wait is longer now.

NOT_RUN: the full gate; `evidence-notify-live`, `evidence-video` and `evidence-bubble-screens`, which no job runs; the unit specs on the last head itself; a real
phone, and any site.

### Sub-areas inside a floor (row 46): checks and what did not run

Head of its branch: `4ae2b96596`.

Passed on that head:

- Unit specs, all ten parts: 9,082 passed, 36 skipped, none failed.
- The six specs of the sub-areas: 89 of 89, on the test server and on the workstation.
- The accessibility of the meters, the virtual meters and the restore of a backup (page specs): 201 of 201. The totals of the electricity: 9 of 9.
- Eight server files (sub-areas, migrations, page routes, and three files that came with the draft).
- Types, ESLint and the static checks: nothing found.

Passed on earlier heads of the branch only:

- 137 server files near it, on `c1a5706115`: 3,834 passed, 1 skipped, 1 failed. The product code of the server did not change after it. The one is `test_release_check`: the packaged UI was not built from these sources. It needs `npm run build:addon` when the version is closed, then a rerun.
- The page specs of the home screen, on `b4b2b83b69`: 903 passed. The comparison of pictures on the same head: 129 passed, 2 failed (multimedia, tablet); those two were taken again in the draft.
- The page specs of the live wall and of the stations, on `b8f296e1bf`.

Known limits:

- One case of `evidence-electricity-meters` ran out of its 60 seconds on the busy server; the whole file passed with a limit of 3 minutes. Six runs in turn took 170 s on the draft and 164 s on this head, so no slowdown was seen. Two runs a side do not show a difference of a few percent.
- Of the 15 new cases of the layout editor, only two were seen failing before the fix.
- A development database that ran an early form of migration 0283 has to be built again.

On the branch with the draft (`9f5221d1e2`):

- the types of the app and of the tests, ESLint, the unused exports and the static checks: 15 of 15
- 632 server files, the ones that read the sources of the code among them: 18,269 passed, 24 skipped, none failed
- 311 browser files, the screens of the home, the devices, the meters, the cameras and the insights first: 5,302 passed, 4 fell. Two were waits of the home screen, longer now; two looked for the build in a folder that the run did not have. All four passed alone
- the 77 pixel files: 964 passed, 2 fell. One passed when it ran again. The other is the board of the tickets on the tablet, changed by the row 44 and taken again; it fell on the draft without the sub-areas too, and not on 2.83.1
- `evidence-devices` and `evidence-camera-card` with their own server: 133 passed. `evidence-home-screen`: 26 passed
- `evidence-banner-opaque-2660` with eight side by side at a load of 25: 48 of 48. It fell in the Crystal look at a load of 67, five of 48, waiting for the banner to appear; **not explained**, and not seen again

On `fccff8ba7d`, which differs in tests and documents only: `test_provision_vendor_guard` 11 and `test_report_page_places_2850` 21 passed, and the two home specs with the longer waits, twice.

NOT_RUN on this tree: the full gate, a real phone, any site. The whole set of unit specs ran on the head of the branch of the sub-areas, not here.
