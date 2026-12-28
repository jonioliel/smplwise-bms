# LOST-EDITS-REST-C-2830 - the last pages that two people may have open at once

Continues `LOST-EDITS-2820`, `LOST-EDITS-REST-2830` and `LOST-EDITS-REST-B-2830`: whoever saves second changes only what he changed himself, what the other one saved stays, and what both
changed is refused (409 `changed_meanwhile`) and named. An older page, which does not say what it saw, saves as before.

| Page | Before | Now |
|---|---|---|
| Ticket settings, a category (`tickets/settings-dept.ts`) | The parent, the priority and the domains were sent together | Only what was changed, with what it was; both changed the same: the page asks which one stays |
| Ticket settings, costs of a department (`tickets/settings-costs.ts`) | Each press sent the requirement and the window of the moment the page was opened | One press, one field: `PATCH /tickets/costs/departments/{id}` |
| Bus times (`screens/system-transit.ts`) | The list of stops was sent whole: a stop that somebody else added was deleted | Stop by stop, and the order for itself: `PATCH /transit/settings` |
| The remote of all screens (`screens/system-multimedia.ts`, `screens/multimedia-remote-editor.ts`) | The layout was written whole | The sections and what is behind "more keys", each for itself: `was` in the PUT |
| The remote of one screen (`screens/multimedia-remote-editor.ts`) | The layout and the lists of sources and applications were written whole | `edit_revision` of the editor's read, `revision` in the PUT. After a refusal the other one's layout comes in, what was done here stays, and what both changed is asked about |
| Weekly schedules and smart rules of a camera (`screens/live-camera.ts`) | Written over what the recorder held | `was` in the PUT, compared with the document that is read just before the write; nothing is sent when it is not the same. The page then shows what the recorder holds, and the edit begins again from there |

## Limits

- **The recorder's own screen.** Between the read and the write of one document there is still a moment in which somebody can change it at the recorder itself.
- **The edit of a schedule or of a rule is closed by a refusal**, unlike the forms: a recorder is not written from a draft that was drawn over other lines.
- **Two rules of a camera in one save.** When the line was written and the zone was refused, the answer says so, as before (`smart_partial_write`).
- A source or an application that the screen itself reports for the first time is no edit of a person, and does not refuse anything.

## Tests

`tests/test_lost_edits_rest_c_2830.py` (tickets, bus times, remote), `tests/test_nvr_schedule.py` (a recorder that is not real; no device was written to). Pages: `tests/evidence-tickets-s2.spec.ts`,
`tests/evidence-media-screens.spec.ts`. The editor inside the remote and the camera page have no test of two people at once in the browser.

On the test server, 28.12.2026: `test_lost_edits_rest_c_2830.py` 18 passed at `5c6192dcbb` and `test_nvr_schedule.py` 4 passed at `749d0371ee`, where the code of these files is that of 2.83; the types passed at `f2fb4849cc`.
NOT_RUN on this code: `evidence-tickets-s2.spec.ts` and `evidence-media-screens.spec.ts`. They passed at `b60645e9aa`, before the last corrections of their pages.
