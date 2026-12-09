# RECORDER-PUSH-HELP-2600 - in-app setup steps for recorder event push

Branch `pilot/RECORDER-PUSH-HELP-2600` from `origin/release/2600-all` (`921b58940`). Frontend only; no backend, wire or database change.

## Why

Owner request (09.12): Provision-ISR recorders (the NMC site) cannot be polled for alarms; they only push them to an alarm-server
address set on the recorder. Since 2.59 a push-only recorder that sends nothing shows "לא מתקבלים אירועים מהמקליט"
(SEC-2590-FIXES finding 1). The owner wants the setup steps inside the system, next to that alert and in the recorder's settings.

## What changed

- `frontend/src/components/recorder-push-help.ts` (new, loaded on demand): an "איך מגדירים?" dialog (`sw-dialog`, no scrolling) with
  the three numbered steps in the owner's words:
  1. in the home system: Settings › Add-ons › Arx › Configuration › Network, next to 18091 enter 18091, save, restart only Arx
     (the platform is never named: "מערכת הבית" / "the home system");
  2. in Arx, on the recorder's screen: "אירועים" › "דחיפה מהמכשיר", then "יעד דחיפת התראות" › "הצג" and copy address, port, path;
  3. on the recorder's alarm-server (Alarm Server / Alarm Host) page: paste them, heartbeat every 30 seconds.
  - **System administrator** (`systemAdminOf(session.me)`, the same hint the other admin-only screens use; the server decides):
    a "הצג את הערכים" button under step 3 reads `GET /recorders/{id}/push-setup` - on the press only, never on open, because every
    read is an audit row since 2.59 (the hint under the button says so). Then: address, port, the url path masked until "הצג"
    (copy buttons), heartbeat; and the server's status lines per step: port mapping in the home system (`port_mapping` /
    `mapped_port`), whether Arx listens (`listening`), the events mode (`event_mode`), messages received (`received.messages`).
    Only what the endpoint reports; nothing else is guessed. The server's own values replace the defaults in the step text
    (`listen_port`, `heartbeat_s`).
  - **Anyone else** (e.g. a delegated `system.configure` holder): the steps, no button, no read, no path, and
    "הכתובת והנתיב הסודי מוצגים רק למנהל המערכת. פנה למנהל המערכת."
- `frontend/src/components/recorder-push-help-logic.ts` (new, pure): the steps (`pushHelpSteps`) and the status lines
  (`pushHelpStatus`).
- Where it opens (each host imports the dialog with a dynamic `import()` on the first press):
  - `recorder-health-panel.ts` - the recorder health card (Settings › Diagnostics › Health), under the "קבלת התראות" row of a
    push-only recorder or of one whose events section is `push_silent` (the no-events alert);
  - `nvr-push-setup.ts` - "יעד דחיפת התראות" in the recorder's connection settings; the values the panel already read are handed to
    the dialog (no second audited read);
  - `nvr-connection-form.ts` - under the "אירועים" field when editing a Provision-ISR recorder (not in the "add" form: the recorder
    has no id yet).
- `screens/live-overview.ts` - the overview's attention item for the `nvr_push` health item opens the health tab (where the card
  and its "איך מגדירים?" are) instead of the diagnostics start page. The top bar banner already linked to the health tab.
- English: 22 new texts in `i18n/lang/en/i18n/msg/components.ts` (the English pack is lazy).
- Tests: `frontend/tests/unit-recorder-push-help-2600.spec.ts` (node: steps, status lines, English, where it opens, read-on-press only)
  and `frontend/tests/evidence-recorder-push-help-2600.spec.ts` (browser, mocked API: alert + help, settings + help, administrator
  vs not).

## Not done / known limits

- No in-app link to the user guide: the guide (`docs/user-guide/`, section "מגדיר מקליט Provision שמקבל התראות רק בדחיפה" on
  `pilot/OPERATOR-GUIDE-2600`) is not served inside the app, and there is no in-app guide link pattern to follow.
- Port reachability: only what `push-setup` reports (the add-on's port mapping and whether the listener runs). There is no probe of
  the port from the recorder's network, and a non-administrator sees no port status (the endpoint is administrator-only).
- The notification (inbox / web push `system.health` "לא מתקבלים אירועים מהמקליט") is unchanged; it carries no deep link.
- The recorders list row (Settings › connections) is unchanged: the help is one press away under "חיבור".

## Results

PC only (Windows, Node 24.21.0, 2026-12-09); the runner was not used. Commands from `frontend/` unless noted.

| Command | Result |
|---|---|
| `npx tsc --noEmit -p tsconfig.json` | PASS (exit 0) |
| `npm run typecheck` (tests + scripts tsconfigs) | PASS (exit 0) |
| `npm run lint` (eslint src) | PASS (exit 0) |
| `python scripts/design_ratchet.py` (repo root) | PASS - no count above the baseline (px-literal 25504 / 25509, scroll-container 13 / 13, undefined-token 0) |
| `node scripts/i18n_missing_keys.mjs` (repo root) | gap 4, placeholder 1, hard-coded 0 (= `docs/i18n/EN_RATCHET.json`); every new text has its English (checked by the new unit spec) |
| `npx playwright test -c playwright.unit.config.ts` with `unit-recorder-push-help-2600` (new, 9 tests), `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `unit-provision-catalog-i18n-2600`, `unit-a11y-polished-lint` and all 11 `unit-i18n-*` specs, `--workers=1` | PASS 141/141 |
| `node scripts/unused-exports.mjs --enforce` | PASS (no export outside the baseline) |
| `npx vite build` | PASS (exit 0); the dialog is its own chunk `assets/recorder-push-help-*.js` |
| `node scripts/bundle-budget.mjs --dir dist --enforce` | **FAIL, pre-existing**: entry gzip 673,527 B / raw 2,320,505 B against 670,000 / 2,316,000. The base `921b58940` built the same way on the same PC measures 673,522 B gzip / 2,320,505 B raw - already 3,522 B over. This branch adds +5 B gzip, +0 B raw to the entry. Not fixed here (outside this task); `scripts/gates-baseline.json` untouched. |
| `SW_BASE_URL=http://127.0.0.1:4391/ PUSH_HELP_SHOTS=... npx playwright test tests/evidence-recorder-push-help-2600.spec.ts --workers=1` (vite preview of this build, started and stopped by Playwright; mocked API) | PASS 12/12 (4 tests x desktop, tablet, mobile): alert + help and settings + help, each for a system administrator and a delegated `system.configure` holder. Asserted: the steps' words, no platform name, no read on open, one read on "הצג את הערכים" (administrator), no second read when the panel hands its values over, the path masked, the status lines, no button / no read / "פנה למנהל המערכת" for the non-administrator, the dialog body does not scroll, no sideways page scroll, no page errors |
| pytest | NOT_RUN - no backend file changed |

Screenshots (24, three widths, administrator / non-administrator): `private/planning/recorder_push_help_2600/index.html`
(private, not in the repository).

NOT_RUN: the runner; the full unit and evidence suites; pixel baselines (no existing baseline covers the changed screens' new
link: the health card's fixtures in `layout-recorder-health.spec.ts` have no push-only recorder).

## Rollback

Revert the branch's commits. Nothing stored, no wire, backend or setting change.
