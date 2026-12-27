# RELEASE-2820-TRAIN - the train of 2.82.0

Branch `pilot/TRAIN-2820`, on 2.81.2 (`effe0b033b`). The train is the trial tree itself (`pilot/TRIAL-2820`, here at `9d459e0507`): what was tried is what ships, and a row that is not approved leaves with a
revert. Such a row comes back with a revert of that revert and only then with its new head: a merge alone would not bring back what the revert took. Plain merges only.

New migrations: `0270_shift_roster.sql`, `0271_shift_alerts.sql`, `0272_tenant_documents.sql`, `0273_maintenance_shift.sql`, `0274_maintenance_finished_by.sql`, `0275_tenant_charge_request.sql`. The branches carry other numbers in places; the numbers of the tree hold.

## 0. In the train

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | SHIFT-NAV-2820 | `1dbfd5ff33`, `ff97cc483f`, `93fd67ad6e`, `750c45fa98` | `25a1354b99`, `7279f6ce5c`, `cdce8f2bb9`, `f535076c01` |
| 2 | SHIFT-AREA-2820 | `21d211bb64`, `0cb28ebbb7`, `91de124774`, `cccc409427`, `8e7ab57a59`, `e40a342aa3`, `7d8bf23aaa`, `f9035da6e3`, `9d28239eae`, `51e5759db6`, `3d3bae11c9` | `77e90d88d6`, `0a92c33c3b`, `b179746ad3`, `4cabe031cc`, `2d4cfae950`, `ef074cfd7d`, `9581349fc8`, `76e33e0a55`, `a6286407d0`, `c6bf96e686`, `81457c2187` |
| 3 | SHIFT-SCREENS-2820 | `4758dd6a54`, `0cec8dac88`, `169d4455cf`, `2d53c32fa5`, `d5c683f4c7`, `dab8acc841` | `4a6fae6bce`, `fc7c5b6f64`, `889266d86c`, `bd287e41a2`, `9433addec1`, `cb515ccabe` |
| 4 | TENANT-DOCUMENTS-2820 | `e6c908d96e`, `3fe9047197`, `8a2dc8759f`, `1f4474599e` | `e1f7e1f101`, `d49d0d331f`, `e20417fd0c`, `a818c91089` |
| 5 | DOCUMENTS-OFFICE-2820 | `c44e7bd570`, `c32d92aa37`, `b64b75925a`, `bab35cfadf`, `743c0963e9`, `b74752c31e`, `cf355c3a68` | `bd75ba82eb`, `2cd099b98e`, `e7ded69f93`, `23aada192d`, `fe85c0e3be`, `3eb94dc544`, `83c9218cfb` |
| 6 | DOCUMENTS-APP-2820 | `5d13776f49`, `4e127bc570`, `9ae115edca`, `b62e6fe040`, `dd734851f4`, `267ae869f6` | `a6d79f46b6`, `0ec6275b53`, `8ee65e6e48`, `98bb7118ef`, `249dba16f9`, `9d8c1b49bb` |
| 7 | BILL-REMOVED-TWICE-2820 | `79dabf2852` | `8989caf545` |
| 8 | BILL-REMOVED-NEIGHBOUR-2820 | `3f02217bda` | `7d0abd0f4c` |
| 9 | BILL-ASK-ONCE-2820 | `c6edc03baa` | `6b29a6e5de` |
| 10 | GUEST-UNTIL-HOUR-2820 | `56cd49d78b`, `1e340f0d6f`, `770027ba03`, `818b1103bd` | `e5c670f171`, `5f22faf447`, `271f24d83c`, `61b2e4ee34` |
| 11 | SHIFT-MAINTENANCE-2820 | `3a6448e775`, `8902d35313`, `c7efd3269e`, `93f5f3b585`, `4c3239a8e8`, `bed85590cf`, `c72461c3f5`, `f255715eea` | `5e7e0d08ea`, `a944f5ede8`, `478ec47ab6`, `3a1cf743b0`, `44200f1314`, `9e25886c01`, `e15a235c77`, `614f52be3e` |
| 12 | BILL-REMOVED-CHAIN-2820 | `54d5496c4a`, `a6495a5a6d`, `3a12f6397c`, `0df7a0b1cd` | `048f96fa98`, `801237c11b`, `cdf7e2e623`, `b7ecbfb98a` |
| 13 | BILL-CORRECTED-LIST-2820 | `d11e79dba0`, `f1a07ddee4`, `3c9c29ca5e`, `4cbf8e9c54` | `69f7b23b32`, `218b4a816d`, `81e6c6970c`, `41a17b3737` |
| 14 | TURNOVER-WAITING-DRAFT-2820 | `550b72e07e`, `d40948843d` | `5e06fe477f`, `6603850f4e` |
| 15 | METERS-WIDTH-2820 | `212327f226`, `bf55f95d7b` | `cc6efe0c87`, `d885474f58` |
| 16 | DANGER-WORDS-2820 | `3e1a63df41` | `5c76e291dd` |
| 17 | METER-GAP-CAUGHT-UP-2820 | `6b76070bec`, `2a9ed5f410`, `41ab147a0b` | `f1d62e0162`, `0b1b565c1f`, `8854f0c85d` |
| 18 | BILL-PAID-DIFFERENCE-2820 | `9e836baaf9`, `30491073de` | `a2cf608008`, `74bb9d61a3` |
| 19 | METER-REPLAY-2820 | `d141032803` | `0b038a8e76` |
| 20 | METERS-DIRTY-DATA-2820 | `762beffc12` | `ebfd950020` |
| 21 | CONTRACT-EXAMPLES-2820 | `5705f471a1` | `69e5188bfe` |
| 22 | CONTRACT-SCHEMAS-CATCH-UP-2820 | `507f650939` | `dd78dc3492` |
| 23 | HOME-SECOND-CALL-2820 | `507f650939` | `dd78dc3492` |
| 24 | MAP-LIVE-STATE-2820 | `507f650939` | `dd78dc3492` |
| 25 | STREAM-HEARTBEAT-2820 | `507f650939` | `dd78dc3492` |
| 26 | TALK-OUT-THEN-RING-2820 | `507f650939` | `dd78dc3492` |
| 27 | INTAKE-URGENT-MANAGERS-2820 | `248f6ffaae` | `c9ee50c940` |
| 28 | WA-DANGER-LIMIT-2820 | `248f6ffaae` | `c9ee50c940` |
| 29 | BACKUP-HONEST-2820 | `fbf642ec45` | `d24e45d40d` |
| 30 | BACKUP-NOT-INCLUDED-2820 | `fbf642ec45` | `d24e45d40d` |
| 31 | BACKUP-SIZE-2820 | `fbf642ec45` | `d24e45d40d` |
| 32 | OFFBOX-OWN-COPIES-2820 | `fbf642ec45` | `d24e45d40d` |
| 33 | RESTORE-SAFE-2820 | `fbf642ec45` | `d24e45d40d` |
| 34 | JOBS-FAIL-SILENT-2820 | `7390e34f72` | `584f6a32dd` |
| 35 | LOAD-FAILED-2820 | `c1dcf9556f` | `c075dd8f9e` |
| 36 | ROLE-NAME-2820 | `faf4e8ce0a` | `6253724374` |
| 37 | INCIDENT-SENSOR-2820 | `6dc4aecb61` | `f9ddfca864` |
| 38 | METERS-TILE-UNIT-LINE-2820 | `77b9da80d9` | `bba2b3bb7e` |
| 39 | STRUCTURE-SAVE-LOST-2820 | `c6efe23581` | `0ced8b337d` |
| 40 | LINK-OPENS-ITS-UNIT-2820 | `eddce387bb` | `3e0e79d744` |
| 41 | UNIT-STRIP-ONE-FRAME-2820 | `58de429d02` | `0b23c0ee1e` |
| 42 | TEST-LOAD-SENSITIVE-2820 | `8363d0b12d` | `ab2ab7753a` |
| 43 | METERS-LIST-SLOW-2820 | `8345693a41` | `7846e75abd` |
| 44 | METERS-TABLE-FIT-2820 | `ea10ef279e`, `413961d9f0` | `ecdf1a57bd`, `3465294457` |
| 45 | EXPORTS-CUT-SILENT-2820 | `a7f24a7776` | `0003292d82` |
| 46 | DANGER-SETTINGS-2820 | `fc55f49c3e` | `9b04d93b90` |
| 47 | LOST-EDITS-2820 | `fc55f49c3e` | `9b04d93b90` |
| 48 | ALERTS-REACH-2820 | `01744e9c4f`, `07247140c4` | `d0ed2f1fed`, `6f4683ac51`, `4b4fd65882` (`6e421e4679`: a snooze ends when the notification becomes critical) |
| 49 | LAYOUT-BOOT-LIMIT-2820 | `8cbc179990` | `b62ae50db3` |
| 50 | GUIDE-BACKUP-2820 | `778e8d4798` | `b5f2a77777` |
| 51 | RESIDENT-ROWS-2820 | `c6d3d902e8` | `b37745cf42` |
| 52 | BILL-DAYS-NOT-BILLED-2820 | `aee853f313` | `e6fabfccc4` |
| 53 | LOST-EDITS-METERS-CONTACTS-2820 | `aee853f313` | `e6fabfccc4` |
| 54 | WATER-METER-MID-MONTH-2820 | `aee853f313` | `e6fabfccc4` |
| 55 | OPERATOR-CUSTOMER-NAMES-2820 | `f3f0bf596c` | `5cbda4418e` |
| 56 | BACKUP-SIZE-SMALL-2820 | `3a7473f16f` | `5d34cd61f9` |
| 57 | PLACE-DENY-2830 | `9a112db416` | `e35723abe0` |
| 58 | SCOPE-LISTS-2820 | `9a112db416` | `e35723abe0` |
| 59 | COMMITTEE-ROLE-NOTE-2820 | `e942b931fc` | `847aaf19e9` |
| 60 | COMMITTEE-WORDS-2820 | `21d98756ad` | `62c2926e03` |
| 61 | BILL-VOID-AFTER-PAID-2820 | `73f94891ec` | `fbdc0265e4` |
| 62 | BILL-FAIL-SHOWN-2820 | `a9ec435f76` | `15c0d2fdb5` |
| 63 | PAYMENT-ASK-ONCE-2820 | `04d6ad3800` | `2486be16cb` |
| 64 | BILL-CORRECTION-PAID-2820 | `3c27b65371` | `b96fdd3238` |
| 65 | WATER-BILLS-200-2820 | `2be2c80335` | `a29033769e` |
| 66 | BILL-SUBTRACTED-SILENT-2820 | `69a9de1f71` | `046353962a` |
| 67 | METER-CATCH-UP-HOLD-2820 | `69a9de1f71`, `05a5edfae7` | `046353962a`, `525eae6e8d` |
| 68 | CALL-OVER-DRAWER-2820 | `373363d998`, `62fbcb445b` | `a8c29b6ebb`, `02c14d33c3` |
| 69 | WINDOW-OVER-CALL-2820 | `6bf8099b4e` | `b3b770e6c9` |
| 70 | PERMISSION-CHECKS-2820 | `a0b6d83256` | `34d02347de` |
| 71 | MONEY-REDS-2820 | `fe8c998c5a` | `3137223cae` |
| 72 | METERS-ROUND-2820 | `c11cfdce95` | `a3cd166222` |
| 73 | WA-LEDGER-KEYS-2820 | `74b9097764` | `1a857dc15d` |
| 74 | SHIFT-FIXES-2820 | `c192156989` | `bdc48460ba` |
| 75 | SHIFT-RISE-2820 | `d931670c17`, `3dfac44537` | `14077ca848`, `0b12c1327d` |
| 76 | WA-RISE-2820 | `30f5732f4f` | `14077ca848` |
| 77 | SHIFT-RING-WHATSAPP-2820 | `7ccc6f4496` | `6b565fbd2f` |
<!-- end of the rows in the train -->

What each one is:

- SHIFT-NAV-2820: the shift as an area of the main menu
- SHIFT-AREA-2820: the "Shift" area: the server contract
- SHIFT-SCREENS-2820: the pages of the shift area
- TENANT-DOCUMENTS-2820: documents for residents (server)
- DOCUMENTS-OFFICE-2820: documents for residents: the office's screen (version 2.82)
- DOCUMENTS-APP-2820: the building's documents in the residents' app (version 2.82)
- BILL-REMOVED-TWICE-2820: two bills do not take off more than false numbers added
- BILL-REMOVED-NEIGHBOUR-2820: what a neighbour on the same meter took off is not off my bills
- BILL-ASK-ONCE-2820: taken back in the product (`b5ac624209`): whatever waited for a person in 2.81.0 waits. Its tests stay and ask for that
- GUEST-UNTIL-HOUR-2820: in the invitation of a guest, each title stays beside its own hour
- SHIFT-MAINTENANCE-2820: an hour and a team for the tasks of the maintenance
- BILL-REMOVED-CHAIN-2820: each hour of false numbers is counted once, whoever had the meter then
- BILL-CORRECTED-LIST-2820: what was paid, the sum after the correction, and what is to refund or to add
- TURNOVER-WAITING-DRAFT-2820: the last bill waits because its automatic issue went wrong
- METERS-WIDTH-2820: large numbers and long names on the screens of the meters and the bills
- DANGER-WORDS-2820: which free texts are a danger
- METER-GAP-CAUGHT-UP-2820: a meter that was silent for days and came back with everything it measured
- BILL-PAID-DIFFERENCE-2820: a corrected bill of a paid bill is a debt of the difference, not of its whole sum
- METER-REPLAY-2820: old readings that a gateway sends once more are not counted again
- METERS-DIRTY-DATA-2820: the bill of a meter does not depend on how its reports arrive
- CONTRACT-EXAMPLES-2820: every example of the contract fits its model
- CONTRACT-SCHEMAS-CATCH-UP-2820: four schemas say what the server answers
- HOME-SECOND-CALL-2820: a second entrance that rings during a talk is seen on the home call sheet
- MAP-LIVE-STATE-2820: an open floor map stays true
- STREAM-HEARTBEAT-2820: one heartbeat for the push sockets, and no event lost at a reconnect
- TALK-OUT-THEN-RING-2820: an entrance rings during a talk this person opened
- INTAKE-URGENT-MANAGERS-2820: an urgent request that waits is told to the department's managers too
- WA-DANGER-LIMIT-2820: critical alerts have an hourly WhatsApp allowance of their own
- BACKUP-HONEST-2820: nobody is told that there is a good backup when there is none (server)
- BACKUP-NOT-INCLUDED-2820: a backup says what it does not have, and the pictures travel
- BACKUP-SIZE-2820: a backup and the size of things (server)
- OFFBOX-OWN-COPIES-2820: an installation keeps to its own copies outside the computer
- RESTORE-SAFE-2820: a restore happens whole or not at all (server)
- JOBS-FAIL-SILENT-2820: work in the background that fails is told, and one item with an error costs the others nothing
- LOAD-FAILED-2820: a read that failed is told as such
- ROLE-NAME-2820: one name for the system administrator (version 2.82)
- INCIDENT-SENSOR-2820: an incident opens from an event without a camera (version 2.82)
- METERS-TILE-UNIT-LINE-2820: the load of a tile stays on one line in larger letters
- STRUCTURE-SAVE-LOST-2820: a change of a unit is not lost while another one is saved
- LINK-OPENS-ITS-UNIT-2820: a link to a unit opens that unit, and reads nobody else
- UNIT-STRIP-ONE-FRAME-2820: the line of the customer is measured before it is painted
- TEST-LOAD-SENSITIVE-2820: seven tests that failed only on the loaded server
- METERS-LIST-SLOW-2820: the list of the meters is drawn when the meters came
- METERS-TABLE-FIT-2820: the tables of the electricity and water meters are not wider than their cards
- EXPORTS-CUT-SILENT-2820: a file has everything that its filter shows
- DANGER-SETTINGS-2820: the manager chooses which requests are urgent
- LOST-EDITS-2820: a form that somebody else may be saving too
- ALERTS-REACH-2820: an alert about a danger reaches somebody, or says that it did not
- LAYOUT-BOOT-LIMIT-2820: a long sweep whose application did not start says so after a minute
- GUIDE-BACKUP-2820: the backup guides say one thing
- RESIDENT-ROWS-2820: "my bookings" of a resident does not flicker
- BILL-DAYS-NOT-BILLED-2820: days that no bill will ever have are said at once
- LOST-EDITS-METERS-CONTACTS-2820: the forms of a meter, a contact and the business that wiped what somebody else saved
- WATER-METER-MID-MONTH-2820: a water meter that was added in the middle of the month
- OPERATOR-CUSTOMER-NAMES-2820: an operator sees whose a meter is
- BACKUP-SIZE-SMALL-2820: the backup page tells the size, the limit, and when there is no room
- PLACE-DENY-2830: a deny on a place, for a holder of the whole installation
- SCOPE-LISTS-2820: lists, counts and open pages follow one scope
- COMMITTEE-ROLE-NOTE-2820: one line in the two dialogs that end a committee member
- COMMITTEE-WORDS-2820: a message sent by a committee member
- BILL-VOID-AFTER-PAID-2820: a payment that no bill in force remembers
- BILL-FAIL-SHOWN-2820: an automatic bill that was not made is said
- PAYMENT-ASK-ONCE-2820: a demand for payment is opened once
- BILL-CORRECTION-PAID-2820: the sentence about the difference does not push the graph to a second page
- WATER-BILLS-200-2820: the bills are counted by the server, and their lists go page by page
- BILL-SUBTRACTED-SILENT-2820: a meter that is taken off and did not report
- METER-CATCH-UP-HOLD-2820: a completion in a bill is told as a completion, and the bill goes out
- CALL-OVER-DRAWER-2820: a call that comes while a drawer or a dialog is open is seen and answered
- WINDOW-OVER-CALL-2820: on a phone a form that is opened over a call does not hide the call
- PERMISSION-CHECKS-2820: the new routes follow the common permission rules
- MONEY-REDS-2820: the bill tests of the merged tree, and a note about a meter that did not report
- METERS-ROUND-2820: the meter tests of the merged tree
- WA-LEDGER-KEYS-2820: every ledger of sent messages answers the same question
- SHIFT-FIXES-2820: the shift screens: names whole, one shift fits a phone, the open alert keeps the handovers
- SHIFT-RISE-2820: whoever got the warning gets the danger when the shift cannot be reached
- SHIFT-RING-WHATSAPP-2820: every ring of a shift is one WhatsApp message to each person
- WA-RISE-2820: a warning that becomes critical is sent by WhatsApp inside the de-duplication window

Merged and without a row in the table (tests only, or taken out again): `BASE-IMAGE-2820`, `GUIDE-DOCUMENTS-2820`, `TENANT-DOCUMENTS-FIXES-2820`, `TRAIN-2812`, `WATER-LATE-METER-BILL-2820`. Already released, so not a row of 2.82: `UNBILLED-CHANGE-2820` (2.81.2).

## 1. What was born in the merges

Where two rows met in the same lines. The message of the commit has the whole reason.

- `5e7e0d08ea` SHIFT-MAINTENANCE-2820: en.ts: the tree's numbering of the English pack kept, one line added for shift-area (the row had renumbered the whole list).
- `fc7c5b6f64` SHIFT-SCREENS-2820: en.ts: the side of the tree, which has the same two lines of the shift; the row went back to the old numbering.
- `2d4cfae950` SHIFT-ALERT-2820: test_page_routes_2770.py: the door of a customer as in 2.81 (customer_doors.Door), and the people of a team from the shift.
- `9581349fc8` SHIFT-ALERT-2820: Both sides in all three files: the restore answers with mail_recipients (2.81) and shifts.
- `9d337b6132` TRIAL-2810: elec-bill-paper.ts: the no-break space before the currency sign (METERS-WIDTH) and the settles line of 2.81 (data-paper-settles), both
- `a2cf608008` BILL-PAID-DIFFERENCE-2820: issue() of electricity and water: the hours with compute=_correction (UNBILLED-CHANGE) and stale from to_look_at_again (PAID-DIFFERENCE); the snapshot document: both lines, with the difference that is not zero
- `81e6c6970c` BILL-CORRECTED-LIST-2820: water/page-bills.ts: the no-break space before the currency sign in both tiles (METERS-WIDTH), and the corrected parts after the paid sum (CORRECTED-LIST)
- `74bb9d61a3` BILL-PAID-DIFFERENCE-2820: energy_billing.py, water_billing.py: the payments read once for the whole list (PAID-DIFFERENCE), with the function name of CORRECTED-LIST (after_payment), as its author solved it
- `9433addec1` SHIFT-SCREENS-2820: shift-area.ts: the handovers list of the team (SCREENS) and the words of the planned task (MAINTENANCE); shift-now.ts: both imports
- `cb515ccabe` SHIFT-SCREENS-2820: db.py and 0270: the tree, which guards 0270 to 0274; en.ts: the shift pack is there once
- `dd78dc3492` STREAM-HEARTBEAT-2820-CLEAN: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `c9ee50c940` ALERTS-ONE-2820: alerts.py _route: the message that speaks of several alerts first (the tree), then the area that was switched off (the branch)
- `d24e45d40d` BACKUP-NOT-INCLUDED-NO-SCREEN-2820: health_report.py: both checks; the registry: every id of both sides
- `83c9218cfb` DOCUMENTS-OFFICE-2820: shared-edit.ts, sw-edit-conflict.ts: by the rules that were read beforehand (trial2820_solve.py); LOST-EDITS brings the later form
- `584f6a32dd` JOBS-FAIL-SILENT-2820-ON-TRIAL: health_report: all the checks; meter_watch: the sums hold the paused meters (the tree), each meter in use is judged alone (the branch: verdicts_of takes the meters and the loads); water_runtime: the branch, _alone is background_jobs.alone now
- `f72feb15ab` METERS-TILE-UNIT-LINE-2820: whole-leaf.ts: the branch (one rule more); the header and the skip of the spec, and meter_watch: the tree
- `6c2695daf3` UNIT-STRIP-ONE-FRAME-2820: tenants-residents.ts: LINK-OPENS-ITS-UNIT-2820 whole, which opens the asked unit at once as well (its reader said so)
- `e02c14bd12` METERS-LIST-SLOW-2820: page-meters.ts: both imports; water.ts: series has opts and use
- `9b04d93b90` DANGER-ONE-2820: error_text_en.json: both sides
- `b5f2a77777` GUIDE-BACKUP-2820: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `e6fabfccc4` METERS-ROWS-2820: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `e35723abe0` ROW-P1-2820: ha.py: the line of the socket of the tree, the reads of the branch
- `62c2926e03` ROW-P3-2820: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `fbdc0265e4` BILL-VOID-AFTER-PAID-2820: water-billing.ts: the type of the branch, and billsNotMade of the tree
- `15c0d2fdb5` BILL-FAIL-SHOWN-2820: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `2486be16cb` PAYMENT-ASK-ONCE-2820: solved by the rules that were read beforehand (trial2820_solve.py) or as before (rerere)
- `a29033769e` WATER-BILLS-200-2820: the lists of the branch, page by page, with the bills not made and the width of long amounts of the tree; customers_page takes both after and named
- `18bc4aa61a` migrations without a gap, the generated files, the wire modules of the shift
- `2076197d6d` the second round: 0273 is guarded and tested
- `2a913d0802` the third round: 0274 is guarded and tested
- `36c4219f9d` two English packs had one short name after a merge without a conflict

## 2. Taken out

- `4f4d5f5810` BASE-IMAGE-2820 (d4d78f5a10) is out
- `5b2fb5d518` DANGER-WORDS-2820 is out of the tree

## 3. Short checks before the gate

Group after group, never side by side: the texts and the types, the three scans, the unit parts two at a time, the browsers. On 25.12 all of them together filled the memory of the test server, and tests that were
right ran out of time. `prepare_2820.sh` and `pre_gate.sh` keep this order.

## 4. Branches that were cut from the trial tree

They hold the other rows of 2.82 as well, so none of them can go to another release: BACKUP-SIZE-SMALL-2820, BACKUP-SIZE-SCREEN-2820, BILL-CORRECTION-PAID-2820, CONTRACT-EXAMPLES-2820, CONTRACT-SCHEMAS-CATCH-UP-2820, EXPORTS-CUT-SILENT-2820,
MAP-LIVE-STATE-2820, METERS-TABLE-FIT-2820, STRUCTURE-SAVE-LOST-2820, METER-CATCH-UP-HOLD-2820-ON-TRIAL, RING-DURING-READ-2820.

## 5. Before the cut

An open line stops the publish (`rel2820.py rows`).

- [x] 2.81.2 is published and `release/2812-all` is merged into the tree: tag `v2.81.2` is an ancestor of the train
- [x] every row of the table has a head that its writer called green, and the tree has that head: the start check of the gate reads the list of the approved heads and refuses when one is missing
- [x] the branches that were cut from the trial tree (section 4) board only with the tree; none of them goes to another release: none of them is in `v2.81.2` or on `main`. BACKUP-SIZE-SCREEN-2820 and the head of RING-DURING-READ-2820 are not in this tree: the first boards 2.83, the work of the second came with 2.81.1
- [x] the joint checks of the bills, the four mirrors of the shift and the migrations (from a database of 2.81.2 as well) are green on the final tree: 2026-12-27 at `a61520efeb` on the test server, no failure: bills 1319 cases, water and meters 2012, the shift with the alerts, the languages and the wire types 1528, migrations 106. A database of 2.81.2 with rows in 465 of its 469 tables was upgraded: 0270 to 0275 ran, every row stayed as it was, and the structure is the same as of a new database
- [x] every unit spec that opens a page has its marker (`unit_page_specs.py`): 63 specs added or changed since 2.81.2, 0 without the marker
- [x] the count of texts that stay in Hebrew was made again on the merged tree, and every new one is known by name: at `a61520efeb` against 2.81.2. English lacks the same 4 keys as before, all four by design. Texts kept in Hebrew on purpose: 1022, were 1018; new: the four names of the area "Shift" in `i18n/nav-labels.ts` (their translations stand beside them) and one text in `screens/system-index.ts`; one moved from `tickets/contacts-directory.ts` to `tickets/contact-form.ts`, one is gone from `screens/water/page-alerts.ts`

## 8. The release gate and the publish (2026-12-27)

## 8. The release gate and the publish (2026-12-27)

* **Run 1, full (`tr2820r1`):** at `7689dbf6c6`, 26.12 18:07 to 22:54 UTC, 286 min: **FAIL**. What it found was corrected on the way to `f3f1d15f65`, and the whole gate ran again.
* **Run 2, full (`tr2820r2`):** at `f3f1d15f65`, 12:06 to 16:26 UTC, 259 min: **FAIL, 29 browser tests in three files.**
  Server 61,749 passed, none failed, 40 skipped. Screens on the build 38,371 passed; on the development server 1,663; on the fixture server 324; pictures 542 compared by pixels and 72 more. 43 browser tests failed once and passed when they ran again alone.
  * `unit-meters-rows-tall-2820` (20) and `evidence-presence-count-2400` (8): a cleaning job of the test server ends every test tool that is older than four hours, and it did not recognise the running gate. At 16:15 UTC it ended the development server and the preview server of the gate; the job's own log names both. The same happened in run 1 at 22:15 UTC. The job was corrected: it recognises a gate and waits seven hours. `evidence-presence-count-2400` then passed on the same commit, 8 of 8.
  * `pay-details-confirm-2800` (1): the test read the question before it had opened. 7 of 20 repeats failed; with a wait for the question the whole file passed 15 times (105 of 105).
* **A fault of the product that the gate did not find:** a WhatsApp message with a quotation mark that stands alone, or with an hour or a number inside quotation marks, could not be read by the recognition of danger of this tree, and no report was opened. 2.81.2 does not have it. An independent reading compared 68,221 texts on both versions. Corrected in `21c312a405`; `16d4454edd` adds that a message whose recognition fails is opened as urgent instead of being lost.
* **After run 2, `bf89c21555`:** those two commits and the wait in `pay-details-confirm-2800`: two files of the server and three test files. No source of the screens changed.
* **Run 3, follow-up (`tr2820r3`), with the owner's approval:** at `bf89c21555`, 16:43 to 17:33 UTC, 50 min: **PASS**.
  Server 22,793 passed in 757 files, 27 skipped; screens on the build 1,113, on the development server 65, on the fixture server 1, and the static checks. No failure and nothing flaky. The three files that failed in run 2 and the 13 files around the recognition of danger were in it. The pictures were not run again: no source of the screens changed since run 2.
* **The short checks** ran again at `bf89c21555`: types, lint (0 findings), unused code, sizes, the ratchets, the wire types and the list of the routes (2,315, none changed); 107 files that read the source code; 105 tests of the water alerts; 7,919 unit tests of the screens and the specs of the tabs and the pages. All passed.
* **What this version changes on the server:** migrations 0270 to 0275. An upgrade of a database of 2.81.2 with rows was tested before the cut (section 5).
* **Not measured:** no real site and no real WhatsApp message; sending was simulated.
* Nothing was installed at a site.
