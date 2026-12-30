# ALERT-TYPES-ROWS-2850 - every alert that can go to a shift has its row on the page of the notifications

Release 2.85, over the 2.83 train. One screen and its tests. No migration, no new permission, no new text.

## What was seen
On the page of the notifications an administrator marks which alerts go on waking a shift until someone takes them. The server takes that mark for 85 kinds of alerts
of the system. The page has its own controls for some of them, and since 2.82 a row with only a name and a mark for the critical ones it has no controls for. A kind
that is not critical and has no controls had no row at all, for example a recorder whose clock is wrong, a camera with a bad picture, a door that did not open for its
hours, an elevator out of service or a generator that is low on fuel. It could be marked only in the settings of the shift.

## The change
- `screens/system-notifications`: the row with a name and a mark is drawn for every such kind, whatever its severity. The names come from the server, as before.
- As before, a row is shown only where there is something to mark: with a team, and for a kind that this installation offers. Without teams the page does not change.
- `tests/fixtures/shift-alerts.json` holds the whole list of the server in place of the critical ones, and a server test fails when the file is behind.

Not in this change: whether such an alert is sent, to whom and in which channels. These rows have no such controls, as the critical ones do not.

With a team, and in an installation that offers every kind, the page is now longer: 60 such rows, 56 px each on a desktop and 92 px on a phone. They are one list, not
grouped.

## Release notes
- עברית: בעמוד ההתראות אפשר לסמן לכל סוג התראה אם להמשיך להעיר את המשמרת, גם לסוגים שלא הופיעו שם.
- English: On the notifications page every kind of alert can be marked to go on waking the shift, including kinds that were not listed there.

## Tests
All on the PC, one worker, against a build of the branch. The product code is the head of the change; only this page came after the runs.
- Before the change: the three tests of the marks in `evidence-shift-screens-2820.spec.ts` with the whole list of the server, 6 failed as expected.
- After: the whole of `evidence-shift-screens-2820.spec.ts` at desktop, tablet and phone, 386 passed, 19 skipped by their own size conditions.
- After: `evidence-notifications.spec.ts`, `evidence-notify-live.spec.ts` and `lost-edits-2820.spec.ts` at desktop, tablet and phone, 116 passed, 34 skipped by their
  own size conditions.
- Server: `tests/test_shift_alerts_2820.py`, the two tests of the list, passed.
- `tsc` on the source and on the tests, and eslint on the changed files: clean. The Python file was not linted (NOT_RUN: no linter on this PC).

NOT_RUN: the pixel specs, the whole suites and the full gate.

## For the register
ALERT-TYPES-ROWS-2850, release 2.85. To REVIEW once merged. Tests: `evidence-shift-screens-2820.spec.ts` and `tests/test_shift_alerts_2820.py`.
