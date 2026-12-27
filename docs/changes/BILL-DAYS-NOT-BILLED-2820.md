# BILL-DAYS-NOT-BILLED-2820 - days that no bill will ever have are said at once

Electricity and water. Version 2.82. No migration. No sum and no bill changed, and nothing is billed by itself.
Built on `BILL-FAIL-SHOWN-2820` (`e2f2e9bd2c`), merged into `TRIAL-2820` (`5b2fb5d518`).

## 1. What was wrong

The page of a group of meters named the days without a bill only between its first bill and its last one. Three kinds of days were lost without a word:

1. **A bill of a part of a period.** Somebody issued a bill "until today". The automatic run finds the period taken and passes over all of it, for good. The other days were named only
   after a bill of a later period was issued.
2. **Periods that ended before the group was made.** The run never goes back, and the list began with the first bill.
3. **A draft that was deleted.** Found while this was written: the run settled the period when it made the draft (or found it taken by one), and does not come back to it. The same for the last
   bill of a customer who left: the turnover makes it as a draft and closes the group, and nothing makes it again.

## 2. What it does now

`services/bill_never.py` finds these days, and `services/bill_gaps.py` adds them to the list it had, with `why`:

| `why` | The days | What can be done |
| --- | --- | --- |
| `part` | the rest of a period that has a bill or a draft of a part of it, once these days are over | a draft, or "no bill needed" |
| `ahead` | the same while the period still runs, in a group with automatic bills | nothing yet; when they are over they are `part` |
| `before` | a period that ended before the group was made, each by itself | a draft each, or "no bill needed", also for all of them together when they follow each other |
| `deleted` | a period the run settled, whose draft was deleted; the last days of a customer who left, whose last draft was deleted (in a group of any mode) | a draft, or "no bill needed" |

- On the page of the group each has its own words. Several `before` are one message with three periods on a page.
- Over the list of the bills, also an empty one, a second closed line beside the one of `BILL-FAIL-SHOWN-2820`: "ב־3 קבוצות מונים יש ימים בלי חשבון". Open: the group, its customer, the
  oldest days and how many more, and why. `GET .../bills/not-made` has them as `unbilled`. Days that are not over (`ahead`) are not in it, nor a bill that failed and is tried again.
- Gaps between bills and cancelled bills are said as before, and are now in that line as well.

## 3. What is not said

- Days before the first reading of the meters of the group, and before its customer came (the first day of his stay, when the customers are on). Without any reading nothing is said. So a new
  site is not shown a list of years, and a water meter that was added on the tenth does not leave nine days to answer for.
- Days on which issued bills of other groups charge all of every meter this group adds (`bill_same_days.charged`, 0.98 of a meter and more). **When only a half of the meter was billed elsewhere,
  or only one of two meters, the days are said**: nobody was billed for the rest. A draft elsewhere is not a bill.
- "No bill needed" is not offered, nor accepted, for days that are not over: if the bill of the other part is cancelled later, the automatic bill has the whole period and does not look at decisions.
- A whole period of a group whose bills are made by hand, once the group was there: the ordinary work of the office (decision of the coordinator, 2026-12-25).
- Periods older than the bills that are kept (`energy.bill_retention_years`, 7).

## 4. Known limits

- A group whose cycle was changed can have days between the old periods and the new ones. They are said as `part`, which is what happened, in words that do not mention the change.
- A group that somebody paused, without a turnover: a period without a bill that ended after the group was made is not said, since nothing keeps the day it was paused and a group that is
  paused for good would be told of every month since. With a bill of a part of the period it is said.
- A group that was already paused when its customer left had no last draft, and its days are said as if one was deleted.
- A stay without a first day does not cut anything.
- With several units the earliest stay of the customer counts, so days before he came to one of them can be said.
- The line over the bills reads every group of the caller: a few small reads each. A group whose periods are all billed asks nothing of the readings, and
  the bills of the other groups are read once for all, only for the days that are missing. Not measured yet on a large site.

## 5. Expectations of earlier tests that changed

`test_data_rules_2_billing_2550.py` and its water twin: after one issued bill of 1-10 September nothing was said; now 11-30 September are, as `part`. This is the row itself.

`bill_whole_story_world.py`: the days a turnover leaves to a person (`first_bill_by_hand`) are now on the page of the new group too, as `before`. The reckoning of the test counted them twice; it
counts them once.

## 6. Checks

The code of the product has not changed since `0e87de845f`; after it only tests and this page did.

| Check | Result |
| --- | --- |
| `test_bill_days_not_billed_2820.py` (electricity and water) | 48 passed, 1 skipped on purpose, in parts (workstation). One of the 48 failed first: it expected August, which was issued, among the missing days. The test was corrected and passed alone |
| The same on the code before (`535c56967f`), and the tests of the review on the code before the review (`9041e1b441`) | failed, as expected |
| `test_bill_draft_cleanup_2800`, `test_data_rules_2_*`, `test_turnover_correction_2800`, `test_customer_turnover_2780`, `test_bill_fail_shown_2820`, `test_bill_same_days_2800` and the files near them | passed at `0e87de845f` (test server) |
| `bill-days-not-billed-2820.spec.ts`, `bill-gaps-2800.spec.ts`, `bill-fail-shown-2820.spec.ts`, three sizes | 81 passed at `0e87de845f`; on the screens before, the new ones failed, as expected |
| Units | 145 passed, 1 failed at `9041e1b441`: the count of kept Hebrew, which fails on the base too |
| ESLint | 0 at `9041e1b441` |
| Types | four errors at `9041e1b441`, in `page-bills.ts` of the water and in `team-form.ts`, which this row does not touch; NOT_RUN on the last head |

## 7. Merge notes

After `BILL-FAIL-SHOWN-2820`. The wire types are generated: generate them again after the merge. `services/before_issue.py` and the notes of the bill are not touched.
With `BILL-SUBTRACTED-SILENT-2820`: add `formula_negative_gap` to `SAID` in `bills-not-made-text.ts`.

## 8. Release notes

- **עברית:** ימים שלא ייכנסו לשום חשבון מוצגים עכשיו מיד: שאר הימים אחרי חשבון חלקי, תקופות שהסתיימו לפני שקבוצת המונים נוצרה, וימים שהטיוטה שלהם נמחקה. בדף של קבוצת המונים אפשר להכין להם טיוטה, או לציין
  שאין צורך בחשבון. בראש דף החשבונות רשום בכמה קבוצות מונים יש ימים כאלה. שום חשבון לא מופק לבד.
- **English:** Days that would be in no bill are now shown at once: the rest of a period after a bill of a part of it, periods that ended before the account was created, and days whose draft was deleted.
  On the page of the account you can prepare a draft for them, or say that no bill is needed. The bills page says in how many accounts there are such days. No bill is issued by itself.
