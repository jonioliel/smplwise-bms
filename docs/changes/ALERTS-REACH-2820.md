# ALERTS-REACH-2820 - an alert about a danger reaches somebody, or says that it did not

Target 2.82. No migration, no new route, no new screen; five more rows in the table of sources of the notification settings.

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
- **Back** is half an hour of reports without a break. One that comes and goes is one notification. One that was removed, disabled or hidden ends as `superseded`.
- **Many together.** Five or more that nobody was told of yet send one notification, `sensor.offline_many`, with their number, to whoever may see one of them. Each still has its
  own row in the inbox with its own end; neither that row nor its end is sent. When they drop off one after the other the first wait up to ten minutes for the others. The common one ends with
  the last of its detectors, and says "they are back" only when every one reports. With `sensor.offline_many` switched off each one is sent.
- The hand-over report lists a detector and a panel that do not report, as it did when they were `device.unavailable`.
- Not changed: `heat`, `safety` and `problem` sensors are still ordinary devices.

## 2. Nobody to tell

- A critical notification that no channel can bring to anybody has one row in the delivery log without a person (`inbox / skipped / no_reach`), and the health report
  the check `critical_reach` (`warn`, `meta.unreached`) - for a week, or until somebody has read or acknowledged one. Notifications whose every attempt failed are
  counted too. The check is not in the summary, so it is never the top banner, and not in the fleet report.
- Not counted, because an administrator or a person chose it: a source that goes to the inbox only (when it has recipients), quiet hours that hold critical ones, a snooze, a mute.
- An escalation to chosen people of whom none is active, or none may see the notification, goes to the managers. While one of them is there, only the chosen ones are told.
- Limits. Not counted: a message that waited too long and was then skipped, and a warning that reached somebody and became critical when nobody could be reached any more.
- An alert that a shift has is not looked at by the first rule: the shift has its own steps for people who cannot be reached.

## 3. The disk of the server

- `storage` of the health summary is a `system.health` notification. It was on the screens only.
- The summary has it as a warning below 2 GB free (the number the report already used), and as an error below 512 MB or when a write was refused, as before.
- A health condition that gets worse while its notification is open is told again, at the higher severity. Before, it stayed at the severity it opened with. This is so for every
  source of the health pass.
- Limit: the error is `alert`, so quiet hours hold it back like every `alert`.

## 4. A reminder is sent, and a danger is open again

One change in `notify._fold`:

- `Signal.remind`: an open notification that nobody took is sent once more. A repeat without it is only counted, as before. Used by "the door may be open" (CR-039, 4.4: every
  `doors.windows.reraise_min` minutes) and by the end of a snooze of a water alert (CR-WATER78, section 16). Both were documented and only counted.
- A notification that becomes critical when it was acknowledged is open again, with its escalation from the beginning. One that a person of a shift holds stays
  with that person: SHIFT-ALERT-2820 tells the holder and the shift.
- That happens once: the severity of a notification never goes down, so a condition that jumps there and back does not open it again. The timeline keeps the acknowledge and gets the
  event `reopened` with the person who had acknowledged; the detail view says so in words.
- The steps of the escalation begin again with the danger.
- When the shift area was switched off, or its last team closed, after somebody took the warning, the critical notification goes to everybody, as without a team. So it does when the rule
  of the shift fails.
- A snooze stays, as in 2.81.2: who snoozed the warning gets no push when it becomes critical, everybody else does. CR-018, 8.2 says `no re-push on folds` and nothing about a rise to
  critical; the owner is asked, and there is no decision yet (26.12). The steps of the escalation
  do not look at a snooze, and an open critical one counts among the open critical notifications of that person also while it is snoozed.
- A rise from `info` to `alert` changes nothing of these.
- A snooze of a water alert that ends in the quiet hours of the water, or while the meter is muted, is told when they end.

## 5. Decisions of the owner, 25.12

- **Detectors that lost their platform ring at night too.** `ha` of the health summary has been unwell for **15 minutes** (a connection shorter than five minutes is not a break), and there is a detector of smoke, gas, CO or
  water in the catalogue: the notification becomes critical, with its own text, and whoever it woke hears when it is over: after five minutes of connection without a break, so a connection of a moment, or a restart of the system, neither ends it nor rings again. An update or a restart of the platform is shorter. An
  alarm panel alone does not do this. Every other disconnection stays a normal notice. One hub that is lost while the platform is connected is `sensor.offline_many`: an `alert`, silent
  at night.
- **One message in the morning** (`services/notify_morning.py`, source `notify.morning`). For each person: how many alerts that quiet hours held back are still open, and of which kinds, on the
  channels that were silent for that person. It is never critical. The switches of the channels of this source do nothing; its own switch does. Not told: a person who gets alerts by e-mail only, because a held
  e-mail belongs to an address in the log and not to a person.
- **The system did not run** (`services/was_down.py`, source `system.was_down`). The managers hear from when until when, for ten minutes or more. The last minute it ran is the file `last_alive` in
  the data folder. A machine without a clock of its own is judged when the right time arrives, in the first hour.

## Tests

`tests/test_alerts_reach_2820.py`, `tests/test_alerts_night_2820.py`, and tests in `test_doorwin_watch.py`, `test_water_alerts_s2.py` and `test_shift_review_2820.py`.
`test_notify_sensors.py`: the source of a lost water detector. Frontend: `unit-alerts-reach-2820.spec.ts`.
