# CALL-OVER-DRAWER-2820 - an incoming call over an open drawer or dialog

An exit condition of 2.82 (the coordinator, 2026-12-26). It stands on `TALK-OUT-THEN-RING-2820`, whose three tests of the station's drawer found it.

## The fault

- The modal drawer (`sw-drawer`) and the automation editor open with `showModal()`: everything outside that `<dialog>` is inert, whatever its z-index. The card of an incoming call
  lay behind it, dimmed; no press reached "answer", "decline", "disconnect" or the door. On a phone the drawer fills the screen, so the card was not seen at all.
- `sw-dialog` and the player's panel stand in the browser's top layer, which paints above every z-index: they covered the card too, and kept Tab to themselves.
- It is as old as the card: by the code, 2.80 and 2.81.2 have it too. Until the update: close the window (its close button, or Escape), and the card is there. Closing the station's drawer ends a talk opened from it.

## The change

- `components/call-cover.ts` knows the windows that are open and the place inside each where the card goes. The four windows above say when they open and close.
- `sw-incoming-call` draws its card in a box of its own. While a window covers the page the box moves into it - the one that was opened last - and comes back when it closes. With no such window the card
  is where it was, drawn as before. The state of the call, its talk and an open door question stay with the element, which does not move.
- The window stays open with everything typed in it. The call takes no focus, so who writes goes on writing; when a call that was
  pressed ends, the field that was written in has the focus again.
- The keys: Tab goes through the window and the card. A key pressed on the card is the call's alone: Escape there closes nothing, and Enter on "answer" does not answer a question that is open.
- The home interface opens none of these windows; its sheet did not change. No new words, no server change.

## Known limits

- The red fire bar (`sw-fire-bar`) is held back by a drawer in the same way. Today it is drawn in the demo only; a row of its own.
- A camera or the camera wall in full screen shows nothing of the page, the card included. As before; Escape leaves full screen.
- Where a station offers no talk from here, "answer" opens that station's page, as before, and so leaves the window that was open.

- A list that opens as a sheet on a phone (the setting `ui.dd_phone` = sheet, not the default) makes the page inert, the card included, until it is closed. As before.
- Who came to the card with Tab, and not by a press, does not get the field back when the call ends.
- `sw-sheet`, the notification centre and the hand-built windows lie under the card, so it is seen and pressed; they still keep Tab to themselves. As before.
- A drawer that the browser closes by itself (no `cancel` first) does not release its scroll lock, its layer and its Escape listener. As before; a row of its own. The card does not go into such a drawer.

## Tests

- `tests/evidence-call-over-windows-2820.spec.ts`, three sizes: over a drawer, a dialog, and a dialog in a drawer - answered and hung up with the draft in place; the keyboard; closed while it rings; a window that opens
  while it rings, and one that leaves the page; a drawer that the browser closed by itself; over a question of the system.
- `tests/evidence-talk-out-then-ring-2820.spec.ts`: the card is looked for wherever it is, and its
  microphone in the station's drawer is set after the media mock, which had put its own over it.
- By reading only: the player's panel and the automation editor.
