# BILL-DATES-CHECK-2830: the day a bill was sent and the day it was paid

Branch `pilot/BILL-DATES-CHECK-2830`, over `pilot/BILL-RESTORE-COUNT-2830` (the payments stack of 2.83).

## 1. What was wrong

`POST .../bills/{id}/sent` and `.../paid`, electricity and water, wrote any day: one that has not come yet, and one before the bill existed. The first is
always a slip of the pen. It was found by `10_dates_of_sent_and_paid` of the first-month check of 2.82.

## 2. The rule

`services/bill_ledger.mark_day`, one for both kinds and for all three ways (sent, paid without a sum, a payment or a refund with one):

| The day | What happens |
|---|---|
| after today | 422 `bill_day_future`, `details.today`. No confirmation opens it |
| before the issue date | 409 `bill_day_before_issue`, `details.issue_date`. Written when the body has `before_issue: true`: somebody may pay ahead |
| from the issue date until today, or none (= today) | written, as before |

- "Today" is the day in the time zone of the account, not of the server and not UTC.
- The server decides. The screen asks for the confirmation before it sends, and shows the refusal beside the field.
- Only what is written now is checked. A bill that already has such a day is not changed, opens, is listed, and its mark can be cancelled.

## 3. The screen

`frontend/src/electricity/bill-day.ts`: the date field with its reason, and the checkbox of an early day. It is used by "sent" (electricity) and by the
payment window (electricity and water). Another day has to be confirmed again. Water has no window for "sent": the server writes today.

| Hebrew | English |
|---|---|
| התאריך הזה עוד לא הגיע. אפשר לרשום עד היום, {day}. | This date has not come yet. Up to today, {day}, can be written. |
| התאריך מוקדם מיום ההנפקה, {day}. לרשום אותו בכל זאת | The date is before the issue date, {day}. Record it anyway |
| החשבון הונפק רק ב-{day}. כדי לרשום תאריך מוקדם יותר צריך לאשר אותו. (only for a caller that did not ask) | The bill was issued only on {day}. An earlier date has to be confirmed. |

## 4. Known limits

- The screen suggests the day of the browser for an electricity bill. In a browser of another time zone it may be tomorrow at the site; the server then
  refuses it and says which day it is.

## 5. What ran

NOT_RUN yet.
