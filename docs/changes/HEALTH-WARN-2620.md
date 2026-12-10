# HEALTH-WARN-2620 - non-blocking recorder problems: an orange "warning" level, no permanent top banner

Branch `pilot/HEALTH-WARN-2620` from `v2.61.0` (`25ba15b82`). Target: 2.62. Owner request 10.12 (Hebrew chat, recorded in memory
`feedback-health-warning-level-2026-12-10`). Not merged.

## 1. What the owner saw (2.61.0, the NMC site, Provision-ISR, alarms by push)

- A permanent red top banner: "NVR מנותק – אין התראות חיות; … – גילוי המצלמות מה-NVR נכשל" with "לבריאות המערכת".
- Health: "NVR (Provision-ISR)" red "שגיאה" "אין תשובה מה-NVR (source_unavailable)", and "NVR (alertStream)" red.
- Live video and recordings worked. His words: not a disabling problem; it should bother him less; health needs an orange state.

Where it came from: the summary (`services/health_report.py` `summary()`) raised `nvr` = error after the alert channel was down more
than 60 s (its last error `source_unavailable`) and `discovery` = error when discovery never succeeded since the add-on started
(`autosync.STATE` is in memory). Any `error` item drew the banner (`shell/sw-app.ts` `renderSysBanner`).

## 2. What changed

### 2.1 Three levels (backend, additive wire)

`level: "ok" | "warning" | "error"` beside every existing `status` (`ok | warn | error | off`) in `/health/report` (each check and the
report), `/health/summary` (each item and the summary) and `/health/modules` (checks, modules, top level). `off` / `unknown` map to
`ok`. `services/health_levels.py` holds the mapping and the recorder rule below. The `status` words are unchanged, so an older client
keeps working; the new client derives the level from the status when a server sends none (`levelOf`).

### 2.2 The recorder rule (blocking vs degraded)

`health_levels.recorder_problem(settings, conn, recorder_id)` - never a device call:

| condition | video word | level of the recorder's API / alarm channel / discovery problem |
|---|---|---|
| no media server configured, or the video service unreachable (`media_reach`) | `service_down` | error |
| no camera of this recorder registered | `no_cameras` | error |
| its live sessions failed lately (a failure newer than the last success, held 1 h) | `failed` | error |
| a live session of its cameras played (Provision: any time; Hikvision: within 15 min) | `ok` | **warning** - "וידאו חי והקלטות עובדים כרגיל" |
| Provision-ISR without live evidence either way | `unknown` | **warning** - "וידאו חי והקלטות אמורים להמשיך לעבוד" |
| Hikvision without a live session in the last 15 min | `unproven` | error (as before) |

The live evidence is new: `services/video_evidence.py` records the outcome of every live session the relay closes
(`routers/media.py`, stream names `smplwise_<recorder>_chN_main|sub…`; the HA-camera streams `smplwise_ha_*` are skipped), per
recorder, in memory (64 recorders at most, registered with `test_reset`).

Why Provision and Hikvision differ: a Provision unit's HTTP API (`/GetDeviceInfo`, the channel and alarm commands) and its RTSP video
are separate services - an API that does not answer says nothing about the video (the owner's case). A Hikvision recorder's alert
stream and recording search are ISAPI too, so without proof that video plays its outage stays an error.

### 2.3 Level of every check (the review the owner asked for)

| check / item | before | now |
|---|---|---|
| `database`, `storage` (error / refused), `go2rtc` (missing / probe error), `video_service` unreachable, HA forbidden / HA errors, NVR without a media server | error | error (blocking) - unchanged |
| `nvr` (report) - the recorder API does not answer | error | warning when `recorder_problem` is not blocking (detail says what still works and the reason, e.g. `GetDeviceInfo, ConnectTimeout`), else error |
| `events_ingest` (report) - a push recorder (Provision, `event_mode: push` or push-only) | error when not connected | ok "לא בשימוש – אירועים בדחיפה · N התראות נקלטו" while push events arrive; warning + push-setup help when none arrive (`push_silent`) or push is not on for it |
| `events_ingest` (report) - any other recorder, disconnected | error | warning when not blocking (with the video note), else error |
| `discovery` (report) - failed | error | warning when not blocking: "משתמשים ברשימת המצלמות הקיימת" + the video note; else error |
| `events_derive` failing | error | warning (alerts, live video and recordings work) |
| `thumbnails` ffmpeg missing | error | warning (the summary already said warn) |
| `backups` none yet | error | warning (the summary already said warn) |
| summary `nvr` (NVR disconnected) | error | error only when blocking; otherwise `nvr_api` warning "המקליט לא עונה לשאילתות – וידאו חי והקלטות עובדים כרגיל" (or "… אמורים להמשיך לעבוד" without evidence) |
| summary `nvr_push` (push silent / a push recorder down) | error | warning |
| summary `discovery` (never succeeded) | error | warning "גילוי המצלמות מה־NVR נכשל; משתמשים ברשימת המצלמות הקיימת" when not blocking, else error |
| recorder card (`recorder_health`) API section | error | warning "אזהרה" with the same words when not blocking; events section `push_silent` warning |
| bell (`system.health` signal) | alert | `info` for warning items, alert for errors; `recorder.unreachable` notice `info` when not blocking |
| every other check | - | unchanged (their `warn` is now called a warning) |

The characterization golden `tests/fixtures/health_report_char_2450.json` was re-recorded: the only diffs are the new top-level `level`
key and `backups` error -> warn in the two scenarios without a backup (intended, row above).

### 2.4 The top banner (frontend)

- Only `error` items raise the banner (`shell/health-banner-logic.ts` `bannerOf`). Warnings show orange in Health, in the bell, and as
  the orange status dot (the dot already used the `stale` tone for `warn`).
- New setting, Settings > Media (beside "notices about the video service"): **"הצג אזהרות לא משביתות בראש המסך" / "Show non-blocking
  warnings at the top of the screen"**, `health.banner_warnings`, default **off**, system.configure only (`PATCH /settings`), audited
  by the existing `settings.update` audit with its changes. On: the warnings join the banner; a banner with warnings only is orange
  (`--sw-warning-soft` / `--sw-warning-text`, `role="status"`), with an error it stays red (`role="alert"`). `/health/summary` carries
  `banner_warnings`.
- "הסתר" / "Hide" on the banner: hidden for this user until the problems shown change (another item or another level - labels are not
  compared) or 24 hours pass. Stored per user in `/me/prefs` `health.banner_hidden` = `{sig, at}` (closed key, validated in
  `services/user_prefs.py`: `sig` `[A-Za-z0-9_.:,|=-]{1,400}`, `at` an ISO time with a zone). Without a backend, or if the write fails,
  it holds for the page. Another signed-in user starts clean.
- Health page: the badge word for `warn` is now "אזהרה" / "Warning" (was "לתשומת לב"); the recorder card too. Under the alarm-channel
  card of a push recorder with `meta.push_help`, "איך מגדירים?" opens the existing push-setup steps (`recorder-push-help`, lazy chunk,
  with the failed-load panel).

## 3. `source_unavailable` on the Provision unit - findings

- In the adapter (`services/recorders/provision_isr.py`) `source_unavailable` is raised ONLY for an httpx transport failure - connect
  refused, connect / read timeout, TLS handshake failure. A device that answers and refuses maps to other codes (`nvr_not_supported`,
  `source_error`, `source_forbidden`). So it is not a "this recorder does not support the command" answer.
- The redacted NMC capture of 08.12 (`private-evidence/nmc-provision/…`, read only; no device was contacted for this change) shows both
  units answering `GetDeviceInfo` 200, `GetChannelList` / `GetChannelInfo` 200 and listing them in `GetSupportedAPIs` (~140 commands);
  only `GetAlarmStatus*` answer HTTP 400 (hence push-only). The commands the health check and discovery use ARE supported.
- Conclusion: the failures on 2.61.0 are the add-on not reaching the unit's HTTP API in time (the small embedded HTTP server
  refusing / timing out under the 2 s channel poll and the 4 s health timeout, or a network / TLS path difference such as the old TLS
  stack noted in PROVISION-TEST-CLARITY-2590), not an unsupported feature. Therefore: NOT marked "לא נתמך במקליט הזה", and the queries
  are NOT stopped (the events loop already backs off 5 -> 60 s; stopping would hide a real recovery).
- To tell which call fails, the health reading now carries the reason - the command and the exception class
  (`RecorderHealth.reason`, e.g. "GetDeviceInfo, ConnectTimeout"), shown in the card detail; the add-on log already has
  `provision events (<recorder>): source_unavailable (<op>, <Exception>)`.
- Caveat: Provision recording search also uses the HTTP API (playback video is RTSP). "Recordings work" therefore relies on the API
  answering at least intermittently; without live evidence the wording says "אמורים להמשיך לעבוד" (expected to keep working).
- Suggested owner check at NMC (read only, needs his OK): the add-on log lines above for the failing `<op>` and exception class.

## 4. Tests and checks

All runs on this workstation at the commit's tree (Python 3.12 venv, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`; Node 24.21.0).

| what | command | result |
|---|---|---|
| new backend tests | `pytest tests/test_health_warn_2620.py` | 19 passed |
| health / provision / recorder / notify / prefs / settings group | `pytest tests/test_health_*.py tests/test_provision_*.py tests/test_recorder_health*.py tests/test_module_health_2610.py tests/test_notify_sources.py tests/test_notify_core.py tests/test_user_prefs.py tests/test_settings_patch_audit_order.py tests/test_setting_callers_2440.py tests/test_setting_value_parity.py tests/test_docs_settings_2550.py tests/test_secfix_restore_settings_2520.py tests/test_singletons_registered.py tests/test_nvr_less.py tests/test_installation_capabilities.py tests/test_onboarding_2530.py tests/test_ui_lang_pref.py tests/test_settings_nav_pref.py tests/test_tabs_mode.py` | 1 failure (`test_notify_sources` expected `alert` for warn items - intended change, assertion updated to `info`), then `test_notify_sources.py` re-run: exit 0 |
| wire / media / video / i18n group | `pytest tests/test_wire_*.py tests/test_media.py tests/test_media_api.py tests/test_video_services_2431.py tests/test_video_transport_2400.py tests/test_live_socket_caps_2440.py tests/test_live_h265.py tests/test_webrtc_reach_2590.py tests/test_i18n_backend_2490*.py tests/test_i18n_runtime_errors_2520.py tests/test_i18n_errors_en_2520.py` | 1 failure (`test_i18n_backend_2490b` compared a summary item without the new `level` key), assertion updated, re-run with the new tests: 32 passed |
| wire types / API inventory | `scripts/gen_wire_types.py`, `scripts/api_inventory.py` | `wire-health.ts` regenerated; 1991 routes, inventory unchanged |
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tests + scripts types | `npm run typecheck` | exit 0 |
| lint | `npm run lint` | exit 0 |
| design ratchet | `PYTHONUTF8=1 python scripts/design_ratchet.py` | no count above the baseline (px-literal 25508 < 25509) |
| i18n | `node scripts/i18n_missing_keys.mjs --ratchet` | exit 0, EN ratchet unchanged; backend i18n check: without English 0 |
| build + entry budget | `npx vite build`, `node scripts/bundle-budget.mjs --dir dist --enforce` | exit 0; entry gzip 643,678 B (budget 670,000) |
| unit specs | `playwright -c playwright.unit.config.ts tests/unit-health-warn-2620.spec.ts tests/unit-module-health-2610.spec.ts --workers=1` | 11 passed |
| new evidence | `playwright tests/evidence-health-warn-2620.spec.ts --project=desktop --project=mobile --workers=1` | 6 passed |
| related evidence / layout | `evidence-status-pill`, `evidence-health`, `evidence-nvr-less`, `evidence-shell`, `layout-recorder-health`, desktop + mobile, `--workers=1` | 39 passed, 23 skipped (the specs' own skips) |

NOT_RUN: the full backend suite and the full Playwright gate (runner); tablet project; pixel-baseline comparisons (runner);
any real device check (no device was contacted).

New: `smplwise_vms/backend/tests/test_health_warn_2620.py` (19 tests), `frontend/tests/unit-health-warn-2620.spec.ts`,
`frontend/tests/evidence-health-warn-2620.spec.ts` (owner case: no banner + orange cards + push help; the setting brings an orange
banner; a blocking error keeps the red banner and "הסתר" hides it across a reload until the problems change). Evidence screenshots:
`docs/evidence/HEALTH-WARN-2620/`.

Updated: `tests/test_health_report.py` (backups warn; overall status = the worst), `tests/test_provision_sec2590.py` (push_silent is a
warning), the 2450 characterization golden (above).

Pixel baselines that may need a runner refresh (the warn word changed, a new settings row, the banner's "הסתר" key):
health tab (`evidence-health.spec.ts`, `layout-recorder-health.spec.ts`, `layout-camera-image-health.spec.ts`), the status-error
shell shot (`evidence-shell.spec.ts` `shell-desktop-status-error`), `evidence-status-pill.spec.ts`, the settings media tab
(any `system-diagnostics` media shot), and the module health panel (`unit-module-health-2610` is Node only; its layout shots if any).

## 5. DRAFT changelog line (bilingual)

- בעיות שאינן משביתות במקליט כבר לא מציגות פס אדום קבוע בראש המסך: לבריאות המערכת יש רמה חדשה, אזהרה (כתום), למשל מקליט שלא עונה לשאילתות בזמן שהווידאו החי וההקלטות עובדים; ערוץ ההתראות של מקליט שמקבל אירועים בדחיפה מוצג "לא בשימוש – אירועים בדחיפה", ואם לא מגיעות התראות - אזהרה עם "איך מגדירים?". תקלה משביתה עדיין מציגה פס אדום, עם "הסתר" עד שהמצב משתנה או ל־24 שעות; הגדרה חדשה למנהל (כבויה כברירת מחדל) מציגה גם את האזהרות בפס. - Non-blocking recorder problems no longer show a permanent red bar at the top of the screen: system health has a new level, warning (orange), for example a recorder that does not answer queries while live video and recordings work; the alarm channel of a recorder that sends events by push reads "Not in use - events by push", and when no alarms arrive it is a warning with "How do I set it up?". A blocking failure still shows the red bar, with "Hide" until the state changes or for 24 hours; a new administrator setting (off by default) shows the warnings in the bar too.
