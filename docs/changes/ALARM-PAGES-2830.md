# ALARM-PAGES-2830 - closing the alarm pages takes the alarm off every screen

Owner decision, 26.12.2026. Release 2.83.

## The rule
"Page access" of a person or a role can close pages. When both alarm pages are closed (`#/security/alarm`, `#/system/security/alarm`):

- **Everywhere** (`everywhere`, the default): the alarm leaves every screen of the person - the home, the map, the shift, the history and a wall screen -
  and he does not arm, disarm or bypass. The server withdraws the four alarm permissions, so a request that does not come from a screen is refused too.
- **Pages** (`pages`): the alarm stays on the other pages that are open to him, and the screen of the choice names them.

The setting (`security.alarm_pages`) is of the whole installation. One open alarm page keeps the alarm. A choice of a role narrows that role alone: another
role of the same person that gives the alarm still gives it. System administrators are never limited.

## Alerts
Alerts are part of a person's work and not of his screens. Whoever got alarm alerts before the pages were closed goes on getting them, may confirm them
and may take them in a shift. An alert has no link when no screen shows him the alarm. As before, a person with no page left that uses the alarm is not told.
The summary of the shift is a screen: the alarm is not in it for him.
`rbac.Principal.alerts` marks a question about what a person is told; `services/notify_visibility.Reach` is the one that asks it, and only about
`alarm.view`. No action is ever judged by it.

## Where
- `services/page_access.py`: `ALARM_PAGES`, `ALARM_PERMISSIONS`, `alarm_rule`, `Choice.withdrawn`.
- `services/page_access_alarm.py`: saving the setting (audited as `security.alarm_pages`; open screens follow at once), and the notice after the upgrade.
- `PUT /access/page-access/settings`: needs `rbac.assign` and `rbac.roles.manage` on the installation. `alarm_pages` and `alarm_elsewhere` in the document.
- The page access screen: a note once both pages are closed, with the change behind a confirmation.
- The setting is not part of a backup (`SETTINGS_KEEP`).

## What changes by itself after the upgrade
The rule also holds for choices that were saved before. The first start tells the administrators once, in the notification centre, how many people it is
about - a number, never who. When it is about nobody, nothing is said.

## Tests
`tests/test_alarm_pages_2830.py`, `tests/test_alarm_pages_alerts_2830.py`; screen: `frontend/tests/page-access-screen-2770.spec.ts`.

Run 27.12 on a trial merge of this branch (53249bb260) with the 2.82 train (57f6a9dee): `test_alarm_pages_2830` 9 passed, `test_alarm_pages_alerts_2830`
4 passed, `test_page_access_sweep_2770` 30 passed, `test_scope_lists_2820` 36 passed.

Again on a trial merge of d5900e4c89 with f3f1d15f65: 9, 4 and 36 passed; `test_page_routes_2770` 28 passed with the two lines that `NOTICES-PLACE-2830.md` gives.
The screen spec on this branch alone: two cases fail on each size, on the number of pages of an area and on a part that is off; both expectations were corrected in
2.82 (a0e0db25b6), which this branch does not have. On the trial merge the whole spec passed on desktop, tablet and phone.
