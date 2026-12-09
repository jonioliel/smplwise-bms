# STATION-CAPS-2600 - per-station capabilities from WisKey: show only what each door station supports

Branch `pilot/STATION-CAPS-2600`, cut from `origin/release/2590-train` at `7442c2259`. Target version: 2.60.
Origin: Arx's capabilities contract to WisKey (consolidated reply of 08.12, section 5; R2 reply of 08.12, section 4). No station is
assumed to be a Hikvision station any more: a second vendor (Akuvox) is coming, and a station offers only the actions WisKey reports as
supported. Status: implemented and tested against fakes and synthetic vectors only. No WisKey, no Home Assistant, no lab, no station;
WisKey does not ship the command yet, so every installation today answers "not reported" and keeps today's behaviour.

## 1. The contract as Arx reads it

| item | rule |
|---|---|
| command | `stations/capabilities`, a READ, parameters exactly `{}` (the frame is `{type, id}`: no `api_contract`, no other key) |
| where | Home Assistant's WebSocket (the feed's session - what Arx uses); on the direct channel only when listed in `direct/capabilities_v3` (not used by Arx) |
| discovery | sent only when WisKey lists it in `overview.api.commands` for the add-on identity; once, never queued, never retried |
| answer | `{station_capabilities: [...]}` - the stations in the reader's scope; the object describes the station, not the reader |
| fields | `schema_version` (1), `station_id`, `provider` (string `^[a-z][a-z0-9_]{1,31}$`), `model`, `firmware`, `checked_at` (ISO UTC or null), `video`, `snapshot`, `audio_receive`, `talk`, `relays.{count, control}`, `writes.{users, cards, pin, qr, schedules}`, `events.{state, types}`; each capability `{state, source, limits?}`; `limits` holds `requires_call` only |
| unknown rules | a missing field is unknown; an unknown `state` or `source` is unknown; an unknown provider (or another `schema_version`) makes every capability unknown; a future event type is ignored; Arx never offers an action whose state is not `supported` |
| offline | a station keeps its last verified capabilities; offline is health (the feed's `online`) only |
| firmware change | WisKey answers unknown for what it did not verify; Arx also drops its cached entry for a station whose model / firmware changed in the overview |
| old WisKey | command not listed, no command list, or `unknown_command`: today's behaviour (the Hikvision assumptions), marked "not reported" |

## 2. What changed

Backend:

| file | change |
|---|---|
| `services/wiskey_station_caps.py` (new) | the reader (`read_capability`, `read_station`, `project`), the gate `can(mode, station, capability, index=)`, the read (`send`, `availability`) and the cache (`snapshot`, `invalidate`; TTL 300 s, a failed read 60 s; invalidated when a station is added / removed, a station's model or firmware changes, or the WisKey version changes; a failed read keeps the last verified stations, marked `stale`) |
| `services/wiskey_channels.py` | a closed unpinned channel `station_capabilities` holding exactly `stations/capabilities` |
| `routers/access_control_station_caps.py` (new) + `routers/__init__.py` | `GET /api/v1/access-control/station-capabilities` - `access.read` somewhere (audited 403 otherwise); the stations of the served copy the caller sees (`access.read` on the station); `{mode, reason, fetched_at, stale, stations}`; `mode` = `reported` / `not_reported` / `unavailable` |
| `wire/access_control_station_caps.py` (new), `scripts/gen_wire_types.py` | the response model; `frontend/src/api/generated/wire-access-control-station-caps.ts` generated |
| `contracts/API_INVENTORY.md` | the one new route (the base was already behind by other rows' routes; not regenerated here to keep the diff to this row) |

Arx's capability names: `video`, `snapshot`, `audio_receive`, `talk`, `relays`, `writes_users`, `writes_cards`, `writes_pin`, `writes_qr`,
`writes_schedules`, `events` (underscores: the dotted contract paths `writes.users` ... are mapped in `CAPABILITIES`).

Gate reasons (both gates): `not_reported` (allowed: today's behaviour), `not_read`, `station_not_reported`, `provider_unknown`,
`schema_unknown`, `unsupported`, `unknown`, `relay_count_unknown`, `relay_missing`. A relay is offered only when `relays` is supported and
its physical index is within the reported `relays.count` (a null count is unknown, never 0).

Frontend:

| file | change |
|---|---|
| `api/station-capabilities.ts` (new) | the typed read and a 30 s page cache shared by the screens; a failed request (an older backend) reads as "not reported" |
| `access-control/station-caps-logic.ts` (new) | `can(view, stationId, capability, index?)`, `canDoor`, the Hebrew reason line (`blockedText`), the details row (`capsRow`) |
| `i18n/station-caps.ts` (new) + `i18n/lang/en/i18n/station-caps.ts` + `i18n/lang/en.ts` | Hebrew first, English pack (moved by `scripts/i18n-split-langs.mjs`) |
| `screens/wiskey-stations.ts`, `-views.ts`, `-css.ts` | the stations screen: door buttons per relay (cards, rows, table, drawer), talk (call row, drawer dial), live video and talk of the drawer's live area, the still (`snapshot`), the door technical writes (`writes_schedules`); a new drawer section "יכולות העמדה" (manufacturer, checked at, relays, one chip per capability, "from the last successful check" when stale, "עוד לא נקרא" while unread); not drawn at all while not reported, so with today's WisKey the screens are unchanged |
| `screens/wiskey-overview.ts` | the entry center's door buttons per relay |
| `components/sw-incoming-call.ts` | the incoming-call banner's door buttons per relay |
| `screens/wiskey-person-editor.ts` | adding a person to a station needs `writes_users` (removal stays possible; "select all" skips those stations); PIN edits are blocked when a selected station does not report `writes_pin`; "read card from station" lists only stations with `writes_cards` |

How a blocked action looks: in a card, a list row or the table the action is not drawn (the owner's rule: never shown unless supported);
in the station drawer (the station details) a muted line says which action and why, in Hebrew (for example "קוד PIN לא זמין בעמדה
הזו: העמדה לא תומכת בפעולה הזו"). Offline stays as before: an offline station's buttons are greyed for being offline, not hidden.

Not gated (no capability in schema 1): call answer / reject / hang up (call signals), announcements (TTS). QR: Arx has no QR action
today; the gate and the Hebrew reason exist (`writes_qr`) for the first one. `events` is read and shown in no action.

## 3. Tests

| suite | count | result |
|---|---|---|
| `smplwise_vms/backend/tests/test_station_caps_2600.py` (new) | 31 | see section 5 |
| backend related: channels, rc.10 pin, pwclean catalogue, routers table, singletons, wire ratchet / routers / consumption, relay inventory, system status | 523 incl. the new file | see section 5 |
| `frontend/tests/unit-station-caps-2600.spec.ts` (new, node) | 10 | see section 5 |

Vectors: `smplwise_vms/backend/tests/fixtures/station_caps_2600/vectors.json` - Arx's own SYNTHETIC reader vectors modelled on the four
contract vectors (legacy reader, restricted reader, offline station, firmware replaced) plus the reader vectors Arx asked for (unknown
provider, a provider outside the pattern, missing field, unknown state / source, future event type, another schema version). WisKey's
own vector files are not copied (they are WisKey's, and their legacy-reader vector is a reference, not a vector - R2 reply 4.3).
`frontend/tests/fixtures/station_caps_2600.json` is GENERATED by the backend test (`frontend_fixture()`): the route's answers for the
vectors and the backend gate's verdict for 224 cases; the node spec checks the browser gate against every one of them, so the two gates
cannot drift.

## 4. Open questions for the owner

1. WisKey lists the command but the read fails and nothing was verified before (`unavailable`): the gate offers no capability-bound
   action (door buttons included) until a read succeeds. Recommendation: keep (the contract: never shown unless supported). Alternative:
   fall back to today's behaviour while unread.
2. The browser cannot reach the new route (an older backend during an upgrade): read as "not reported" (today's behaviour). Recommendation: keep.
3. Door technical writes (hold-open schedules, programs, door codes) are gated as one block by `writes_schedules`. Recommendation: keep
   until WisKey reports a separate capability for door codes.
4. Until a screen's first capabilities answer arrives (one request, then the 30 s page cache) it shows today's behaviour, so with a
   reporting WisKey an unsupported door button can show for a moment on the first load. The release itself still goes through the
   backend and WisKey, which refuse what the station cannot do. Recommendation: keep (no change at all for today's installations).
   Alternative: hide capability-bound actions until the first answer (every installation's screens would wait for it).

## 5. Results (PC, 08.12)

- backend: `test_station_caps_2600.py` 31 passed; the related suites (11 files, 523 tests incl. the new file) passed.
- backend re-run after the last edits: the new file + channels + pwclean catalogue + rc.10 pin: 186 passed, 9 skipped.
- frontend: `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json` clean; eslint on the changed files clean; unit spec 10 passed;
  related unit specs 146 passed; `unused-exports.mjs` reports nothing in this row's files (the base already fails on other files).
- NOT_RUN (runner): the evidence / layout / pixel Playwright suites of the stations screen, the entry center, the incoming-call banner
  and the person editor (with a reporting WisKey the drawer gains a section; with today's WisKey nothing is drawn, so the baselines should not move - to confirm on the runner), the full backend suite.

## 6. Review fixes (Fable 09.12)

Branch `pilot/STATION-CAPS-FIX-2600`, cut from `origin/pilot/STATION-CAPS-2600` at `b137df22f`. The review is
`private/planning/review_2600_fable.md`, findings 2 and 9.

### Finding 2 (medium, safety): a failed capabilities read no longer removes door release, talk or video

Before: WisKey lists `stations/capabilities`, the read fails and nothing was verified before (mode `unavailable`): the gate allowed
nothing, and the incoming-call popup, the entry center (overview), the stations screen and the person editor silently dropped every
capability-bound action - the door buttons included - for at least 60 s per attempt, for good on a contract mismatch.

Now (this answers open question 1 of section 4 with the alternative, as the review asked):

| item | rule |
|---|---|
| setting | `access.station_caps_only_when_read`, `on` (default) / `off`; `PATCH /settings`, system administrator only (a `system.configure` holder who is not one gets an audited 403), every change audited; documented in `DOCS.md`, `DOCS_HE.md`, `80-settings_HE.md`; kept on restore (`backup.SETTINGS_KEEP`, an `access.station_*` key) |
| `on` | capabilities are enforced only once they were read successfully: `unavailable` with no verified stations answers `fallback: true`, the gate allows (reason `not_read`) - the door button behaves exactly as before this row - and the screens show a small note "the station's capabilities could not be read; actions are shown as before" |
| `off` | the row's original strict rule: nothing capability-bound is offered until a read succeeds; the screens say so in the same place |
| a verified copy | always enforced, whatever the switch says: `reported` (also `stale` after a failed re-read) never falls back - a station that reports "no relay" has no door button |

Where: `services/wiskey_station_caps.py` (`ONLY_WHEN_READ_KEY`, `only_when_read`, `fallback_of`, `can(..., fallback=)`, `view`),
`routers/access_control_station_caps.py` (reads the switch), `wire/access_control_station_caps.py` (+ `fallback`, generated TS),
`routers/settings.py` + `settings_patch/__init__.py` + `settings_patch/modules.py` (`station_caps_only_when_read`, admin only, audited),
`services/settings_store.py`, `services/backup.py`, `error_text_en.json` (the 403 text's English). Frontend: `station-caps-logic.ts`
(`CapsView.fallback`, `can`, `capsNote`, the drawer row's note), `api/station-capabilities.ts`, `i18n/station-caps.ts` + the English
pack (`unread.fallback`, `unread.strict`), the note in `sw-incoming-call.ts` (`data-call-caps-unread`), `wiskey-overview.ts`
(`data-wiskey-caps-unread`), `wiskey-person-editor.ts` (`data-wiskey-editor-caps-unread`); the stations screen shows it in the drawer's
capabilities section (`capsRow` note). Every gate goes through `can()`, so the fallback reaches every place the gate filters.

The setting has no screen (like `access.station_media_direct_v2`); an administrator changes it through `PATCH /settings`.

### Finding 9 (medium/low): model and firmware only at the technical level

`GET /access-control/station-capabilities` now sends a station's `model` and `firmware` only to a caller whose level on that station is
`technical` (`access.stations.read`, as `intercom_authority.view_station`); a reader with `access.read` only gets them as null. The rest
of the object is unchanged (`view(..., technical=)`).

### Tests (PC, 09.12)

| check | result |
|---|---|
| Fail before: the new backend tests with the fix's backend files restored to `b137df22f` (`-k "finding or frontend_fixture"`) | 5 FAILED (`KeyError: 'fallback'`, model / firmware sent to an `access.read` reader, the fixture without the new replies) |
| `test_station_caps_2600.py` (35: the 31 of the row + 4 new: unavailable without a copy keeps the door; a verified "no relay" copy hides it, also stale; the route with the switch on / off and refused to a non-system administrator; model / firmware null for a `viewer` bound on the station) | 35 passed |
| `frontend/tests/fixtures/station_caps_2600.json` | regenerated by `write_frontend_fixture()`: + `unavailable` (fallback), `unavailable_strict`, `reported_no_relay` |
| `unit-station-caps-2600.spec.ts` (`--workers=1`; 12 incl. 3 new: the door kept under `unavailable` + fallback with the note, strict, verified "no relay" hidden) | 12 passed |
| `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json` | exit 0 |
| ESLint on the changed files | exit 0 |
| `test_settings_patch_audit_order.py` (the new handler: admin only, audited allowed / denied, its place in the table; the table's size check now counts it) | 8 passed |
| Related suites: `test_docs_settings_2550`, `test_secfix_restore_settings_2520`, `test_i18n_errors_en_2520`, `test_wiskey_channels`, `test_wiskey_rc10_pin`, `test_pwclean_295`, `test_routers_table_2440`, `test_singletons_registered`, `test_get_routes_read_conn`, `test_wire_consumption_2450`, `test_wire_ratchet_2480`, `test_wire_routers_b/c/d/e` (`SW_WIRE_STRICT=1`) | 1391 passed, 9 skipped |
| Frontend fail-before | the spec does not load on the old code (`capsNote` does not exist there), so every test fails at import - not a per-test proof; the backend fail-before above covers the behaviour |
| design ratchet | OK |
| ruff, pixel / evidence suites on the runner, the full gate | NOT_RUN (PC only) |
