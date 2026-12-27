# COMMITTEE-ROLE-NOTE-2820 - one line in the two dialogs that end a committee member

The dialogs "End the membership" (Residents > Committee and permissions) and "Remove resident card" (Residents) say that the role of a user is
removed on the screen of users and permissions. Whoever may assign roles gets a link there; whoever is not a full administrator is told to ask
the system administrator. The card's dialog goes by the role on the card: the line shows when that role is of the committee. A commercial site reads "the representatives".

- `frontend/src/tenants/committee-role-note.ts`, used by `tenants-committee.ts` and `tenants-residents.ts`. No server change.
- Hebrew and English (the two languages of these screens).

## Verification

Run on the workstation on 2026-12-26, on the code of `e942b931fc`:

| Check | Result |
|---|---|
| types (`tsc --noEmit`, and `tsconfig.tests.json`) | PASS |
| eslint on the changed files | PASS |
| `tests/evidence-tenants-committee-2740.spec.ts`, `tests/evidence-tenants-residents-2690.spec.ts`; desktop, tablet, mobile | 127 passed, 8 skipped by the tests themselves (LOW-SCREEN-CUTS-2810 runs on desktop) |
| the 21 COMMITTEE-ROLE-NOTE-2820 tests on the two screens of v2.81.1 | all 21 fail, as they should |
| unit tests, full gate | NOT_RUN |

### Release note

- בסיום חברות בוועד ובהסרת כרטיס של חבר ועד מופיעה תזכורת להסיר גם את תפקיד הוועד של המשתמש, עם קישור למי שמורשה.
- Ending a committee membership, or removing a committee member's card, reminds to remove the user's committee role too, with a link for whoever
  may do it.
