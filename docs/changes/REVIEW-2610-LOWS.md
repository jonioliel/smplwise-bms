# REVIEW-2610-LOWS - the low findings of the 2.61 general review

2.62 row. Branch `pilot/REVIEW-2610-LOWS`, base `origin/release/2610-all` at `37b986ac9`. Not merged. PC only (the runner runs
the 2.61 gate). Review: `private/planning/review_2610_general.md` (L1-L9). Not touched: `management/tasks.json` (the lead registers
the row at the merge), the runner, the lab, `main`, the entry budget.

## 1. Per finding

| Finding | State | What |
|---|---|---|
| L1 - the settings column jumps in after the page | **fixed** | While `settings-chrome-*.js` is in flight, the column's place holds `settingsNavSlot()`: an empty `<div class="settings-nav-slot" aria-hidden="true">`, 236 px wide on a wide screen, 56 px high up to 1100 px (the search row: 12 px above a 44 px field) and 54 px on a phone (`data-compact`, 10 px above). The sizes are three new design tokens (`--sw-settings-nav-w`, `--sw-settings-nav-row-h`, `--sw-settings-nav-row-h-compact` in `design/tokens.ts`), so the px ratchet does not grow. The page beside or under it keeps its place when `<system-nav>` lands. A few bytes in the entry (one template, four CSS rules). No idle warm-up of the chunk: the home screen still never fetches it (evidence-entry-diet-2610). |
| L2 - the failed state is sticky; the bridge-key notice disappears with it | **fixed** | (a) The failed state's action is "נסו שוב" first: `retrySettingsChrome()` asks the chunk loader again, with no page reload. A plain second `import()` of the same address is answered from the browser's module map without a request (Chromium; the first evidence run showed it: one fetch, the retry never left the page), so `components/chunk-loader.ts` gained an opt-in third argument `landed` (here: the custom element is defined): such a loader re-imports the same-origin `.js` address the browser named in the failure with a fresh `?retry=` query, and counts it as landed only when `landed()` says so. Loaders without it (help, notification detail, camera picker) behave as before; a message without an address (Safari) falls back to `load()`, so the reload action stays the way back there; only after a retry failed too it becomes "רענן את הדף" (hint "רעננו את הדף ונסו שוב"). (b) The shell asks again by itself once per route change into הגדרות while `navigator.onLine` (never on every render). (c) `sw-bridge-key-banner` left the settings-chrome chunk for a loader of its own (`loadBridgeKeyBanner`, chunk `sw-bridge-key-banner-*.js`), so a column that did not load no longer hides the security notice; `data-shell-ready` waits for both. When the notice's chunk failed too, and the user is one it is for (local session, `system.configure` - the line's own rule), the failed state's hint adds "הודעות האבטחה של ההגדרות לא מוצגות עד שהניווט ייטען.". Two new texts, with English. |
| L3 - the user guide lists five groups | **fixed** | `docs/user-guide/he/80-settings_HE.md`: the seven groups, a section on "תחזוקה ואבחון" with its nine rows, "ערוץ ההודעות" under "התראות ואוטומציה", the search aliases and the column's loading / retry behaviour. `83-updates_HE.md`: הגדרות › תחזוקה ואבחון › עדכונים. `GUIDE_ALL_HE.html` rebuilt (`scripts/build_guide.py`). `smplwise_vms/DOCS.md` / `DOCS_HE.md`: the Updates path, and a "Settings column groups" paragraph in "Tabs, home screen and other settings". The comment in `screens/system-nav.ts`. |
| L4 - the old group's words no longer find the moved rows | **fixed** | `SettingsGroup.alias` (search only, never drawn) joins the search haystack; the "תחזוקה ואבחון" group carries "מערכת ותשתית system and infrastructure", and the "ערוץ ההודעות" row has the same words in its keywords. "מערכת עדכונים", "תשתית גיבוי", "system updates", "infrastructure whatsapp" find the rows again. |
| L5 - no signature note for an administrator's offer without a version label | **fixed** (small, item 6) | `showReinstallNote(offer)` in `arx/android-download.ts`: a label that reads as x.y.z decides by `needsReinstallNote` as before; an administrator's address without one (empty, or e.g. "latest") gets the note, which names the affected versions (2.0 and older) and tells 2.1.1+ not to uninstall, so it is safe on any app. A bundled file without a label stays without it. The sign-in page reads it. |
| L6 - the operator doc has no reinstall steps and no assetlinks line | **fixed** | `docs/operations/ARX_ANDROID_SHELL_HE.md`: section 2א (uninstall only from 2.0.x; how to see the installed version; a second way in first; write down the servers; uninstall, install 2.1.2 from the sign-in page, add servers, optional phone key, revoke a dead phone-key row; "App not installed" means a 2.0.x is still there), section 2ב (`security.local_passkey_android` = `com.smplwise.arx.app:9A:E5:8B:00:73:90:0D:20:D3:F7:45:CE:31:C3:4F:53:1B:25:8A:FF:23:AE:A7:B7:43:E8:B0:3F:95:94:99:25`, who - a system administrator on a local session, how - `PATCH /api/v1/settings`, no screen field, how to check `/.well-known/assetlinks.json`), and the two "no server setting at all" lines now name this exception. Section 2 step 4 says 2.1.1+ updates in place. |
| L7, L8, L9 | already done | ANDROID-212 (`6a9df2ff7`): `commit()` in `promote` / `create`, the delete dialog mentions the key only when one exists, `forgetSite` cookie paths; v3 signing stays off (documented there). Not touched. |
| H1, M1-M6 | out of scope | Per the task. (H1 and M1 / M2 were handled by ANDROID-DEFAULT-URL-2610; M4 by ANDROID-212.) |

## 2. Results

Workstation, Node 24.21.0, Python 3.12, Playwright bundled Chromium. PC only.

| Check | Command (in `frontend/` unless noted) | Result |
|---|---|---|
| app types | `npx tsc --noEmit -p tsconfig.json` | PASS |
| tests + scripts types | `npm run typecheck` | PASS |
| lint | `npm run lint` | PASS |
| design ratchet | `PYTHONUTF8=1 python scripts/design_ratchet.py` (repo root) | PASS - no count above the baseline (px-literal 25509). A first version with literal px in `sw-app.ts` went 25509 -> 25512 and was changed to the tokens. Without `PYTHONUTF8=1` the script prints a `UnicodeDecodeError` traceback on this Windows code page before its table (not product). |
| i18n | `node scripts/i18n_missing_keys.mjs` (repo root); `unit-i18n-*` (11 specs incl. `unit-i18n-en-ratchet-2490`, `unit-i18n-api-2442`) | PASS. A first version of the L4 alias as a kept Hebrew literal raised the kept count 873 -> 874; the alias now reads the group's existing catalogue text through `tr()` plus English words. |
| lazy tags | `node scripts/lazy-tags-check.mjs` | PASS (eager 367, NOT_IN_ENTRY 46) |
| unused exports | `node scripts/unused-exports.mjs --enforce` | PASS |
| entry budget | `npx vite build`, `node scripts/bundle-budget.mjs --dir dist --enforce` | PASS - entry 643,610 B gzip (26,390 under 670,000), raw 2,212,104 B. New chunk `sw-bridge-key-banner-*.js` 1,837 B raw / 995 B gzip; `settings-chrome-*.js` 40,382 / 12,398. |
| unit | `npx playwright test -c playwright.unit.config.ts tests/unit-review-2610-lows.spec.ts tests/unit-entry-diet-2610.spec.ts tests/unit-android-download.spec.ts tests/unit-settings-index.spec.ts tests/unit-review-2600c-fixes.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-i18n-core.spec.ts tests/unit-i18n-lang-packs-2443.spec.ts tests/unit-designtokens-297.spec.ts --workers=2` | 93 passed |
| new + entry-diet evidence (preview build) | `SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test tests/evidence-review-2610-lows.spec.ts tests/evidence-entry-diet-2610.spec.ts --workers=1` | 18 passed (desktop, tablet, mobile) |
| settings layout / banner / related evidence (preview build) | `npx playwright test tests/layout-settings-nav-fit-402.spec.ts tests/layout-settings-nav-295.spec.ts tests/evidence-wxh-leftovers-2405.spec.ts tests/evidence-review-2600c-fixes.spec.ts tests/evidence-nav-size.spec.ts --project=desktop --workers=1` | 24 passed, 4 skipped (by the specs) |
| sign-in offer evidence (vite dev server - the spec mounts `/src/arx/arx-login.ts`) | `SW_BASE_URL=http://127.0.0.1:4392/ npx playwright test tests/evidence-android-download.spec.ts --project=desktop --workers=1` | 12 passed (on the preview build it cannot run: 12 failed with "Failed to fetch dynamically imported module /src/...", a harness mismatch, not a product failure) |
| spec waits | `python scripts/gate/lint_spec_waits.py frontend/tests/evidence-review-2610-lows.spec.ts frontend/tests/unit-review-2610-lows.spec.ts` | 0 findings |
| guide | `python scripts/build_guide.py --check` | up to date |
| pixel suite, settings shots | | NOT_RUN (runner-only baselines; the runner runs the 2.61 gate). The placeholder is invisible and the column / failed state look unchanged once loaded, so no baseline should move. |
| tablet / mobile of the older settings layout specs; the full unit lane | | NOT_RUN |
| a real phone (reinstall steps, assetlinks) and Firefox / Safari retry behaviour | | NOT_RUN |

New specs: `frontend/tests/unit-review-2610-lows.spec.ts` (L4 search, L1 / L2 wiring and tokens, the loader's retry address, a foreign or missing address never imported) and `frontend/tests/evidence-review-2610-lows.spec.ts` (L1: the slot holds the column's size and the page keeps its place when the column lands; L2: "נסו שוב" loads the column without a reload, a failed retry offers "רענן את הדף" and a move to another settings page heals it, the bridge-key notice stays visible with a failed column and the hint names it when its chunk failed too). Updated: `unit-entry-diet-2610`, `evidence-entry-diet-2610` (first action "נסו שוב"), `unit-android-download` (L5).

## 3. Known limits

- The retry past the module map needs the failing address in the error message (Chromium, Firefox). Safari names none: there the first retry is a plain `import()`, and after it fails the action is "רענן את הדף" as before.
- After an add-on update under an open tab the old chunk is gone (404), so the retry fails and the page reload stays the way back - the state says so after the first retry.
- The `security.local_passkey_android` change in L6 stays API-only (no screen field), as the review found.

## 4. Rollback

Revert the branch commit. No migration, no server change, the budget and the ratchet baselines are unchanged.
