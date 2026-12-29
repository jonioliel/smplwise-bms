# PICK-WHOLE-ROOM-2850 - a whole room or floor is marked with one press, in a schedule and in an automation

Stage A of the owner's request of 28.12.2026. Stage B, a schedule on the place itself, is another row.

## What was
The pickers of a schedule and of an automation took devices one at a time. The picker of a schedule had groups by room only, by the room's name, so two rooms of the same name on two floors
were one group. A choice that does not fit in one schedule was refused after the picker closed, or by the server when it was saved.

## The change
- The heading of a room and of a floor is a box: empty, in part, full, with "3 of 5" beside the name. A press marks every device that may be chosen there; a press on a full one takes them
  down. "5" is what one press can mark. What was marked by hand beside them stays.
- Locks, doors, gates, alarms and sirens stay out, and so does everything that a group action leaves out, on or off: a protected switch, a device of the map's door layer, a device that may open an
  intercom's door, a fixed valve or water heater that was not included in the settings. They are marked one at a time, and a line under the room says how many.
- The same holds for every kind that no group action reaches (`device_bulk.GROUP_DOMAINS`, taken from the group actions themselves): scenes, scripts, helpers, numbers, selects, buttons, vacuums
  and humidifiers. Each of them can still be chosen by itself.
- A schedule: a device that its slots would do nothing with, a television or a player for example, is not marked by the press, not counted, and not listed as chosen. A line says how many are not
  included, and the box of such a room stays "in part". One that is marked by itself gets the same line, in the picker and beside the devices of the schedule, until a slot is given an action
  for it by hand, as before.
- With a search on, the box and its count are about what is shown only.
- By type there is no box in the headings.
- A schedule: up to 20 actions in one slot and 50 devices in one schedule (the server's limits, and the 20 is also the bridge's). When a choice does not fit, the picker says so beside the
  confirmation, with the number, and the confirmation waits. Only what a slot really gets is counted, also before there is a slot. An automation (50) and a scene (100) say it in the picker too; there every press is already in the draft, so "done" stays open.
- An automation's action drives one kind of device, so a press takes the kind that was chosen first, or that of the action, and the picker says so. A trigger and a condition have no boxes.
- After a press on a whole place the picker says that the list is fixed: a new device does not join.
- Server: the two catalogues carry `one_by_one` for every device; the schedules' catalogue holds 2,000 devices (it was 500). If a list is still cut, the picker says so.

## Decisions
- The heading of a floor is shown when there is more than one floor or when the floor has more than one room: a person of one floor marks it at once too.
- The list of the chosen devices names the first eight and counts the rest, so that a whole floor does not push the list away.
- Switch protection (CR-019) applies to group actions only, and that rule did not change. A press on a room or a floor is a group choice, so the two catalogues may say which devices it leaves for
  a press of their own. `test_switch_protection_reach_guard.py` allows exactly this, by the structure of the code: in `catalog_payload` of `schedule_view.py` and `automation_view.py`, for the value
  of `one_by_one` only. A read anywhere else in the modules of schedules and automations, or one that decides `selectable`, `class` or `sensitive`, still fails the test, and the test shows that it
  does. A protected switch is chosen by itself, saved and operated, in a schedule and in an automation.
- Devices without a room have no box of their own; those with a floor are in the floor's box.

## Known limits
- The catalogue of the automations is cut at 2,000 entities, sensors included, and does not say so.
- Picking devices of two kinds one by one in one action is possible as before; the check of the draft answers it.

## Release notes
- עברית: בבחירת ההתקנים של תזמון ושל אוטומציה אפשר לסמן חדר שלם או קומה שלמה בלחיצה אחת. מנעולים, דלתות, אזעקה, סירנות ומתגים מוגנים מסומנים רק אחד אחד. אם הבחירה גדולה מדי לתזמון אחד, זה נאמר לפני האישור.
- English: When you choose the devices of a schedule or an automation, one press marks a whole room or a whole floor. Locks, doors, alarms, sirens and protected switches are marked only one by one. A choice that is too large for one schedule is said before you confirm.

## Tests
- `test_pick_whole_room_2850.py` (new): 6 passed. Without the change 4 of the first 4 failed, and without the rule about the kinds the last 2. The catalogue of 1,213 devices is answered in 0.9 s.
- `test_switch_protection_reach_guard.py`: 22 passed; 12 of them change the real code in a way that is not allowed and see the guard fail.
- `unit-pick-whole-idle-2850.spec.ts` (new), the editor of a schedule on a phone and a desktop: 8 passed; on the code before, 8 failed.
- `unit-pick-whole-room-2850.spec.ts` (new), phone, tablet and desktop, with the two editors: 45 passed.
- The unit specs of schedules, automations, scenes, menus, texts and counted texts: 391 passed with the two above, 8 skipped.
- `evidence-schedules-editor`, `evidence-schedules-list`, `evidence-automations-builder` and `schedule-unknown-2830` on a build, three sizes: 365 passed, 43 skipped. One old case changed: a person of one
  floor now sees its heading, by the decision above.
- Types and lint are clean. Not run: the pixel specs, the whole suites and the gate.

## For the register
To REVIEW once merged.
