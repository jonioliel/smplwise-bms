# BILL-PAPER-HOW-TO-PAY-2800 - the printed bill says how to pay, as on the day it was issued (version 2.80)

| | |
|---|---|
| Branch | `pilot/BILL-PAPER-HOW-TO-PAY-2800`, on top of `pilot/PAY-DETAILS-CONFIRM-2800` |
| Decision | the owner, 23.12: printed by default, changeable in the settings; a bill that was issued does not change |
| Database | no migration: one more key in the billing settings (`energy.billing`) and an optional section of a bill's sealed document |
| Data | every name and number in the tests and pictures is invented |

## The rule

* "How to pay" of the billing settings is sealed into an electricity or a water bill when it is issued, and printed right after the sum. From then on
  the bill keeps it: a new account number, or turning the printing off, changes only the bills that are issued later.
* A draft shows what the settings say when it is computed, and is computed again when it is issued.
* The section is left out when nobody wrote anything, when the setting is off, when nothing is to pay, and on a correction of a bill that was already
  paid - it does not ask for the money again, as the residents' page. A bill issued before this version has none, and is drawn to the letter as before.
* The setting is `pay_on_paper` (true), for electricity and water together; `energy.manage` changes it, and the change is in the log.

## The paper

One compact box: where to transfer (payee, bank, branch, account), then the payment site and the telephone, then the free words. An empty field is not
named. Numbers and the address read from left to right; the address is text on every paper. The usual bill stays on one page.

* The PDF, in both layouts (`bill_pdf_html.py`, and the plain `bill_pdf_engine.py` that stands in for it), electricity and water. The PDF is a Hebrew
  document; what people typed keeps its own direction.
* The electricity bill on the screen (`elec-bill-paper.ts`), the same Hebrew document.
* The water bill on the screen (`screens/water/page-bills.ts`), in the language of the interface.

## The settings screen

Under "How to pay": a switch, "Print it on the bill itself", and one line that says that an issued bill does not change. The preview beside the form
shows the box while it is typed. An installation without a residents' page now has the block too, with words about the printed bill only. The window
that confirms a change of the details says that bills already issued keep what was printed on them.

## Files

Server: `services/how_to_pay.py` (`for_paper`), `services/bill_ledger.py` (`paid_before`), `services/energy_billing.py`, `services/water_billing.py`,
`services/bill_pdf_model.py`, `bill_pdf_html.py`, `bill_pdf_engine.py`, `routers/energy_billing.py`, `wire/energy_billing.py`. Screen:
`electricity/how-to-pay.ts` (`paperPay`), `electricity/elec-bill-paper.ts`, `electricity/elec-settings.ts`, `electricity/pay-change.ts`,
`screens/water/page-bills.ts`, `water/styles.ts`, the words in `i18n/`.
