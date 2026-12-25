# SHIFT-REMINDER-HOUR-2830 - "due soon" goes to the shift that will do the task

Version 2.83. Found in the review of SHIFT-MAINTENANCE-2820; the coordinator asked for it on 2026-12-26.

## What was wrong

The reminder "due soon" of a task of a team went to whoever worked at the moment it was sent. The worker sends it with the first pass of the day, so a task
of the morning was told to the night shift, and close to a change of shifts the wrong people heard it.

## What changed

- "Due soon": the shift that runs at the task's hour. Without an hour: the shift that runs or the next one with people that begins today, and for a later day the
  first one with people that begins on that day. The same rule as "responsible" on the task's card (`Duty.shift_of`), but without its limit of 7 days: a
  reminder can be set earlier than that, and the changes of the plan are then read up to that day.
- "Late" is as before: whoever works now can still do it.
- Nobody there: the team's manager, also when somebody else works at the moment of sending.
- An hour on the change of shifts belongs to the shift that begins. An hour after midnight belongs to the night shift that began the evening before.
- The holders of `maintenance.manage`, a task of a person, and the right the centre asks for (`maintenance.view`) are as before.

## Known limits

- One reminder per due date: when the plan changes after it was sent, whoever came in is not told again. The page of the shift shows the task to them.
- The person may be at home when it is sent. By default these reminders are shown in the app only, with no push; when an administrator turned push on, the
  quiet hours apply.

## Rollback

Code only; nothing is stored.

## Tests

`tests/test_shift_reminder_hour_2830.py`: both sides of a change of shifts and of midnight, days and weeks ahead, nobody there, late, and the whole way from the
worker to the recipient.
