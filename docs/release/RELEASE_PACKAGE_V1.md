# SmplWise Arx — V1 release package (T072)

Status: **prepared, not approved**. The owner's acceptance test round and signature close this package; until then
the add-on ships as pilot builds (`0.1.x`) from `main`. `python scripts/release_check.py --tag` verifies the
consistency items below and prints the tag commands to run after approval.

## 1. What is being released

| Item | Value |
|---|---|
| Add-on | `smplwise_vms` (repository root `repository.yaml`, folder `smplwise_vms/`) |
| Version at package time | see `smplwise_vms/config.yaml` (release_check prints it) |
| Bridge integration | `smplwise_bridge` 0.2.1 (shipped inside the add-on, installed into HA's `custom_components/`) |
| Image | Home Assistant `base-python:3.14-alpine3.24` (Alpine 3.24, CPython 3.14; Alpine 3.22 / Python 3.12 until BASE-IMAGE-ALPINE324-2750), dependencies from `smplwise_vms/backend/requirements.txt` with every version locked in `constraints.txt` (every pin has a musllinux wheel for the image's CPython on amd64 and aarch64 — `scripts/lock_python.py --verify-wheels`) |
| Architectures | amd64, aarch64 (as declared in `config.yaml`) |
| Build | Supervisor builds the image from the repository on install / update; no external registry |
| Database migrations | `smplwise_vms/backend/smplwise/migrations/0001` … `0012` (applied in order at start-up; a pre-upgrade backup is written to `/data/backups/auto-pre-upgrade-*.zip` before a version step) |

## 2. Compatibility matrix (tested)

The versions below mirror `current.version` in `management/upstream_watch.json`; the upstream watch
(`scripts/upstream_check.py`, `docs/operations/UPSTREAM_WATCH.md`) reports newer upstream releases and their breaking-change
keywords. Update both together when the lab is upgraded.

| Layer | Tested with | Notes |
|---|---|---|
| Home Assistant Core | 2026.9.2 | Ingress identity headers, Supervisor `supervisor/api`, hassio discovery for the bridge |
| Home Assistant OS / Supervisor | HAOS 18.2 · Supervisor 2026.09.2 | amd64 generic-x86-64 lab host |
| NVR | Hikvision DS-7616NXI-K2(D), firmware V4.84.101, ISAPI over HTTP (port 90 in the lab), RTSP 554 | a read-only NVR user is enough for viewing; the NVR writes added in 0.1.64–0.1.72 (manual recording, OSD, schedules, motion grid, notify matrix, clock, reboot) need the NVR's admin user and sit behind 13 sensitive permissions, every change recorded with a rollback (הגדרות › חיבורים) |
| Relay | go2rtc add-on (AlexxIT) 1.9.14 on the HA host, port 1984 | only the `smplwise_` stream namespace is touched |
| Browsers | Chrome (real, desktop) for MSE / WebRTC / H.264 main profile; Playwright Chromium for the design fixtures | WebRTC decodes the sub profile only; the main profile plays over MSE (see docs/legacy/KNOWN_QUIRKS.md and the lab video facts) |
| Screens | 1440×900 desktop reviewed screen by screen; mobile layout covered by `evidence-mobile.spec.ts` | |
| Lovelace | `custom:smplwise-card` via the bridge's module resource (auto-registered on storage dashboards; YAML dashboards add the resource by hand) | HA restart once after a bridge version change |

## 3. Evidence that backs this package

- Backend: `smplwise_vms/backend/tests` (pytest, 176 tests at 0.1.81) — run `python -m pytest` in the backend folder.
- Live evidence in real Chrome against the lab NVR + HA: `frontend/tests/evidence-*.spec.ts` (`SW_LIVE=1 SW_CHROME=1`), 86 specs at 0.1.81; screenshots under `private-evidence/` (never committed).
- Test rounds on the owner's installation and the full-system reviews: `docs/operations/TEST_ROUND_RESULTS_2026-09-17_HE.md` (rounds 1–5) and `TEST_ROUND_RESULTS_2026-09-22_HE.md` (the 86-spec sweep, the least-privilege walk as viewer / operator / editor, 0.1.79–0.1.81).
- Security: `docs/security/DEPENDENCY_AND_SECRETS_AUDIT.md` (re-scanned at 0.1.81: pip-audit clean, npm audit 0, tree grep 0).
- Design fixtures: 129 checks (`frontend/tests/screenshots.spec.ts`, `screens.spec.ts`) against the demo data.
- Load: `docs/operations/RESOURCE_BUDGET.md` (8 concurrent workers, steady-state p95 < 0.2 s on every screen except the 24 h events list at 0.86 s).
- Live review of the owner's installation: `docs/operations/LIVE_REVIEW_2026-09-17_HE.md` (F1–F26, all handled by 0.1.51).
- Task cards and requirements: `management/tasks.json`, `management/STATUS.md`, `management/TRACEABILITY.md` (`python scripts/progress.py`).

## 4. Known limits (carried into V1 as documented behaviour)

1. **NVR alerts need "Notify Surveillance Center"** in the NVR's motion-detection linkage; without it the alert stream is
   silent and motion events are derived from recordings every 10 minutes (no person / vehicle events). The event centre,
   the overview and the connections page say so.
2. **Multi-camera synchronized playback is best effort**: no verified PTS↔UTC anchor; measured drift (p95) is shown and
   reported; on the lab NVR / relay four tiles degrade to seconds of drift after a minute or two, and a page of nine
   kiosk streams can stall one tile (kiosk defaults to 3×2 per page).
3. **Playback speeds**: 1×, slow motion ×0.5 / ×0.25 and frame stepping on the MSE path; 2× / 4× are disabled because the
   relay delivers the NVR stream in real time (camera-side RTSP speed is not exposed by go2rtc).
4. **NVR writes are scoped to what the owner approved** (0.1.64–0.1.72): manual recording, OSD, arming / recording
   schedules, motion grid and sensitivity, notify matrix, clock / NTP, alarm outputs, storage test, reboot — each behind
   its own sensitive permission, written only after a confirmation that shows the diff, verified by a read-back and
   recorded with a rollback. Still not offered: PTZ, two-way talk, **privacy masks** (the open half of T075: no write
   route, no approval flow, no stream check yet) and the smart-rule parts the V4.84 firmware refuses (`notSupport`).
5. **Excluded from V1 (proposed 2026-09-22, owner to confirm in §7)**: intercom / access control (T054 — no door station
   in the lab; the relay-pulse plumbing works, the doors screen says "not connected yet") and a second NVR / multi-site
   (T058 — an 8–12 h catalogue refactor whose acceptance evidence needs a second recorder). Both stay on the V1 card
   list as explicit exclusions, not as open work.
6. **Concurrency budget**: up to 4 concurrent operators on the reference workstation; the storage report is warmed in the
   background (cold build ≈ 30–50 s on the lab NVR).
7. **Bridge changes need one HA restart** (0.2.1 added the climate / media / number / select / alarm services).
8. **Legacy comparison (T003 / T004 golden traces) — excluded by owner decision (2026-09-22)**: the new adapter proved
   itself in six test rounds on the owner's installation, so no trace capture from the legacy add-on and no
   characterization diff will be produced. What stands in their place: `docs/legacy/KNOWN_QUIRKS.md` (the quirks found
   by reading the legacy code), the migration dry run (`scripts/migrate_legacy.py`,
   `docs/operations/MIGRATION_FROM_LEGACY_HE.md`) and the rollout / rollback runbook. Time-mapping mismatches, if any
   surface later, are handled as bugs against the NVR's wall clock (chapter 20), never by a fixed hour shift.
9. **Playback speeds (T066), written as exclusions**: camera-side RTSP `Scale` is not exposed by go2rtc, so faster than
   real time stays disabled with its reason; audio in slow motion is muted by the browser; behaviour across a recording
   gap after a speed change and group drift after a speed change are not evidenced on a real recording and are not
   claimed.
10. **What a limited user sees**: since 0.1.81 the navigation shows only the areas and tabs the user's bindings allow
    (`TAB_PERMISSIONS`); a direct URL to a screen the user may not open shows the lock panel. Per-camera binding scope
    does not exist yet — the finest scope is the floor (T055).

## 4b. Smoke test after every upgrade

`python scripts/smoke_after_upgrade.py --live` (owner's installation through Ingress; the privileged checks need a VMS
role for the token's user) or `--base http://127.0.0.1:8099` (developer backend). Sixteen read-only checks; the only
side effect is one playback session the script closes. A FAIL line names what broke; a skip names what the caller
may not run.

## 5. Rollback

1. Every version step writes `/data/backups/auto-pre-upgrade-<stamp>.zip` before migrating (kept: last 5).
2. To go back: install the previous add-on version from the repository (pin the repository to the previous commit or
   use the store's version), then restore the pre-upgrade backup from הגדרות › גיבוי ושחזור (project + access scope).
   Migrations are additive (new tables / columns only), so an older backend also runs on a newer database.
3. The bridge integration is re-installed by the add-on on start; a downgrade of the add-on downgrades the bridge on
   the next HA restart.
4. The legacy add-on, if still installed, can simply be started again (see the migration runbook); the NVR is never
   changed by the VMS.

## 6. Open items that only the owner can close

- Acceptance test round on the owner's installation (round-6 checklist: 0.1.78–0.1.81 items plus the device-only flows).
- Confirming the two V1 exclusions in known limit 5 (T054 intercom, T058 second NVR), or supplying the hardware.
- The keyframe-offset / PTS→source-time measurement on a known-time reference frame (T006, lab NVR, ~3 h with access).
- "Notify Surveillance Center" on the NVR (done on 8 channels 2026-09-17; keep it on).
- The design verdict on SW A (T007) and the sign-off of the contract lock (T008) and of the audit (T005).

## 7. Approval

| Field | Value |
|---|---|
| Version approved | |
| Commit | |
| Approved by (owner) | |
| Date | |
| Tag | `vX.Y.Z` — created with `git tag -a vX.Y.Z -m "SmplWise Arx X.Y.Z — approved release"` and pushed after signing |

No target date replaces the gates above: the package is signed only when every listed item is either evidenced or
explicitly excluded.

## Bundled Android APK (owner decision 2026-10-06)

The signed release APK ships INSIDE the add-on image; a person at the login screen downloads it directly from their own system.

1. Build and sign the APK outside git (keystore and signing keys never enter the repository; `*.apk`, `*.jks`, `*.keystore` and `smplwise_vms/downloads/*` are gitignored).
2. Stage it into the build context: `python scripts/stage_apk.py <signed.apk> --version <app version>`. It verifies the zip, the manifest application id (`com.smplwise.arx.app`), the signature (`apksigner verify` must pass - a missing `apksigner` is a failure - with exactly the pinned release certificate `EXPECTED_CERT_SHA256`, never the debug one; `--allow-cert` / `--allow-unverified-signature` are explicit overrides), that `--version` equals the APK's own versionName, writes `smplwise_vms/downloads/SmplWiseArx.apk` and the sidecar `SmplWiseArx.apk.json` (version, applicationId, sha256).
3. `python scripts/release_check.py` reports "bundled APK staged and valid" and "no APK or signing key tracked in git".
4. The Dockerfile copies `downloads/` to `/app/downloads` (read-only, `SW_DOWNLOADS_DIR`). With no APK staged the COPY is a no-op for the files and the login screen offers nothing (unless an administrator saved an external https address, which always wins over the bundled file).
5. Served from the public remote-channel route `auth/app-download/file` (GET/HEAD, ETag, ranges, 6/min and 30/h per client address); the SHA-256 and size are computed by the add-on, the version comes from the sidecar. After the release, remove the staged files with `python scripts/stage_apk.py --clear`.
