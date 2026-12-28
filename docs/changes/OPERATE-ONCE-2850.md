# OPERATE-ONCE-2850 - one press in the full interface sends a physical action once

Release 2.85. The same question as HOME-ONCE-2850, for the full interface: doors, the alarm, emergencies, scenes, scripts and devices. First the change, then the
measurement before it. Emergencies and disarming are EMERGENCY-NEVER-WAITS-2850, which is merged into this branch.

## What changed
- **A command ends after 20 seconds without an answer** (`COMMAND_MS`, `src/api/client.ts`). The screen says that it is not known, in a sentence it already had, and takes
  the next press. Nothing is sent again by itself. This is for: opening a door (station card, entry center, a ringing call, list, map, notification, open for a time),
  every command of a device, arming, leaving a zone out, scenes, scripts, running an automation, and the end of an emergency of the doors with its "open again".
  **The door of a station ends after 36 seconds** (`STATION_DOOR_MS`): the server itself waits up to 35 for the station, so its real answer is not lost.
  The same for a station's door that is opened from the devices list or in the home interface.
  The time a person takes to confirm who they are is not counted. The home interface uses the same requests, with the same limit it had.
- **A station's door keeps its own wait after that** (70 seconds, as before): it is not known whether it opened, and the server refuses a second opening for as long.
- **An action with no question counts a double tap once**, also when the answer came between the taps (`src/components/tap-once.ts`, 0.8 seconds, the same action only):
  arming without a code, a scene (list, room window, home tile), a script, running an automation, and an action on the map that has no value to choose.
- **A blind's "tap again" needs half a second between the two taps**, the rule the call buttons already had. A tap that is too quick is not counted, and the button stays
  ready for the next. The water tap's keyboard way does not take a key that is held down for two presses.
- **An announcement whose answer was lost says that it is not known** whether it was carried out, the ordinary one and the emergency one. Before, it said only that there is
  no connection, although it may have been heard. A refusal says its reason, as before.
- An arming whose answer was lost says nothing once a newer command was sent.

## Not changed
Decided: the long actions stay without a limit.
- Announcements: with a volume of its own, or in several languages, the server answers only when the speech ends, which may take longer than 20 seconds. An
  emergency announcement waits for nothing. Call answer / decline, the recorder's output, media players and group commands also keep no limit.
- A station's door that is opened on the map ends after 20 seconds: the map's answer does not say that the door is a station's.

## What was measured, before the change
The real screens, one at a time on a mocked page, on 0bf5bccde0 (HOME-ONCE-2850 over 2.83), phone 390x844 and desktop 1440x900, real taps. "Answered between": the answer of
the first tap came before the second tap, 120 ms later in the same place. "On its way": the server had not answered yet, and the whole way was gone through again two seconds
later. "No answer": the request stays open and nothing comes back. Requests that left the page:

| Action | Two quick taps | Answered between the taps | Pressed again on its way | No answer: can it be pressed again |
|---|---|---|---|---|
| Open a door: station card, entry center, a ringing call | 1 | 1 | 1 | **no, also not after 5 minutes** |
| Open a door: devices list, map | 1 | 1 | 1 | **no** |
| Lock a door: devices list | 1 | 1 (the button is "open" by then, and asks) | 1 | **no** |
| Lock a door: map | 1 | desktop **2**; phone 1, only because the result line moves the button | 1 | **no** |
| Arm, without a code | 1 | **2** | 1 | **no** |
| Arm with a code | 1 | 1 | 1 | **no** |
| Disarm, without and with a code | 1 | 1 | 1 | **no** |
| A scene: scenes list, room window | 1 | **2** | 1 | **no** |
| A scene that asks first | 1 | 1 | 1 | **no** |
| A script | 1 | **2** | 1 | **no** |
| Open a large blind (a first tap arms the button, a second sends) | 1 | 1 | 1 | **no** |
| An emergency of the doors | 1 | not measured | not possible | **no** |
| End of an emergency of the doors | 1 | not measured | not measured | not measured |
| An emergency announcement | 1 | not measured | see below | see below |

- **Every screen already holds a second press while the first is on its way.** What is left is the moment after the answer, for an action with no question.
- **No screen has a time limit.** Reads end after 60 seconds, a command never does. Until the screen is left, a command whose answer does not come keeps its button off.
- **Disarming waits for arming.** The alarm screen has one lock for every command: while an arming has no answer, disarming cannot be pressed.
- **The emergency announcement waits.** It cannot be pressed while another emergency announcement, or an ordinary one, has no answer.
- **An emergency of the doors:** after a lost answer or an error it starts again at once, with a new hold. A lost answer says "no connection to the server", and not
  that it is unknown whether the emergency started. While there is no answer, the way to start it is not on the screen.
- **A large blind:** two quick taps pass its "tap again" guard, because there is no shortest time between the two.
- A switch is told "on" and then "off", each by name: two quick taps are two commands, and the last one counts. This is on purpose.
- After a lost answer or an error, arming and disarming can be pressed again at once.
- Two quick taps on a button that asks a question never answer it (the blind above is the exception).

The wall display and the kiosk page have no action on a door: a call is only shown there. Elevators are shown and have no action.

On the server: a confirmation of an emergency of the doors is good for one start, and a second start of the same emergency is refused while it is in effect, so each door is
told once. Two emergency announcements are both said. A door, the alarm and a scene are in HOME-ONCE-2850.

## Read in the code, not measured
The same buttons in the notification centre, the automation and schedule drawers, opening a door for a time, the water tap (a hold) and the recorder's output each hold a
second press while the first is on its way, and have no time limit either.

## Tests
Workstation, mocked data only.
- `frontend/tests/unit-operate-once-2850.spec.ts`, screens from `frontend/tests/helpers/operate-once.ts`: 93 cases in each of three sizes (phone, tablet, desktop, set by
  the spec). Before the change, at 90 cases: phone 25 fail, desktop 26. After it: tablet 93 and desktop 93 pass. Phone: 89 of 92 passed in one run; the other three
  were cases that measured too early (two within the 0.8 seconds, one at the exact end of the door's own wait) and pass in a second run with the scene and script cases.
- After the decisions on this row (the station's door, the lost announcement, the held key), 6 more cases in each size. The cases of doors, announcements and the water tap
  in both specs were run again: 110 pass. The held key fails without its rule. The other cases of the first spec were not run again. The whole of
  `unit-home-once-2850.spec.ts`: 88 pass. Twelve specs of doors, announcements, notifications and the languages: 214 pass.
- `unit-fix-fe2-2570-ui`, `unit-fix-fe3-2571-ui` and 34 more specs of the same screens and of the request client. One case failed on the way (a scene that asks first, "no",
  and a new press at once was not taken); that is fixed, and the case passes.
- `smplwise_vms/backend/tests/test_operate_once_2850.py`: 3 pass. No server code changed.
- Types of the application and the tests, and eslint on the changed files: no findings.
- `evidence-devices`, `evidence-bubble-screens` and `evidence-device-cards` press a blind or the water tap twice; they now wait 0.6 seconds between the two.

NOT RUN: the whole unit set, a build, and every spec that needs a built application, the three above included.
