# STATION-CAPS-SETTING-2600 - a Settings switch for `access.station_caps_only_when_read`

Branch `pilot/STATION-CAPS-SETTING-2600`, cut from `origin/release/2600-all` at `e882b8c54`. Target version: 2.60.
Origin: STATION-CAPS-FIX-2600 added the system administrator's key `access.station_caps_only_when_read` (default `on`) with no screen;
it could be changed only through `PATCH /settings`. Frontend and documentation only: no backend change (the server already refuses
anyone but a system administrator with an audited 403 and audits every change - `routers/settings_patch/modules.station_caps_only_when_read`).

## 1. What the screen does

- **Where:** Settings › Access control › Entrance screen switches › card "Stations screen display" (`system-access-display`, the
  stations-screen half), as the last row after the station media rows. The card is drawn in all three layouts of the tab (cards,
  two tabs, one list), so the row is there in each.
- **Words (owner's):** label "כשאי אפשר לקרוא את יכולות העמדה, להציג רק מה שנקרא בפועל"; the help text says that off (the default)
  keeps the door, talk and video buttons as before with a note when the read failed and nothing was verified before, that on hides
  what depends on the capabilities until a read succeeds, that verified capabilities always decide, that the switch is saved at
  once, and that only a system administrator changes it and every change is logged. English in the i18n pack
  (`i18n/lang/en/i18n/station-caps.ts`, table `setting`); Arabic / Russian fall back to Hebrew like the rest of that catalogue.
- **Direction of the switch:** the switch states the owner's sentence ("show only what was actually read"), so it is **ON when the
  stored key is `off`** (strict) and **OFF when it is `on`** (the default). This is the only reading that agrees with both the brief
  ("when it is off, door, talk and video stay visible as before, with a note") and the backend semantics (`on` = fallback with a note).
  Flipping it on sends `{"access.station_caps_only_when_read": "off"}`; flipping it off sends `"on"`.
- **Who:** the row is drawn only for a system administrator who may edit settings (`can_edit` + `system.configure` + an
  installation-wide `system_admin` allow-binding with no installation-wide deny, never an Arx-only identity - the same client hint the
  second-factor screen uses for `security.factor_reset_channel`). A `system.configure` holder who is not a system administrator, or a
  reader, does not get the row. The server checks again. In the static preview (no session) it is drawn read-only.
- **Saving:** at once, this key alone (one key per request, like Settings › Access control › Policy), never through the card's draft or
  its save button, so a refusal of this key cannot fail the card's other rows. The shared `sw-toggle` in `controlled` mode: it moves
  only after the server confirmed; a refusal keeps it where it was and shows "השינוי לא נשמר · <reason>".
- **Search:** the entry "מתגי מסכי כניסה" of `screens/system-index.ts` got Hebrew and English keywords (`יכולות העמדה קריאה נכשלה להציג רק
  מה שנקרא דלת וידאו` / `station capabilities read failed show only what was read door video`), as the card's other rows are indexed
  there.

## 2. Files

| file | change |
|---|---|
| `frontend/src/screens/system-access-display.ts` | the row (`data-access-display-caps`, `sw-toggle[data-set-station-caps]`), its own save, the admin gate, a style rule for its answer pill |
| `frontend/src/api/system-admin.ts` (new) | `systemAdminOf(me)`, moved unchanged from `components/sw-factor-policy-admin.ts` so both screens share it |
| `frontend/src/components/sw-factor-policy-admin.ts` | imports `systemAdminOf` instead of its private copy (no behaviour change) |
| `frontend/src/api/media.ts` | `ProductSettings['access.station_caps_only_when_read']?: 'on' \| 'off'` |
| `frontend/src/i18n/station-caps.ts`, `frontend/src/i18n/lang/en/i18n/station-caps.ts` | the `setting` texts (label, help, saved, failed) |
| `frontend/src/screens/system-index.ts` | search keywords (Hebrew + English) |
| `frontend/tests/unit-station-caps-setting-2600.spec.ts` (new) | the spec below |
| `docs/user-guide/he/80-settings_HE.md` | a row in the "מתגי מסכי כניסה" table; the 2.53-2.55 table line "ממשק ההגדרות של השרת (אין מסך)" now names the screen |
| `docs/user-guide/he/GUIDE_ALL_HE.html` | rebuilt with `scripts/build_guide.py` |
| `smplwise_vms/DOCS.md`, `smplwise_vms/DOCS_HE.md` | the settings-table line no longer says "no screen"; it names the switch and its direction |
| `docs/design/evidence/station-caps-setting-2600/*.png` | the card with the row, off and on (after a flip), desktop 1440 and phone 390, light, mocked |

## 3. Tests (all on the workstation; the runner was busy with a release gate)

| command | where / commit | result |
|---|---|---|
| `npx tsc --noEmit -p tsconfig.json` | workstation, final tree | exit 0 |
| `npm run typecheck` | workstation, final tree | exit 0 |
| `npm run lint` | workstation, final tree | exit 0 |
| `python scripts/design_ratchet.py` | workstation, final tree | exit 0; hand-switch 160 = baseline 160; no metric up (px-literal 25504 < 25509, baseline not lowered here) |
| `npx playwright test -c playwright.unit.config.ts tests/unit-station-caps-setting-2600.spec.ts --workers=1` (esbuild bundle of the real card on a mocked page, no server) | workstation, final tree | 10 passed (8 tests + 2 screenshot tests with `SW_SHOTS_DIR`) |
| the same spec against the base `e882b8c54` (temporary detached worktree, removed afterwards) | workstation | **6 failed, 2 passed**: every positive test fails (no row, no texts, no keywords); the two "does not get the switch" tests pass vacuously there, as expected |
| `unit-i18n-*` (11 specs) + `unit-settings-index`, `unit-settings-search-en-2490`, `unit-settings-intercom-cards-2401`, `unit-station-caps-2600`, `unit-small-ui-bugs-2343`, `unit-wiskey-talk-dial-2382`, `unit-station-caps-setting-2600`, `--workers=1` | workstation, final tree | 157 passed, **1 failed**: `unit-settings-index` "the group בקרת כניסה ..." expects 17 rows in the "system" group, gets 19 |
| that one spec with the base `system-index.ts` of `e882b8c54` put back temporarily | workstation | the same failure (17 expected, 19 received): **pre-existing on `release/2600-all`**, from LIVE-LOGS-2610 / UNMAPPED-2610 adding two entries; not caused by this change (it only changes one keyword string) |
| follow-up (coordinator): the two new rows are real - tab ids `logs` / `unmapped` in `AREA_TABS.system` (`shell/nav.ts`), routed in `shell/sw-app.ts`, lazy screens `system-live-logs` / `system-unmapped`, listed in the "system" group next to "דיווח בריאות"; `unit-settings-index` now expects 19 with a comment naming them. `unit-settings-index` + `unit-settings-search-en-2490` + `unit-station-caps-setting-2600`, `--workers=1`; `tsc -p tsconfig.tests.json` | workstation, final tree | 18 passed, 2 skipped (the screenshot tests without `SW_SHOTS_DIR`); tsc exit 0 |

What the new spec pins: a system administrator sees the switch, off by default, with the owner's words and an accessible name; a flip
sends exactly `PATCH {"access.station_caps_only_when_read": "off"}` at once, the switch follows the server, the card's save button stays
disabled, a second flip sends `"on"`; a stored `off` shows the switch on; a 403 keeps the switch and shows the reason; a `system.configure`
holder who is not a system administrator, a denied `system_admin` binding and a reader get no row and send no PATCH; the English pack has
the same keys without Hebrew letters; the settings search finds the tab by Hebrew and English words.

NOT_RUN: `evidence-mfa-reset-channel-ui-2520.spec.ts` (needs a preview server; `systemAdminOf` was moved unchanged and the new spec
exercises it through the admin / site admin / deny cases); pixel / evidence suites; the backend suite (no backend change); any live
system (no Home Assistant, no WisKey, no lab).

## 4. Known limits and rollback

- The row shows the switch only to a system administrator; a non-administrator sees nothing about the key (the server's 403 stays the
  real guard).
- No pixel baseline was refreshed (the runner is busy); a pixel spec that shoots the "Stations screen display" card as a system
  administrator will see one more row and needs its baseline refreshed on the runner before this joins a train.
- Rollback: revert the commit. The key, its default and its server rules are untouched; `PATCH /settings` keeps working.
