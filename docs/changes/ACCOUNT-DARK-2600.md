# ACCOUNT-DARK-2600 - the passkey list of "My Account" in the dark scheme

Branch `pilot/ACCOUNT-DARK-2600`, cut from `origin/release/2590-all` at `65412ec02`. Owner report (approved for a fix): in
החשבון שלי › אבטחה the passkey list (מפתחות גישה) stays light when the interface is dark, and it already did before
TOKENS-LASTUSED-2590 (which only added the masked-network line to that list). PC only; no runner, lab, Home Assistant, NVR, go2rtc or
WisKey contact. Mocked wire contracts only.

## 1. Finding: no product defect; the "dark" pictures were light pictures

* **Product.** `sw-passkeys` (and the other blocks of `sw-account-security`: `sw-device-keys`, `sw-access-tokens`, `sw-second-factor`)
  paint only with `--sw-*` tokens; there is no hard-coded light colour, no unthemed surface and no missing theme hook. With the dark
  scheme in force, every passkey row sits on the personal menu's dark surface, the name field is a dark field and the text reads at
  >= 4.5:1, in all seven skins (classic, domus, tesla, bubble -> domus while frozen, crystal, infra, soft), on desktop (1440x900) and on
  the phone (390x844), and in the home interface's "החשבון שלי" sheet (`.acc-body` lends the home theme's colours through the tokens).
  Measured with `getComputedStyle` up the composed tree (section 3).
* **Where the light picture came from.** The TOKENS-LASTUSED-2590 compare harness (`evidence-tokens-lastused-2590.spec.ts`, `shots`)
  switched only `prefers-color-scheme` (`page.emulateMedia({ colorScheme })`). The installation scheme defaults to `light`
  (`frontend/src/design/apply.ts`: `installation.scheme = 'light'`; `prefers-color-scheme` is consulted only for `auto`), so its
  "dark" captures were the light scheme (`<html data-theme="light">`). Both its "before" and "after" pictures were light, which reads as
  "the bug existed before". Reproduced: the same harness steps give `data-theme=light` on desktop and phone
  (`private/planning/account_dark_2600_compare/harness-old-dark-*.png`).

## 2. What changed (tests only; no product file)

* `frontend/tests/mfa-screens-mocks.ts`: `openSecurity(page, query = '')` takes extra search parameters for the page view
  (`&skin=<id>&scheme=dark`); its wait for the lazily loaded security section is 15 s instead of the default 5 s (on the busy PC the
  first open of a run missed 5 s three times in this task, always passing alone).
* `frontend/tests/evidence-tokens-lastused-2590.spec.ts` (`shots` only): asks for the scheme itself (`&scheme=<light|dark>`) for the
  account lists and the partner card, and asserts `html[data-theme]` equals the requested scheme before capturing - a "dark" picture
  of the light scheme now fails instead of being saved.
* `frontend/tests/unit-account-dark-2600.spec.ts` (new regression guard): per skin x {dark, light}, the passkey rows of
  החשבון שלי › אבטחה sit on a dark bed (relative luminance < 0.1) in dark and a light bed (> 0.6) in light, the row ink reads at
  >= 4.5:1 on it, and the name field follows the scheme; plus the home interface's account sheet with a dark home theme. Desktop and
  phone (the tablet project skips it).

The module's own look is untouched; nothing else is restyled. No CSS, token or component changed.

## 3. Tests (real results, PC, 2026-12-09)

Preview of `frontend/dist` built from this branch's base (`vite build`; no source change since), demo mode with mocked routes,
`SW_BASE_URL=http://127.0.0.1:4191/`, `--workers=1`.

| Check | Command | Result |
|---|---|---|
| Probe (temporary, not committed): every painted background inside the security blocks, 7 skins, dark | Playwright, desktop + mobile | no light background anywhere; menu surface dark in every skin |
| Regression guard, first run | `npx playwright test tests/unit-account-dark-2600.spec.ts --project=desktop --project=mobile --workers=1` | 29 passed, 1 failed (mobile soft/light: the 5 s `openSecurity` wait); that case passed alone (1 passed) |
| TOKENS-LASTUSED spec incl. fixed `shots` | `SW_SHOTS_DIR=... npx playwright test tests/evidence-tokens-lastused-2590.spec.ts --project=desktop --project=mobile --workers=1` | 7 passed, 1 failed: the first test of the run hit the 5 s `openSecurity` wait (fixed above); both `shots` runs passed with the new `data-theme` assertion |
| Final run, both specs | `npx playwright test tests/unit-account-dark-2600.spec.ts tests/evidence-tokens-lastused-2590.spec.ts --project=desktop --project=mobile --workers=1` | **36 passed, 2 skipped** (the two `shots` tests: `SW_SHOTS_DIR` not set in this run), 8.6 min |
| Test typecheck | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 (run twice: before and after the final `openSecurity` wait edit) |
| Lint | `npx eslint <changed files>` | exit 0 (the test files are outside the lint config: "File ignored" warnings only; no `src` file changed) |
| App typecheck | `tsc --noEmit -p tsconfig.json` | NOT_RUN as a separate step: no `src` file changed |
| Design ratchet | `python scripts/design_ratchet.py` | every count equal to its baseline (color-literal 1984, px-literal 25509, undefined-token 0, native-dialog 3, native-select 263, native-table 58, hand-switch 160, scroll-container 13) |

**Fails before / passes after.** There is no product fix, so the guard passes on the unchanged build by design (it is the receipt that
the dark list is dark and keeps it so). What failed before is the compare harness: the old `shots` steps render `data-theme=light` for
"dark" (reproduced on desktop and phone); with the change the `shots` test asserts the scheme and its dark pictures are dark.

Compare page: `private/planning/account_dark_2600_compare/index.html` (old harness "dark" vs real dark, light and dark lists, crystal
and domus, desktop and phone, the fixed TOKENS-LASTUSED pictures).

### NOT_RUN

* Linux pixel baselines (runner) - not affected by a test-only change, but not run.
* Full release gate (runner busy with the 2.59.0 release; this branch must not use it).

## 4. Limits, rollback

* The TOKENS-LASTUSED-2590 compare page (`private/planning/tokens_lastused_2590_compare_2026-12-09.html`) still shows its old light
  "dark" pictures; the correct dark pictures of the same four lists are in section 4 of this task's compare page.
* Rollback: revert the commit (tests only).
