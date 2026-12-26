# INTAKE-URGENT-MANAGERS-2820 - an urgent request that waits is told to the department's managers too

Owner decision of 2026-12-25, for 2.82. Base: INTAKE-CAP-URGENT-2812 (`fb53a79697`).

## What changed

An urgent free-text request that waits for approval has a second notification, `ticket.intake_urgent`, to the managers of its department who may approve it. It is sent when the
request arrives urgent and when a later message makes it urgent. `ticket.intake_new` goes to its recipients as before, and an ordinary request is told as before.

| Rule | Where |
|---|---|
| Recipients: the managers of the request's department (`intake_managers`) who may handle it in the queue and may open a request in the department | `services/tickets/intake_managers.py` |
| The recipients can be changed in the settings; only who may approve the request is told | `services/notify.py`, `recipients_for` |
| Whoever `ticket.intake_new` of the same request reached is not told again, whichever recipients are chosen; when that one has neither push nor WhatsApp, it rang for nobody and they are told | `services/tickets/intake_managers.py`, `told` |
| A failure while the recipients or the count of the hour are read does not lose the request | `services/tickets/intake.py` |
| Who sees it: whoever may approve the request at that moment (subject kind `ticket_intake`) | `services/notify_visibility.py` |
| Severity: a request in which a danger was found is critical in both notifications, so it passes the quiet hours, whatever the installation, the department or the priority say of urgent requests; those hold for the request once it is approved | `services/tickets/intake.py`, `DANGER` |
| It is not raised again to the administrators: `ticket.intake_new` of the same request is | `services/notify.py`, `_escalate_at` |
| It closes with the approval, the merge or the rejection, and an approval within the hour does not ring the same phone again | `services/tickets/intake.py` |

The notification has a row of its own in Settings > Notifications, where it can be turned off or given other channels. No message text, name or number is in it.

## Limits

- A handler who moves a waiting urgent request to another department does not cause a notification to the managers of that department.
- A request with no department (no suggestion and no default department) has no managers to tell; it reaches the recipients of `ticket.intake_new`.
- "Reached" is by the channels of `ticket.intake_new`, not by the person: someone who has no phone registered for the channels that are on is not told by the second either.

## Verification

On the PC, at `f521b0e2c7` or with the same product code (that commit changes tests only); before the merge into the release.

| Check | Result |
|---|---|
| `tests/test_intake_urgent_managers_2820.py` | 16 passed |
| `tests/test_intake_urgent_rings_2811.py` | 14 passed |
| `tests/test_notify_core.py`, `tests/test_notify_recipients.py`, `tests/test_tickets_rfq_notify.py`, `tests/test_i18n_backend_2490b.py`, `tests/test_i18n_backend_2490c.py` | 27, 36, 11, 13 and 19 passed |
| `tests/test_bill_ledger_lifecycle_b.py`: its recorded statements hold one more policy row, written by hand | 25 passed |
| `tsc` (the name of the recipient rule on the settings screen) | NOT_RUN |
