# RELEASE-2850-TRAIN - the draft train of 2.85.0

Branch `local/TRAIN-2850-DRAFT`, a trial. It stands on `57326557a6` (`local/TRAIN-2830-NEXT8`), the tree of 2.83 before the answers of the owner. 2.83 and 2.84 are not published yet: before 2.85 is cut, both are
merged into this tree, and what changed in them is checked again. Plain merges only. Nothing here was pushed.

No new migration, no new route, no new setting.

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
<!-- end of the rows in the train -->

The seven merged one after the other without a conflict.

## 1. What each one is

- CALENDAR-REST-2850: "this and following" keeps the dates that were taken out of a series, the screens name the whole series when it is cancelled, and a series is compared on the dates that it holds
- REPORT-PAGE-PLACES-2850: the public report page reads the words of a report before its photo, so a report without a photo does not wait for the photos of others; server only
- ISSUE-DIALOG-EN-2850: the dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water; two English texts are shorter (`BILL-NO-PAY-DETAILS-2830.md`). **The two texts are not approved.** They wait for the owner with the texts of 2.85
- SELECT-SELECTED-2850: the lists of 19 more files show the value that is saved, also after a save that was refused
- BACKUP-UPLOAD-NAME-2850: two backup files that are uploaded in the same second are both kept, and an upload counts the space that a backup beside it has still to take
- UPGRADE-REHEARSAL-2850: a document only. What the rehearsal of an upgrade still has to expect of a full restore; the work itself is open
- ROLE-LISTS-2850: a list whose options change shows the value of the form: "who handles it" in a shift event, and the place in the user forms

## 2. Migrations

None.

## 3. What was born in the merges

Nothing so far. The checks on the merged tree are in section 7.

## 4. Not in the train

| Row | Head | Why |
|---|---|---|
| SELECT-REFUSED-2850 | - | In work. `3e45fa58c1` (`-PROOF`) holds its spec alone |
| SIGN-OUT-WAIT-2850 | `2b76ccd851` | In work. It has new texts |
| PRESENCE-PLACE-2850 | - | No commit. Waits for an answer of the owner |
| FORM-LISTS-2850 | - | In work |
| SELECT-SELECTED-REST-2850 | `1711db8938` | The same change as SELECT-SELECTED-2850 (`d0d931d663`), on another base |
| SHIFT-FOLLOWUPS-2850 | `617a57b65d` | Is in 2.83, as SHIFT-FOLLOWUPS-2830 |
| BASE-IMAGE-2840 | `bd28ff74ac` | 2.84, the infrastructure alone. It comes in with 2.84 |
| BILLS-MEASURED-2840 | `d722a68b63` | Closed: it showed fewer rows. In its place a small correction of the count of the rows in electricity, which is not built |
| BACKUP-START-HERE-2830 | `32eb98faba` | 2.83 with the owner's yes, or else here |

Rows of 2.85 without a branch: another department for a sticker that exists; a bill that was cancelled with money on it; notices whose changing part is long; an upload of a backup that holds the write lock (measured and put aside);
the count of the rows in the list of the electricity bills; the doors, the alarm and the scenes of the home interface while an action is on its way.

## 5. What a person sees

Not written yet. There is no section of 2.85.0 in the changelog.

## 6. Before the cut

- [ ] 2.83.0 and 2.84.0 are published and merged into the tree
- [ ] every branch of 2.84 and of 2.85 is compared with this list again (`git cherry`), and what is not in it has a reason in section 4
- [ ] the owner approved the two English texts of ISSUE-DIALOG-EN-2850 (**not approved** on 28.12.2026)
- [ ] the work of UPGRADE-REHEARSAL-2850 is done, or the row moves to a later version
- [ ] the changelog, the release message, the register, the version and the build
- [ ] the full gate

## 7. Checks so far

Each branch alone, before the merge:

| Row | Ran | NOT_RUN |
|---|---|---|
| CALENDAR-REST-2850 | Workstation: the 23 server files of the calendar, 2,240 passed; 87 unit specs; types; ESLint on its files. Test server: its list, 10 of 10 | - |
| REPORT-PAGE-PLACES-2850 | Test server: its list, 26 of 26 | A real phone on a slow network |
| ISSUE-DIALOG-EN-2850 | Workstation: `bill-no-pay-details-2830.spec.ts`, 30 passed in three sizes for electricity; the 12 cases of water passed | The test server, the other specs of the dialog, types and ESLint on the last lines of the spec |
| SELECT-SELECTED-2850 | Workstation, on `31eaa88525`: `select-shows-saved-2850.spec.ts` 3 of 3, `unit-select-selected-2850.spec.ts` 20 of 20, types and ESLint | The test server, and a screen spec for the other files one by one |
| BACKUP-UPLOAD-NAME-2850 | Workstation: its file, 4 passed, and six files of the backup near it | The test server. `test_singletons_registered.py` was cut after 10 minutes |
| UPGRADE-REHEARSAL-2850 | Nothing to run: a document | - |
| ROLE-LISTS-2850 | Test server: 27 of its list passed and 4 were skipped as a whole. Its unit file: 5 cases failed on the code before, as expected, and 13 of 13 passed on the change | The four that were skipped: `evidence-access`, and the evidence specs of the custom roles, the delegation of groups and the scope of the cameras |

`57326557a6`, on the test server: the whole set of unit specs, 8,131 passed, none failed, and the three type checks.

NOT_RUN on the merged tree: the whole set of unit specs, the types, ESLint, the unused exports, the browser specs, the full gate. Nothing was installed at a site.
