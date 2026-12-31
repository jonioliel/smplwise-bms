# WALL-ALARM-STATE-2870 - the state of the alarm on a wall screen

Release 2.87, branch `local/WALL-ALARM-STATE-2870` over the draft of the 2.86 train. The owner chose both forms of the mockup: every wall display has one setting,
off (the default), a small tag in the top row, or a large bar at the bottom. The same on the wall display and on the camera screen that a display's user opens.

## What it shows
The name of the alarm and one word: armed, partly armed, disarmed, alarm, no connection. No zone, no exact mode and no entity id.

| State of the panel | Word |
|---|---|
| away, vacation | armed |
| home, night, custom bypass | partly armed |
| disarmed, exit delay | disarmed |
| entry delay | the mode that the panel tells, otherwise armed |
| triggered | alarm |
| unavailable, unknown, removed, not fresh, link down | no connection |

"No connection" has a broken outline and stripes instead of a fill, so it is not taken for "disarmed". A display that has no answer from the server for 15 s says it as well.
An active alarm takes the photo frame away and wakes a sleeping display.

## How
- `GET /wall/alarm`, asked every 5 s while there is an alarm to show and once a minute otherwise. The state is sent when the setting is on and the display's own user has
  `alarm.view` where the panel stands. Otherwise the answer is empty.
- `GET /wall/states` and the "armed" / "disarmed" notes among the alerts of a display follow the same permission. Alerts about an active alarm did not change.
- `GET /wall/profiles/{user_id}/alarm` lists the alarms for the settings drawer. With one alarm nobody has to choose. The drawer says when the user of the display has no
  permission to see the alarm.
- Migration **0286**: `wall_profiles.alarm_show` and `alarm_panel_id`. Columns and not keys of `config_json`, because an older version that reads an unknown key drops the
  whole configuration of the display (`services/wall.py`). The number is provisional: the train gives the final one.
- Audit: `wall.alarm_state.on` and `wall.alarm_state.off`.

## Release notes
- עברית: אפשר להציג במסך קיר את מצב האזעקה, כתג קטן בשורה העליונה או כפס גדול למטה. ברירת המחדל: כבוי.
- English: A wall screen can show the state of the alarm, as a small tag in the top row or as a large bar at the bottom. Off by default.

## Tests
Workstation, fakes and invented names only.
- `tests/test_wall_alarm_state_2870.py`: the default, both forms, every state, the permission, the choice, the audit rows, an older database.
- `frontend/tests/unit-wall-alarm-2870.spec.ts`: both screens and both forms in the five states at 1920x1080, 1280x800, 1024x768 and 800x1280: whole, no overlap, no
  scrolling; no answer from the server; four languages; the settings drawer. With `SW_SHOTS=<directory>` it also takes the pictures.

NOT RUN: the whole unit and server sets, a build, the page specs on a built application, a real display.

## For the register
WALL-ALARM-STATE-2870. To REVIEW once merged.

## Dimming (branch `local/WALL-ALARM-DIM-2870`)
A display that dims after a time without a touch is not dimmed while the alarm rings, or while a critical alert or an emergency announcement holds the screen. The dim is
back as soon as that ends, because the time of the last touch does not change. The photo frame follows the same rule. Four tests with an active dim are in
`frontend/tests/unit-wall-alarm-2870.spec.ts`.
