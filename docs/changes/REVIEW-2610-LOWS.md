# REVIEW-2610-LOWS - the low findings of the 2.61 general review

2.62 row. Branch `pilot/REVIEW-2610-LOWS`, base `origin/release/2610-all` at `37b986ac9`. Not merged. PC only (the runner runs
the 2.61 gate). Review: `private/planning/review_2610_general.md` (L1-L9). Not touched: `management/tasks.json` (the lead registers
the row at the merge), the runner, the lab, `main`, the entry budget.

## 1. Per finding

| Finding | State | What |
|---|---|---|
| L1 - the settings column jumps in after the page | **fixed** | While `settings-chrome-*.js` is in flight, the column's place holds `settingsNavSlot()`: an empty `<div class="settings-nav-slot" aria-hidden="true">`, 236 px wide on a wide screen, 56 px high up to 1100 px (the search row: 12 px above a 44 px field) and 54 px on a phone (`data-compact`, 10 px above). The sizes are three new design tokens (`--sw-settings-nav-w`, `--sw-settings-nav-row-h`, `--sw-settings-nav-row-h-compact` in `design/tokens.ts`), so the px ratchet does not grow. The page beside or under it keeps its place when `<system-nav>` lands. A few bytes in the entry (one template, four CSS rules). No idle warm-up of the chunk: the home screen still never fetches it (evidence-entry-diet-2610). |
| L2 - the failed state is sticky; the bridge-key notice disappears with it | **fixed** | (a) The failed state's action is "נסו שוב" first: `retrySettingsChrome()` asks the chunk loader again, with no page reload. A plain second `import()` of the same address is answered from the browser's module map without a request (Chromium; the first evidence run showed it: one fetch, the retry never left the page), so `components/chunk-loader.ts` gained an opt-in third argument `landed` (here: the custom element is defined): such a loader re-imports the same-origin `.js` address the browser named in the failure with a fresh `?retry=` query, and counts it as landed only when `landed()` says so. This heals a failure of the chunk's OWN file only: when a static dependency of the chunk failed, the browser keeps that dependency failed and the retry cannot bring it - only a reload helps (section 5, M2). Loaders without it (help, notification detail, camera picker) behave as before; a message without an address (Safari) falls back to `load()`, so the reload action stays the way back there; only after the user's press failed too it becomes "רענן את הדף" (hint "רעננו את הדף ונסו שוב"). (b) The shell asks again by itself on a route change into / within הגדרות while `navigator.onLine` (never on every render), until one retry failed (section 5, M2). (c) `sw-bridge-key-banner` left the settings-chrome chunk for a loader of its own (`loadBridgeKeyBanner`, chunk `sw-bridge-key-banner-*.js`), so a column that did not load no longer hides the security notice; `data-shell-ready` waits for both. When the notice's chunk failed too, and the user is one it is for (local session, `system.configure` - the line's own rule), it shows a failed line of its own (section 5, M1). New texts with English. |
| L3 - the user guide lists five groups | **fixed** | `docs/user-guide/he/80-settings_HE.md`: the seven groups, a section on "תחזוקה ואבחון" with its nine rows, "ערוץ ההודעות" under "התראות ואוטומציה", the search aliases and the column's loading / retry behaviour. `83-updates_HE.md`: הגדרות › תחזוקה ואבחון › עדכונים. `GUIDE_ALL_HE.html` rebuilt (`scripts/build_guide.py`). `smplwise_vms/DOCS.md` / `DOCS_HE.md`: the Updates path, and a "Settings column groups" paragraph in "Tabs, home screen and other settings". The comment in `screens/system-nav.ts`. |
| L4 - the old group's words no longer find the moved rows | **fixed** | `SettingsGroup.alias` / `SettingsEntry.alias` (search only, never drawn) join the search haystack: the "תחזוקה ואבחון" group and the "ערוץ ההודעות" row carry the old group's label through `tr()` (section 5, L4). "מערכת עדכונים", "תשתית גיבוי" (in English "system updates", "infrastructure backup") find the rows again. |
| L5 - no signature note for an administrator's offer without a version label | **fixed** (small, item 6) | `showReinstallNote(offer)` in `arx/android-download.ts`: a label that reads as x.y[.z] (as the server reads it, section 5) decides by `needsReinstallNote`; an administrator's address without one (empty, or e.g. "latest") gets the note, which names the affected versions (2.0 and older) and tells 2.1.1+ not to uninstall, so it is safe on any app. A bundled file without a label stays without it. The sign-in page reads it. |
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
- After an add-on update under an open tab the old chunk is gone (404), so the retry fails and the page reload stays the way back - the state says so after the user's first failed press.
- The retry heals the chunk's own file only. When a static dependency of `settings-chrome` (or of the notice chunk) failed, Chromium keeps it failed in the module map and names the top chunk in the error; the fresh-query retry re-fetches the top chunk but cannot bring the dependency. The user then presses "נסו שוב" once, it fails, and the action becomes "רענן את הדף". The automatic retry stops after its first failure, so it does not repeat a request on every navigation.
- `landed` must stay limited to chunks nothing else imports: a browser that does not keep failures could otherwise evaluate a chunk twice (the clean and the `?retry=` address). Both users today (`settings-chrome`, `sw-bridge-key-banner`) are imported only by their loaders.
- The `security.local_passkey_android` change in L6 stays API-only (no screen field), as the review found.

## 4. Rollback

Revert the branch commits. No migration, no server change, the budget and the ratchet baselines are unchanged.

## 5. Branch review 2620 (`private/planning/review_2620_lows.md`: 0 critical, 0 high, 2 medium, 6 low)

| Finding | State | What |
|---|---|---|
| M1 - a failed notice chunk was only a hint inside the column's failed state | **fixed** | The bridge-key notice line has a failed line of its own in its place (`bridgeKeyNoticeFailedLine()`, `[data-bridge-key-failed]`): "בדיקת הודעות האבטחה לא נטענה", hint "ייתכן שיש הודעת אבטחה פתוחה על מפתח הגשר", "נסו שוב" retries the notice chunk only. It shows whether the column loaded or not, and only for a system administrator on a local API session. The column's hint no longer speaks for the notice (the old "...לא מוצגות עד שהניווט ייטען." text and its English are gone). Evidence: column OK + notice chunk 404 -> its own line, "נסו שוב" brings the notice; column 404 + notice OK; both 404. |
| M2 - the retry was described as healing a failed dependency | **fixed** | The `chunk-loader.ts` comment and this note (sections 1 and 3) now say what was checked in Chromium: the fresh-query retry heals the chunk's own file; a failed static dependency stays failed and only a reload helps. The route-change retry stops once any retry of that chunk failed (`retryOnRoute()`, per loader), so a dependency failure is not re-requested on every navigation. `pwa/sw.ts`: an `assets/` request with a `retry` query is looked up and stored under the clean address (`cacheFirst(req, key)`), so retries never add cache entries; the stored answer is the same hashed file. |
| L1 - a failed automatic retry flipped the button to "רענן את הדף" | **fixed** | Per loader, `pressFailed` (only the user's press) switches the action; `anyFailed` (any retry) only stops the automatic ones. Evidence: a failed route-change retry keeps "נסו שוב" and its hint; the next navigation asks nothing; a failed press then shows "רענן את הדף". |
| L2 - double jump at <= 1100 px while a retry is in flight | **fixed** | While a retry after a failure is in flight (`NAV.retrying` / `NOTICE.retrying`) the failed state stays drawn; the empty first-load box is used only on the first load. A press while a retry is in flight is ignored. Evidence: a held retry keeps the failed state and no box. |
| L3 - the sizes were copied, not shared | **fixed** | One source in `design/tokens.ts`: `--sw-settings-nav-w` (236 px), `--sw-settings-nav-row-pad` (12 px), `--sw-settings-nav-row-pad-compact` (10 px), `--sw-settings-nav-field-h` (44 px). `system-nav.ts` (`:host` width, the stacked paddings, the search field height), the failed state's width and the box (`calc(pad + field)`) read them. The earlier `--sw-settings-nav-row-h*` tokens are gone. |
| L4 - English aliases widened the search; Hebrew and English behaved differently | **fixed** | The aliases are now exactly the old group's label through `tr()` - on the "תחזוקה ואבחון" group and the "ערוץ ההודעות" row (`SettingsEntry.alias`, its keywords lost the extra words). In either language the moved rows answer the old group's name the same way the rows still in that group answer its label; no free English words ("system", "infrastructure") are added. |
| L5 - "2.2" was treated as unlabelled | **fixed** | `versionKey()` in `arx/android-download.ts` mirrors the server's `_NUMERIC_VERSION_RE` / `version_key` (x.y[.z], a missing patch is 0); `needsReinstallNote` and `showReinstallNote` use it. The comment says the unlabelled branch matters mainly if the built-in default is removed. Tests: "2.2", "3.0" need the note; "2.1", "2.0", "v2.2" do not decide by version. |
| L6 - the notice chunk was fetched for every session; the hint claimed a hidden notice | **fixed** | `renderBridgeKeyNotice()` checks `isApi() && !onRemote() && can('system.configure')` before it asks for the chunk, so remote, demo and non-admin sessions never fetch it and `data-shell-ready` never waits for it there (evidence: a demo session asks nothing). The hint says "ייתכן ש...". |

Results of this round: see section 6.

## 6. Results of the branch review round

Workstation, Node 24.21.0, Python 3.12, Playwright bundled Chromium. PC only. Same commands as section 2.

| Check | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.json`, `npm run typecheck`, `npm run lint` | PASS |
| design ratchet (`PYTHONUTF8=1`) | PASS - px-literal 25503 (baseline 25509: six literals fewer, now tokens; the baseline file is not lowered here) |
| `i18n_missing_keys` | PASS - kept Hebrew 873 (unchanged) |
| lazy-tags-check / unused-exports --enforce | PASS (eager 367, NOT_IN_ENTRY 46) / PASS |
| entry budget | PASS - entry 643,877 B gzip (26,123 under 670,000), raw 2,213,067 B. `settings-chrome-*.js` 40,583 raw / 12,453 gzip; `sw-bridge-key-banner-*.js` 1,837 / 996 |
| unit: the nine specs of section 2 plus `unit-sw-lang-2520`, `unit-i18n-api-2442` (`--workers=2`) | 128 passed (after one stale assertion in `unit-entry-diet-2610` was updated: the heading is now passed to a shared helper; that spec re-run alone, 5 passed) |
| evidence (preview build): `evidence-review-2610-lows` + `evidence-entry-diet-2610`, three projects | 21 passed |
| evidence (preview build, desktop): the five settings layout / banner / related specs of section 2 | 24 passed, 4 skipped (by the specs) |
| `evidence-android-download` (vite dev server, desktop) | 12 passed |
| `lint_spec_waits.py` on the two new specs | 0 findings |
| `build_guide.py --check` | up to date (rebuilt) |
| pixel suite; older settings specs on tablet / mobile; the full unit lane; a real phone; Firefox / Safari; the service worker's retry keying in a real installed PWA | NOT_RUN (the evidence specs block the service worker; the `pwa/sw.ts` change is covered by a source check only) |
