# OPERATE-ONCE-2850 - one press in the full interface sends a physical action once

Release 2.85. The same question as HOME-ONCE-2850, for the full interface: doors, the alarm, emergencies, scenes, scripts and devices. This is the measurement, before any
change of the product.

## What was measured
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
Workstation, mocked data only. The spec states what is wanted, so it fails today where the table is bold.
- `frontend/tests/unit-operate-once-2850.spec.ts`, screens from `frontend/tests/helpers/operate-once.ts`: 90 cases in each size. Phone: 65 pass, 25 fail.
  Desktop: 64 pass, 26 fail (the map's lock is the one more).
- `smplwise_vms/backend/tests/test_operate_once_2850.py`: 3 pass.

NOT RUN: types, eslint, the whole unit set, the tablet and mobile projects of `playwright.config.ts` (the spec sets its own two sizes and skips itself there).
