# HOME-CONFIRM-DOUBLE-2830 - a double tap does not answer a question that has just opened

Release 2.83. Screens only: no server change, no migration, no new text, no new look.

## What was seen
A question opened with its "yes" already working, sometimes in the place that had just been tapped, so the second tap of a double tap answered it. Measured on the
code before (1167188b96), two real taps in one place, 120, 180 and 250 ms asked for, against a mocked server. Every pair that was tried where the two keys overlap sent
the action:

| Question | Overlap of the two keys |
|---|---|
| "Yes, lock" and then "yes, arm", after a leaving or a night scene, an alarm without a code | 100% in all six sizes |
| Open the door, on the call sheet of the home interface | phone and upright tablet 100%, tablet on its side 45-86%, desktop 17-57% |
| Open a door, the third door of the doors screen | tablet on its side and desktop 78-96%, phone and upright tablet none |
| Open a door, the fourth favourite | tablet on its side 73%, desktop 3-8%, phone and upright tablet none |
| Arm without a code | tablet on its side and desktop 2-30%, "night" on a 360 px phone 22% |
| Disarm without a code | tablet on its side and desktop 15-30%, phone and upright tablet none |

On the staff call card, with one door, the two keys did not lie on one another in any of the six sizes. It is built the same way, so it follows the same rule.

## The change
A "yes" counts only once its question has stood on the screen for the settle time the call screen already has (`FRONT_SETTLE_MS`, 800 ms). A question that takes the
place of another one starts again. It holds for a tap, a click, Enter, Space and a screen reader alike.

A tap that comes too early does nothing: no error, and the question stays. "No", closing the question, and the digits and "ok" of a code do not wait.

Until then the button says `aria-disabled="true"`: a screen reader hears it, and a test that presses the button waits for it. The look does not change.

## Where
- `frontend/src/components/question-settle.ts`: the one rule, for all three.
- `frontend/src/home/sw-home.ts` and `home/home-scene-2500.ts`: every "yes" of the home interface.
- `frontend/src/home/sw-home-call.ts` and `components/sw-incoming-call.ts`: the door question of the call sheet and of the staff card.
- `frontend/src/components/wk-action-button.ts`: `waiting`, the same `aria-disabled` on the button inside.

Six existing specs press the button inside the element, so they wait for it to be ready; `home-v3-p3` waits for the same before a press from code. No expectation
changed.

## Release notes
- עברית: נגיעה כפולה כבר לא מאשרת בטעות שאלה שנפתחה זה עתה: פתיחת דלת, דריכה או נטרול בממשק הביתי, ופתיחת דלת משיחה נכנסת.
- English: A double tap no longer answers a question that has just opened: opening a door, arming or disarming in the home interface, and opening a door from an incoming call.

## Tests
`frontend/tests/unit-home-confirm-double-2830.spec.ts` runs the whole application on a mocked page: every question in three sizes, and two taps
in one place in six. It passes on this branch (30 tests, workstation). The browser specs were not run on the workstation.

## For the register
HOME-CONFIRM-DOUBLE-2830, release 2.83. To REVIEW once merged.
