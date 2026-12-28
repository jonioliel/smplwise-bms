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

`shown` of a save, and the body of `PUT /home/area-rule` (`AREA-RULE-2830`), refuse a field they do not know: the ratchet of the request bodies.

## A save that is refused because the rule changed (8e1f5c2bc3), 27.12.2026
The screen read the rules again after such an answer, and the reading took the sentence off. It is said after the reading now, in the open editor, and what was
typed stays there.

| Run on 27.12.2026 | Result |
| --- | --- |
| The new case of `evidence-rules-devices-2830` on the code before, three sizes | 3 failed as intended |
| `evidence-rules-devices-2830`, `evidence-camera-deny-reports-2780` | all passed on desktop, tablet and phone |
| Types of the application and of the tests, eslint of the two files, build | clean |

On a local trial merge with the 2.82 train (f3f1d15f65): `test_rules_devices_2830` 11 passed, `test_camera_deny_reports_2780` 22 passed and 1 skipped (a PDF library
this PC lacks), `test_rules` 3 passed, the screen spec passed on three sizes. The two lines that `test_page_routes_2770.py` needs at the merge are in `NOTICES-PLACE-2830.md`.
NOT_RUN: the rest of the server suite and of the screens.
