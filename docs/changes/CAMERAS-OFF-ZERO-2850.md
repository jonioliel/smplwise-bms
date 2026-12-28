# CAMERAS-OFF-ZERO-2850 - the tile of the disconnected cameras is red only while there is one

Release 2.85, over the 2.83 train. One screen. No migration, no new permission, no new text.

## What was seen
On the camera screen of a post (the kiosk wall) the tile "disconnected cameras" was red with the number 0. The colour was written into the tile and did not follow
the number. A red tile that is always there says nothing on the day a camera is really disconnected.

## The change
`screens/kiosk-wall`: the count is taken once, and the tile is red only when it is above 0. At 0 it looks like the tiles beside it. The number, the words and the
other tiles are as before.

## Release notes
- עברית: במסך המצלמות של עמדה, האריח "מצלמות מנותקות" אדום רק כשיש מצלמה מנותקת.
- English: On the camera screen of a post, the "disconnected cameras" tile is red only while a camera is disconnected.

## Tests
A workstation, 2026-12-28, one run at a time. The new spec opens each case at the size of a desktop, a tablet and a phone.

| What | Result |
|---|---|
| Before: `unit-kiosk-cameras-off-2850.spec.ts` | 3 failed as expected (the number is 0), 3 passed (one camera is disconnected) |
| c084e9d85c: the same spec, `unit-kiosk-wall-2641.spec.ts` and `unit-medium-rest-2540.spec.ts` | 61 passed (6 + the two whole files) |
| Types of the source and of the tests; eslint on the two files | clean |

NOT_RUN: the screen specs of the kiosk, the pixel specs, the whole unit suite and the full gate.

The two pictures `mr-kiosk-stats` of `pixel-medium-rest-2540.spec.ts` (1440 and 390) show this tile at 0, so they are expected to differ. They have to be made again
on the Linux runner before the branch joins a train.

## For the register
CAMERAS-OFF-ZERO-2850, release 2.85. To REVIEW once merged. Test: `unit-kiosk-cameras-off-2850.spec.ts` (`npx playwright test -c playwright.unit.config.ts`).
