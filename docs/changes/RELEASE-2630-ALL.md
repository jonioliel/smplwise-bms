# RELEASE-2630-ALL - 2.63.0, the combined release on top of 2.62.0

Assembled on the PC on 2026-12-11. Branch `release/2630-all`, worktree `C:\cloude\smplwise-2630all` (`frontend\node_modules` is a
junction to `C:\cloude\smplwisebms\frontend\node_modules`, removed only with `cmd /c rmdir`), cut from tag `v2.62.0` (`edd280db2`). No
row changes `frontend/package.json` or the lock file. The UI rebuild (`smplwise_vms/www`, `www-public`), the pixel lane and the gate run
on the runner after the lead's go (section 6). No tag, `main` untouched, no install, no site / device contact, the Ubuntu runner not used
by this assembly. Thirteen rows (section 1), merged in the lead's order; the three late rows (`CAMWALL-REDESIGN-2630`,
`I18N-SYSNOTES-2630`, `RECORDER-ALERT-LINK-2630`) were handed over by the lead during the assembly and merged after the first ten
(before the registry row `TASKS-SYNC-2630`). Every row head equals the sha the lead named (fetched 11.12 ~16:50 local; none had moved).

## 1. Contents per row

| # | row | head | base | what |
|---|---|---|---|---|
| 1 | `GATE-MEM-2630` (+ `RUNNER-QUEUE-2630`) | `aee7bbf3a` | `006b32f5b` | Gate tooling only (`scripts/gate/`): a memory plan that matches the runner (measured per-slot / per-shard costs), a live pool guard, one heavy job at a time (`runner_queue.py`), the refreshed backend cost seed. Merged first: the gate engine's drift check requires the train to carry it. No product code |
| 2 | `AKUVOX-UNLOCK-2621` | `49790ddc5` | `25ba15b82` (`v2.61.0`) | Arx reads WisKey's Akuvox door release answer (`release.outcome` `accepted` / `completed`, `release.verification`) and its eight pre-send refusals (409, `refused`); an answer short of success (`release_unconfirmed`, an undocumented outcome, `station_acknowledged` false or of the wrong type - lead, 11.12) is 504 `intercom_outcome_unknown`, never green. No route, migration or setting |
| 3 | `DOOR-RESULT-2630` | `e7a701dc7` | `25ba15b82` (carries `AKUVOX-UNLOCK-2621` up to `49790ddc5`) | Every place that opens a door (tile, map, home door, room card, entry centre, call banner, notification dialog) words the answer like the stations screen (`api/door-result.ts`); the door tile's answer (`POST /ha/entities/{id}/actions`, 202) carries `release`; four honesty fixes; evidence pictures |
| 4 | `HEADER-ORDER-2620` | `20c3b9315` | `4706f0c51` | Header placement 4 by default (`ui.dd_place` 1 -> 4): the dropdown chips at the start edge, the title right after them; exact lead reserve; a title with no room takes its own row |
| 5 | `COLOR-FOLLOWUP-2621` | `a0a9a4b66` | `470a427d1` | Provision-ISR colour fix in recording exports, the codec guard on the live colour fix (and its cold start, M1), an orange health warning while viewers still get the wrong colour marking, no wrong "baseline" profile in the camera registry |
| 6 | `WALL-ROOMS-2630` | `2a5bc8f52` | `006b32f5b` | Each camera's room for the wall's area tree, with a manual override: `GET` / `PUT` / `DELETE /cameras/{camera_id}/room`, `room_id` / `rooms` on `GET /cameras`, migration `0232_camera_rooms.sql` (new table), backup coverage |
| 7 | `WISKEY-ONECLICK-2630` | `aa526e6af` | `006b32f5b` | One-click install / update of the newest signed WisKey package from the download service with the site's download key: `POST /wiskey/package/feed/install-latest`, `one_click` / `url_default` on the feed view, the one-click line in the WisKey updates source panel, `FEED_PROTOCOL_v1.md` section 9, a local fake download service |
| 8 | `PHONE-LAYOUT-SAVE-2630` | `4612f9c2b` | `470a427d1` | Test only: review 2600c L4 on the phone itself (a no-change save keeps cameras first) |
| 9 | `SETTLE-SHADOW-2630` | `c5fbd5132` | `470a427d1` | Test helper only: `settlePage()` waits for the animations inside shadow roots too |
| 10 | `CAMWALL-REDESIGN-2630` | `0f812253a` | `006b32f5b` (carries `HEADER-ORDER-2620` `20c3b9315` and `WALL-ROOMS-2630` `2a5bc8f52`) | The camera wall redesign (one toolbar row, 12 / 20 / 30 / 42 / all a page up to 100, side area tree with rooms, focus / floors / list, event marks, the arrival badge only on a problem), the single-camera screen (picture-first, day timeline, events and neighbours, previous / next by keys and swipe, settings drawer), "הוסף מצלמה" in the user menu. New settings `ui.wall_mode`, `ui.wall_tree`, `ui.wall_event_marks`, `ui.wall_arrival_badge`; default changes `ui.wall_count` 4 -> 0, `ui.wall_layout_max` 48 -> 100, `media.wall_stills_above` 64 -> 0 |
| 11 | `I18N-SYSNOTES-2630` | `f68761004` | `006b32f5b` | System notes in the reader's language (NVR change history, ticket notes, case items, restored plan versions, structure notes, bell health / recorder texts): the Hebrew bytes stay, a language-neutral key is stored beside them (`sysnote.py`, `sysnote_text.py`, 135 pairs); migration renumbered here to `0233_system_note_keys.sql` (section 2.2) |
| 12 | `RECORDER-ALERT-LINK-2630` | `c05c8c166` | `006b32f5b` | "No events from the recorder" gets a direct "איך מגדירים?": the bell opens that recorder's push-setup steps in place, health (and the alert's link) opens them on the health page; additive wire (`recorder_id` / `recorder_name` on health summary items, `push_help` on the notification) |
| 13 | `TASKS-SYNC-2630` | `0af9e6b6f` | `006b32f5b` | Registry only: closes shipped drift, registers the 2.63.0 rows (IN_PROGRESS) |

Migrations: two, both additive (`release_check.py`: "migrations contiguous: 233 files, last 0233_system_note_keys.sql"; "v2.62.0 ->
this tree: 2 migration(s) added, 2 backward-compatible"). Four new routes (`scripts/api_inventory.py`: 1996 routes, was 1992). No bridge
change (0.10.12, both copies identical).

## 2. Merge log

`git -c rerere.enabled=false merge --no-ff` (with `--no-commit` where a check came first), one merge commit each, message
`merge: RELEASE-2630-ALL - <branch> (<sha>)`. Each merge's second parent is the row head.

| order | merge commit | first parent | second parent (= row head) | conflicts |
|---|---|---|---|---|
| 1 | `835ec869f` | `edd280db2` (`v2.62.0`) | `aee7bbf3a` (`pilot/GATE-MEM-2630`) | none |
| 2 | `1c375619e` | `835ec869f` | `49790ddc5` (`pilot/AKUVOX-UNLOCK-2621`) | **1**: `error_text_en.json` (section 2.1) |
| 3 | `b5cfd741e` | `1c375619e` | `e7a701dc7` (`pilot/DOOR-RESULT-2630`) | none (merge base `49790ddc5`: the AKUVOX-UNLOCK part was already in) |
| 4 | `a239b0693` | `b5cfd741e` | `20c3b9315` (`pilot/HEADER-ORDER-2620`) | none (`sw-app.ts`, `settings_store.py`, `80-settings_HE.md`, `DOCS.md`, `DOCS_HE.md` auto-merged) |
| 5 | `0c147e699` | `a239b0693` | `a0a9a4b66` (`pilot/COLOR-FOLLOWUP-2621`) | none |
| 6 | `317868525` | `0c147e699` | `2a5bc8f52` (`pilot/WALL-ROOMS-2630`) | none |
| 7 | `7cd63e8e2` | `317868525` | `aa526e6af` (`pilot/WISKEY-ONECLICK-2630`) | **1**: `contracts/API_INVENTORY.md` (section 2.1); `error_text_en.json` auto-merged |
| 8 | `d671c445b` | `7cd63e8e2` | `4612f9c2b` (`pilot/PHONE-LAYOUT-SAVE-2630`) | none |
| 9 | `8edd4fb61` | `d671c445b` | `c5fbd5132` (`pilot/SETTLE-SHADOW-2630`) | none |
| 10 | `bb3fd2224` | `8edd4fb61` | `0f812253a` (`pilot/CAMWALL-REDESIGN-2630`) | none (82 files auto-merged; its HEADER-ORDER and WALL-ROOMS parts were already in) |
| 11 | `b437b61ad` | `bb3fd2224` | `f68761004` (`pilot/I18N-SYSNOTES-2630`) | **migration number clash**, resolved in the merge (section 2.2); `nvr_settings.py` auto-merged |
| 12 | `d3b5fc177` | `b437b61ad` | `c05c8c166` (`pilot/RECORDER-ALERT-LINK-2630`) | **1**: `services/notify_sources.py` (section 2.3); `notify.py`, `health_report.py`, `notify-center.ts`, `system-diagnostics.ts` auto-merged |
| 13 | `fda85c74a` | `d3b5fc177` | `0af9e6b6f` (`pilot/TASKS-SYNC-2630`) | none (no other row edits `management/`) |

Then on the release branch:

| commit | what |
|---|---|
| `d0a3f4aad` | `scripts/project_status.py --write` after the TASKS-SYNC merge: PASS (916 tasks, 1030 requirements); only the `STATUS.md` timestamp changed |
| `2dd0622fe` | Version bump 2.63.0 (the 2.62.0 pattern of `615be63ff`): `smplwise_vms/config.yaml`, the Dockerfile `io.hass.version` label, backend `__version__`; `contracts/API_INVENTORY.md` regenerated (1996 routes, only the version line changed); the DRAFT 2.63.0 CHANGELOG section |
| `36b8c1cc3` | Registry: the eleven merged 2.63 rows to REVIEW with their heads and an evidence line naming their merge; `RELEASE-2630-ALL` stays IN_PROGRESS; catalog records NOT_RUN; `project_status.py --write` PASS (916 tasks, 1030 requirements) |
| `81daa0c8b` | Merge fix: six file-local exports made file-private (`unused-exports --enforce`; section 4.1) |
| `d187339d0` | Merge fix: the system notes ratchet counts AKUVOX-UNLOCK's three release notes (section 4.1) |
| `fafede083` | Merge fix: en `'בלי סימון'` in `msg/system-a` = `'No marking'` (section 4.1) |
| `2c3539c4b` | This note |
| `4f964ee0a` | CHANGELOG head `## 2.63.0 (pilot) - 2026-12-11 - ...` (DRAFT mark removed; section 3). `release_check.py` on the PC: FAIL only the two UI-bundle rows (`www` still 2.62.0) and "git tag for this version"; "one version everywhere" ok |
| `89a7324b9` | Merge fix: `fix/2630-onbytes` (`eee136442`, test-only; section 4.1) |

### 2.1 The two textual conflicts of the early rows

- **`smplwise_vms/backend/smplwise/error_text_en.json` (AKUVOX-UNLOCK-2621, `1c375619e`).** Both sides appended at the tail of the
  object: 2.62's nine recorder push-setup entries (ending "The recorder is already being set up. Try again in a moment.") and the row's
  eight Akuvox refusal entries. Resolved as section 10 (M4) of `docs/changes/AKUVOX-UNLOCK-2621.md` says: both blocks kept, the release
  block first, a comma added after its last entry, one closing `}`. `json.load` OK, 2456 keys, no duplicate key (checked with an
  `object_pairs_hook`); `test_i18n_errors_en_2520.py` 9 passed on the merged tree before the commit.
- **`contracts/API_INVENTORY.md` (WISKEY-ONECLICK-2630, `7cd63e8e2`).** The route count line (WALL-ROOMS 1995, the row 1993) and the
  route table. Resolved by regenerating with `scripts/api_inventory.py` (venv Python; the system Python has no FastAPI): 1996 routes;
  the diff against the row is the count line and WALL-ROOMS' three `/cameras/{camera_id}/room` rows.

### 2.2 Migration number clash: `0232` (I18N-SYSNOTES-2630, `b437b61ad`)

`WALL-ROOMS-2630` (merged 6th) adds `0232_camera_rooms.sql`; `I18N-SYSNOTES-2630` added a provisional `0232_system_note_keys.sql` (its
file and its change note both say "renumber at integration if another row takes 0232"). Lead's rule: `camera_rooms` keeps 0232. In the
merge, before its commit: `git mv` to `0233_system_note_keys.sql` (content unchanged except the comment that named the provisional
number), and `docs/changes/I18N-SYSNOTES-2630.md` section 2 now names `0233`. No test, fixture or script named either number except
`test_wall_rooms_2630.py`, which pins exactly one `0232_*.sql` (= `camera_rooms`) - it passes on this tree. Neither migration was ever
released, so the rename changes nothing for an installation. `release_check.py`: contiguous, 233 files, both backward-compatible.

### 2.3 `services/notify_sources.py` (RECORDER-ALERT-LINK-2630, `d3b5fc177`)

Not separate functions as expected: both rows changed adjacent lines of `health_tick`. I18N-SYSNOTES-2630 rewrote the video service text
as `cat(HEALTH_ITEMS["video_service"], suffix) if suffix else ...` (a language-neutral note); RECORDER-ALERT-LINK-2630 replaced the old
string-concatenation line and added the `links` map (`push_help_link` of the `nvr_push` item's recorder). Kept I18N-SYSNOTES' two
`suffix` / `texts` lines and the row's comment, two imports and `links`; the `notify.Signal(..., link=links.get(iid), ...)` line
auto-merged. In `services/notify.py` the two rows touch different functions (`serialize` gains `push_help`; the reader-language
rendering) and auto-merged. `ruff check --select F smplwise`: clean.

## 3. Version and CHANGELOG

`config.yaml`, Dockerfile label, backend `__init__`, API inventory = 2.63.0; CHANGELOG head section `## 2.63.0 (pilot) - DRAFT
(RELEASE-2630-ALL; final text at release) - ...` (Improved: camera wall + camera screen + "הוסף מצלמה" + rooms, rooms of cameras,
header order, WisKey one click, door answers, Akuvox release answer, the recorder alert link, system notes in the reader's language;
Fixed: Provision-ISR colour follow-ups, the door honesty fixes; API change; Install). Rows with no line: `GATE-MEM-2630`,
`PHONE-LAYOUT-SAVE-2630`, `SETTLE-SHADOW-2630`, `TASKS-SYNC-2630` (tooling, test and registry only).

**Because the head is a DRAFT, `release_check.py` reads the CHANGELOG head as 2.62.0 and FAILS "one version everywhere"** (and
`test_release_check.py::test_repository_is_release_consistent` with it), exactly as on 2.62 (RELEASE-2620-ALL section 3). In gate run
2620r1 this was a hard failure of the gate (RELEASE-2620-ALL section 6.3). **The DRAFT mark must be removed (heading dated
`2026-12-11`) before the gate starts** - in the runner's rebuild commit or one commit before it - or the gate fails on it again. With the
mark removed, the release check's remaining failures on the PC are the two UI-bundle rows (cleared by the runner rebuild) and the tag.

## 4. PC results

Windows PC, Node 24.21.0, `%LOCALAPPDATA%\Programs\Python\Python312` for the scripts (`PYTHONUTF8=1`), venv
`C:\cloude\smplwisebms\.venv` for pytest and the scripts that import the app (run from `smplwise_vms/backend`, `-p no:xdist`,
`SW_WIRE_STRICT=1`). At `36b8c1cc3` unless named; the three merge fixes (section 4.1) were re-checked by the named commands after them, and `release_check.py` re-run at `fafede083` gave the same rows. Smoke per row only (lead, 11.12): the runner gate is the proof.

| check | command | result |
|---|---|---|
| backend i18n | `scripts/i18n_backend_errors.py` | exit 0, without English: 0 (2366 distinct texts) |
| JSON (merge 2) | `json.load` of `error_text_en.json` with a duplicate-key hook | OK, 2456 keys, no duplicate |
| ruff F | `python -m ruff check --select F smplwise` (Python312, ruff 0.17.5) | All checks passed |
| wire types | `scripts/gen_wire_types.py --check` (venv) | exit 0, up to date |
| wire ratchet | `scripts/wire_ratchet.py` (venv) | exit 0, every count equals its baseline (897 unmodelled JSON routes in 118 router modules) |
| API inventory | `scripts/api_inventory.py` (venv) | exit 0, 1996 routes, version 2.63.0 |
| registry | `scripts/project_status.py --write` | PASS, 916 tasks, 1030 requirements |
| release check | `scripts/release_check.py` (at `2dd0622fe`) | exit 1, "NOT ready": **FAIL "one version everywhere"** (CHANGELOG head read as 2.62.0 because of the DRAFT mark - section 3) and **FAIL "git tag for this version"**; WARN (DRAFT head, so not FAIL) "shipped UI bundle built for this version" (`www/arx-sw.js` arx-shell-2.62.0) and "built from these sources" (`www/build-stamp.json` 2.62.0) - cleared by the runner rebuild; WARN "green gate" NOT_CHECKED on the PC. Every other row ok: bridge 0.10.12 copies identical, migrations contiguous (233, last `0233_system_note_keys.sql`), downgrade-safe since v2.62.0 (2 added, 2 backward-compatible), no APK / key / WisKey package tracked, design ratchet (color 1984, px 25500, undefined-token 0, native-dialog 3, native-select 262, native-table 58, hand-switch 160, scroll-container 13), base image, Dockerfile |
| gate tooling (GATE-MEM-2630) | `scripts/gate/selftest_gate_mem_2630.py`, `selftest_engine_sync.py`, `selftest_gate_oom_2590.py`, `selftest_gate_plan_mem_2600.py` | each exit 0, SELFTEST PASSED |
| pytest A: release, version, migrations, wire, error texts | `pytest tests/test_gate_always_run.py tests/test_release_check.py tests/test_version.py tests/test_release_notes_marker.py tests/test_migrations.py tests/test_migration_downgrade_check.py tests/test_wire_drift_2550.py tests/test_wire_ratchet_2480.py tests/test_i18n_errors_en_2520.py tests/test_error_contract_inventory_2490.py` | exit 1: **101 passed, 1 failed** - `test_release_check.py::test_repository_is_release_consistent` on "one version everywhere" (the DRAFT head, section 3; expected, as on 2.62) |
| pytest B: each row's own tests | `pytest tests/test_akuvox_unlock_2621.py tests/test_door_result_2630.py tests/test_dd_style.py tests/test_color_followup_2621.py tests/test_live_h265.py tests/test_live_socket_caps_2440.py tests/test_video_secfix_2520.py tests/test_wall_rooms_2630.py tests/test_wiskey_oneclick_2630.py tests/test_camwall_redesign_2630.py tests/test_camwall_fill_2620.py tests/test_camwall_scale_2590.py tests/test_i18n_sysnotes_2630.py tests/test_recorder_alert_link_2630.py` | exit 1: **360 passed, 1 failed** - `test_i18n_sysnotes_2630.py::test_new_hebrew_only_system_notes_fail` (a row interaction, fixed `d187339d0`, section 4.1); after the fix `test_i18n_sysnotes_2630.py` alone: **13 passed** |
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 (at `36b8c1cc3`, and again after `81daa0c8b`) |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 |
| scripts types | `npx tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| lint | `npm run lint` | exit 0 (and `eslint` on the five files of `81daa0c8b`: exit 0) |
| lazy tags | `node scripts/lazy-tags-check.mjs` | exit 0, OK (2119 files, eager 379, notInEntry 46) |
| unused exports | `node scripts/unused-exports.mjs --enforce` | **exit 1: 6 new file-local exports** (DOOR-RESULT-2630, CAMWALL-REDESIGN-2630) - fixed `81daa0c8b`; re-run exit 0, OK (unreferenced 46, file-local 52 = baseline) |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` (repo root) | exit 0: hard-coded 0 -> 0, missing 20, identical 3, gap 4, placeholder 1, kept 873; `EN_RATCHET.json` unchanged |
| system notes ratchet | `scripts/i18n_system_notes.py` | 46 sites in 14 modules after `d187339d0` (was 43 on the row; section 4.1) |
| unit specs | `npx playwright test -c playwright.unit.config.ts <35 specs> --workers=2`: the rows' unit specs (`unit-akuvox-unlock-2621`, `unit-camera-frame-2630`, `unit-camwall-fill-2620`, `unit-camwall-redesign-2630`, `unit-camwall-scale-2590`, `unit-dark-polish-beds`, `unit-dd-place`, `unit-door-result-2630`, `unit-followups-2610`, `unit-icon-registries`, `unit-live-camera-switch`, `unit-notifications`, `unit-player-ha2612-2590`, `unit-recorder-alert-link-2630`, `unit-recorder-push-help-2600`, `unit-review-2600c-fixes`, `unit-settle-shadow-2630`, `unit-shell-timers`, `unit-still-retry-2630`, `unit-wall-phone-bar-2401`, `unit-wall-rooms-2630`, `unit-wiskey-feed-2600`, `unit-wiskey-oneclick-2630`, `unit-wiskey-stations`) + the 11 `unit-i18n-*` | exit 1: **492 passed, 1 failed** - `unit-i18n-plan-view-2443` "the words shared with the neighbouring tables carry the same English" (CAMWALL-REDESIGN's `'בלי סימון': 'No marks'` vs `'No marking'`) - fixed `fafede083`; re-run of the 11 `unit-i18n-*` + `unit-camwall-redesign-2630`: **114 passed** |
| production build + entry budget | `npx vite build` (to `frontend/dist`, not `www`); `node scripts/bundle-budget.mjs --dir dist --enforce` | exit 0; **entry 650,761 B gzip** (19,239 under 670,000; raw 2,236,625 B); deny-list 0 mock modules |
| evidence smoke (desktop) | `SW_BASE_URL=http://127.0.0.1:4863/ npx playwright test tests/evidence-camwall-redesign-2630.spec.ts tests/evidence-camera-screen-2630.spec.ts tests/evidence-camwall-polish-2630.spec.ts tests/evidence-wall-rooms-2630.spec.ts tests/evidence-door-result-2630.spec.ts --project=desktop --workers=2 --retries=0 --ignore-snapshots` (`vite preview` of that build) | exit 0, **64 passed, 16 skipped** (project-bound). The seven tracked DOOR-RESULT evidence pictures the run rewrote were restored (`git checkout`) |

### 4.1 Merge fixes (row interactions the rows could not see)

- `81daa0c8b` - `unused-exports --enforce`: `DoorRoute`, `RoomCardDoorResult`, `DOOR_SHOWN_MS`, `DOOR_UNKNOWN_SHOWN_MS` (DOOR-RESULT-2630),
  `STACK_MIN`, `WallRoom` (CAMWALL-REDESIGN-2630) are used only in their own file; the `export` keyword dropped (as `fd8cf0932` in 2.62).
- `d187339d0` - the system notes ratchet of I18N-SYSNOTES-2630 (cut before AKUVOX-UNLOCK-2621) counted AKUVOX-UNLOCK's three Hebrew
  `RELEASE_NOTES` constants in `services/intercom_sync.py` (the release route's `note`, computed per request, not stored). Raised with
  `--ratchet --allow-raise` (intercom_sync.py 3; total 43 -> 46) and explained in `docs/changes/I18N-SYSNOTES-2630.md` section 1b.
  Converting those three notes to `sysnote` keys is a follow-up row, not train work.
- `fafede083` - `msg/system-a` `'בלי סימון'` English `'No marks'` -> `'No marking'` (the word `msg/api-plan-view` already uses; the
  i18n consistency spec requires one English per shared Hebrew word). The row's branch would fail the same way on its own (the same two tables and the spec are there; not run on the branch - it did not run
  `unit-i18n-plan-view-2443`). (Correction: that commit's message says "the 13 unit-i18n-* specs"; there are 11 - the 114 tests were
  the 11 `unit-i18n-*` specs and `unit-camwall-redesign-2630`.)
- `89a7324b9` (merge of `fix/2630-onbytes` `eee136442`, found by the lead on the PC after `4f964ee0a`) - COLOR-FOLLOWUP-2621's live
  route passes `on_bytes=` to `relay_ws` for recorder cameras; the fake relay of
  `test_rbac_camera_scope::test_session_downgrade_refuses_and_closes_the_lease` did not take it and failed. The relay stand-ins of
  `test_rbac_camera_scope`, `test_ha_camera_live` and `test_intercom_media` take `**_kw`. Test-only, no product change. The fix
  branch: 6 relay test files, 266 passed (lead); on the merged tree the three changed files: 222 passed, exit 0 (PC, venv,
  `SW_WIRE_STRICT=1`, `-p no:xdist`).

## 5. Scope notes

- The lead's original list said "NOT yet" for `CAMWALL-REDESIGN-2630`, `I18N-SYSNOTES-2630` and `RECORDER-ALERT-LINK-2630`; the lead
  then handed all three over during the assembly (owner: 2.63.0 tonight). The train is complete with them.
- `ECC-READBACK-2630` is registered (TASKS-SYNC-2630) but is not in this train.
- `CAMWALL-REDESIGN-2630` open questions 2-5 are closed by the lead's decisions of 11.12 (its note, step 4); question 5 (PTZ on the
  camera screen) stays a separate row after 2.63.

## 6. Runner steps (the lead's)

1. Remove the DRAFT mark of the CHANGELOG head (date it 2026-12-11; section 3).
2. On the runner `npm run build:addon` from the pushed head (rebuilt `www`, `www-public`, build stamp; `bundle-budget --dir
   ../smplwise_vms/www --enforce`); apply the www patch on the PC as in 2.62 (`release: 2.63.0 - rebuilt UI at <sha>`).
3. Pixel lane on 127.0.0.1, then refresh only what the rows changed (check each by eye; never refresh blindly):
   - `CAMWALL-REDESIGN-2630` step 4: `visual-matrix` `live-wall-ready-{light,dark}-{desktop,tablet}` (and `-mobile` if it moves) - the
     pressed key look, the event rows, the rooms in the tree (the baseline fixture has none - check);
   - `CAMWALL-REDESIGN-2630` step 4: any baseline of the camera screen's settings drawer in the dark scheme (the fact tiles) and of a
     tablet held upright;
   - `CAMWALL-REDESIGN-2630` step 1: `pixel-skin-qa-2403` `wall-icons-crystal-dark-390.png`, `wall-icons-domus-light-390.png` (the
     phone wall's icon row); `pixel-skin-qa-followup-2404` `chip-3col-*-390.png` (the phone wall's tile size); any settings-screen
     baseline that shows the video rows (new rows; none found by name);
   - `CAMWALL-REDESIGN-2630` step 2/3: user-menu baselines taken as a user with `sources.configure` + `system.configure` (the new
     "הוסף מצלמה" row); no baseline opens `#/live/cameras/<id>` by name - check;
   - `WISKEY-ONECLICK-2630`: `evidence-wiskey-package-2590` renders the new one-click line - its baselines;
   - `HEADER-ORDER-2620` expects none (the default tab mode is `tabs`; a placement exists only in dropdown mode) - to be confirmed;
   - `RECORDER-ALERT-LINK-2630`, `DOOR-RESULT-2630`, `I18N-SYSNOTES-2630`, `SETTLE-SHADOW-2630`, `PHONE-LAYOUT-SAVE-2630`: no baseline
     named (SETTLE-SHADOW changes how the pixel specs settle; a newly failing shot there is a timing change, not a picture change).
4. The gate (`~/gate2/release_gate2.sh release/2630-all --full`; the knobs per GATE-MEM-2630, which this train carries - the runner's
   installed engine must equal the tree's, `engine_sync.py`), nothing else heavy on the runner (no WisKey acceptance run beside it -
   memory feedback of 10.12).
5. Release step after the owner's approval: tag `v2.63.0`, merge into main, refresh the addon branch.

### 6.1 Runner results (11.12 evening; runner clock UTC, local = UTC+2)

| step | result |
|---|---|
| runner off the network | Unreachable from about 17:35 local (no ping, no ARP entry). The previous boot's journal ends with a clean power-off: `systemd-logind: Power key pressed short` at 14:46:16 UTC, then `systemd-poweroff` (no panic, no hung task). Its kernel log holds 11 OOM kills, the last at 11:42:50 UTC (`chrome-headless`, during gate 2620r2's low-memory window; GATE-MEM-2630 section 1), the first at 21:20:48 UTC on 10.12 (a `python` process, during gate 2620r1, when the WisKey acceptance run beside it was OOM-killed). The owner power-cycled it; new boot 17:09:37 UTC. Nothing of this release had been started on the runner before it went down |
| health after the boot | 15 GB RAM, 14 GB available, swap 4 GB unused; disk 57% used; failed units: only `systemd-networkd-wait-online` (harmless); no gate / acceptance / Playwright process; no `wkha-*` unit; no queue record |
| GATE-MEM-2630 deploy (section 7 of its note) from a detached checkout `~/work/install-2630` of `938e48056` | idle check clean; dry run rc 0; default set `--apply --suffix .bak_2630` rc 0 (7 installed, 7 backups: `release_gate.py` x3, `release_gate2.sh`, `engine_sync.py` x2, `gate2_select.py`); extra files rc 0 (`runner_queue.py` x2 new, `release_gate.sh`, `gate2_costs.json`, `selftest_gate_mem_2630.py` new, `selftest_gate_oom_2590.py`, `selftest_gate_plan_mem_2600.py`; 4 backups) |
| self-tests (step 3) | in `~/gate2`: `selftest_gate_oom_2590.py`, `selftest_gate_plan_mem_2600.py`, `selftest_gate_engine_2580.py` SELFTEST PASSED; `~/selftest_gate.py` SELFTEST PASSED. Two did not run there as section 7 writes them (a gap in the note, not in the tooling): `selftest_gate_mem_2630.py` part W reads `release_gate.sh` next to itself (installed in `~`, not `~/gate2`; parts M-Q, including the POSIX flock cases, had passed before the traceback), and `selftest_engine_sync.py` is not installed by either `--files` set. Both run from the checkout (`~/work/install-2630/scripts/gate`, the same files: `release_gate.sh`, `runner_queue.py`, `release_gate.py` sha256 equal to the installed ones): `selftest_gate_mem_2630.py` **69 OK, 0 SKIP - SELFTEST PASSED** (the two POSIX-only SKIPs of the PC now run); `selftest_engine_sync.py` **38 OK - SELFTEST PASSED** |
| queue + drift (step 4) | `runner_queue.py status`: free (rc 0); `engine_sync.py check --ref origin/release/2630-all`: installed gate tooling matches `938e48056` (engine sha256 `8764ba10a025`) |
| `~/gate_clean.sh` | rc 0; freed 2.7 GB (95 GB free, 58% used); removed the 2.62 gate checkout `gate-release-2620-all`; its `runner_tmp_clean.sh` step skipped ("a gate/nightly run is active") because the cron push watcher held the shared tests lock for its 5-minute pass - only the scratch cleanup was skipped |
| `npm run build:addon` at `938e48056` (`~/work/r2630b.sh`) | rc 0; package-lock identical; 403 source maps archived (none shipped); build stamp 2248 inputs, version 2.63.0; entry **650,724 B gzip** (`--enforce` OK); `release_check.py` on the runner: FAIL only the tag. Patch 17,411,918 B (395 files) applied on the PC: tree `e744aa697` equal on both sides (www `c2dee97a42c2`, www-public `f2ad708f558a` unchanged since 2.62.0); committed as `74fe7a146`. `release_check.py` on the PC then: FAIL only "git tag for this version" (and the green-gate WARN NOT_CHECKED, no `~/smplwise-results` on the PC) |
| pixel lane (`-g pixel-stable`, desktop + tablet + mobile, 4 workers, 127.0.0.1) on the dist of `938e48056` | rc 1: **612 passed, 366 skipped, 10 failed** (7.3 min): `visual-matrix` `live-wall ready` light / dark on desktop, tablet AND mobile (6); `pixel-skin-qa-2403` `wall-icons-{crystal-dark,domus-light}-390` (2); `pixel-wiskey-stations.spec.ts:139` "the release confirmation, and the sent result" on desktop and mobile (2). No other failure: `HEADER-ORDER-2620` moves no baseline (confirmed); `pixel-skin-qa-followup-2404` `chip-3col-*-390` ran on mobile and PASSED (the row expected a change; none - not refreshed); no user-menu or camera-screen drawer / upright-tablet baseline failed (none of the pixel shots shows the new "הוסף מצלמה" row or the camera screen); `evidence-wiskey-package-2590` has no `toHaveScreenshot` baseline at all (its pictures are `WP_SHOTS` evidence only) |
| the 4 screenshot specs outside `-g pixel-stable` (`pixel-audit30g-video`, `pixel-dialog-toplayer-2381`, `pixel-frigate-f2b-2405`, `pixel-wiskey-r8-2520`), 3 projects, no `-u` | rc 0: 52 passed, 26 skipped |
| review by eye (PC) | `live-wall ready`: the CAMWALL-REDESIGN wall - one toolbar row (area dropdown, "עוד", full wall), the "by screen" count (`ui.wall_count` 0: 9 tiles in 3 x 3 on desktop / tablet, 2 columns on the phone instead of 4 tiles), no side tree (a 1600 px+ panel; the desktop project is 1440); light and dark alike. `wall-icons`: the phone wall's icon row is now tiles / list + "עוד" (the row's step 1). **`stations-classic-sent-{1440,390}`: NOT named by the rows** - the only change is the result line's words `פתיחה נשלחה · הפקודה התקבלה · 11:14` -> `פתיחה נשלחה · הפקודה התקבלה בעמדה · 11:14` (188 px on desktop), the `sentAt` text of `i18n/wiskey-stations.ts` changed by AKUVOX-UNLOCK-2621 (`4832ec677`) / DOOR-RESULT-2630 (`19c54b516`) and listed in the CHANGELOG ("הפקודה התקבלה בעמדה"); AKUVOX-UNLOCK-2621's note section 6 says "no visual change beyond a result line's words" without naming this shot. Refreshed as an intended copy change. Observation (not a regression of a baseline, no change made): on the phone wall the "הנתונים אינם עדכניים" chip of a stale tile covers most of that tile's "דמו" badge |
| refresh (`~/work/r2630u.sh`) | `--update-snapshots=changed` on exactly those three selections, 3 projects: 10 files changed (`live-wall-ready-{light,dark}-{desktop,tablet,mobile}`, `wall-icons-{crystal-dark,domus-light}-390-mobile`, `stations-classic-sent-1440-desktop`, `stations-classic-sent-390-mobile`), each byte-identical to the lane's reviewed `-actual` image; verify of the whole three spec files (`visual-matrix`, `pixel-skin-qa-2403`, `pixel-wiskey-stations`) on desktop / tablet / mobile without `-u`: rc 0, **97 passed, 20 skipped**. The patch applied on the PC; the 10 files' sha256 equal on both sides |

### 6.2 Gate run 2630r1 (full tier at `0c348b87f`)

`GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2630-all --full` at `0c348b87f` (the pushed head: the
rebuilt UI, the refreshed baselines and this note up to section 6.1), under `setsid nohup`, started **2026-12-11 17:41:27 UTC (19:41:27
local)**, pid 54666; it holds the runner queue (`runner_queue.py status`: BUSY - release gate "release/2630-all"). The push watcher was
checking `pilot/CAMWALL-REDESIGN-2630` (a backend step) at 17:40; the starter (`~/work/r2630g.sh`) set `~/.gate-pending` (the
documented yield flag), waited 80 s for the watcher's in-flight step to release the shared tests lock, removed its flag and started the
gate (which sets its own). Plan lines: engine sync - the installed engine equals the tree's (sha256 `8764ba10a025`); backend lint lane
(ruff F): 0 findings; base `v2.62.0`; time limit 17,400 s (290 min) = max(derived full cap 14,400 s, estimate high 232 min x 1.25);
memory plan: "14769 MB available: 3 backend shard(s) x 2991 MB + 1200 MB reserve + 400 MB /dev/shm + 2000 MB kept free leave room for 2
of the 10 requested Playwright worker slots (1000 MB each); the cap rises as shards end". Log `~/smplwise-results/gate2_2630_run2630r1.log`.
A read-only memory log (`~/work/memwatch2630r1.sh` -> `~/smplwise-results/memwatch_2630r1.log`: available / free / used / swap / load1
every minute, `LOW` under 3 GB, the minimum at the end; it ends with the gate). Nothing else heavy on the runner (no WisKey acceptance).

### 6.3 Gate run 2630r1 result: FAIL - one real product regression; NOT published

**2630r1**: FAIL, 17:41:42 - 20:26:45 UTC, wall 165 min (limit 290). `release_check` rc 0 (only the tag), tsc / build / fe-static
pass; backend: 0 failures (2 flaky, passed alone: `test_gate_speed::test_plan_runs_nothing_and_prints_both_schedules`,
`test_presence::test_config_and_people_answer_while_the_write_lock_is_held`); preview 28,420 passed / 4 failed, dev 1,316 / 1, fixture
321 / 3, visual 72 / 0, pixel 526 / 0. Memory: no OOM kill (kernel log); the guard's lowest MemAvailable 1,250 MB (t + 2,425 s, ~18:22
UTC), memwatch's minute samples: lowest 1,579 MB at 18:21:18 UTC, 15 samples under 3 GB; balanced shards peaked at 4,683 / 4,157 /
3,604 MB RSS (the plan reserved 2,991 MB each; sum peak 12,180 MB); swap barely used. Report
`~/smplwise-results/gate_release-2630-all_0c348b87f.{json,md,gate2.md}`.

| failure | class | evidence (runner, idle, after the gate) | action |
|---|---|---|---|
| 3 hard: spec lint (`lint_spec_waits.py`) - a geometry read after a click with no animation wait: `evidence-camera-screen-2630:250`, `evidence-camwall-polish-2630:156`, `evidence-wall-rooms-2630:109` | stale spec (the rows' new specs) | - | fixed on `fix/2630r1` (`051f5c9e6`): `settle(page)` before the measures; `--new-since v2.62.0`: 0 findings |
| `unit-diag-tabs-2440:152` x3 "source-size budget of the settings screen's own chunk": 591,609 > 575,000 | stale budget (train content) | v2.62.0: 40 modules 564,839 B; head: 41 modules 591,609 B. The screen's wall rows (CAMWALL-REDESIGN-2630) import `DENSITY_STEPS` / `eventMarkMinutes` / `flagSetting` / `wallModeOf` from `screens/wall-layout.ts`, which brings `wall-layout.ts` (+15,772 B) and `wall-filter.ts` (+5,683 B); `system-diagnostics.ts` +6,661 B; `recorder-push-help-lazy.ts` (-1,346 B) moved to the entry. No card back in the chunk | budget 621,000 (measured + ~5 %, as RELEASE-2438 / RELEASE-2590) on `fix/2630r1`; PC: the spec 6 passed. (A lazy split would mean moving the four helpers into a small module of their own - product code, not done here) |
| `evidence-fix-video-2570:173` [desktop] schedules bulk: the page-2 schedule still enabled after "הושבתו 1" (failed in the pool and in its retry, both under the gate's load) | load-sensitive, not reproduced | alone on the preview: 1 passed, then `--repeat-each=5`: 5 passed; neither the schedules screen nor its mock changed since v2.62.0 | none |
| `evidence-header-order-2620:428` [desktop, dev lane] wall `/live/wall` 1100 ltr "no jump on entering the route" (M3): 2-3 frames in placement 4 (title on 2 lines) before settling at placement 1 / `collision` | Vite dev server timing | the production build (preview): `--repeat-each=3` 3 passed; the dev server: 2 failed / 1 passed; all 36 M3 jump cases on the dev server: 35 passed, only this one failed. The spec needs the dev server (its header says so), so the gate runs it there | none - for the lead: on the dev server the wall's modules arrive over several frames after the title; the shipped build shows no jump. Options: warm the wall's module graph in the spec before recording, or a quarantine entry with a ticket |
| **`evidence-nvrless-cameras-2412:339` x3 (fixture lane, real backend)**: after saving the video source dialog, `live-camera [data-camera-source-msg]` ("נשמר") never appears | **REAL PRODUCT REGRESSION (CAMWALL-REDESIGN-2630)** | `components/camera-source-dialog.ts` raises `close` with `bubbles: true, composed: true` (line 214, also after a save, line 256); since CAMWALL-REDESIGN the dialog is rendered INSIDE the camera settings drawer (`renderDrawer` -> `renderSource`), and `live-camera` closes the drawer on any `close` that reaches `<sw-drawer ... @close=${() => (this.gear = false)}>`. Reproduced on the preview (mocked API, a temporary spec, not committed): drawer open (`aria-expanded` true, body 1) -> open the source dialog -> "ביטול" -> drawer CLOSED (`aria-expanded` false, body 0). So every close of the source dialog (cancel or save) also closes the settings drawer, and the "נשמר" status after a save is never seen. Up to 2.62 the settings were an accordion in the page, so the bubbling `close` was harmless | **stop** (lead, 11.12: a real product regression -> stop and report). Not fixed here (product code). The likely one-line fix: the drawer's handler acts only on its own event (`e.target === e.currentTarget`), or the dialog stops its `close` from leaving it; any other dialog inside the drawer that raises a bubbling `close` (rename, reboot, OSD) should be checked the same way |

`fix/2630r1` (`051f5c9e6`, test-only, pushed) is NOT merged into the train: the gate is not re-run and nothing is published until the
product regression is fixed (lead's decision). After that fix: merge `fix/2630r1` and the fix, then a FULL re-run (the hard failures
need one).

### 6.4 Gate run 2630r2 (full tier at `ef4bb6261`)

Lead's decisions of 11.12 night; the steps by the release operator (op2630b). Runner clock UTC, local = UTC+2.

- **The train at `cbf21f36f`** = the run-1 head `0c348b87f` + `0510cff35` (sections 6.2 / 6.3) + the product fix `a9ce6df8a` (the
  camera settings drawer closes only on its own `close` event - the 2630r1 regression of `evidence-nvrless-cameras-2412:339`) + the
  merge of `fix/2630r1` (`051f5c9e6`: the three spec lint hard failures, the settings chunk budget 575,000 -> 621,000).
- **`9b03efe0a` quarantine** (`gate_quarantine.py add`): match `evidence-header-order-2620.spec.ts:428 [desktop] wall /live/wall 1100
  ltr:`, category `dev`, ticket `HEADER-ORDER-WARMUP-2631`, owner lead, added 2026-12-11, **expires 2026-12-18**. The lead asked for
  2026-12-31; the owner rule (ENTRY-CHECK-2310, `gate2_verdict.MAX_QUARANTINE_DAYS` = 7) refuses a longer entry and the loader would
  ignore it, so the 7-day maximum. The runner's live list `~/gate2/gate2_quarantine.json` (equal to the repository copy before; backup
  `gate2_quarantine.json.bak-20261211`) was replaced by the committed file (sha256 `d4a74c66075e`): `gate_quarantine.py check` 1 active,
  0 expired, 0 invalid; applied to the 2630r1 report it marks exactly that item quarantined (hard 3, real 7, quarantined 1). The test
  still runs; only when EVERY failure is quarantined does the wrapper re-run those tests alone once, and a second red is a real failure
  (the case failed 2 of 3 alone on the dev server in 2630r1, so that re-run is not a formality). The fix (warm the wall's modules before
  recording) goes to 2.63.1 under the same ticket (not yet in `management/tasks.json`).
- **`ef4bb6261` rebuilt UI**: `~/work/r2630b2.sh 9b03efe0a` started through `runner_queue.py run --kind build` (queued 21 min behind the
  WisKey acceptance run `wkha-akd908-outer`; started 21:33:40): `npm run build:addon` rc 0, package-lock identical, 403 source maps
  archived (none shipped), build stamp 2248 inputs, version 2.63.0; entry **650,725 B gzip** (`bundle-budget --enforce` OK);
  `release_check.py` on the runner: FAIL only the tag. Patch 6,180,760 B (372 files) applied on the PC: tree `401cd3ea6` equal on both
  sides (www `ce1e7a7f9f3f`, www-public `f2ad708f558a` unchanged). `release_check.py` on the PC: FAIL only "git tag for this version"
  (the green-gate WARN NOT_CHECKED, no `~/smplwise-results` on the PC).
- **Pixel**: no separate pixel lane run and no baseline refreshed - the drawer fix moves no baseline by design; the gate's own pixel
  lane is the check.

Start: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2630-all --full` at `ef4bb6261`, by `~/work/r2630g2.sh`
under `setsid nohup`, **2026-12-11 21:36:30 UTC (23:36:30 local)**, pid 789711 (the queue was free, the shared tests lock free at
once); it holds the runner queue (BUSY - release gate "release/2630-all"). Plan lines: engine sync - the installed engine equals the
tree's (`8764ba10a025`); backend lint lane (ruff F): 0 findings; base `v2.62.0`; time limit 17,400 s (290 min); memory plan "14730 MB
available: 3 backend shard(s) x 2980 MB + 1200 MB reserve + 400 MB /dev/shm + 2000 MB kept free leave room for 2 of the 10 requested
Playwright worker slots (1000 MB each); the cap rises as shards end". Log `~/smplwise-results/gate2_2630_run2630r2.log`; read-only
memory log `~/work/memwatch2630r2.sh` -> `~/smplwise-results/memwatch_2630r2.log` (as in 6.2). Nothing else heavy on the runner.

### 6.5 Gate run 2630r2 result: FAIL - only the quarantined dev-lane case, red twice; test-only fix, NOT published

**2630r2**: first run 21:36:41 - 00:22:45 UTC, wall 166 min (limit 290): engine verdict fail, gate-2 verdict "FAIL (quarantined
tests only)". `release_check` rc 0 (only the tag), tsc / build / fe-static / addon build pass; backend **48,705 passed, 0 failed** (3
flaky, passed alone: `test_gate_speed::test_plan_runs_nothing_and_prints_both_schedules`,
`test_presence::test_config_and_people_answer_while_the_write_lock_is_held`, `test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four`);
preview **28,422 / 0** (2 flaky); fixture **324 / 0**; dev **1,314 / 1** (2 flaky); visual **72 / 0**; pixel **525 / 0** (1 flaky:
`pixel-mb-filter-2520:30` tower B dark). The camera drawer regression of 2630r1 (`evidence-nvrless-cameras-2412:339`) passed. The one
failure: `evidence-header-order-2620.spec.ts:428 [desktop] wall /live/wall 1100 ltr` (M3), quarantined (6.4), so the wrapper re-ran
it alone on the same sha (00:23 - 00:39 UTC, targeted: 1 spec, 990 s): **red again** ("first entry: painted frames before the settled
placement" - 2 frames at placement 4 / 2 lines, then placement 1 / `collision`; the check allows 1) - a second red is a real failure:
gate-2 FAIL, exit 1. Reports `~/smplwise-results/gate_release-2630-all_ef4bb6261.{gate2-first.json,gate2-first.md,gate2.md,gate2-rerun.md}`.
Memory: no OOM kill (kernel log since 21:30 UTC: 0); the guard's lowest MemAvailable 970 MB; memwatch's minute samples: lowest
**1,037 MB at 22:19:21 UTC**, 19 samples under 3 GB (the shard phase); balanced shards peaked at 3,845 / 4,400 / 3,311 MB RSS (2,980
reserved each); swap at most ~490 MB. The guard held a job several times ("memory recovered after ~150 s") and kept the wide jobs
waiting until the shards ended (~22:28 UTC), as planned.

Classification and evidence (runner, idle, 12.12, through `runner_queue.py run --kind spec-check`; `~/work/r2630w_out`, `~/work/r2630p_out`):

| run | environment | wall 1100 ltr M3 case |
|---|---|---|
| the spec at `ef4bb6261`, `--repeat-each=6`, 1 worker | Vite dev server | 1 failed, 5 passed |
| the spec + the wall's lazy chunks loaded first (`whenScreen` of the app's `WARM_SCREENS`, the lead's suggested warm-up), `--repeat-each=10` | Vite dev server | **4 failed**, 6 passed - same signature (2 frames) |
| the spec at `ef4bb6261`, `--repeat-each=10` | production build (`npm run build` + `vite preview`) | **10 passed** |
| the whole spec, 3 workers | production build | **140 passed** |

So the module waterfall is not the cause (the warm-up was dropped, not committed); the dev server's unbundled dev-mode code paints a
frame the shipped build does not. Not a product regression of the shipped build on this evidence; the 2-frame title on a slow
machine stays a product question for 2.63.1 (ticket `HEADER-ORDER-WARMUP-2631`). Fix on `fix/2630r2` (test-only, pushed), merged
`7257f220c`:

- `ad954a856` - the spec's header comment no longer names the dev server (the gate's `DEV_HDR` marker), so the gate runs it in the
  preview lane on the production build, desktop only ("one project"; the spec skips the other projects itself); comments only, no
  assertion, wait or threshold changed. The gate's classifier (replicated): before `dev [desktop]`, after `rest [desktop]`.
- `914594fdc` - the quarantine entry follows the spec: match `evidence-header-order-2620.spec.ts:432 [desktop] wall /live/wall 1100
  ltr:` (the test moved from line 428 to 432), category `*`; ticket, owner, added 2026-12-11 and expires 2026-12-18 unchanged.
  `gate_quarantine.py check`: 1 active, 0 invalid.

A real failure needs a full run: **gate run 2630r3** at the merged head (section 6.6).

### 6.6 Gate run 2630r3 (full tier at `3db899d80`)

Before the run: the runner's live quarantine list replaced by the committed file of `914594fdc` (sha256 `06c83639171a`, both sides;
backup `gate2_quarantine.json.bak-20261212`): `gate_quarantine.py check` 1 active, 0 invalid. `engine_sync.py check --ref
origin/release/2630-all`: the installed engine matches `3db899d80` (no gate tooling changed since 6.4). No UI rebuild: the changes since
`ef4bb6261` are a spec, the quarantine list and this note - none is a build-stamp input (`frontend/scripts/build-stamp-inputs.json`);
`release_check.py` on the PC at `3db899d80`: FAIL only "git tag for this version". `~/gate_clean.sh` rc 0 (104 GB free, 54 % used).
No pixel refresh (the gate's pixel lane is the check, as in 6.4).

Start: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2630-all --full` at `3db899d80`, by `~/work/r2630g3.sh`
under `setsid nohup`, **2026-12-12 01:09:42 UTC (03:09:42 local)**, pid 1492746 (queue free, tests lock free at once); it holds the
runner queue. Plan lines: engine sync - installed equals tree (`8764ba10a025`); ruff F 0 findings; base `v2.62.0`; time limit 17,475 s
(291 min); memory plan "14722 MB available: 3 backend shard(s) x 2980 MB + 1200 MB reserve + 400 MB /dev/shm + 2000 MB kept free leave
room for 2 of the 10 requested Playwright worker slots (1000 MB each); the cap rises as shards end". Log
`~/smplwise-results/gate2_2630_run2630r3.log`; memory log `~/work/memwatch2630r3.sh` -> `~/smplwise-results/memwatch_2630r3.log`.

### 6.7 Gate run 2630r3 result: FAIL - one pixel shot under load (41 px of 40); NOT published

**2630r3**: 01:09:51 - 03:52:08 UTC, wall 162 min (limit 291); gate-2 verdict FAIL, exit 1. `release_check` rc 0 (only the tag), tsc /
build / fe-static / addon build pass; backend **48,706 / 0** (2 flaky, the same two as 2630r2); preview **28,563 / 0** (1 flaky:
`evidence-secrets-card:115` [tablet]) - `evidence-header-order-2620` now in the preview lane: **140 / 0** under the gate's load (the
M3 wall case included; the quarantine entry was not needed); fixture **324 / 0**; dev **1,177 / 0**; visual **72 / 0**; pixel **524 /
1** (1 flaky, `pixel-mb-filter-2520:30` as in 2630r2). The one failure: `pixel-home-next-2500.spec.ts:62 [desktop]` "wall notice board,
all dark" - **41 pixels different, the spec allows 40** (`maxDiffPixels: 40`), in the pool and in its retry alone (both 41).
Memory: no OOM kill; the guard's lowest MemAvailable 1,013 MB; memwatch lowest **1,288 MB at 01:50:34 UTC**, 18 samples under 3 GB;
shards peaked at 3,499 / 3,893 / 3,973 MB RSS. Reports `~/smplwise-results/gate_release-2630-all_3db899d80.{json,md,gate2.md}`.

Classification: **load-sensitive pixel shot, not a product change.** The UI sources are byte-identical to 2630r2's (`ef4bb6261` ->
`3db899d80` changed one spec's comments, the quarantine list and this note), where the same shot passed (pixel 525 / 0), as in 2630r1
(526 / 0); the page runs on a fixed clock (`page.clock.setFixedTime`, 2026-11-24) and mocked data. On the runner right after the gate
(`~/work/r2630x.sh 3db899d80`, production build, `runner_queue.py run --kind spec-check`): `pixel-home-next-2500` desktop + mobile
`--repeat-each=2` **20 passed**. The gate's diff images were not kept, so what the 41 pixels are was not seen. No baseline refreshed
(not caused by this train's changes; not reviewable without the picture). A candidate for the lead: a quarantine entry with a ticket
(it passes alone), or a wait for the board's settled paint before the shot.

The nightly full run on `main` (`a7d43e968`, cron 02:00 UTC, waiting for the tests lock) started at 03:52:38 UTC when 2630r3 released
it, and holds `~/.smplwise-tests.lock` (last nightly: 145 min); a gate cannot start beside it (`release_gate2.sh` takes that lock with
`flock -n`). Operator's decision (the second re-run the lead left to the operator, ending before ~12:00 local): **gate run 2630r4** at
the pushed head, started by `~/work/r2630g4.sh` as soon as the nightly releases the lock (it waits up to 4 h; expected start ~06:20 UTC,
end ~09:10 UTC = ~11:10 local), not after 07:00 UTC. Nothing is stopped; nothing is published unless it is green.

**2630r4 was not started.** The nightly's engine run ended at 06:24 UTC (PASS, 152 min: backend 48,435 / 0, preview 28,058 / 0,
dev 1,165 / 0, fixture 324 / 0, pixel 526 / 0 - `pixel-home-next-2500` included), but the nightly then started its weekly report-only
coverage lane (Saturday, `coverage_lane.sh`, cap 3,600 s), which keeps `~/.smplwise-tests.lock` until ~07:24:42 UTC (9 % done after
26 min, so it ends at its cap). A full gate started then ends at ~10:10 - 10:30 UTC (12:10 - 12:30 local), after the lead's limit. The
operator stopped its own starter at 06:51 UTC and removed the `~/.gate-pending` flag it had made; the nightly was not touched.
**2.63.0 is NOT published** (no tag, `main` and `addon` untouched, no INBOX line). For the lead: the train head is product-green in
2630r2 and 2630r3 (every product failure fixed; the remaining reds are one dev-lane frame check, now on the production build and green
there, and one pixel shot 1 px over its limit under load, green alone 20 of 20). Next: a quarantine decision on
`pixel-home-next-2500.spec.ts:62 [desktop] wall notice board, all dark` (ticket + <= 7 days) and gate run 2630r4 on a free runner
(`GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2630-all --full`, ~165 min), then the release step of
section 6 (pre-approved after a green full gate).

### 6.8 Gate run 2630r4 (full tier at `e17838031`)

Lead decision (12.12 morning) after 6.7: quarantine the pixel shot, run gate 4, publish on green, no time cutoff. Before the run:
`gate_quarantine.py add` for `pixel-home-next-2500.spec.ts:62 [desktop] pixel-stable: home next (wall notice board, wall settings) >
wall notice board, all dark` (category pixel, ticket PIXEL-NOTICE-DARK-2631, owner lead, added 2026-12-12, expires 2026-12-18 - the
7-day rule; reason: 41 px against a 40 px limit only under pool load, 20/20 on the idle runner and green in the nightly of 12.12, UI
sources identical to 2630r2, where it passed), committed as `e17838031`. The runner's live list replaced by that file (sha256
`8ad5a8487d85`, both sides; backup `gate2_quarantine.json.bak-20261212b`): `gate_quarantine.py check` 2 active, 0 expired, 0 invalid;
`gate2_verdict.classify` of the 2630r3 report with the new list: 0 hard, 0 real, the one red case quarantined. No UI rebuild (the
change is the quarantine list only, not a build-stamp input); `release_check.py` on the PC at `2647337e5`: FAIL only "git tag for this
version" (green-gate line NOT_CHECKED on the PC). The nightly on main ran to its end untouched (engine run green 06:24 UTC, then the
weekly coverage lane until its cap).

Start: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2630-all --full` at `e17838031`, by `~/work/r2630g4b.sh`
(waits for the tests lock, no cutoff) under `setsid nohup`, **2026-12-12 07:25:04 UTC (09:25:04 local)** - the moment the nightly's
coverage lane released the tests lock (probe 84, ~1,680 s of waiting) - pid 3095435; it holds the runner queue. Plan lines: engine sync
- installed equals tree (`8764ba10a025`); ruff F 0 findings; base `v2.62.0`; time limit 17,475 s (291 min); memory plan "14731 MB
available: 3 backend shard(s) x 2983 MB + 1200 MB reserve + 400 MB /dev/shm + 2000 MB kept free leave room for 2 of the 10 requested
Playwright worker slots (1000 MB each); the cap rises as shards end". Disk 66 GB free (71 % used). Log
`~/smplwise-results/gate2_2630_run2630r4.log`; memory log `~/work/memwatch2630r4.sh` -> `~/smplwise-results/memwatch_2630r4.log`.

### 6.9 Gate run 2630r4 result: PASS - 2.63.0 is published (owner pre-approval)

Verdict **PASS** (engine verdict pass, tier L, full; wall 163 min; engine 07:25:30-10:09:03 UTC, i.e. 09:25-12:09 local): 0 hard
failures, 0 test failures, 0 quarantined failures, 7 flaky (failed once, passed alone). Report
`~/smplwise-results/gate_release-2630-all_e17838031.md` (+ `.json`, `.gate2.md`).

| lane | passed / failed | flaky |
|------|-----------------|-------|
| requirements, tsc, build, fe_static (3), release_check, addon_build | all pass | 0 |
| backend lint (ruff F) | 0 findings | - |
| backend (3 shards) | 48,704 / 0 | 4 |
| preview | 28,563 / 0 | 1 |
| dev | 1,177 / 0 | 0 |
| fixture | 324 / 0 | 0 |
| visual | 72 / 0 | 0 |
| pixel | 524 / 0 | 2 |

Flaky, each green when re-run alone: preview `evidence-wiskey-people-native.spec.ts:100 [desktop]` (every server-side filter becomes a
query parameter); pixel `pixel-home-next-2500.spec.ts:62 [desktop]` (wall notice board, all dark - the PIXEL-NOTICE-DARK-2631 case: it
went red once in the pool and passed alone, so it counts as flaky and the quarantine did not decide the verdict) and
`pixel-mb-filter-2520.spec.ts:30 [desktop]` (home notice board on tower B dark - also flaky in 2630r3); backend
`test_gate_speed.py::test_plan_runs_nothing_and_prints_both_schedules` and `test_presence.py::test_config_and_people_answer_while_the_write_lock_is_held`
(both also flaky in 2630r3), `test_notify_channels.py::test_rule_alerts_are_notifications_folded_and_acknowledged_both_ways`,
`test_adoptr6_295.py::test_wr6_01_a_previous_receipt_is_never_the_receipt_of_a_later_local_mismatch[first0-result]`. The
header-order M3 case (HEADER-ORDER-WARMUP-2631) did not go red: the spec ran on the preview lane. Quarantine list at the verdict: 2
active, 0 expired, 0 invalid (both entries expire 2026-12-18; the 2.63.1 train carries both tickets).

Memory (environment, not product): memwatch minimum 1,341 MB available at 08:00:55 UTC (while the three backend shards ran), 17 samples
under 3 GB, swap at most ~1.1 GB, no OOM (kernel log clean); the memory guard held new Playwright jobs several times and each resumed
within 90 s. Backend shards ended ~08:12 UTC; the pool ran at 10 of 10 slots after that.

Publish (pre-approved by the owner after a green full gate; no HA restart, no lab/NMC install): annotated tag `v2.63.0` on this
commit (a docs-only commit on top of the gated `e17838031`, as in 2.62.0), merge into `main` (`merge: release 2.63.0 (v2.63.0) into
main`), refresh of the `addon` branch from the tag (`smplwise_vms` + `repository.yaml`, no `.map` files), and the WisKey INBOX
line `arx-2.63.0-released` (kind `arx-release`). The WisKey bundle (WISKEY-BUNDLE-2631) is not in 2.63.0. `~/gate_clean.sh` after
the gate is **deferred** (coordinator, 12.12 ~10:15 UTC): a WisKey acceptance run took the runner queue right after the gate ended
(~10:11 UTC) and a second one follows it; the coordinator runs the clean-up in the next idle window. Publishing needs no runner.

## 7. NOT_RUN

- On the PC: the full backend suite (only section 4's files), the full unit lane (only the rows' unit specs and the i18n units),
  the evidence specs on tablet / mobile and every evidence / layout spec not named in section 4 (e.g. `evidence-header-order-2620`,
  `layout-dropdown-fit`, `evidence-wiskey-package-2590`), every pixel comparison (Linux baselines), the `www` rebuild (the
  runner's), `build_guide.py --check`, `selftest_entry_check.py` and the other gate self-tests not named in section 4.
- Anything on a device, the lab, a site, a recorder, a station, WisKey or the WisKey download service (the one-click flow was tested by
  its row against a local fake service only).
- A real phone / tablet, Firefox / Safari.

## 8. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`). The two migrations are additive and downgrade-safe (older code never
reads `camera_rooms` or the three `*_i18n` columns). Reverting `CAMWALL-REDESIGN-2630` or `HEADER-ORDER-2620` restores the old defaults
for installations that never saved the keys; the new `ui.wall_*` keys are then unread. An installation goes back to 2.62.0 by restoring
the "auto-pre-upgrade" backup "before upgrade 2.62.0 -> 2.63.0".
