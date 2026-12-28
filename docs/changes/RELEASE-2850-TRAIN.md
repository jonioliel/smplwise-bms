# RELEASE-2850-TRAIN - the draft train of 2.85.0

Branch `local/TRAIN-2850-DRAFT`, a trial. It stands on `57326557a6` (`local/TRAIN-2830-NEXT8`), the tree of 2.83 before the answers of the owner. The base becomes the
published head of 2.83 as soon as there is one, or the head of 2.83.1 if that small release goes out first (section 4): a trial merge with its candidate, `2dd3e1d946`, meets one conflict, in the generated `contracts/API_INVENTORY.md`, which is made again (tried on a copy with `568365e6b3`: one conflict, then a clean tree). 2.83 and 2.84 are not published yet: before 2.85 is cut, both are
merged into this tree, and what changed in them is checked again. Plain merges only. Nothing here was pushed.

No new migration, no new setting. Five new routes, all of the upload of a backup in parts, behind the permission of the backups.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | CALENDAR-REST-2850 | `8756dd7672` | `f552193b35` |
| 2 | REPORT-PAGE-PLACES-2850 | `2339ad3748` | `ee17a2c557` |
| 3 | ISSUE-DIALOG-EN-2850 | `fb34bc1cd3` | `98eb91e9bf` |
| 4 | SELECT-SELECTED-2850 | `d0d931d663` | `922e0a4429` |
| 5 | BACKUP-UPLOAD-NAME-2850 | `ae4bb5c1fe` | `bbc4419e09` |
| 6 | UPGRADE-REHEARSAL-2850 | `7e3495ac99` | `cfb91e7a72` |
| 7 | ROLE-LISTS-2850 | `75989838ed` | `fc86853d97` |
| 8 | SIGN-OUT-WAIT-2850 | `a3a805754c` | `e0b829c3a4` |
| 9 | SEND-ONCE-2850 (SEND-ONCE-AGAIN-2820, with SEND-ONCE-2820) | `410af4cc7f` (from `a3e6ef2ac3`) | `6a59509eb3` |
| 10 | BACKUP-UPLOAD-PARTS-2850 | `9f3003c5ab` | `af91642026`, and twice again for `45f27fa041` and `9f3003c5ab` |
| 11 | SELECT-SAVED-REST-2850, with SELECT-REFUSED-2850 and ALARM-USER-CLEAN-2850 | `4c148a2b61` (on `397981d73f`) | `c2b09d2b25` |
| 12 | CONTACT-COMPANY-2850 | `6f605de124` (on `4c148a2b61`) | `055f22f0ac` |
<!-- end of the rows in the train -->

The first eight merged one after the other without a conflict. The ninth was written for 2.82; two files were put together by hand: the imports of `routers/notices.py` (both sides), and the list of
the routes, which is the one of the train (it adds no route). The tenth was built over this train and merged without a conflict.

## 1. What each one is

- CALENDAR-REST-2850: "this and following" keeps the dates that were taken out of a series, the screens name the whole series when it is cancelled, and a series is compared on the dates that it holds
- REPORT-PAGE-PLACES-2850: the public report page reads the words of a report before its photo, so a report without a photo does not wait for the photos of others; server only
- ISSUE-DIALOG-EN-2850: the dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water; two English texts are shorter (`BILL-NO-PAY-DETAILS-2830.md`). **The two texts are not approved.** They wait for the owner with the texts of 2.85. At `fb34bc1cd3` one case failed on the test server (English, a phone, electricity: 8 px of scrolling). **Its new head, `36fe43b250`, is not merged yet**: it waits for the test server. In it `reasonField` of `electricity/before-issue.ts` has a fourth parameter, `asked`. The new head replaces this one before the cut
- SEND-ONCE-2850: a notice, a message to a vendor, a note that is forwarded, an update or a link of a ticket and a message of a price request leave once when the same press comes again after a lost answer. Shown on the code before: a new notice made two notices and two rings; an update and a link, two messages each; a message of a price request, two lines; a message to a vendor and a forwarded note, two lines in the conversation (of the message to a vendor one message left). "Send again" of a notice was already held back for a minute. **Its two texts are not approved**
- SELECT-SELECTED-2850: the lists of 19 more files show the value that is saved, also after a save that was refused
- SELECT-SAVED-REST-2850, with SELECT-REFUSED-2850 on which it stands: the lists that save at once show the value that is saved also after a save that was refused, in the alarm, the users, the multimedia, the requests, the special days of electricity, the places of presence and the contact card. **Not checked on the test server yet**, neither of the two
- CONTACT-COMPANY-2850: the list of the contacts names the company of a person, and the manager of a department chooses one of the companies that he reads. SELECT-SAVED-REST-2850, on which it stands, does not go out without it. **Not checked on the test server yet**
- BACKUP-UPLOAD-NAME-2850: two backup files that are uploaded in the same second are both kept, and an upload counts the space that a backup beside it has still to take
- BACKUP-UPLOAD-PARTS-2850: a backup file of any size goes up in parts, with the progress on the page, and goes on after a cut (`BACKUP-UPLOAD-PARTS-2850.md`). **Its six texts are not approved**
- UPGRADE-REHEARSAL-2850: a document only. What the rehearsal of an upgrade still has to expect of a full restore; the work itself is open
- ROLE-LISTS-2850: a list whose options change shows the value of the form: "who handles it" in a shift event, and the place in the user forms
- SIGN-OUT-WAIT-2850 (**its live spec is not green yet**; it runs on the test server after the full gate of 2.83): the page says "signing out" from the press, the wait is bounded, and the sign-in page says when the server did not confirm. **Its texts are not approved**, and one live spec is **not green** yet (section 7)

## 2. Migrations

None.

## 3. What was born in the merges

Two small things, found by the checks on the merged tree and corrected in the branch of BACKUP-UPLOAD-PARTS-2850: one answer of the server had no English text (the page does not show it), and one export that nobody used. The checks are in section 7.

## 4. Not in the train

| Row | Head | Why |
|---|---|---|
| PRESENCE-PLACE-2850 | - | No commit. Waits for an answer of the owner |
| FORM-LISTS-2850 | `b401fe0057` | Waits for its checks on the test server. On the code before, 6 of its 7 cases failed, as expected |
| INTAKE-LIST-2850 | `ad5e01adda` | Waits for its checks on the test server. It conflicts with SELECT-SELECTED-2850 in one line of `tickets/intake-queue.ts`, the list of the categories; its own side is taken there, and the other lists of the file stay as in the train |
| FLOOR-MAP-UNITS-REST-2850, with FLOOR-MAP-UNIT-NUMBERS-2850 | `e8fa7cf1aa` | Holds both (`312f0cedf3` is in it), so it alone is merged. Stands on `2dd3e1d946` (the candidate of 2.83), so it comes in only after the base is the published 2.83. Waits for its checks on the test server. No migration, no text |
| HOME-ONCE-2850 | `0bf5bccde0` | Stands on `47090e1c7d`, so it comes in only after the base is the published 2.83. Its own cases passed on a workstation; types, ESLint, the unit set and the pages of the home app wait for the test server. `033467017b` below it is a proof that fails on purpose |
| HOME-BILL-PERIOD-2850 | `3e1b4602c9` | Stands on `2dd3e1d946` (the candidate of 2.83), so it comes in only after the base is the published 2.83. The electricity bill of the home app named a whole month for a part of one that begins on the 1st. Waits for its checks |
| UPGRADE-NOTICE-2850 | `6e1c1cdafa` | Stands on `47090e1c7d`, so it comes in only after the base is the published 2.83. Waits for its checks on the test server. No migration. A new start-up step, `remember_release`, stays before `record_version`. It is in `local/TRAIN-2831-DRAFT2`, the draft of a small 2.83.1; it is not merged here apart |
| HA-CONNECT-HANG-2850 | `aad96ab193` | Waits for its checks on the test server. It is in `local/TRAIN-2831-DRAFT2`; it is not merged here apart |
| EMERGENCY-NEVER-WAITS-2850 | `63529606a1` | It is in `local/TRAIN-2831-DRAFT2`; it is not merged here apart |
| BACKUP-KEEPS-RULES-2850 | `9d2b799d50` | Stands on UPGRADE-NOTICE-2850 and brings it. After it `scripts/api_inventory.py` and `scripts/gen_wire_types.py` run again: one more field in the model of a backup. Waits for its checks on the test server. The small 2.83.1 takes it only up to `b177db273a`; its last commit, `9d2b799d50` (14 more settings), stays for 2.85 and is merged here after the base |
| SPEC-LANE-CHECK-2850 | `f510099a4c` | Stands on `442c16bc07`, so it comes in only after the base is the published 2.83. A check of the spec files, with its test. No product code |
| FLOOR-LISTS-2850 | `d894df21d2` | Waits for its checks on the test server. One file of the screen, `screens/plan-studio-panel.ts` |
| LIST-RATCHET-2850 | `af417994dd` | Goes in last, after every row that changes a list, and then `python scripts/design_ratchet.py --update` in a commit of `scripts/design_ratchet_baseline.json` alone. Its two counts may only go down from 749 and 36; `--allow-raise` is not used |
| SELECT-SELECTED-REST-2850 | `1711db8938` | The same change as SELECT-SELECTED-2850 (`d0d931d663`), on another base |
| SHIFT-FOLLOWUPS-2850 | `617a57b65d` | Is in 2.83, as SHIFT-FOLLOWUPS-2830 |
| BASE-IMAGE-2840 | `bd28ff74ac` | 2.84, the infrastructure alone. It comes in with 2.84 |
| BILLS-MEASURED-2840 | `d722a68b63` | Closed: it showed fewer rows. In its place a small correction of the count of the rows in electricity, which is not built |
| BACKUP-START-HERE-2830 | `32eb98faba` | In 2.83, with the owner's yes of 28.12. It comes in with 2.83 |
| TESTS-YEAR-TURN-2850 | `b893369f92` | Tests alone: the customer specs get a clock of their own. Waits for the test server. On 5 January 2027 no figure of the strip is cut (workstation, six sizes, two languages) |

Rows of 2.85 without a branch: another department for a sticker that exists; a bill that was cancelled with money on it; notices whose changing part is long; an upload of a backup that holds the write lock (measured and put aside);
the count of the rows in the list of the electricity bills; the doors, the alarm and the scenes of the home interface while an action is on its way.

If 2.83.1 goes out, its head is the base of 2.85 in place of the head of 2.83, and the rows that are in it leave this table. Until then nothing of it is merged here.

## 5. What a person sees

Not written yet. There is no section of 2.85.0 in the changelog.

## 6. Before the cut

- [ ] 2.83.0 (2.83.1, if it goes out) and 2.84.0 are published and merged into the tree
- [ ] every branch of 2.84 and of 2.85 is compared with this list again (`git cherry`), and what is not in it has a reason in section 4
- [ ] the new head of ISSUE-DIALOG-EN-2850 is in, and LIST-RATCHET-2850 is the last merge, with its ceiling written after it
- [ ] the owner approved the two English texts of ISSUE-DIALOG-EN-2850, the texts of SIGN-OUT-WAIT-2850 and the two of SEND-ONCE-2850 (**not approved** on 28.12.2026)
- [ ] `scripts/gate/lint_spec_lane.py --new-since <base>` finds nothing on the last head. On 28.12.2026, before the merges, the specs of the train and of the rows that wait were read with it: none is on the wrong server; three bill specs of ISSUE-DIALOG-EN-2850 name no size in their header, so the gate would run them on a desktop only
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

NOT_RUN on the merged tree: the whole set of unit specs, the browser specs, the full gate. Nothing was installed at a site.
