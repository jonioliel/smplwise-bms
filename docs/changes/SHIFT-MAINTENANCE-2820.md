# SHIFT-MAINTENANCE-2820 - an hour and a team for the tasks of the maintenance

Part of the shift mockup the owner approved on 2026-12-24 (the dialog "a new round" and the card "planned for the shift").
Built on SHIFT-ALERT-2820 and SHIFT-SCREENS-2820.

## What changed

- A **round** and a **preventive task** may have a local hour (`due_time`, `HH:MM`) and a team whose running shift is responsible
  (`owner_team_id`), in place of one person. Both are optional. A certificate and a supplier's document have neither (422 `not_allowed`).
- Migration `0273_maintenance_shift.sql` adds the two columns, NULL for every task that exists. Older code never reads them.
- "Planned for the shift" shows the hour, what is late, and what nobody is on shift for; a person of the shift sees the team's tasks.

## The hour

- Without an hour nothing changed: the task is due for its whole day and is late from the next day on.
- With one it is late from the minute after it, in the list, on the shift page and in the reminders, whose text also says the hour.
- A local hour becomes an instant by `shifts/clock.py`, the rule of the shifts: an hour that does not exist in spring is the one after the
  jump, an hour that exists twice in autumn is the first.
- The next occurrence is the first one after the completion whose hour is still ahead. So a daily round of 23:30 that is done at 00:30 is due
  again the same evening. A new task whose hour has already passed today begins at its next occurrence.
- A task belongs to the shift that runs at its instant: 02:00 belongs to the night shift that began the evening before.
- The emergency readiness goes on judging by the day.

## The team

- Who is responsible is computed from the board when it is read and is never stored: the people of the shift that runs now, or of the one that will run at
  the task's hour. A person whose shift ended is not responsible, and neither is one whose user is disabled.
- `unassigned` = nobody: an empty shift, no shift, a closed team, a team that is unknown here, or the shift area is off. The task stays where it
  was and is marked. More than 7 days ahead, or a later day without an hour, nothing is said: the board may still change.
- A person and a team exclude each other; the last choice wins, both in one request is 422 `one_owner`.
- A team of a building does the tasks of that building only (422 `not_in_place`). `GET /maintenance/options` offers the teams of places whose
  maintenance the caller manages, and the teams the caller reads in the shift area; another team is `unknown`.
- A team that was closed later does not block other changes to the task.
- A reminder goes to the shift that runs, or to the team's manager when nobody is on it, and as before to the holders of `maintenance.manage`. The notification
  rules still ask for `maintenance.view`: a person of the shift without it gets no push and sees the task on the page of the shift.

## Decision: what a person of the shift sees without a right to the maintenance

Being on shift grants reading, and only this:

1. only tasks given to a team whose running shift the person is on now, as an active user. Not the backup, not a member at home;
2. only what is needed to do the work: the name, the kind, the place, the day and hour, the labels of the checklist, and whether it is late or began and by whom.
   Never the notes, the supplier, files, history, the reminder or other tasks;
3. only until the shift ends. The server judges it on every request, and `/maintenance/*` stays closed.

The team's manager sees the tasks of the team in the same way at any time, also those that found nobody. A late task of the team stays on the
list until it is done; late work of no team is in the maintenance, as before.

**Carrying a task out still needs the maintenance's own right** (`maintenance.perform`): `can_do` is false and `link` is null for whoever sees a task by
the shift alone. Whether being on shift should also allow doing the task is a widening of rights and is the owner's decision; it is open.
`_doer` in `services/shifts/planned.py` is the one place that says who may.

## The wire

`GET /maintenance/tasks` and `/{id}`: `due_time`, `owner_team_id`, `owner_team {id, name}`, `on_shift` (names), `unassigned`. `POST` and `PATCH` take
`due_time` and `owner_team_id`. `GET /maintenance/options`: `teams [{id, name, building_id}]`.
`GET /shift/now`, an item of `planned`: `time`, `overdue`, `team {id, name}`, `unassigned`, `steps` (filled only for a reader by the shift), `link` may be
null. Order: late first, then by the hour, then what has no hour. At most 50; what is done gives way first.

## Archive

`maint_tasks` is in the project's archive and the shift tables are not. A task restored elsewhere keeps its hour, and its team reads as one that no longer
exists until somebody chooses another. An archive from before this version restores with both empty.

## Rollback

Older code ignores the columns: a task with an hour is again due for its whole day, and a task of a team shows no person responsible.

## Tests

`tests/test_shift_maintenance_2820.py`, `tests/test_shift_planned_2820.py` (server), `tests/unit-shift-maintenance-2820.spec.ts` and
`tests/evidence-shift-maintenance-2820.spec.ts` (screens).
