# ANNOUNCE-CARD-SAVE-2800 - two choices one after the other on the announcements page, and the maps of a published version

## State and next step
- **State:** built and read by a second reviewer; the runs are in section 4. Branch `pilot/ANNOUNCE-CARD-SAVE-2800`, cut from 2.79.0 as released (`274dab673`).
- **Next step:** merge into the 2.80 train. No migration, no route, no permission. `www` is not built here: the train builds it.

All data in the tests is invented. No site and no device was touched.

## 1. What was wrong
The settings page of the announcements ("הכרזות") saves each choice at once. Every choice was a request of its own, a list (speakers, screens, categories, languages) was sent whole as it stood on the
screen at that moment, and the screen was drawn from every answer as it came. Two quick choices could therefore undo each other: the second list was made before the first was stored, or an older answer
was drawn over a newer one. It was found by a test that failed now and then on a busy server (16 of 110 rounds on 2.79.0).

## 2. The rule now
- One save at a time, in the order of the choices.
- A change of a list is worked out at its turn, from the answer of the save before it, and not from what was drawn when it was chosen.
- The screen is drawn from the last answer only.
- A save that failed does not hold and does not undo the others. The screen gives the reason, says that the other changes were saved (only when one was), and shows the stored values.
- A save that gets no answer within 20 seconds is given up and counts as failed, so the next one is sent. `put()` now passes on a deadline that its caller gives; no other save of the system has one.

Known and left as it is:
- A save that was given up may still be carried out by the server later. It matters only when the next save is of the same field.
- Whoever types again in a field before leaving it, while the answer to the value before is on its way, gets that value back in the field. It was so before.

One new text, "השינויים האחרים נשמרו.", in the four languages.

## 3. The source maps of a published version
An error of a site is read with the source maps of the version it runs. `build:addon` put the maps of every build in the folder of the version number, and a branch carries the number of the last release
until the train raises it. So a build of a branch replaced the maps of the published version.

`frontend/scripts/sourcemaps-archive.mjs` now asks for the tag of the version:

| The version | Where the maps go |
|---|---|
| has no tag: not published yet | its own folder, replaced by every build, as before: the last build of a version is the released one |
| has a tag, and its folder is there | the folder stays as it is; this build goes to `not-released/<version>-<commit>`, and the build says so |
| has a tag, its folder is missing, and this is the commit of the tag | its own folder: this is how missing maps are put back |
| has a tag, its folder is missing, and this is another commit | `not-released/<version>-<commit>` |
| git cannot tell | a folder that is there is not replaced |
| its folder cannot be written | `not-released/<version>-<commit>` |

The newest five folders of `not-released` stay. A clone without tags cannot know that a version was published; there only a folder that cannot be written protects it, so the folder is made read-only
after the tag of a release.

## 4. Checks
On the test server, 2026-12-23. The screens are drawn from a mock that answers in the reverse order, so the result does not depend on how busy the server is.

| What | On | Result |
|---|---|---|
| `announce-card-save-2800` on the interface of 2.79.0, desktop | `274dab673` | red as expected: 4 failed, 1 passed (the test of a save without an answer was added later) |
| The same file, desktop, tablet and phone | `e3fdb22b7` | 18 passed |
| `evidence-announceb-295`, "the screens card", 110 rounds, load 28 to 44 | `e3fdb22b7` | 110 passed (on 2.79.0, 16 of 110 fell) |
| The four files of the announcements in the browser, desktop, tablet and phone | `e3fdb22b7` | 73 passed, 1 failed: `evidence-announce-target-2790`, a station that goes offline, on the page of the stations, which this row does not touch. It runs again, five rounds on two sizes; the result is in `RELEASE-2800-TRAIN.md`, section 0 |
| The unit specs of the announcements | `e3fdb22b7` | 51 passed |
| `tsc`, the types of the tests, `eslint`, `build:addon` | `e3fdb22b7` | clean |
| `npm run sourcemaps:test` | `e3fdb22b7` | 7 passed, on Windows and on the server |

NOT_RUN: the full gate.

## 5. Register rows (for the train; `management/*.json` is not edited on this branch)

```json
{"id": "ANNOUNCE-CARD-SAVE-2800", "title": "Two choices one after the other on the announcements page are both kept; a build never replaces the source maps of a published version", "epic": "PLATFORM",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": ["#/system/multimedia"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Two choices one after the other are both stored and shown, in whatever order the answers come", "A save that failed, or got no answer in its time, does not hold or undo the others, and the screen says so", "A build of a commit that is not the release never writes in the maps folder of a published version"],
 "requirement_ids": ["R-ANNOUNCE-CARD-SAVE-2800-1"], "test_ids": ["AT-ANNOUNCE-CARD-SAVE-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/screens/system-announcements.ts", "frontend/src/api/announcements.ts", "frontend/src/api/client.ts", "frontend/scripts/sourcemaps-archive.mjs", "docs/changes/ANNOUNCE-CARD-SAVE-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

```json
{"id": "AT-ANNOUNCE-CARD-SAVE-2800-1", "requirement_ids": ["R-ANNOUNCE-CARD-SAVE-2800-1"], "task_ids": ["ANNOUNCE-CARD-SAVE-2800"],
 "title": "Two choices one after the other are both kept; the maps of a published version are not replaced", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/announce-card-save-2800.spec.ts tests/evidence-announceb-295.spec.ts", "cd frontend && npm run sourcemaps:test"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 4 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
