# SCREEN-FIXES-2880 - rows that stay when a screen is turned, a save without an answer, a sentence that was not true

For the version after 2.87. Base: the final head of 2.87, 34506c0e6b (merged; written on d181982317). One commit for each finding, each with a test that fails on the code before it. No migration, no setting, no change
of the server.

## 1. The shift screens lost the rows that a person was looking at
**Before.** A list that has pages kept the number of the page. When the screen was turned, or got another height, a page held another number of rows, and the same number was another part of the list.
Measured on `#/shift/team` with 15 workers, from page 2 (16ad8cc8de):

| Change | Page | Rows that stayed |
|---|---|---|
| Phone 390x844 to 844x390 | 2 / 3 to 2 / 15 | 0 of 6 |
| Tablet 768x1024 to 1024x768 | 2 / 2 to 2 / 3 | 2 of 5 |
| Window 1440x900 to 1440x560 | 2 / 2 to 2 / 5 | 0 of 7 |
| Window 1440x560 to 1440x900 | 2 / 5 to 2 / 2 | 0 of 3 |

**Now.** `ControlScreen` keeps the first row that the person turned to, not the page, and shows the page which that row is on. Turning the screen back shows the page that was there. It holds for every
list of the board, now and team screens. In the week of the board, which has its own pages of teams, the team is kept, also through the size that shows one team at a time.
When rows are gone in the meantime, the nearest page is shown, never an empty one. When the team itself is gone, the one that took its place is shown.

## 2. The editor of a schedule stayed shut when a save was never answered
**Before.** The check and the save had no time limit, and the editor takes no changes while they run. Only "cancel" worked.

**Now.** The check waits 30 seconds and the save 60. Then the editor opens again. A check without an answer is an ordinary error: nothing was sent. A save without an answer may have been done, so the
editor does not say that it failed. Texts, approved by the owner on 2026-12-31, not to be changed without asking:

| Case | Hebrew | English |
|---|---|---|
| A new schedule | השרת לא ענה בזמן, ולכן לא ידוע אם התזמון נשמר. אפשר לשמור שוב: לא ייווצר תזמון כפול. | The server did not answer in time, so it is not known whether the schedule was saved. You can save again: it will not make a second schedule. |
| An existing schedule | השרת לא ענה בזמן, ולכן לא ידוע אם השינויים נשמרו. אפשר לשמור שוב. | The server did not answer in time, so it is not known whether the changes were saved. You can save again. |

The Hebrew was approved; the English is its translation.

How the promise is kept: the next press sends the first save again under the same `client_request_id`, and the server answers with what it did then. When the draft was changed since, the change is written
over that schedule. When the server itself answers "unknown", the first save is asked for once more under a new id, and the server looks for the lost schedule (SCHEDULE-CREATE-UNKNOWN-2830).

Limits:
- The promise is for the editor that is open. A person who leaves it and starts a new schedule sends a new request.
- An existing schedule that was changed again after a save without an answer: if the first save was done, the known message about a newer version appears. Nothing is lost.
- A new schedule that was made, and deleted by somebody before the next press: the editor goes on saying that it is not known.
- The second step of a split keeps its existing sentence.
- The quick dialog, a copy, a restore and the sheet of the home screen still have no time limit.

## 3. "Rings at night" was said when nothing could ring
The row "no connection to the safety detectors" said that it rings at night also when all its channels were off. The sentence is now shown only when at least one channel is on and set up.

## The same fault as 1 on other screens
From reading the code, not run. Not changed here; order as decided on 2026-12-31.

| When | Screens |
|---|---|
| Next task: one shared place each | The customer card (`customer-card/base.ts`). Lists of `components/page-fit.ts` without `keep`, which go back to page 1: `maintenance/emergency-page.ts`, `list-page.ts`, `log-page.ts`; `screens/access-external.ts`, `explore-presence.ts`, `multimedia-groups.ts`, `multimedia-players.ts`, `multimedia-screens.ts`. Also `tenants/committee-items-panel.ts` |
| After it: the page number stays | `arx/arx-support.ts`; `meter-control/alerts.ts`, `diagram.ts`, `overview.ts`, `whole.ts`, `whole-phone.ts`; `page-access/recorders.ts`, `page-tree.ts`; `screens/devices-automations.ts`, `devices-schedules.ts`, `devices-area.ts` (bands), `infra-temperature.ts`, `security-alarm.ts`, `system-devices.ts`; `tenants/structure-types.ts`, `unit-types.ts`, `tenants-documents.ts`, `tenants-payments.ts` (the "attention" list); `virtual-meters/page.ts`; `customer-card/place-view.ts` (tree) |
| Stays as it is: only a phone size and a wide size | `components/notify-whatsapp-who.ts`, `sw-legacy-import.ts`; `screens/system-building-presence.ts`, `system-live-logs.ts`; `shift/end-shift-sheet.ts`, `person-dialog.ts`, `slot-dialog.ts`, `team-form.ts`; `tenants/tenants-document-form.ts` |

## 4. "Now on shift" showed no person in a low window
**Before.** In a window of 1440x560 with 47 people on shift, the card showed its title and the pager and no name. The card of the last handover under it took the room.

**Now.** At least one person is always seen, and nothing scrolls. The cards under the list give their room up in steps, each only when the one before was not enough: the handover is short (one line of
the notes, and how many items were left open); then only a handover that this reader has to acknowledge stays, in one line with its button; then none, and a handover that waits is a sign in the head of the list that leads to the page where it is read and acknowledged. The handovers of the team go in the same way.
A handover that is not on the screen is still in "history" and in the whole summary; for a reader without the reports, the handovers of the team are seen again in a higher window. No new text.

### Where a handover that waits for this reader is said
Read on 2026-12-31 from every branch of `screens/shift-now.ts`. "Card": the card with its button to acknowledge. "Sign": the tag that leads to the whole summary, where it is acknowledged.

| State | On the screen | Test in `unit-shift-now-low-2880.spec.ts` |
|---|---|---|
| Wide or tablet, there is room | Card | "a handover that waits is said, ..." |
| Wide or tablet, a low window without room for the card | Sign in the head of "now on shift" | "no room for the handover ...", "a handover that waits is said, ..." |
| Tablet, an open alert and planned tasks: the plan takes the place of the card. **Said nothing before** | Sign in the head of "now on shift" | "a tablet with an open alert and a plan ..." |
| Phone, the parts "my shift" and "events", which have no list "now on shift". **Said nothing before** | Sign in a line of its own, above the parts | "a handover that waits is said, 390x844 / 360x640 ..." |
| Phone, the part "shift summary" | Card | the same |
| The shift could not be read: only a message is drawn. **Said nothing before** | Sign in a line of its own, above the message | "a shift that could not be read ..." |
| The server gives no shift to this reader | The screen follows the answer of the server about the handovers: the same sign when one waits, else nothing | "the page follows the answer of the server ..." |
| No team yet, and the page offers to make one | Nothing: that page is drawn only where the shift summary is switched off, so there is no handover | From reading |
| The first reading is still on its way | Nothing yet: not known | From reading |
| The handover itself could not be read | On a phone the part "shift summary" says that the summary was not loaded. Elsewhere nothing: not known whether one waits. It is asked for again at the next refresh. **Next branch:** the existing message there too | From reading |

## Found on the way, not changed
A list that would fit whole without its pager can stay on two pages when the pager was drawn first (the events at 1440x560: three rows and a pager, or four rows, by the order in which the data came).
Seen in a picture; the cause is from reading `ControlScreen.fitList`.

## Release notes
- עברית: במסכי המשמרת, סיבוב המכשיר או שינוי גובה החלון משאירים על המסך את השורות שהסתכלתם עליהן. עורך התזמון לא נשאר נעול כשהשרת לא עונה: הוא נפתח, אומר שלא ידוע אם התזמון נשמר, ואפשר לשמור שוב בלי ליצור תזמון כפול. במסך "עכשיו" תמיד רואים לפחות אדם אחד במשמרת, גם בחלון נמוך. ההתראה על ניתוק מגלאי הבטיחות לא אומרת שהיא מצלצלת בלילה כשאין לה ערוץ פעיל.
- English: On the shift screens, turning the device or changing the height of the window keeps the rows you were looking at. The editor of a schedule does not stay shut when the server does not
  answer: it opens, says that it is not known whether the schedule was saved, and you can save again without making a second one. The "now" screen always shows at least one person on shift, also in a low window. The alert about the safety detectors does not say that it rings at
  night when none of its channels is active.

## Tests
2026-12-31, on the test server with one worker, unless it says otherwise. "Before" is d181982317 with the specs of this branch.

| What | This code | Before |
|---|---|---|
| `tests/unit-schedule-save-unanswered-2880.spec.ts`: also the save that was done, its answer lost, and saved again with a change: one schedule, with the change | 9 passed | 8 failed; the ninth tests a class that was not there |
| `tests/unit-shift-keep-rows-2880.spec.ts` | 9 passed | 8 failed; "a tablet is turned" passed, its first row stayed before too |
| `tests/unit-safety-link-2870.spec.ts` | 9 passed | the new case failed, 8 passed |
| `tests/unit-shift-now-low-2880.spec.ts`, on the merged 2.87 base | all passed, on the desktop, tablet and phone sizes | the ten cases without the sign: 9 failed, 1 passed (a few people, 1024x600). "A tablet with an open alert and a plan": the people are whole there too, and it fails at the missing sign alone (34506c0e6b). The other cases about the sign: not run on the old code |
| The other `unit-shift*`, `unit-schedule*` and `unit-control*` specs, on the merged base | 284 passed, 8 skipped | |
| `tests/schedule-unknown-2830.spec.ts`, desktop | 10 passed | |
| `tests/test_schedule_unknown_2830.py` (server), with the new case, on the PC | 40 passed | |
| eslint of the changed files, on the merged base | passed | |
| `scripts/gate/lint_spec_waits.py` on the three specs | 0 findings | |
| tsc of all the specs and the sources they import (`tsconfig.tests.json`), on the merged base | passed | |
| The four new specs together, once on each of the desktop, tablet and phone sizes, with the sign in every state | 74 passed on each | |
| The other `unit-shift*` specs of the shift screens, with the sign in every state: 6 specs | 62 passed | |
| `tests/schedule-unknown-2830.spec.ts` on the phone size, on the PC, before the sign in every state | passed | |
| A real device, a real slow server | NOT_RUN | |
