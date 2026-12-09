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
| `services/akuvox_readonly.py` (second commit) | `read_only_ids(settings=None)` (from the capabilities - the cache or one due read - or the cache only; never raises) and `stations_refusal(read_only, ids)` (409 `intercom_station_read_only`, `details.stations` = the read-only ids hit) |
| `services/intercom_writes.py` (second commit) | the person-write gate `gate_person_write` refuses when the stations the write names or acts on (a card reader) are read only - before any read - and, after the scope rule, when the person's own stations are (an unrestricted caller's write now reads the person once while a read-only station is known; otherwise unchanged); `gate_create(..., settings=)` refuses a new person / station user named at a read-only station |
| `routers/access_control_people.py`, `routers/access_control_station_people.py`, `routers/access_control_capture.py` (second commit) | create passes the settings to `gate_create`; station users: adopt and delete-from-station through `gate_create`, ignore refuses the step (neither stored in Arx's list nor mirrored); card-capture confirm re-checks the reader's and the person's stations |
| `services/access_grants.py` (second commit) | an external access grant whose doors (or whose person's stations) include a read-only station is not approved (409, audited `denied` / `station_read_only`), so the worker provisions nothing; the stations from the capabilities cache (the service holds no settings) |
| `services/akuvox_readonly.py` (third commit, question 7) | `provisioning_verdict(settings, ids)` -> `go` / `wait` / `deny` with the station ids behind it. Fails CLOSED, unlike `read_only_ids`: a read-only station is `deny`; a station the capabilities do not name while WisKey offers the read (nothing read yet after a restart, a failed read with nothing verified to carry, a station the document leaves out, a read that raised) is `wait`; a WisKey that does not offer the read (question 1) is `go`. Without settings (a harness that never started the worker) only the cache decides, and only a `deny` |
| `services/access_grants.py` (third commit, question 7) | the provisioning worker re-checks the grant's doors - and, while a read-only station is known, the linked person's own stations (one WisKey read, never a write) - against the CURRENT capabilities (`_SETTINGS`, the snapshot: the cache or one due read) before anything is sent. `deny`: nothing sent, audited `access.grant.provision` denied / `station_read_only` (with the stations), the grant's authority withdrawn as `refused` (a grant that never reached WisKey ends at once as `revoked`). `wait`: the existing provisioning hold (`provision_after` + `PROVISION_RETRY_S`, no attempt spent; the grant still ends at its window's end), audited `access.grant.provision_held` / `capabilities_not_read`. The code of an active grant: `deny` -> `not_delivered` / `station_read_only` (no PIN generated or written); `wait` -> stays `pending` for a later pass |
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
| `smplwise_vms/backend/tests/test_akuvox_readonly_writes_2610.py` (new, 9 tests, second commit) | at an Akuvox station every person and card write is refused 409, `not_sent`, audited, and no frame reaches the fake WisKey: create, update (the person's stations, or a patch naming the station), delete, archive / restore / on-off / temporary cancel, card by number in and out, photo; card capture start (reader or person at the station) and confirm (a capture read before the station was reported); station users ignore; `gate_create` for adopt / delete; grant approval; a person wholly on other stations keeps every write; a restricted caller gets the scope answer first |
| `smplwise_vms/backend/tests/test_akuvox_readonly_grants_worker_2610.py` (new, 12 tests, third and fourth commits) | the verdict helper (deny / wait / go, an old WisKey, a read that raised); a grant approved before its station was reported as Akuvox is not provisioned - nothing sent, audited denied / `station_read_only`, `refused` - with the worker started and from the cache alone; after a restart with an empty cache the worker waits (hold, no attempt spent, nothing sent) and provisions once the capabilities are read (Hikvision) or denies (Akuvox); a Hikvision-only grant still provisions and its code leaves; an older WisKey keeps today's behaviour; no code is written at a station reported as Akuvox after activation; a code waits while the capabilities are unread; the linked person's own stations (fourth commit): an Akuvox station there denies with nothing written, an unread one waits, Hikvision-only provisions |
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
   Narrowed by review round 3 (section 8, M1): once this WisKey has offered the read, a station of the served copy the capabilities do
   not name is refused (retryable `intercom_capabilities_not_read`); only a WisKey that never offered the read keeps today's behaviour.
2. First load: until the screen's first capabilities answer arrives (one request) an Akuvox station's controls follow today's
   behaviour for a moment (the STATION-CAPS-2600 question 4). The server refuses anyway. Recommendation: keep for 2.61; revisit with
   the door phase.
3. Card values from Akuvox are never shown - not even the catalog rule's last four. Recommendation: keep while read only.
4. The catalog's Akuvox state is "unknown" for every type; Arx shows "unknown" even when the station's own `events.types` lists the
   type. Recommendation: keep until WisKey verifies a type on a real station and the catalog says so.
5. Event types with no Akuvox source in the catalog (attempt_limit, door_not_opened, ...) arriving from an Akuvox station are shown as
   unknown, with unknown method and result. Recommendation: keep.
6. DECIDED (owner via the lead, 09.12): the server refuses card capture and every person or card write at an Akuvox station (409,
   audited, nothing sent) - done in the second commit of this row. The deep health check and the CSV export stay out of scope.
7. CLOSED (the lead's decision, 09.12: re-check in the worker now) - done in the third commit of this row. The approval still decides
   from the capabilities CACHE (it can pass after a restart, before anything read the capabilities), but the provisioning worker now
   re-checks every grant against the CURRENT read-only stations before it sends anything: a grant approved before its station was
   reported as Akuvox, or approved from an empty cache, is never provisioned to an Akuvox station, and a station whose capabilities
   were not read yet makes the worker wait (a retryable hold, not a denial). Out of the check, as before: the strip of a revoked grant
   (it removes access) and the push of a narrowing (an approved amendment is checked at its approval).
8. While an Akuvox station is known, an unrestricted administrator's person write reads the person once first (to learn their
   stations), so a person WisKey no longer has answers Arx's uniform 404 instead of WisKey's own not-found. Recommendation: keep.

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

### Second commit: the server refuses person and card writes (PC, 09.12, one test group at a time - the PC was low on memory)

- Before (the new file against the first commit's code): 8 failed, 1 passed (the control test: a person wholly on other stations keeps
  every write). The writes were SENT before: create / update answered 200, the card-capture start went out to the fake (504 unknown),
  the station-user ignore was stored and mirrored (`ok`), the grant was approved. The reworked confirm test (on the scripted
  enrollment of `test_intercom.py`) also failed before: the card was added (200).
- After: `test_akuvox_readonly_writes_2610.py` 9 passed.
- Group 1 - `test_intercom_writes_s11.py`, `test_akuvox_readonly_2610.py`, `test_wiskey_station_people_2390.py`,
  `test_intercom_capture_lease.py`: 122 passed.
- Group 2 - `test_access_grants.py`, `test_grants3_295.py`, `test_harden271_access_grants.py`, `test_adoptr6_295.py`: 133 passed.
- Group 3 - `test_intercom.py -k "capture or people or person or editor"`: 90 passed.
- Group 4 - `test_mfa_stepup_gates_2490.py`, `test_capmap_295.py`, `test_error_contract_inventory_2490.py`, `test_pwclean_295.py`:
  104 passed, 2 failed - the same two pre-existing failures as on the base `b137df22f` (the step-up list names exactly the same two
  routes; the capmap drift is `ha_bridge.py`).
- No frontend file changed in this commit (the screens already hide these controls). No new route; no wire model changed.
- NOT_RUN: the full backend suite and the runner suites (as for the first commit).

### Third commit: the grant worker re-checks the stations (question 7; PC, 09.12, `SW_WIRE_STRICT=1`, one group at a time)

- Before (the new file against the second commit's code): 9 tests, 7 failed, 2 passed. The two that passed are the controls (a
  Hikvision-only grant provisions; an older WisKey keeps today's behaviour). The 7 failures show the gap: a grant approved before its
  station was reported as Akuvox was provisioned (both the worker-started and the cache-only variant), a restart with an empty cache
  provisioned at once (no wait), the code was written at a station reported as Akuvox after activation, and the helper did not exist.
- After: `test_akuvox_readonly_grants_worker_2610.py` 9 passed.
- Group 1 (grants) - `test_access_grants.py`, `test_grants3_295.py`, `test_grantsmin_295.py`, `test_harden271_access_grants.py`,
  `test_wiskey_service_grant_observe_2550.py`, `test_wiskey_service_grants_v3_2520.py`: 188 passed.
- Group 2 (Akuvox) - `test_akuvox_readonly_grants_worker_2610.py`, `test_akuvox_readonly_writes_2610.py`, `test_akuvox_readonly_2610.py`:
  66 passed.
- Group 3 - `test_intercom.py -k "grant or capture or people"`: 48 passed, 136 deselected.
- Group 4 (other users of the grant worker) - `test_externalbuild_297.py`, `test_sharedid_293.py`, `test_k7_redecide_chunked.py`,
  `test_r381_short_code_window_297.py`, `test_stationsync_295.py`, `test_accessreq_293.py`, `test_access_arrival.py`: 190 passed,
  1 skipped.
- No frontend file, route or wire model changed. The linked person's own stations were not covered by this commit's tests; the fourth
  commit adds them.
- NOT_RUN: the full backend suite and the runner suites (the runner is running a release gate).

### Fourth commit: tests for the linked person's own stations (PC, 09.12, `SW_WIRE_STRICT=1`)

- Three tests on a contact already linked to an Arx-created WisKey person who holds access at another station (st-c) than the grant's
  door (st-a): st-c reported as Akuvox -> denied (`station_read_only`, `details.stations = ["st-c"]`), only the person read, no write;
  st-c not in the capabilities while an Akuvox station is known elsewhere -> held (`capabilities_not_read`, no attempt spent, no write);
  st-c Hikvision -> provisioned.
- Before (the person-stations branch of the check disabled by hand): 2 failed (deny, wait), 1 passed (the Hikvision control). After:
  3 passed; the whole file 12 passed. No source change in this commit.
- Lint: `ruff 0.17.5 check --isolated --select F` on the runner over the three changed Python files (sent on stdin; the runner's
  checkout was not touched): all checks passed.

## 6. Review fixes (Fable review of 09.12) and the installation switch

Merged `origin/release/2600-all` first (STATION-CAPS-FIX-2600 / -SETTING-2600: `fallback`, `access.station_caps_only_when_read`).
Merge decision: the fallback NEVER re-enables an action at a station known read only (server `can()` and the screens' `can()` both
answer `phase_not_approved` for a non-read capability of a read-only station in any mode other than `reported`).

Owner decisions relayed by the lead (09.12):
- Removals at a read-only station are ALLOWED and audited `read_only_removal` (strip / revoke, a narrowing push, deleting or archiving
  a person, switching a person off, ending a temporary access, removing a card, deleting a station user, a held deletion in triage).
  One constant: `services/akuvox_readonly.READ_ONLY_ALLOWS_REMOVALS = True`. Additions, renames and every other change stay blocked
  (a rename is a non-removal write). Bulk people is strict (no removal path).
- `access.akuvox_writes_allowed` (`off` default = read only, strict; `on` = an Akuvox station behaves exactly like Hikvision, for the
  owner's own tests). System administrator only (routers/settings_patch/modules.akuvox_writes_allowed; every refused attempt is audited - a caller without
  `system.configure` by the settings gate (`system.configure` denied), a caller who may configure but is not a system administrator by the
  switch itself (`access.akuvox_writes_allowed` denied / `not_system_admin`) - and every change allowed with from / to; PATCH /settings is
  already step-up gated). The switch frees only stations whose provider label is exactly `akuvox`; a
  duplicate, a missing provider or any other maker stays read only. Screen: Settings > access display, a controlled switch with a
  warning line (he / en). Superseded by review round 2 (section 7, H3): the switch is in backup.SETTINGS_KEEP (never exported) and every
  restore writes it `off`.

| # | Finding | Fix | Test (fail before / pass after) |
|---|---------|-----|------|
| 1 | Tile / map / home card / converted run opened an Akuvox door | `routers/access_control_door.open_door` refuses (409 `intercom_station_read_only`, audited, nothing sent) before step-up and before the relay is reserved; `door_run_guard.open_plan_doors` goes through it | `test_akuvox_readonly_review_2610::test_f1_tile_unlock_of_an_akuvox_station_is_refused_unsent_before_step_up` |
| 2 | A lost command list / incompatible api / failed read forgot the Akuvox station (fail open) | durable set `access.station_providers_known` (JSON id -> label, written on every successful read, removed only by a successful read naming the station with a write-approved provider; memory mirror, persisted off the request thread, loaded at start); `commands_unknown` / `api_incompatible` are treated like `no_copy` (never stored over a reported copy); every guard consults the set first; read-only stations never get the base fallback | `test_f2_losing_the_command_list_keeps_the_verified_akuvox_station`, `test_f2_a_firmware_change_plus_a_failed_read_keeps_the_akuvox_station`, `test_f2_the_set_is_stored_survives_a_restart_and_only_a_write_approved_read_removes_it`, `test_f2_the_set_and_the_switch_are_kept_on_this_installation_never_in_a_backup` (renamed in round 2), `test_station_caps_2600::test_unknown_command_list_or_incompatible_api_keeps_what_was_verified_like_no_copy` |
| 3/4/5 | Chokepoints: engine ports, installer, schedules, grants, cards, bulk | engine ports (`WiskeyServiceEngine._write` / `delete`, bulk engine `_write`, `set_station_access`, door window / emergency wrappers, automation per-door send); installer `station_for_write`, schedule `_require_station` / plan check / `_send_write`; door technical settings (`_begin`), station maintenance `sync` / `clock_refresh`, profiles (a group gains no read-only station), triage resolve; grants: approve uses the settings-based verdict (WAIT = retryable 409 `capabilities_not_read`), `push_narrowing` (DENY drops the added doors, audited `access.grant.amend` dropped; WAIT keeps `needs_push`), `access_cards.attach`, rename refused; bulk `gate_row` -> RowError `station_read_only` in the dry run | `test_akuvox_readonly_ratchet_2610` (ONE ratchet: every module naming a station-changing WisKey command has a recorded decision, guarded files consult the rule), `test_f4_bulk_import_and_edit_at_an_akuvox_station_are_refused_in_the_dry_run`, `test_f4_a_widening_amendment_never_reaches_an_akuvox_station`, `test_f5_a_revocation_at_an_akuvox_station_is_sent_and_audited_read_only_removal`, `test_akuvox_readonly_writes_2610` (updated: removals allowed) |
| 6 | Provider spelling / duplicates / id case | allow-list `WRITE_APPROVED_PROVIDERS = {"hikvision"}` over `strip().lower()`; a station named twice is labelled `duplicate` (read only); the durable set and `hits()` match ids case-insensitively (ids stay exact elsewhere) | `test_f6_any_provider_outside_the_allow_list_is_read_only`, `test_f6_only_hikvision_however_spelled_is_writable`, `test_f6_a_station_named_twice_is_read_only_and_refused`, `test_f6_a_station_id_in_other_letter_case_is_matched` |
| 7 | The linked person's stations were skipped | always read when a link exists and capabilities are offered; an unreadable person or an incomplete record = WAIT | `test_f7_a_linked_persons_station_missing_from_the_capabilities_waits` |
| 8/14 | A hold was audited and bumped on every pass | `provision_held` audited once per grant and reason; no revision bump; new columns `hold_reason` / `held_since` (migration 0231, provisional number); after `HOLD_ALERT_S` (30 min) `access.grant_attention` kind `held_<reason>`; the grant row shows the reason (`attention`, the list's "why" line); the code wait is audited once | `test_f7_...` (audited once), `test_f8_a_long_hold_raises_the_attention_notice_and_shows_on_the_row` |
| 9 | Missing English | `error_text_en.json`: READ_ONLY_TEXT, NOT_READ_TEXT, the switch's refusal; UI texts for `intercom_station_read_only`, `station_read_only`, `capabilities_not_read` (door tech, station ops), `code_station_read_only` (bulk, he/en/ar/ru), the hold reasons (he/en/ar/ru) | `test_f9_the_refusals_have_their_english_text`, `test_i18n_errors_en_2520` |
| 10 | Akuvox entity list | out of scope - open question for WisKey (below) | - |
| 12 | Private event keys | mapped once in the adapter (`intercom_adapter._event_view` / `event_detail`); the private keys are dropped for every provider | `test_f12_private_event_keys_are_dropped_for_every_provider` |
| 13 | The read-only answer came before the scope rule | `gate_person_write`: the scope rule first, then the named stations, then the person's own | `test_akuvox_readonly_writes_2610::test_a_restricted_caller_is_answered_by_the_scope_rule_before_the_read_only_rule` |

### Open questions (review fixes)

1. Removals default: `READ_ONLY_ALLOWS_REMOVALS = True` (owner, 09.12). The owner can flip it to make a read-only station refuse
   removals too (then a revoked grant at an Akuvox station stays `revoking` until the switch or the station changes).
2. WisKey (finding 10): we need the entity list of an Akuvox station (which HA entities WisKey creates for it: lock, doorbell, camera,
   sensors) to keep the HA-side controls read only too. Not implemented.
3. CLOSED by review round 2 (H3, the lead's decision): a restore never turns Akuvox writes on - the switch is never exported and every
   restore writes it `off` (audited, `via: restore`).
4. Corrected by review round 2 (H5): the station lifecycle and the platform fleet configuration / maintenance were wrongly `exempt` (they
   write people and door settings AT a named station) - both are guarded now. Still exempt, with the WisKey source of each in the ratchet:
   WisKey's job queue action (cancel), the access-review receipt, the visit record, the station metadata save / import (WisKey's own
   records: zone, owner, tags, thresholds, window - no device write), the webhook and the event retention. Schedule writes addressed by a
   `job_id` are resolved to their station now (M3b); a `claim_id` write is a release (a removal).

### Results of the review fixes (PC, 09.12, `SW_WIRE_STRICT=1`, one group at a time; the runner was busy)

| Group | Files | Result |
|-------|-------|--------|
| Akuvox | test_akuvox_readonly_2610, _writes_2610, _grants_worker_2610, _review_2610 (new), _ratchet_2610 (new) | PASS |
| Station caps | test_station_caps_2600 | PASS |
| Grants | test_access_grants, test_harden271_access_grants | PASS (after one fix: a worker without settings keeps today's verdict) |
| External access | test_externalbuild_297 | PASS |
| Bulk people | test_bulkpeople_295 | PASS |
| Station permissions | test_stationperm_295 | PASS |
| Door windows | test_doorwin_api, _compile, _watch, test_doorwin2_roles, _review2, test_f3a_doorwin_dw03/05/06_295 | PASS (after one fix: the prepared engine is handed out unwrapped) |
| Emergency | test_door_emergency, test_capemergency_295, test_capemergency2_295, test_wkr5_295_emergency, test_door_emergency_retry_open_295 | PASS |
| Automation | test_door_automation_295 | PASS |
| Installer | test_wiskey_installer_clock, _technical, _platform, _lifecycle | PASS |
| Schedule writes | test_wiskey_schedule_writes | PASS |
| Door tech / maintenance / triage / profiles | test_wiskey_door_tech, test_wiskey_station_ops, test_wiskey_triage_2400, test_wiskey_profiles, test_wa4_2580_profiles | PASS |
| Intercom | test_intercom | PASS |
| Security | test_mfa_stepup_gates_2490, test_audited_refusals_sa2_04, test_singletons_registered | PASS |
| Capmap / i18n / backup / door path | test_capmap_295, test_i18n_errors_en_2520, test_backup, test_harden271_backup_keys, test_wiskey_door_path | PASS |
| Frontend | `tsc -p tsconfig.json`, `tsc -p tsconfig.tests.json`, eslint on the changed files, unit specs akuvox-readonly-2610, station-caps-2600, station-caps-setting-2600, access-external, bulk-people, i18n completeness, i18n api | PASS (two specs updated: an unknown maker is read only now) |

NOT_RUN: the full backend suite, the full frontend lint, the pixel / evidence specs (`evidence-akuvox-readonly-2610.spec.ts` and the
access-display screenshots - the new switch row changes that screen), the runner gate. No device or lab test (nothing was sent to a real
WisKey or station).

## 7. Review round 2 (Fable re-review of 648bedf3b, 09.12) - fixes

Source: `private/planning/review_akuvox_2610_round2.md` (0 critical, 5 high, 7 medium, 4 low) and the lead's decisions. Every probe of
`private/planning/akuvox_2610_probes/test_review_akx_round2.py` became a regression test in
`smplwise_vms/backend/tests/test_akuvox_readonly_round2_2610.py` (its final assertions inverted).

| # | Finding | Fix |
|---|---------|-----|
| H1 | A station replacement moved people ONTO an Akuvox station | `routers/wiskey_installer_lifecycle._lifecycle_read_only`: `prepare` refuses a read-only target (409 `intercom_station_read_only`, audited, nothing sent); `apply` always reads WisKey's job and refuses when its target is read only NOW (learned after the prepare). A read-only SOURCE (retire / replace away from it) is a removal: allowed, the row carries `read_only: read_only_removal` |
| H2 | The fleet door configuration / maintenance wrote an Akuvox station | `routers/wiskey_installer_platform`: the previews refuse read-only stations (409, `details.stations`, nothing sent); Arx keeps `review_id -> stations` of its own previews for 30 min (in memory, reset with the router); `config_apply` / `maintenance_enqueue` refuse one whose stations are read only now and - while any read-only station is known - a review Arx did not preview (409 `installer_review_unknown`: preview again); with no read-only station known an unknown review is sent as on the base (WisKey judges it) |
| H3 | A restore turned Akuvox writes ON | `services/backup.py`: `access.akuvox_writes_allowed` (and the new `access.station_caps_offered`) in SETTINGS_KEEP - never exported or inserted; `_akuvox_writes_off` writes it `off` after EVERY restore (replace and merge) inside the restore transaction, audits a change (`allowed`, `{from, to: "off", via: "restore"}`) and makes this process stop trusting its cached value at once |
| H4 | The acceptance tool's door pulse opened an Akuvox door | `routers/wiskey_validation.pulse`: refused at a read-only station (409, audited `wiskey.validation.pulse` denied / `station_read_only`) before the step-up and before anything is sent; the page's `can_pulse` is false for such a station |
| H5 | The ratchet's exemptions rested on a false premise | lifecycle and platform moved to guarded (`port`, guarded in their routers); each remaining exemption records the WisKey source that shows "no device, no access" |
| M1 | The re-onboarding wizard pulsed an Akuvox relay | `_no_pulse_at_read_only`: for `kind=reconfigure` of a read-only station the `locks` choice `map_active_relay` and the `mapping` step (the pulse) are refused (409, audited); `camera_only` / `keep_confirmed_mapping` stay |
| M2 | Turning the switch off was not seen by callers without settings | the switch is cached with invalidation (`akuvox_readonly._SWITCH`): the PATCH and every restore call `switch_changing(conn, value)` - readers stop caching, a change to `off` is enforced at once (before the commit), and when the writing transaction ends (`db.on_transaction_end`) the stored value is read afresh; a read that raced a change is never cached (`gen`). `writes_allowed_conn` never caches |
| M3 | Hikvision regression: approval answered 409 `capabilities_not_read` on a WisKey that offers no capabilities | `wiskey_station_caps.snapshot`: a moment without the copy / its command list keeps the last `not_reported` answer; `provisioning_verdict`: while nothing tells anything about the stations (`no_copy` / `commands_unknown` / `api_incompatible`), this WisKey never answered the read (durable `access.station_caps_offered`) and no read-only station is known, the verdict is GO - the base's behaviour. WAIT stays for a WisKey that offers (or once offered) the read |
| M3b | Schedule writes failed open when the plan list was unreadable; `job_check` was never resolved | `_read_only_refusal`: while a read-only station is known, a plan or job whose station cannot be resolved (list unreadable, id missing) is 409 `intercom_capabilities_not_read` (retryable, `not_sent`); a `job_id` is resolved through `operations_list` (`_jobs_now`); the deploy's preflight passes the station it just checked |
| M4 | The ratchet's blind spots and its substring check | `features/start`, `sync/station_v1`, the signed capture actions, every talk command and `pulse` / `door_pulse` / `hold_open` are in the command list, with a decision for every module naming them; the guard check is structural (an AST call to a primitive of `akuvox_readonly` or a recorded guard helper, directly or through a function of the same file); GUARDED_PATHS pins the functions the reviews named. `release` is deliberately not listed (dozens of unrelated modules use the word) |
| M5 | The people CSV upsert could update people on an Akuvox station | `wiskey_people_csv.request_preview` refuses `upsert` while any read-only station is known (409 `intercom_station_read_only`, `reason: station_read_only`, nothing sent); `create` is unchanged |
| M6 | `reduces()` ignored the window and timing | `access_grant_engine.window_widens`: an earlier start, a later end, a dropped bound or ANY timing change is not a reduction; `_push_read_only` treats a wider window as an addition at every door of the scope and, on DENY, takes the widening back on the grant row (`_narrowed_window`) |
| M7 | Arx-written HA automations / scenes could unlock a WisKey lock of an Akuvox station | `automation_scope.read_only_lock_station` inside `grant_reasons` (every save, run, scene capture and scene / script activation path): `lock.unlock` / `lock.open` of a WisKey lock whose station (door map, else the entity's own config entry) is read only -> reason `station_read_only` -> 409 `intercom_station_read_only` (automation and schedule error mappers). Locking stays allowed. Stored automations are not flagged on the screen (not done) |
| L1 | "every attempt audited" | it was: the probe's user lacked `system.configure`, so the settings gate refused and audited first (`system.configure` denied); a caller who may configure but is not a system administrator gets the switch's own denied row (it is committed with the 403). Wording corrected above; pinned by a test |
| L2 | A database connection per check; a WisKey read under the write lock | the switch is cached (M2); `read_only_ids` / `read_only_refusal` / `provisioning_verdict` take the caller's write connection (`conn=`) and, when a capabilities read is due (`wiskey_station_caps.due`), run it inside `db.unlocked` - the door, command, door-tech, station-ops, triage, installer and lifecycle guards pass it |
| L3 | Concurrent stores could store an older set | one persist lock; each store takes the set as it is when its turn comes |
| L4 | Migration 0231 | unchanged (no clash); keep the provisional-number note |

### Open questions (round 2)

1. A NEW device in the wizard (`kind=add`) has no station id until WisKey creates it; its provider is unknown until `confirm_device`.
   The `mapping` pulse of a new Akuvox device is therefore not refused by Arx. Recommendation: ask WisKey to expose the provider in the
   `confirm_device` step, then refuse the pulse there too.
2. Stored automations / scenes that already unlock a read-only station's lock are refused when re-saved or run from Arx, but Home
   Assistant still runs them on their own triggers, and the automations screen does not flag them yet. Recommendation: a flag on the list
   in the next row (and the WisKey entity-list question, finding 10, stays open).
3. The acceptance page hides the pulse at a read-only station (`can_pulse` false) but its muted line still reads "no door permission";
   a dedicated line needs a wire field (`read_only`). Recommendation: add it with the door phase.
4. While a read-only station is known, an Arx restart between a fleet-configuration preview and its apply needs a new preview (the review
   map is in memory). Recommendation: keep.

### Results (PC, 09.12, `SW_WIRE_STRICT=1`, the repository venv; the runner runs the 2.60 gate)

| Group | Suites | Result |
|-------|--------|--------|
| Round-2 regression | test_akuvox_readonly_round2_2610 (30 tests) | PASS; on a copy of 648bedf3b 25 FAIL - every regression test - and 5 pass: the four base-behaviour guards (`test_h2_a_hikvision_review_still_applies`, `test_h2_without_a_read_only_station_...`, `test_m3b_without_a_read_only_station_...`, `test_m5_create_mode_...`) and L1 (already true on the base, see the L1 row) |
| Akuvox | test_akuvox_readonly_2610, _writes_2610, _grants_worker_2610 (restart tests now mark "this WisKey offered the read", M3), _review_2610 (switch test invalidates the cache after a raw write; backup test flipped, H3), _ratchet_2610 (rewritten, M4) | PASS |
| Station caps | test_station_caps_2600 | PASS |
| Grants / external / bulk / station permissions / requests | test_access_grants, test_harden271_access_grants, test_externalbuild_297, test_bulkpeople_295, test_stationperm_295, test_accessreq_293 | PASS |
| Door windows | test_doorwin_api, _compile, _watch, test_doorwin2_roles, _review2, test_f3a_doorwin_dw03/05/06_295 | PASS except the flaky `test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four`: 3 of 8 runs fail here and 2 of 6 fail on 648bedf3b too (the test counts the dispatcher's timed waits, which start before a hung worker records its call; no emergency or door-window source changed in round 2) - recorded, not fixed here |
| Emergency / automation doors | test_door_emergency, test_capemergency_295, test_capemergency2_295, test_wkr5_295_emergency, test_door_emergency_retry_open_295, test_door_automation_295 | PASS |
| Installer / schedules / acceptance | test_wiskey_installer_clock, _technical, _platform, _lifecycle, test_wiskey_schedule_writes, test_wiskey_live_validation_2390 | PASS (after one fix: an unknown review is refused only while a read-only station is known) |
| Door tech / maintenance / triage / profiles / intercom | test_wiskey_door_tech, test_wiskey_station_ops, test_wiskey_triage_2400, test_wiskey_profiles, test_wa4_2580_profiles, test_intercom | PASS |
| Security / backup / i18n | test_mfa_stepup_gates_2490, test_audited_refusals_sa2_04, test_singletons_registered, test_capmap_295, test_i18n_errors_en_2520, test_backup, test_harden271_backup_keys, test_wiskey_door_path, test_secfix_restore_settings/fk/validate_2520, test_settings_patch_audit_order | PASS (after two fixes: the restore drill does not compare the switch the restore itself writes off - `backup_drill.KEEP_COMPARE_EXCLUDED` - and an absent switch row is not written; `test_settings_patch_audit_order` lists the switch's validator - that test already failed on 648bedf3b) |
| Automations / schedules / scenes | test_automations_notify, test_fix_automation_2570, test_fix_automation3_2571, test_sched_nested_2580, test_schedules_api, _conditions, _review, _review2, _scope, _trash_runs, test_schedimpact_295_addon, test_home_scene_manage_2500, test_error_envelope_family678_2520, test_i18n_backend_2490c, test_default_names_i18n_2490 | PASS |
| WisKey misc | test_wiskey_final280, _final281, _final3_281, test_wiskey_join_live_2382, test_stationsync_295, test_t06_admission_295, test_f3a_acr5_gate_295, test_adoptr6_295, test_eccact_readback_295 | PASS |
| Review probes | round 2 (private/planning/akuvox_2610_probes/test_review_akx_round2.py) + round 1 A and B | every round-2 probe now FAILS except L1 (its user lacked `system.configure`; see the L1 row); round 1: every finding probe FAILS; the two control probes (`test_f4_control_...`, `test_f6b_...`) pass as they should |
| Frontend | tsc -p tsconfig.json, tsc -p tsconfig.tests.json, eslint src, unit-station-caps-2600, unit-station-caps-setting-2600, unit-akuvox-readonly-2610 | PASS (27 passed, 2 skipped); no frontend source changed in round 2 |

NOT_RUN: the runner gate (the runner runs the 2.60 gate), the Playwright evidence specs, the live lab.

## 8. Review round 3 (Fable re-review of a4f5da77c, 09.12) - fixes

Source: `private/planning/review_akuvox_2610_round3.md` (0 critical, 0 high, 2 medium, 6 low; verdict: safe to ship 2.61 with the switch
off) and the lead's brief. Every attack probe of `private/planning/akuvox_2610_probes/test_review_akx_round3.py` (`test_r3_b*`) became a
regression test with its final assertions inverted: `smplwise_vms/backend/tests/test_akuvox_readonly_round3_2610.py` and
`test_akuvox_readonly_round3_handoff_2610.py` (L1 / L5). The 26 Hikvision probes (`test_r3_c*`) stay in the review folder and stay green.

| # | Finding | Fix |
|---|---------|-----|
| M1 | A station Arx never read was writable on every direct route | `akuvox_readonly.unread_ids`: once this WisKey has offered the capabilities read (`offered`, durable), a station of the served copy the capabilities do not name - just added, its read failed or lags - is "not read". `read_only_refusal` answers it 409 `intercom_capabilities_not_read` (retryable, `details.stations`, `retry_after_s`), so every direct route that already asked the rule refuses it, nothing sent: the door release (screen, tile, map, home card, converted run), call signal, TTS, talk / listen, door technical settings, station maintenance, triage, the installer clock / technical writes, the reconfigure wizard, the acceptance pulse, station people. `stations_refusal(read_only, ids, unread)` adds it to the set-based guards: the fleet preview and apply (and an unknown review is refused while a station is not read), the capture confirm, profiles, schedule writes, the people writes (`intercom_writes`: named stations and the person's own; a removal goes on), the grant and bulk engine ports (`not_sent` / `capabilities_not_read`, retried), the door-window save (`not_sent`). The CSV upsert is refused (`capabilities_not_read`, 409 retryable) while a station of the copy is not read. A station the last successful read named stays named while the command is not listed or a read fails with nothing verified to carry (`_named_now`). A site whose WisKey never offered the read is unchanged (the Hikvision guarantee: `unread_ids` is empty there) |
| M2 | The automation / scene lock check saw literal lock ids only | `automation_scope.read_only_lock` (`read_only_lock_station` kept): the entity id in any letter case; an unlock whose target is not a literal list is expanded through the mirror (`_lock_targets`: `entity_id` in any case, comma lists, `all`; `device_id`; `area_id`, also through the device's area) and each WisKey lock judged; a target that cannot be resolved (a template, a label or floor selector - entity and device labels are not mirrored -, a template service name, a call whose target is a selector, a nesting too deep) is refused `station_read_only` while ANY WisKey lock maps to a read-only station. Locking stays allowed; a site without a read-only station is unchanged |
| L1 | The guard's lock hand-off broke the duplicate-command check | the command envelope (`routers/access_control_command._envelope`, used by the TTS, call, door, door-tech, station-ops, triage, capture, people, profiles, schedule and installer routes) registers its duplicate check (`akuvox_readonly.after_handoff`); a guard that handed the request's write lock on runs it again once the lock is back (`_settle`, outside the guard's own fail-safe handling): a twin that landed meanwhile is refused `intercom_duplicate_command`, nothing sent |
| L2 | `not_listed` was GO for a WisKey that offered the read before | `provisioning_verdict`: `not_reported` is GO only while this WisKey never offered the read; otherwise a station the last read did not name WAITs (what it named goes on) |
| L3 | Clearing a native-mode timing policy counted as a removal | `window_widens` compares the whole policy (mode, schedule, bindings - an absent `bindings` is empty) when the readback has one: any difference is a widening |
| L4 | Ratchet blind spots | the ratchet also sees f-strings and literal concatenations ending in a listed command and calls of `intercom_client`'s write builders (`BUILDERS`; decisions recorded for `routers/access_control_calls.py`, `routers/access_control_door.py`, `services/intercom_sync.py`, `services/bulk_people_engine.py`); a primitive counts only when imported from `akuvox_readonly` and its answer is used; a helper does not count when the file defines its own function of that name. Still NOT seen: a command held in a constant imported from another module or computed (`sorted(SERVICE_WRITES)[0]`) |
| L5 | Four guards read WisKey with the write gate held | a guard called without `conn` inside a request whose envelope registered its write connection uses that connection (hand-off + L1 re-check): the people create, the capture confirm (now also passes `conn`), the profiles apply. Read, not changed: the profiles preview and the schedule writes run on the READ connection (no write lock held); the people update / delete already ran the guard inside `gated` (lock released); the door-window save runs in the program writer, not under a request's write lock |
| L6 | The switch cache trusted that only `switch_changing` writers change the key | `demo_mode` forgets the cached switch on every file swap (start and leave); a ratchet lists every module that names the key (a new one fails until reviewed) |

Not changed (recorded): the emergency engine (`ReadOnlyEmergency`) and Arx's own door automations (`door_automation._read_only_reason`)
refuse a read-only station but not a station that is only not read yet - an emergency lock-down or hold-open must not wait for a
capabilities read, and an automation's door is a mapped door; the bulk people dry run (`gate_row`) does not flag a station not read
(the apply's engine port refuses it, `not_sent`). The round-2 open questions (section 7) stand.

### Results (PC, 09.12, `SW_WIRE_STRICT=1`, the repository venv; the runner was busy)

| Group | Suites | Result |
|-------|--------|--------|
| Round-3 regression | test_akuvox_readonly_round3_2610 (29 tests), test_akuvox_readonly_round3_handoff_2610 (7 tests) | PASS; on a copy of a4f5da77c 28 FAIL - every regression test - and 8 pass: the base-behaviour guards that must hold before and after the fix |
| Round-2 regression | test_akuvox_readonly_round2_2610 | PASS |
| Akuvox | test_akuvox_readonly_2610 (the unnamed entry-b test now expects 409 `intercom_capabilities_not_read` for release, call and TTS, nothing sent), _writes_2610, _grants_worker_2610 (`not_listed` after the read was offered is WAIT, GO again once the offered flag is gone, L2), _review_2610, _ratchet_2610 (L4) | PASS (the first full run failed only the grants-worker assertion of the old `not_listed` GO; after the update the whole group was re-run: exit 0) |
| Station caps | test_station_caps_2600 | PASS |
| Grants / external / bulk / station permissions / requests | as section 7 | PASS |
| Door windows | as section 7 | PASS except the known flaky `test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four` (recorded in section 7; fails on 648bedf3b too) |
| Emergency / automation doors | as section 7 | PASS |
| Installer / schedules / acceptance | as section 7 | PASS |
| Door tech / maintenance / triage / profiles / intercom | as section 7 | PASS |
| Security / backup / i18n | as section 7 | PASS |
| Automations / schedules / scenes | as section 7 | PASS |
| WisKey misc | as section 7 | PASS |
| People / capture / TTS / pool / permissions | test_intercom_writes_s11, test_wiskey_station_people_2390, test_capture_lease_review_fixes, test_capture_lease_local_actor, test_tts_default_engine_2400, test_wkr5_csv_295, test_db_conn_pool, test_wiskey_profiles_char_2450, test_security_review_wxd_fixes, test_access_permissions_wxperm | PASS |
| Review probes | round 3 (`private/planning/akuvox_2610_probes/test_review_akx_round3.py`), round 2, round 1 A and B | round 3: every attack probe FAILS now (b2, b3, b4 x6, b5, b6, b6b) except b1 and b7, which drive the guard directly without the command envelope and so cannot see the envelope's registration - their routes are covered by the L1 / L5 regression tests; all 26 Hikvision probes (`test_r3_c*`) PASS. Round 2: every probe FAILS except L1 (as in section 7). Round 1: every finding probe FAILS, the two controls pass |
| Frontend | - | NOT_RUN: no frontend source changed in round 3 |

Lint: `ruff` is not installed in the repository venv - NOT_RUN; every changed Python file compiles (`py_compile`).

NOT_RUN: ruff, the full backend suite (only the groups above), the runner gate (the runner was busy), the Playwright evidence specs, the
live lab.
