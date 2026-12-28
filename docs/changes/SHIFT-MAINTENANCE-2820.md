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
- Without an hour a task belongs to a shift that began on its day or later. At 00:30 the task of the new day is not offered to the shift that began the
  evening before, and a task that shift finishes after midnight counts for the day it began on: the daily task of the new day stays for the morning
  (`Viewer.work_day`). Through the maintenance itself the completion counts for the calendar day, as before.
- While somebody walks a round of today, no "late" reminder goes out for it; what is still open the next day is late.
- The emergency readiness goes on judging by the day.

## The team

- Who is responsible is computed from the board when it is read and is never stored: the people of the shift that runs now, or of the one that will run at
  the task's hour. Without an hour it is the next shift with people that begins today when none runs, so in the morning a team that works in the evening is not "nobody". A person whose shift ended is not responsible, and neither is one whose user is disabled.
- `unassigned` = nobody: an empty shift, no shift, a closed team, a team that is unknown here, a team or a task that moved to another building since, or the
  shift area is off. The task stays where it
  was and is marked. More than 7 days ahead, or a later day without an hour, nothing is said: the board may still change.
- Names follow the shift area. Who may not read the team there gets `on_shift` empty and the team's `name` null with `known` true ("a team of another
  place"); `unassigned` is for everybody who sees the task. Whoever manages the maintenance of the team's place knows its name, because that person gives it tasks.
- A person and a team exclude each other; the last choice wins, both in one request is 422 `one_owner`.
- A team of a building does the tasks of that building only (422 `not_in_place`). `GET /maintenance/options` offers the teams of places whose
  maintenance the caller manages, and the teams the caller reads in the shift area; another team is `unknown`.
- A team that was closed later does not block other changes to the task.
- A reminder goes to the shift that runs (from 2.83 "due soon" goes to the shift of the task: SHIFT-REMINDER-HOUR-2830), or to the team's manager when nobody is on it, and as before to the holders of `maintenance.manage`. The notification
  rules still ask for `maintenance.view`: a person of the shift without it gets no push and sees the task on the page of the shift. The
  coordinator kept this for 2.82 (2026-12-25); whoever runs such a team is told so once under the list (`no_reminder`). Opening it is a question for the owner.

## Decision: what a person of the shift sees and does without a right to the maintenance

The owner decided on 2026-12-24 that a person of the shift without the maintenance's rights sees the tasks of the own team **and does them**. This
widens rights, so the limits are part of the decision:

1. **Who:** an active user who is in a running slot of the team at that moment (with overlapping hours, of every part that runs; each until the own end). Not the backup, not the manager, not a member at home. A person who leaves the team from today stays in a shift that already began until it ends (`_hold` in `services/shifts/changes.py`), and does its tasks until then. Three things stop it at once: taking the person out of the running shift (also in the window of leaving itself, `from_running`), switching the user off, and an explicit deny.
2. **What:** a round or a preventive task that is given to that team, that the team may do (a team of a building only there), and that the page of the shift
   offers now: planned until the shift ends, late, or begun. Another task by its number is the same 404 as one that does not exist.
3. **What goes out:** the name, the kind, the place, the day and hour, the points of the checklist with their marks, whether it is late or began and by whom.
   Never the notes, the supplier, files, history, tickets or other tasks.
4. **What can be done:** begin a round or go on with the open one, mark points, finish; mark a preventive task as done, now. No cancelling, no editing, no other
   date, no request to the tickets.
5. **When it ends:** the server judges it on every call, inside the transaction of the write. The end of the shift, a replacement, a disabled user, a
   closed team or a task that moved close it at once, also in the middle of a round. The marks that were saved stay, and the next shift goes on with the same round.
6. **A denial is stronger:** the shift stands in only for a right that nobody gave. A person the maintenance was denied to on purpose (a binding with the effect
   `deny`, or a role whose maintenance page is closed) gets neither the task nor the button, and a demo that closes a permission closes it here too.
7. **The log:** every action is written with `by_shift_of_team`, also every saving of marks and going on with a round; every refusal for a task that exists is
   written as denied (`not_on_shift`).

`services/shifts/tasks.py` gives the right (`grant`, `ByShift`), and `planned.Reader.offers` is the one rule for the list and for the actions. `/maintenance/*` stays
closed to these people. The team's manager sees the tasks of the team at any time, and a day ahead also a task
with an hour at which nobody will be on shift (what a later shift will do is not shown ahead), and does them only with the
maintenance's own right or while on the shift. A late task of the team stays on the list until it is done; late work of no team is in the maintenance, as before.

Because two people may do one round, migration `0274_maintenance_finished_by.sql` adds who finished it (`finished_by`, `finished_by_name`, NULL for older
records). The page of the shift and the history show that person; who marked which point is in the log.

## The wire

`GET /maintenance/tasks` and `/{id}`: `due_time`, `owner_team_id`, `owner_team {id, name, known}`, `on_shift` (names), `unassigned`. `POST` and `PATCH` take
`due_time` and `owner_team_id`. `GET /maintenance/options`: `teams [{id, name, building_id}]`.
`GET /shift/now`, an item of `planned`: `time`, `overdue`, `team {id, name, known}`, `unassigned`, `steps` (for whoever is there by the shift), `by_shift` (the
reader does it through the routes below), `link` may be null, `no_reminder` (for whoever runs the team). Order: late first, then by the hour, then what has no hour. At most 50; what is done gives way first.

| Route | Body | Answer |
|---|---|---|
| `POST /shift/tasks/{id}/run` | none | the round, a new one or the open one |
| `PUT /shift/runs/{id}/answers` | `answers`, `revision` | the round; 409 `revision_conflict` when somebody else marked |
| `POST /shift/runs/{id}/finish` | `note` (optional) | the round; 409 `run_incomplete` |
| `POST /shift/tasks/{id}/done` | `due_day`, the day the reader saw | `{"ok": true}`, a preventive task; 409 `task_moved` when it was done meanwhile and `due_day` is not its day any more |

`due_day` is required: a call without it is 422. The screen that sends it is in SHIFT-SCREENS-2820 (from f4aa39b3e2), so this row boards a train only in one head
together with that branch: alone, the button "done" of the shift area answers 422 to everybody.

A round: `id`, `task_id`, `title`, `status`, `started_by_name`, `started_at`, `revision`, `checklist`, `answers`. Every refusal is 404 `not_found`.
`GET /maintenance/...` records also carry `finished_by_name`.

## Archive

`maint_tasks` is in the project's archive, and so is the shift plan (SHIFT-ALERT-2820): after a restore the same shift is responsible. A task whose team did not
come along (an archive without it, or a merge that left the team out) keeps its hour, and reads as unassigned until somebody chooses another team. An archive from before this version restores with both empty.

## Rollback

Older code ignores the columns: a task with an hour is again due for its whole day, and a task of a team shows no person responsible.

## Tests

`tests/test_shift_maintenance_2820.py`, `tests/test_shift_tasks_2820.py` (doing a task, and the attacks), `tests/test_shift_planned_2820.py` (server), `tests/unit-shift-maintenance-2820.spec.ts` and
`tests/evidence-shift-maintenance-2820.spec.ts` (screens).
