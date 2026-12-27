# LOAD-FAILED-REST-B-2830 - the reads that were left: a failure is said, not shown as "none"

Target 2.83. Builds on LOAD-FAILED-2820 (`components/load-state.ts`), which this branch does not change.

| Place | Before | Now |
|---|---|---|
| Edit of a booking (`calendars/event-drawer.ts`) | a day that was not read looked free, and a free time was suggested | no "free" and no suggestion; "did not load, try again", and the same day can be read again |
| Card of a boiler or a tap (`components/device-activity.ts`) | with unread schedules a second auto-off could be set; a refused cancel or switch was silent | no auto-off is offered when the schedules were not read, and its keys wait while they are on their way; the refusal is said |
| The same card, auto-off | a cancelled auto-off was still shown when the list after it did not come | it goes at once; "not cancelled" is said only when the list still has it or was not read; a lost answer to a new one reads the list again |
| The same card, the device itself | a failed read took the keys away, also after each command | "unknown", a row with "try again", and the off key stays for who may control the device; no auto-off keys until the state is read |
| Deployment plans (`components/wk-schedule-library.ts`) | unread owners looked like "nobody owns it", with "take ownership" | neither action until the owners are read |
| Log of reminders (`maintenance/log-page.ts`) | a new filter over the list of the old one | the row, without the old list |
| My own numbers (`tickets/my-numbers.ts`) | nothing | the row |
| Next two weeks (`screens/tickets-overview.ts`) | dates of a quotation whose detail failed were left out | the existing "partial" line; a refusal (403/404) stays silent |
| Home diary tile (`home/home-diary.ts`) | "quiet today" | "not available", or no claim about the day when a part is missing |
| Events beside the large camera (`screens/live-wall.ts`) | "loading" for ever | the row |
| Partner delivery log (`components/sw-partner-api-card.ts`) | an unhandled rejection and "none" | the row |

Tests, written before the code: `tests/load-failed-rest-b-2830.spec.ts`, `tests/load-failed-rest-b2-2830.spec.ts`.

Status, run on the PC at 6fb7cc39a6 (over TRAIN-2820 at f61778741c):

- Each of the 12 tests failed on the old code for its own reason, and passes with the change (desktop; two of them on the phone too).
- Types of the changed files and what they import, eslint, and 82 unit tests in 7 files: passed.
- Neighbours, desktop only: device activity, device cards, reminder log layout, calendar views, camera wall, tickets overview, WisKey schedule writes, home, maintenance: passed (3 skipped).
- Pictures were looked at in Hebrew, desktop and phone. The phone has no events panel beside the large camera.
- NOT_RUN: the build, the types of the whole project, the pixel comparison, the tablet, English pictures, a live server.

After the review of 12c6cdc5b9 (the auto-off and the off key of a device), run on the PC at e18f947264:

- The seven new tests of the device card failed on the code of 12c6cdc5b9; "turns nothing on" also failed on 7a8c2e98f6, the fix before the last one.
- The whole file passes with the change: 13 on desktop. The device tests were also run on the phone, in the copy that takes the pictures.
- Types, eslint and 54 unit tests (load state, translations, device activity, tickets of a device): passed.
- Neighbours, desktop only: device activity (1 skipped), device cards and their verification, tickets of a device: passed. The other neighbours above were not run again.
- Pictures were looked at in Hebrew, light, desktop and phone.

Added on top, after the reading of 8502477a9c:

- While the device is read for the first time (after 0.7 s) whoever may use it gets the off key; a vacuum gets pause and dock. When the device turns
  out to be off, the on key that takes that place waits 0.7 s, so that it is not pressed by mistake.
- An auto-off that the server passed on and did not confirm (`status: unknown`, or 504 `scheduler_timeout`) is said on the card. The list is read
  again every 5 s for a minute and then every 30 s, and no second auto-off is offered until it is found or its time passed, also after the card
  was closed and opened again. A reload of the page forgets it. The device is not turned on by it.
- The head of the card does not repeat the state of the tile. It was so already; there is a test for it now.

Status of this part, run on the PC at 4f87ecb979:

- On the code of 8502477a9c four of its seven tests failed, each for its own reason; the other three hold behaviour that was there already.
- The whole file passes with the change: 18 on desktop. The two auto-off tests and the two of a device that is still read were also run on the phone and
  on the tablet, in the copy that takes the pictures.
- Types of the changed files and what they import, eslint and 54 unit tests: passed.
- Neighbours, desktop only: device activity (1 skipped), device cards and their verification, tickets of a device: passed.
- Pictures of the unconfirmed auto-off were looked at in Hebrew, light, in the three sizes.
- NOT_RUN: the build, the types of the whole project, the pixel comparison, English and dark pictures, a live server.

Added on top, after the reading of cc6c7a44e3:

- "Not set" is said, and the minutes come back, only when the auto-off was surely not made: a refusal (4xx, or the scheduler's own no), or an error that comes
  before anything is sent. Every other failure waits like an unconfirmed one: a connection that was cut, an error of a proxy, a scheduler that broke off.
- The wait is bounded. After 18 good reads of the list, one every 5 s (a minute and a half), without the auto-off, the card says that it is not in the list and
  offers the minutes again. A good read is one where the server is in touch with the scheduler (`status.available` "ok" and not `stale`); a list that does not
  load is not counted, and a list that the server kept from before starts the count again. By the code a new schedule is in the list a second or two after it
  was made; this was not measured on a live system. After that the list is read every 30 s until the chosen time passes, and an auto-off that comes late is
  shown, beside the second one if there is one, and each can be cancelled.
- The start key of a vacuum that takes the place of the pause key waits 0.7 s, like the on key.
- While an auto-off is looked for, schedules that still do not load keep their failure line; it does not blink with every try.
- Not covered: the server records a lost link while creating as "failed" (`schedule_ops.py`, a separate row). An auto-off that somebody else set for the same
  device ends the wait.

Status of this part: see the end.

Status at a832df8911, run on the PC on 27.12 against a production build:

- The five failures at b9b1ceb212 were faults of the tests, the code did not change. Four sped the wait up by the source text of a timer, which a
  minified build does not keep; the tests now move the clock of the page. The fifth pressed "try again" while the card had already read the device by
  itself.
- Both files, desktop, tablet and phone: 40 passed, 0 failed, 68 skipped (most tests run on desktop only; two run on the phone and the tablet).
- The code of a832df8911, the answer to the finding on a link that broke while the auto-off was sent, was not read again.
- NOT_RUN: the pixel comparison, English and dark pictures, a live server. The 90 s also need SCHEDULE-CREATE-UNKNOWN-2830.
