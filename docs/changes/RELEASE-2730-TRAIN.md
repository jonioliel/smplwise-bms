# RELEASE-2730-TRAIN - the 2.73 train: Tenant Relations payments by size, the number watch week, a resident who left, the notice link, card keys and demo data; the gate's hostname, limits and visibility; a sign-in that replaces an Arx session

Prepared on 2026-12-19 on the PC (the server came back at the end; nothing ran on it from this train). Branch `release/2730-all` (local `train/2730-all`, worktree `C:\cloude\wt-train-2730`;
`frontend\node_modules` is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `origin/release/2720-all` at
`8449ef1a9` (2.72 after its first gate run's fix and the registry rows; 2.72.0 was published later from `26848937f`, which the train
merged at the end - section 1). Twenty-two branches merged with `--no-ff`, no rebase, no force. **The test server was not contacted** (no `r.sh`, no `scp`, no watch file):
every check below ran on the PC through `run_heavy.sh`; everything that needs the server is NOT_RUN with its command (section 7).
No install, no site or device contact. Not tagged, not published, no gate started. `management/*.json` is not edited (the lead
updates it at the publish).

## State and next step

**Merged, released in the train, built and checked on the PC; NOT gated.** Head **`2e9e4c4a7`** pushed to `release/2730-all` (a new
branch, no force; the documents commit after it changes `docs/` only). Twenty-two rows and the published 2.72.0 are in. On the PC:
backend job 1 (940 tests, 0 failed), frontend jobs 1, 2 and 4 (units 223 + 74 + 91 passed; evidence 115 + 2 + 90 passed), the build,
`release_check` ready. **Known before the gate:** (1) row 12's new studio assertion fails steadily on the tablet and the phone (section 5)
- the gate fails on it until the row is fixed; (2) the re-run of `tsc` for the tests after the fix `e5846a312`, backend job 2 and
frontend job 5 did not run on the PC (section 7). Next step: the lead installs the gate engine and starts tr2730r1 (section 8).

**2.73 does not ship without `pilot/TENANTS-NUMBER-CHANGE-HISTORY-2730`.** The train's review found two blocking findings in
TENANTS-PRIVACY-PHONE-SWAP-2730; they are fixed on that separate branch (with findings 3, 8 and part of 9), on top of
TENANTS-PRIVACY-DEPARTED-2730. This train merged PHONE-SWAP and DEPARTED as planned and did not fix the findings itself; the branch
joined the train while it ran and **is merged (row 21, `8e3bdc948`)**. Whoever takes PHONE-SWAP or DEPARTED out of 2.73 must take
row 21 out too, and the reverse.

## 1. Contents (merge order)

| # | Row | Branch head | Merge commit | Base of the row branch |
|---|---|---|---|---|
| 1 | AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 | `cf488ea49` | `cafcea860` | `bc0652bb2` |
| 2 | GATE-FLAKES-2720 | `f9ba30ff3` | `08f513843` | `16ea8c3cf` |
| 3 | GATE-PUBLIC-HARDEN-2730 | `11a40f87a` | `76a766c6e` | `57d805184` |
| 4 | GATE-EDGE-VISIBILITY-2730 | `ec115a565` | `9057dec92` | `57d805184` (on PUBLIC-HARDEN) |
| 5 | PUBLIC-ORIGIN-SPLIT-2730 | `9df7e5103` | `3ac3fceb5` | `57d805184` |
| 6 | TENANTS-PAY-BY-SIZE-2730 | `1daac456c` | `c381699fd` | `6e65fd33c` |
| 7 | TENANTS-MOVE-PAY-DATES-2730 | `76d69c3a8` | `8600c9751` | `6e65fd33c` (on PAY-BY-SIZE) |
| 8 | TENANTS-PRIVACY-PHONE-SWAP-2730 | `6b4352632` | `86cad90e8` | `bc0652bb2` |
| 9 | TENANTS-PRIVACY-DEPARTED-2730 | `dd5bf5f7a` | `95bc3086b` | `bc0652bb2` (on PHONE-SWAP) |
| 10 | TENANTS-PRIVACY-NOTICE-LINK-2730 | `4cdd89827` | `0c37d19c3` | `bc0652bb2` |
| 11 | TENANTS-DEMO-2730 | `88411e3aa` | `ae6e5f8a2` | `bc0652bb2` |
| 12 | STUDIO-ISO-WALL-SEGMENT-2730 | `3802a3d72` | `eba4f7dca` | `16ea8c3cf` |
| 13 | TENANTS-CARD-DEVICE-BUTTONS-2730 | `0cad487cb` | `6cf2e62d1` | `57d805184` |
| 14 | TENANTS-IMPORT-SAME-FILE-UNITS-2730 | `2c4e34a57` | `3617143b4` | `57d805184` |
| 15 | GATE-ANCHOR-RELCHECK | `9ea9bb657` | `a29fa3f46` | `bc0652bb2` |
| 16 | TENANTS-EDITOR-PHONE-FIT-2730 | `833a642cb` | `2fb45b0ac` | `76d69c3a8` (MOVE-PAY-DATES) |
| 17 | ADDON-OPTION-TRANSLATIONS-2730 | `1eec17990` | `850a9a698` | `8449ef1a9` |
| 18 | VENDOR-PORTAL-ORIGIN-CHECK-2730 | `d645b3ba2` | `4c9608c87` | `9df7e5103` (PUBLIC-ORIGIN-SPLIT) |
| 19 | TENANTS-IMPORT-AREA-COLUMN-2730 | `d04f0ab37` | `0ce89feb2` | `76d69c3a8` (MOVE-PAY-DATES; IMPORT-SAME-FILE `2c4e34a57` merged into it) |
| 20 | TENANTS-FORMER-RESIDENT-UI-2730 | `248a11101` | `e8815f2f1` | `dd5bf5f7a` (DEPARTED) |
| 21 | TENANTS-NUMBER-CHANGE-HISTORY-2730 (with PHONE-SWAP's review fixes) | `e0f1d433b` | `8e3bdc948` | `dd5bf5f7a` (DEPARTED) |
| 22 | FLAKE-TICKETS-CAL-2730 | `45c7646e3` | `b8fc2a8cc` | `f9ba30ff3` (GATE-FLAKES) |
| - | `release/2720-all` as published (2.72.0, tag `v2.72.0`) | `26848937f` | `5f46bab0b` | - |

Every branch head was checked against the head the lead gave before its merge. After the server came back, 2.72.0 was published from
`release/2720-all` at `26848937f`; the train merged it (`5f46bab0b`, no conflict: only the registry, the 2.72 release documents and
`docs/changes/DEVICES-ROLLBACK-4XX-2720.md` since `8449ef1a9`). `py -3.12 scripts/project_status.py --write` after it: exit 0
(1081 tasks, 1197 requirements; RELEASE-2720-TRAIN is DONE); the regenerated views differ from the merged ones only in their
"Generated" time, so nothing was committed. Rows 16 to 22 were added to the train while it ran
(after the version commit); the lead asked for each right after the row it is cut from (16 after 7, 17 after 3, 18 after 5, 19 after 14, 20 and 21 after 9, 22 after 2). The
train had passed those places, and a merge is never moved by a rebase, so they are merged at the end. A merge at the end gives the
same tree as the planned place: 16, 17, 20 and 22 merged without a conflict; 18's one conflict is the import line of `gate_app.py`, which
GATE-EDGE-VISIBILITY-2730 (row 4) also touched; 19's is the generated header of the API inventory (section 2). Row 19 already holds
row 14 (merged into its branch), so only its own branch was merged. Each of the seven has its own CHANGELOG commit after its merge; 21's two
conflicts are in section 2.

Not merged: `pilot/TENANTS-COMMITTEE-SCREEN-2740` (2.74). Checked: no commit of it is in the train (its merge base with the train
is `6e65fd33c`, inside the 2.72 base).

## 2. Conflicts and their resolution

All conflicts were text conflicts (imports, lists, adjacent additions, a generated header). No logic conflict; nothing was invented.
Each resolution is also written in its merge commit's message.

| Merge | File | Conflict | Resolution |
|---|---|---|---|
| PUBLIC-ORIGIN-SPLIT-2730 (`3ac3fceb5`) | `services/health_report_text.py` | GATE-EDGE-VISIBILITY-2730 and this row both added health texts after `tenants_gate_networks.full` | both kept: the gate's texts first (`buildings_full`, `installation_full`, `no_header`, `route_errors`), then `public_origin.*` |
| PUBLIC-ORIGIN-SPLIT-2730 (`3ac3fceb5`) | `services/tenants/gate_app.py` | the imports: EDGE-VISIBILITY added `..tickets.public_log` (LineBudget, PublicStats, log_gate_request), this row added `cross_origin` to the `public_http` import | both kept: `cross_origin` joins the `public_http` import, the `public_log` import stays. The rest of the file merged by itself: the Origin check (403 `cross_site`) sits inside `_handle`, so the request line and the counters of EDGE-VISIBILITY see it like any other answer |
| TENANTS-PAY-BY-SIZE-2730 (`c381699fd`) | `contracts/API_INVENTORY.md` | the generated header line (the row's branch said 2.70.0 / 2145 routes) | the train's line kept; the row's route lines merged by themselves; the release commit regenerates the file (section 4) |
| TENANTS-PRIVACY-PHONE-SWAP-2730 (`86cad90e8`) | `services/tenants/gate_privacy_data.py` | `EXPORT_COLUMNS`: PAY-BY-SIZE added `area_centi` to `tenant_units`, PHONE-SWAP added `phone_changed_at`, `same_person_at` to `tenant_cards` | both kept |
| TENANTS-DEMO-2730 (`ae6e5f8a2`) | `services/tenants/wa.py` | two new functions at the same place: PHONE-SWAP's `send_previous` and `_previous_target`, DEMO's `_demo` | both kept, unchanged (see the note below) |
| TENANTS-CARD-DEVICE-BUTTONS-2730 (`6cf2e62d1`) | `frontend/src/tenants/residents-api.ts` | the imports: PHONE-SWAP's `TenantNumberWatchAnswer` type, this row's `NO_PAIRING` / `DeviceView` from `residents-logic` | both kept |
| TENANTS-CARD-DEVICE-BUTTONS-2730 (`6cf2e62d1`) | `frontend/src/tenants/residents-card.ts` | the imports: PHONE-SWAP's `confirmSamePerson`, `numberWatchState`; this row's `deviceKeys`, `instantTime`, `NO_PAIRING`, `DeviceView`, `TenantPairing` | both lists joined. The card's body merged by itself (PHONE-SWAP's watch row and `sameError`, this row's device keys and pause row, both in `willUpdate`) |
| VENDOR-PORTAL-ORIGIN-CHECK-2730 (`4c9608c87`) | `services/tenants/gate_app.py` | the import line: the train's `public_http` import (with `cross_origin`, row 5) beside row 4's `public_log` import, against this row's `public_http` import, which swaps `cross_origin` for `foreign_origin` | this row's `public_http` import (`cross_origin` is no longer used in the file: `_foreign_origin` calls the shared `public_http.foreign_origin`), the `public_log` import kept; `ruff check smplwise/` clean |
| TENANTS-IMPORT-AREA-COLUMN-2730 (`0ce89feb2`) | `contracts/API_INVENTORY.md` | the generated header line (the row's branch said 2.70.0 / 2145 routes) | the train's line kept (2.73.0, 2146); the row adds no route. `gen_wire_types.py --check` after the merge: exit 0 |
| TENANTS-NUMBER-CHANGE-HISTORY-2730 (`8e3bdc948`) | `docs/security/TENANTS_RESIDENT_GATE.md` section 11 | the train's renumbered storage line (0255) against the branch's rewritten bullets (the review fixes, the copy after a number change, its own storage line still saying 0254) | the branch's bullets, with the storage line saying 0255 and that the train gave the number |
| TENANTS-NUMBER-CHANGE-HISTORY-2730 (`8e3bdc948`) | `frontend/src/i18n/lang/en/i18n/msg/tenants-privacy.ts` | two new message blocks at the same place: row 20's (a former resident) and this branch's (the previous number's notice, the limited copy) | both kept; no key in common. `tenants-privacy.ts` merged by itself: row 20's former-resident tag and this branch's notice and copy lines stand side by side; `gate_app.py`'s import block still holds both lines (`public_http` with `foreign_origin`, and `public_log`) |

Merged without a conflict but checked by reading: `services/health_report.py` (EDGE-VISIBILITY's counters in
`tenants_gate_networks_check`, ORIGIN-SPLIT's new `public_origin_check` beside it), `services/tenants/store.py` (DEMO's
`demo_phone_guard` in `create_card` / `update_card` next to PHONE-SWAP's number watch and PAY-BY-SIZE's area), `pstore.cards_lives_from`
(MOVE-PAY-DATES renamed it to `cards_start`; no other merged branch calls the old name). `scripts/gen_wire_types.py --check` after the
merges: exit 0 (the generated `wire-*.ts` files that several rows regenerated match the merged models).

**Note for the lead (not changed here): `wa.send_previous` has no demo guard of its own.** DEMO puts `_demo(db)` in `send_message`
and `send_code` ("the single choke point of every WhatsApp message"); PHONE-SWAP adds a third sender. It is not reached in a demo:
`privacy.number_notice` queues only when `delivery.whatsapp_mapped(conn)`, the demo file copies no WhatsApp mapping (`messaging.whatsapp`
is not among `demo_mode._SETTING_PREFIXES`), and the demo blocks `messaging.accounts.manage`. Question 3 in section 9.

## 3. Migration numbering

Three rows had used 0254 for the time being. The train's numbers:

| Number | File | Row |
|---|---|---|
| 0254 | `0254_tenants_pay_by_size.sql` (six `ADD COLUMN`) | TENANTS-PAY-BY-SIZE-2730 - keeps its number |
| 0255 | `0255_tenants_number_watch.sql` (four `ADD COLUMN` on `tenant_cards`) | TENANTS-PRIVACY-PHONE-SWAP-2730 - renamed from its branch's 0254 |
| 0256 | - (no file) | reserved for TENANTS-COMMITTEE-SCREEN-2740 (2.74) |

`142dfa15d` (the renumbering): `git mv` of the number watch file, the two files' `NUMBER` headers, the docstring of
`test_an_archive_row_from_before_the_migration_restores_the_columns_empty` and the storage line of
`docs/security/TENANTS_RESIDENT_GATE.md` section 11. Searched before: every mention of the two file names and of 0254 in code, tests
and documents. Nothing in the code reads either number: the runner applies the files in order; `services/tenants/privacy_schema.py`
finds its two files by name (`*_tenants_privacy.sql`, `*_tenants_privacy_behalf.sql`), and neither 2.73 file matches those patterns
(the number watch's columns are on `tenant_cards`, not on `tenant_privacy_requests`, which that module rebuilds).
`tests/test_tenants_pay_by_size_2730.py` names `0254_tenants_pay_by_size.sql` (unchanged, still right). After the change: no two files
share a number (`ls migrations | cut -c1-4 | uniq -d` empty); the sequence is contiguous (`release_check` "migrations contiguous: 255
files, last 0255", section 5). `test_migrations.py` itself was in backend job 2 (NOT_RUN, section 7).

**The start-up guard (`f91a216b3`, the train review's finding).** A database that ran a pilot build of PHONE-SWAP (or DEPARTED, which
contains it) records 254 with the number watch's columns. On the train its 0254 is skipped (254 is recorded) and 0255 failed on its
first `ALTER`: `duplicate column name: phone_changed_at` - the add-on would not start. `db.GUARDED_MIGRATIONS` is the mechanism the
0232/0233 and 0234/0235 renumberings use, and it fits: the runner leaves out an `ADD COLUMN` whose column is there, and the start-up
guard (`ensure_migration_objects`) adds the missing columns of a recorded guarded migration. Both 2.73 files are `ADD COLUMN` only, so
`"0254"` and `"0255"` joined the list. `tests/test_migration_numbers_2730.py` (new, five tests): the files' real numbers and the list;
a database that ran the PHONE-SWAP pilot as 0254 starts (`create_app`: the migrations, then the guard) and has both rows' columns;
the guard alone names exactly 0254's six columns and is idempotent; a database that ran the PAY-BY-SIZE pilot as 0254 is unchanged;
the normal history is unchanged. **Red first:** before the guard, on the PC through `run_heavy.sh` at `142dfa15d`: **3 failed, 2
passed** - the start of the PHONE-SWAP pilot database failed with the duplicate column (and the list test); the other two histories
passed. **The green run is NOT_RUN on the PC** (it was in backend job 2, withdrawn - section 7, item 6); the full gate runs it.

For 2.74: TENANTS-COMMITTEE-SCREEN-2740 also used 0254 on its branch. When it becomes 0256, add `"0256"` to `GUARDED_MIGRATIONS` the
same way (a database that ran its pilot records 254 for it; the 0254 guard already adds the amount-by-size columns to such a
database, if 0256 is `ADD COLUMN` / `CREATE TABLE IF NOT EXISTS` only).

## 4. Release commits (the shape of 2.72)

| Commit | What |
|---|---|
| `142dfa15d` | fix(merge): the migration renumbering (section 3) |
| `f91a216b3` | fix(merge): 0254 and 0255 guarded, with `tests/test_migration_numbers_2730.py` (section 3) |
| `ba2101562` | release: 2.73.0 in `config.yaml`, `Dockerfile`, `smplwise/__init__.py`; the 2.73.0 CHANGELOG section (bilingual: summary, added, fixed, improved, API change, install) |
| `b96f5ac7b`, `b7541984c`, `111149e08`, `b88a7c4e9`, `a740235e3`, `89a8fe4a2`, `f41d0fdce` | release: the CHANGELOG lines of rows 16 to 22 (they joined after the version commit; 21 rewrites PHONE-SWAP's watch week line and its wire and activity details) |
| `7d866d243` | release: the API inventory - 2146 routes, two new since 2.72.0 (`POST /api/v1/tenants/charges/preview`, `POST /api/v1/tenants/cards/{card_id}/same-person`); no later row adds a route (regenerated again in jobs 2 and 4: no change) |
| `755ff2cda` | fix(merge): `pricedKinds` file-local (unused exports, section 5) |
| `e5846a312` | fix(merge): the former-resident spec's request mock gains `number_notice` and `copy_from` (rows 20 and 21 met only here; section 5) |
| `2e9e4c4a7` | fix(merge): the UI rebuilt at `e5846a312` for 2.73.0 (`www`, `www-public`, `www-resident`; `git add -A` of those three folders only), from frontend job 4 (section 5): build-stamp 2454 inputs, sha256 `27f862faf243...` (recomputed after the build: equal), trees www `2d5d5d70`, www-public `e34d5e08`, www-resident `c5da1e73` - the rule from 2.72 on: the build and `release_check` before the full gate |

The CHANGELOG's date, 2026-12-20, is the planned publish day (question 4). `management/*.json` and the registry lines are left to the lead.

## 5. Checks on this PC (real runs)

All on this PC, through `run_heavy.sh` unless marked "direct" (a quick read-only command). Every number is from a real run.

| Check | At | Result |
|---|---|---|
| `scripts/gen_wire_types.py --check` (direct) | `142dfa15d`, after row 19 (`0ce89feb2`) and after row 21 (`89a8fe4a2`) | exit 0 all three times |
| `ruff check smplwise/` (direct) | `4c9608c87` (after row 18) and `8e3bdc948` (after row 21) | all checks passed both times |
| `tests/test_migration_numbers_2730.py` - red (section 3) | `142dfa15d` | 3 failed, 2 passed |
| **Frontend job 1** | `b96f5ac7b` (rows 1-16) | |
| `scripts/api_inventory.py` | | 2146 routes (2144 + 2) - committed `7d866d243` |
| `tsc --noEmit -p tsconfig.tests.json`, `-p tsconfig.scripts.json` | | exit 0, exit 0 |
| eslint, the changed `frontend/src` files | | 41 files, exit 0 |
| `scripts/unused-exports.mjs --enforce` | | **FAIL: 1** - `pricedKinds` (row 6) exported but used only in its own file; fixed in `755ff2cda` (the `export` keyword dropped), green in job 2 |
| `npm run build:addon` (the app's tsc inside), `bundle-budget --enforce` | | exit 0; OK (446 .js files, no debug maps) |
| `lint_spec_waits.py --new-since origin/release/2720-all`, `design_ratchet.py` | | 0 findings in 6 files; no count above the baseline |
| unit specs (node), 23 files: the tenants screens, payments, privacy, the residents' page, i18n, the 3D view | | **223 passed** |
| evidence specs, demo mode, desktop + tablet + mobile, `--workers=2`: tenants residents, privacy, privacy on behalf, structure, studio room occlude | | **115 passed, 2 failed**: `evidence-studio-room-occlude.spec.ts:166` "(full)" on tablet and on mobile (below) |
| `scripts/release_check.py` | | ready for the owner's approval (the only FAIL is the tag, which comes at the publish; the nightly-gate check is NOT_CHECKED on a PC) |
| **Backend job 1** | `7d866d243` | |
| pytest, 32 files: tenants (structure, cards, import, payments, privacy, gate, demo, card devices), backup of the tenants tables, demo mode | | **940 tests: 939 passed, 1 skipped, 0 failed** (53 min) |
| **Frontend job 2** | `755ff2cda` + row 19 (staged; committed `0ce89feb2` during the job) | |
| `api_inventory.py` | | no change (2146) |
| unused exports | | OK: no export outside the baseline |
| `build:addon`, `bundle-budget` | | exit 0; OK |
| unit specs: pay by size, payments, the residents' payments, the residents' page, studio room occlude | | **74 passed** |
| `evidence-studio-room-occlude.spec.ts -g "(full)"`, three sizes, `--repeat-each=2 --retries=0` | | **2 passed (desktop), 4 failed (tablet 2/2, mobile 2/2)** - the same two lines each time: the failure is steady, not a flake |
| `release_check.py` | | ready for the owner's approval (tag FAIL, nightly NOT_CHECKED, as above) |
| **Frontend job 4** (the build of the train) | `89a8fe4a2` + row 22 and the 2.72.0 merge (merged while it ran, before its build; the build's stamp says `e5846a312`) | |
| `api_inventory.py` | | no change (2146) |
| eslint: the changed source files of rows 19 to 21 (the four spec files given are outside the lint's files) | | 10 files, exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | | **FAIL: 1** - TS2322 in `evidence-tenants-former-resident-2730.spec.ts`: row 20's request mock lacks the two fields row 21 added to `TenantPrivacyRequest` (both rows are cut from DEPARTED). Fixed in `e5846a312` (the mock gains both as null, as row 21 did in the two other privacy specs). **The re-run of tsc after the fix is NOT_RUN** (section 7) |
| unused exports | | OK: no export outside the baseline |
| `build:addon`, `bundle-budget` | | exit 0; OK (446 .js files, no debug maps); stamp = this tree's inputs (2454 files, `27f862faf243...`) |
| `lint_spec_waits.py`, `design_ratchet.py` | | 0 findings in 8 files; no count above the baseline |
| unit specs: structure, i18n English ratchet, language packs, residents, privacy on behalf, the residents' page, number watch, notice link | | **91 passed** |
| evidence, demo mode, three sizes, `--workers=2 --retries=0`: former resident (row 20, Hebrew and English), privacy, privacy on behalf, structure, the residents' page privacy, the residents' page notice link | | **90 passed, 0 failed** (15 + 9 + 24 + 24 + 12 + 6) |
| `release_check.py` (after the build) | | ready for the owner's approval: one version everywhere (2.73.0), migrations contiguous (255 files, last 0255), downgrade-safe since v2.72.0 (2 added, 2 backward-compatible), the shipped UI built from these sources; the only FAIL is the tag (at the publish), the nightly check NOT_CHECKED on a PC |
| **Backend job 2** (the rows that joined after backend job 1, and the files the lead named after the merges) | - | **NOT_RUN**: queued behind 12 other jobs on the PC's heavy-job queue when the train was ready; withdrawn so the full gate starts sooner (section 7) |

**The studio failure (row 12, STUDIO-ISO-WALL-SEGMENT-2730) - not fixed here, it is the row's logic.** The row's new assertion ("level 2's
overview cutaway leaves no full-height run in front of the room from the iso and the perspective presets") fails from the perspective
preset on the tablet (878 x 473 stage) and the phone, before any focus: the room's centre is `s` (z-occl) and `ch3` (z-closet) to the
view's pick, with the cut `[head:wn sill:wn wall:e#0 wall:e#1 wall:lw#0 wall:s#0 wall:s#1 window:wn]`. The iso preset and the desktop pass,
and every check after the focus passes. The row's branch never ran this evidence (its change note lists every Playwright run as NOT_RUN),
and no other row of the train touches `frontend/src/map/` or the spec, so this is the row's first run, not an integration effect. The
full gate fails on it until the row is fixed (or the assertion is narrowed to the presets it holds for) - question 2.

## 6. The residents' page budget

The residents' page (`smplwise_vms/www-resident`, the build of `2e9e4c4a7`): `index.html` and two assets. gzip -9: the script 36,829
bytes and the style 3,332 bytes, 40,161 in all (the 2.72 base `8449ef1a9`: 39,880, so +281 bytes for rows 10, 13, 20 and 21). The unit
spec's own measure ("within 42 KB gzip", `unit-resident-2690.spec.ts`, its own compression level) passed in jobs 1, 2 and 4.

## 7. NOT_RUN

Nothing below was run; each item has its command or its reason.

1. **The full gate on the test server** (the server was off while the train was built; the lead starts tr2730r1): after the engine
   install in section 8,
   `release_gate2.sh release/2730-all --full` (SHARDS=3 PW_SLOTS=10, nothing WisKey or agent beside it), then `~/gate_clean.sh`.
   It covers what this PC did not: the whole backend suite, every unit and evidence spec, pixel baselines, `test_gate_trust_2570`
   on Linux (its three failures on Windows - `os.killpg` and the `tests\` path - are known and expected on the PC).
2. **The engine install of GATE-ANCHOR-RELCHECK** (it changes STRICT engine files; the train's gate refuses to run until they are
   installed from this train's commit): on the idle runner, first without `--apply` (a dry run), then
   `python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --apply --suffix .bak_DDMM`, then the second command
   `... --apply --suffix .bak_DDMM --files select_tests.py,selftest_gate_trust.py` (docs/changes/GATE-ANCHOR-RELCHECK.md section 7).
   The row's own note planned it for an engine train after the weekend; the lead put it into this train.
3. **The runner's entry check** of every row that joined (none of it ran: the server was off).
4. **Evidence that needs a server, a site or a phone** (the residents' page evidence `evidence-resident-privacy-2690` and
   `evidence-resident-notice-link-2730` did run on the PC, from the built bundle with their in-memory gate - section 5):
   - STUDIO-ISO-WALL-SEGMENT-2730: the live `evidence-plan-studio-4`, its GPU run and its page units (quality, view, walk, zoom);
   - GATE-FLAKES-2720: its repeat commands on the runner (`--repeat-each` per stabilised spec, section 6 of docs/changes/GATE-FLAKES-2720.md);
   - PUBLIC-ORIGIN-SPLIT-2730: a real tunnel with two hostnames, a real browser and phone, and the Android app;
   - VENDOR-PORTAL-ORIGIN-CHECK-2730: the vendor portal through a real tunnel and browser;
   - ADDON-OPTION-TRANSLATIONS-2730: the add-on's configuration screen in a real home system (the names and texts shown);
   - TENANTS-DEMO-2730: a human look at the demo screens;
   - FLAKE-TICKETS-CAL-2730: `evidence-tickets-view-switch-2730.spec.ts` and `evidence-tickets-calendar.spec.ts` (three sizes) and the
     lint of its two files - planned as frontend job 5 (`fe5.sh`), withdrawn with backend job 2;
   - the rows' own NOT_RUN lists beyond the specs of section 5 (privacy-2690, privacy-behalf, residents-2690, resident-privacy-2690 at
     the gate's scale; the PC ran them in demo mode only).
5. **Pixel baselines** of the changed screens (residents' card and editor, payments, the studio): on the runner, by the gate's
   pixel pre-check. The evidence runs on the PC rewrote ten tracked screenshots under `docs/design/evidence/TENANTS-PRIVACY-ON-BEHALF/`;
   they were restored (`git checkout`), not committed.
6. **On the PC, after the last merges** (withdrawn from the queue so the gate can start; the full gate runs all of it):
   - `tsc --noEmit -p tsconfig.tests.json` after `e5846a312` (the fix of job 4's one type error);
   - backend job 2, 83 files: the six files the lead named to prove the merges of `gate_app.py` and `health_report_text.py`
     (`test_public_origin_split_2730`, `test_vendor_portal_origin_2730`, `test_gate_edge_visibility_2730`, `test_gate_public_harden_2730`,
     `test_tenants_gate_attacks_2690`, `test_health_report`), the rows' files outside the tenants set (AUTH-REPLACE, GATE-FLAKES,
     GATE-PUBLIC-HARDEN, EDGE-VISIBILITY, ORIGIN-SPLIT, GATE-ANCHOR-RELCHECK, VENDOR-PORTAL, ADDON-OPTION-TRANSLATIONS), the green run of
     `test_migration_numbers_2730` (it ran red only, before the guard - section 3), the files of rows 19 and 21
     (`test_tenants_import_area_2730`, `test_tenants_number_change_history_2730`, `test_tenants_privacy_phone_swap_review_2730` and the
     privacy files beside them), the package and migration readers (`test_release_check`, `test_migrations`, `test_migration_downgrade_check`,
     `test_no_ip_literals`, the wire ratchets) and the selftests `selftest_gate_trust`, `selftest_gate_engine_2580`, `selftest_entry_check`.
     The list is `be2_files.txt` beside `be.sh` in the train's scratch folder; the gate's targeted selection covers the same files;
   - the full backend and frontend suites (by design).
7. TENANTS-NUMBER-CHANGE-HISTORY-2730's own NOT_RUN that the PC did not cover: a test of the number notice through the full HTTP path
   with the real queue (the review's missing test 10, not written).

## 8. On the server, now that it is back (the lead)

In this order, on the idle runner (nothing WisKey or agent beside it):

1. Any branch merged after this document (the row 12 fix; the four coming rows GATE-JOIN-LIMITS with HEALTH-PUBLIC-LINES,
   TENANTS-GATE-PAIR-RESUME, ORIGIN-HTTPS-ONLY and TENANTS-PRIVACY-DEPARTED-FOLLOWUPS, which the lead brings in by a targeted gate
   with `--after`): if it changes `frontend/src`, rebuild (`npm run build:addon`), run `scripts/release_check.py`, and commit the build with
   `git add -A smplwise_vms/www smplwise_vms/www-public smplwise_vms/www-resident` only - `release_check` fails a build stamp whose
   inputs changed.
2. Install the gate engine from the train's head (section 7, item 2): the dry run, then the two `--apply` commands (the lead).
3. The full gate tr2730r1: `release_gate2.sh release/2730-all --full`, then `~/gate_clean.sh` (the lead). It fails on row 12's studio
   evidence until that is fixed (section 5, question 2).
4. The evidence of section 7, item 4, and the entry check of the rows.
5. At the publish: the registry lines (`management/*.json`, `python scripts/project_status.py --write`), the CHANGELOG date if it is
   not 2026-12-20, the tag `v2.73.0`, `main` and the `addon` branch (the publish script copies the whole `smplwise_vms/` tree, so
   the new `smplwise_vms/translations/` folder reaches the add-on branch with it; nothing is needed in the image).

## 9. Open questions (the recommendation first)

1. **The review's missing test 10** of PHONE-SWAP (the number notice through the full HTTP path with the real queue, named in row 21's
   note as not written): (a, recommended) a follow-up row writes it before 2.74; (b) write it before this gate.
2. **The studio evidence on the tablet and the phone** (row 12, section 5): (a, recommended) the row's owner fixes the perspective
   preset's overview cutaway on the smaller stages (or narrows the new assertion with a reason in the row's note) before the gate, then
   this train merges the fix; (b) quarantine the one test with a ticket for the gate - not recommended, it is the row's own new check.
3. **The demo guard of `wa.send_previous`** (section 2): (a, recommended) a follow-up row adds `_demo(db)` to `send_previous` like the
   two other senders - a guard by construction, not by the missing mapping; (b) leave it (not reached in a demo today).
4. **The CHANGELOG date** 2026-12-20 is the planned publish day: (a, recommended) correct it at the publish if the day differs;
   (b) leave it.
5. **ruff on the rows' test files** (`ruff check smplwise/` is clean): the merged test files keep the repository's fixture pattern
   (F811 / F401 for pytest fixtures imported by name, as in `test_app_session_295.py`), plus two unused names in
   `test_tenants_import_same_file_2730.py` (`PHONE_A`, `PHONE_B`). (a, recommended) nothing now - the gate's backend lint checks
   `smplwise/`; (b) a small cleanup row.
