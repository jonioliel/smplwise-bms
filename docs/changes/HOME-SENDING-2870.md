# HOME-SENDING-2870 - a button that was pressed says "sending"

Approved by the owner on 30.12.2026 (question 17, option a), from the pictures of the door and of the scene. HOME-ONCE-2850 keeps a second press from being sent; its button
looked the same as before the press.

## The change
From the press until the answer, in the home interface:

- **A door:** the button says "שולח…" (EN "Sending…") with a ring that turns. The line above it goes on saying what is known of the door; it changes only when the door reports.
- **A scene:** the ring is in the place of its icon and the line under its name says "שולח…", on the scenes card and among the favourites.
- **Locking a door, and opening a door from the call sheet:** the same look. They were not in the pictures.

Arming and disarming keep the words they had. After any answer, or after the 20 seconds of HOME-ONCE-2850, the button is as it was. For a person who asked for less motion the
ring stands still, and the word says it.

`frontend/src/home/home-sending.ts` holds the ring and the word. The home interface has two languages, Hebrew and English.

## Tests
`tests/unit-home-sending-2870.spec.ts`: a door, a scene, the favourites, a lock and the call sheet, at 320, 390, 768 and 1440 wide, in Hebrew and in English.
