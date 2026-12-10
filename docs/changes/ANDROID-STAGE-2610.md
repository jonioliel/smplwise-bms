# ANDROID-STAGE-2610 - ship the signed Android app 2.1.1 from the sign-in page

Branch `pilot/ANDROID-STAGE-2610`, cut from `origin/release/2600-all` (`34f43b0fc`), with `origin/pilot/ANDROID-211`
(`e840e540e`, the Android 2.1.1 source; `docs/changes/ANDROID-211.md`) merged in. Not merged anywhere.

## What

1. **APK staged, by the repo's convention** (`scripts/stage_apk.py`, `docs/release/RELEASE_PACKAGE_V1.md` "Bundled Android APK"):
   `python scripts/stage_apk.py <main checkout>/private/android/SmplWiseArx-2.1.1-release.apk --version 2.1.1`, run with
   `apksigner` (SDK build-tools 35.0.0) and Temurin JDK 17 on `PATH`, so the script's cryptographic check and its
   "not the Android debug certificate" check ran (no "apksigner not on PATH" note).
   - Written: `smplwise_vms/downloads/SmplWiseArx.apk` (1,996,294 bytes, SHA-256
     `a02ad5c04283372cc7c1c29c7c6c90d57d9d1d4bd9541e316111db38d9c0b0c4`) and the sidecar `SmplWiseArx.apk.json`
     (`version 2.1.1`, `applicationId com.smplwise.arx.app`, the same sha256).
   - `apksigner verify --print-certs` on the staged copy: verifies; DN `CN=SmplWise Arx, O=SmplWise`, certificate SHA-256
     `9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925` (the new key).
   - **Not committed.** `.gitignore` ignores `smplwise_vms/downloads/*` (README kept) and `*.apk`; no git LFS anywhere in the
     repo; `scripts/release_check.py` fails a release that tracks any APK / keystore. The Dockerfile copies `downloads/` into the
     image (`/app/downloads`, read-only, `SW_DOWNLOADS_DIR`) - the APK is an add-on build-context asset placed by the release
     step, not a git file. The staged files live only in this worktree.
2. **Sign-in page** (`frontend/src/arx/android-download.ts`, `frontend/src/arx/arx-login.ts`): the offer already shows the
   version the server reports (from the sidecar: 2.1.1) with its size and SHA-256. New: for a version 2.1.1 or later a short
   note under the version line (`role="note"`, `data-arx-android-reinstall`):
   - Hebrew: "חתימה חדשה: בטלפון עם האפליקציה הישנה יש להסיר אותה לפני ההתקנה."
   - English (a browser that asks for English, like the rest of the offer): "New signature: on a phone with the old app,
     uninstall it before installing this one."
   - `NEW_SIGNATURE_SINCE = [2, 1, 1]`, `needsReinstallNote(version)`: numeric major.minor.patch compare; every later version
     keeps the note (a phone may still hold a 2.0.x app); an older, empty or unparsable version gets none.
   - The Hebrew/English table is now a `i18n-keep-start` / `i18n-keep-end` block (it was one `i18n-keep` line): the kept count
     rises 872 -> 873 (`docs/i18n/EN_RATCHET.json`, `node scripts/i18n_missing_keys.mjs --ratchet --allow-raise`). Reason: the
     sign-in offer picks its language from the browser (`navigator.language`), before any interface language exists; its
     English is beside it.
3. **Where the app checks for a version:** the Android app has no update check of its own (no request for a version in
   `mobile/android-shell`). The server's only app-version answer is the public `GET <remote>/api/v1/auth/app-download`
   (`services/app_download.public_offer`), which reads the version from the staged sidecar and computes hash and size from
   the file; with the 2.1.1 file staged it answers `{"android": {"url": "api/v1/auth/app-download/file", "version": "2.1.1",
   "sha256": "a02ad5c0...", "size": 1996294, "bundled": true}}`. No code change was needed; no version string is hard-coded
   in the server. (`frontend/src/api/factor-screens.ts` `PHONE_KEY_APP_VERSION = '2.1.1'` already names this version.)
   New opt-in backend test `test_staged_release_apk_is_offered_with_its_sidecar_version` checks exactly that against the
   real staged file; it skips where nothing is staged (CI, the gate runner).

## Important: how the APK reaches an installation

The HA Supervisor builds the add-on from the public `addon` branch, and `origin/addon` carries only
`smplwise_vms/downloads/README.txt` (checked: no APK ever). A gitignored file staged on this PC is therefore **not** in an image
built from the `addon` branch. So the bundled offer appears only in an image built from a context where the APK was staged
(a locally built image). For the installations that install from GitHub, the existing alternative is the administrator
setting (Settings > Remote access > "Android app download": `app.android_url` https address + `app.android_version` 2.1.1 +
`app.android_sha256` above), which wins over the bundled file and gets the same new-signature note. Committing the APK to the
`addon` branch would break the repository rule ("NEVER commit an APK") and `release_check.py`; that is an owner decision, not
taken here.

## Tests (this PC, 2026-12-09)

| What | Result |
|---|---|
| Backend: `SW_WIRE_STRICT=1 pytest tests/test_app_download.py tests/test_supervisor_build_check.py tests/test_docs_config_consistency.py tests/test_settings_patch_audit_order.py` (main checkout venv) | 79 passed, 1 skipped (the existing symlink test: symlinks not permitted on this host); the new staged-APK test ran against the real 2.1.1 file and passed |
| `tsc --noEmit -p tsconfig.json`; `npm run typecheck` (tests + scripts) | 0 errors |
| `npm run lint` (eslint src) | exit 0 |
| `scripts/design_ratchet.py` | no count above the baseline (px-literal 25503 against 25509; the new CSS has no px) |
| `vite build` + `gate:budget` | entry gzip 669,107 B against 670,000 (-893), raw 2,297,642 against 2,316,000; the sign-in page is not in the entry chunk (+2 B vs 669,105 at the base) |
| Playwright `unit-android-download`, `unit-android-app`, `unit-arx-local-login`, `unit-brand-login`, `unit-i18n-en-ratchet-2490` (desktop, `--workers=1`, vite preview of the build) | all passed (61 passed, 2 skipped shot tests in that run; the 5 failures in the same run were `unit-mfa-signin-methods-2510`, a dev-server page spec that imports `/src/...`, which `vite preview` does not serve - see next rows; the evidence spec failed the same way there) |
| Playwright `evidence-android-download.spec.ts` + `unit-mfa-signin-methods-2510.spec.ts` (desktop, tablet, mobile; `--workers=1`; vite dev on `localhost`, as these page specs require) | 47 passed, 6 skipped (shot tests without `SW_SHOTS`), 1 failed: desktop's very first test, `page.evaluate` timeout while the cold dev server compiled the page |
| the same `evidence-android-download.spec.ts`, desktop, re-run on the warm dev server | 11 passed (incl. the new 2.1.1-note and older-version tests). Screenshot checked by eye: the note sits under "version 2.1.1 (1.9 MB)", two centred lines, no overflow |
| Pixel baselines on the runner, full gate | NOT_RUN (the runner is busy with the 2.60 gate) |
| A real Android phone: download from the sign-in page, uninstall 2.0.x, install 2.1.1, register a phone key | NOT_RUN (owner steps in `docs/changes/ANDROID-211.md`, "Missing" 4) |

## Not done / for the lead

- `management/tasks.json` / `test_catalog.json`: no row added (as in ANDROID-211; the lead picks the card and the train).
- `smplwise_vms/CHANGELOG.md` / release notes for 2.61: not written here (release step).
- After the release build, `python scripts/stage_apk.py --clear` (the runbook's last step) in whichever context staged it.

## Rollback

Revert the merge of this branch. The note is display only; the server and the wire are unchanged. Unstage with
`python scripts/stage_apk.py --clear`.
