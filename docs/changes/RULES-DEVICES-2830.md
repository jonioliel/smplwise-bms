# RULES-DEVICES-2830 - the devices of an alarm rule follow the reader's reach

Release 2.83.

## The rule
An alarm rule may name devices. A person who manages the rules is given those within his reach; the answer says how many more there are
(`hidden_entities`, absent when there are none), as it does for cameras (`docs/changes/CAMERA-DENY-REPORTS-2780.md`).

- A save keeps the devices the person was not shown, and the answer of the save counts them again. An empty list never becomes "the whole site".
- A device out of his reach that the rule does not have is refused (403), in a new rule and in a saved one.
- The trial of an edited rule covers what its save would. Its events are those of the reader's own log.

## Where
- `routers/rules.py`: `_closed`, `_for_reader`, `_whole_scope`. `services/ha_scope.py`: `keeps_from`.
- The rules screen: the number of devices of a rule, and one line in the list and in the editor when something is left out. A rule about devices alone no
  longer reads as a rule of the whole site.

No migration and no new route.

## Tests
`tests/test_rules_devices_2830.py`, committed with the code and run on the former code first; screen: `frontend/tests/evidence-rules-devices-2830.spec.ts`.

| Run on 27.12.2026 | Result |
| --- | --- |
| `test_rules_devices_2830` on the former code | 7 failed, 1 passed (the trial of a stored rule: a guard) |
| `test_rules_devices_2830` | 8 passed |
| `test_rules`, `test_camera_deny_reports_2780` | 24 passed, 1 skipped (a PDF library this PC lacks) |
| `test_place_deny_2830`, `test_scope_lists_2820`: the cases of alerts, events, rules and the log | 20 passed |
| The two screen specs of the rules (this one and `evidence-camera-deny-reports-2780`), desktop, tablet and phone | 12 passed |
| Types of the application and of the tests, eslint of the changed files, build | clean |

NOT_RUN: the rest of the server suite and of the screens.

## State, 27.12.2026 (paused)
- Head: the last commit of `pilot/ALARM-AREA-RULES-2830` (local, not pushed); the code of this row is written, nothing more is added.
- `shown` of a save, run n47: green in `test_rules_devices_2830` and `test_camera_deny_reports_2780` (1 skipped, a PDF library).
- NOT_RUN: the whole server suite; the changed save merged with 2.82.
- Left: write the results here, a second read of `1ca7bd1ad8..head`, then the merge.
- At the merge: in `test_page_routes_2770.py`, INCIDENTAL gets `services.page_access_admin.document` / `alarm.view` and `routers.rules._refuse` / `entity.state.read`.
- Screens with the changed save, 27.12.2026: 12 passed (tsc-app rc=0;eslint rc=0;vite rc=0;pw rc=0;tsc-tests rc=0;).
