# ALARM-USER-CLEAN-2850 - the alarm card of a user opens clean

Release 2.85. Screens only: no server change, no migration, no new text.

## The change
The alarm card of a user (`frontend/src/screens/system-alarm.ts`, `system-alarm-user`) starts fresh whenever its user changes: the fields are empty, there is no
message, and the lists wait for the policy of that user. An answer that comes late is not drawn on the card of another user. The other cards in the window of a
user already work this way.

## Release notes
- עברית: כרטיס האזעקה של משתמש נפתח תמיד נקי.
- English: The alarm card of a user always opens clean.

## Tests
A workstation, 2026-12-28, on 57326557a6 with this change:

| What | Result |
|---|---|
| `unit-alarm-user-clean-2850.spec.ts` on the code before | 2 failed as expected, 2 passed (a card that was closed, the password form) |
| `unit-alarm-user-clean-2850.spec.ts` on the change | 4 passed |

NOT_RUN: types, lint, the whole unit suite and the full gate.

## For the register
ALARM-USER-CLEAN-2850, release 2.85. To REVIEW once merged. Test: `npx playwright test -c playwright.unit.config.ts tests/unit-alarm-user-clean-2850.spec.ts`.
