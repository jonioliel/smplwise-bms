# CAMERA-BIG-CSP-2850 - the enlarged picture of a camera card keeps its look under the strict policy

For 2.85. Interface only: no text, no route, no migration.

## What was wrong
With "enforce the strict policy" on (Settings, remote access), pages that are opened from outside refuse `<style>` elements. The enlarged view of a camera card
(`screens/devices-camera-card.ts`) had its layout in such an element, so the frame had no height and the picture was not seen: only the title and the close buttons were. With the setting off, and on the
local network, it was right.

## The change
The same two rules are a sheet that the enlarged view adopts (`adoptStyles`), as in `screens/live-camera-css.ts`. No other screen of the interface has a `<style>`
element in a template; `pwa/offline-page.ts` is a page of its own and did not change.

## Tests
`frontend/tests/unit-camera-big-csp-2850.spec.ts`: the real card on a page that is served with the policy text of `remote_channel.py`, normal and strict, phone and
desktop. It needs no server.

On the workstation, 2026-12-28, Chromium, one worker:
- before the change: 2 failed (strict policy, phone and desktop), 2 passed (normal policy)
- after the change: 4 passed
- `tsc -p tsconfig.tests.json`, and eslint on the two files: no findings

NOT RUN: the rest of the unit specs, the pixel comparison, the built interface behind the real remote channel, WebKit.

## For the register
CAMERA-BIG-CSP-2850. To REVIEW once merged.
