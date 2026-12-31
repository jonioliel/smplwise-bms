# EMERGENCY-SENDING-FIX-2870 - a lock that is on its way is not forgotten

Found in the review of EMERGENCY-UNLOCK-FIRST-2870. Since that change an emergency open can be held while an emergency lock is still being sent. The sheet kept the lock
only as long as it showed "sending", so the question of the open made it forget the lock.

## What went wrong
A lock is confirmed and has no answer yet. The open is held, and then its question is cancelled, or runs out, or could not be asked at all:

- "sending" was gone and the button of the lock was free, with the lock still on its way: it could be sent a second time;
- the server refused the lock, or did not answer: nothing on the sheet said so.

A refusal, or no answer, that came while the question of the open was on the sheet was not told either.

## The change
`frontend/src/door-windows/emergency.ts` only:

- the lock that is on its way is kept apart from the step of the sheet, until it is answered or has had no answer for 5 seconds (the rule of EMERGENCY-NEVER-WAITS-2850);
- after a question that was cancelled, ran out or could not be asked, the sheet goes back to "sending": the lock button is shut, the open button is free;
- a failure of the lock is always told. Beside something newer it is told by name ("lock all doors: ..."), on the buttons, in the question of the open, while the open is being
  sent and in its result. It closes none of them;
- a lock that succeeds after the question was cancelled shows its doors, as it does with no question in between;
- while a lock is on its way the sheet cannot be closed, also from the question of the open. That was the rule for "sending" already.

After 5 seconds without an answer the lock button is free again although the lock may still arrive. That is the older decision that an emergency never waits; now it is said.

No new text (the name of the button and the existing sentences are put together), setting, migration or field of the interface. Nothing changed on the server.

## Release notes
- עברית: אם נעילת חירום נכשלה בזמן שנשאלה שאלה על פתיחת חירום, המסך אומר זאת. ביטול השאלה לא משחרר את כפתור הנעילה כל עוד הנעילה בדרך.
- English: If an emergency lock fails while an emergency open is being asked about, the screen says so. Cancelling that question does not free the lock button while the lock is on its way.

## Tests
Workstation only, the real sheet on a mocked page with a clock that stands still.
- `frontend/tests/unit-emergency-sending-fix-2870.spec.ts`: 7 cases in each of two sizes (phone, desktop): 14 pass. On the code before, all 14 fail.
- `unit-emergency-unlock-first-2870`, `unit-emergency-never-waits-2850`, `unit-emergency` and `unit-door-emergency-roles-emrole-295`: 90 pass.
- Seven more files of the same screens and of physical presses: 400 pass, one failed. `unit-lows-frontend-2550-doors` looked for the text of the lock button's condition from before
  EMERGENCY-UNLOCK-FIRST-2870. The spec now asks for the present one (no place, or a lock on its way). NOT RUN here after that change:
  it is in the run of the merged train.
- The lint and the type check of the changed files pass. `tests/helpers/operate-once.ts` can now hold an error answer back, too.

NOT RUN: the whole unit set, a build, and the page and picture specs on a built application.

## For the register
EMERGENCY-SENDING-FIX-2870. To REVIEW once merged.
