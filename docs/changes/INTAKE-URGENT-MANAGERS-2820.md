# INTAKE-URGENT-MANAGERS-2820 - an urgent request that waits is told to the department's managers too

Owner decision of 2026-12-25, for 2.82. Base: INTAKE-CAP-URGENT-2812 (`fb53a79697`).

## What changed

An urgent free-text request that waits for approval has a second notification, `ticket.intake_urgent`, to the managers of its department who may approve it. It is sent when the
request arrives urgent and when a later message makes it urgent. `ticket.intake_new` goes to its recipients as before, and an ordinary request is told as before.

| Rule | Where |
|---|---|
| Recipients: the managers of the request's department (`intake_managers`) who may handle it in the queue and may open a request in the department | `services/tickets/intake_managers.py` |
| Whoever `ticket.intake_new` of the same request reached is not told again | the same |
| Who sees it: whoever may approve the request at that moment (subject kind `ticket_intake`) | `services/notify_visibility.py` |
| Severity: critical where an urgent ticket of the department is critical, so it passes the quiet hours; otherwise the severity of its policy (`alert`) | `services/tickets/intake.py` |
| It is not raised again to the administrators: `ticket.intake_new` of the same request is | `services/notify.py`, `_escalate_at` |
| It closes with the approval, the merge or the rejection, and an approval within the hour does not ring the same phone again | `services/tickets/intake.py` |

The notification has a row of its own in Settings > Notifications, where it can be turned off or given other channels. No message text, name or number is in it.

## Limits

- A handler who moves a waiting urgent request to another department does not cause a notification to the managers of that department.
- A request with no department (no suggestion and no default department) has no managers to tell.

## Verification

| Check | Result |
|---|---|
| `tests/test_intake_urgent_managers_2820.py` | NOT_RUN |
| `tests/test_intake_urgent_rings_2811.py` | NOT_RUN |
| Notification policy, visibility and settings tests | NOT_RUN |
