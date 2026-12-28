# HOME-ONCE-2850 - one press in the home interface sends a physical action once

Release 2.85. Doors, locks, arming, disarming and scenes in the home interface. HOME-CONFIRM-DOUBLE-2830 made a "yes" wait until its question has stood; this is the
part that was left: an action with no question, and a second press while the first is still on its way.

## What was measured
The whole application on a mocked page, before the change (47090e1c7d), phone 390x844, real taps. "On its way": the server had not answered yet, and the whole way was
gone through again two seconds later, its question or code included. Requests that left the page:

| Action | Two quick taps | Pressed again on its way | Answered between two quick taps |
|---|---|---|---|
| Open a door | 1 | **2** | not possible: a question comes first |
| Lock a door | **2** | **2** | **2** |
| Arm, without and with a code | 1 | **2** | not possible |
| Disarm, without and with a code | 1 | **2** | not possible |
| A scene | **2** | **2** | **2** |
| A scene that asks first | 1 | **2** | not possible |
| Run a schedule of a scene now | not measured yet | not measured yet | not measured yet |
| Open a door from the call sheet | 1 | 1 | not possible |

Each of the two requests carried a key of its own. The server sends the same key on once, whatever the action; two keys are two presses to it. Only a scene has a gap of
its own on the server (3 seconds between two runs, by default): the second request is refused, and the screen then showed that refusal over a scene that did run.

After a failure nothing was held, for any action: the next press was sent at once. Two answers that were lost said "no connection to the server" and not that it is
unknown whether the command was carried out: locking a door, and arming from the offer after a leaving or a night scene.

The home interface has no emergency action: the emergency announcement stays in the full interface.

## Tests
- `frontend/tests/unit-home-once-2850.spec.ts`: fails on the code before, as the table says. The phone was run in full; of the desktop, the first door cases only, with the
  same result. The cases after a failure: 27 passed, 2 failed (the two lost answers above).
- `smplwise_vms/backend/tests/test_home_once_2850.py`: the same key and two keys, on the server. NOT RUN yet.
