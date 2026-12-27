# SHIFT-RING-WHATSAPP-2820 - every ring of a shift is one WhatsApp message to each person

For 2.82, over SHIFT-RISE-2820 and WA-RISE-2820. No migration, no new setting, no new text.

## The fault

A ring of a shift carried its number in the alert. WhatsApp skipped it for a person who had that many messages about the alert, or more. The number counts the rings of
the whole shift, and the messages of a person are another count.

| Case | What happened |
|---|---|
| Two workers on duty who also manage the alerts, no backup, and the source sends by WhatsApp: both were rung once and reminded once, and one passed the alert to the other | the other got no WhatsApp about it (push was sent) |
| The server stopped between a ring to the backup and the removal of its row in the outbox | the backup got the same WhatsApp twice |

A worker who does not manage the alerts was not affected by the first: no reminder goes to them.

## What changed

A ring carries the newest delivery row that the alert has at that moment (`after`), as the steps of the ordinary escalation do since WA-RISE-2820. WhatsApp skips it only
for a person to whom a later step or ring of this alert went. The number of the ring stays in the dispatch, and is used only while the alert has no delivery row.
`from_row` of SHIFT-RISE-2820 is not needed any more and is gone from `plan_json`.

## Not changed

- Who is rung, when, and what the message says.
- Two rings that wait together: the first is dropped when the alert was taken meanwhile, and then does not stand for the second.
- The app and the browser push, and every rule of WhatsApp about number, consent, permission and pace.
