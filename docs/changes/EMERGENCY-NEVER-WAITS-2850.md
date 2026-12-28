# EMERGENCY-NEVER-WAITS-2850 - an emergency and disarming wait for nothing

A small fix that can ship alone: branch `local/EMERGENCY-NEVER-WAITS-2850`, straight over the 2.83 candidate (2dd3e1d946). Full interface only; nothing changed on the
server. The measurement is in OPERATE-ONCE-2850.

## What was wrong
A command that gets no answer has no time limit in the browser, and three screens held the wrong thing back until it ended:

- **The emergency announcement** could not be pressed while another emergency announcement, an ordinary one or a translation had no answer.
- **An emergency of the doors:** when its start had no answer, "sending" stayed and the way to start it was gone from the sheet. A lost answer said only that there is no
  connection.
- **Disarming** had one lock with every other command of the alarm screen: an arming with no answer held it back, and so did a disarming with no answer.

## The change
- **`screens/devices-announce.ts`:** an emergency is no longer part of the "busy" of the screen, neither in the buttons nor in the function. Only the second tap of a
  double tap (the same button within 0.8 seconds) is not a press. While one is on its way the panel says "sending", under the buttons.
- **`door-windows/emergency.ts`:** with no answer after 5 seconds, the hold buttons are back, with "it is not known whether the command was carried out". A lost answer says
  the same. The first request is not cancelled: when its answer comes the doors are shown, unless somebody pressed again meanwhile. An answer to an older hold no longer
  replaces the question of a newer one. The server starts the same emergency once, so pressing again is safe.
- **`screens/security-alarm.ts`:** disarming has a lock of its own. It is sent while an arming is on its way, also while the panel still reads "disarmed". With no answer
  after 5 seconds the screen says that it is not known, and it can be sent again. An answer to another command no longer closes the code that is being typed. Arming waits
  for a disarming that is on its way.
- `home/home-once.ts` and `stepUpOpen` are the same lines as in HOME-ONCE-2850. While a person is asked to confirm who they are, the 5 seconds do not run.

BUTTON-DISABLED-2830 required the opposite for the announcement: a second emergency was swallowed while the first was being sent. That rule came from "one press, one
announcement". Saying it twice is harmless; not saying it is not. `unit-physical-press-2830.spec.ts` now requires that it leaves. The button was off in that time in 2.82 too.

Texts: the Hebrew and English sentences are existing ones. The Arabic and Russian of the "not known" sentence are new.

## Release notes
- עברית: כריזת חירום, חירום דלתות ונטרול האזעקה כבר לא מחכים לפקודה אחרת או לתשובה שלא הגיעה.
- English: The emergency announcement, the emergency of the doors and disarming no longer wait for another command or for an answer that did not come.

## Tests
Workstation, mocked data only.
- `frontend/tests/unit-emergency-never-waits-2850.spec.ts`: 18 cases in each of three sizes (phone, tablet, desktop, set by the spec): 54 pass. On the code before, in the
  phone size, 14 of the first 15 fail (the other is a double tap that was already said once); the run ended before the last 3.
- `unit-physical-press-2830.spec.ts`, changed as above, and 11 more specs of announcements, emergencies, the doors and the alarm: 116 pass.

NOT RUN: the whole unit set, a build, and the page specs on a built application.

## For the register
EMERGENCY-NEVER-WAITS-2850. To REVIEW once merged.
