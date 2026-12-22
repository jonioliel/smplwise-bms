# SCREEN-FIXES-2780 - results announced with the state that proves them, the review names the building, the tenants file import fits its height (version 2.77 / 2.78)

| | |
|---|---|
| Branch | `pilot/SCREEN-FIXES-2780`, from `v2.76.0` (`1c6492407`) |
| Source | the lead's list of screen defects of 22.12; `TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md` question 1; `TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md` (the import's picture was left with pages by count) |
| Priority | P3, frontend only: no server change, no migration, no new request to the server |
| Commits | red `5615c3b08` (tests only); green `0416bfb14` |

## 1. A result is announced only with the state that proves it

**What was wrong.** Five screens save, read their data again and then say the result ("Arx users were turned on"). When the second read got no
answer, the screen said the result anyway, over the state of before.

**The rule now** (`frontend/src/components/read-back.ts`, `ReadBack`): the result is said after the state it stands on was read. If the read
fails, a row says "Sent, but the state is not confirmed", with the reason and the key "Try again". The key only reads; it never sends the
action again. For a switch, a read that still answers the state of before keeps the row, with "The server still shows the previous state.".
Any later successful read of the same screen (another key, a poll) settles the row by itself.

| Screen | File | What was announced |
|---|---|---|
| Users and permissions, Arx users: on / off | `screens/system-local-users.ts` | "Arx users were turned on / off" |
| Users and permissions, second factor policy | `components/sw-factor-policy-admin.ts` | "The policy was saved" |
| The browser's content policy, on / off | `components/sw-csp-reports.ts` | "blocking was turned on / off" |
| Push notifications: on / off for this device, remove a device, new keys | `pwa/notifications-settings.ts` | the result of each |
| Home management, a person's or room's switch | `home/sw-home-admin.ts` | "saved" |

The plan editor (`screens/explore-plan-editor.ts`, "use the result") said "the map now shows the Arx look" although the map was not read
again. It now says in its error line that the choice was saved and the map did not load; the result stays on the screen, so its key can be
pressed again. It has its own sentence and not the row: its bar has one line.

**What stays.** A sentence that the write's own answer proves ("the user was created") is true whatever the next read does, and stays as it was.

### Looked at and not changed

263 places in `frontend/src` say something near a read (a script over the sources; every place in a screen was then read by hand). Most say
what the write's own answer proves, and are right. These say a true result, but a failed second read leaves the state of before on the
screen beside it, without a word about it:

| Screen | Place | Why not here |
|---|---|---|
| Remote access on / off | `system-access.ts` `toggleRemote` | the file is being changed by the page access rows |
| A camera's name | `system-devices.ts` `saveAlias` | says "saved" (true); the list keeps the old name |
| Notices: publish, board, settings | `system-notices.ts` `activate`, `saveBoard`, `patchSettings` | the same; a failed `loadBoards` also empties the list |
| Emergency opening settings | `system-emergency-open.ts` `save` | the card leaves the screen when the second read fails |
| Home platform users | `system-ha-users.ts` create, activate, remove | says the server's answer; the list may be old |
| Scenarios: on / off | `scenarios-panel.ts` `toggle` | the same |
| Automations: turn on, saved, deleted | `automation-drawer.ts` `enableNow`, `devices-automations.ts` | the same |
| Tickets: the owner; expenses: the claim mode | `ticket-detail.ts` `submitOwner`, `costs-tab.ts` `setClaimMode` | the same |
| Diagnostics: the bridge was installed | `system-diagnostics.ts` `installBridgeNow` | the same |

## 2. The committee's review before sending names the picked building

The screen "before sending" of a schedule change shows "Building: <name>" under each value, for a member of two or more buildings, the same
line and the same `whereLine` a message, an answer and a payment decision already carry (`resident/committee-mode.ts`,
`resident/committee-schedules.ts`). A member of one building sees no line. This is option b of question 1 in the 2.76 note.

Sizes (gzip): committee parts 16,793 B of 18,432 (16,772 before; `committee-schedules` 6,580, `committee-mode` 10,213, each under 12,288); the page's
entry 40,292 B, unchanged.

## 3. The tenants file import fits its height

**What was wrong.** The building's picture in the import showed ten floors a page whatever the height. With 40 floors the shell scrolled, and
after a file was read the other two panels scrolled it as well.

**The rule now** (`tenants/tenants-import.ts`, with the measured fit of the structure editor, `floorFitStep`): the picture pages its floors by
the height left for them; the file's rows page the same way (at most six a page); a wide screen too low for three panels side by side shows
them one at a time, starting with the panel last worked on; on a phone too low for the summary its counts stand two in a row without their
second lines. `ONE_PAGE`, `STEPS_MQ`, `pictureFills` and `focusPageKey` are now shared by the editor and the import (no copy).

How far the shell scrolled, px (the largest of Hebrew and English):

| Size | 40 floors, before a file | 40 floors, with a file | 40 floors with long names, before / with a file | the summary panel | now, every state |
|---|---|---|---|---|---|
| 1280x600 | **28** | **120** | **81 / 120** | **120** | 0 |
| 1280x720, 1440x900 | 0 | 0 | 0 / 0 | 0 | 0 |
| 1024x768 | 0 | 0 | **175 / 229** | with the picture | 0 |
| 768x1024 | 0 | 0 | 0 / 0 | 0 | 0 |
| 390x844 | 0 | **58** | **16 / 79** | 0 | 0 |
| 360x640 | **210** | **280** | **239 / 302** | **193** | 0 |

With 3 floors the picture always fitted, and at 1280x600 and 360x640 the other two panels still scrolled the shell after a file was read.

## 4. Tests

Red, on the base build and code, on the PC (one worker):

| What | Failed | Passed |
|---|---|---|
| `unit-read-back-2780` + `unit-resident-committee-items-picked-2760` | 13 | 18 (the controls) |
| `evidence-tenants-import-building-page-2780`, three projects | 17 | 0 (28 skipped: sizes of another project) |
| `evidence-resident-committee-items-picked-2760`, three sizes | 9 | 6 |

A part of the import's red came from the spec itself (it counted the pages from the page shown, not from the roof); the green commit fixes the
spec, and the overflow table above is what the base measured. The push screen's mock listed a hash of 64 characters where the server lists
32; the green commit fixes that too.

Green, on the test server at the code of `0416bfb14` (four workers; the last build and the last look of two rows came after the first round,
marked "round 1"):

| What | Result |
|---|---|
| Unit: `unit-read-back-2780`, `unit-arx-local-login`, `unit-local-user-create-2438`, `unit-controlled-toggles-2540`, `unit-fe-safety-fix-2520`, `unit-uxrest2-295`, `unit-a11y-polished-lint`, all `unit-resident-committee*`, all `unit-tenants-*` (round 1) | 334 passed |
| The page's bundle ceilings, `unit-resident-2690` (round 1) | 36 passed |
| Neighbours on the build, three projects: the structure editor and its floors, English layout, unit kinds, access polish, confirm dialog, second factor (four specs), push, home (four specs), `fix-mh3`, `fix-mh4`, Arx users' guards (round 1) | 459 passed, 506 skipped; 16 failed, all in this row's two new specs, fixed and run again in the next line |
| `evidence-read-back-2780` + `evidence-tenants-import-building-page-2780` | 30 passed, 30 skipped (by size and project), 0 failed |
| Committee on the residents' page: items picked / schedules / committee / redraw configs | 15 / 27 / 39 / 6 passed |
| Pixel: `pixel-mfa-screens-2510`, `pixel-home-next-2500` | 16 passed, 8 skipped; no picture changed |

The two rows changed after round 1 are CSS only: the summary's two keys at 360 px in English, and the policy's row on a phone.

Static: `tsc` for the app (in the build), the tests and the scripts: clean. `scripts/design_ratchet.py`: no count above the baseline.
`scripts/gate/lint_spec_waits.py`: 0 findings. `scripts/i18n_missing_keys.mjs`: none of the new keys is missing in English. The design
detector (`impeccable detect`) on the changed screens: no finding. No screen of this row has a pixel baseline that changed.

## 5. NOT_RUN

* `evidence-local-user-create-2438` (needs the fixture backend: `SW_ARX_FIXTURE=1 SW_API_PORT=<port> npx playwright test
  tests/evidence-local-user-create-2438.spec.ts --project=desktop --workers=1`).
* `eslint` on the changed files: see the row's report (it ran out of memory on the PC with the default heap; run again with 6 GB).
* Mutation checks, a real phone, the lab, and the train's full gate.

## 6. Merge notes

* `git merge-tree` with `pilot/TRAIN-2770` at `b8d94d28c`: no conflict, and no file in common. `pilot/ACCESS-NAMES-AUTOMATIONS-2780` changes one
  comment line of `system-local-users.ts`, away from this row's lines.
  `screens/system-access.ts` was left alone for that reason.
* `npm run build` and `npm run build:resident` are needed at the train: `www`, `www-public` and `www-resident` are not committed here.

## 7. Rollback

Revert `0416bfb14`. No data and no settings change.

## 8. Found on the way, not changed

* `sw-state-panel` in its compact form: the icon is squeezed to an oval when the text wraps beside a key on a phone, and the shorter of the
  heading and the hint is centred over the other (`.icon` needs `flex: none`, `.text` needs `align-items: start`). Every compact panel of the
  product has it; the fix changes pictures of many screens, so it belongs in a row of its own.
* The import's third step in English ("What will be created") is wider than its key at 360 px. The same before this row.

## 9. Questions (built on the first option)

1. On a phone of 360x640 the import's summary shows its counts two in a row, without the small explanation under each.
   a. (built) So; the explanations show on every larger screen.
   b. Page the summary in two (counts, then the save key), with every explanation.
2. The list of section 1 "looked at and not changed".
   a. (recommended) A small row of its own for these, with the same `ReadBack`.
   b. Leave them: each needs a read that fails right after a save that succeeded.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `SCREEN-FIXES-2780`:

* `status`: `REVIEW`
* `commit`: `0416bfb14`
* `evidence` (one line): `["docs/changes/SCREEN-FIXES-2780.md", "docs/design/evidence/SCREEN-FIXES-2780/"]`

`management/test_catalog.json`, row `AT-SCREEN-FIXES-2780-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `0416bfb14`
* `evidence`: `["docs/changes/SCREEN-FIXES-2780.md", "docs/design/evidence/SCREEN-FIXES-2780/"]`
* test files: `frontend/tests/unit-read-back-2780.spec.ts`, `frontend/tests/evidence-read-back-2780.spec.ts`,
  `frontend/tests/evidence-tenants-import-building-page-2780.spec.ts`, `frontend/tests/unit-resident-committee-items-picked-2760.spec.ts`,
  `frontend/tests/evidence-resident-committee-items-picked-2760.spec.ts` (config `frontend/playwright.resident-committee-items-picked.config.ts`)
