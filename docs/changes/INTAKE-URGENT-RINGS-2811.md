# INTAKE-URGENT-RINGS-2811: an urgent request that waits for approval rings in the quiet hours

Base: `f2a8a6a7ca`. Server only: no migration, no change of the screens. Decided by the owner on 2026-12-25 ("a").

## What changed

- A request in free text that waits for approval and was marked urgent is notified as `critical`, like a new urgent ticket. The quiet hours let
  `critical` through, so it rings at night on the phone, in the app and by WhatsApp, and the mail goes out, each where it is on. Before, such a
  request was notified as `info`.
- Who is told did not change: the people who get this notification today. The reminder of it goes to them only.
- A request that is not urgent is notified as before.
- An approval up to an hour after the ring does not ring again for whoever it already reached on a phone (the delivery log says "already sent").
  Everybody else the new ticket is told to is rung, and the mail goes out as usual. A ring that failed, and what was sent before the request
  became urgent, do not count.
- A second message that turns a waiting request into an urgent one rings once.

## What decides that it rings in 2.81.1

- The words of the message. The request is urgent when the automatic recognition of 2.81 finds a word of danger in it, or a word that the
  installation itself marked urgent. With the automatic recognition off nothing is marked, and nothing rings. There is no setting for each kind of
  danger in this version.
- "An urgent ticket is critical" (`urgent_is_critical`) of the installation, on by default, and of the department the request is filed under, and
  the severity that department gave its urgent priority. Where an urgent ticket is not critical, the waiting request is notified as before.

## Known limits

- The notification goes to whoever manages the system. A department manager who may approve requests and does not get it today does not get it now.
- A critical notification that nobody confirmed is repeated by the escalation settings (by default after 5 and 10 minutes). If those settings name
  only people who do not get this notification, there is no reminder.
- An approval at the very moment the first ring is on its way can ring twice. It is never silent for that reason.

## Files

- `services/tickets/notify_bridge.py`: `urgent_severity`, the one answer whether an urgent ticket of a department is critical.
- `services/tickets/intake.py`: `_notify_new` sends that severity, `accept` notifies when a second message makes the request urgent,
  `rung_while_waiting`.
- `services/notify_channels.py`: `_rung_before`, asked for a new unassigned ticket only.
- `services/notify.py`: `escalation_targets` keeps the reminder of this notification to its own recipients.
- `tests/test_intake_urgent_rings_2811.py`: 15 tests with a fake phone, a fake mail server and a fake WhatsApp.

## Tests

On the test server at `9e90cf8dcb`, 2026-12-25 evening, every file of the table in full:

| Tests | Result |
|---|---|
| `tests/test_intake_urgent_rings_2811.py` | 15 passed |
| The same file over the sources of the base `f2a8a6a7ca` | 5 of the 15 do not pass there, as they should: the three channels in the quiet hours, the reminder, the department that kept "urgent is critical", the approval after a ring, the second message |
| Requests and tickets: intake rules and service, the notification matrix, the monitor, app push, pictures, visibility, stuck tickets, history | 309 passed, 3 skipped |
| Messages of the tickets, the residents' answers, default names, translations of the server, the error inventory | 362 passed |
| Notifications: core, channels, recipients, sources, languages, quiet hours | 234 passed |
| WhatsApp, mail, push, the phone app, generator alerts, the partner API, the count of SQL in the routers | 479 passed |

The first runs of two groups stopped on files that were left out of the partial copy on the test server (`services/push-relay`,
`frontend/tests/fixtures`, the bridge under `custom_components`), and a run before them on a full temporary disk. The commit is the same in all the
runs; with the files in place every group passed in full.
