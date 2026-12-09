# ANDROID-DEFAULT-URL-2610 - the sign-in page offers the signed Android app 2.1.2 from GitHub by default

Branch `pilot/ANDROID-DEFAULT-URL-2610`, cut from `origin/release/2610-all` (`ca1eadedd`). Not merged anywhere.
Also folds in the 2.61 review findings M1, M2, M3 and the H1 changelog wording (`private/planning/review_2610_general.md`), and
merges `origin/pilot/ANDROID-212` (`6a9df2ff7`: app 2.1.2 sources and the page's `keepKey` / `setKeyIdFp` phone-key fix in
`frontend/src/api/factor-screens.ts`; `docs/changes/ANDROID-212.md`).

## Why

The owner approved distributing the APK as a GitHub release asset. First 2.1.1, then 2.1.2 was published (verified by the lead):
`https://github.com/jonioliel/smplwise-bms/releases/download/android-2.1.2/SmplWiseArx-2.1.2.apk` (1,997,218 bytes, SHA-256
`36f551b8221c22d9772e36b8533d2430514856203f0291388c71a1993d12534b`, version 2.1.2, versionCode 6, the same signing certificate
as 2.1.1, so 2.1.1 updates to it in place). An add-on built from the `addon` branch
carries no APK (`docs/changes/ANDROID-STAGE-2610.md`), so before this change a site offered nothing unless an administrator
saved the three `app.android_*` settings.

## What

1. **Built-in default** (`smplwise_vms/backend/smplwise/services/app_download.py`): `BUILTIN_DEFAULT` (url, version 2.1.2,
   sha256, size) is the one place these values live. `builtin_offer()` re-validates them like a stored row (https only, no
   credentials, version / sha256 patterns, size > 0); a bad edit offers nothing.
2. **Precedence** (`resolve()`): an administrator's address, then the bundled file, then the built-in default. Review M2 (lead
   decision): the administrator's address wins only when its version label is the same as or newer than the fallback's (the
   bundled file when present, else the built-in default); an older or unlabelled saved address loses, so a site that saved the
   2.0.x address (the lost key) no longer keeps offering it. Version compare: numeric `major.minor[.patch]` (`version_key`).
3. **Public answer** (`GET <remote>/api/v1/auth/app-download`): with nothing configured it is now
   `{"android": {"url": <GitHub asset>, "version": "2.1.2", "sha256": "36f551b8...", "size": 1997218, "builtin": true}}`
   instead of `{"android": null}`. An administrator's offer is unchanged (url / version / sha256, no size); the bundled one is
   unchanged (`bundled: true`, computed hash and size). `GET .../app-download/file` still serves only a bundled file (404 otherwise).
4. **How the APK is fetched:** the browser follows the link itself (an `<a href download>` on the sign-in page); the server never
   fetches an external address - the service has no outbound client (pinned by a test), so there is no SSRF surface and no
   allow-list is needed. For an https offer the SHA-256 shown is informational (the server has not checked the remote file).
   The existing rules stay: https only, no user info, no whitespace / control characters, length cap; the page's `parseOffer`
   refuses anything that is neither https nor the add-on's own route.
5. **Sign-in page** (`frontend/src/arx/android-download.ts`): `parseOffer` keeps the size for the built-in default
   (`builtin: true`) as it does for the bundled file; an administrator's address still never gets a size. The page shows the
   version, the size ("1.9 MB"), the SHA-256 and the signature note, as for the bundled file.
6. **Review M1 - the signature note** names the affected versions and says that 2.1.1 and later update in place, so a later
   offer (2.1.2, 2.2.0) never tells a 2.1.1 user to uninstall the app that holds the phone key:
   - he: "בטלפון עם אפליקציה בגרסה 2.0 ומטה (חתימה ישנה) יש להסיר אותה לפני ההתקנה. מגרסה 2.1.1 ומעלה מעדכנים רגיל, בלי להסיר."
   - en: "On a phone with app version 2.0 or older (old signature), uninstall it before installing. From version 2.1.1 on, update
     normally without uninstalling."
   The rule for showing it is unchanged (`NEW_SIGNATURE_SINCE = 2.1.1`, every later version keeps it - a phone may still hold 2.0.x).
7. **Review M2 - Settings › Remote access** (`frontend/src/screens/system-diagnostics.ts`): `GET` / `PATCH /api/v1/settings`
   gain `android_download` for editors only (`source` setting | bundled | builtin | none, `offered_version`, `saved_version`,
   `superseded`; `services/app_download.admin_status`, wire model `SettingsAndroidDownload`, regenerated
   `frontend/src/api/generated/wire-settings.ts`). When a saved address lost, the card shows one line (`role="status"`,
   `data-android-download-superseded`):
   - "הכתובת השמורה מציעה גרסה ישנה; מוצעת גרסה {v}" / "The saved address offers an older version; version {v} is offered instead"
   - unlabelled: "לכתובת השמורה אין תווית גרסה; מוצעת גרסה {v}" / "The saved address has no version label; version {v} is offered instead"
   The card's subheading no longer says "empty = not shown": "Empty = the signed app from GitHub; an address with an older
   version or no version label is not offered." (English in `i18n/lang/en/i18n/msg/system-a.ts`.)
8. **Review M3 - `scripts/stage_apk.py`:**
   - pins the release certificate `EXPECTED_CERT_SHA256 = 9ae58b00...95949925`; `apksigner verify --print-certs` must report
     exactly that digest (any other or an extra signer is refused; the debug certificate is refused as before);
   - a missing `apksigner` is now a failure (was a note); `--allow-unverified-signature` is the explicit, loud override (never
     for a release); `--allow-cert <sha256>` pins another certificate for a deliberate key change, with a warning;
   - `--version` must equal the APK's own `versionName`, read from the binary `AndroidManifest.xml` by a small built-in AXML
     reader (no SDK tool needed); an unreadable versionName is refused.
9. **Review H1 - wording:** the DRAFT 2.61.0 lines of `smplwise_vms/CHANGELOG.md` (summary he/en, the Android item, the install
   note) no longer say the APK is placed into the add-on at the release step; they say the sign-in page offers the signed 2.1.2
   app from the GitHub release by default, with the new note text, and an API-change line was added. `DOCS.md` / `DOCS_HE.md`
   ("Android app download") and `docs/release/RELEASE_PACKAGE_V1.md` (stage step) follow.

## Wire

- `GET /api/v1/auth/app-download`: the `android` object may now carry `size` and `builtin: true` for an https offer (additive;
  the old page ignores `builtin` and shows no size for it). It is no longer `null` when nothing is configured.
- `GET` / `PATCH /api/v1/settings`: new optional `android_download` (editors only; absent for a viewer).
- `contracts/API_INVENTORY.md`: regenerated with `scripts/api_inventory.py`; no change (same routes, same first docstring line).

## Tests (this PC, 2026-12-09)

| What | Result |
|---|---|
| Backend, `SW_WIRE_STRICT=1` (main checkout venv): `test_app_download`, `test_stage_apk` (new), `test_settings_patch_audit_order`, `test_settings_nav_pref`, `test_settings_cards_accordion_2402`, `test_settings_intercom_cards_2401`, `test_docs_config_consistency`, `test_supervisor_build_check`, `test_remote_access`, `test_security_review_220`, `test_local_auth_inventory`, `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_routers_e_2480`, `test_wire_drift_2550` (final tree) | 364 passed, 2 skipped (no staged APK in this worktree; symlinks not permitted on this host) |
| `scripts/stage_apk.py` checks against the real APKs in `private/android/` (read only, apksigner 35.0.0 + Temurin on PATH; nothing staged) | 2.1.1 release: accepted; `--version 2.1.0`: refused (versionName mismatch); another pinned digest: refused; the debug APK: refused (debug certificate). The AXML reader read versionName 2.1.1 from both |
| `tsc --noEmit -p tsconfig.json`; `npm run typecheck` (tests + scripts); `npm run lint` | 0 errors / exit 0 / exit 0 |
| `node scripts/i18n_missing_keys.mjs --ratchet` | no ratchet change (`docs/i18n/EN_RATCHET.json` unchanged; kept count 873) |
| Playwright `-c playwright.unit.config.ts`: `unit-android-download`, `unit-fix-phonekey-2570` (from the ANDROID-212 merge), `unit-android-app`, `unit-i18n-en-ratchet-2490` | 65 passed |
| Playwright `evidence-android-download.spec.ts` on a Vite dev server (localhost), `--workers=1` | desktop 12 passed, mobile 12 passed (incl. the new built-in default test) |
| `scripts/gen_wire_types.py`, `scripts/api_inventory.py` | `wire-settings.ts` regenerated; inventory unchanged |
| Tablet project, pixel baselines, full gate on the runner | NOT_RUN |
| Screenshot of the Settings "older version" line | NOT_RUN (covered by the pure `supersededNotice` unit test and tsc only) |
| A real Android phone downloading 2.1.2 from the sign-in page | NOT_RUN (owner step) |

## Known limits

- **There is no "offer nothing" setting any more.** Clearing the address returns to the built-in default (before, it switched
  the offer off). If a site must not offer the app at all, that needs a new switch - an owner decision.
- `PHONE_KEY_APP_VERSION` stays 2.1.1 (the minimum app for phone keys is unchanged).
- When a newer app is published, update `BUILTIN_DEFAULT` (all four values together); until then a saved address with a newer
  version label wins.
- A real Android phone download from GitHub through the sign-in page: NOT_RUN (owner step).

## Rollback

Revert the merge of this branch. No migration; the settings keys are unchanged.
