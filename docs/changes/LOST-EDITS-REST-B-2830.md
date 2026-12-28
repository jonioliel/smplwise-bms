# LOST-EDITS-REST-B-2830

Version 2.83. The forms of LOST-EDITS-REST-2830 were the first found; a survey of every form that saves found these too. Same rule, same shared parts
(`components/shared-edit.ts`, `components/sw-edit-conflict.ts`, `services/shared_edit.py`): what only the other manager changed comes into the form and is
said; what both changed waits for a choice; a second press never writes over it.

| Form | What the server did before | What happened | Now |
|---|---|---|---|
| Presence, general (`screens/system-presence.ts`) | No check | Seven groups of settings were sent whole, the required sensors and how long is kept among them | Only what the form changed |
| Presence, places (`screens/system-presence-places.ts`: sites, beacons, networks) | No check | The three lists were written whole: a place that somebody else added was deleted | Row by row |
| Presence, people (the same file) | No check | The whole list of who is seen in the building | Row by row |
| Announcement templates (`screens/system-announce-templates.ts`) | No check | The list was written whole: another manager's template was deleted | Row by row |
| News sources (`notices/news-sources.ts`) | No check | The same | Row by row, the order included |
| Insight thresholds (`screens/insights-settings.ts`) | No check | All the thresholds and the door pairs together | Only what the form changed |
| Company details (`screens/system-brand-logos.ts`) | No check | Nine fields together | Only what the form changed |
| Sensors of the building presence (`screens/system-building-presence.ts`) | No check | Each press sent the whole set of the moment the page was opened | Each press adds or takes off one sensor |

## Server

`PATCH { changes, was }` beside the PUT of before on `/presence/settings`, `/brand`, `/announcements/templates`, `/notices/news-sources` and `/insights/settings`:
409 `changed_meanwhile` with `details.fields` when a field moved since, and then nothing is stored. `PATCH /presence/building/sensors { add, remove }` needs no
comparison: both hold. The permission is asked before the values are compared, and the store function and its checks are those of the PUT, which stays.

`services/shared_rows.py` compares a list of rows by the id of the row: rows that two managers added both stay, a field of a row that only one of them changed
is taken, and a row that one took off while the other changed it is a conflict. What is not a list where a list is due is a 422.

## Page

`components/shared-rows.ts` is the form of lists of rows over `shared-edit.ts`. After a refusal the page reads again and shows both values; a row that the other
manager took off is still called by its name.

Found by the review of the page, and fixed:

- **A door has one pair.** A pair is known by its door, so a second pair of the same door, or a pair whose door was changed to that of another, took the place of the first one and nothing said so. The
  window says that the door already has a pair, and cannot be approved. An edited pair is found by the door it had when the window was opened, not by its place in the list.
- After a save that is "not valid" the page is read again too (the phone app, the message templates, the news sources; the places did it before): what somebody else saved can be the reason.
- A new news source cannot be changed while it is being saved: until the answer it has no id, and it would have stayed as a second source.
- A place, a beacon or a network that an early version stored without an id gets the same one at every reading, and the fields that it does not have are read as empty. Without these the page could fail to open, or every save of such a row would be refused.

## The rest of the survey

Written down only, not changed here. "Later wins" is of one field or one short form, with nothing of somebody else's lost beside it.

| Form | What can happen |
|---|---|
| `system-design.ts`, `system-look.ts`, `system-mobile-options.ts`, `system-nav-size.ts` | A few looks of the installation together; later wins |
| `explore-sites.ts` (name and address), `explore-floors.ts` (name and level) | The two fields of one form; later wins |
| `live-views.ts`, `notices/display-slides.ts`, `live-wall.ts` | The order of a list; later wins |
| `emergency-config.ts`, `investigate-rules.ts` | The server refuses, so nothing is lost; the open form keeps the old version and has to be opened again |
| Scenario settings (`scenario-settings.ts`) | Only changed keys are sent; in one key that both changed, a list of recipients included, later wins |
| Evidence link settings (`evidence-links/settings-form.ts`) | Only changed keys are sent, each a single value; later wins |
| Role of a local user (`system-local-users.ts`) | One role is replaced by one role; later wins |
| Own objects of the plan catalog (`api/plan-catalog.ts`) | No page changes one that exists: they are added and imported only |
| Ticket rules (`tickets/settings-rules.ts`) | The whole document with its revision: the server refuses, and nothing is lost |

The rest that is worth a change is LOST-EDITS-REST-C-2830: ticket departments, ticket costs, the camera page, the remote editor and the transit stops.

## Tests

Results of the test server, 28.12.2026. Each one ran on `f2fb4849cc`, the code of 2.83, or on the head that is named, where the code of these files is the same.

| Check | Result |
|---|---|
| `tests/test_lost_edits_rest_b_2830.py` | 53 passed (`5c6192dcbb`) |
| `frontend/tests/unit-shared-rows-2830.spec.ts` | 8 passed (`b60645e9aa`) |
| `frontend/tests/lost-edits-rest-b-2830.spec.ts` | 75 passed (`d582da3a81`) |
| The specs of before that read these saves, brought to the new request | `evidence-presence-settings` 15 passed (`d95888dbea`); `unit-whoin034-295` 8, `unit-announce-stage-a` 9 and `unit-building-presence-logic` 15 passed (`b60645e9aa`) |
| `evidence-insights`, `evidence-whoin034-295` | NOT_RUN on this code; they passed before the last corrections |
| Types | passed |
| ESLint, unused exports and pictures at the three sizes | NOT_RUN on the test server |
