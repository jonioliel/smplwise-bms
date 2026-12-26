# SHIFT-AREA-2820 - the "Shift" area: the server contract

Version 2.82. Rows `SHIFT-ROSTER-2820` (branch `pilot/SHIFT-ROSTER-2820`, migration `0270_shift_roster.sql`) and `SHIFT-ALERT-2820` (branch
`pilot/SHIFT-ALERT-2820`, migration `0271_shift_alerts.sql`), both on `release/2810-all` (v2.81.0). The mockup was approved by the owner on 2026-12-24.

Status of this document: the contract, written before the code. After its first commit it changes by additions only; every correction found
while building is listed in section 12.

## 1. What the area is

One area, named "משמרת" ("Shift"), with three tabs: **now** (the shift that runs), **board** (the plan) and **team** (the people).
A *team* has *parts* (morning, evening, night: hours and how many people each needs) and a *rotation* (who, in which order, changing every
1, 2 or 7 days). One *slot* is one part on one day. The number of people in a slot is 1 to 99: a number for each part, which can be changed for a
single slot.

Decisions of the owner this contract implements:

- Only users of the system are placed in a shift.
- WhatsApp is the existing channel: a manager records the number and asks, the worker confirms in the app. Without the worker's confirmation nothing
  is sent there.
- The people of the running shift and the team's manager record and close events. Settings change both, separately for recording and closing.
- Fewer than 11 hours of rest is a warning, never a refusal. The number and the switch are settings.
- An alert goes to the whole shift. The first who takes it handles it, the others see who. Nobody in time: the backup is told as well.

Out: pay, time clock, leave requests with an approval, external calendars, automatic placement by preferences.

Tasks planned for a shift (maintenance rounds) are in 2.82 and are written down in a contract of their own, `SHIFT-MAINTENANCE-2820.md`. Here only
the `planned` fields they add to the answers of this area appear.

## 2. What is reused, and what stays as it is

| Subject | Existing mechanism | What this area does with it |
| --- | --- | --- |
| End of shift, history, "read" | `services/shift_handover.py`, `/shift-handovers*` | unchanged; `/shift/end` calls the same `create` for who may write it, and writes a handover of the team for who is on the shift |
| Summary of a shift | `services/shift_summary.py`, `GET /reports/shift` | unchanged, and still behind `reports.shift.enabled` |
| The summary that sends itself | `services/shift_delivery.py` | unchanged |
| Alerts, inbox, push, delivery log | `services/notify.py`, `notify_channels.py` | the one pipeline; the shift chooses recipients and the time of the second step |
| Who may see an alert | `notify_visibility.Reach` | unchanged and still the ceiling: being on shift grants no right to see a camera or a door |
| WhatsApp number, consent, pacing | `tickets/staff_links.py`, `notify_whatsapp.py` | the number is written by `set_mobile_checked`; the consent stays `PUT /me/notify-whatsapp` |
| Photos | `services/image_guard.py`, `tickets/attachments.reencode` | the same check and re-encoding |

After an upgrade there are no teams. Every alert, handover and summary then behaves exactly as in 2.81. No existing table is changed and no
existing route changes its answer.

## 3. Rights

| Right | Built-in roles | Scope | What it gives |
| --- | --- | --- | --- |
| `shift.view` | operator, site_admin, system_admin | installation, site, building | reads every team in the scope |
| `shift.manage` | site_admin, system_admin | installation, site, building | creates, changes and removes teams in the scope, and everything a team manager does |
| being the team's manager | - | that team | hours, numbers, rotation, slots, absences, swaps, WhatsApp requests, events. Not: the team's place, its alert kinds, its manager, its removal |
| being in the team, or its backup | - | that team | reads the team; asks for and answers own swaps |
| `system.configure` | system_admin | installation | the settings |
| `reports.shift` | as today | installation | writes and reads the handovers of the site, as today |
| being on the shift now | - | that team, while the slot runs | ends the shift of the team (setting `end_by`) |

A team belongs to the installation or to one building. With `shift.view` on building A a person reads the teams of building A only: not the teams of
building B, and not the teams of the whole installation. A team outside a person's reach is **404** `not_found`, the same as a team that does
not exist. An action without the right on a team the person can read is the audited **403**.

Every write asks again who the person is at the time of the write. A person who was disabled loses the manager's right at once.

## 4. Time

- `day` is a local date (`YYYY-MM-DD`) in the installation's zone, the day on which the slot **starts**. A slot that crosses midnight belongs to the day it
  starts on. `start` and `end` are local times (`HH:MM`); an `end` that is not after `start` is on the next day, and equal times are 24 hours.
- Every slot also carries `from` and `to`, UTC instants. All arithmetic (now, remaining, rest, overlap) uses these, so on the night the clock
  moves an 8-hour night shift is 7 or 9 real hours and nothing falls between two shifts.
- A local time that does not exist (spring) reads as the instant the clock jumps over it: 02:30 is 03:30. A time that exists twice (autumn) is the first one.
  The end of one part and the start of the next are computed by the same rule.

## 5. The rotation

`order` is the list of places. Every `rotate_days` days everybody moves one place forward: morning, then evening, then night, then free days, which gives the
longer rest between two different parts. The free places are spread between the parts, after the night first. With fewer people than the shift
needs, places stay open and the slots show what is missing. The same input always gives the same board; `POST /shift/plan` shows it before saving.

Nothing is copied into the future: a slot is computed from the version of the pattern that is in force on its day, minus who is absent or was taken
out of the slot, plus who was added to it. A new version starts today or later, so what was worked in the past does not change.

A person who is disabled or no longer exists stays visible in the slot with `active: false`, does not count in `have`, and is never told anything.

## 6. Two people editing together

- A slot carries `version`, a digest of its people and its number. `PUT` sends the `version` it was drawn from; when the slot changed meanwhile the
  answer is **409** `shift_slot_changed` and nothing is written. Two managers who change different slots do not disturb each other.
- A team carries `revision`. A change of the team, its pattern or its people sends it; another change meanwhile is **409** `shift_team_changed`.
- The settings carry `revision` as well: **412** `settings_conflict`, as in the other settings.

The check and the write happen inside one write transaction (`BEGIN IMMEDIATE`), so exactly one of two simultaneous writes wins.

## 7. Routes

All below `/api/v1`. Bodies are strict: an unknown key is 422. "team reader" and "team manager" include the holders of `shift.view` and
`shift.manage` in the team's place.

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/shift/access` | any signed-in user | what the shell shows: the area, its tabs, the dot |
| GET | `/shift/now` | team reader | who is on now, who comes next, my shift, the open events |
| GET | `/shift/board?from=&days=&team_id=` | team reader | the slots of up to 31 days, what is missing, the swaps |
| GET | `/shift/people?team_id=` | team reader | the people, how an alert reaches each, their next shift |
| GET | `/shift/people/{user_id}` | team reader | one person: the ways an alert arrives, the next shifts, absences |
| POST | `/shift/people/{user_id}/call` | on the same shift, or team manager | the number to dial; audited |
| POST | `/shift/people/{user_id}/whatsapp` | team manager | records a number and asks the person to confirm |
| GET | `/shift/users?q=` | `shift.manage` anywhere, a team manager, or `notify.manage` at the installation (to choose people of a step) | active users to choose from |
| GET | `/shift/places` | team reader | the places a team or an event can name |
| POST | `/shift/plan` | `shift.manage` anywhere, or a team manager | the board of a pattern that is not saved |
| POST | `/shift/teams` | `shift.manage` in the place | a new team with its first pattern |
| GET | `/shift/teams` | any signed-in user | the teams the person reads |
| GET, PUT | `/shift/teams/{team_id}` | reader / manager | one team; name, manager, backup, kinds, place |
| DELETE | `/shift/teams/{team_id}?revision=` | `shift.manage` in the place | closes the team; its history stays |
| PUT | `/shift/teams/{team_id}/pattern` | team manager | hours, numbers, days, rotation, from a day |
| POST | `/shift/teams/{team_id}/members` | team manager | adds people, at the end of the order or without a place |
| POST | `/shift/teams/{team_id}/members/{user_id}/leave` | team manager | shows (`dry_run`) or performs a person leaving the team |
| GET, PUT | `/shift/teams/{team_id}/slots/{day}/{part}` | reader / manager | one slot with who can join; its people and number |
| POST | `/shift/absences` | team manager | shows (`dry_run`) or records an absence, with who replaces |
| DELETE | `/shift/absences/{id}` | team manager | cancels an absence; its replacements are taken out |
| POST | `/shift/swaps` | the person in the slot, or team manager | asks another person to take a slot |
| POST | `/shift/swaps/{id}/answer` | the person who was asked | `{"agree": true}` or false |
| DELETE | `/shift/swaps/{id}` | who asked, or team manager | withdraws a request nobody answered |
| GET | `/shift/events?state=&before=&limit=` | team reader | the events, newest first |
| POST | `/shift/events` | by the setting `events.record` | records an event |
| GET, PUT | `/shift/events/{id}` | reader / by the settings | one event; closing and reopening need `events.close` |
| POST, GET | `/shift/events/{id}/photo` | by `events.record` / reader | one photo (multipart `file`, up to 8 MiB) |
| GET, POST | `/shift/end?team_id=` | who is on the shift, the team manager (by `end_by`); `reports.shift`, installation | the end of the shift with the open events already in it |
| GET, PUT | `/shift/settings` | `system.configure` | section 9 |
| GET | `/shift/alerts?state=open\|all` | who was told, team manager | row `SHIFT-ALERT-2820`: section 8 |
| POST | `/shift/alerts/impact` | who may administer the team | who will stop being woken, by name |
| GET, PUT | `/shift/alerts/steps` | `notify.manage`, installation | the three steps of an alert, and who they reach now |
| POST | `/shift/alerts/steps/now` | `notify.manage`, installation | the same for steps that are not saved yet; writes nothing |
| GET | `/shift/alerts/{notification_id}` | who was told, team manager | one alert |
| POST | `/shift/alerts/{notification_id}/take` | who was told | takes it |
| POST | `/shift/alerts/{notification_id}/pass` | who holds it, team manager | gives it to another person |
| POST | `/shift/alerts/{notification_id}/done` | who holds it, team manager | handled |

When the area is switched off, `/shift/access` answers `{"enabled": false, ...}`, the settings stay open to `system.configure`, and every other route is the
uniform 404.

### `GET /shift/access`

`show` is false for a person who neither holds a right nor is in a team: the shell then hides the area. `shift.view` alone shows it only when there is a team the person reads
(`teams` > 0): an upgrade puts nothing in anybody's menu. A holder of `shift.manage` sees it at once; with `teams: 0` and `can_create_team: true` the screen explains in a few words how to begin.
A holder of `reports.shift` keeps the summary and the handover that
exist today while `reports.shift.enabled` is on: `show` is true with `tabs: ["now"]`, also when this area is switched off (`enabled: false`).

```json access
{"enabled": true, "show": true, "tabs": ["now", "board", "team"], "can_create_team": true, "can_configure": true, "teams": 3, "on_shift": true,
 "open_alerts": 1, "waiting_swaps": 0, "whatsapp_waiting": false}
```

### The parts every answer shares

A slot:

```json slot
{"team_id": "t-security", "day": "2027-01-01", "part": "morning", "part_name": "בוקר", "start": "07:00", "end": "15:00",
 "from": "2027-01-01T05:00:00Z", "to": "2027-01-01T13:00:00Z", "state": "future", "need": 3, "need_changed": false, "have": 2, "missing": 1,
 "version": "5b1f0c9a7e3d2468",
 "people": [
  {"user_id": "u-shay", "name": "שי כרמל", "me": false, "via": "rotation", "active": true, "unlinked": false, "rest_hours": 16.0, "rest_short": false},
  {"user_id": "u-ido", "name": "עידו רז", "me": false, "via": "change", "active": true, "unlinked": false, "rest_hours": 8.0, "rest_short": true}]}
```

`state`: `past`, `now`, `future`. `via`: `rotation`, `change` (a manager), `swap`, `absence` (replaces an absent person). `rest_hours` is the shorter of the
real hours before and after this slot to the person's nearest other slot in any team, null when there is none within 7 days. `rest_short` is false when the check is off.

### `GET /shift/now`

```json now
{"zone": "Asia/Jerusalem", "at": "2026-12-29T12:05:00Z",
 "teams": [
  {"team": {"id": "t-security", "name": "אבטחה", "kinds": ["break_in", "doors", "cameras"], "manage": false},
   "slot": {"team_id": "t-security", "day": "2026-12-29", "part": "morning", "part_name": "בוקר", "start": "07:00", "end": "15:00",
            "from": "2026-12-29T05:00:00Z", "to": "2026-12-29T13:00:00Z", "state": "now", "need": 1, "need_changed": false, "have": 1, "missing": 0,
            "version": "0a1b2c3d4e5f6071",
            "people": [{"user_id": "u-shay", "name": "שי כרמל", "me": true, "via": "rotation", "active": true, "unlinked": false, "rest_hours": 16.0, "rest_short": false}]},
   "also": [], "next": null,
   "backup": {"user_id": "u-lior", "name": "ליאור חן", "me": false, "active": true, "unlinked": false},
   "can_record": true, "can_end": true,
   "handovers": [{"id": "th1", "team_id": "t-security", "day": "2026-12-28", "part": "night", "part_name": "לילה", "at": "2026-12-29T05:01:00Z", "notes": "השער הצפוני נתקע פעמיים",
                "by": {"user_id": "u-oren", "name": "אורן דקל", "me": false, "active": true, "unlinked": false}, "open_events": [{"id": "e1", "title": "נזילה מהתקרה", "state": "open"}]}]}],
 "can_end": true,
 "mine": {"team_id": "t-security", "role": "shift", "part_name": "בוקר", "start": "07:00", "end": "15:00", "from": "2026-12-29T05:00:00Z",
          "to": "2026-12-29T13:00:00Z", "remaining_min": 55, "next_people": ["אורן דקל", "נועה פרידמן"]},
 "events": {"open": 3, "can_record": true, "items": []},
 "planned": {"available": true, "can_add": false, "more": 0, "items": [
   {"id": "m1", "kind": "round", "title": "סיור בוקר", "place_name": null, "due_day": null, "time": null, "overdue": false, "team": null, "unassigned": false,
    "points": 4, "steps": [], "state": "done", "by_name": "שי כרמל", "at": "2026-12-29T06:35:00Z", "can_do": false, "by_shift": false,
    "link": "#/tickets/maintenance?task=m1", "no_reminder": false},
   {"id": "m2", "kind": "round", "title": "סיור חניון", "place_name": "חניון", "due_day": "2026-12-29", "time": "14:30", "overdue": false,
    "team": {"id": "t-security", "name": "אבטחה", "known": true}, "unassigned": false, "points": 6, "steps": [], "state": "planned", "by_name": null, "at": null,
    "can_do": true, "by_shift": false,
    "link": "#/tickets/maintenance?task=m2", "no_reminder": false}]}}
```

`mine` is null for a person who is not on now; `role` is `shift` or `backup`. `slot` is null between two shifts. With overlapping hours `slot` is the part
that began last and `also` the others that run at this moment: everybody in them is on the shift, for the alerts as for the rights. `events.items` is every open event
first (newest first, up to 200), then the last 50 that were closed. `can_record` of a team: the person may record an event for that team; `events.can_record`: for any of them.

### `GET /shift/board`

`from` is a local date (default: Sunday of this week), `days` 1 to 31 (default 7). `missing` lists slots from now on, the nearest first.

```json board
{"zone": "Asia/Jerusalem", "from": "2026-12-27", "days": 7, "at": "2026-12-29T12:05:00Z",
 "teams": [{"team": {"id": "t-security", "name": "אבטחה", "kinds": ["break_in"], "manage": true}, "revision": 4,
            "parts": [{"key": "morning", "name": "בוקר", "start": "07:00", "end": "15:00", "need": 3}],
            "backup": {"user_id": "u-lior", "name": "ליאור חן", "me": false, "active": true, "unlinked": false}, "slots": []}],
 "missing": [{"team_id": "t-security", "team_name": "אבטחה", "day": "2027-01-01", "part": "morning", "part_name": "בוקר", "start": "07:00", "have": 2, "need": 3}],
 "swaps": [{"id": "sw1", "team_id": "t-security", "team_name": "אבטחה", "day": "2027-01-02", "part": "night", "part_name": "לילה", "start": "23:00",
            "from_user": {"user_id": "u-yael", "name": "יעל ברגר", "me": false, "active": true, "unlinked": false},
            "to_user": {"user_id": "u-omer", "name": "עומר שלו", "me": false, "active": true, "unlinked": false},
            "asked_by": {"user_id": "u-yael", "name": "יעל ברגר", "me": false, "active": true, "unlinked": false},
            "state": "waiting", "note": null, "can_answer": false, "can_cancel": true, "created_at": "2026-12-28T09:00:00Z", "answered_at": null, "warnings": []}]}
```

`swaps` holds the requests of the days shown, and also every request that waits for the reader's own answer, however far ahead.

`POST /shift/swaps`; the answer (201) is the swap as in the board:

```json swap-body
{"team_id": "t-security", "day": "2027-01-02", "part": "night", "from_user_id": null, "to_user_id": "u-omer", "note": "יש לי אירוע משפחתי"}
```

`from_user_id` is null for one's own slot; a manager names the person. `note` is optional, up to 200 characters. It is read by the two people and the managers; for others `note` is null in the answer.
`to_user_id` is a member, the backup or the manager of the team who is active, not absent, and not already in the slot.

A swap is `waiting`, `agreed`, `declined`, `cancelled` or `expired` (nobody answered before the slot started). The people of the slot do not change until the other
person agrees. The manager sees every swap and is not asked to approve it. `warnings` is for the person who was asked, before and after they agree: `rest` (with the hours) or `overlap` of their
own shifts, in the shape of the warnings of a slot. Never a refusal. For everybody else it is empty.
`day` is at most a year ahead. A worker cannot ask a person who is `busy`; a manager can ask one who works at the same time, and the person decides.

### `POST /shift/teams` and `POST /shift/plan`

```json team-body
{"name": "אבטחה", "place": {"type": "installation", "id": "*"}, "kinds": ["break_in", "doors", "cameras", "smoke_gas"], "manager_user_id": "u-lior",
 "backup_user_id": "u-lior", "take_minutes": null,
 "pattern": {"from_day": "2026-12-27", "days": [0, 1, 2, 3, 4, 5, 6], "rotate_days": 2,
             "parts": [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 3},
                       {"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 2},
                       {"key": "night", "name": "", "start": "23:00", "end": "07:00", "need": 1}],
             "order": ["u-david", "u-shay", "u-rotem", "u-omer", "u-noa", "u-yael", "u-oren", "u-tamar", "u-ido"]}}
```

`place.type`: `installation` or `building`. `kinds`: section 8. `days`: 0 is Sunday. `rotate_days`: 1, 2 or 7. `parts`: 1 to 6, `key` one of `morning`,
`evening`, `night`, `day` or `p1`..`p6`, each once; an empty `name` is the usual word in the reader's language. `order`: 1 to 200 places, a user at most
once; `null` is an open place. `take_minutes`: 1 to 60, null = the setting. `notify` (default true) tells the people. The answer (201) is the team, as `GET /shift/teams/{id}`.

`POST /shift/plan` takes `{"team_id": null, "pattern": {...}, "days": 14}` and answers:

```json plan
{"slots": [], "counts": [{"user_id": "u-david", "name": "דוד אזולאי", "shifts": 10, "reach": "app_whatsapp"}],
 "total": 42, "full": 42, "min_rest_hours": 16.0, "warnings": []}
```

Warnings (never a refusal): `far_ahead` (2.83; a slot more than 366 days ahead, for who can change it), `missing` (slot, how many), `rest` (person, slot, hours), `overlap` (a person in two slots at the same time), `not_reached` (a person no
alert reaches), `no_backup`. Each is `{"code", "user_id", "name", "team_id", "day", "part", "hours", "count"}`, the fields that do not apply are null.

### `GET /shift/teams/{team_id}`

```json team
{"id": "t-security", "name": "אבטחה", "place": {"type": "installation", "id": "*", "name": null}, "kinds": ["break_in", "doors"],
 "manager": {"user_id": "u-lior", "name": "ליאור חן", "me": true, "active": true, "unlinked": false},
 "backup": {"user_id": "u-lior", "name": "ליאור חן", "me": true, "active": true, "unlinked": false},
 "take_minutes": null, "take_minutes_effective": 5, "revision": 4, "manage": true, "administer": false,
 "pattern": {"from_day": "2026-12-27", "days": [0, 1, 2, 3, 4, 5, 6], "rotate_days": 2,
             "parts": [{"key": "morning", "name": "בוקר", "start": "07:00", "end": "15:00", "need": 3}],
             "order": [{"user_id": "u-david", "name": "דוד אזולאי", "me": false, "active": true, "unlinked": false}, null]},
 "next_pattern": null, "members": [{"user_id": "u-david", "name": "דוד אזולאי", "me": false, "active": true, "unlinked": false}], "covers": true}
```

`administer` is true for `shift.manage`: only then may the place, the kinds, the manager and the removal change, and only then may `take_minutes` become longer than the one in force (the team's own, else the setting), also by emptying it: a team manager shortens it, and does not
make a critical alert wait longer nor undo what an administrator shortened. `covers` is false when no member of the team is an active user here: such a team takes no alert, and the alerts of its
kinds go to whoever receives them without a team. `unlinked` of a person: section 11. `next_pattern` is a version that starts later.
`PUT` takes any of `name`, `place`, `kinds`, `manager_user_id`, `backup_user_id`, `take_minutes`, and always `revision`.
`PUT .../pattern` takes `{"revision", "pattern", "notify"}`; `from_day` is today or later, else 422.

### `GET` and `PUT /shift/teams/{team_id}/slots/{day}/{part}`

```json slot-detail
{"slot": {"team_id": "t-security", "day": "2027-01-01", "part": "morning", "part_name": "בוקר", "start": "07:00", "end": "15:00",
          "from": "2027-01-01T05:00:00Z", "to": "2027-01-01T13:00:00Z", "state": "future", "need": 3, "need_changed": false, "have": 2, "missing": 1,
          "version": "5b1f0c9a7e3d2468", "people": []},
 "manage": true,
 "can_join": [{"user_id": "u-david", "name": "דוד אזולאי", "state": "free", "rest_hours": 16.0, "backup": false, "reach": "app_whatsapp"},
              {"user_id": "u-noa", "name": "נועה פרידמן", "state": "no_rest", "rest_hours": 0.0, "backup": false, "reach": "app"}],
 "tells": true}
```

`tells`: whoever is added or taken out is told (the setting `tell_changes`, up to 31 days ahead). `state` of a candidate: `free`, `no_rest`, `busy` (works at the same time), `absent`. The order is: free first, the longest rest first. The members, the backup
and the manager are listed. `rest_hours` is null when there is no other slot within 7 days.
For a worker (`manage` false) `can_join` is filled only on the own slot, before it starts and while no request of theirs waits for it: whom they can ask to swap. It says less: `state` is `free`,
`no_rest` or `busy`, an absence reads as `busy`, `rest_hours` of a busy person is null, `reach` is always null and `backup` false. For everybody else it is empty.

```json slot-body
{"version": "5b1f0c9a7e3d2468", "people": ["u-shay", "u-ido", "u-david"], "need": 3, "apply": "once", "notify": true}
```

`people` is the whole list of the slot (it may be empty: the slot is then shown as missing). `apply: "once"` changes this slot. `apply: "onward"` also makes a new
version of the pattern from this day: `need` becomes the number of the part, a person who replaces another takes their place in the order (when
they already have a place, the two exchange), one who only leaves the slot leaves an open place, one who only joins fills an open place or a new one at the end.
The answer is the slot detail with `warnings`. A slot that ended is **409** `shift_slot_past`; a running one may be changed. A person who is not active, or stands twice, is 422.

### `GET /shift/people` and `GET /shift/people/{user_id}`

```json people
{"total": 1, "whatsapp_connected": 0, "teams": [{"id": "t-security", "name": "אבטחה"}],
 "people": [{"user_id": "u-tamar", "name": "תמר גל", "me": false, "active": true, "unlinked": false, "teams": ["t-security"], "roles": ["member"],
             "app": true, "whatsapp": "waiting", "whatsapp_masked": "····54", "reach": "app", "shifts_14_days": 8,
             "next": {"team_id": "t-security", "day": "2026-12-29", "part": "morning", "part_name": "בוקר", "start": "07:00", "end": "15:00",
                      "from": "2026-12-29T05:00:00Z", "to": "2026-12-29T13:00:00Z", "now": true},
             "absence": {"id": "a1", "from_day": "2026-12-31", "to_day": "2027-01-01", "reason": "vacation"},
             "manage": true, "can_call": true}]}
```

`whatsapp`: `connected`, `waiting` (a number, not confirmed by the person), `none` (no number), `off` (the channel is off in this installation).
`reach`: `app_whatsapp`, `app`, `whatsapp`, `none`. `app` is true when the person has a phone or a browser that receives notifications. The masked number (two digits)
is sent to a team manager only, and so is `absence.reason`; others read null. `app`, `whatsapp` and `reach` are sent to a manager of the person's team and to the person; others read null, and
`whatsapp_connected` is then null too. The days of an absence are sent to everybody who reads the team: without them nobody can arrange a swap. One person answers the same with `next_shifts` (up to 8) and `absences`.

`POST .../whatsapp` takes `{"phone": "050-555-0154"}`. A person who has no number gets it recorded in the directory of numbers the system already has, and is
asked to confirm in the app. When a number is already recorded, a body without `phone` asks again; another number is **409** `shift_phone_exists`
unless the caller holds `tickets.configure`: a team manager cannot redirect somebody's messages. The number is never in an answer, an audit row or a log.

`POST .../call` answers `{"tel": "+972505550154"}`; **409** `no_address` without a number. A team manager reads the number of the backup and of whoever has a shift in the plan of these weeks;
adding a stranger to the team opens nothing, and whoever is made a member is always told (`shift.team_joined`), also when nobody is told of the shifts. A holder of `shift.manage` there is not limited so.

### `POST /shift/absences` and `POST .../leave`

```json absence-body
{"user_id": "u-rotem", "from_day": "2026-12-31", "to_day": "2027-01-01", "reason": "vacation", "dry_run": true, "replacements": null, "notify": true}
```

```json absence
{"id": null, "saved": false,
 "slots": [{"team_id": "t-security", "team_name": "אבטחה", "day": "2026-12-31", "part": "morning", "part_name": "בוקר", "start": "07:00", "version": "77aa00bb11cc22dd",
            "suggested_user_id": "u-lior", "options": [{"user_id": "u-lior", "name": "ליאור חן", "state": "free", "rest_hours": null, "backup": true, "reach": "app_whatsapp"}]}],
 "warnings": [], "running": [], "tells": true, "told": 0}
```

`reason`: `vacation`, `sick`, `reserve`, `other`. The save sends `replacements`: `[{"team_id", "day", "part", "version", "user_id"}]`, one for every slot of the preview;
`user_id: null` leaves the slot missing. When the slots changed since the preview: 409 `shift_slot_changed`. The absence covers the slots that **start** on its days, in all the
person's teams; the caller manages every one of these teams, else 403. The suggestion is the free person with the fewest shifts in the two weeks, then the longest rest; the backup last.

`leave` takes `{"revision", "from_day", "mode", "replace_with", "replacements", "from_running", "dry_run", "notify"}` and answers the same shape. `mode`: `share` (the replacements for 14 days, and after
them the rotation runs without the place), `replace` (`replace_with` takes the place in the order), `empty` (the place stays open). The name stays in the history.
Whoever leaves today and works now stays to the end of the shift, with its alerts and tasks. The answer says so, in the preview and after the save: `running` is
`[{"slot": {"team_id", "day", "part"}, "to", "alone"}]`, `alone` when no other active person is in it. `from_running: true` takes them off that shift too (422 `from_running` when `from_day` is not today).
An absence covers the slots that begin on its days. One that runs now and began on its first day is in `slots`; a night that began on the day before is in `running`, and `from_running: true` takes the person
off it (422 when today is not inside the absence). `told`: how many people a message went to, new members included, also in the answers of `POST /shift/teams`, `PUT .../pattern` and `POST .../members`; `tells`: the setting.

A save that is refused (409, 422) writes nothing, also not the revision of the team.

### Events

```json event
{"id": "e1", "title": "נזילה מהתקרה ליד המעלית", "place": {"type": "floor", "id": "f-1", "name": "חניון, מפלס 1"}, "at": "2026-12-29T12:05:00Z",
 "team_id": "t-security", "day": "2026-12-29", "part": "morning", "handler": {"user_id": "u-noam", "name": "נועם ברק", "me": false, "active": true, "unlinked": false},
 "state": "open", "from_earlier_shift": false, "photo": false, "ticket_id": null, "revision": 1,
 "created_by": {"user_id": "u-shay", "name": "שי כרמל", "me": true, "active": true, "unlinked": false}, "created_at": "2026-12-29T12:06:00Z",
 "closed_by": null, "closed_at": null, "updated_by": null, "updated_at": null, "can_edit": true, "can_close": true}
```

```json event-body
{"title": "נזילה מהתקרה ליד המעלית", "place": {"type": "floor", "id": "f-1"}, "at": "2026-12-29T12:05:00Z", "team_id": "t-security", "handler_user_id": "u-noam", "state": "open", "client_request_id": "5f0c2a"}
```

`client_request_id` (optional, up to 64 characters): the same key from the same person answers the event recorded the first time, as it is now, and records nothing.

`title` up to 200 characters, cleaned like a handover note. `place` is null, a building or a floor. `at` is up to 72 hours back, never in the future. `team_id` may be left out when the person is
on shift in one team, or may record for one team only. An event belongs to the slot in which it happened. An open event moves to the next shift by itself: it stays in the list until it is closed, with `from_earlier_shift: true`.
A closed event stays as it was closed: to change it, open it again; only a team manager corrects it as it is (409 `shift_event_closed`, `can_edit` says so before). `updated_by` and `updated_at` are the
last change of what it says; the audit row names the handler before and after.
`PUT` takes `revision` and any of `title`, `place`, `at`, `handler_user_id`, `state`, `ticket_id`; another change meanwhile is 409 `shift_event_changed`.
An `at` or a `place` that did not change is not judged again, so an old event, or one at a place that was removed, can still be edited and closed. The minute of the stored time counts as unchanged.
The photo takes `?revision=` (optional, the same 409) and raises the revision.
A ticket is opened by the existing `POST /tickets` with its own rights, and its id is then put on the event; the person must be able to see that ticket. With the
tickets module off, `ticket_id` is refused and always null in answers. This event is a worker's record; it is not the "live event" of an alarm (`/incidents`).

### `GET` and `POST /shift/end`

```json end
{"zone": "Asia/Jerusalem", "from": "2026-12-29T05:00:00Z", "source": "last_handover", "default_hours": 12, "previous_id": "h1", "items": ["תאורת הכניסה כבויה"],
 "events": [{"id": "e1", "title": "נזילה מהתקרה ליד המעלית", "place_name": "חניון, מפלס 1", "at": "2026-12-29T12:05:00Z", "revision": 1, "ticket_id": null, "from_earlier_shift": false, "can_close": true}],
 "next_people": ["אורן דקל", "נועה פרידמן"], "site": true, "team": {"id": "t-security", "name": "אבטחה"},
 "slot": {"day": "2026-12-29", "part": "morning", "part_name": "בוקר", "start": "07:00", "end": "15:00", "over": false}, "teams": [{"id": "t-security", "name": "אבטחה"}]}
```

There are two handovers, decided on 2026-12-25:

- **Of the team** (`shift_team_handovers`): whoever is in a slot that runs now ends the shift of their own team, from the phone, with no right to the summary of the site. It holds their words and the events that
  stay open. Whoever reads the team reads them in `GET /shift/now` (`teams[].handovers`, newest first, up to 72 hours back); nobody else does. It is every handover of the
  last two slots that were ended: two people may end one shift, and one who ends early with no words hides nothing. It works also while `reports.shift.enabled` is off.
- **Of the site**, as before the area: only with `reports.shift` at the installation and while the summary is on. `site` in the form says that it will be written.

Without `team_id` it is the shift the person is on. A person with the right to the site who is on no shift writes the handover of the site only, as before (`team: null`); with `team_id` a manager ends the
shift of that team. For a person without the right to the site `items` is empty, `previous_id` is null, `from` is the beginning of the slot (`source: shift`), and a body with `items`, `closed` or `previous_id` is 422:
nothing of the handovers of the site is read, and nothing can be guessed. A person who holds both writes both with the same words; the items of the site never go to the team.

`end_by` (settings): `on_shift` = everybody who is on the shift, `manager` = the manager of the team, `shift.manage` in its place, and who holds the right to the site.

For 60 minutes after the end of a slot (a constant, no setting) whoever was in it may still hand it over, while nobody did. It is only the handover: no alert, no event and no other right of the shift comes with it
(`can_close` of an event says what may be closed; a `closed_events` without the right is 403). `slot` in the form is the shift that ends, `over` when its hour has passed. `POST` takes it back as `slot: {"day", "part"}` with `team_id`,
so the next shift is never ended in its place: 409 `shift_already_ended` when somebody handed it over, 409 `shift_not_running` when it is too late. Known limit: a person who also left the team that day has no hour after it. Ending takes nobody off the shift: the alerts go to the people of the plan until its hour, and an alert that somebody holds goes on as in section 8. Audit: `shift.end` with the team,
the slot and counts, never the words. One person writes at most one a minute (`shift_handover_too_soon`).

`POST` takes `team_id`, the body of `POST /shift-handovers` and `closed_events`: `[{"id", "revision"}]`. In one transaction the named events are closed, the handover is written by the
existing service with its existing rules and errors, and the events that stay open are kept with it. The answer is the existing handover detail (`handover`, null when only the team's was written), `team_handover` and `events`.
`POST /shift-handovers` keeps working and knows nothing about events. The handover stays one chain for the installation, as today, and not one for each team.

## 8. An alert to the whole shift

### Which alerts

A team chooses `kinds`. Each kind is a fixed group of the existing notification sources:

| kind | sources |
| --- | --- |
| `break_in` | `alarm.*`, `incident.opened` |
| `doors` | `opening.left_open`, `door.*` except `door.ring`, simulations and drills |
| `cameras` | `camera.*`, `rule.alert`, `recording.proof` |
| `smoke_gas` | `sensor.smoke`, `sensor.gas`, `sensor.co` |
| `leaks` | `sensor.leak`, `water.leak`, `water.abnormal` |
| `elevators` | `elevator.*` |
| `generator` | `generator.*` |
| `temperature` | `temperature.*` |
| `recorders` | `nvr.*`, `recorder.*` |
| `devices` | `device.*`, `water.offline`, `meters.*` |

By default only `critical` alerts go through a shift. The setting `alerts.severities` adds the severity `alert`; `info` always behaves as today. A source the administrator switched off stays off.
A team of a building gets the alerts whose place is in that building. When no team of that building takes the kind, or the place is unknown, the teams of the
installation get it. Several teams of the same level get it together, and there is still one person who takes it. What no team receives goes to whoever receives it today.

### Who is told, and when

These are the steps of an installation that changed nothing. "The steps as they are set", below, says what can be changed.

1. At once: everybody on the running shift, in the app and on a confirmed WhatsApp. The quiet hours of the installation do not hold it: these people are working.
   Those who receive this alert today see it in the app without a sound, unless the alert (or the alert rule) is marked in `alerts.ring_everyone`: then they are woken as today, beside the shift, and nobody gets it twice.
2. Nobody took it within `take_minutes` (5): the backup is told, and the alert stays with everybody.
3. Nobody took it within twice `take_minutes` (10): the alert managers. Both times count from the beginning of the alert, not from the step before.

A step with nobody who can be reached is skipped at once: an empty slot, everybody disabled, nobody with a working channel, nobody whose rights let them see the
subject, or a sending that failed for the whole shift (read from the delivery log as soon as the last attempt has failed). When the shift and the backup are both skipped, the alert is sent as if no team had taken the kind. An alert is never left without a recipient.

When a step fails three times in a row (30 seconds) because of an error in this rule, the alert goes back to the ordinary way: everybody it wakes without a team is woken, and the ordinary escalation goes on.
A message that was dropped because the server was down for more than an hour is sent again at the next step.

### When somebody holds it

- Who may stop the steps: the people who were told, the running shift, the backup and the manager of the team, the alert managers, and whoever the alert really woke. An acknowledge of
  anybody else, also from a wall screen, marks the alert as read for them and the steps go on: they were not woken, so nobody may count on them.
- `pass` rings at the new person like a step of the shift, also in the quiet hours. A person whom no channel reaches is not in `pass_to`. The new person has `take_minutes` to open it (`open_by`): reading it in
  the inbox or pressing "take" (`already_mine`). Otherwise, or when the sending failed, the steps begin again from the shift.
- The holder is disabled, or is no longer in the plan of the shift on which they were told (replaced, absent, out of the team), and is not the backup or a manager: the steps begin again.
- The shift of the holder ended and the alert is not done: the people of the running shift are told once. When nobody of that shift can be
  reached, or no message to them left (one that still waits after `take_minutes` counts as not left), the backup is told, and after the backup, in the same way, the managers. Whoever was told, and the running shift, may take it over (`can_take`, outcome
  `taken`). A backup or a manager who holds it has no shift that ends.
- A message about an alert that somebody holds is checked before every attempt like any other (ended, account, rights, consent, number); only the condition that nobody took it is left out. WhatsApp calls it an update.
- The severity rose: the holder and the whole running shift are told again. When the holder is gone, or it was already done, the steps begin again. Known limit: here a connected
  channel counts, not whether the message arrived; the sending itself is tried again like any other.

### When a team begins to change who is woken

The upgrade changes nobody's alerts. The rule starts only when a team exists, has a pattern that is in force, and only for the kinds and the place of that team. Before saving, the
screen says by name who will stop being woken; an alert marked in `alerts.ring_everyone` keeps them as today.

`POST /shift/alerts/impact` (whoever may create or administer the team) takes `{"team_id": null, "place": {...}, "kinds": [...], "people": [...]}`, `people` being the user ids of the order:

```json impact
{"severities": "critical", "marked": [{"key": "door.emergency.started", "name": "פתיחת חירום", "kind": "doors", "rule": false}], "total": 1,
 "stop": [{"user_id": "u-dana", "name": "דנה פרץ", "me": false, "active": true, "unlinked": false, "kinds": ["doors"]}],
 "start": [{"user_id": "u-shay", "name": "שי כרמל", "me": false, "active": true, "unlinked": false, "kinds": ["doors"]}],
 "unseen": [{"user_id": "u-ido", "name": "עידו רז", "me": false, "active": true, "unlinked": false, "kinds": ["break_in"]}]}
```

`start`: a person of the team who is not woken by these alerts today and will be, while on shift. `stop`: receives these alerts with a sound today, and will only find them in the inbox. `kinds` holds only the kinds in which at least one alert that wakes this person today is not marked. `unseen`: people of the team whose rights do not let them see alerts of a kind they are
to receive, so these never reach them.

The people are read when the alert begins. While nobody took it, whoever comes on duty - the next shift, or a replacement in the middle - hears of it within ten seconds, once in a shift, also after the last step.
Many at once are put together, person by person:

- A safety alert nobody took always rings by itself: a critical one of the category `safety` (smoke, gas, carbon monoxide, a water leak, an alarm), `water.leak`, `elevator.fire_service`,
  `door.emergency.*`, and a live event (`incident.opened`). An alert rule the installation made itself is not one, whatever its category.
  An alert that opened a live event by itself (today: an alarm panel) and that event are one message, `shift.event_waiting`, with both in it. An event a person opened, or whose alert ended, rings by itself.
  Only when more than three of one kind wait in one building they are one message, `shift.safety_waiting`, with the kind, the count and the place.
- Of the other critical alerts nobody took, the three that wait longest ring one by one.
- The rest - more critical ones, those that are not critical, those in the care of somebody whose shift ended - is one message, `shift.alerts_waiting`: "30 open alerts from the previous shift, 27 of them
  critical". The counts are of all that wait for this person. The rules behind the critical
  ones that do not ring by themselves are named, up to three and then a count. A single one that remains rings for itself.

These messages ring like an alert of the shift (the app and a confirmed WhatsApp, no quiet hours) and lead to the shift page. They count as told: the person is `sent` in `people` of each alert, and nobody
further is called because of them. When the administrator switches such a message off, each alert rings. The names and places in them are those the person may see at that moment; a message that was sent stays with that person also when their
rights are narrowed later. On WhatsApp only the title and the place are sent, so the count and the kind are in the title.

### The steps as they are set

From the mockup the owner approved (escalation), decided by the lead on 2026-12-25. Always three steps; the first is at once; `after` counts from the beginning of the alert and rises from step to step
(second 1 to 60, third up to 120), else 422 `steps.after`. `to`: `shift`, `backup`, `managers` (the alert managers, or the people the escalation settings name), `users` (1 to 50 chosen people, who are told also when an earlier step told them).
The same `to` twice is 422 `steps.to`, except `users`.

```json steps
{"zone": "Asia/Jerusalem", "at": "2026-12-29T12:02:00Z", "escalate": true, "severities": "critical", "revision": 3, "ranges": {"second": [1, 60], "third": [2, 120]},
 "steps": [{"after": 0, "to": "shift", "users": []}, {"after": 5, "to": "backup", "users": []},
           {"after": 10, "to": "users", "users": [{"user_id": "u-dana", "name": "דנה פרץ", "me": false, "active": true, "unlinked": false}]}],
 "now": [{"team": {"id": "t-security", "name": "אבטחה"}, "covers": true, "everyone": false, "steps": [
   {"to": "shift", "after": 0, "at": "2026-12-29T12:02:00Z", "skipped": true, "off": false, "people": []},
   {"to": "backup", "after": 0, "at": "2026-12-29T12:02:00Z", "skipped": false, "off": false, "people": [{"user_id": "u-lior", "name": "ליאור חן", "me": false, "active": true, "unlinked": false, "reach": "app"}]},
   {"to": "users", "after": 10, "at": "2026-12-29T12:12:00Z", "skipped": false, "off": false, "people": [{"user_id": "u-dana", "name": "דנה פרץ", "me": false, "active": true, "unlinked": false, "reach": "app_whatsapp"}]}]}]}
```

```json steps-body
{"revision": 3, "escalate": true, "severities": "critical", "steps": [{"after": 0, "to": "shift"}, {"after": 5, "to": "backup"}, {"after": 10, "to": "users", "users": ["u-dana"]}]}
```

- `now` is what happens to an alert that begins at this moment, team by team: a step that reaches nobody is `skipped` and the next one comes at its time (`after`, `at` are the real ones). `everyone`: nobody of the first two can be
  reached, so whoever is woken without a team is woken at once. Whether a person may see one certain alert is not known here.
- `escalate` off: only the first people who can be reached are told (`off` on the second step then, and on the third always). An alert is still never left without a recipient.
- A team with its own `take_minutes` has its second step then. A shorter time brings the third nearer in the same proportion (5 and 10 with a team time of 2: 2 and 4). A longer one never puts the third
  off: it keeps the time of the installation (2 and 20 with a team time of 10: 10 and 20), and comes first when the team's time is longer than that too (30: the third step at 20, the backup at 30).
  The managers then get their usual reminder from 20 on, and when nobody of the shift can be reached the backup is called at once together with them.
  `now[].steps` are therefore in the order of their time; read `to`, not the place in the list.
- An alert that began goes on with the steps it began with. Taking it stops them. After the last step the existing escalation repeats only when that step is `managers`.
- The page stands beside the escalation settings, so the right is theirs: whoever holds `notify.manage` at the installation, without any right of the shift area, may also switch the later
  steps off or leave the managers out of them. The change is written to the audit log. Those settings go on to serve the alerts that no team takes.

```json alert
{"notification_id": "n1", "title": "דלת נשארה פתוחה", "place_name": "חניון, מפלס 1", "severity": "critical", "kind": "doors", "first_at": "2026-12-29T12:02:00Z", "link": "#/devices",
 "state": "waiting", "teams": [{"id": "t-security", "name": "אבטחה"}],
 "people": [{"user_id": "u-shay", "name": "שי כרמל", "me": true, "active": true, "unlinked": false, "step": "shift", "status": "read", "at": "2026-12-29T12:02:40Z"},
            {"user_id": "u-tamar", "name": "תמר גל", "me": false, "active": true, "unlinked": false, "step": "shift", "status": "sent", "at": "2026-12-29T12:02:01Z"}],
 "taken_by": null, "taken_at": null, "next_step": {"step": "backup", "at": "2026-12-29T12:07:00Z", "names": ["ליאור חן"]}, "backup_told_at": null,
 "done_by": null, "done_at": null, "can_take": true, "open_by": null, "can_pass": false, "can_done": false, "pass_to": []}
```

`state`: `waiting`, `taken`, `done`, `ended` (the condition ended by itself). `status` of a person: `sent`, `read`, `taken`, `not_reached`.

### Two people take it in the same moment

`POST .../take` has no body. The taking is one statement inside the write transaction, `UPDATE shift_alerts SET taken_by = ?, taken_at = ? WHERE notification_id = ? AND taken_by IS NULL`,
and the number of changed rows decides. Exactly one person gets `taken`:

```json take
{"outcome": "taken", "alert": null}
```

`outcome`: `taken` (you hold it), `already_mine` (a second press, or a retry after a lost answer: nothing is written twice), `taken_by_other` (somebody was first: the alert in the
answer says who and when), `closed` (it is done or it ended). All four are **200**, because the screen shows the alert in every case; only `taken` and `already_mine` mean the caller holds
it. `alert` is always filled by the server in this answer. One audit row `shift.alert.take` is written, for the one who got it.

Taking stops the next steps and marks the notification acknowledged. The acknowledge button that phones already show, and `POST /notifications/{id}/ack`, take the
alert as well when it belongs to a shift, with the same rule. For such an alert acknowledging does not close it: it is closed by `done`, or when the condition ends.
The others get a quiet update in the app ("in the care of ..."), without a sound and without WhatsApp.

`pass` takes `{"to_user_id"}`: one of `pass_to` (the people on now and the backup who can see the alert). The new person is told; the change is one conditional update as well, so
a pass and a done at the same moment cannot both succeed (409 `shift_alert_changed`). `done` takes no body.

## 9. Settings

One row `shift.settings` in `settings`, read and written through `/shift/settings` only.

```json settings
{"enabled": true, "events": {"record": {"on_shift": true, "manager": true, "backup": false, "members": false},
                              "close": {"on_shift": true, "manager": true, "backup": false, "members": false}},
 "end_by": "on_shift",
 "rest": {"warn": true, "hours": 11}, "alerts": {"escalate": true, "severities": "critical", "ring_everyone": [],
   "steps": [{"after": 0, "to": "shift", "users": []}, {"after": 5, "to": "backup", "users": []}, {"after": 10, "to": "managers", "users": []}]}, "tell_changes": true, "tasks": {"tell_nobody": true, "remind_workers": true}, "swaps": {"max_open": 10}, "revision": 1,
 "ranges": {"rest_hours": [1, 24], "take_minutes": [1, 60], "step_minutes": [1, 120], "swaps_open": [1, 100]}, "short_rest_next_14_days": 0,
 "alert_choices": [{"key": "door.relock_unconfirmed", "name": "חלון פתיחה: חזרה למצב רגיל לא אושרה", "kind": "doors", "severity": "critical", "rule": false, "on": false},
                   {"key": "rule:r1", "name": "תנועה בלילה בחניון", "kind": "cameras", "severity": null, "rule": true, "on": false}]}
```

| key | default | meaning |
| --- | --- | --- |
| `enabled` | true | teams, the board and events. Off: these three are hidden, and alerts behave as if there were no teams. The summary of a shift, its handover and their history stay for whoever holds `reports.shift`, as before 2.82: turning the area off takes away nothing that was there before it |
| `events.record.*`, `events.close.*` | on_shift and manager | who records and who closes. A holder of `shift.manage` always may |
| `end_by` | `on_shift` | who ends the shift of a team: everybody who is on it, or `manager` = only the team manager and who is authorised |
| `rest.warn`, `rest.hours` | true, 11 | the warning. 11 is a proposal of the product and was not checked against the law |
| `alerts.escalate`, `alerts.steps` | on; 0 shift, 5 backup, 10 managers | the steps, changed through `/shift/alerts/steps` only; a team can have its own time until the second step |
| `alerts.severities` | `critical` | `critical` = only critical alerts go through the shift; `alert` = alert and critical |
| `alerts.ring_everyone` | `[]` | single alerts, by key, that go on waking everybody they wake today, beside the shift: a notification source, or `rule:<id>` for one alert rule |
| `tell_changes` | true | tells people that they were added to or taken out of a slot |
| `tasks.tell_nobody` | true | tells the team manager that nobody will be on shift at the hour of a maintenance task of the team (section 9.1) |
| `tasks.remind_workers` | true | 2.83: a worker on the shift without a right to the maintenance hears the reminders of the tasks of the own team, while the reminders of the maintenance are on (`SHIFT-FOLLOWUPS-2830.md`) |
| `swaps.max_open` | 10 | 2.83: so many requests to swap that one worker asked for can wait for an answer at the same time, in all their teams (`SHIFT-FOLLOWUPS-2830.md`) |

`short_rest_next_14_days` is read only. `PUT` takes a partial body with `revision`. The end of shift, the length of a shift in the summary and the history keep their page and their routes (`/shift-handovers/settings`, `/shift-handovers/delivery`).

### 9.1 Nobody on shift for a maintenance task (SHIFT-TASK-NOBODY-2820)

Owner, 2026-12-25: the team manager is told, also without a right to the maintenance, only about the tasks of the own team, and it can be switched off.
`services/shifts/unmanned.py`, once a minute; source `shift.task_nobody`, severity alert, to the manager of the team only.

- When: from a day before the hour of the task, and up to an hour after it, when nobody was there at that hour
  (somebody fell ill just then); a shift that was there and did not do the task is not "nobody". A task without an hour: today or tomorrow, when
  nobody of the team works on that day at all. A task that was late before anybody was told says nothing, so an upgrade does not speak of old tasks.
- Once for a task, its hour and the manager. It ends by itself when somebody is put there, when the task is done, begun, paused, moved, deleted or given
  to somebody else, when the manager is replaced (the new one is told), and when the team, the area, the maintenance or the setting is off. While the task is
  late and still nobody is there it stays open. When the place is empty again it is told again.
- What it says: the name of the task, the day and the hour, the team. It leads to the board on that week (`#/shift/board?from=`), never to the maintenance,
  and gives no right there. A manager the maintenance was denied to on purpose is not told, as on the page of the shift.
- It does not depend on `maintenance.reminders_enabled`: it speaks of the shift, not of the task being due. A manager who may see the maintenance and has the
  reminders on hears both, each once.
- Since 2.83 the people of the shift who have no right to the maintenance hear the reminders too (`tasks.remind_workers`, `SHIFT-FOLLOWUPS-2830.md`).

## 10. Errors

The usual envelope. New codes: `shift_swap_limit` (2.83), `shift_slot_changed`, `shift_team_changed`, `shift_event_changed`, `shift_event_closed`, `shift_alert_changed`, `shift_slot_past`, `shift_phone_exists`, `shift_whatsapp_off` (the tickets module, which carries the WhatsApp, was never switched on), `shift_not_running`, `shift_already_ended`, `shift_swap_closed` (all 409: somebody
answered, it was withdrawn, or the slot changed or started), `shift_name_taken` (409). Existing codes: `not_found` 404, `validation` 422 with `fields`, `settings_conflict` 412, `no_address` 409.

## 11. Storage and audit

Migration `0270_shift_roster.sql`, new tables only:

| Table | A row is |
| --- | --- |
| `shift_teams` | a team: name, place, kinds, manager, backup, take minutes, revision, closed_at |
| `shift_members` | a person in a team, with the name kept for the history, joined and left |
| `shift_patterns` | one version of hours, numbers, days and order, from a day; unique (team, from_day) |
| `shift_slots` | a number that was changed for one slot |
| `shift_slot_people` | a person added to or taken out of one slot: why, by whom; unique (team, day, part, user) |
| `shift_absences` | a person's absence, from day to day |
| `shift_swaps` | a request to swap and its answer; one waiting request for a person in a slot |
| `shift_events` | a recorded event |
| `shift_handover_events` | the open events that were handed over with a handover |
| `shift_team_handovers` | the end of a team's shift: who, when, the words for the next shift |

Migration `0271_shift_alerts.sql`: `shift_alerts` (one row for a notification: teams, steps, who took, passed and finished) and `shift_alert_people` (who was told, at which step, by which channel).
Both migrations are additive, and an older version never reads these tables. The rule for the version as a whole is the stricter one and it holds here too: going back to 2.81 or older is
done only by restoring the backup that was made before the update.

**The project archive** carries the plan: `shift_teams`, `shift_members`, `shift_patterns`, `shift_slots`, `shift_slot_people`, `shift_absences`, `shift_swaps`, and the settings row. It does not carry
what happened: events and their photos, `shift_handover_events`, `shift_team_handovers`, `shift_alerts` and `shift_alert_people` stay where they happened, as the handovers and their signatures always did. The format of the archive did
not change (`services/shifts/backup_lists.py`).

- The kind of an absence never leaves the installation. A restore keeps the kind of an absence it still knows; any other comes back as `other`. The note of a swap is free text
  and is treated the same way; one that is not known here comes back empty.
- An archive from before the area, or without these tables, leaves the teams and the settings of the area as they are.
- A person of the archive who has no account here keeps their place and the name they had, with `unlinked: true`. Nobody is ever put in their place by itself, not even a person with the same name; a manager does
  it (`leave` with `replace`, or another manager or backup). The same account that arrives later is linked again by itself, because the id is the same.
- The answer of the restore has `shifts`: `{"teams", "unlinked": [{"team_id", "team_name", "name", "role"}], "uncovered": [{"id", "name"}], "left_out": [name]}`. The manager of a team with missing people, if they
  are here, gets the notice `shift.people_missing`; the audit row is `shift.restore`.
- A team without an active member covers nothing (`covers: false`, `uncovered`), so a restore on another computer never silences an alert.
- A merge adds whole teams that are not here. Nothing is added to a team that is here, and a team whose name an open team here has stays out and is named in `left_out`.
- An archive is unsigned: a damaged row is left out and counted in `skipped_unsafe`.

Closed events, handovers of teams, swaps and past slots are kept as long as the handovers (`keep_days`, 365 days by default) and removed by the existing housekeeping.

The rows of the settings and of a team hold the old and the new value; the marks of `ring_everyone` as `ring_added` and `ring_removed`; the rows of a swap name both people and who asked.
Audit rows hold ids, days and counts, never a phone number, the reason of an absence or the text of an event:
`shift.team.create`, `shift.team.update`, `shift.team.close`, `shift.pattern.update`, `shift.member.add`, `shift.member.leave`, `shift.slot.update`, `shift.absence.create`, `shift.absence.cancel`,
`shift.swap.request`, `shift.swap.answer`, `shift.swap.cancel`, `shift.event.create`, `shift.event.update`, `shift.event.close`, `shift.event.reopen`, `shift.event.photo`, `shift.phone.view`,
`shift.whatsapp.request`, `shift.settings.update`, `shift.alert.take`, `shift.alert.pass`, `shift.alert.done`, `shift.alert.step`, `shift.alert.take_over`, `shift.alert.release`, `shift.restore`. The end of a shift is `shift.end`; the handover of the site keeps `shift.handover.create`.

New notification sources, each to the person it concerns only, in the app and on WhatsApp when the administrator turned WhatsApp on for that source: `shift.assigned`, `shift.changed`,
`shift.swap_asked`, `shift.swap_agreed`, `shift.swap_declined`, `shift.alert_passed`, `shift.whatsapp_asked` (never by WhatsApp), `shift.team_joined`, `shift.swap_for_you` (a manager asked for a swap of your shift), `shift.people_missing` (to a team manager), `shift.alerts_waiting`, `shift.safety_waiting` and `shift.event_waiting` (many open alerts when a shift begins).

## 12. For the screens

- The three pages have `needs: []` in the catalogue: a member of a team has no role. `GET /shift/access` alone decides whether the area is shown, and the server judges every route.
- Pages: `#/shift/now` (also `#/live/shift`, the old address), `#/shift/board`, `#/shift/team`. The settings page keeps `#/system/security/shift`. They are in `page_catalogue.json` with the area `shift`,
  and the frontend's own list (`page-access/model.ts`, `shell/nav.ts`) must name the same pages: a frontend unit test compares them.
- The wire types come from `scripts/gen_wire_types.py`, families `shift-roster` and `shift-alert`.
- Every person in an answer is `{user_id, name, me, active, unlinked}`. Draw initials from `name`. Never build a number from `whatsapp_masked`.
- After any 409, read again and keep what the person typed.
- On the socket (`/me/ws`) the existing `notification` and `notification_state` frames announce an alert that was taken or done; read `/shift/alerts` again on them.

- A page choice (2.77) saved before this version that closed the old page closes the board and the team as well, until a choice that knows them is saved. This holds for a choice of a person and of
  a role, in the mode "all but"; in the mode "only", the board and the team stay closed because nobody opened them. `GET /access/page-access/...` lists them in `closed` and still in `new_pages`.
  An upgrade therefore opens nothing that was closed.

Corrections since the first commit:

- 2026-12-24, by the lead: `alerts.severities` is `critical` by default (the plan the owner approved, question 3). The backup and the managers are told 5 and 10 minutes after the beginning of the alert.
  A sending that failed for the whole shift moves on at once. New route `POST /shift/alerts/impact`: the screen names who will stop being woken before a team is saved.
- 2026-12-24, asked by the screens: the body of `POST /shift/swaps` with `note`; `start` in the impact answer; the pages have no `needs`; who sees the area through `reports.shift` alone.
- 2026-12-24, found while building: in a rotation with several people in one part, the next person of `order` follows the one before, so the first day does not place the first three of the list
  together. A single long duty runs down the list. Draw the board, never `order`, to show who works.
- 2026-12-24, one-slot changes: a new pattern (`PUT .../pattern`) clears the one-slot changes and closes the waiting swaps from its first day on. An onward change, adding people and a person who leaves
  keep every slot that somebody had already changed by hand as it is, and stop where a later version that was already saved begins. `PUT .../pattern` cannot start today when a shift of today has already begun (422
  `pattern.from_day`): that shift would vanish from the history.
- 2026-12-25, the backup of the project, decided by the lead: the plan is in the archive (section 11). Until then no shift table was.
- 2026-12-25, after the review of the steps: the third step never waits longer than the installation set it, whatever the time of a team; a shift that comes on to many open alerts hears every
  safety alert, up to three other critical ones and one message. New column `shift_alert_people.via` in 0271: a database that ran an earlier text of 0270 or 0271 (a pilot build of a branch) has to be made again.
- 2026-12-25, second review: a message about a held alert really leaves on WhatsApp and on a retry; the end of a shift goes on to the backup and the managers when no message left; the note of a swap is not archived.
- 2026-12-24, notices: `shift.swap_answered` is two sources, `shift.swap_agreed` and `shift.swap_declined`.
- 2026-12-24, shapes the screens asked for: `GET /shift/users` is `{"total", "users": [{person, "reach"}]}`, `total` counts everybody who fits and the list holds the first 50. `GET /shift/places` is
  `{"places": [{"type", "id", "name", "team"}]}`; `team` is true where the reader may put a team; the installation is listed only then, and is not a place of an event. `POST .../members` takes
  `{"revision", "user_ids", "in_order"}` and answers the team; the people get a place from tomorrow on. `GET /shift/events` and `GET /shift/alerts` are `{"items": [...]}`; `before` is the id of the last item.
  `pass`, `done` and the photo answer the alert or the event itself. `DELETE` answers `{"ok": true}`. `POST /shift/end` answers `{"zone", "handover", "events"}`. `dry_run` answers 200, a saved absence 201.
- 2026-12-24, the owner's answer (question 1): who receives critical alerts today and is not on shift sees them in the app without a sound, unless that person is the backup or an alert manager and nobody
  took the alert. That is the default. New: single alerts, or single alert rules, can be marked to go on waking everybody, off by default.
  - The field is `alerts.ring_everyone`, a list of keys, in `GET` and `PUT /shift/settings` (`system.configure`). A key is a notification source, or `rule:<id>` for one alert rule. `PUT` replaces the whole
    list; an unknown key is 422 with the field `alerts.ring_everyone`.
  - `alert_choices` in the settings answer is what can be marked: `key`, `name`, `kind`, `severity` (null for a rule), `rule`, `on`. An alert that is switched off is not listed.
  - `marked` in the impact answer: the marked alerts of the asked kinds that can reach a shift by `severities`; the count is its length. The mark is for the alert, not for a place, so the place does not change the list.
    `stop` names a person only for the kinds in which something really stops; a person whose alerts are all marked is not in it.
  - The switch for the whole site, `alerts.others`, is gone, also from the impact answer.
- 2026-12-24, "planned for the shift" (in the approved mockup): the field `planned` of `GET /shift/now`. Its source is the maintenance module: rounds and preventive tasks that are due from the day the shift
  began until today, a round that began and is not finished, and what was finished since the shift began. The shift is the reader's own; for a person who is not on, the earliest that runs, one day back at
  most. Only tasks the reader sees by `maintenance.view`; `available` false (the module is off, or no right) = no card. `can_add` = `maintenance.manage`; the button "task" and the row's action open
  the maintenance page (`link`), which has its own rights. A task that is overdue from before the shift is not listed.
  Two things of the mockup have no source today and are not sent: the hour a task is planned for (the module keeps a date only), and "whoever is on shift" as the person responsible.
- 2026-12-24, SHIFT-MAINTENANCE-2820: the maintenance now keeps an optional hour and an optional team for a round and a preventive task, so `planned` sends them. New fields of an item: `time`, `overdue`,
  `team`, `unassigned`, `steps`; `link` may be null. A person on the running shift of a team, and the team's manager, also see the tasks of that team without `maintenance.view`, and
  `available` is then true while there are such tasks. By the owner's decision of the same day the person on the shift also does them (`by_shift`), through four new routes under `/shift/tasks` and `/shift/runs`. A task of a team that is overdue from before the shift is listed. See `SHIFT-MAINTENANCE-2820.md`.
- 2026-12-25, after the security review of the server: section 8 "When somebody holds it", `open_by`, taking over, who may acknowledge; everybody of overlapping parts is on the shift (`also`); a longer
  `take_minutes` needs `shift.manage`; a stranger's number; closed events and `updated_by`; `asked_by` in a swap; more in the audit rows. Known and left as it is: a manager who plans a person sees that
  they are busy in another team at that time (the warning the owner approved), without the team; the impact screen names people of the whole installation to a manager of one building.
- 2026-12-25, decided by the lead from the approved mockup: whoever is on the shift ends it from the phone, also without `reports.shift` and with the summary off. A handover of the team
  (`shift_team_handovers`, `services/shifts/ends.py`) beside the handover of the site; the setting `end_by`; `can_end` and `handovers` in `GET /shift/now`; `team_id`, `site`, `team`, `teams` in the form and
  `team_handover` in the answer; `shift_not_running`; the audit row `shift.end`.
- 2026-12-25, after the second review of the server, decided by the lead: the hour after a shift, only to hand it over, with `slot`; the steps of an alert with their own minutes and people
  (`/shift/alerts/steps`, `alerts.take_minutes` is gone from the settings); a holder who was replaced in the middle gives the alert back; whoever comes on duty hears of what nobody took; `running` and
  `from_running` in an absence; `told` and `tells`; a team manager does not lengthen `take_minutes`.
- 2026-12-25, after the review of the screens, decided by the lead: `can_join` for a worker on the own slot; `warnings` in a swap; the waiting requests beyond the week shown, also in `waiting_swaps`;
  `can_record` of a team; open events first in `GET /shift/now`; `client_request_id` of an event; `revision` with a photo; an unchanged `at` or `place` is not judged again; `app`, `whatsapp` and
  `reach` of a colleague are null for a worker; a swap is at most a year ahead. The messages
  `shift.swap_asked` and `shift.swap_for_you` open `#/shift/board?view=changes&from=<the Sunday of the week>`, `shift.whatsapp_asked` opens `#/system/notifications`.
