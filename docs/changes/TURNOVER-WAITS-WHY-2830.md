# TURNOVER-WAITS-WHY-2830 - the last bill waits because of its days, and the turnover window says so

Release 2.83, on the trial tree of 2.82 (`7689dbf6c6`). Electricity and water. No migration, no setting.

## 1. What was wrong

A customer left before, and his last bill is still a draft: the automatic run held it, because its days are on a bill of another account (`before_issue.BILLED_DAYS`) or because a payment was
marked for them already (`before_issue.PAYMENT_MARKED`). Who enters the next customer later saw that bill in the turnover window with its sum, and no word that it waits. For an unusual reading and
for an automatic issue that went wrong there is a sentence, and neither would be true here. It was written down as a limit of `TURNOVER-WAITING-DRAFT-2820`. No money was lost by it: the bill waited,
and the list of bills said why.

## 2. What is done

`missing` of a turnover has two new codes, `final_billed_days` and `final_payment_marked`, with the bill, and the window opens the draft from them as it does from `final_failed`. As every line there they
are confirmed before saving, and they do not hold the turnover. When something else holds the bill too there is one sentence, the one of the list of bills (`before_issue.waiting`). Once the other bill
is cancelled nothing is said any more. The sentence names nobody: the other bill can be of a customer whom the reader does not see.

> **עברית:** החשבון הסופי של "{name}" מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר. ההחלפה לא מחכה לו.
>
> **English:** The final bill of "{name}" is waiting for approval: the meter was already billed for these days in another bill. The turnover does not wait for it.
>
> **עברית:** החשבון הסופי של "{name}" מחכה לאישור: על הימים האלה כבר סומן תשלום. ההחלפה לא מחכה לו.
>
> **English:** The final bill of "{name}" is waiting for approval: a payment was already marked for these days. The turnover does not wait for it.

In 2.83 an automatic bill also waits when a meter was measured for only a part of the period (`before_issue.PART`), and that would have been silent here in the same way. The code is
`final_part_measured`:

> **עברית:** החשבון הסופי של "{name}" מחכה לאישור: מונה אחד או יותר נמדד רק בחלק מהתקופה. ההחלפה לא מחכה לו.
>
> **English:** The final bill of "{name}" is waiting for approval: one or more meters were measured for only a part of the period. The turnover does not wait for it.

The words are the ones of the list of bills (`waitsText`) and of `final_failed`. The owner was not asked about them yet.

A test goes through every reason that the interface has for a bill that waits, so one that is added later cannot be silent here.

## 3. Known limit

A last bill that the turnover is about to make was not looked at by the automatic run yet, so nothing is said of its days before it is saved. Once the run holds it, the list of bills and the
bill itself say why. The same for a draft that a person made: it is asked about when it is issued.

## 4. What ran

On the PC, 26.12, electricity; water goes through the same lines and has no test of its own.

- `test_turnover_waits_why_2830.py`: 6 failed before the change, each because nothing was said; 6 passed after it.
- `test_turnover_waiting_draft_2820.py`: 2 passed. `test_turnover_jump_hold_2800.py`: 4 passed. `test_turnover_hour_beside_2800.py`: 4 passed.
- NOT_RUN: `unit-customer-turnover-2780.spec.ts`, which now opens the bill from the two new lines too, the types, the lint, the other tests of the turnover, and pictures.

## Registration

`TURNOVER-WAITS-WHY-2830`, epic ENERGY, P2: "The last bill waits because of its days, and the turnover window says so". Acceptance: a customer turnover says when the last bill waits for approval because
its days are on another bill or a payment was marked for them, and opens it from there; the turnover does not wait for it. `AT-TURNOVER-WAITS-WHY-2830-1`:
`python -m pytest smplwise_vms/backend/tests/test_turnover_waits_why_2830.py`. It is registered when the row boards 2.83.

## 5. Release notes

- **עברית:** מסך החלפת הלקוח אומר כשהחשבון הסופי מחכה לאישור כי הימים כבר חויבו בחשבון אחר, או כי כבר סומן עליהם תשלום.
- **English:** The turnover window says when the final bill is waiting for approval because its days were already billed in another bill, or because a payment was already marked for them.
