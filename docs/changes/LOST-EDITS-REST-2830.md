# LOST-EDITS-REST-2830

Version 2.83. Seven forms where the save of one manager could wipe out what another manager saved while the form was open. The shared form is the one
of LOST-EDITS-2820 (`components/shared-edit.ts`, `components/sw-edit-conflict.ts`, `services/shared_edit.py`).

The rule: what only the other one changed comes into the form and is said; what both changed waits for a choice; a second press never writes over it.

| Form | What the server did before | What happened | State |
|---|---|---|---|
| Message channel accounts (`screens/system-messaging-accounts.ts`) | Checks the revision (409 `settings_stale`) | The refusal threw away the draft; "refresh" with a draft took the new revision, so the next save wrote over the other one | Code and tests written |
| Off-box backup target (`components/sw-offbox-backup.ts`) | Kept a revision and never checked it | The whole target was written over | Code and tests written: `revision` in the PUT, 409 `settings_stale`; without it as before |
| Notices of a board (`screens/system-notices.ts`) | No check | The whole list was written over | Code and server tests written; no page test |
| External access settings (`screens/access-external.ts`) | No check; accepts single fields | The form sends every field | Code and tests written |
| Undecided technicians of vendors, the days and the number (`screens/system-security-public.ts`) | The same settings as the row above | The form sends both numbers | Code and tests written |
| Monthly report delivery (`screens/insights-settings.ts`) | No check; accepts single fields | A field, or a list of people, that both changed | Code and tests written |
| Shift summary delivery (`shift/delivery-card.ts`) | No check; accepts single fields | The same | Code and tests written |
| Home interface of a person (`home/sw-home-admin.ts`) | No check; accepts single fields | The whole list of rooms or of categories | Code and tests written; every press saves at once, so there is no box: the card shows what is saved now and the message asks to press again |

The last six have `PATCH { changes, was }` beside the PUT of before: only what the form changed, each field with the value it had when the form was opened.
A field that moved meanwhile answers 409 `changed_meanwhile` with `details.fields` and nothing is stored; in a list of ids the additions and the removals of
both hold. The permission is asked before the values are compared, and the store function and its checks are those of the PUT, which stays as it is.

- **Monthly report**: WhatsApp is on while somebody is chosen for it, so the page sends the people and the server keeps the switch true to the joined list.
  The switch of the delivery itself stays on the PUT; the page locks it while something is unsaved.
- **Shift summary**: the switch is a field of the card, saved in the same request.
- **Home interface**: null means all. For the categories it is written out before the comparison, so two people who each took one off all of them both get it.
  All the categories together are stored as null again, whoever put the last one back. While a press is saved the card takes no other press, and the keyboard
  stays where it was. For the rooms it is not: which rooms exist is not known there, so a list that somebody began meanwhile is refused.
- **Notices of a board**: the page adds and removes only. The order of the others stays and a new one comes last; the PUT is what sets an order.

## Tests

Results of the test server, 28.12.2026. Each one ran on `f2fb4849cc` or `f863e92c67`, the code of 2.83, or on the head that is named, where the code of these files is the same.

| Check | Result |
|---|---|
| `tests/test_lost_edits_rest_2830.py` | 21 passed (`f863e92c67`) |
| `frontend/tests/unit-lost-edits-rest-2830.spec.ts` | 6 passed (`d582da3a81`) |
| `frontend/tests/lost-edits-rest-2830.spec.ts`, `lost-edits-rest-forms-2830.spec.ts`, `offbox-backup-ui.spec.ts` | 12 passed (`d582da3a81`), 33 passed, 48 passed |
| The specs of before that read these saves, brought to the new request | `evidence-shift-auto-2670` 18 passed; `home-perms-warn-2550` 15 passed (`d582da3a81`); `home-simple-2420` 22 passed (`f863e92c67`); `home-v3-p1` 15 and `unit-read-back-2780` 18 passed (`d95888dbea`) |
| `evidence-insights`, `evidence-secfix2-295`, `evidence-viewing-auto-2670`, `evidence-sharedid-293`, `fix-fe-2570` | 147, 12, 21, 11 and 2 passed (`f863e92c67`) |
| Types | passed |
| ESLint | passed (`52d14235e7`) |
| Pictures at the three sizes | NOT_RUN |
