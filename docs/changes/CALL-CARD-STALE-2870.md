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
