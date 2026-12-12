# RECORDER-ALERT-LINK-2630 - "איך מגדירים?" straight from the "no events from the recorder" alert

Branch `pilot/RECORDER-ALERT-LINK-2630` from `origin/release/2620-all` (`006b32f5b`). Target: 2.63.0. Not merged.

## Why

Owner request (lead row, 11.12): the health / bell alert "לא מתקבלים אירועים מהמקליט" (a push-only recorder, e.g. Provision-ISR at
the NMC site, whose push path is silent - SEC-2590-FIXES finding 1, HEALTH-WARN-2620) should carry a direct "איך מגדירים?" / "How do
I set it up?" that opens the existing push-setup steps (RECORDER-PUSH-HELP-2600, `components/recorder-push-help.ts`) for THAT recorder.
Before: the steps opened only from the recorder health card, the push-target panel and the connection form; the notification in the
bell had no way to them (a known limit of RECORDER-PUSH-HELP-2600), and the overview's attention item only reached the health tab.
The alert keeps its warning level (orange; a normal notice, severity `info`, in the bell). No banner change.

## What changed

### Backend (additive, wire-compatible)

- `services/health_levels.py`: `push_help_link(recorder_id)` = `#/system/diagnostics?tab=health&push_help=<id>` (the id URL-quoted),
  `push_help_recorder(link)` (the id back, None for any other link) and `recorder_name(conn, id)` (the saved name, "" when unknown).
- `services/health_report.py`:
  - the summary item `nvr_push` (both branches: push path silent; push recorder down) carries `recorder_id` and `recorder_name` of the
    recorder it is about (the first recorder, `_primary(settings)`, as before). Status / level / label unchanged (`warn` / `warning`).
  - the report's alarm-channel card (`events_ingest`) of a push recorder carries the same two keys in `meta` whenever it shows the help
    (`push_help: true`); the ok card (`push_help: false`) does not.
- `services/notify_sources.py` `health_tick`: the `system.health` signal of `nvr_push` gets `link=push_help_link(<the item's
  recorder_id, else nvr-1>)`; every other health item keeps the default `#/system/diagnostics`. Severity rule unchanged (warn -> info).
  The link is written when a row is created: an already-open row keeps its old link until it resolves (dedupe until resolved).
- `services/notify.py` `serialize`: on the `system.health` row with subject `nvr_push` only, `push_help: {recorder_id, name}` - the
  recorder its link names, else the first recorder (`recorder_scope.PRIMARY`: an older row; the item is always about the first
  recorder); the name is read at answer time. No other row gets the key.
- Wire: `wire/health.py` `HealthHealthSummaryItem.recorder_id` / `recorder_name` (optional, like `since`); `wire/notifications.py`
  `NotificationPushHelp {recorder_id, name}` and `Notification.push_help` (optional). `scripts/gen_wire_types.py` regenerated
  `frontend/src/api/generated/wire-health.ts` and `wire-notifications.ts`.
- Nothing stored changes shape; no migration; no device call; the push-setup VALUES are still read only by the system administrator's
  own audited press inside the dialog (`GET /recorders/{id}/push-setup`, SEC-2590-FIXES finding 6).

### Frontend

- `components/recorder-alert-link-logic.ts` (new, pure): `pushHelpHref`, `pushHelpParam` (the id from `push_help=`, only a well-formed
  recorder id `[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}` - a hand-edited value opens nothing), `pushHelpOfNotification`, `pushHelpOfCheck`,
  `summaryItemHref`.
- The bell (notification centre):
  - `notify-detail.ts`: on a row with `push_help`, a full-width "איך מגדירים?" button (`data-detail-act="push_help"`,
    `aria-haspopup="dialog"`) under the row's actions.
  - `notify-center.ts`: the press marks the row read and opens `<recorder-push-help recorder-id=<id> name=<name>>` IN PLACE over the
    centre (the dialog's chunk through the existing `loadPushHelp`; a failed load says "ההסבר לא נטען · רעננו את הדף ונסו שוב" in the
    centre's toast). Escape / ✕ close the steps only (the shared modal stack: the dialog is the top layer); the centre and the row stay.
    The centre's `@close` on the dialog stops the inner sw-dialog's own `close` event (bubbles + composed): without that it reached the
    shell's `@close` on `<notify-center>` and closed the centre together with the steps (found by the evidence spec; the door dialog
    avoids the same with `beforeclose`). Closing or reopening the centre closes the steps. In place rather than navigating, so a reader who may not open Settings › Health
    still gets the steps (the dialog itself shows the values only to the system administrator and tells anyone else to ask).
  - The row's own link (its "פתח" and a web push's "open") now leads to the health tab with the steps of that recorder open (new rows).
- The health summary:
  - `screens/live-overview.ts`: the attention item of `nvr_push` links to `#/system/diagnostics?tab=health&push_help=<id>` (an older
    server without `recorder_id`: the health tab, as before).
  - `screens/system-diagnostics.ts`: `?tab=health&push_help=<id>` opens the steps of that recorder on arrival (also when the address
    changes while the screen is open) and takes the parameter off the address (`replaceRoute`), so a reload or "back" does not open
    them again. The dialog is drawn outside the report card, so it opens while the report still loads; its sub-heading is the
    recorder's name from the alarm-channel card's meta once the report is there. The card's own "איך מגדירים?" now opens the steps of
    the recorder the server names (before: always the first recorder, with no name).
  - The top bar's status dot (it opens the health tab) and its read-only note for non-administrators are unchanged; the banner is
    unchanged (`shell/health-banner-logic.ts` untouched; warnings raise no banner).
- English: no new text. The button reuses `'איך מגדירים?'` -> "How do I set it up?" and the failure words of RECORDER-PUSH-HELP-2600
  (`msg/components`, `msg/system-a`).

## Files

- backend: `smplwise/services/health_levels.py`, `health_report.py`, `notify.py`, `notify_sources.py`; `smplwise/wire/health.py`,
  `wire/notifications.py`; `tests/test_recorder_alert_link_2630.py` (new, 8 tests).
- frontend: `src/components/recorder-alert-link-logic.ts` (new), `notify-detail.ts`, `notify-center.ts`; `src/screens/system-diagnostics.ts`,
  `live-overview.ts`; `src/api/health.ts`; `src/api/generated/wire-health.ts`, `wire-notifications.ts` (generated);
  `tests/unit-recorder-alert-link-2630.spec.ts` (new, 9 tests), `tests/evidence-recorder-alert-link-2630.spec.ts` (new, 4 tests x
  desktop / mobile); `tests/unit-recorder-push-help-2600.spec.ts` (one source assertion follows the overview link into
  `summaryItemHref`).
- evidence (mocked backend, fake values only): `docs/evidence/RECORDER-ALERT-LINK-2630/` - `bell-detail-admin-desktop.png` (the row's
  detail with the button, tag "מידע"), `bell-help-admin-desktop.png` (the steps over the centre, values after the press, path masked),
  `bell-help-nonadmin-mobile.png` (the steps for a non-administrator: "פנה למנהל המערכת"), `health-link-help-desktop.png` (the health
  tab opened from the link, sub-heading = the recorder's name). The spec writes screenshots only with `ALERT_LINK_SHOTS=<dir>`.

## Tests (actually run)

All on the PC (Windows, Node 24.21.0, Python 3.12 venv), 2026-12-11; Playwright with `--workers=1` (shared PC, runner busy with a
gate). Backend from `smplwise_vms/backend` with `SW_WIRE_STRICT=1 PYTHONUTF8=1`.

Backend:

- `pytest tests/test_recorder_alert_link_2630.py tests/test_health_warn_2620.py tests/test_notify_sources.py
  tests/test_provision_sec2590.py tests/test_health_summary.py tests/test_health_report.py tests/test_health_report_char_2450.py
  tests/test_notify_core.py tests/test_wire_consumption_2450.py tests/test_i18n_backend_2490b.py tests/test_notify_recipient_lang_2520.py`
  -> **147 passed**, 0 failed (new 8; health_warn_2620 19; notify_sources 37; provision_sec2590 13; health_summary 1; health_report 1;
  health_report_char_2450 2 - the characterization golden unchanged; notify_core 27; wire_consumption_2450 13; i18n_backend_2490b 13;
  notify_recipient_lang_2520 13).
- Wider sweep: every `tests/test_(notify|health|wire|recorder|provision)*.py` (65 files) -> **1392 passed**, 0 failed, 0 skipped,
  pytest exit 0.
- `python scripts/gen_wire_types.py --check` -> exit 0 (after regenerating `wire-health.ts`, `wire-notifications.ts`).
- `py -3.12 -m ruff check` on the 7 changed / new backend files -> "All checks passed!".

Frontend:

- `npx tsc --noEmit -p tsconfig.json` -> exit 0. `npm run typecheck` (tests + scripts configs) -> exit 0.
  `npm run lint` (`eslint src --pass-on-unpruned-suppressions`) -> exit 0, no findings.
- `npx playwright test -c playwright.unit.config.ts tests/unit-recorder-alert-link-2630.spec.ts tests/unit-recorder-push-help-2600.spec.ts
  tests/unit-health-warn-2620.spec.ts tests/unit-module-health-2610.spec.ts tests/unit-notify-center.spec.ts
  tests/unit-notify-announce-2480.spec.ts --workers=1` -> **56 passed** (new 9; push-help-2600 9 - one assertion updated, see Files;
  health-warn-2620 6; module-health-2610 5; notify-center 21; notify-announce-2480 6). The first run had 1 failure: the 2600 source
  assertion that pinned the old overview link expression; updated, then the whole set re-run green.
- `npx vite build` -> exit 0; `node scripts/bundle-budget.mjs --dir dist --enforce` -> within budget on the final build (entry
  gzip 646515 B of 670000 B, raw 2223273 B of 2316000 B; the dialog stays its own chunk);
  `node scripts/lazy-tags-check.mjs` -> OK.
- `npx playwright test tests/evidence-recorder-alert-link-2630.spec.ts --project=desktop --project=mobile --workers=1` (preview of the
  build, `SW_BASE_URL`) -> **8 passed** (4 tests x 2 projects). Earlier runs: the bell tests failed at the Escape step (the centre closed
  with the steps - the close-event leak fixed in `notify-center.ts`), then on the phone at the opener (the phone opens the user menu from
  `[data-nav-me]`; spec fixed).
- `npx playwright test tests/evidence-recorder-push-help-2600.spec.ts tests/evidence-health-warn-2620.spec.ts --project=desktop
  --project=mobile --workers=1` -> **16 passed** (push-help-2600 5 x 2; health-warn-2620 3 x 2). That run rewrote the tracked
  screenshots of `docs/evidence/HEALTH-WARN-2620/`; they were restored (`git checkout`), not committed.
- `node scripts/i18n_missing_keys.mjs` (repo root) -> exit 0, hard-coded Hebrew 0, the en ratchet unchanged (`--ratchet` rewrote
  `docs/i18n/EN_RATCHET.json` identical: no diff).
- `PYTHONUTF8=1 py -3.12 scripts/design_ratchet.py` -> exit 0, no count above the baseline (px-literal 25502 vs baseline 25509).

## NOT_RUN

- The runner (a gate was running; lead's instruction), the full backend suite, the full unit / evidence / pixel suites, the tablet
  project, the release gate.
- Pixel baselines: no existing baseline shows a `system.health` `nvr_push` row's detail or the health tab with the dialog open from a
  link; the notification detail of other rows is unchanged.
- No real device, no lab, no real web push.

## Known limits

- An `nvr_push` row opened before this version keeps its old link (`#/system/diagnostics`) until the condition resolves; its
  "איך מגדירים?" works (the server answers `push_help` for the first recorder), only its "פתח" leads to the diagnostics start page.
- The summary item and the notification concern the first recorder only (as before: `health_report._recorder_items`). Other push
  recorders' silence shows on their own recorder health cards (which already had the button).
- A reader without `system.configure` who presses "פתח" on the row still reaches a screen they may not open (unchanged); the in-place
  button is the way for them.
- The other hosts of the dialog (recorder health card, push target, connection form) still let the inner sw-dialog's `close` bubble
  past them (unchanged; none of their parents is known to close on it). Only the centre, where it closed the centre, stops it.
- The deep link names the recorder id only; the dialog's sub-heading shows the name once the health report has loaded.

## Rollback

Revert the branch's commits. Nothing stored changes shape; rows created with the new link keep working after a revert (the old
health tab ignores the unknown `push_help` parameter).

## DRAFT changelog line (bilingual)

- להתראה "לא מתקבלים אירועים מהמקליט" יש עכשיו "איך מגדירים?" ישיר: בפעמון זה פותח את שלבי ההגדרה של המקליט הזה במקום, ומבריאות
  המערכת (ומהקישור של ההתראה) זה פותח את אותם שלבים בעמוד הבריאות. ההתראה נשארת אזהרה כתומה, בלי פס עליון. - The "no events from
  the recorder" alert now has a direct "How do I set it up?": in the bell it opens that recorder's setup steps in place, and from system
  health (and the alert's own link) it opens the same steps on the health page. The alert stays an orange warning, with no top bar.
