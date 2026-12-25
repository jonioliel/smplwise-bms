# LOST-EDITS-REST-2830

Version 2.83. Seven forms where the save of one manager could wipe out what another manager saved while the form was open. The shared form is the one
of LOST-EDITS-2820 (`components/shared-edit.ts`, `components/sw-edit-conflict.ts`); this row adds no helper of its own.

The rule: what only the other one changed comes into the form and is said; what both changed waits for a choice; a second press never writes over it.

| Form | What the server did before | What happened | State |
|---|---|---|---|
| Message channel accounts (`screens/system-messaging-accounts.ts`) | Checks the revision (409 `settings_stale`) | The refusal threw away the draft; "refresh" with a draft took the new revision, so the next save wrote over the other one | Code and tests written |
| Off-box backup target (`components/sw-offbox-backup.ts`) | Kept a revision and never checked it | The whole target was written over | Code and tests written: `revision` in the PUT, 409 `settings_stale`; without it as before |
| Notices of a board (`screens/system-notices.ts`) | No check | The whole list was written over | Server tests written; no code |
| External access settings (`screens/access-external.ts`) | No check; accepts single fields | The form sends every field | Server tests written; no code |
| Monthly report delivery (`screens/insights-settings.ts`) | No check; accepts single fields | A field, or a list of people, that both changed | Server tests written; no code |
| Shift summary delivery (`shift/delivery-card.ts`) | No check; accepts single fields | The same | Server tests written; no code |
| Home interface of a person (`home/sw-home-admin.ts`) | No check; accepts single fields | The whole list of rooms or of categories | Server tests written; no code |

The last five wait for `services/shared_edit.py` of LOST-EDITS-2820: `PATCH { changes, was }`, 409 `changed_meanwhile` with `details.fields`, and lists of
ids where the additions and the removals of both hold. Their old PUT stays as it is.

## Tests

| Check | Result |
|---|---|
| `tests/test_lost_edits_rest_2830.py` | NOT_RUN |
| `frontend/tests/unit-lost-edits-rest-2830.spec.ts` | NOT_RUN |
| `frontend/tests/lost-edits-rest-2830.spec.ts`, `offbox-backup-ui.spec.ts` | NOT_RUN |
| Types, ESLint, layout and pictures at the three sizes | NOT_RUN |
