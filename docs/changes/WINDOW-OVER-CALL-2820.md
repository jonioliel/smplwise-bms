# WINDOW-OVER-CALL-2820 - on a phone, an open form stands on the card of a call

An addition to `CALL-OVER-DRAWER-2820`, in a commit of its own (the coordinator, 2026-12-26). In 2.82 only if it is green and read in time; else in 2.83.

## The fault

On a phone the card of a call is a sheet at the bottom, about half of the screen. A short dialog is a sheet at the bottom too, so the card lay over all of it. While it rings the card can be hidden;
an answered call has no "hide", so the form could not go on until the call was hung up. In a drawer the last fields and the buttons were under the card. Nothing that was typed was lost.

## The change

- `sw-incoming-call` tells the window its card is in how high the card is (`--sw-call-room`), on a phone alone (600px, where the card is a bottom sheet), and takes it back when the card leaves.
- `sw-dialog` and `sw-drawer` stand on that height and are lower by it; their own body scrolls and their buttons stay in sight. With no card the value is 0: the same layout as before.
- The field that is written in is scrolled into sight when the room changes.
- A low screen (an open keyboard that shrinks the page) with a form above the card: the card's picture is smaller, and at 560px and less it stands beside the buttons, 160 x 90. It is never taken away:
  a door is opened from the card, and who stands at it can change after the answer (the coordinator, 2026-12-27). Only while the card is in a window.

## Known limits

- The player's panel and the automation editor do not move. A dialog that the card's corner covers on a tablet does not move either.
- Where the keyboard covers the page and does not shrink it, the lower part of the card is under the keyboard until it is closed; the form above it is not.
- A low screen leaves little room for the form while it rings (the card can be hidden), and while the card asks about a door: the field may be out of sight until the question is answered.
- A real phone keyboard was not tried: the test makes the screen lower.

## Tests

`tests/evidence-window-over-call-2820.spec.ts`: a drawer, a dialog, a dialog in a drawer and a drawer in a dialog, with one field and with thirty. Without the card, and on a tablet and a desktop with it, nothing moves (three sizes;
the layout is also written to a file and compared with the build before this change). On a phone the first field, the last one and the button are pressed while it rings and in the call; the same with a low screen.
At 700, 560 and 500px no door can be pressed without a picture in sight, while it rings and in the call.

Limits of the low screen (560px and less, by reading and by sum, not run):
- Doors stand one under the other there. With three doors, an open question and the talk line at 500px, the head of the card (the station's name) leaves the screen. The test covers one door.
- A station with no camera or no picture says so and still offers its door, and so does a picture that failed to load - as on every other screen today.
