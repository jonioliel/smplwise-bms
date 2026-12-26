# LOST-EDITS-2820 - a form that somebody else may be saving too

Branch `pilot/LOST-EDITS-2820`, target 2.82. No migration and no new permission.

## What changed

Six forms send what the person changed, or the version the form was opened with:

| Form | What it sends |
|---|---|
| Members of a group | the revision of the group, as before; the members both people chose are kept |
| Roles that may be delegated | the one role that was added or taken off |
| Incoming call banner | the changed fields and what each was |
| Notice | the changed fields and the revision of the notice |
| Generator: who is told by severity | the revision of the severity |
| Outgoing mail | the revision of the mail settings |

When somebody else saved meanwhile:

- a field only they changed comes into the open form, and is said at its top;
- a field both changed shows both values, and is saved only after the person chose;
- a list of people or places keeps what each of the two added and took off, except a list whose emptiness means "all": that one is chosen;
- nothing is saved before the person presses save again.

A page of an earlier version sends no version and is saved as before. The new page works with an earlier server.

## Shared parts

- `frontend/src/components/shared-edit.ts`: the rules (pure).
- `frontend/src/components/sw-edit-conflict.ts`: what the other person changed, and the choice. It takes no room when there is nothing to say.
- `smplwise_vms/backend/smplwise/services/shared_edit.py`: the same rules on the server: `merge`, `revision`, `expect` (409 `changed_meanwhile`).

## Known limits

- The password of the mail is never sent to the page, so two people who both replace it are not shown a choice.
- The delay of the critical generator alert is saved by itself and has no version: the last one saved stands.

## Verification

At `83887b8e0b`, on the PC:

- `tests/test_lost_edits_2820.py` (9 server tests): passed at `b846efc8df`; the server files are the same.
- The unit tests of `shared-edit.ts`: 11 of 11.
- The other runs are NOT_RUN yet: the full type check and lint after the last fix, the server tests of the forms that were there before, and
  the screen tests (`lost-edits-2820.spec.ts` and the specs of the six screens). They run on the test server after 2.81 is out.
