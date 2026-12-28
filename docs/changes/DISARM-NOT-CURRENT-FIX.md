# DISARM-NOT-CURRENT-FIX - disarming works while the state on the screen is not current

Branch `local/DISARM-NOT-CURRENT-FIX`, straight over EMERGENCY-NEVER-WAITS-2850 (63529606a1). Full alarm screen only; nothing changed on the server.
**Waits for the product owner:** it changes a rule that was made on purpose, and two sentences on a safety screen.

## What was
FIX-UTIL3-2571 (CU3-08) marks the state "not current" when the link to the platform is down, or after two failed reads in a row. In that time it turned every command off,
disarming too, also while the alarm was ringing. The server does send a disarming then: the command does not use the link the states come from.

## The change
- **`screens/security-alarm.ts`:** while the state is not current, disarming can be pressed, whatever the last read says - also "disarmed", because the panel may have been
  armed since. The question, the code and the permission are as before. A panel that is not available keeps it off: the server refuses it.
- Arming and bypassing stay off, and the state is still marked "not current".
- With no answer, the screen says after 5 seconds that it is not known whether the command was carried out (EMERGENCY-NEVER-WAITS-2850).
- The two sentences say it: "הדריכה והעקיפה מושבתות עד שהקשר יחזור. נטרול אפשר לשלוח." They are in `i18n/door-windows.ts`, which has all four languages; the other texts of this
  screen are Hebrew and English only. The Arabic and Russian are new and not reviewed. A person who may not disarm, and a panel that is not available, keep the old sentences.

`unit-fix-util3-2571-ui.spec.ts` required disarming to be off while the link is down. It now requires it to be on, and arming off.

Not here: the home interface offers disarming while the link is down only when the last read was not "disarmed" (a row for 2.85).

## Release notes
- עברית: אפשר לנטרל את האזעקה גם כשהמצב שעל המסך אינו עדכני. דריכה ועקיפה מושבתות עד שהקשר יחזור.
- English: The alarm can be disarmed also while the state on the screen is not current. Arming and bypassing are disabled until the connection returns.

## Tests
Workstation, mocked data only.
- `frontend/tests/unit-disarm-not-current-2850.spec.ts`: 14 cases in each of three sizes (phone, tablet, desktop, set by the spec): 42 pass. The six cases of "disarming is
  sent" fail in every size on the code before (measured on `local/DISARM-NOT-CURRENT-2850`).
- `smplwise_vms/backend/tests/test_disarm_not_current_2850.py`: 5 pass. The server already behaved so.
- `unit-fix-util3-2571-ui.spec.ts`, changed as above, with 11 more specs of the alarm, emergencies and the languages: 160 pass, 4 skipped. Nine more specs of the screen, the
  dialogs and the doors: 72 pass.
- Types (`tsconfig.tests.json`): no findings. ESLint on the eight changed files: no findings.

NOT RUN: the whole unit set, a build, and the page specs on a built application (`evidence-alarm.spec.ts`).

## For the register
DISARM-NOT-CURRENT-FIX. To REVIEW once merged.
