# AKUVOX-READONLY-2610 - an installed Akuvox station, read only

Branch `pilot/AKUVOX-READONLY-2610`, cut from `origin/pilot/STATION-CAPS-2600` at `b137df22f`. Target version: 2.61.
Origin: WisKey's station capabilities schema v1 r2 with its nine vectors, WisKey's event catalog v1 r2, and Arx's unified R3 reply to
WisKey of 09.12 (sections 3 and 4; 4.4: a missing metadata field - firmware, checked_at - is null, never a crash). Consumer of
STATION-CAPS-2600. Status: implemented and tested against fakes and synthetic data only. No WisKey code, no station, no lab, no NMC.

## 1. Scope

For a station whose provider is `akuvox`, Arx is read only in this version:

| shown | hidden (later phases, each needs the owner's approval) |
|---|---|
| the station's info (manufacturer, model, firmware, last check - a field the report leaves out reads "לא ידוע" / "unknown") | door release (every door button, the drawer's door section, the door settings and the station maintenance block) |
| health (online / offline) with its source (`akuvox_diagnostics_sensor`: "חיישן האבחון של העמדה") | answer / decline / hang up, talk, listen |
| the still (snapshot) and live video, by the capabilities | announcements (the station is not offered in the composer either) |
| the ring itself (a call pill / row, the incoming-call banner without its buttons) | people, cards, PIN, QR and schedule writes |
| the entry log, mapped by the event catalog | |

Hidden means absent: no greyed control and no "not available here" line (the STATION-CAPS-2600 line is kept for every other reason).

## 2. What changed

Backend:

| file | change |
|---|---|
| `services/wiskey_station_caps.py` | `EVENT_TYPES_ORDER` (catalog order); `R_PHASE = "phase_not_approved"`, `READ_ONLY_PROVIDERS = {akuvox}`, `READ_ONLY_CAPABILITIES = {video, snapshot, events}`, `HEALTH_SOURCES`; a station's projection gains `read_only` and `health_source`; `can()` answers `phase_not_approved` for every other capability of a read-only provider - AFTER the supported check, so an unknown capability stays "unknown" exactly as the vectors say; `known_station()` and `cached_providers()` |
| `services/akuvox_readonly.py` (new) | the event catalog v1 r2 (13 rows: stage, attempt / final, Akuvox source, Akuvox state "unknown"), `map_event` / `map_page` (an Akuvox row of a type with no Akuvox source becomes `unknown`, its method and result too; card, PIN, major / minor, api_door and source keys are dropped for every provider), and the server-side refusal `read_only_refusal()` (409 `intercom_station_read_only`, `details.reason = phase_not_approved`) |
| `routers/access_control_command.py` | the physical-action chokepoint `_station()` (release, call, TTS, door tech, station ops, triage) refuses a read-only station: not sent, audited as refused with the reason |
| `routers/intercom_media.py`, `routers/intercom_listen.py` | talk start and listen start refuse a read-only station the same way |
| `routers/access_control_reads.py` | the events list and the event detail pass through the catalog mapping |
| `wire/access_control_station_caps.py` | `StationCapabilities` gains `read_only: bool` and `health_source` (closed literal or null); TS regenerated. No new route. |

Frontend:

| file | change |
|---|---|
| `access-control/station-caps-logic.ts` | `phase_not_approved` reason, `READ_ONLY_CAPABILITIES`, `isReadOnly`, `canCall`, `explains`; the drawer row gains model, firmware, health source and the read-only flag; a read-only station shows only its read-only chips and no relay count |
| `access-control/akuvox-readonly-logic.ts` (new) | the catalog in the browser, `mapEvent`, `timelineRow` (the Akuvox line: stage and "אימות מול העמדה: לא ידוע") |
| `screens/wiskey-stations-views.ts`, `screens/wiskey-stations.ts` | a read-only station is rendered with no door / call / announce rights (card, list row, table cell, drawer); the drawer's door section, door settings and maintenance are absent; the capabilities section shows model, firmware, last check, health with its source and the read-only note; read-only stations are left out of the announcement composer |
| `screens/wiskey-overview.ts`, `components/sw-incoming-call.ts` | call controls only where `canCall` allows; the banner keeps the ring, its door buttons only for doors the capabilities offer |
| `screens/wiskey-events.ts` | reads the capabilities once; rows of an Akuvox station go through `timelineRow` (list, table, drawer, print); the catalog line is added under the row |
| `i18n/station-caps.ts`, `i18n/lang/en/i18n/station-caps.ts` | the reason, the row words, the two health sources, the six stages and the verification line, Hebrew and English |

The card / PIN rule end to end: the backend projection already drops card numbers (STATION-CAPS-2600 / intercom adapter); the catalog
mapping drops the card, PIN and the raw Akuvox keys again for every provider, and the browser mapping does the same. Arx shows no card
value from Akuvox at all - not even the catalog rule's last four (stricter than the rule; question 3).

## 3. Tests

| suite | what |
|---|---|
| `smplwise_vms/backend/tests/test_akuvox_readonly_2610.py` (new, 48 tests) | the reader against the nine WisKey vectors (v1 r2) and Arx's missing-metadata vector; the phase gate; every physical route refused, not sent and audited at an Akuvox station while a Hikvision station still releases; talk / listen refused; catalog parity (13 rows); `map_event` for every catalog row x provider; the catalog's card examples never leak; the events route; writes the frontend fixture |
| `frontend/tests/unit-akuvox-readonly-2610.spec.ts` (new, node) | the browser gate against every backend verdict, read-only chips / info / health rows, the catalog against the published rows, the timeline mapping against the backend for every row and provider, Hebrew and English words |
| `frontend/tests/evidence-akuvox-readonly-2610.spec.ts` (new, page) | the stations screen and drawer and the entry log against the mocked backends, desktop and phone |

Fixtures: `smplwise_vms/backend/tests/fixtures/akuvox_readonly_2610/contract_r2.json` is Arx's transcription of the published vectors
and catalog rows (source file hashes recorded; WisKey's files themselves are not copied; no host, address or key).
`frontend/tests/fixtures/akuvox_readonly_2610.json` is GENERATED by the backend test. `frontend/tests/fixtures/station_caps_2600.json`
was regenerated (the replies gain the two new fields; its gate verdicts did not change).

Demo mode: the static preview keeps its invented stations with no rights, so it never shows an Akuvox station; changing the demo data
would move every pixel baseline of these screens. The page spec therefore runs the real app against the mocked backend harnesses
(`wiskey-stations-mocks.ts`, `access-control-mocks.ts`) with a synthetic Akuvox station - the same harness the evidence suites use.

## 4. Open questions for the owner

1. The backend refusal needs to know the station's provider. When the capabilities were never read (an older WisKey, or the read
   failed with nothing cached) the refusal does not apply and today's behaviour holds. Recommendation: keep (an older WisKey cannot
   report an Akuvox station anyway). Alternative: refuse every physical action while the capabilities are unknown.
2. First load: until the screen's first capabilities answer arrives (one request) an Akuvox station's controls follow today's
   behaviour for a moment (the STATION-CAPS-2600 question 4). The server refuses anyway. Recommendation: keep for 2.61; revisit with
   the door phase.
3. Card values from Akuvox are never shown - not even the catalog rule's last four. Recommendation: keep while read only.
4. The catalog's Akuvox state is "unknown" for every type; Arx shows "unknown" even when the station's own `events.types` lists the
   type. Recommendation: keep until WisKey verifies a type on a real station and the catalog says so.
5. Event types with no Akuvox source in the catalog (attempt_limit, door_not_opened, ...) arriving from an Akuvox station are shown as
   unknown, with unknown method and result. Recommendation: keep.
6. Not changed in this row: the deep health check for Akuvox stations (only the health source is named), the card-capture start and
   the person editor's writes (the UI hides them through the writes phase; the server does not refuse them yet - they go to WisKey,
   which has no Akuvox write path), and the CSV export (it is WisKey's file, not remapped). Recommendation: a server-side refusal for
   person / card writes at Akuvox stations in 2.61.x.

## 5. Results (PC, 09.12)

All on the PC (the runner was busy); Python 3.12 venv, Node 24.

- Before the change (the new test file against an empty placeholder module): 48 tests, 38 failed, 10 passed - an Akuvox station's door
  release was SENT before this row. Without the placeholder the file does not import.
- Backend after: `test_akuvox_readonly_2610.py` + `test_station_caps_2600.py`: 79 passed (48 + 31).
- Backend related, run 1 (23 files: the two above, channels, rc.10 pin, pwclean catalogue, capmap, MFA step-up and its gates, wire
  ratchet / route coverage / routers b-e / consumption / drift, routers table, singletons, error-contract inventory, backend i18n x3,
  strict requests): 884 passed, 9 skipped, 3 failed. One failure was in the new file (the events-route test's harness and its leak
  check; fixed, now passing). The other two - `test_capmap_295::test_the_receiver_source_is_the_one_the_vectors_were_made_from`
  (`ha_bridge.py` drift) and `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed`
  (`PUT /home/shades/{entity_id}/favourites`, `PUT /infra/temperature/settings`) - fail identically on the untouched 2600 base
  `b137df22f`: pre-existing, not this row.
- Backend related, run 2 (12 files: the two above, intercom, intercom calls, intercom media, listen gate, talk caps, door tech, station
  ops, triage, event cursor, access-control wire): 499 passed, 1 failed - `test_intercom::test_after_a_timeout_the_relay_stays_held_until_wiskey_answers_and_a_little_longer`,
  a 0.4 s timing window, failed while three other heavy jobs ran on the PC. Alone: branch 2 of 3 passed, base 2 of 2 passed. The
  read-only check adds one cache lookup before the hold check (no WisKey read when the capabilities are not listed). Treat as
  timing-sensitive; to confirm on the runner (NOT a verified pass).
- Ratchets: `scripts/design_ratchet.py` no count above the baseline; `scripts/wire_ratchet.py` 897 = baseline; no new route
  (`scripts/api_inventory.py` regenerates drift from other rows - WISKEY-PKG-2590 and AUTOMATION-HA2612-2590 routes - which was not
  committed here).
- Frontend: `tsc --noEmit -p tsconfig.json` clean; `-p tsconfig.tests.json` clean; eslint on the 9 changed source files clean;
  `unused-exports.mjs --enforce` lists nothing from this row (18 pre-existing entries from other files remain).
- Unit (node): `unit-akuvox-readonly-2610.spec.ts` 6 passed, `unit-station-caps-2600.spec.ts` 10 passed (16 / 16).
- Page spec: `evidence-akuvox-readonly-2610.spec.ts` on a `vite build` preview, `--workers=1`, projects desktop and mobile: 4 passed.
  Evidence: `docs/design/evidence/AKUVOX-READONLY-2610/`. Every preview server started was stopped.
- Before / after shots (same synthetic data, base `b137df22f` vs this branch): `private/planning/akuvox_ro_2610_compare/index.html`
  (private, not in the repo).
- NOT_RUN: the full backend suite; the evidence / layout / pixel suites of the stations screen, the entry center, the entry log, the
  incoming-call banner and the person editor (runner). With today's WisKey no station reports a provider, so nothing changes on those
  screens and the baselines should not move - to confirm on the runner. No device, lab or NMC test (none allowed for this row).
