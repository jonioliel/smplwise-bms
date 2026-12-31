# ROW-UNDER-FINGER-2880 - a press never acknowledges an alert that just came under the finger

Status: development, not merged. Built on TABLE-MARK-2880 (the shared table draws its rows by key), so it is released only together with it, after every screen of that table ran on desktop and tablet.

## What was wrong
Lists that are read again by themselves, newest first, with a key in every row that acts at once: the water alerts (every minute), the active alerts of the generator (every 15 seconds) and the
notification centre (as events come). An alert that comes in, or leaves, moves the rows, so
- a press right after it acknowledged the alert that now stands in that place;
- a press that began before it and ended after it did the same, because the rows were drawn by place: the key under the finger stayed and its alert changed;
- the keyboard focus, and in the notification centre an open row menu, stayed in the place and passed to another alert.

## What was changed
- `components/press-settle.ts` (new), one rule in one place: for 0.7 seconds after an item took the place of another one, a press on it does nothing. Nothing is sent, the item stays shown as it was, and the
  next press works. A press that is held while the rows move counts from its release. The keyboard is not held, because its focus follows the item. Another filter is a new list, not a list that moved.
- Nothing is held back: a new alert is shown at once. No text was added and no key looks different.
- Water alerts, generator alerts, notification centre: the rows are drawn by key, and the keys that act use the rule. In water the snooze key as well; a choice in its open menu is always sent, because the menu
  stands still and belongs to one alert.
- Notification centre: an open menu stays with its notification and closes with it. A press in the menu that came too early leaves the menu open.
- The alert of a shift had this rule for itself (its keys are disabled for 0.7 seconds when another alert takes its place). It now uses the shared one and behaves as before.
- The rows have no long press and no swipe of their own.

## Not in this change
The same pattern in maintenance (`maintenance/list-page.ts`), shift events (`screens/shift-now.ts`), incoming messages (`tickets/inbound-queue.ts`), the wall panel at home (`home/home-wall-rest.ts`) and the bypass
switch of the alarm (`screens/security-alarm.ts`, behind a question): a separate branch after this one.

## Tests
| What | Result |
|---|---|
| `unit-row-under-finger-2880.spec.ts` on the code before | NOT_RUN |
| `unit-row-under-finger-2880.spec.ts` | NOT_RUN |
| the tests beside it (shift, notifications, generator, shared table) | NOT_RUN |
| types with the tests, eslint, spec waits | NOT_RUN |
| a real phone or tablet, a real server | NOT_RUN |
