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
- With a search on, the box and its count are about what is shown only.
- By type there is no box in the headings.
- A schedule: up to 20 actions in one slot and 50 devices in one schedule (the server's limits, and the 20 is also the bridge's). When a choice does not fit, the picker says so beside the
  confirmation, with the number, and the confirmation waits. An automation (50) and a scene (100) say it in the picker too; there every press is already in the draft, so "done" stays open.
- An automation's action drives one kind of device, so a press takes the kind that was chosen first, or that of the action, and the picker says so. A trigger and a condition have no boxes.
- After a press on a whole place the picker says that the list is fixed: a new device does not join.
- Server: the two catalogues carry `one_by_one` for every device; the schedules' catalogue holds 2,000 devices (it was 500). If a list is still cut, the picker says so.

## Decisions
- The heading of a floor is shown when there is more than one floor or when the floor has more than one room: a person of one floor marks it at once too.
- The list of the chosen devices names the first eight and counts the rest, so that a whole floor does not push the list away.
- Devices without a room have no box of their own; those with a floor are in the floor's box.

## Known limits
- The catalogue of the automations is cut at 2,000 entities, sensors included, and does not say so.
- Picking devices of two kinds one by one in one action is possible as before; the check of the draft answers it.

## Release notes
- עברית: בבחירת ההתקנים של תזמון ושל אוטומציה אפשר לסמן חדר שלם או קומה שלמה בלחיצה אחת. מנעולים, דלתות, אזעקה, סירנות ומתגים מוגנים מסומנים רק אחד אחד. אם הבחירה גדולה מדי לתזמון אחד, זה נאמר לפני האישור.
- English: When you choose the devices of a schedule or an automation, one press marks a whole room or a whole floor. Locks, doors, alarms, sirens and protected switches are marked only one by one. A choice that is too large for one schedule is said before you confirm.

## Tests
On the workstation:
- `test_pick_whole_room_2850.py` (new): 4 passed; on the code before, 4 failed. The catalogue of 1,213 devices is answered in 0.9 s.
- `unit-pick-whole-room-2850.spec.ts` (new), phone, tablet and desktop: 36 passed. On the code before, desktop: 10 of 12 failed; the two that passed say that there is no box by type, and measure
  headings that were not there.

## For the register
To REVIEW once merged.
