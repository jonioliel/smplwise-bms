# I18N-NAMES-KEYWORDS-2600 - re-check of I18N-DEFAULT-NAMES-2490 and I18N-SETTINGS-KEYWORDS-2490 at 2.59

Branch `pilot/I18N-NAMES-KEYWORDS-2600`, cut from `origin/release/2590-all` at `65412ec02`. PC only (the runner was busy):
Playwright `--workers=1`, no dev server started. `management/tasks.json` is not edited here.

Owner decisions: Q15 / N53 = b ("translate at creation": a default name the server stores is made in the interface language of the
user whose request creates it); Q14 / N52 (the settings search finds settings by English words).

## 0. Step 0 - were the rows already done?

Both rows are `DONE` in `management/tasks.json` on `origin/release/2590-all` (ACCEPT-SWEEP-2530), and both card commits are
ancestors of the release head:

| row | card head | merge | shipped | acceptance |
| --- | --- | --- | --- | --- |
| I18N-DEFAULT-NAMES-2490 | `9b6c82cb3` | `2824cf8ac` | v2.49.0 | AT-I18N-DEFAULT-NAMES-2490-1 PASS on the v2.49.0 gate (f73c20728) |
| I18N-SETTINGS-KEYWORDS-2490 | `1df34dc24` | `1ad146e8c` | v2.49.0 | AT-I18N-SETTINGS-KEYWORDS-2490-1 PASS on the v2.49.0 gate |

(`git merge-base --is-ancestor <sha> origin/release/2590-all` true for all four.) Ten releases followed (2.50-2.59), so both were
re-checked against the release head rather than redone.

### 0a. Settings keywords - still complete, nothing to change

`frontend/src/screens/system-index.ts` at the release head: 77 settings entries, every one with `keywordsEn` (78 matches = 77 entries +
the type field); the file changed twice since 2.49 (I18N-REST-2520, LEGACY-IMPORT-UI-2550) and still has no entry without them. The rule is
enforced by `tests/unit-settings-search-en-2490.spec.ts` ("every searchable entry has English keywords", no Hebrew letters in them,
sample English queries `password` / `camera` / `backup` / `notifications` / `tickets` / `restore` / `codec` ... hit their entries).
The other keyword sources (`i18n/fleet-report.ts`, `i18n/ha-users.ts`, `i18n/messaging-accounts.ts`, `tickets/text.ts`) are
catalogue strings with their English in the en packs. **Already done; no change.** Re-run here: see section 3.

### 0b. Default names - done at 2.49, two gaps since

Re-inventory of what came after the 2.49 inventory (docs/changes/I18N-DEFAULT-NAMES-2490.md section 1), over the backend diff
`v2.49.0..origin/release/2590-all` (582 Python files, 46,186 added lines):

- a pattern pass over added lines: Hebrew in `or "..."` fallbacks, `name|title|alias|label|subject = "..."` keyword arguments,
  `"name": "..."` dict entries and `*_NAME` / `DEFAULT_*` constants - 7 hits;
- an AST pass: Hebrew string constants on added lines passed into `execute(INSERT|UPDATE ...)` parameters or into
  `insert*` / `create*` / `ensure*` / `add*` / `save*` / `store*` / `write*` calls - 5 hits;
- the server copy suffix: no server code makes `(עותק)` / `(copy)` (unchanged since 2.49);
- the frontend's copy names (they are stored on the server too): `tr('{name} (עותק)')` in the automation drawer (already English),
  and the look editor's colour set "save as" (a gap, below).

| hit | verdict |
| --- | --- |
| `services/camera_discovery/service.py:790` `Manager._name`: `<maker> <model> - <octet>`, fallback `מצלמה` (ONVIF-CLIENT-2500, v2.50) | **gap - fixed here**: stored as `cameras.alias` by `POST /cameras/discovery/scans/{id}/add` (a person's request) when no name is typed and the device reports no manufacturer / model |
| `frontend/src/screens/system-palette-editor.ts:281` `saveAs`: `` `${name.he} (עותק)` `` (`i18n-keep`) | **gap - fixed here**: stored in the look settings as the copy's name; `name.he` is the one name this editor edits and every screen shows (`name.en` is never displayed), so an English user got `My set (עותק)` |
| `services/recorders/provision_isr.py:582` `ערוץ {n}` | channel discovery fallback (moved by PROVISION-V2-2590) - background, no requesting user: stays Hebrew by the 2.49 rule (same as `:505,511` there) |
| `services/notices/model.py:143` `כלכליסט` | a news feed's proper name, installation default - left Hebrew as in 2.49 section 1c |
| `routers/white_label.py:39`, `services/water_settings.py:32` | field / setting display labels, not stored names |
| `services/wiskey_pairing.py:268,440` | diagnostic text parameters, not stored names |
| `routers/nvr_write.py:642` | the NVR write audit note, a system note (2.49 open question 1: left for a later row) |
| `services/mobile_push.py:622-623`, `services/notify_email.py:596` | already made per language (`word(..., lang)` / `w(...)`) |

## 1. What changed

Backend:
- `services/default_names.py`: entry `camera.discovered` = `{"he": "מצלמה", "en": "Camera"}` (the Hebrew is the old literal).
- `services/camera_discovery/service.py`: `add()` reads `dn.lang_of(conn, principal)` once; `Manager._name(dev, typed, lang="he")`
  uses `dn.name("camera.discovered", lang)` for the fallback word. The default is Hebrew, so a Hebrew user's name is byte-identical;
  a typed name and the device's own manufacturer / model are kept as given. The client's prefill (`camera-discovery-logic.ts`
  `defaultName`, `cdt('kindCamera')` = `Camera` in English) already matched; the server fallback now matches it.

Frontend:
- `src/screens/system-palette-editor.ts` `saveAs()`: `tr('{name} (עותק)', { name })` (catalogue `msg/system-b`) instead of the
  fixed Hebrew suffix; the `i18n-keep` mark is gone.
- `src/i18n/lang/en/i18n/msg/system-b.ts`: `'{name} (עותק)': '{name} (copy)'` (the pack file, "edit the texts here").
  `node scripts/i18n-split-langs.mjs` re-run: `src/i18n/lang/en.ts` unchanged (it imports the pack modules; no new module).
- `docs/i18n/EN_RATCHET.json`: `keptTotal` 871 -> 870 (`node scripts/i18n_missing_keys.mjs --ratchet`; the count only went down).

Existing data: nothing is migrated or rewritten. A camera or colour set saved before keeps its name; the language is applied only
when a new one is created.

## 2. New tests (fail before, pass after)

- `smplwise_vms/backend/tests/test_default_names_i18n_2600.py` (4 tests): the catalogue entry; `Manager._name` per language
  (Hebrew default unchanged, typed name and maker / model untouched); through the add route an English user's unnamed, anonymous
  camera is `Camera - 72`; a Hebrew user's is `מצלמה - 72` and stays so after the user switches to English and adds another
  (`Camera - 71`). Reuses the fake ONVIF network / fake go2rtc fixture of `test_onvif_client_2500.py`.
- `frontend/tests/unit-default-names-copy-2600.spec.ts` (2 tests, node-only): `tr('{name} (עותק)')` of `msg/system-b` with the
  en pack installed gives `(copy)` in English and the old Hebrew in Hebrew; the editor's `saveAs()` makes the name through `tr`.

Before the fix (code stashed, tests present): backend **4 failed** (the English-name assertion; the catalogue key; the 3-argument
`_name`); frontend **2 failed** (Hebrew suffix in English; the source check). After the fix: see section 3.

## 3. Results (PC, workstation; actually run)

| check | command | result |
| --- | --- | --- |
| backend, targeted | `SW_WIRE_STRICT=1 .venv\Scripts\python.exe -m pytest` on 13 files: test_default_names_i18n_2600 / 2490 / 2490b, test_onvif_client_2500, test_camera_discovery_2500, test_camera_discovery_api_2500, test_i18n_backend_2490 / 2490b / 2490c, test_i18n_errors_en_2520, test_i18n_runtime_errors_2520, test_wire_ratchet_2480, test_wire_consumption_2450 | **259 passed**, 0 failed (exit 0) |
| backend, new file after the lint fix | `pytest -rA tests/test_default_names_i18n_2600.py` | **4 passed** |
| ruff | `py -3.12 -m ruff check` on the 3 changed / new backend files | **clean** |
| wire ratchet | `python scripts/wire_ratchet.py` | **exit 0** - every count equals its baseline (897 unmodelled JSON routes) |
| design ratchet | `python scripts/design_ratchet.py` | **exit 0** - no count above the baseline |
| tsc (app) | `npx tsc --noEmit -p tsconfig.json` | **exit 0** |
| typecheck | `npm run typecheck` (tests + scripts configs) | **exit 0** |
| lint | `npm run lint` | **exit 0** |
| unit specs | `npx playwright test -c playwright.unit.config.ts --workers=1` on 14 specs: unit-i18n-api-2442, -arru-completeness-2550, -cal-elec-completeness, -cal-elec-lint, -core, -en-ratchet-2490, -home, -lang-packs-2443, -locale, -map-wizard-2441, -plan-view-2443, unit-settings-search-en-2490, unit-default-names-copy-2600, unit-ui-lang | **111 passed, 1 failed** - the failure is PRE-EXISTING, see below |

The one failure: `unit-i18n-api-2442.spec.ts:200` "completeness: msg/api-video ... the table holds no text the api files do not
use" - four WebRTC texts in `src/i18n/msg/api-video.ts` (`WebRTC מחוץ לאתר`, `בדיקה מחדש`, `בודק…`, `מה שירות הווידאו מציע לדפדפן
(סוגי כתובות בלבד):`) are not used by `src/api/*`. It fails the same way on the unchanged release head (this branch's frontend
changes stashed, `-g "msg/api-video"`: 1 failed, 1 passed); this branch does not touch that catalogue. It belongs to the 2.59
release: the texts came with `WEBRTC-REACH-2590` (`5630cbb29`). Reported to the lead, not fixed here.

The 259-passed backend run used the first form of the new test file (fixture imported as `env`); after ruff's F811 the file imports
the module and binds `env = onvif.env`, and was re-run alone (4 passed).

NOT_RUN: the full backend suite, browser / evidence / pixel specs (no visual change: the copy name is data, the screens are
unchanged), the runner entry check and the release gate.

## 4. Known limits

- System notes written with a created object (the NVR write audit note, route-case notes, restored-version notes) stay Hebrew - the
  2.49 open question 1 (recommended: a later row).
- Names made with no requesting user (channel discovery, the calendar sync, demo data) stay Hebrew by the rule.

Rollback: revert the branch commit; no migration, no stored data touched.
