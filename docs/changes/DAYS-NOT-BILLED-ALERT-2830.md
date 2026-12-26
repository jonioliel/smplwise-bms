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

NOT_RUN yet.
