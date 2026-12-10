# ANDROID-OFFER-SWITCH-2610 - a switch that controls whether the sign-in page offers the Android app

Branch `pilot/ANDROID-OFFER-SWITCH-2610`, cut from `origin/release/2610-all` (`24d0db566`). Not merged anywhere.

## Why

Owner decision 2026-12-09. ANDROID-DEFAULT-URL-2610 made the sign-in page offer the signed app 2.1.2 from the GitHub release by
default and noted a known limit: clearing the saved address returns to the built-in default, so there was no way to offer nothing.
The owner approved a switch "הצג הורדת אפליקציה בדף הכניסה" / "Offer the app download on the sign-in page": on by default; a site
administrator can turn it off, and then the sign-in page offers no app at all - not the built-in default, not a bundled file and
not a saved address.

## What

1. **Setting** `app.android_offer` (`services/app_download.py`: `KEY_OFFER`, `DEFAULTS` -> `services/settings_store.DEFAULTS`):
   `"true"` (default) | `"false"`. `PATCH /settings` field `app_android_offer` with the pattern `^(true|false)$`, and
   `app_download.normalize` refuses anything else too (422 `validation`, Hebrew text with its English in `error_text_en.json`).
   Like the other `app.*` keys: `system.configure` only (the route's `require`), and audited in the request's `settings.update` row.
   `offer_enabled(conn)`: only a stored `"false"` switches it off; a missing or corrupt row reads as on (the page's `offerSwitchOn`
   uses the same rule).
2. **Precedence** (`resolve()`): when the switch is off it returns before any source is looked at - `Resolution(None, "off", ...)`.
   So `GET <remote>/api/v1/auth/app-download` answers `{"android": null}` (the same shape as "nothing to offer"), whatever is
   saved, bundled or built in. The saved address and labels are kept and come back when the switch is turned on again.
3. **Bundled file route:** `GET` / `HEAD .../auth/app-download/file` answers 404 while the switch is off, so a stale link to a
   bundled APK does not keep serving it.
4. **Settings answer:** `android_download.source` gains `"off"` (wire `SettingsAndroidDownload`, regenerated
   `frontend/src/api/generated/wire-settings.ts`; `AndroidDownloadStatus` in `frontend/src/api/media.ts`).
5. **Settings › Remote access** (`frontend/src/screens/system-diagnostics.ts`): in the "Android app download" card, before the
   address fields, a row `data-android-offer-row` with the shared `sw-toggle` (`data-set-remote="app.android_offer"`, part of the
   card's save set, disabled for a viewer), label "הצג הורדת אפליקציה בדף הכניסה" / "Offer the app download on the sign-in page"
   and the help line "כבוי: דף הכניסה לא מציע את האפליקציה" / "Off: the sign-in page does not offer the app" (English in
   `i18n/lang/en/i18n/msg/system-a.ts`). The "older version" line (`data-android-download-superseded`) shows only while the
   switch is on (the draft value, before saving). No new scrolling container; the module's row look.
6. **Sign-in page:** unchanged - `parseOffer({android: null})` is null and nothing is shown (already covered by
   `evidence-android-download` "not configured: nothing is shown" and the unit spec).

## Wire

- `GET /api/v1/auth/app-download`: `{"android": null}` again possible (switch off). Same shape as before ANDROID-DEFAULT-URL-2610.
- `GET .../auth/app-download/file`: 404 while the switch is off.
- `GET` / `PATCH /api/v1/settings`: new key `app.android_offer` in `settings`; `android_download.source` may be `"off"` (additive).
- `contracts/API_INVENTORY.md`: regenerated with `scripts/api_inventory.py`; no change (same routes, same first docstring line).

## Tests (this PC, 2026-12-09)

| What | Result |
|---|---|
| Backend, `SW_WIRE_STRICT=1` (main checkout venv): `test_app_download` (9 new test functions, 15 cases: default on, off for the built-in default / saved address / bundled file and its route, validation, `normalize`, permission, audit, corrupt row), `test_settings_cards_accordion_2402`, `test_settings_intercom_cards_2401`, `test_settings_nav_pref`, `test_settings_patch_audit_order`, `test_wire_consumption_2450`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_wire_routers_b_2450`, `_c_2470`, `_d_2470`, `_e_2480`, `test_wire_route_coverage_2460`, `test_docs_config_consistency`, `test_i18n_errors_en_2520`, `test_remote_access`, `test_security_review_220`, `test_local_auth_inventory`, `test_supervisor_build_check` | 697 collected: 695 passed, 2 skipped (no staged APK; symlinks not permitted on this host), exit 0 |
| `scripts/gen_wire_types.py` / `--check` | `wire-settings.ts` regenerated (`source` gains `"off"`); `--check` exit 0 |
| `scripts/api_inventory.py` | inventory unchanged |
| `scripts/i18n_backend_errors.py` | without English: 0 |
| `tsc --noEmit -p tsconfig.json`; `npm run typecheck`; `npm run lint` | exit 0 / exit 0 / exit 0 |
| `scripts/design_ratchet.py` | no count above the baseline (hand-switch 160 = baseline; the row uses `sw-toggle`) |
| `node scripts/i18n_missing_keys.mjs --ratchet` | refused - pre-existing, not from this change: `gap msg/automation: פותח מנעול של עמדה בקריאה בלבד – לא יופעל` (`screens/scenes-panel.ts` uses the automation catalogue while the English is in `msg/api-automation`; neither file is touched here). The two new keys are not reported |
| Playwright `-c playwright.unit.config.ts`: `unit-android-offer-switch-2610` (new), `unit-android-download`, `unit-android-app`, `unit-fix-phonekey-2570`, `unit-i18n-en-ratchet-2490` | 69 passed, 1 failed: `unit-i18n-en-ratchet-2490` "every catalogue key has its English" - the same pre-existing `msg/automation` key as above |
| Playwright `evidence-android-download.spec.ts` on a Vite dev server (localhost), `--workers=1` | desktop 12 passed, mobile 12 passed (incl. "not configured: nothing is shown" = the `{"android": null}` answer of the switch-off state) |
| `vite build` + `scripts/bundle-budget.mjs --dir dist --enforce` | entry gzip 642,904 B (budget 670,000), raw 2,209,582 B (budget 2,316,000): OK |
| Visual check, Settings › Remote access (demo mode, Vite dev, narrow pane) | the row renders first in the Android download card with the shared toggle and the help line, in the card's row look |
| Tablet project, pixel baselines, full gate on the runner, live remote channel | NOT_RUN (PC only; the runner is busy) |

## Known limits

- The switch hides the offer only; the address fields stay editable while it is off (so an administrator can prepare an address).
- The switch affects the sign-in page offer and the bundled file route only; an app already installed on a phone is not touched.

## Rollback

Revert the merge of this branch. No migration; a stored `app.android_offer` row is then ignored (the offer is on, as before).
