# CALL-CARD-STALE-2870 - an old call leaves a wall display and a kiosk page when the server is lost

## What was wrong
A wall display and the kiosk page stop showing that somebody rings 12 seconds after the last answer of the server (`SCREEN_STALE_MS`). Nothing changes at that moment, so the card was taken
off only by its own clock, which draws it once a second. A read that fails also stops that clock when there is no fresh call to show. When a read failed after the 12 seconds and before the next beat,
the clock was stopped and the card was never drawn again: it stayed on the screen with a frozen time. The reads go out every 3 seconds, so the fourth one fails right after the 12 seconds.

- On a wall display it stayed until the server came back, or until the display went over to its clock (two minutes without a server).
- On a kiosk page it stayed until the server came back.
- The card of a screen has no buttons, so nothing could be done from the old call. The card of the staff has no such limit of time and is not affected.

It is there since 2.83.0 (CALL-ON-WALL-KIOSK-2830). `evidence-call-on-wall-kiosk-2830` met it once in the nightly run of 31.12.

A second way to the same fault: the clock is also stopped while the call waits behind a critical alert. A call that came back into sight just before it became old was drawn without a clock.

## The change
`components/sw-incoming-call.ts` only:
- when there is no fresh call and a card is still drawn, it is drawn again, whether its clock runs or not;
- a card that comes back into sight starts its clock again.

## Release notes
- עברית: מסך קיר ודף קיוסק מפסיקים להציג שיחה מעמדת כניסה כשהקשר לשרת אבד. לפני התיקון הכרטיס יכול היה להישאר על המסך.
- English: a wall display and a kiosk page stop showing a door station's call when the connection to the server is lost. Before the fix the card could stay on the screen.

## Tests
`frontend/tests/call-card-stale-2870.spec.ts`: the time of the page and the answers of the server are in the hands of the test, so nothing in it waits for real time. On a built site, 2026-12-31:

| | tablet | desktop | phone |
|---|---|---|---|
| before the fix | 8 failed, 10 passed | 8 failed, 10 passed | NOT_RUN |
| after | 18 passed | 18 passed | 9 passed, 9 skipped (a phone has no wall display) |

The 8 are the card that stays: a read that fails at once, between two beats and just before the next beat, and the call that waited behind an alert, each on the wall and on the kiosk page. A line that hangs, a line that is
cut before a second answer, a page that slept, and an element that left the page and came back were right before the fix and are after it. When the server is back and somebody still rings, the card is back and its clock runs.

The specs that were there, `evidence-call-on-wall-kiosk-2830` and `evidence-ring-during-read-2820`, with the fix on a dev server: tablet 16 passed, 32 skipped; desktop 48 passed; phone 8 passed, 40 skipped.
