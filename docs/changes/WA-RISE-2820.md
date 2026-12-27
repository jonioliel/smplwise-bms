# WA-RISE-2820 - a warning that becomes critical is sent by WhatsApp inside the de-duplication window

For 2.82, over SHIFT-RISE-2820. No migration, no new setting, no new text.

## The fault

WhatsApp skips a repeat of an alert when a message about the same alert went to the same person in the last `dedupe_min` minutes (30 by default). It looked at the time
only. A person who got the warning ten minutes ago did not get the danger it became. The app and the browser push did.

The ordinary escalation had the same fault. Its steps begin again when a warning becomes critical, and WhatsApp counts the steps that a person was sent: a manager who
had been called for the warning was not called for the danger.

## What changed

- When an alert becomes critical, the dispatch carries the newest delivery row that the alert had at that moment (`after` in `notify_outbox.payload_json`). WhatsApp skips
  it only for a person to whom a later row of this alert went, or still waits to go.
- Each step of the ordinary escalation carries the same mark, and is skipped only for a person to whom that step went.
- The severity of an alert never goes down while it is open, so it becomes critical once. A condition that jumps between warning and danger is still one message.
- The same dispatch, run again after a restart, finds the row of the first run and is skipped.
- A warning that was not planned yet at the rise is written with the new severity. It is then the message about the danger, and there is no second one. One that is
  planned and waits for the pace of the number goes out with its own words, and the danger after it.

## Not changed

- A repeat, a reminder, and a rise that does not reach critical: once in `dedupe_min`.
- Number, consent, permission, snooze, quiet hours, quiet windows, the pace of the number and the limits of an hour. All of them are checked as before.
- The messages to a shift. They never went by the window (SHIFT-RISE-2820).
- The mark is left out when the alert has no delivery row yet: nothing was sent that could be taken for a repeat.
- A dispatch that was queued before the update has no `after` and follows the window.
