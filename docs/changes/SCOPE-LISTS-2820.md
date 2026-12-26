# SCOPE-LISTS-2820 - lists, counts and open pages follow one scope

Status: code and tests written; server only, no migration, no change of the wire types.

## 1. Investigation cases

One rule (`services/case_scope.py`) decides which items of a case a person sees, and the list, its counts, the case page, the evidence ZIP and
every route under a case use it.

| Case | Shown to |
|---|---|
| all its cameras are the reader's | the reader, with every item |
| one item in reach, one not | the reader; the page shows the item in reach, the counts are of what is shown, `hidden_items` says how many are not |
| no item in reach (a note does not count) | the owner of the case, and readers whose cameras include one of its items |
| without items, or notes only | every reader of cases, as before |
| imported items, or a camera that was removed | readers of the whole installation, also when single cameras are taken away from them |

- A case that is not in the reader's list answers like a case that does not exist (404) on every route; the action log keeps the refusal
  (`case.read`, `case_out_of_scope`).
- `limit` counts the cases that are shown, so a page is full while there are more of them.
- Rights to change a case are as they were: editing, closing and deleting need every item of it.
- A link to evidence is withdrawn by somebody who sees its case: its maker while the case is in reach, or a reader of the whole installation
  with `cases.share`.

## 2. The alarm's own rows

A panel and a zone's bypass control are shown to holders of `alarm.view` where the entity is placed. The rule is
`services/ha_scope.alarm_hidden`, and every place that lists devices, marks or events asks it. A zone's sensor stays a device like any other.

| Place | With `alarm.view` | Without it |
|---|---|---|
| devices area, catalogue and its chips, one entity, search, push socket | shown | not listed, not counted |
| the map, the list of its marks, its history | the state alone | no mark and no line about it |
| the preview of a plan version | listed | not named; the counts stay those of the whole floor, publishing moves every mark |
| the structure of the floor (editor, exports, package) | the body with its link | the body where it stands, without the link; a save keeps the link |
| placing, moving or removing a mark | as before | as for an item that does not exist |
| the events centre (list, windows, facets, day of a camera, one event and its surroundings, push), alerts of local rules and their notifications | shown | not listed, not counted |
| a map element on a service request | its name and place | the general word |

- On the map (the live one, the list of its marks, its history and an exported plan), with `alarm.view`: the state alone. Nothing is operated from there, and the
  card leads to the alarm page only for whoever may arm, disarm or bypass.
- Without `alarm.view`: nothing. There is no mark and no line about it, neither on the screen nor in the answer of the server. The same for
  whoever places devices; a mark that is not shown to them stays where it was, and realigning a floor moves it with the others.
- A body whose link is not shown follows its mark: a save puts it back at the place of the mark, whatever the editor did with it.
- A panel that was removed or disabled keeps the rule: its mark and its past events are still the alarm's.
- An incident that was opened from the alarm and an item somebody put in a case stay with the readers of that incident and that case. Opening
  one from an event needs the event itself.
- The prepared pictures of a floor (stills, masks, lightmaps) follow the cameras of the reader only, so a wall display keeps them.
- The built-in wall display role (`kiosk`) has no `alarm.view`, so a panel placed on a map is not drawn there. A display that should show it
  needs a role with `alarm.view`.

### Who is told

- The notification of the alarm itself is as it was: everybody with `alarm.view` where the panel stands, and everybody who holds it on the whole
  installation.
- An alert of a local rule about the panel needs `alarm.view` as well as `events.read`. Every built-in role that reads events has both. It changes for a
  role made by hand without `alarm.view`, for a person to whom every page that uses the alarm is closed (the home and shift
  pages among them; closing the alarm pages alone leaves `alarm.view` as it was), and for a person with `alarm.view` in another place only.

### Release note

- האזעקה מוצגת רק למי שיש לו הרשאה לצפות בה: במפה, במרכז האירועים, בתוכנית הקומה ובהתראות של חוקים. במפה רואים את המצב שלה בלבד. בתפקידים המובנים אף אחד
  לא מפסיק לקבל התראות. מי שהוגדר לו תפקיד מיוחד בלי הרשאה לאזעקה לא יקבל התראה של חוק על האזעקה. - The alarm is shown only
  to whoever may see it: on the map, in the events centre, in the plan of the floor and in the alerts of rules. On the map it is its state alone. With the
  built-in roles nobody stops being told. A person with a role made by hand without the alarm is not told of a rule's alert
  about it.

## 3. A page that stays open

A socket (events, live view, playback, intercom, wall, devices) asks again, while it is open, what its opening was asked: the
page choice, the home interface policy and the required-sensors policy, each through the function that judges a request
(`home_interface.refusal`, `presence.blocking_gate`: a question only, no row in the action log). A change of either is followed within
20 seconds at most (`page_sources.RECHECK_S`), a saved home policy usually at once. Close code 4403, as for a page that was closed.

## Tests

On the workstation (Windows, Python 3.12), 26.12, one process: `tests/test_scope_lists_2820.py` 36 passed, `tests/test_incident_from_sensor_2820.py` and
`tests/test_incidents_scope_limit_2670.py` passed. The existing suites of the map, the search, the events, the alarm and the devices are listed in
`PLACE-DENY-2830.md`: they ran on a tree with both changes, and passed.

NOT_RUN: `frontend/tests/evidence-alarm-on-map-2820.spec.ts`, `tests/test_bundle_import.py` (it follows section 1), and the full gate.
