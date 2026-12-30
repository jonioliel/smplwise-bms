# BILL-NO-PAY-DETAILS-2830: a bill that does not say how to pay

Follows `RESIDENT-BILLS-2790.md` and `BILL-PAPER-HOW-TO-PAY-2800.md`. Electricity and water.

## 1. What a person sees

How to pay (bank account, link, telephone, free words) is written once in the billing settings, for the whole installation. While nobody wrote it, a bill is issued without it, and
neither the printed bill nor the residents' app says where to pay. Until now nobody was told.

The issue dialog of a draft now has one more line:

- Hebrew: "הדייר לא יראה איך לשלם, כי פרטי התשלום עוד לא מולאו." and the key "לפרטי התשלום"
- English: "The tenant will not see how to pay: details not filled in yet." and the key "Payment details" (shorter since ISSUE-DIALOG-EN-2850)

The key opens Settings, Infrastructure, Business details, where the details are written. Only whoever may change them has the key; everybody else reads the sentence alone. Nothing is
stopped and nothing is asked: the button "Issue" stays as it was. The owner approved the wording on 2026-12-26.

## 2. When it is said

`GET /energy/bills/{id}/before-issue` and `GET /infra/water/bills/{id}/before-issue` have one new field, `pay_missing`. It is true when all of these are so:

- The bill is a draft that can be issued.
- It asks for money: its total is above zero, and it is not a correction of a paid bill in which only the difference is settled.
- `how_to_pay.told` finds not one word in the settings. A link that would be refused today counts as nothing, as for the resident.

The server says it, because whoever may not open the settings cannot read them. `revision` does not count it, so an issue is never refused for it. The 409 of an issue has it as false,
and the dialog keeps what it was told.

## 3. Limits

- Details that were typed only in the fixed note at the foot of the bill (`business.footer_note`) are still said as missing: it is free text, and the residents' app does not show it.
- When the details were written and the setting `pay_on_paper` is off, nothing is said: it was somebody's decision, and the app shows them.
- A bill that is issued automatically has no dialog, so nobody is told there.
- There is no action that issues several bills at once. The line is a part of the dialog of one bill, once.
- The dialog of the issue holds the longest case without scrolling, in Hebrew and in English: other bills, readings and no payment details at once. On a tablet and on a phone the parts
  then stand 6 pixels apart in place of 10, in that case only (ISSUE-DIALOG-EN-2850, `tight` of `elec-dialog`). The same holds for the water dialog, which was 3 pixels
  too long in English on a tablet. In that case the dialog may also take more of the height of the screen (`tall` of `sw-sheet`), so at least 24 pixels are left for the wider
  letters of another device.

## 4. For whoever merges

`before_issue.Found`, its `api()` and the end of `preview`, `EnergyBeforeIssue`, `beforeIssueNotice` and `beforeIssueOf`, and `NOTHING_TOLD` are also changed by UNBILLED-CHANGE-2820,
BILL-VOID-AFTER-PAID-2820 and BILL-SUBTRACTED-SILENT-2820. Keep both sides, then run `scripts/gen_wire_types.py`. A test of those rows that compares a whole answer needs `pay_missing`: true
for a draft in a world without payment details, false for an issued bill.

## Release notes

- **עברית:** לפני הנפקת חשבון חשמל או מים, אם פרטי התשלום עוד לא מולאו, מופיעה הודעה שהדייר לא יראה איך לשלם, עם כפתור שפותח את המקום למלא אותם. ההנפקה לא נעצרת.
- **English:** Before an electricity or water bill is issued, a line says that the tenant will not see how to pay when the payment details are not filled in yet, with a key that opens the
  place to fill them in. The issue is not stopped.

## 5. Tests

| What | Where, and on which code | Result |
|---|---|---|
| `test_bill_no_pay_details_2830.py` before the code | a workstation, v2.81.1 | 21 failed: 20 because the field is not there, 1 because of the case itself (corrected) |
| The same, with `test_bill_readings_2800.py`, `test_bill_same_days_2800.py`, `test_bill_jump_midnight_2810.py`, `test_wire_consumption_2450.py` | a workstation | NOT_RUN, in the queue |
| `bill-no-pay-details-2830.spec.ts` in three sizes, and the three specs of the same dialog | a workstation | NOT_RUN, in the queue |
| Types, lint, `unit-i18n*`, `unit-bill-same-days-2800.spec.ts` | a workstation | NOT_RUN, in the queue |

FIX-ISSUE-DIALOG-FIT-2830: the line itself, with its key under the sentence, was what the dialog had no room for beside other bills and readings. Without the line it did not scroll. The key now
stands beside the sentence in every size, and in that dialog the line has the smaller padding of the two warnings above it. No text size and no sentence changed.

`bill-no-pay-details-2830.spec.ts` on that fix, a workstation, 2026-12-27: 27 passed in three sizes. NOT_RUN on it: types, lint and the other specs of the dialog.

ISSUE-DIALOG-EN-2850, a workstation, 2026-12-28. With the shorter English alone: 28 passed, 2 failed (the new case, English beside the longest list, on a tablet and on a phone, 9 pixels each).
With the 6 pixels: `bill-no-pay-details-2830.spec.ts` 30 passed in three sizes; types of the application and of the tests, lint and the build passed. NOT_RUN on it: the other specs of the
dialog.

The water dialog, the same day, with a new case (six other bills, a jump, a held reading and the reason, in both languages). With 10 pixels: 5 passed, 1 failed, English on a tablet, 3 pixels.
With the 6 pixels: all 12 water cases passed in three sizes. Types and lint passed on the change of the screen, before the last three lines of the new case (how it asks for English); NOT_RUN on those.

The same spec on fb34bc1cd3, another computer, 2026-12-28: 35 passed, 1 failed, the electricity dialog in English on a phone, 8 pixels: its letters are a little wider there. The
dialog may now be taller in that case (94 % of the height in place of 86 %, on a phone 95 % in place of 88 %), about 61 pixels more on a tablet and 59 on a phone by calculation, and the
spec asks for 24 pixels to spare in every case it opens. No text and no text size changed.

Measured on it, a workstation, 2026-12-28, the longest cases only: 16 passed. Pixels to spare before the dialog scrolls:

| Longest case | Desktop 1440 x 900 | Tablet 1024 x 768 | Phone 390 x 844 | Low phone 375 x 667 |
|---|---|---|---|---|
| Electricity, Hebrew | 179 | 92 | 108 | scrolls, 60 too long |
| Electricity, English | 141 | 73 | 70 | scrolls, 117 too long |
| Water, Hebrew | 185 | 98 | 133 | scrolls, 35 too long |
| Water, English | 147 | 79 | 114 | scrolls, 92 too long |

On the low phone the buttons stay on the screen without scrolling, whole and with nothing over them, and the spec asks for that there. What lies below the edge is the field of the
reason, and in the electricity dialog in English also the end of the line about the payment details. "Issue anyway" was disabled until the reason was written, with nothing on the screen that says why.

So "Issue anyway" can be pressed now in both dialogs. Without a reason (spaces are not one) it issues nothing: the field is marked, with the words of the reason of a void, and
`components/first-fault.ts` (REQUIRED-FIELD-SEEN-2830) brings it into view and gives it the focus. The server refuses an issue without a reason as before.

In English the line of another bill was read in a wrong order when the name is in Hebrew: "16 · number · name to 31 October". The name, and the names of the meters, are now isolated in it.

| On that change, a workstation, 2026-12-28 | Result |
|---|---|
| `unit-issue-reason-2850.spec.ts` (new, three sizes, electricity and water) and the issue cases of `unit-form-error-seen-2820.spec.ts` | 12 passed |
| The longest cases of `bill-no-pay-details-2830.spec.ts`, with the order of the line and the press on the low phone; the room in the table is the same | 16 passed |
| The same on a phone without the isolation of the name | English 2 failed, as expected, Hebrew 2 passed |
| The cases of `bill-same-days-2800.spec.ts` and `bill-subtracted-silent-2820.spec.ts` that found the key disabled, three sizes | 15 passed |

NOT_RUN on it: types, lint, the whole unit suite, the other cases of those specs, and the longest cases on the other computer.

NOT_RUN: the screen spec on the code before this row, the full gate, a real installation.

## 6. For the register

- `management/tasks.json`: `status` REVIEW; `acceptance`: "Before a bill that asks for money is issued, the dialog says that the tenant will not see how to pay while nobody wrote it;
  electricity and water", "Only whoever may change the billing settings has the key to them", "The issue is never stopped for it"; `deliverables`:
  `smplwise_vms/backend/smplwise/services/before_issue.py`, `frontend/src/electricity/before-issue.ts`, `docs/changes/BILL-NO-PAY-DETAILS-2830.md`; `evidence`:
  the spec writes the pictures again; they are not kept in the repository.
- `management/test_catalog.json`: `procedure`: "python -m pytest smplwise_vms/backend/tests/test_bill_no_pay_details_2830.py",
  "npx playwright test tests/bill-no-pay-details-2830.spec.ts".
