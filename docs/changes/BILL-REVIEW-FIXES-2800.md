# BILL-REVIEW-FIXES-2800 - six corrections of the bills of 2.80, and the notice about the outgoing mail

Target 2.80. Branch `pilot/BILL-REVIEW-FIXES-2800`, base `3cbcabbc93` (`pilot/TRAIN-2800`). From the review of the money of the whole version. Electricity and water.
No migration, no new route and no new field of the API; permissions are unchanged. An issued bill stays as it was, to the byte.

## 1. The rule

1. **A correction goes on after its account was deleted.** A draft of a bill whose account was deleted is computed again and issued, and a false jump can be taken off it, as it
   could be opened already. A deleted account gets no new bill. When an account is deleted its drafts go with it, so what is left there is a correction.
2. **A false jump that was taken off an issued bill is not counted anywhere else either.** The readings still have it. Whoever counts days of the account from the readings takes off
   the part that lies in those days: the months on the page of a resident, a period of the account that was billed in other days (its history, and the chart and the "previous
   period" of the next bill), what was used so far in the open period, and the empty days of a turnover. Each jump once, also when two bills took off a part of it each; on the scale that the meter has now; and only by an issued
   bill, because a draft is no decision yet. A cancelled bill takes nothing off.
3. **Days that need no bill do not wait for one.** The resident is not told that days wait for a bill after the office said that they need none. The reason stays in the office.
4. **The paper says what the consumption is.** Under the readings stood "the closing reading less the opening reading". When a false jump was taken off a meter of the bill the
   sentence goes on: "and less what was taken off it because of a false jump". On the screen, in the PDF, in its plain layout, and in the English of the catalogue. Every other bill has the
   sentence it had.
5. **The note about what was taken off is never cut.** A bill has at most 40 notes. The last of the others make place for it, and when there are more than 40 of these, all of them are said.
6. **The notice after the upgrade names no address.** The administrators are told once about the addresses of the outgoing mail (MAIL-BY-PERSON-2800): how many are of
   users and get less from now on, and how many are of no user and go on getting everything, so that somebody looks whether those are still right. Each number is said only when it
   is not zero, and with both zero there is no notice. Which they are is in the settings, beside each address: also "belongs to no user". An address of a person would have stayed in
   the notice after the details of that person were deleted.
7. **Each cause says only its own part of a difference.** An electricity bill says when the consumption of a meter is not the difference of its readings, "because of a calibration or a
   manual reading". When all of the difference is a false jump that was taken off, only the note about the jump is there. When there is a calibration too, its sentence says how much
   of the difference is its own.

## 2. How

- `services/bill_removed.py`: `of_issued` (what these bills took off, a jump once), `standing` (of the issued bills that touch some days; one read), `without` (what a meter counted, less
  that, never below zero as in a bill).
- `period_kwh` and `period_m3` use them where they count from the readings. A list of periods reads the bills of the account once, as before: `bill_ledger.period_bills` gives the
  issued bills it has already read, so the recorded statements of the ledger (`bill_ledger_b_sql_golden.json`) are the same.
- `water_billing.account_status` takes off what the bill before took off, as the electricity account does through `compute`.
- `resident_bills._never_billed` leaves out `bill_gaps.given_up_days`.
- `energy_billing.kept_notes`, for both media. The renderer of the PDF accepts 400 notes in place of 40, as it accepts 400 meters: it refuses what is beyond, and never cuts.
- `sysnote_text.py` `bill.pdf_readings_removed`; the paper on the screen (`elec-bill-paper.ts`) has the same words, and a test compares them. It is printed on the bill, which is issued in Hebrew, so
  `docs/i18n/EN_RATCHET.json` `keptTotal` goes from 1012 to 1013 (`--allow-raise`): the few words that are added when something was taken off.
- `energy_billing._opening_notes` compares after what was taken off (`bill.reading_difference_rest` is the sentence beside it). A bill without a removal has the condition and the words it had.
- `notify_mail_people.tell_after_upgrade` and the notes `mail.less`, `mail.nobodys`, `mail.both`; `notify-logic.ts` `mailGetsLines` marks a saved address that belongs to no user.

## 3. Limits

- A line of the history that is older than every bill in the list: a jump over the midnight at which the list begins is not looked for in the bill before it.
- A meter that two accounts divide: each account follows its own bills, so a jump that was taken off one of them only is still in the months of the other, as it is in its bill.
- A jump that lies whole in the empty days of a turnover is on no bill, so nobody took it off, and the sum of these days has it.
- A period that is cut by a change of price is never below zero in each of its parts. When the readings of one part changed after the jump was taken off it, so that the part comes to
  zero, the sentence about a calibration can still be there. The sum of the bill is right.

## Release notes

- **עברית:** קפיצה שגויה שהורדה מחשבון שהופק יורדת גם מהצריכה לפי חודש שהדייר רואה, מהיסטוריית החשבון ומסכום הימים הריקים בהחלפת לקוח. ימים שסומן שאין בהם צורך בחשבון לא מוצגים לדייר
  כממתינים. אפשר להשלים תיקון של חשבון חשמל או מים גם אחרי שהחשבון של הלקוח נמחק. החשבון המודפס אומר מה הצריכה גם כשהורדה בו קפיצה, וההערה על כך תמיד מופיעה,
  בלי סיבה אחרת לאותו הפרש.
- **English:** A false jump that was taken off an issued bill also leaves the consumption by month that the resident sees, the history of the account, and the sum of the empty days of a turnover. Days
  marked as needing no bill are not shown to the resident as waiting. A correction of an electricity or a water bill can be completed after its account was deleted. The printed bill says what the
  consumption is also when a jump was taken off, and the note about it is always there, without another cause for the same difference.
- The notice about the outgoing mail is part of MAIL-BY-PERSON-2800, which is new in this version, and has no note of its own. In the note of that row "או כתובות שלא שייכות לאף
  משתמש" and "or belong to no user" are new.

## 4. Tests

Run on 2026-12-24 on the test server. The code of the server is the same from `bb7571b1ca` on.

| What | On | Result |
| --- | --- | --- |
| The tests of this row and of MAIL-BY-PERSON-2800, on the code of the base (`3cbcabbc93`) | `533cf5eb98` | 27 fail, as they have to |
| The same, with the system notes in both languages | `533cf5eb98` | 77 pass |
| The ledger with its recorded statements (unchanged), the paper, the PDF, the engine, the opening readings, the ratio and the false readings | `533cf5eb98` | 678 pass, 3 skipped |
| Residents, turnovers, the start of the server | `533cf5eb98` | 389 pass |
| The other tests of the bills, the notifications, the texts and the shapes of the answers | `bb7571b1ca` | pass |
| Unit specs of the bills, the notifications, the residents and the catalogues | `8db287876f` | 508 pass |
| Types, lint, waits of the specs, count forms, the English ratchet, the design ratchet, the generated types, the inventory of the API | `8db287876f` | pass |
| Screens: how to pay, the same days, the bills, the health of the mail | `533cf5eb98` | pass |
| Screens: the removal of a jump and the notifications, three widths | `8db287876f` | pass. In the run of all three widths the first two tests of the run failed, on the wide screen only (108 passed). They passed when the wide screen ran again after a warm-up (38 passed) |

NOT_RUN: the full gate, the pixel comparison of the screens, and the merge with the train.

## 5. For the register

`management/tasks.json`:

```json
{"id": "BILL-REVIEW-FIXES-2800", "title": "Six corrections of the 2.80 bills: a deleted account, a jump that was taken off, days that need no bill, the sentence of the paper, its notes and their causes", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["BILL-JUMP-REMOVE-2800", "BILL-DRAFT-CLEANUP-2800"], "chapters": [], "screens": ["#/infra/electricity/bills", "#/infra/water/bills"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A correction is computed and issued after its account was deleted, and a deleted account gets no new bill", "What was taken off an issued bill is not counted either in the months of a resident, the periods of the account and the empty days of a turnover, each jump once", "Days that need no bill are not said to wait for one", "The paper says that the consumption is less what was taken off, and the note about it is never cut", "What was taken off is not explained by a calibration too, and a calibration beside it says its own part", "An issued bill stays as it was", "Electricity and water alike", "The notice after the upgrade says how many addresses of the outgoing mail get less and how many are nobody's, and names none, in Hebrew and in English", "The settings of the outgoing mail say which addresses belong to no user"],
 "requirement_ids": ["R-BILL-REVIEW-FIXES-2800-1"], "test_ids": ["AT-BILL-REVIEW-FIXES-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/bill_removed.py", "smplwise_vms/backend/smplwise/services/energy_billing.py", "smplwise_vms/backend/smplwise/services/water_billing.py", "smplwise_vms/backend/smplwise/services/resident_bills.py", "frontend/src/electricity/elec-format.ts", "docs/changes/BILL-REVIEW-FIXES-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-BILL-REVIEW-FIXES-2800-1", "requirement_ids": ["R-BILL-REVIEW-FIXES-2800-1"], "task_ids": ["BILL-REVIEW-FIXES-2800"],
 "title": "A correction of a deleted account, a jump that was taken off counted nowhere, days that need no bill, the sentence of the paper and the forty notes, electricity and water", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_bill_review_fixes_2800.py smplwise_vms/backend/tests/test_notify_mail_people_2800.py", "npx playwright test -c playwright.unit.config.ts tests/unit-bill-review-fixes-2800.spec.ts tests/unit-notify-center.spec.ts", "npx playwright test tests/bill-jump-remove-2800.spec.ts tests/evidence-notifications.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
