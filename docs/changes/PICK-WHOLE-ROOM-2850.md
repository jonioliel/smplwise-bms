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
- One press starts no air conditioner and moves no shutter that nobody chose. In a schedule it depends on what the slot does:
  - a slot that turns off takes lights, switches, fans, air conditioners and heating. Moving a shutter is not turning it off, so shutters join only a slot that holds one already;
  - a slot that turns on or sets a value, and has devices already, takes only the kinds that it holds, and a thermostat that only heats does not join
    a slot that cools;
  - an empty slot, or a schedule without a slot, takes only lights and switches (sockets are switches). Shutters, fans, air conditioners and heating are chosen by hand,
    unless the schedule started from a template about them: its kind counts as one that the slot holds.
  With several slots a press takes only what every one of them takes. What it leaves is counted in the same line, and a choice of one device is unchanged.
- The same rule in an automation's action (its action says whether it turns off) and in a scene. A scene keeps the state that each device is in, so it counts as one that sets a value.
  What is marked counts at once there, also while the picker is open. While an empty scene gets its first rooms, a room with switches only does not keep the lights of the next one out.
- The catalogues also leave out what no group action starts from: a setting of a device, a hidden or disabled entity, a switch of the scheduler, what an approved media device is operated by, and
  a player that is not an approved screen (`SwitchPolicy.reached`).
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
  of `one_by_one` only. A read anywhere else in the modules of schedules and automations, or one that decides `selectable`, `class` or `sensitive`, still fails the test, and so does a read of the
  answer itself in the other modules; the test shows that it does. A protected switch is chosen by itself, saved and operated, in a schedule and in an automation.
- Devices without a room have no box of their own; those with a floor are in the floor's box, and what the box leaves of them is said under their group.
- A slot that only closes shutters is not one that turns off: a press brings it shutters only.
- A new device takes the first action of the slot that says something for its kind, so a slot that turns off a television first still turns off an air conditioner that joins it.
- A device that no slot holds any more, after it was taken down in the panel or a slot was deleted, leaves the choice. The last slot that is deleted keeps it.
- What the schedule does not operate is said to be out of it, also when it is chosen one by one; locks and alarms keep their own line.
- `GET /automations/catalog` carries `hvac_modes` for a climate device that reports them (additive).

## Known limits
- The catalogue of the automations is cut at 2,000 entities, sensors included, and does not say so.
- Picking devices of two kinds one by one in one action is possible as before; the check of the draft answers it.

## Release notes
- עברית: בבחירת ההתקנים של תזמון ושל אוטומציה אפשר לסמן חדר שלם או קומה שלמה בלחיצה אחת. מנעולים, דלתות, אזעקה, סירנות ומתגים מוגנים מסומנים רק אחד אחד. אם הבחירה גדולה מדי לתזמון אחד, זה נאמר לפני האישור.
- English: When you choose the devices of a schedule or an automation, one press marks a whole room or a whole floor. Locks, doors, alarms, sirens and protected switches are marked only one by one. A choice that is too large for one schedule is said before you confirm.

## Tests
- `test_pick_whole_room_2850.py` (new): 8 passed. Each failed without its part of the change. The catalogue of 1,213 devices is answered in 0.9 s.
- `test_switch_protection_reach_guard.py`: 27 passed; 12 of them change the real code in a way that is not allowed and see the guard fail.
- `unit-pick-whole-idle-2850.spec.ts` (new), the editor of a schedule on a phone and a desktop: 40 passed. On the code before the picker
  knew the slots 8 of the first 8 failed; on the code before the rule about the kinds 18 failed, and the 8 that passed hold what
  did not change then; on the code before the last round (shutters, templates, the scene, heating, a deleted slot) 14 failed.
- `unit-pick-whole-room-2850.spec.ts` (new), phone, tablet and desktop, with the two editors: 45 passed.
- The unit specs of schedules, automations, scenes, menus, texts and counted texts: 423 passed with the two above, 8 skipped.
- `evidence-schedules-editor`, `evidence-schedules-list`, `evidence-automations-builder` and `schedule-unknown-2830` on a build, three sizes: 365 passed, 43 skipped. One old case changed: a person of one
  floor now sees its heading, by the decision above.
- 42 server files that touch the group actions, the two catalogues, the switch protection, the media devices and the answer models: 1,167 passed.
- Types and lint are clean. Not run: the pixel specs, the whole suites and the gate.

## For the register
To REVIEW once merged.
