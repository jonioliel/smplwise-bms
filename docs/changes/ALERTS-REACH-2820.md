# ALERTS-REACH-2820 - an alert about a danger reaches somebody, or says that it did not

Target 2.82. Server only: no migration, no new route, no new screen. Four subjects, one commit each.

## 1. A detector that cannot warn

A smoke, gas, carbon monoxide or water detector that dropped off the network was an ordinary `device.unavailable`: a line in the inbox. An alarm panel that
dropped off was nothing at all. Two new sources, category `safety`, severity `alert`, pushed:

| Source | When | Again |
|---|---|---|
| `sensor.offline` | such a detector is `unavailable` for 15 minutes | every 12 hours while it lasts |
| `alarm.offline` | an alarm panel is `unavailable` for 15 minutes (not one that is disabled) | every 12 hours while it lasts |

- `device.unavailable` is not raised for these any more. A row of the version before is closed as `superseded`, without "it is back".
- `unknown` neither opens nor closes them. While the platform itself is disconnected they are not judged, as before.
- The repeat is the existing one of a low battery (the fold window). Its reason: quiet hours do not send later what they held back (CR-018, 8.1), and twelve
  hours after a moment of the night is daytime. It also comes after an acknowledge, as with the battery.
- Not changed: `heat`, `safety` and `problem` sensors are still ordinary devices.

## 2. Nobody to tell

- A critical notification that no channel can bring to anybody has one row in the delivery log without a person (`inbox / skipped / no_reach`), and the health report
  the check `critical_reach` (`warn`, `meta.unreached`) - for a week, or until somebody has read or acknowledged one. Notifications whose every attempt failed are
  counted too. The check is not in the summary, so it is never the top banner, and not in the fleet report.
- Not counted, because an administrator or a person chose it: a source that goes to the inbox only (when it has recipients), quiet hours that hold critical ones, a snooze, a mute.
- An escalation to chosen people of whom none is active, or none may see the notification, goes to the managers. While one of them is there, only the chosen ones are told.
- An alert that a shift has is not looked at by the first rule: the shift has its own steps for people who cannot be reached.

## 3. The disk of the server

- `storage` of the health summary is a `system.health` notification. It was on the screens only.
- The summary has it as a warning below 2 GB free (the number the report already used), and as an error below 512 MB or when a write was refused, as before.
- A health condition that gets worse while its notification is open is told again, at the higher severity. Before, it stayed at the severity it opened with. This is so for every
  source of the health pass.
- Limit: the error is `alert`, so quiet hours hold it back like every `alert`.

## 4. A reminder is sent, and a danger is not put aside

One change in `notify._fold`:

- `Signal.remind`: an open notification that nobody took is sent once more. A repeat without it is only counted, as before. Used by "the door may be open" (CR-039, 4.4: every
  `doors.windows.reraise_min` minutes) and by the end of a snooze of a water alert (CR-WATER78, section 16). Both were documented and only counted.
- A notification that becomes critical ends every snooze of it. When it was acknowledged it is open again, with its escalation from the beginning. One that a person of a shift holds stays
  with that person: SHIFT-ALERT-2820 tells the holder and the shift.
- A rise from `info` to `alert` changes neither.

## Tests

`tests/test_alerts_reach_2820.py`, and one test each in `test_doorwin_watch.py` and `test_water_alerts_s2.py`. `test_notify_sensors.py`: the source of a lost water detector.
