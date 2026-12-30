# REVIEW-FIXES-UI-2850 - three findings of the review of the 2.85 screens

Release 2.85. Base: the 2.85 draft at 8aecae52e5. One commit for each finding, each with a test that fails on the code before it.

## 1. The end of a backup upload was lost when its screen was left
**Before.** An upload in parts goes on when Settings > Backup is left, and the screen draws its progress again when it is opened. The result was written to the screen that
had started the upload. If that screen was closed, the row disappeared with no word: neither "uploaded", with the file in the list, nor why it failed.

**Now.** The result, kept or failed, stays beside the upload (`takeUploadEnd`, `src/api/backup-upload.ts`). The screen that is open tells it once, with the sentences it
already had, and reads the list again. If none is open, the next visit tells it. A cancelled upload leaves nothing to tell. The result is kept in the page only: a reload
of the page forgets it, as it does the upload itself.

## 2. Two multimedia devices that were saved together let go of each other
**Before.** The settings of the screens and of the players kept one "saving" key for all devices. A second save let go of the first, whose list went back to the old value
while its request was on its way, and the first answer let go of the second.

**Now.** Each device has a key of its own: its lists stay as chosen, and off, until its own answer.

## 3. Disarming one alarm panel waited for another
**Before.** The wait for the answer of a disarming was one for the whole screen. With two panels, the second could not be disarmed until the first was answered, or for 5
seconds.

**Now.** The wait is kept for each panel, both where the button is drawn and where the command is sent. The same panel still waits for its own answer.

Two disarmings may now be on their way together, so with more than one panel:
- a line about a command that was refused, or whose result is not known, starts with the name of its panel (the sentence itself is as before);
- a disarming whose answer was lost is told also when a newer command was sent. An arming still is not, as decided in OPERATE-ONCE-2850.

Not changed: arming, and leaving a zone out, keep one wait for the whole screen.

## Release notes
- עברית: סיום של העלאת גיבוי, הצלחה או כישלון, מוצג גם אם יצאתם מהמסך וחזרתם. שמירה של שני התקני מולטימדיה זה אחרי זה אינה מבלבלת ביניהם. כשיש כמה לוחות אזעקה, נטרול של לוח אחד אינו מחכה לאחר.
- English: The end of a backup upload, done or failed, is shown also when you left the screen and came back. Saving two multimedia devices one after the other no longer
  mixes them up. With several alarm panels, disarming one does not wait for another.

## Merging
Dry merges (`git merge-tree`) of 70a938d07d:
- with the draft at 451cfa97bd, and with the trial copy that also holds 2.83.1 (baaf868b2e): no conflict;
- with DISARM-NOT-CURRENT-FIX alone (12071146db): one conflict in `src/screens/security-alarm.ts`, the note about a state that is not current. It is between that fix and
  the draft, and is there without this branch too. The trial copy has settled it: `staleText`, with `sinceTime` inside it.

## A scene or a script that opens the door of a station: can it take more than 20 seconds?
Read in the code, not measured.
- **Today: no.** Such an item is refused before anything is sent, because the conversion of door steps has no source in the product (`CONVERSIONS`,
  `services/door_run_guard.py`). Any other run is limited to 15 seconds by the server, below the 20 of the screen.
- **Once the conversion is turned on: yes.** `open_plan_doors` opens the doors one after another inside the same request, each up to 35 seconds, after up to 15 for the run
  itself: 15 + 35 for each door. The screen would say after 20 seconds that the result is not known while doors are still being opened, and a second press is a new request,
  so the item could run twice.
- **Proposal, together with the conversion and not before it:** the server answers once the run was accepted, and the result of each door is read afterwards. The smaller
  way is a limit on the screen of 15 + 35 for each door with a margin, for which the server has to say how many doors there are.

## Tests
Three new specs, each case at phone, tablet and desktop size, on a mocked page: `unit-backup-upload-end-2850` (5 cases), `unit-media-save-two-2850` (2),
`unit-disarm-two-panels-2850` (4).
- **On the code before the fixes** (8aecae52e5, on the PC): 30 failed, 3 passed. The three are the case of an upload whose screen stays open, which was right before too.
- **After** (70a938d07d, on the test server): 33 passed.

On the test server, 29.12.2026:

| Check | Result |
|---|---|
| Every other unit spec that names one of the changed files | 576 passed, 4 skipped, 1 failed (a) |
| The specs of the alarm, the multimedia, the upload and OPERATE-ONCE-2850 on a trial merge with the draft and 2.83.1 (5305c219e4, not for release) | 600 passed, 4 skipped, 1 failed (b) |
| Pages on a built application: `backup-upload-parts-2820`, `backup-size-2820`, `evidence-alarm`, `evidence-system-multimedia` | 105 passed, 28 skipped, 2 failed (c) |
| Types of the tests, on the branch and on the trial merge | passed |
| ESLint of the 10 changed files, spec waits, design ratchet, i18n ratchet, unused exports, page marks | passed |

The four failures came while the server was busy with other work. Each test was run again, on the code before and on this branch:
- (a) `unit-emergency-never-waits-2850`, disarming while an arming has no answer, desktop, "armed_home": the second request was not seen within the 150 ms the test waits.
  The three sizes together again: 126 of 126 on the code before, 126 of 126 on this branch, 126 of 126 on the trial merge. Not reproduced.
- (b) `unit-operate-once-2850`, a scene in the room window, the first of two quick taps sent nothing, desktop. Again, phone and desktop: 60 of 60 before, 59 of 60 on this
  branch, 60 of 60 on the trial merge. **This test is not stable under load.** The room window does not use the files that changed here. Not mended here.
- (c) `evidence-alarm`, old deep links, mobile (the history map did not open in 5 seconds), and `evidence-system-multimedia`, the permissions line, tablet (60 seconds passed).
  Again, 6 times each in every project: 30 passed and 6 skipped, before and on this branch.

**NOT RUN:** the full gate, the pixel comparison, the live parts of the evidence specs (skipped without a backend), server tests (no server file changed), a real alarm panel,
a real upload over a slow connection.
