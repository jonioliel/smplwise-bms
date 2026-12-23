# PAY-DETAILS-CONFIRM-2800 - a change of where the customers pay is confirmed, old beside new (version 2.80)

| | |
|---|---|
| Branch | `pilot/PAY-DETAILS-CONFIRM-2800`, cut from `pilot/RESIDENT-BILLS-UI-2800` at `0b071dc97` |
| Decision | the owner, 23.12: a window with the old beside the new by default, changeable in the settings |
| Database | no migration: one more key in the billing settings (`energy.billing`) |
| Data | every name and number in the tests and pictures is invented |

## The rule

The bank account (payee, bank, branch, account number) and the payment link of "how to pay" are where customers send money. A save that changes one
of them, the first time and a deletion included, is accepted only with a confirmation of exactly that change. The server decides, for every client:

1. `PUT /energy/billing-settings` without a confirmation is answered `409 pay_details_need_confirm`. Nothing of the request is saved. `details.changes`
   is a list of `{field, from, to}`, the values as they would be saved, and `details.confirm` is the confirmation of these changes.
2. The same request with `pay_confirmed` = that value is saved. A confirmation of another number, or of the same number after somebody else changed
   the old one, is no confirmation: the answer is a new 409 with what would change now.

The free words and the phone number are not part of it: they are saved as before, and logged as before.

## The setting

`pay_confirm` in the billing settings, for electricity and water together:

| value | on the screen | what a change takes |
|---|---|---|
| `ask` (default) | a window to confirm | the confirmation |
| `ask_and_tell` | a window to confirm, and the main administrator is told | the confirmation, and a notice |
| `log` | only the log | nothing; it is logged |

* The setting that was saved before the request decides, whatever the request makes of it. A value nobody here wrote (an archive that was changed by
  hand) is `ask`; an archive from before this version brings `ask`.
* Whoever may manage the billing settings (`energy.manage`) may change it, and nobody else.
* A change of the setting is always its own row in the log (`energy.billing_settings.pay_confirm`, from and to). A change of the details keeps its
  own row (`energy.billing_settings.how_to_pay`): which fields, the end of the account number, the host of the link.

## The notice

`billing.pay_details_changed` goes to the owner contacts and to every other system administrator, whoever made the change included: who, and which
details, never a number or a link. It is sent for a change of the details, and once when somebody turns the telling off. In the app, by push, e-mail
and the phone app, as every notice the administrators route it in the notification settings, where it is listed only while the setting sends it. A notice
that cannot be sent does not stop the save; the log row says what became of it (`told`).

## The screen

Settings, business details, "How to pay". A save that the server asks about opens a window: every changed detail with its value now and after the
change, and the line that customers will pay by the new details from that moment. It opens on "cancel", so a key pressed by mistake changes nothing.
Whoever goes back finds what he typed and the words "Not saved. The payment details stay as they were." The setting is three choices under the details.

## Files

Server: `services/how_to_pay.py` (`must_confirm`), `services/energy_billing.py`, `routers/energy_billing.py`, `services/energy_notify.py`
(`pay_details_changed`), `services/notify_policy*.py`, `sysnote_text.py`, `wire/energy_billing.py`. Screen: `electricity/pay-change.ts`,
`electricity/how-to-pay.ts`, `electricity/elec-settings.ts`, `api/electricity-billing.ts` and its mock, `api/notifications.ts`, the words in `i18n/`.
