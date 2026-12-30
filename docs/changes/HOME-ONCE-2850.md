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
| Run a schedule of a scene now | **2** | **2** | **2** |
| Open a door from the call sheet | 1 | 1 | not possible |

Each of the two requests carried a key of its own. The server sends the same key on once, whatever the action; two keys are two presses to it. Only a scene has a gap of
its own on the server (3 seconds between two runs, by default): the second request is refused, and the screen then showed that refusal over a scene that did run.

After a failure nothing was held, for any action: the next press was sent at once. Two answers that were lost said "no connection to the server" and not that it is
unknown whether the command was carried out: locking a door, and arming from the offer after a leaving or a night scene.

The home interface has no emergency action: the emergency announcement stays in the full interface.

## The change
`frontend/src/home/home-once.ts` keeps, for each action, whether it is on its way. A second press of the same action is not sent, asked about or queued until then.

- **When it ends:** at any answer - done, refused, not known, lost. A deliberate second press after an answer is sent.
- **No answer:** after 20 seconds (the server waits 15 for a device) the screen says that it is not known, and the next press is sent. For disarming it is 5 seconds. The
  time does not run while the person is asked to confirm who they are.
- **One tap, no question (a lock, a scene, "run now"):** also held for the settle time of HOME-CONFIRM-DOUBLE-2830 (800 ms) from the press, whatever the answer was.
- **Another action is never held:** disarming is sent while arming is on its way.
- **What is seen:** disarming or arming again says "the request was sent, waiting for the panel". The button of a door or a scene says `aria-disabled="true"`; its look
  does not change (since 2.87 it does: HOME-SENDING-2870).

Also:
- An answer that does not say what happened reads as that for a door lock and for arming from the offer after a scene. Both use a sentence the product already has.
- A scene pressed again within the server's gap says that it ran just now, and the line is no longer red.
- Arming and disarming go through one function (`sendAlarm`, home-alarm-follow.ts) instead of three copies.

Nothing changed on the server, and there is no new text.

## Release notes
- עברית: בממשק הביתי, לחיצה כפולה על נעילת דלת או על סצנה שולחת אותה פעם אחת, וגם לחיצה נוספת בזמן שפתיחה, דריכה או נטרול עוד בדרך לא נשלחת שוב.
- English: In the home interface, a double tap on a door lock or a scene sends it once, and pressing again while an opening, arming or disarming is on its way does not send it again.

## Tests
Workstation, mocked data only.
- `frontend/tests/unit-home-once-2850.spec.ts`. The cases of two taps and of a press on its way run in a phone and in a desktop size, set by the spec: 46 pass. The other 42
  pass in the tablet and in the mobile project of `playwright.config.ts`, 42 each. The phone half of the 46 ran before the last small change (a scene that asks is not held
  for the settle time after its answer).
- `frontend/tests/unit-release-2570-home-scene.spec.ts`: 6 pass, one of them new.
- `frontend/tests/unit-home-confirm-double-2830.spec.ts`: 23 of the 30 ran and pass; the time of the run ended before the other 7.
- 17 more unit specs of the home interface and of lost answers: 169 pass.
- `smplwise_vms/backend/tests/test_home_once_2850.py`: passes. The same key is sent on once; two keys are sent on twice, and a scene is refused the second time.
- On the code before, 15 of the 23 phone cases fail, and the two lost answers.

NOT RUN: types, eslint, the whole unit set, and the page specs of the home interface on a built application.

## For the register
HOME-ONCE-2850, release 2.85 (rows 14 and 15 of the open list). To REVIEW once merged.
