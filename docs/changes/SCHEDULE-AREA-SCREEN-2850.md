# SCHEDULE-AREA-SCREEN-2850: a schedule on a whole floor, sub-area or room (the screens)

Base: `local/TRAIN-2850-DRAFT` at 7b25b63a63. The server side is `local/SCHEDULE-AREA-TARGET-2850`. The owner approved the mockup on 29.12.

## What changes for the person

- The device picker of the schedule editor has a switch: "התקנים" (as before) or "אזור שלם". With a whole area the person chooses kinds of devices and places. A device of
  these kinds that is added there later joins the schedule by itself; one that moves to another room leaves it.
- "מי נכלל" lists who is in now by room, who joined since the save, and who is not in and why. A device can be left out and put back.
- Televisions, amplifiers, speakers and players of the place turn off with a slot that turns off. They are named beside the count before the save, have a group of their own in the
  list of who is in, and each can be left out. A slot that turns on does not take them.
- Each slot turns on or off. A kind that the server marks as turned off only (heating, televisions and players; air conditioners until `SCHEDULE-AREA-CLIMATE.md`) is not turned on by a slot; when only such kinds
  are chosen, a slot that turns on is an error.
- The editor says before the save how many devices the schedule applies to and what it would do now. A place that was deleted is shown with a button that removes it.
- The details say of each run what was sent and, when it was not done, why (deleted place, no permission, too late, another action, no connection). The numbers are only of devices that
  the viewer may see.
- A run that a later schedule made unnecessary, or whose hour was before the save, says "not needed" and not "not done". Devices that were left to a later start are counted by themselves.
  A schedule that runs once and went while the system was disconnected is done within ten minutes of its hour; later it says that it was not done.
- A schedule whose place is not in the system (`place_unknown`) comes without a target. The list, the review list, the details and the editor say it, in place of an empty line of devices.
- The list, the week, the table and the details show the name of the place. A schedule on a floor is found also when the list is filtered by a room of that floor.
- When the connection component cannot do it yet (`capabilities.area_target` is not true), the switch stays on devices and the reason is written beside it.

## How it is built

- `api/schedule-targets.ts`: the types of the contract and three calls (`targets/places`, `targets/preview`, `{id}/target`). The kinds, their labels and `off_only` come from the server.
- `screens/schedule-target-logic.ts`: the rules without a DOM. `screens/schedule-target-panel.ts`: the choice and the list of who is in. `screens/schedule-target-section.ts`: the
  summary, shared by the editor and the details.
- The draft carries `target: { places, kinds, excluded, slots }`, its slots have no actions, and a schedule on devices is sent without the field. An unchanged target is sent back as
  it was received, so the server does not count it as a new save of the target.
- A slot of the editor has `turn` ("on" / "off"). Moving from devices to a place and back keeps it.
- Sub-areas (FLOOR-SUBAREAS-2850): they stand between the floor and its rooms, in the order that the server gives. On a divided floor the rooms stand by their numbers, those in no
  sub-area last, as in the other trees. The server does not offer a sub-area without rooms; one that a schedule already has stays chosen, and the picker says that it has no rooms to choose now.
- The home screen's schedules run scenes only and are not touched. The quick create is not changed in this version.

## The drag on a phone (`evidence-schedules-editor.spec.ts`)

A tap on the timeline scrolls smoothly to the panel of the hour, about 550 px. The test waited 900 ms, measured and dragged. When the scroll starts late (750 or 900 ms, made on purpose) it
fails in the same way as on the server, also on the train without this change. The test now waits for the browser's `scrollend`.

A first correction (fa14d00b09) waited until the whole panel was on the screen. It failed 5 of 5 in the real file: the panel grows by about 93 px after the scroll was aimed, so its end stays
below the screen. It had passed only in a copy where the scroll was made late, which hides that. It was taken back from the 2.85 train.

The file as it is now, phone, tablet and desktop, 5 times each: no delay, a page 6 times slower, and a scroll late by 750, 900 and 2000 ms; on this branch and on the train without it.
150 of 150 passed.

## The panel of a tapped hour on a phone (`schedule-editor.ts`)

The same 93 px were a flaw of the screen, on the train too: after a tap the end of the panel stayed below the screen. The scroll was aimed before the keys inside the panel were drawn; it is
now aimed one frame later. On a phone where the panel is taller than the screen its head, with the keys to copy, delete and close, is in view. On a tablet and a computer the page still does
not move under the pointer. Seen red first at 390 and 412 px; the tests open the editor in the app itself, with its bars.

## After the review of the screen (30.12)

- **Who the schedule acts for.** The server resolves the place by the rights of the person who saved it, and a change of the place, the kinds, what is left out or the hours replaces that
  person. The details and the editor now say whose rights count. When a save would replace another person, the side says so with the number of devices now and after it, and the save asks
  first; a split says it in its own dialog. A new name, days, dates or a moved hour do not replace anybody and are not asked about. After "keep mine" on a conflict the comparison is with the
  version that the server holds. When the numbers cannot be read, the question says that and shows none.
- **The choice of a whole area** always says that the schedule acts only on what the person may operate, with no number and no hint of other devices.
- **A refusal keeps what is known.** With one of two places deleted and an hour added, the server refuses the check. The side shows the words of the refusal, the deleted place and its remove
  key. The demo refuses in the same case.
- **A kind that was closed in the settings since** is shown in the picker by its name and can only be removed.
- **Not offered is not the same as not found.** A place that the server knows and does not offer stays chosen: a sub-area without rooms, a room without devices, or a place that is not in
  this person's list. Only one that is gone or not known is called not found.
- After the only place was removed the side says that no place is chosen, and the hour stays one of a place.
- While the server answers, "checking" is shown in place of the number of the choice before, in the picker and in the editor.
- In the list of who is in, the number beside a room does not count those that were left out.
- A connection component that is not connected is not called an old one.
- After a check that failed there is a key to try again, in the editor, the picker and the details.
- **A copy** belongs to whoever makes it, and a copy of an active schedule is active at once. When another person saved the original, the copy dialog says that the copy will act by the rights
  of whoever copies, and the two numbers when they differ. A split leaves both parts with the one who saved it, unless what the hours do is changed.
- **The order of the hours.** The screen shows the hours by the clock, and with an hour of the sun that order changes over the year. The server reads what each hour does by the order it
  holds. While the hours of a saved schedule are the same ones, they are sent, checked and compared in the order of the server, and its answers are read back in the order on the screen; so a
  new name alone never moves the schedule to the rights of another person. The same for both parts of a split. When an hour is changed they go by the clock, as before, and if that changes
  the order of what they do, the question about the rights is asked.
- The copy key waits until it is known who saved the original, and not for the numbers; a failed answer releases it with the line about the rights.

## Checks

Status on 2026-12-30: not final. A full round on the final head, together with the final server head, is still due.

Runner, commit d0c5b95de8:

- types, lint and build: passed.
- the two new unit files: 28 passed.
- the unit files of schedules and alerts, old and new: 501 passed, 8 skipped, 3 failed. The three expected a demo row and counts
  for the new alert source `schedule.partial`; corrected in 7fdb3833a0, where `unit-notifications.spec.ts` passed on the
  workstation (53).
- the page tests of schedules and automations: 364 passed, 43 skipped, 1 failed: `evidence-schedules-editor.spec.ts`, phone,
  "a tap on the empty vertical timeline adds an hour; the bottom edge is dragged with the pointer". The hour was added, the drag
  did not reach 04:00 within 5 s. It passed on 157b9eb7e5. The cause was found later (above).
- two page tests and one new unit test that failed on 157b9eb7e5 passed on this commit.

Workstation, after the answers of the server at 0d185c2c83 were taken in (`later`, `before_save`, `unsure`, `by_later`, `place_unknown`): types, the word forms check and the lint of the
changed files passed; the two unit files of this change passed (12 and 20). The other unit files and the page tests were not run again on it.

Workstation, over the train 0ddc4f8fb7 with the sub-areas: types, word forms and lint of the changed files passed; 13 unit files one by one passed (24 and 14 in the two files of this
change); `evidence-notifications.spec.ts` on desktop and phone: 64 passed, 4 skipped. The entry file of the build: 699,583 B gzip, 29 B more than the train (the row of the new alert).

Workstation, on the joint branch with the server part (d6d6d2eb9f) over 2.85 (45bda15f65):

- types, word forms, lint of the changed files and the build passed; the entry file is 699,597 B gzip (the budget is 707,000), and the schedule screens are not in it;
- the hour's panel and the drag, on the phone, tablet and computer projects, 5 times each: 90 of 90;
- the page files of the schedules (editor, list, unknown, parity) in three projects: 270 passed, 11 skipped and 1 failed. The one was the new test itself: on a touch screen the search row
  floated over the point it tapped. It is corrected and is in the 90 above; the four files were not run again as a whole;
- 14 unit files one by one passed; `unit-schedules-off-hint-2790.spec.ts` needs a running page and was not run;
- the files of the schedule target, the sub-areas and the schedules of the server: 312 passed;
- the screens against the server itself over HTTP, with the test home of the schedules (its component and its devices are stand-ins): 8 of 8. A schedule on a sub-area made and saved in
  three sizes, its hour, its runs in the details, its rooms taken out, the sub-area deleted, a person of one floor, and an old connection component.

Two things that the pictures of that run showed were corrected after it, each with its test, and the types, lint, build, the unit files of the change and the 8 of the real server were run
again: how many are on is said also for one device and for none, and the green "valid and ready to save" is not shown above a place that was deleted or that the schedule does nothing in.

Workstation, 30.12, after the review of the screen:

- the new tests were seen red on the screens before the fixes (21 failures), and pass on the fixed ones: the two unit files of the change, 71 of 71, now also at 1024 by 768;
- types, the types of the tests and the lint of the changed files are clean; 13 other unit files one by one passed, and `unit-schedule-editor-logic.spec.ts` skips its 8 by itself;
- the build passed; the entry file is 699,582 B gzip (the budget is 707,000);
- the files of the schedule target, the sub-areas and the schedules of the server: 326 passed;
- the screens against the server itself over HTTP, as before: 9 of 9. A schedule that a manager of one floor saved holds one device; the question before the save of another person said 1 and
  3, a cancel left it with the one who saved it, and after the save it held exactly 3. With one of two places deleted, the refusal, the deleted place and its remove key are there;
- the page files of the schedules (editor, list, unknown, parity), one project after the other: tablet at 1024 by 768, 89 passed and 5 skipped; phone, 89 and 5; computer, 93 and 1;
- the end words of an alert of part of a place (`notify_sources.py`): red first in both orders; then the file of the schedule's events and the files of the alerts, 285 passed.

Workstation, 30.12, after the order of the hours was corrected (b4dd0844bb):

- the new tests were red on the screens before (6 failures); the two unit files of the change pass, 78 of 78; types, the types of the tests and the lint of the changed files are clean;
- 13 other unit files one by one passed, and `unit-schedule-editor-logic.spec.ts` skips its 8 by itself; the build passed, the entry file is 699,582 B gzip;
- the screens against the server itself: 10 of 10. The new one: two hours held as sunset and then 18:00, saved by the manager of one floor; another person changed the name alone, and the
  schedule stayed with the one who saved it, its hours in the same order;
- the page files of the schedules: tablet at 1024 by 768, 89 passed and 5 skipped; phone, 89 and 5; computer, 93 and 1.

NOT_RUN: a full round on the runner; a real connection component and the lab; pixel baselines. `evidence-notify-live.spec.ts` expects 28 kinds of alerts since November; the server here shows
40 rows, so that number was old before this change and is left as it is.
