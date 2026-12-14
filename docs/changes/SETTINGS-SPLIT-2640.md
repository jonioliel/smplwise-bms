# SETTINGS-SPLIT-2640 - the settings screen's own chunk: a tab's rows come with the tab's chunk

Branch `pilot/SETTINGS-SPLIT-2640`, cut from `origin/release/2631-all` at 1c3ab802e. Target: the 2.63.x train. No version bump, no
migration, no backend file. PC only (no runner, no device). Final visuals unchanged by design; the pixel shots that show settings
are listed at the end for the train's runner refresh (none refreshed here).

## Why

Gate 2630r1 measured the settings screen's own chunk at 591,609 source bytes against its 575,000 budget
(`frontend/tests/unit-diag-tabs-2440.spec.ts`: the static closure of `screens/system-diagnostics.ts` less what `main.ts` carries
anyway); the budget was raised to 621,000 to ship 2.63.0. That chunk is downloaded on every device - phones and tablets too -
before the first settings page is drawn.

## What changed

CR-DIAG-TABS-2440 already gave every settings tab that has cards of its own a chunk (`screens/system-diagnostics-<tab>.ts`,
imports only, fetched when the tab is first opened, the tab drawn only after it landed). Its follow-up note named the rest: the
rows of all the tabs were still drawn by the one `SystemDiagnostics` class. This row moves those rows.

- **Eight new view modules, `screens/system-diagnostics-<tab>-view.ts`** - `media`, `map`, `access` (both "מתגי מסכי כניסה" and
  layout b's "הכרזות וקול"), `remote`, `devices`, `health`, `backup`, `support`. Each holds the tab's render functions, moved
  verbatim except that `this.` became the screen argument `h.` (functions that never read the screen take no argument), plus the
  option tables only that tab used (H.265 / refusal / wall-mode options, the access screens list, the Android download note, the
  demo versions). The last line registers the tab's body: `SystemDiagnostics.tabViews.<tab> = render<Tab>;`. Nothing is exported.
- **The tab chunk imports its view as its last import** (`import './system-diagnostics-<tab>-view';`). The view imports the screen
  class (a value import into the chunk that is already loaded), so the module graph stays one-way from the screen's side: the
  screen reaches a view only through the dynamic `import()` of `TAB_CHUNKS`.
- **`screens/system-diagnostics.ts`** keeps the state (`@state()` fields), the loaders (`openTab`, `loadMedia`, `loadReport`,
  `loadBackups`, ...), the save (`save` / `set` / `value` / the draft), the shared helpers the views call (`renderSaveRow`,
  `renderNvrLessNotice`, `liveCapWarning`, `openPushHelp`, ...), the first page "מראה ותצוגה" (its cards stay static, as
  `unit-diag-tabs-2440` requires) and "גשר Arx" (no chunk). `renderTab()` draws `SystemDiagnostics.tabViews[this.tab]` after the
  existing chunk check, so a moved tab is never drawn before its chunk landed; while the chunk is in flight the screen's usual
  loading panel (`[data-tab-chunk-loading]`) is shown and a failed fetch offers "נסו שוב" (`[data-tab-chunk-failed]`), as before.
  The members the views read or call lost `private` (73 of them; nothing but the screen and its views uses them).
- **Behaviour kept:** the tab ids, `TAB_CHUNKS`, the deep links (`#/system/diagnostics?tab=...&card=...&push_help=...`: `readTab`
  -> `openTab` -> `willUpdate` / `ensureTabChunk`, untouched) and the settings search (the static table of `screens/system-index.ts`,
  untouched) are unchanged; the drawn markup is the same template text, so RTL/LTR and the phone layouts are unchanged.
- **Accidental eager imports gone with the rows:** the camera-wall rows of CAMWALL-REDESIGN-2630 brought `screens/wall-layout.ts`
  (15.8 kB) and `screens/wall-filter.ts` (7.0 kB) into the screen's chunk; the quality rows `map/quality-ladder.ts` (11.9 kB); the
  backup rows `api/backup-offbox.ts` (12.9 kB) and the backup texts; the remote rows `arx/android-download.ts` (8.7 kB). They now
  come with their tab's chunk only.

## Size

Before = the base commit 1c3ab802e, after = this branch, both built on the workstation the same day (`vite build`, the repo's
config). Built sizes are bytes of the emitted chunk; gzip is level 9, measured on the file.

**The budget's measure (source bytes, `unit-diag-tabs-2440`: static closure of the screen less the entry's closure)**

| | modules | source bytes |
|---|---|---|
| gate 2630r1 (v2.63.0 train) | 41 | 591,609 |
| before (release/2631-all, 1c3ab802e) | 41 | 592,940 |
| after | 30 | 364,125 (-228,815, -38.6 %) |

Budget: `OWN_BUDGET` 621,000 -> 383,000 (the measured size plus about five percent; well under the original 575,000 and under
500,000). Largest left: `screens/system-diagnostics.ts` 227,728 -> 70,611 B; the rest are the first page's cards and their shared
styles (`system-brand-logos`, `system-brand-installer`, `styles/settings`, `system-look`, `system-design`, `system-palette-editor`,
`styles/bubble-chrome`, ...), unchanged.

**What a device downloads to draw the first settings page, beyond the entry chunk** (the built settings chunk and every chunk it
imports statically, less the entry and its static imports)

| | chunks | raw | gzip |
|---|---|---|---|
| before | 22 | 384,019 | 100,735 |
| after | 15 | 233,050 (-39 %) | 60,187 (-40 %) |

The seven chunks that left the first load: `wall-layout`, `wall-filter`, `wall-phone-bar`, `quality-ladder`, `android-download`,
`safe-storage`, `media`.

**Per chunk (built)**

| chunk | before raw | before gzip | after raw | after gzip |
|---|---|---|---|---|
| settings screen (`system-diagnostics-*.js`) | 318,484 | 77,751 | 180,402 | 43,733 |
| tab: וידאו ומדיה (`media`) | 16,979 | 5,823 | 75,082 | 19,002 |
| tab: מפה (`map`) | 38,512 | 11,464 | 44,764 | 13,477 |
| tab: מתגי מסכי כניסה + הכרזות וקול (`access`) | 99,485 | 28,999 | 109,361 | 31,891 |
| tab: גישה מרחוק (`remote`) | 35,505 | 12,406 | 49,789 | 16,477 |
| tab: חשמל והתקנים (`devices`) | 46,091 | 12,524 | 54,902 | 15,083 |
| tab: בריאות ועבודות (`health`) | 49,710 | 13,763 | 56,677 | 16,031 |
| tab: גיבוי ושחזור (`backup`) | 59,820 | 17,354 | 85,566 | 23,979 |
| tab: תמיכה (`support`) | 6,559 | 2,800 | 5,575 | 2,313 |
| `health-log-export` (now a chunk of its own, shared by health and support; before inside `support`) | - | - | 6,516 | 2,761 |
| tabs `tabs`, `buildings`, `mobile` | unchanged | | unchanged | |
| screen + the eight tabs, total | 671,145 | 182,884 | 668,634 | 184,747 |

The bytes moved, they did not grow: the screen and its tabs together are 2.5 kB smaller raw (the gzip total is 1.9 kB larger,
because the same helpers now compress in eight files instead of one). Each tab's first opening fetches its own rows as part of the
chunk it already fetched.

**Entry chunk** (`node scripts/bundle-budget.mjs --dir dist --enforce`): before raw 2,241,246 / gzip 652,187, after raw 2,241,249 /
gzip 652,182 - unchanged (within budget: gzip 670,000, raw 2,316,000).

## Resolved file list

- `frontend/src/screens/system-diagnostics.ts`
- new `frontend/src/screens/system-diagnostics-{access,backup,devices,health,map,media,remote,support}-view.ts`
- `frontend/src/screens/system-diagnostics-{access,backup,devices,health,map,media,remote,support}.ts` (one import line each)
- new `frontend/tests/unit-settings-split-2640.spec.ts` - each view comes with its tab's chunk (its last import) and nothing else
  imports it; it registers its tab(s) and exports nothing; the screen draws a moved tab only through the registry after the chunk
  check; every element a view draws is defined by the entry, the screen or the view's chunk; the modules only the moved rows used
  left the screen's own chunk.
- `frontend/tests/unit-diag-tabs-2440.spec.ts` - `OWN_BUDGET` 621,000 -> 383,000 (measured + about five percent, with the history
  comment); the "drawn only after its chunk landed" check reads the registry call.
- Source-reading specs pointed at the view that now holds the text they pin (`this.` -> `h.` where the moved code reads the screen),
  no expectation dropped: `unit-android-offer-switch-2610`, `unit-area-phone-cams-first-2600`, `unit-backup-password`,
  `unit-controlled-toggles-2540` (the three switches counted in their view modules; the named-handler discovery also follows a module
  function that takes the screen, `toggleLocalScope(h, ...)`), `unit-fe-nits-2442`, `unit-fe-promises-2442`,
  `unit-lows-frontend-2550-settings`, `unit-nvr-verify-report`, `unit-onboarding-2530`, `unit-recorder-alert-link-2630`,
  `unit-settings-cards-accordion-2402`, `unit-settings-intercom-cards-2401`, `unit-settings-rows-2380`, `unit-wall-phone-bar-2401`,
  `unit-wiskey-live-validation-2390`.
- `management/tasks.json`, `management/requirements.json`, `management/test_catalog.json` (row, requirement, acceptance record) and
  the regenerated views.

## Tests actually run (workstation, 2026-12-12)

All in `frontend/` unless noted, Node 24.21.0.

- `npx tsc --noEmit -p tsconfig.json` (`npm run typecheck:app`): exit 0.
- `npx tsc --noEmit -p tsconfig.scripts.json`: exit 0.
- `npx tsc --noEmit -p tsconfig.tests.json`: exit 2, one error, outside this row and present on the base (see Known limits).
- `npm run lint` (eslint, suppressions file untouched): exit 0.
- `node scripts/unused-exports.mjs --enforce`: OK, no export outside the baseline (unreferenced 46, file-local 52 - the baseline).
- `node scripts/lazy-tags-check.mjs`: OK (files 2128, groups 440, tags 588).
- `py -3.12 scripts/design_ratchet.py` (repo root): no count above the baseline; the counts equal the base commit's.
- The touched / new source specs: `npx playwright test -c playwright.unit.config.ts` with `unit-settings-split-2640`,
  `unit-diag-tabs-2440` and the 15 specs listed above plus `unit-uxfix-nav-295`, `unit-no-ha-branding-2443`: 168 passed.
- The whole node-only unit suite, `npx playwright test -c playwright.unit.config.ts --workers=4` (the workstation at 100 % CPU with
  other agents' runs): 6,341 passed, 34 skipped, 9 failed (31.3 min). None is this row's:
  - `unit-small-fixes-2631:29` - an assertion on the door level `relay_not_restored`; the same base-commit merge interaction as the
    tests-config typecheck error (Known limits). No file of this branch is involved.
  - `unit-review-2600b-fixes:89` - the first page test times out (30 s) while it bundles and loads its page; it fails the same way
    on an export of the base commit run on the same machine.
  - `unit-fe5-2580-ui:129` - the same first-test timeout; it timed out again when run alone under the load. Its esbuild bundle holds
    no file this branch touched (419 inputs on both trees, no settings module; bundling itself took 2-6 s on this branch, 3-9 s on
    the base export). The base export passed it once in between.
  - `unit-station-caps-setting-2600` (3 tests) and `unit-step-up-queue-2540` (3 tests) - timeouts in the full run; passed when run
    again on their own.
  - The settings search specs (`unit-settings-index`, `unit-settings-search-en-2490`, node only) passed in this run.
- `npm run build` (tsc + vite build, fresh `dist/`): exit 0 (3 m 33 s). `node scripts/bundle-budget.mjs --dir dist --enforce`: OK.
- Browser specs, `playwright.config.ts` against `vite preview` of that build (`SW_BASE_URL=http://127.0.0.1:4417/`, at most two
  workers):
  - desktop, a broad pass over 64 settings-related spec files, stopped at 226 of 632 tests when the coordinator asked for targeted
    runs only (workstation overloaded). Of the 226, five failed - `a11y-new-2550:164` (step-up dialog), `evidence-diagnostics-defects:197`
    (MSG-1, the first page's save message), `evidence-k88-plan-advanced:81/104/112` (the devices area page) - and all five passed
    when run again alone (`--workers=1`: 6 passed). The files that pass covered include `evidence-diagnostics-defects` (the tab deep
    links, the chunk loading panel), `evidence-entry-diet-2610`, `evidence-access-s12`, `evidence-arx-remote`, `evidence-backup`,
    `evidence-backup-meters`, `evidence-ha`, `evidence-health`, `evidence-health-warn-2620`, `evidence-log-export-2440`,
    `evidence-mfa-screens-2510`, `evidence-frigate-settings`, `evidence-design-foundation`, `evidence-client-resilience-2540`.
  - desktop, targeted: `evidence-recorder-alert-link-2630` (the `push_help` deep link into the health tab),
    `evidence-settings-intercom-cards-2401` (card and "הכרזות וקול" deep links), `legacy-import-ui-2550` (`tab=backup`),
    `offbox-backup-ui`, `evidence-nvr-less`, `evidence-presence-settings`, `evidence-webrtc-reach-2590`, `evidence-video-conn-test`,
    `evidence-wxmedset`, `evidence-tts-default-2400`, `layout-recorder-health`, `layout-settings-nav-295`, `layout-access-s12`,
    `evidence-multi-nvr`: 74 passed, 14 skipped, 0 failed.
  - phone (`--project=mobile`): `layout-settings-nav-295`, `evidence-settings-intercom-cards-2401`,
    `evidence-synoptic-phone-settings-2360`, `evidence-recorder-alert-link-2630`, `evidence-diagnostics-defects`: 70 passed,
    11 skipped, 0 failed.
  - the unit page specs of the remote-access tab (`SW_UNIT_PAGES=1`, the same preview): `unit-step-up-ui`,
    `unit-second-factor-admin-ui`, `unit-mfa-train-2500`, `unit-mfa-t095-rest-2530`, `unit-mfa-secfix-2500`,
    `unit-lows-frontend-2550-pages`: 29 passed, 10 skipped.
  - The skipped tests are the specs' own live-backend / project skips.
- NOT_RUN on the workstation: the pixel suites (runner baselines), the tablet project, the runner gate.

## Pixel shots that may need the train's runner refresh

None refreshed here. The drawn markup is the same template text (the same 308 `data-*` hooks and 73 `<select>`s across the screen
and its views as in the one file before), and a tab was already drawn only after its chunk landed, so no shot is expected to move;
these are the shots that show a settings tab, for the train's runner refresh if one does:

- `pixel-access-s12` (`tab=access-control`)
- `pixel-settings-intercom-cards-2401` (`tab=access-voice`)
- `pixel-settings-cards-accordion-2402` (the access tab, accordion layout)
- `pixel-legacy-import-2550` (`tab=backup`, the card alone)
- `pixel-onboarding-2530` (`tab=support`, `tab=backup`)
- `pixel-sw-field`, `pixel-sw-segmented` (the first page, "מראה ותצוגה" - not moved by this row)

## Known limits

- The view functions reach the screen's state through public members (the `private` modifier is gone from 73 members). A later
  step could give each tab its own component; that moves shared state (`settings` / `draft` / errors) and needs the settings
  evidence and pixel suites on the runner.
- The design ratchet counts are the same as on the base commit (run on an export of 1c3ab802e: px-literal 25478, native-select 262,
  both already under their baselines there); the baseline file is untouched.
- `npm run typecheck` (tests config) fails on the base commit already, outside this row: `tests/unit-small-fixes-2631.spec.ts(25,9)`
  - its `Record<DoorOutcome, DeviceOutcome>` lacks `relay_not_restored`, the door level REVIEW-FIXES-2631 (review 2630 M1) added in
  `api/door-result.ts`; the two rows met in the release/2631-all merge. Not fixed here (the outcome for that level is the door rows'
  decision); reported to the lead.
