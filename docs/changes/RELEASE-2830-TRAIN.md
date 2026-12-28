# RELEASE-2830-TRAIN - the train of 2.83.0

Branch `local/TRAIN-2830-NEXT8`, on 2.82.0 (`release/2820-all`, `ca6a901159`). It stands on `d4ed0571c2` (`local/TRAIN-2830-NEXT7`), `97dd137db7` (`local/TRAIN-2830-NEXT6`), `31eaa88525` (`local/TRAIN-2830-NEXT5`), `ef999bf271` (`-NEXT4`), `9c1e58e3c2` (`-NEXT2`) and `ca126f4c05` (`-NEXT`); those are
frozen, because the short checks on the test server read them. The train is the trial tree itself: what was tried is what ships. Plain merges only.

New migrations: `0276_report_stickers.sql`, `0277_intake_draft_stickers.sql`, `0278_report_sticker_reports.sql`, `0279_sticker_danger_answer.sql`, `0280_bill_payments.sql`, `0281_bill_credit_uses.sql`, `0282_sticker_rings.sql`.
The branches carry other numbers; the numbers of the tree hold (section 2).

## 0. In the train

A row without a merge of its own came inside the merge of the row that is named.

| # | Row | Branch heads | Commits |
|---|---|---|---|
<!-- in the train -->
| 1 | AREA-RULE-2830 | `4152830125` | `43b7d2a1df`, `40f18dcc62` |
| 2 | PLACE-GUARD-2830 | `4152830125` | with AREA-RULE-2830 |
| 3 | PLACE-DENY-NOTICE-2830 | `4152830125` | with AREA-RULE-2830 |
| 4 | NOTICES-PLACE-2830 | `4152830125` | with AREA-RULE-2830 |
| 5 | RULES-DEVICES-2830 | `4152830125` | with AREA-RULE-2830 |
| 6 | ALARM-PAGES-2830 | `4152830125` | with AREA-RULE-2830 |
| 7 | ROUTE-SCAN-2830 | `f2d05f082c` | `d7e6233df7` |
| 8 | TICKET-QUEUE-ALONE-2830 | `13c15de253`, `1652d1034b` | `fd9f8a9540`, `44c7e6ba9e` |
| 9 | REPORT-STICKER-2820 | `711be370c4`, `302522960a` | with STICKER-DANGER-SCREENS-2830 |
| 10 | STICKER-SCREENS-2820 | `711be370c4`, `302522960a` | with STICKER-DANGER-SCREENS-2830 |
| 11 | STICKER-DANGER-ASK-2830 | `37cd0eaafb` | `bde469d97f` |
| 12 | STICKER-DANGER-SCREENS-2830 | `711be370c4`, `302522960a` | `f0b59f175a`, `d6fbfd9ee1` |
| 13 | STICKER-BACKUP-NAMED-2830 | `7558c08355` | `c5f2705998` |
| 14 | SHIFT-FOLLOWUPS-2830 | `9cbcb894c8`, `993f111fc9` | `40e396f311`, `dbac5cbf87` |
| 15 | SHIFT-REMINDER-HOUR-2830 | `993f111fc9` | with SHIFT-FOLLOWUPS-2830 |
| 16 | REQUIRED-FIELD-SEEN-2830 | `4c0e664d37`, `7cecbdd0d5` | `c78798f1e0`, `6ba59335bf` |
| 17 | DAYS-NOT-BILLED-ALERT-2830 | `05ff9e45cf`, `8edd2de165` | `b1cb8bb39d`, `0dfd95ac31` |
| 18 | WATER-PART-MEASURED-HOLD-2830 | `fc1bc0a600` | with ELEC-PART-MEASURED-HOLD-2830 |
| 19 | ELEC-PART-MEASURED-HOLD-2830 | `77b3a7e2fc`, `fc1bc0a600` | `c8c78fa417`, `78554fb512` |
| 20 | BILL-NO-PAY-DETAILS-2830 | `302522960a` | with STICKER-DANGER-SCREENS-2830 |
| 21 | BILL-PUT-BACK-LIMIT-2830 | `302522960a` | with STICKER-DANGER-SCREENS-2830 |
| 22 | BILL-PAID-AMOUNT-2830 | `6e9935e8b2` | `315542712e` |
| 23 | BILL-CREDIT-NEXT-2830 | `6e9935e8b2` | with BILL-PAID-AMOUNT-2830 |
| 24 | BILL-PAYMENT-TELL-2830 | `6e9935e8b2` | with BILL-PAID-AMOUNT-2830 |
| 25 | BILL-RESTORE-COUNT-2830 | `6e9935e8b2` | with BILL-PAID-AMOUNT-2830 |
| 26 | BILL-DATES-CHECK-2830 | `6e9935e8b2` | with BILL-PAID-AMOUNT-2830 |
| 27 | BILL-MARK-CUSTOMER-2830 | `6e9935e8b2` | with BILL-PAID-AMOUNT-2830 |
| 28 | BILLS-TIME-BUDGET-2830 | `9496923fc1` | `e6bb20d457` |
| 29 | CUSTOMER-RESIDENT-VIEW-2830 | `f842ad091d`, `f2016c6181` | `c14d52b5cb`, `4e9f043e4b` |
| 30 | BACKUP-HONEST-REST-2830 | `05688248f6` | with ONCE-REST-2830 |
| 31 | ONCE-REST-2830 | `f1437818a3`, `9cfc09ece8`, `05688248f6` | `878e96de01`, `1ee7d49f5b`, `b91f6d4ee9` |
| 32 | LOAD-FAILED-REST-A-2830 | `05e3feb450`, `764033a577` | `7ab6f8d987`, `5be56702f7` |
| 33 | LOAD-FAILED-REST-B-2830 | `ac8924728b` | `eea9a14bf3` |
| 34 | CALENDAR-LOAD-FAILED-2830 | `f2abaf4e7f` | `899c9ea0f7` |
| 35 | CALENDAR-DISPLACE-GUARD-2830 | `66b2ffe9c0` | with CALENDAR-ROOM-MOVE-2830 |
| 36 | CALENDAR-ROOM-MOVE-2830 | `00725a1a89`, `b8352561da` | `5a9206485e`, `160e57296f` |
| 37 | SCHEDULE-CREATE-UNKNOWN-2830 | `0128500986` | `dbc465f4e7` |
| 38 | PEOPLE-WRITES-OPEN-2830 | `2cd469d061`, `f89a49ebad` | `bb77d049b0`, `291e4d4007` |
| 39 | CALL-ON-WALL-KIOSK-2830 | `3950216d25`, `7f9c171b70` | `cdebef0994`, `2dd27d9ec5` |
| 40 | RESULTS-FIT-2830 | `16d3e61d78` | `71457e21a8` |
| 41 | LIST-FIT-REST-2830 | `a9381468bb` | `0f5a1dd7c0` |
| 42 | BILLS-REDS-N2-2830 | `4c4c9ff73b` | `831e08f06c` |
| 43 | FIX-UNITS-SHIFT-2830 | `79666863dd` | `0222394160` |
| 44 | FIX-UNITS-CALENDAR-2830 | `c8c3c779dc` | `81776fe1be` |
| 45 | FIX-UNITS-STICKERS-2830 | `f5b2a61d30` | `71297d6bec` |
| 46 | FIX-BACKUP-TEST-2830 | `7546a7afd8` | `dc93b45a78` |
| 47 | RESIDENT-VIEW-SUMS-2830 | `c3a0bda443` | `3ff44cf8d7` |
| 48 | FIX-ISSUE-DIALOG-FIT-2830 | `03b41cc242` | `d1fce0dfc0` |
| 49 | FIX-KIOSK-MEASURE-2830 | `aaf5dacf6c` | `ff0019dd9f` |
| 50 | BILL-CREDIT-KEPT-2830 | `edc49576a5`, `9a0a9b1833` | `b876eebe3b`, `6a6027eb41` |
| 51 | BILL-WINDOWS-DIRECTION-2830 | `2194fcc352` | `106230b1af`, in `db569dd4c2` |
| 52 | METER-LEVEL-SPEED-2830 | `5d37f5c1a8` | `1821e46a8d`, in `db569dd4c2` |
| 53 | TURNOVER-WAITS-WHY-2830 | `c301d2d94a` | `c9e8dbc0d5`, in `db569dd4c2` |
| 54 | METER-OPENING-READING-2830 | `24fd08ec31` | with WATER-OPENING-READING-2830 |
| 55 | WATER-OPENING-READING-2830 | `1182b9b4d6` | `5707f8128f`, in `db569dd4c2` |
| 56 | OPENING-READING-CORRECTED-2830 | `7931461d62`, `6192eab978` | `93f5e43543`, `db569dd4c2` |
| 57 | BACKUP-CHECKED-2830 | `af24233096` | with LOST-EDITS-REST-C-2830 |
| 58 | BACKUP-ROWS-2830 | `1c8d13f6b8` | with LOST-EDITS-REST-C-2830 |
| 59 | LOST-EDITS-REST-2830 | `70428fead6`, `b8efca1eed`, `5c6192dcbb`, `65150a5f4f`, `d95888dbea`, `a78b95636e` | with LOST-EDITS-REST-C-2830, `c02452a272`, `110c6038e3`, `dedfec2712`, `d582da3a81`, `f2fb4849cc` |
| 60 | LOST-EDITS-REST-B-2830 | `ebcd4c99ec`, `7d6632532c` | with LOST-EDITS-REST-C-2830, `893a47abd5`, `ad7616be77` |
| 61 | LOST-EDITS-REST-C-2830 | `a53b319396`, `9eea50c076` | `6e193b21fd` |
| 62 | CALENDAR-COUNT-SPLIT-2830 | `aa08112412`, `9798cb17a5` | `9d21d755e5`, `38f6a8d475` |
| 63 | LANG-LOADS-ONCE-2830 | `8b2b56917f` | `2e7a2703e7`, `8b2b56917f` |
| 64 | FIX-STICKER-LIMIT-TEXT-2830 | `634eb00f86` | with STICKER-RING-CAP-2830 |
| 65 | STICKER-RING-CAP-2830 | `4429b6dc77`, `088402070c`, `327f1a0b37` | `8b1474d7f5`, `d2944ae6d5`, `1dbf93443f` |
| 66 | NOTICE-LENGTH-2830 | `e74ca33ddf`, `b4aeb28cda` | `09cd8ae3b0`, `6d205bb492` |
| 67 | ENTRY-BUDGET-2830 | `bcc28966fd` | `31eaa88525` |
| 68 | CALENDAR-TOLD-2830 | `df8d80b313` | `1685b148f7` |
| 69 | PAGE-ACCESS-SELECT-2830 | `1c44d1bbd9` | `ebf0d09e18` |
| 70 | LIVE-SPECS-2830 | `f44a4db3fd` | `ed1ba96664` |
| 71 | UNIT-REDS-2830 | `1ebc05899c` | `7628df185f` |
| 72 | BUTTON-DISABLED-2830 | `342e2f7b22` | `1167188b96` |
| 73 | HOME-CONFIRM-DOUBLE-2830 | `1a103801f2`, `2f91c8dc2c`, `8c03fd1ec1` | `dc2aac8684`, `f52c790f6a` |
| 74 | HOLIDAY-KIND-2830 | `da86479f42`, `69ede45b49` | `e4a2bb147c` |
| 75 | DOOR-LISTS-2830 | `a11874d2bb`, `fd3d1c79aa` | `086f0d94fc` |
| 76 | AREA-RULE-DOORS-2830 | `53e7b5bc96` | `4cb1a21020` |
| 77 | BACKUP-START-HERE-2830 | `32eb98faba` | `1fb1b51fa6` |
<!-- end of the rows in the train -->

What each one is:

- AREA-RULE-2830: a setting decides whether a device follows its mark on the map or its area
- PLACE-GUARD-2830: one comparison for every change of the place of a device, an area or a floor
- PLACE-DENY-NOTICE-2830: one notice to the administrators after the upgrade
- NOTICES-PLACE-2830: a notice to a floor is decided on that floor
- RULES-DEVICES-2830: the devices of an alarm rule follow the reach of whoever reads it
- ALARM-PAGES-2830: closing both alarm pages takes the alarm off every screen, or off those pages alone, by a setting
- ROUTE-SCAN-2830: the scan of the page routes keeps every function that asks for a permission (tests)
- TICKET-QUEUE-ALONE-2830: one message of a request never holds the messages after it
- REPORT-STICKER-2820: a fault-report sticker that anybody may scan; every report waits for a person; off at first
- STICKER-SCREENS-2820: the screens of the stickers
- STICKER-DANGER-ASK-2830: a serious report without words rings at night only after "is a person in danger now?" was answered yes
- STICKER-DANGER-SCREENS-2830: that question on the report page, its setting and the queue
- STICKER-BACKUP-NAMED-2830: the tables of the stickers in what a backup holds
- SHIFT-FOLLOWUPS-2830: a date more than a year ahead is said, a limit of open requests to swap, reminders to a worker of the team; server and screens (`SHIFT-FOLLOWUPS-2850.md`)
- SHIFT-REMINDER-HOUR-2830: "due soon" goes to the shift that will do the task
- REQUIRED-FIELD-SEEN-2830: a form that is not saved because of a field goes to that field
- DAYS-NOT-BILLED-ALERT-2830: a notice about days that no bill will have
- WATER-PART-MEASURED-HOLD-2830, ELEC-PART-MEASURED-HOLD-2830: an automatic bill of a part of the period waits for a person, with a setting for each kind
- BILL-NO-PAY-DETAILS-2830: the issue dialog says that the bill will not tell how to pay
- BILL-PUT-BACK-LIMIT-2830: a jump that is put back does not leave the other one on the bill
- BILL-PAID-AMOUNT-2830: how much was paid, and taking a payment back
- BILL-CREDIT-NEXT-2830: what was paid above a bill comes off the next one (with BILL-CREDIT-ONCE and BILL-CREDIT-MARK)
- BILL-PAYMENT-TELL-2830: telling the resident that a payment was cancelled
- BILL-RESTORE-COUNT-2830: a restore says how many payments it deletes
- BILL-DATES-CHECK-2830: the day a bill was sent and the day it was paid are checked
- BILL-MARK-CUSTOMER-2830: a payment that is taken back leaves the mark of another customer
- BILLS-TIME-BUDGET-2830: leak alerts do not wait for the bills
- CUSTOMER-RESIDENT-VIEW-2830: what the residents' app shows the people of a customer, on the customer's card
- BACKUP-HONEST-REST-2830: the health and the readiness pages say what a backup misses; the server can start a new count of the measurements, and the button that asks for it is BACKUP-START-HERE-2830
- ONCE-REST-2830: a backup and a temperature report that are asked for again happen once
- LOAD-FAILED-REST-A-2830, LOAD-FAILED-REST-B-2830: a read that failed is said, not shown as "none"
- CALENDAR-LOAD-FAILED-2830: what the calendar did not read is not shown as free
- CALENDAR-DISPLACE-GUARD-2830: a booking is displaced only when the request names it
- CALENDAR-ROOM-MOVE-2830: a booking that moves or comes back asks for its rooms by the rules of a new booking
- SCHEDULE-CREATE-UNKNOWN-2830: a schedule whose answer was lost is read back and never sent twice
- PEOPLE-WRITES-OPEN-2830: writes to people without a clear answer are counted in the health report
- CALL-ON-WALL-KIOSK-2830: a call from a door station on a wall display and on the kiosk page, off at first
- RESULTS-FIT-2830: a page of a list is what its panel holds
- LIST-FIT-REST-2830: the list of the camera wall and the cards of the stations hold whole rows
- BILLS-REDS-N2-2830, FIX-UNITS-SHIFT-2830: tests of the merged tree
- FIX-UNITS-CALENDAR-2830: the list of the bookings that give way has the colours of its page, and two tests
- FIX-UNITS-STICKERS-2830: a sticker action is said to be done once the list shows it
- FIX-BACKUP-TEST-2830: a test of the backups does not depend on the second in which they are made
- RESIDENT-VIEW-SUMS-2830: the customer's card shows the sum of a bill as the residents' app shows it
- FIX-ISSUE-DIALOG-FIT-2830: the issue dialog does not scroll when missing payment details stand beside other bills and readings
- FIX-KIOSK-MEASURE-2830: a test reads the place of the call card after its entrance
- BILL-CREDIT-KEPT-2830: the retention years do not take a bill while money of the customer hangs on it
- BILL-WINDOWS-DIRECTION-2830: the windows of a bill read in the right order in English
- METER-LEVEL-SPEED-2830: the hourly deletion of old readings goes meter by meter
- TURNOVER-WAITS-WHY-2830: the turnover window says why the last bill of the customer who left waits
- METER-OPENING-READING-2830: what a typed reading adds is said before it is saved
- WATER-OPENING-READING-2830: an opening reading in the draft of a water bill; a reading that changes nothing is not said to be saved, and whether the reason is told is a setting
- OPENING-READING-CORRECTED-2830: the opening reading of a meter is typed in the draft of a corrected bill
- BACKUP-CHECKED-2830: an archive is read back before it counts, and a copy outside the computer that failed is sent again
- BACKUP-ROWS-2830: the approval of the texts of the backup (documents; `test_backup_honest_rest_2830.py` reads them)
- LOST-EDITS-REST-2830, -B, -C: more forms and lists that two people have open at once keep what both saved
- CALENDAR-COUNT-SPLIT-2830: a series with a number of dates that is edited from a date on keeps its number, and is compared on the dates that are stored
- LANG-LOADS-ONCE-2830: the specs that look at a page in English open it in English, with one load (tests only)
- FIX-STICKER-LIMIT-TEXT-2830: the window of a sticker shows the limits that the server keeps
- STICKER-RING-CAP-2830: how often the reports of the stickers may ring; what does not ring still waits in the queue
- NOTICE-LENGTH-2830: two notices whose end was cut are shorter, and a test measures every notice whose text is fixed
- ENTRY-BUDGET-2830: the sections of "my account" and the demo's sites are fetched on demand; the entry chunk is under its budget again, and the budget did not change
- CALENDAR-TOLD-2830: the calendar does not promise a message that is not sent, and says who has to be told (wording only)
- PAGE-ACCESS-SELECT-2830: the lists of the page access screen show the choice that is applied, also after a cancel
- LIVE-SPECS-2830: two specs that need a live backend: a fresh page for the next tab, and an address that names its rows (tests only)
- BACKUP-START-HERE-2830: the button that starts a new count of the measurements of a backup
- AREA-RULE-DOORS-2830: opening a door or a lock has its own setting; by default the area decides
- UNIT-REDS-2830: the card of a water meter says that a reading was saved only after it was read again; the settings screen is under its budget again
- BUTTON-DISABLED-2830: a button that is off takes no press beside it; arming and the emergency announcement check it themselves
- HOME-CONFIRM-DOUBLE-2830: the "yes" of a question in the home interface, and of the door question of a call, counts only once the question has stood for 800 ms, so a double tap does not answer it
- HOLIDAY-KIND-2830: the lists of the holidays of the door windows show the kind of day that is saved or that will be saved
- DOOR-LISTS-2830: in the emergency panel of the doors the lists show the value of the form; after a save the place stays and the person is empty

## 1. A fault of 2.82 that is corrected here: a room could be booked twice

2.82.0 has it. A booking may hold rooms beside the calendar it stands in. A new booking is compared in every one of them. A change of its time, and the undo of its delete, were compared in its own calendar
alone, and the other rooms went along as approved:

| Way | In 2.82 | Here |
|---|---|---|
| A booking is moved | its other rooms moved along without a comparison | every room is compared as in a new booking; a taken room refuses the move and nothing is written |
| A booking is made longer | the same | the same; the time that an approved room already gave is not asked for again |
| A series, whole or from a date on | the same, for every date | the rooms are compared for the dates of the series, unless it only ends earlier |
| The undo of a delete | the booking came back with its rooms, also when one was booked meanwhile | 409 `conflict`; a room that was not approved yet comes back waiting |

Rows: CALENDAR-ROOM-MOVE-2830 and CALENDAR-DISPLACE-GUARD-2830. The upgrade does not look for rooms that were already booked twice and does not change them.

CALENDAR-COUNT-SPLIT-2830: "from a date on" no longer adds dates at the end of a series with a number of dates, and a date that was taken out stays out.

Left for CALENDAR-REST-2850, in 2.82 too: a change of the holiday rule or of the time zone is not compared (no screen sends them); repeating maintenance that expired and is reopened by one room brings its approved room back without a comparison.

## 2. Migrations

| Number here | On its branch | What | Guarded |
|---|---|---|---|
| `0276_report_stickers.sql` | 0278 | the stickers | no |
| `0277_intake_draft_stickers.sql` | 0279 | the sticker of a draft | no |
| `0278_report_sticker_reports.sql` | 0280 | the reports of a sticker | no |
| `0279_sticker_danger_answer.sql` | 0286 | the answer to "is a person in danger now?" | no |
| `0280_bill_payments.sql` | 0283 | the payments of a bill | yes |
| `0281_bill_credit_uses.sql` | 0284 | what a credit covered | yes |
| `0282_sticker_rings.sql` | 0282 | the rings that reports of stickers raised | no |

282 in all, without a gap or a number that is there twice (`tests/test_migration_numbers_2830.py`). A database that a branch of the stickers or of the payments ran under the old numbers does not upgrade by
itself; this is about development databases alone, no release had them.

## 3. What was born in the merges

- `43b7d2a1df` ALARM-AREA-RULES-2830: services/shifts/alerts.py: the line of ALARM-PAGES-2830 and the register_reset of 2.82, both
- `bde469d97f` STICKER-DANGER-ASK-2830: services/tickets/outbox.py: a step answers None, as in TICKET-QUEUE-ALONE-2830
- `438e994349` the migrations of the stickers follow 0275
- `c8c78fa417` ELEC-PART-MEASURED-HOLD-2830: ten files, both sides; the reasons payment_marked (2.82) and part_measured
- `bb77d049b0` PEOPLE-WRITES-OPEN-2830: services/health_report.py: both checks stay out of the fleet status
- `e6bb20d457` BILLS-TIME-BUDGET-2830: services/before_issue.py: the imports of both sides
- `42318e4aa7` two sentences of the customers' office had two English texts; the one of 2.82 stays
- `ca126f4c05` a refund is expected in the published English wording
- `315542712e` the migrations of the payments follow the stickers
- `eb6c8de7e7` BILL-NO-PAY-DETAILS-2830 beside BILL-CREDIT-NEXT-2830: a bill that a credit covers does not ask how to pay
- `4c4c9ff73b` BILL-NO-PAY-DETAILS-2830: an older test of the whole refusal of an issue expects the missing payment details to be told before it, not in it
- `69442bf90c` the guard of the moves is always run by the gate, and a remark in the schedules is not read as a call
- `f535e39db5`, `9c1e58e3c2` the wire types, the list of the routes and the counts of the texts of the merged tree

- `c9e8dbc0d5` TURNOVER-WAITS-WHY-2830 beside ELEC-PART-MEASURED-HOLD-2830: the window has a sentence for `part_measured` too
- `70428fead6` LOST-EDITS-REST-2830 beside NOTICES-PLACE-2830: the new change of a board asks what its save asks
- `f2fb4849cc` one place where both sides changed a line: `screens/insights-settings.ts` in `d582da3a81`, the name of the language and the choice that is shown
- `ed3027dc08`, `6192eab978` OPENING-READING-CORRECTED-2830: an import that its branch missed; the tests of 2.81 and 2.82 know the three new fields of a typed reading and the new rule for a corrected bill
- `52d14235e7` eight names that only their own file uses are not exported: the check of the unused exports was red on the merged tree
- `ad7616be77` LOST-EDITS-REST-B-2830: the router of the presence has a model for one route only, so it stands among the routers that are modelled in part; `test_wire_routers_e_2480` was red on the merged tree

The rows 51 to 61 were left out of the table of the branches and were found on the night of 28.12.2026.

## 4. Not in 2.83

| Row | Head | Goes to | Why |
|---|---|---|---|
| BILLS-MEASURED-2830 | `d722a68b63` | closed | Taken out in `25bac47f9c`. Measured in six sizes of a window: on a tablet the page stops scrolling and shows 3 to 7 bills instead of 8 to 13, and on a computer it loses a row that fits. In its place, in 2.85, a small correction of the count in electricity |
| Another department for a sticker that exists | - | 2.85 | Not built |
| The issue dialog in English | - | 2.85 | A known limit: with everything that can stand in it at once, the dialog still scrolls in English |
| INTAKE-KINDS-ACCEPTED-2830 | `cc563a240f` | open | A decision of the owner is waited for |
| AUTOMATIONS-WRITE-UNKNOWN-2830 | `f611531156` | open | An analysis and a failing test only; not approved |

2.84 is the infrastructure alone, so nothing that is left out of 2.83 goes there.

## 5. What a person sees

- **Bookings:** when a booking is moved, made longer or brought back, one date or a series, its other rooms are compared too, and a taken room refuses the change. Whoever approves sees every booking that gives way, and only those give way. A series that is changed from a date on keeps the number of its dates. What did not load is not shown as free.
- **Bills:** a payment is written with its sum and can be taken back; what was paid above a bill comes off the next one; a payment has a day that makes sense; a bill for a part of the period waits for a
  person; days that no bill will have are told; before a bill is issued the screen says when it does not tell how to pay.
- **Meters:** the opening reading of a water or an electricity meter is typed in the draft of the bill, a corrected bill too; what it adds is said before it is saved.
- **Customers:** the card of a customer shows what the residents' app shows each of his people; when a customer is replaced, the window says why the last bill of the one who left waits.
- **Stickers (off at first):** a sticker on a lift or a place; whoever scans it says what happened, and a person approves it. A report of danger rings, and how often is limited; what does not ring is told once and waits in the queue as urgent.
- **Shift:** "due soon" reaches the shift that will do the task; a date more than a year ahead is said; a limit of open requests to swap.
- **Wall display and kiosk (off at first, for each screen):** a call from an entrance is shown, with nothing to press.
- **Alarm and maps:** two settings: what closing the alarm pages means, and whether a device follows its mark on the map or its area.
- **Backups and reports:** a second press after a lost answer does not make a second backup or send a second report; the health and the readiness pages say when files or measurements are missing from a backup; a restore says how many payments it deletes. An archive is read back before it counts, and a daily copy outside the computer that failed is sent again after 1, 3 and 8 hours.
- **Everywhere:** two people who have the same settings open both keep what they changed, and what both changed is asked about; a form that is not saved goes to the field that is missing; a list that did not load says so and offers to try again; rows are not cut at the foot of a panel.

## 6. Before the cut

An open line stops the closing of the release.

Done:

- [x] 2.82.0 is published and `release/2820-all` is merged into the tree (`ffc88f01b3`)
- [x] the tree has every head and every merge of the table: 143, none is missing (28.12.2026, at `f2fb4849cc`)
- [x] STICKER-RING-CAP-2830: its last head `327f1a0b37` is read and merged, and it has its lines here and in the changelog
- [x] every unit spec that opens a page has its marker: 39 were added or changed since 2.82.0, one opens a page, none is without it
- [x] the short checks on the test server (section 7)
- [x] an upgrade of a database of 2.82.0 with rows, on the test server at `110c6038e3` (28.12.2026): bills of electricity and water, bookings with their dates and rooms, requests that wait, blocks, marks on the map, customers and meters have the same rows, sums and states before it, after it and after a second start; every step of the new migrations was stopped and went on (at `8b1474d7f5`)
- [x] the owner approved the texts of BACKUP-HONEST-REST-2830 (26.12.2026)
- [x] the owner approved on 28.12.2026: the rule of the doors (AREA-RULE-DOORS-2830), the texts of PLACE-DENY-NOTICE-2830 and ALARM-PAGES-2830 (one notice each to the administrators after the upgrade) and of PEOPLE-WRITES-OPEN-2830, and the look and the texts of BACKUP-START-HERE-2830
- [x] the texts of TURNOVER-WAITS-WHY-2830 and of STICKER-RING-CAP-2830 were on the same page of questions and he did not answer them: by his standing rule the recommendation is taken, and he may still change them
- [x] the changelog: no line of the section of 2.83.0 is marked any more; its heading loses the word DRAFT with the version commit
- [x] the rows are registered (`register_2830.py --write`, then `scripts/project_status.py --write`)
- [x] the version (`ff79e9437e`) and the interface, built on the test server from it (`d8d4567a85`)
- [x] the pictures were compared on the built interface: 587 passed and 3 fell, all of the card of the legacy import on a phone, one pixel lower. BACKUP-START-HERE-2830 adds a row of settings above that card. The six pictures of the card on a phone were made again, and compared once more: 6 passed. The matrix: 75 passed

## 7. Checks so far

On the workstation, on the merged tree: the three type checks at `ca126f4c05`, and the application's own at `b91f6d4ee9`; the numbers of the migrations; `test_bill_no_pay_details_2830`, `test_backup_left_out_2820`
and `test_bill_payments_backup_2830`; the counts of the texts, the missing translations and the texts of the errors at `9c1e58e3c2`; `test_place_deny_2830` and `test_gate_always_run` on the correction `69442bf90c`. All passed.

On the test server (27 and 28.12.2026), files and checks: at `ca126f4c05` 424 passed and 14 failed, at `9c1e58e3c2` 554 passed and 9 failed, at `4a48022fd2` 40 and at `ef999bf271` 35 passed, none failed. Every file that failed passed on a later head, but `scripts/project_status.py`: it waits for the rows to be registered on the last head.

At `b60645e9aa` 131 passed and 9 failed, all in or because of the forms of LOST-EDITS-REST-2830, -B and -C. They were corrected in `5c6192dcbb`, `65150a5f4f`, `d95888dbea` and `a78b95636e`.

On the test server at `d95888dbea`, the branch of the forms: 19 of 20 passed; the one is two cases of a phone, corrected in `a78b95636e`. At `d582da3a81`, the merged tree: 17 of 18 passed, and the one is the same two cases. At `f2fb4849cc`, the code of this version, what changed since: 7 of 7 passed, with that file (33 of 33).
At `f863e92c67`, the same code: 19 of 19 passed, the server tests of the forms and the pages that had not run since their last corrections.

On the workstation at `d582da3a81`: the wire types, the missing translations and the texts of the refusals, the list of the routes, the inventory of the errors and ESLint passed; at `f2fb4849cc` ESLint passed on the two files that changed.

At `52d14235e7`, on the test server: the unused exports, the three type checks, ESLint on what changed since 2.82.0, the specs of the tabs and of the page access (39), and the 120 server files that read the code or the water: 118 passed. One of the two is corrected in `ad7616be77`, where it passed; the other, `test_release_check`, waits for the build.
At `798fca0f3d`, the product code of ENTRY-BUDGET-2830, on the test server: the entry chunk is 693,734 B gzip against 699,000; the unused exports, the types and `unit-entry-chunk` passed. At `bcc28966fd`, on the workstation: `entry-budget-2830.spec.ts` 15 of 15 at the three sizes.

`evidence-presence-2280-layout.spec.ts`, against a real backend on the test server at `d582da3a81`: 30 passed.

In the morning of 28.12, on the test server, from lists of 85 files: 82 passed, one failed and two were skipped as a whole.
- At `31eaa88525`, 57 of 60. `evidence-access-tokens.spec.ts` failed in one case that only takes pictures: a fault of the spec, corrected in `83d14084d5`; there 8 of 8 passed on the workstation, and on the server it did not run again.
- AREA-RULE-DOORS-2830 at `53e7b5bc96`, which is not in this train: 6 of 6. PAGE-ACCESS-SELECT-2830 at `1c44d1bbd9`: 2 of 2. CALENDAR-TOLD-2830 at `df8d80b313`: 17 of 17.
- NOT_RUN: `evidence-home-screen.spec.ts` (75 cases) and `evidence-wiskey-embed.spec.ts` (87) need `SW_LIVE=1`.

At `31eaa88525`, the short checks passed: the wire types, the strictness of the requests, the contract of the errors, the translations, the counts of the texts, the waits of the specs, and ESLint on the application and on all the specs. ruff found an
import and a name that nothing uses; it is clean from `4aaa48c6e4`. `release_check` stays red until the version is built.

The whole set of unit specs at `31eaa88525`: 8,054 passed, 5 failed, 36 skipped. Two of the five are corrected in `377ae8b330` and `408e9797c4`, where the two files passed (7 of 7 and 11 of 11). The other three are corrected by UNIT-REDS-2830 (`1ebc05899c`).
The unit specs that open a page, at `31eaa88525`: 268 passed, 17 failed, 261 skipped, with no development server. The five files of the 17, with one: 39 passed, 14 skipped, one failed; the 16 of the sign-in screens passed there.
The 11 files of the list that needs a development server: 147 passed, 7 skipped, none failed.
NOT_RUN: `unit-plan-3d-determinism.spec.ts`, the one that is left: the tree on the test server has no `docs/evidence`, where its base pictures are. It runs in the full gate.

The comparison of the pictures at `31eaa88525`: 590 passed, 89 skipped, none failed; the matrix of the screens, 75 of 75.

At `408e9797c4`, the five server files of the stickers and of the costs of a request passed. The browser specs of UNIT-REDS-2830 passed on the test server (12 of 12 rows of the list); its six unit files, on the merged tree at `7628df185f`, on the workstation:
57 passed, 4 skipped. BUTTON-DISABLED-2830 at `342e2f7b22`, on the workstation: its two unit files 31 of 31, 83 unit checks near it, and the types. NOT_RUN there: its browser specs.

At `97dd137db7`, on the test server: the whole set of unit specs, 8,092 passed, none failed; of the list of what changed, 71 rows passed and one was skipped as a whole (`evidence-backup.spec.ts`); the unused exports, the types and ESLint passed;
the files that need a development server, 147 passed, none failed; the five files of the pages, 39 passed. On the workstation the short checks passed. NOT_RUN there: `unit-plan-3d-determinism.spec.ts`.

HOME-CONFIRM-DOUBLE-2830 at `8c03fd1ec1`, on the workstation: its unit file, 30 of 30.

At `8eaea4cc04`, on the test server: the whole set of unit specs, 8,092 passed and 30 failed, all 30 in the unit file of HOME-CONFIRM-DOUBLE-2830 as it was before `8c03fd1ec1`. The whole set did not run again on `d4ed0571c2`; there the file as it is now passed, 30 of 30. Of the checks of that row, 147 passed,
10 were skipped as a whole and 3 failed, for the environment or in a spec that was out of date. The 17 failures of the unit specs that open a page are the same as before. A trial tree on `d4ed0571c2` with AREA-RULE-DOORS-2830 and BACKUP-START-HERE-2830 (`86e88c95ce`): of 39 checks, 38 passed and one was skipped as a whole (`evidence-backup.spec.ts`).

HOLIDAY-KIND-2830 and DOOR-LISTS-2830, their unit files on the test server: 5 of 5 and 4 of 4; on the code before, 2 of the 5 and 3 of the 4 failed, as expected.
On their branches (`69ede45b49` and `fd3d1c79aa`), on the test server: ten more checks each, the three type checks, five unit files and two browser files of the door screens at the three sizes; all passed.

At `57326557a6`, the tree with these two rows, on the test server: the whole set of unit specs, 8,131 passed, none failed, 36 skipped; the three type checks, ESLint on the source and on the tests, the static checks and the build passed;
the entry chunk is 693,942 B gzip against 699,000. The unit specs that open a page, with no development server: 268 passed, 17 failed, 261 skipped, and none of the 17 is new. The five files of those 17, with a development server: 39 passed, 14 skipped and one failed,
`unit-plan-3d-determinism.spec.ts`, which has no base pictures there and runs in the full gate. `evidence-fix-mh3-2571.spec.ts`, with a build: 12 passed, 54 skipped. NOT_RUN on this tree itself: the browser specs of the doors; they ran on the two branches.

A trial tree on `57326557a6` with AREA-RULE-DOORS-2830 and BACKUP-START-HERE-2830 (`1a7789ab2e`), before the owner answered, on the test server: of 40 checks, 39 passed and one was skipped as a whole (`evidence-backup.spec.ts`).
The trial tree is not the tree that ships. NOT_RUN on it: the whole set of unit specs.

At `afedcd8f8b`, on the test server: the 25 server test files of the rule of the doors, the places and the devices, 655 passed, none failed; ruff passed. The new case of `test_area_rule_doors_2830.py` fails on the rule as it was before that commit.

NOT_RUN: `evidence-backup.spec.ts` needs `SW_LIVE=1` and a backend that holds a published plan, and no job of the repository starts one for it; it did not change since 2.82.0.
NOT_RUN: `evidence-media-live.spec.ts` needs the backend of `tests/fixtures/media_fake_ha.py`, with `SW_LIVE=1` and `SW_MEDIA_FIXTURE=1`, which the runner of the lists does not start; it did not change since 2.82.0.
NOT_RUN, skipped as a whole by the lists: `evidence-access.spec.ts` and `evidence-kiosk.spec.ts` (`SW_LIVE=1`), `evidence-arx-second-factor.spec.ts` and `evidence-arx-sessions.spec.ts` (their own backend), and three that take pictures on request, `evidence-page-access-2770`, `evidence-customer-resident-view-2810` and `evidence-insights-polish-2331`.
NOT_RUN: the full gate. Nothing was installed at a site.

## 8. The release gate and the publish (2026-12-29)

## 8. The release gate and the publish (2026-12-29)

* **Run 1, full (`tr2830r1`):** at `47090e1c7d`, 28.12 11:46 to 12:13 UTC, 26 min: **FAIL**, stopped by its early stage. Three browser tests at the width of a phone, in `unit-load-failed-rest-a2-2830` and `unit-required-field-seen-2830`: the specs, not the product. Two server files expected a number that had changed. Corrected in `d19d567c7b` and `2dd3e1d946`.
* **Run 2, full (`tr2830r2`):** at `2dd3e1d946`, 28.12 12:41 to 17:08 UTC, 266 min: **FAIL, 11 browser tests in three files.**
  Server 63,422 passed, none failed. Screens on the build 39,820 passed; on the development server 1,787; on the fixture server 324; pictures 542 compared by pixels and 72 more.
  * `evidence-bill-credit-2830` (6) and `evidence-bill-dates-check-2830` (3): they open a helper page that only the development server has, and had no line that says so. They run there now.
  * `evidence-public-ui5` (2): the budget of the public page did not know the chunk of the report page.
  * `test_sticker_flood_2820` failed once and passed alone: it took its clock when it was imported, more than two hours before it ran. It takes the clock when the test starts, in `568365e6b3`.
* **Run 3, full (`tr2830r3`):** at `442c16bc07`, 28.12 17:51 to 22:19 UTC, 267 min: **PASS**.
  Server 63,423 passed, none failed, 41 skipped. Screens on the build 39,794 passed, on the development server 1,823, on the fixture server 324; pictures 542 compared by pixels and 72 more; the types, the static checks, the build of the application and of the residents' page, the release check and the build of the add-on. No failure.
  Two browser tests failed once under load and passed when they ran again alone: `unit-load-failed-rest-a2-2830` (a click on "try again") and `offbox-backup-ui` (the payments that a restore deletes), both on a desktop.
* **From run 1 to run 3** only tests changed: seven files, no source of the server or of the screens.
* **What this version changes on the server:** the migrations of section 2. An upgrade of a database of 2.82.0 with rows was tested before the cut (section 6).
* **NOT_RUN:** `evidence-backup`, `evidence-home-screen`, `evidence-wiskey-embed` and `evidence-media-live`, which need a live system or a backend of their own (section 7).
* **Not measured:** no real site, no real alarm panel, loudspeaker or door, and no real WhatsApp message; they were simulated.
* Nothing was installed at a site.
