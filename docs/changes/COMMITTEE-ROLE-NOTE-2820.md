# COMMITTEE-ROLE-NOTE-2820 - one line in the two dialogs that end a committee member

The dialogs "End the membership" (Residents > Committee and permissions) and "Remove resident card" (Residents) say that the role of a user is
removed on the screen of users and permissions. Whoever may assign roles gets a link there; whoever is not a full administrator is told to ask
the system administrator. The card's dialog goes by the role on the card: the line shows when that role is of the committee. A commercial site reads "the representatives".

- `frontend/src/tenants/committee-role-note.ts`, used by `tenants-committee.ts` and `tenants-residents.ts`. No server change.
- Hebrew and English (the two languages of these screens).

## Verification

NOT_RUN yet. `tests/evidence-tenants-committee-2740.spec.ts` and `tests/evidence-tenants-residents-2690.spec.ts`, the tests named
COMMITTEE-ROLE-NOTE-2820.

### Release note

- בסיום חברות בוועד ובהסרת כרטיס של חבר ועד מופיעה תזכורת להסיר גם את תפקיד הוועד של המשתמש, עם קישור למי שמורשה.
- Ending a committee membership, or removing a committee member's card, reminds to remove the user's committee role too, with a link for whoever
  may do it.
