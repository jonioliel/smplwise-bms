# ALARM-STATE-FULL-2870 - the state of the alarm is read whole on the home screen

Since 2.54.0 a state longer than its card ended in an ellipsis: at 1024x768, where the band of cards is squeezed, "דרוכה (חוץ)" was read "דרוכה (ח...".
Which kind of arming is on is the point of the card, so its words are never cut.

- `src/screens/home-alarm-fit.ts` (a controller of `<home-widgets>`): in a card that is too narrow the shield gives its room first, then the words shrink to
  11 px at the least, and only then they take two lines, in place of the "changed ... ago" line. The card does not get taller, so the screen does not scroll.
- `fitTextElement(el, least?)` takes a lower floor. The same lines are in BUILDINGS-SUMMARY-2870.
- Test: `tests/layout-alarm-state-full-2870.spec.ts`, every state in four languages, in the card and in the strip above the floors.
- Checked on a PC, on the branch: the test above 8 of 8 in each size (desktop, tablet, phone), 29 neighbouring checks on a tablet, 133 unit tests; the lead looked at the pictures.
  NOT_RUN there: the pictures of the home screen against their baselines, which need the server.
