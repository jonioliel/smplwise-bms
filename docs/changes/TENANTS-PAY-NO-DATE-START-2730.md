# TENANTS-PAY-NO-DATE-START-2730 - a card without a "lives from" date starts at the month it was created (version 2.73)

Built together with `TENANTS-MOVE-START-DATE-2730` on branch `pilot/TENANTS-MOVE-PAY-DATES-2730` (the same rule and the same files).
**The full change note, the results and the owner questions: `docs/changes/TENANTS-MOVE-START-DATE-2730.md`.**

## State and next step

**State:** built red-first and pushed with the other row. **Next step:** merged with it into the 2.73 train.

## In short

* Source: review F6, finding L1; owner question 3 unanswered = recommendation 3a.
* Before: the residents' payments tab showed a card without a date **every** period of its apartment (the earlier owner decision in
  `docs/changes/TENANTS-PAY-2690.md`, now replaced), while the copy started at the card's creation month and the security document
  called that "the payments tab's own rule".
* Now: one rule, `gate_payments.first_period` - the month of "lives from", else the **site's** month the card was created (an extra unit:
  the month it was added). The tab, "I paid", the copy, the management's resident file and a reminder's audience all use it. The
  management may set an earlier date by hand; the card editor's date field says so ("Empty: payments from the month the card was
  created." / "The resident sees payments from this month.").
* `docs/security/TENANTS_RESIDENT_GATE.md` section 11 now describes what the code does.
* Tests: `smplwise_vms/backend/tests/test_tenants_move_pay_dates_2730.py`, section "TENANTS-PAY-NO-DATE-START-2730" (a card without a date,
  the site's month, an earlier date by hand, an extra unit without a date, a reminder's audience); the editor's hint in
  `frontend/tests/evidence-tenants-residents-2690.spec.ts` (three sizes).
