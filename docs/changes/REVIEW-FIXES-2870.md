# REVIEW-FIXES-2870 - three findings of the review of the 2.87 screens

Release 2.87. Base: 16ad8cc8de. One commit for each finding, each with a test that fails on the code before it. No new text, setting, migration or field of the interface.

## 1. An emergency lock that was done was not told, and the sheet could be closed before a lock was answered
**Before.** A lock is on its way and an open is held.
- The question of the open ran out, or could not be asked, and then the lock was done: "sending" disappeared with no word. Only what was said of the open stayed.
- The open was done and its result was closed while the lock was still on its way, and then the lock was refused: nothing said so, also when the sheet was opened again.
  EMERGENCY-SENDING-FIX-2870 says that the sheet cannot be closed then; the button of the result did not follow it.

**Now.**
- The lock is told by name on the buttons, beside what was said of the open ("lock all doors: 4 of 4 doors confirmed"). It is not shown as the result of the sheet: that
  headline does not name the action, and after a press on "open" it would be read as if the doors were opened. The open can be started again at once.
- The button that closes the result waits for the answer of the lock. It is free again when the lock is done, refused, or has had no answer for 5 seconds.

After a question that was cancelled by the person, a lock that is done still shows its doors, as before.

## 2. The last runs of a schedule disappeared when one reading of them failed
**Before.** The details of a schedule read the runs again at each update of the schedules. One reading that failed replaced the runs on the window with "no runs".

**Now.** What is on the window stays until a reading that succeeds.

## 3. "The sending goes on" stayed after one reading that failed
**Before.** While a run on a large place is being sent, the details read it again every 10 seconds. One reading that failed ended that, and the sentence stayed.

**Now.** It is read again after a reading that failed too, until the run has ended or the window is closed.

## For the next version
Found in the same review, not changed here.

| Finding | Where | Proposal |
|---|---|---|
| The editor of a schedule takes no changes while a save is on its way, and the check and the save have no time limit. When the server never answers, the editor stays shut with no explanation and only "cancel" works. Read in the code, not run. | `src/screens/schedule-editor.ts` (`saving`), `src/api/client.ts` (`deadlineOf` limits readings only) | A time limit for both, after which the editor is open again and says that it is not known whether the change was saved |
| The row "no connection to the safety detectors" says that it rings at night also when it is on and all its channels are off. Read in the code, not run. | `src/screens/system-notifications.ts` (`linkNote`) | Say it only when a channel that rings is on |

## Release notes
- עברית: אם נעילת חירום הצליחה אחרי שהשאלה על פתיחת חירום פגה, המסך אומר זאת. אי אפשר לסגור את חלון החירום לפני שיש תשובה לנעילה, או שעברו חמש שניות. בפרטי תזמון, ההרצות האחרונות לא נעלמות כשקריאה אחת נכשלת.
- English: If an emergency lock was done after the question about an emergency open ran out, the screen says so. The emergency window cannot be closed before the lock is answered or
  five seconds have passed. In the details of a schedule, the last runs do not disappear when one reading of them fails.

## Tests
Run on the test server, 31.12.2026, code at 535f8f1139.

| What | Where | Result |
|---|---|---|
| The 12 new tests (10 in `unit-emergency-sending-fix-2870`, phone and desktop; 2 in `unit-schedule-area-screen-2850`) | the code before, 16ad8cc8de with the two test files | 12 failed, each on its own check: 6 on the line of the lock, 4 on the close button, 2 on the runs |
| The same 12 | 535f8f1139 | 12 passed |
| Eight files: the emergency sheet (`sending-fix`, `unlock-first`, `never-waits`, `unit-emergency`), the door lows of 2.55, `unit-safety-link-2870`, the two schedule files | 535f8f1139 | 194 passed |
| eslint on the four changed files; tsc with `tsconfig.json` and `tsconfig.tests.json` | 535f8f1139 | passed |

NOT_RUN here: evidence, layout and pixel tests, and these screens on a tablet. The full gate runs them.

## For the register
REVIEW-FIXES-2870. To REVIEW once merged.
