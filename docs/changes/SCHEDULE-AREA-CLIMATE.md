# SCHEDULE-AREA-CLIMATE - a schedule on a whole floor, sub-area or room turns air conditioners on

Over `SCHEDULE-AREA-TARGET-2850` and `SCHEDULE-AREA-SCREEN-2850`. Owner answer of 30.12, which replaces the first answer of 29.12 ("air conditioners: off only"): through a place air
conditioners are also turned on, with a mode, a temperature and a fan speed. Heating and televisions and players stay off only. No new permission, no migration of its own (the tables come with 0286), no change of the bridge.

## What it does

An hour that turns on asks the air conditioners of the place for a mode and, if the person wants, a temperature and a fan speed. The units are not alike, so when the hour comes:

| The unit | What happens |
|---|---|
| does not have the mode | it is not turned on and gets no command; the run says so by name |
| the temperature is outside its range, or between its steps | it gets the nearest one that it takes |
| takes no temperature, or counts in Fahrenheit | it is turned on without a temperature |
| does not have the fan speed | it is turned on and keeps its own speed |
| is already as asked | it gets nothing; when only a part is missing, only that part |

- An hour that turns on without a mode leaves the air conditioners as they are. When nothing else in the chosen kinds can be turned on, a mode is required.
- "Dry" and "fan only" take no temperature.
- A fan that is not an air conditioner belongs to the same kind. It is turned off with the place, and is never turned on by it.
- Rights, exclusions, protected devices and joining by itself are as they were. A setting is a part of the choice: whoever changes it is the one the schedule acts for.

## How it works

- `services/schedule_target_climate.py` holds the rules without a database: the wish of an hour (`Climate`), what an hour does (`Act`), how a unit takes it (`fit`), what it does not get
  (`short`), its calls (`steps`), and what a place offers (`options`).
- The calls are those of a unit's own card: `climate.set_hvac_mode`, `climate.set_temperature`, `climate.set_fan_mode`, each signed and confirmed by itself. They go out as the phases that
  `device_bulk.run` already has: the mode of all units of the part, then the temperatures, then the fans, with at most 8 seconds between two phases. The mode is first because many units
  forget a temperature that they get while they are off.
- `device_bulk.run` got two optional arguments, and nobody else uses them: `settle_s`, the longest wait between phases, and `stop`, asked before each later phase. The next call of a unit is not
  sent when the one before was refused, or when a person operated the unit meanwhile.
- A run counts a unit once, whatever its calls. It is confirmed when all of them are.
- `schedule_targets.slots_json` keeps "on" / "off" as before, or `{"do": "on", "climate": {...}}` for an hour with a setting. A target that was saved before reads the same. A version before
  this one cannot read an hour with a setting.
- On the wire `target.climate` is a list beside `slots`, null for an hour that asks nothing; it may be left out. The answer about a place has `climate` (modes and speeds with the number of units
  that have them, the range of temperatures), and each slot has `no_answer`, `no_mode`, `other_temperature`, `no_temperature` and `no_fan`.
- Screens: `screens/schedule-target-climate.ts` (rules and words), `screens/schedule-air-fields.ts` (the three fields in the hour's panel). The table has the mode and the temperature.

## Tests

`tests/test_schedule_area_climate_on.py`, `tests/test_schedule_area_climate_api.py`; `frontend/tests/unit-schedule-area-climate.spec.ts`, and the last part of
`unit-schedule-target-logic-2850.spec.ts`.

## Measured (30.12, on the runner, with a home platform that answers after a set time)

| Devices | Answer to a call | Report of the new state | Result |
|---|---|---|---|
| 473 lights, off | 0.05 / 0.3 / 1 s | at once | all sent, the last call after 4 / 19 / 61 s |
| 40 / 120 air conditioners, on with a mode, a temperature and a speed | 0.3 s | 2 s | all complete, 8 / 26 s |
| 500 air conditioners, the same | 0.05 s | 0.5 s | all complete, 25 s |
| 500 air conditioners, the same | 0.3 s | 2 s | all complete, 114 s |
| 500 air conditioners, the same | 1 s | 5 s | 200 got a call within the two minutes of a run and 160 got all of theirs; the notices say 300 without a call and 40 not confirmed |

Silent devices (31.12, on a PC; 497 devices, 248 of them air conditioners that get a mode, a temperature and a speed, and in every part of 40 one device that takes its calls and never reports):

| Silent in every part | The wait was for all of the part | Only for the units with a next call | And once for a silent unit |
|---|---|---|---|
| none | 497 got a call, the last one after 16 s | 497, 15 s | 497, 16 s |
| an air conditioner | 280, 118 s | 280, 116 s | 497, 75 s |
| a light, and an air conditioner in the parts that hold no light | 376, 120 s | 493, 120 s | 497, 68 s |

## Joined with 2.86 and with SCHEDULE-ONCE-MISSED-2870 (30.12)

- The migration follows 0284 and 0285 without a gap and is guarded with them. It is `IF NOT EXISTS`, so a database that ran it under another number starts and keeps its schedules
  (`tests/test_schedule_area_target_numbers_2870.py`).
- Rooms go by their ids (RENAME-PLACES-2860), also the rooms that are the place of a schedule: two rooms of one name are two groups and two choices, they are told apart by their floors when
  one schedule holds both, and the list of who is in has a part for each. A device of that list has `floor_name` on the wire.
- An hour that turns air conditioners on in a schedule that runs once, and that Arx missed, is done as any other within ten minutes, with the mode, the temperature and the fan speed; later
  than that nothing is sent and the managers are told (`tests/test_schedule_area_climate_once_2870.py`).
- A schedule that an Arx system administrator saved acts by that role at its hour. There is no sign-in then, so no second factor either; operating devices never asked for one. As every
  Arx-only user, they need the installation to let such users operate devices (the service identity); without it the run is refused.

## Faults that two reviews found (30.12)

- A copy of an hour kept "turn on" and lost the mode, the temperature and the fan speed, so it left the air conditioners as they were, and nothing said so. A copy, and the second half of an hour
  that is split, now start from all that the hour holds (`schedule-grid-logic.ts`, `heldBy`).
- A device that does not answer was counted as already off (or already on) before the save, and as not on in the choice of the place. Each slot of the answer about a place has `no_answer`: the
  members whose state is not known now, and the screens that reported nothing since their last command. The screens say that number by itself, and "already" is what is left without it.
- The open details did not show a run after "run now", because the place was read once for each version of the schedule. They are read again after an action and at each update of the schedules;
  what is shown stays until the answer, and an older answer never replaces a newer one. One reading runs at a time, and all that is asked meanwhile shares one more.

- A schedule that runs once, ran, and turned itself off acted on its place again on another day, when the home platform restarted about a minute after its hour: the restart makes the switch say
  "off since a minute ago", as after a run. A schedule that Arx saw off or gone before the hour is now left alone before the switch is looked at (`schedule_target_order.once`); for a sun time
  with the few minutes that its computation moves. One that a person turned off and on again before the hour acts, and is made up for within ten minutes, as before. Not known, and then neither
  done nor said: Arx saw it off, and the person turned it on again while Arx was disconnected, in a disconnection that also covers the hour.
- A device that takes its call and never reports held the next call of every air conditioner in its part of 40. The wait between two calls is now only for the units that have a next call
  (`device_bulk.run`); the phases of a group of players wait for all of the batch, as before. That alone was not enough: a silent air conditioner costs 16 seconds in its part, and with one
  in every part the end of a large place was not sent within the two minutes of a run (the table above). A unit that did not report after a call gets its other calls without a second wait.
  It is still counted and said as one that did not confirm. A slow unit, one that reports after more than 8 seconds, gets its fan speed right after its temperature.
- A missed start was acted on for the place that was found at the look, also when the schedule was given another place, was made one of devices, or was turned off outside Arx while the missed
  starts before it were sent. It is asked again right before the act whether the schedule still holds that place (`schedule_target_events._held`). One that runs once and removed itself after
  its hour is still made up for.
- What a person changed in the schedule editor while a save was on its way was lost: the answer of the save replaces the draft, and the editor then closes. This is older than the schedules on a
  place. The board, the slot and the details take no input until the answer (`inert`, `schedule-editor.ts`); after a refusal they are open again with all that was written.

Open, found by a review and put off (31.12): a schedule on work days that another program activates on a day off, when the home platform restarts about a minute after the hour. The restart makes
the switch look as if the hour had started, and Arx cannot resolve "work day" by itself (`schedule_target_order.started`), so the place may be acted on that day.

Tests: `test_one_that_does_not_answer_is_counted_by_itself`, `test_a_screen_that_did_not_report_since_its_last_command_is_not_called_off`, `test_once_that_ran_yesterday_...`,
`test_once_that_a_person_turned_off_and_on_again_...`, `test_once_at_a_sunset_...`, `test_the_next_call_waits_only_for_the_units_that_have_one`, `test_a_unit_that_does_not_report_is_waited_for_once`, "nothing that is typed while a save is on its way is lost",
`test_a_missed_start_acts_only_for_the_place_that_its_schedule_still_holds`, and new ones in `unit-schedule-area-climate.spec.ts`,
`unit-schedule-area-screen-2850.spec.ts` and `unit-schedule-target-logic-2850.spec.ts`.

## Arabic and Russian

The texts of `i18n/msg/schedule-targets` have an Arabic and a Russian table, registered as an initial translation that needs a native review (`devMarked`, as in the other four-language modules).
A text table of `i18n/msg/` may have the two since this change (`msgCatalogue`, its third argument). Numbers stand after their words, because the word would have to follow the number. The rest of
the schedules screens, the refusals of the server and the notices have Hebrew and English only, and the language switch of the management screens offers these two.
