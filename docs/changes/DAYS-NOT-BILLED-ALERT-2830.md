# DAYS-NOT-BILLED-ALERT-2830: days that no bill will have are told

Version 2.83. Branch `pilot/DAYS-NOT-BILLED-ALERT-2830`: `BILL-DAYS-NOT-BILLED-2820` with `BILL-FAIL-SHOWN-2820` merged into it. No migration, no sum changes.
The owner approved the notice and its words on 2026-12-26, old days included, in one notice for all of them.

## 1. What was wrong

`BILL-DAYS-NOT-BILLED-2820` shows days without a bill at the head of the page of the bills. Whoever does not open the page does not know. Example: a bill was made by hand for
1 to 14 September; the 15th to the 30th have none, and the automatic run passes over the whole month.

## 2. What it does now

- `energy.days_not_billed` and `water.days_not_billed`, to whoever is told of the drafts. One notice for all the groups of meters: how many they are, never which, whose or how much.
- It is looked for once a day, at the first automatic pass after 08:00 of the site. Every group and its readings are read for it, so not at every pass; and a month ends at midnight, when a
  phone may be quiet and does not ring in the morning for what came at night.
- Which days were told is kept in the origin of the notice, as with the failed bills. Days that were told are not told again, also after a restart or when a part of them was billed since.
  Days that joined them are.
- The first time, all the old days are in one notice.
- Not told: days that are not over, days somebody decided need no bill, days on a draft or a bill, and a bill that is tried again (`*.bill_failed` tells of it).
- A fault costs no bill, and it is looked for again at the next pass.

| | Hebrew | English |
|---|---|---|
| Title | חשמל: ימים בלי חשבון / מים: ימים בלי חשבון | Electricity: days without a bill / Water: days without a bill |
| Several groups | ב־2 קבוצות מונים יש ימים בלי חשבון, והמערכת לא תפיק להם חשבון לבד. בדף החשבונות אפשר להכין חשבון, או לסמן שאין צורך. | 2 meter groups have days without a bill, and the system will not make one by itself. On the bills page you can prepare a bill, or mark that none is needed. |
| One group | בקבוצת מונים אחת יש ימים בלי חשבון, ... (the same) | One meter group has days without a bill, ... (the same) |

The approved words are of several groups. The form for one group, the same sentence in the singular, was approved in the evening of 2026-12-26 (question 22), word for word as it is here.

## 3. Limits

- A notice that was deleted with age is forgotten, and days that still have no bill are then told once more.
- Whoever holds the bills of one building only gets no notice, as with the drafts. The line on the page they do see.
- The load of `BILL-DAYS-NOT-BILLED-2820` on many groups was not measured; here it is read once a day.

## 4. What ran

Test server, `823b9c711c`, 27.12: `test_days_not_billed_alert_2830.py`, `test_bill_days_not_billed_2820.py`, `test_bill_fail_shown_2820.py`, `test_i18n_sysnotes_2630.py` and `test_notify*.py`: 507 passed, 1 skipped.

Workstation, `c16f689045` (only this document changed since `823b9c711c`), 27.12: `test_days_not_billed_alert_2830.py` 17 passed, `test_bill_fail_shown_2820.py` 30 passed,
`test_bill_ledger_lifecycle_b.py` 23 passed and 2 failed: the recorded statements of an automatic run. The record of this branch is older than the shift notices of 2.82 (`SAVEPOINT shift_alert`),
and it does not have the look for the days of this row. The record is renewed on the assembled version and not here.

## 5. The merge over 2.82

- One conflict, the imports of `bill_ledger.py`: this side, without the unused `field`.
- With `BILLS-TIME-BUDGET-2830` there is no conflict, and one line is missing all the same: a round that was dropped in a pause must not look for the days. In `auto_round` the call is
  `if hooks.days_not_billed is not None and not dropped:`, as for the failed bills. `test_the_days_without_a_bill_are_looked_for_by_a_round_that_ended` holds it.
- The statements that this row adds to the record are reads (once a day), and the default of the new notice in `notify_policies`.

## Waiting (27.12, until 2.82.0 is published)

- Head: the commit that adds these lines. Pushed so far: `823b9c711c`.
- NOT_RUN on this branch: types, eslint, units, pictures. What ran of them on the trial merge is in `BILL-DATES-CHECK-2830.md`.
