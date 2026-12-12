# DOOR-RESULT-2630 - every place that opens a door says what the answer says

Row DOOR-RESULT-2630 (target 2.63.0). Branch `pilot/DOOR-RESULT-2630`, cut from `origin/pilot/AKUVOX-UNLOCK-2621` (4832ec677); that branch merged in again at 49790ddc5
(its review fixes H1 / L1 and the lead's decision on a wrong-typed acknowledgement, section 10 of AKUVOX-UNLOCK-2621.md).
Closes the known limit / review finding L7 of AKUVOX-UNLOCK-2621: the backend reads WisKey's door-release answer into levels
(accepted / completed, plus relay facts), but only the stations screen showed them - the door tile, the map, the home door, the entry
centre, the call banner and the notification dialog still said a plain "sent" (and two of them said worse, see "Honesty bugs fixed").

Safety rule kept everywhere: nothing says "the door opened". Even `completed` only says the station accepted the command and the
relay read back in its initial state - a relay read back is not a door that moved.

## 1. One wording, one place

`frontend/src/api/door-result.ts` (new, no DOM) holds the stations screen's levels, words and tones for every other surface:

| outcome | when | Hebrew | English | tone |
|---|---|---|---|---|
| `completed` | success, `release.outcome === 'completed'` AND the facts agree (`station_acknowledged: true`, `relay_returned_to_initial_state: true`) | פתיחה נשלחה · הפקודה התקבלה בעמדה והושלמה: הממסר נקרא שוב במצבו ההתחלתי | Open sent · the station accepted the command and it completed: the relay read back in its initial state | ok (each surface's success line) |
| `accepted` | success, `release.accepted === true` (Hikvision, the signed transport, an Akuvox answer whose facts show no more) | פתיחה נשלחה · הפקודה התקבלה בעמדה | Open sent · the station accepted the command | ok |
| `received` | success whose facts carry no station acknowledgement (`station_acknowledged` null / absent - 2621 review H1; `false` or a wrong type is a 504 since then), or a success with no `release` at all (an older add-on, a repeated tile click answered from its record) | פתיחה נשלחה · הפקודה התקבלה | Open sent · the command was received | info (neutral - never the success colour) |
| `refused` / `not_sent` | an error answer the server marks so (`details.outcome`), no permission / step-up, or (tile route only) any other 4xx | the server's own sentence (the mapped WisKey reason) | the server's English | err (red) |
| `unknown` | anything else: 504 "outcome unknown", a dropped connection, a proxy error | לא ידוע אם הפתיחה בוצעה · בדקו במקום לפני שליחה חוזרת | Not known whether the open command was carried out · check on site before sending again | warn (amber), never green; the button waits out `retry_after_s` where the surface holds |

Tones per surface: `ok` = the surface's own success style (banner green line, entry centre green box, dialog green check; the tiles,
map, room card and home toast have only a neutral line); `info` = the surface's neutral style (banner plain line, entry centre grey box,
dialog grey ring with the door icon); `warn` = its amber; `err` = its red.

Rules:
- A level never claims more than the stations screen's `releaseLevel` for the same answer (checked against every vector of
  `frontend/tests/fixtures/akuvox_unlock_2621.json`, which the backend generates). It is deliberately stricter in one place: a
  `completed` without its facts reads `accepted` (the backend never sends one; the stations screen would say `completed`).
- The texts are in the `api-devices` msg table (`src/i18n/lang/en/i18n/msg/api-devices.ts`, four new entries). The Hebrew is the
  stations screen's wording family (`door.sent` / `door.completedAt`), adapted to "פתיחה נשלחה · ..." so the line names the action.
- Failure rules per route: the release route uses the stations screen's rule (`api/intercom.ts` `actionOutcome`); the tile route
  uses the tiles' existing rule (`api/physical-outcome.ts` `physicalOutcome`: a 4xx without `details.outcome` is a refusal before
  anything was sent), with `details.outcome` winning on both.

## 2. Surfaces changed

| surface | file(s) | before | after |
|---|---|---|---|
| Incoming-call banner (every screen, every size) | `components/sw-incoming-call.ts` | "נשלחה פקודת פתיחה. זה אינו אישור שהדלת נפתחה." for every success | the answer's level line; failures unchanged (unknown amber, refused red with the reason); the line carries `data-door-outcome` |
| Home call sheet | `home/sw-home-call.ts` (inherits the banner's `openDoor`) | same | same as the banner; `data-door-outcome` on the note |
| Old entry centre | `screens/wiskey-overview.ts` | "הפקודה נשלחה ו־WisKey קיבל אותה ({at}). אין אישור שהדלת נפתחה בפועל..." | `<level line> · <time>`; `data-door-outcome` on the result line (success and failure) |
| Notification door dialog | `api/notifications.ts` (`reduceDoorOpen`, `runDoorOpen`, adapter `openDoor` now returns the answer), `api/notifications-mock.ts`, `components/notify-center.ts` | "הפקודה נשלחה אל {name}"; any unreadable error (a 504 among them) said "הפתיחה נכשלה" in red | the level line; an unknown outcome is amber "not known" (never "failed"); a refusal keeps its reason in red; `data-door-outcome` on the dialog |
| Devices tile / tiles panel / area pills | `api/device-commands.ts` (`CommandState.door`), `screens/devices-controls.ts` | "sent" (or, after a push, "confirmed") for a WisKey door; an unknown failure in the red rollback style | the level line under the row (`.cmd-status.door`, ok / amber / red, kept 8 s, unknown 30 s); the pill's state line shows the same text with an amber tone for unknown; `data-door-outcome` |
| Floor map entity card | `screens/explore-floor-map.ts` | "אושר · המצב התעדכן" for a WisKey door (the door path's row is `confirmed` with no expected state) | the level line; unknown amber (`.unk`), refused red (`.warn`) |
| Floor map room card | `components/sw-room-card.ts` (`RoomCardModel.doorResult`), `screens/explore-floor-map.ts` | nothing at all after "open" on a door row | one line under the openings' heading (`[data-room-door-result]`, the card's own `.empty` look; amber = the card's warning tone, red for a refusal) |
| Home door | `home/home-actions.ts` (`Outcome.door`), `home/sw-home.ts` | "{name}: נשלחה פקודת פתיחה. הדלת תינעל שוב מעצמה." for a WisKey door; "הדלת לא נפתחה." in a neutral toast for an unknown outcome | "{name} · <level line>"; unknown in the amber toast; a refusal with the server's reason. A plain (non-WisKey) lock keeps its own words |
| Automation / schedule test dialog, one step | `screens/automation-ext-dialogs.ts` | "הופעל" / "נשלח · ההתקן אינו מדווח מצב" for a WisKey door | the level line |

No surface gained a new control, a scroll area or a new look: each shows the result in its own existing status line / toast / note
style. No platform branding.

## 3. API change (minimal, outside `intercom_sync.py`)

- `routers/access_control_door.py` `open_from_tile`: the door tile's answer (POST `/ha/entities/{id}/actions`, 202) now carries
  `release` - the same object the release route returns (`accepted`, and for an Akuvox station `outcome` + `verification`). Not
  stored on the `ha_actions` row (no schema change): a repeated click with the same `client_request_id` is answered from the row and
  carries none, which the browser reads as `received` - never more than the first answer.
- `wire/ha.py` `HaRunAction.release: AccessControlDoorReleaseAccepted = None` (optional, absent on every other action);
  `frontend/src/api/generated/wire-ha.ts` regenerated (`scripts/gen_wire_types.py`).
- `frontend/src/api/ha.ts` `HaActionRecord` += `via?`, `release?` (both already / now on the wire).
- The release route is unchanged.

## 4. Honesty bugs fixed on the way

1. Map entity card: a WisKey door read "אושר · המצב התעדכן" ("confirmed · the state updated") - the door path writes `confirmed`
   with confirmation `none`.
2. Notification door dialog: a 504 "outcome unknown" read "הפתיחה נכשלה" ("the opening failed") in red.
3. Home door: an unknown outcome read in the neutral toast, and with no server sentence "הדלת לא נפתחה." ("the door did not open").
4. Devices tile: a WisKey lock entity that reports "unlocked" before the door path answers left the row on a bare "confirmed"; the
   answer now still words the result.

## 5. Tests

New specs:
- `frontend/tests/unit-door-result-2630.spec.ts` (7, Node): the levels against every vector of the 2621 fixture (never more than the
  stations screen, `received` is `info`), the level rules, Hebrew / English texts, release-route and tile-route failures,
  `doorOfRecord`, and the notification reducer (refused / not_sent red, anything unreadable amber "not known").
- `frontend/tests/evidence-door-result-2630.spec.ts` (14 per size, mocked backend): the call banner for completed / accepted /
  received / refused / unknown (the unknown one also checks the held door button and that nothing was sent twice; `received` is
  checked not to use the success colour), the home door for the same five plus a repeated click and a plain lock that keeps its own
  words, the room card in its three tones (computed colours). Pictures: `docs/design/evidence/DOOR-RESULT-2630/`.
- `smplwise_vms/backend/tests/test_door_result_2630.py`: every vector of `tests/fixtures/akuvox_unlock_2621/vectors.json` through
  the tile route (a success carries the release route's `release` object; a failure carries none), a repeated click answered from
  the row (same id, no `release`, one frame), and no `release` column on `ha_actions`.

Updated specs: `unit-notifications`, `evidence-notifications`, `evidence-incoming-call` (the new wording and `data-door-outcome`),
`evidence-wiskey-actions` (live only).

Run locally on 2026-12-11 (Windows workstation shared with other agents, heavily loaded; `npm run build`, then
`SW_BASE_URL=http://127.0.0.1:4263/ npx playwright test ... --workers=2`):

| check | result |
|---|---|
| `npm run build` (`tsc --noEmit` + `vite build`) | exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | exit 0 (before the last one-line edit: a 30 s option on one `expect.poll` in the evidence spec) |
| eslint, the changed source files | 0 errors |
| `scripts/i18n_missing_keys.mjs` | unchanged against the base (missing 20 / identical 3 / hebrew 0 / gap 4 / placeholder 1) |
| Playwright desktop: unit-door-result-2630 7, evidence-door-result-2630 14, evidence-incoming-call 13, evidence-notifications 32, unit-notifications 52, unit-notify-center 21, unit-incoming-calls 13, unit-physical-confirm-2540 13, unit-akuvox-unlock-2621 5, unit-i18n-api-2442 28, unit-i18n-en-ratchet-2490 6, home-simple-2420 22 (226) | 221 passed, 2 skipped, 3 failed. The 3 (`home-simple-2420` screen fit / phone, `home-simple-2420` cost estimate, `evidence-notifications` step-up) timed out at 5 s waiting for the page right after loading it, none on a door line; re-run alone (`--workers=1`): 5 passed (the 3 plus the two sibling sizes) |
| Playwright tablet + mobile: evidence-door-result-2630, evidence-incoming-call, evidence-notifications (118) | 108 passed, 9 skipped, 1 failed (`home door: unknown` on mobile: the home took more than 5 s to boot; the spec now waits up to 30 s for it) |
| Playwright evidence-door-result-2630, desktop + tablet + mobile, final spec (42) | 42 passed |
| pytest (`SW_WIRE_STRICT=1`): test_door_result_2630, test_akuvox_unlock_2621, test_wiskey_door_path + one test_intercom test (137) | 136 passed, 1 failed: `test_intercom.py::test_absent_wiskey_is_re_probed_on_the_ladder_and_comes_back_by_itself` (a timing ratio of the re-probe ladder: gaps 0.22 / 0.33 s against "more than 1.5x"). Not touched by this row; it failed the same way in an earlier run and passed alone, on this branch (1 passed) and on the base 49790ddc5 (1 passed) |
| pytest related suites on the merged code: test_intercom, test_ha_authority, test_wire_drift_2550, test_wire_ratchet_2480, test_wire_consumption_2450, test_wire_route_coverage_2460, test_wire_doors_2470, test_wire_access_2580 | 231 passed (the ladder test among them) |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `ruff check --select F` on the changed backend files | all checks passed |

NOT_RUN: `evidence-wiskey-actions.spec.ts` (needs the live fixture backend, SW_LIVE), `evidence-devices-tiles` and the map in a
browser (no mocked spec covers the door line there), the full gate, and anything against a real station or door - no door was
opened for this row.

## 6. Not done / known limits

- The stations screen (`screens/wiskey-stations-actions.ts`, `i18n/wiskey-stations.ts`) is untouched here; it has its own `received` level
  since 2621's review fixes (merged in). `door-result.ts` reads the same three levels from the same answer.
- A converted Arx automation / schedule run that opens a door (`door_run_guard.open_plan_doors`) still reports per-door "sent"
  in its run result; out of this row's scope.
- The signed transport (`_perform_signed`) answers `{accepted: true}`; it reads `accepted`, like the stations screen.
- The automation / schedule test dialog shows the level's words but keeps its own "done" mark for `received` too (its outcome model
  has only done / unknown / error). Closed by SMALL-FIXES-2631 (after 2.63.0): `received` is neutral there now.
- The entry centre and the devices tiles / map have no mocked-backend browser spec; the entry centre's live spec
  (`evidence-wiskey-actions.spec.ts`) was updated but needs the fixture backend (SW_LIVE) - NOT_RUN here.
- The room card's line is checked by rendering the card with a model; the map's own model building is covered by the unit spec of
  `doorOfRecord` / `doorFailure`, not by a full map in the browser.

## 7. Rollback

Revert the commit(s) of this branch. The wire field is optional and additive; an older browser ignores `release` on the tile
answer, a newer browser against an older add-on reads `received`.

## 8. Merge notes

- `origin/pilot/AKUVOX-UNLOCK-2621` at 49790ddc5 is merged into this branch (a normal merge, no conflict): merging this branch brings
  2621 with it. This row's hunk in `routers/access_control_door.py` is in `open_from_tile` only.
- `frontend/src/api/generated/wire-ha.ts` must be regenerated after merging if 2621 changes `AccessControlDoorReleaseAccepted`.
