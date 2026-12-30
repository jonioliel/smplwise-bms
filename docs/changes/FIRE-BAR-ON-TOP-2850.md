# FIRE-BAR-ON-TOP-2850 - the red bar of a fire alarm over every open window

A row of the known limits of CALL-OVER-DRAWER-2820. Today the bar is drawn in the labelled demo only (`fire_ui` is off by default and no fire detection is connected);
this is ready before the first real source.

## What was
- A modal drawer and the automation editor make everything outside their `<dialog>` inert, and a dialog or the player's panel stands in the browser's top layer. The bar lay
  behind them: not seen, not pressed and not reached with Tab. On a phone, where a drawer fills the screen, nothing of it was seen.
- An alarm that began while a window was open was not seen until the window was closed.

## The change
- The bar is drawn in a box of its own, in the browser's top layer. While a window covers the page the box stands inside that window (the one that was opened last), with the
  mechanism of the call's card (`components/call-cover.ts`), and it comes back when the window closes.
- The window stands below the bar (`--sw-fire-room`), so its title and its close button stay in reach. With no alarm the value is 0 and nothing moves.
- The window stays open with what was written in it, and the focus stays where it was. A key pressed on the bar is the bar's: Escape there closes nothing.
- An element in full screen: the bar is seen over it.
- No new words. No server change.

## Decision
Pressing "open the floor" while a form is open leaves the page, and what was written in the form is lost. It stays so: in a fire alarm the way to the floor comes first.

## Known limits
- In full screen the browser gives every press to the element that is in full screen: the bar is seen, and is pressed after Escape.
- On a desktop the player's small panel, which stands beside its button, keeps its place; when that button is at the top of the screen, the bar may lie over the panel's head.
- The home interface and the wall display were not opened with a window of their own.

## Release notes
Nothing to tell: no site has a fire detection source.

## Tests
On the workstation:
- `unit-fire-bar-on-top-2850.spec.ts` (new) drives the whole application on a mocked page, at phone, tablet and desktop size: over a drawer, a dialog and a dialog in a drawer - an
  open window and then the bar, an alarm that begins while the window is open, the keyboard - and over an element in full screen. 30 passed.
- Before the change, on the phone: all ten failed (the drawer's cases failed on the tablet too; that run was cut by its time limit). The full screen case was written anew afterwards.
- Neighbours: dialog-toplayer, modal-stack, modal-stack-guard, design tokens, token-lint, incoming-calls, the cross-section specs, no-native-dialogs: 94 passed.
- Types and eslint on this branch merged with MAP-STATION-DOOR-2850 and INTAKE-SAVE-LIMIT-2850: 0 errors.
- Looked at: a phone with a drawer, a desktop with a dialog and with a drawer.

NOT RUN YET, written for the runner:
- two more cases, at the three sizes: the automation editor and the player's panel. Until then these two windows were checked by reading only.
- the proof before the change on the tablet and on the desktop, and the full screen case as it is now: `local/FIRE-BAR-PROOF-2850`, which holds only the test.

NOT RUN: `evidence-xsection-synoptic`, `evidence-call-over-windows-2820` and `evidence-talk-out-then-ring-2820` on a built application, the whole unit run, a build, the pixel baselines.

## For the register
To REVIEW once merged.
