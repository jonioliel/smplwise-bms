# TENANTS-GATE-2690 - the residents' gate and device pairing (server)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-GATE-2690`, from `pilot/TENANTS-WA-2690` at cede2ccaf (the WhatsApp interface, on CORE 71c9fabc4); the finished WhatsApp row (d3952757e) is merged in |
| Design | `docs/security/TENANTS_RESIDENT_GATE.md` (the specification of this row) and `docs/changes/CR-TENANTS-2690.md` |
| Status | **Built; the gate files and the neighbour lane are green on the PC (see "Tests").** A security review of the built gate follows (release condition) |
| Next step | 1. the security review of the gate; 2. rows PAGE / LINK / MSG / INBOX / PAY / PRIVACY plug in through the interfaces below; 3. the migration block joins main with its train |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

* `migrations/0251_tenants_gate.sql`: `tenant_building_links`, `tenant_pair_attempts`, `tenant_devices`, `tenant_device_tokens`,
  `tenant_gate_requests`; three triggers on `settings` end every live pairing (`switched_off`) when `tenants.enabled` or
  `tenants.gate.enabled` is turned off, deleted or written as anything but `true` - also when the switch is written outside the
  settings route.
* `services/tenants/gate_crypto.py`: the module key (`<data>/secrets/tenants_gate_key`, created on first use, never in a backup),
  keyed derivations with purpose labels, the one-time code (6 digits from the operating system's source), the device credential
  (`arxr1_` + device id, generation, 32 random bytes and a tag, so the device is known before any database read), constant-time
  comparisons, and the key replacement (every pairing ends `key_replaced`, open attempts die, audited).
* `services/tenants/gate_links.py`: one link per building (24 random-looking bytes derived from the key and a generation; only its hash
  is stored), the building's public face (building, organisation, kind - nothing else), the page address with the link in the
  fragment (`/<prefix>/d#<link>`), replacement (the old link answers "not found" at once; audited).
* `services/tenants/gate_limits.py`: every limit of section 7 checked before the database, from what the request carries (client
  network, link hash, the device inside a credential, the session's device); all-or-nothing admission; failures of unknown links
  counted per network; one audit row per kind and window, never an address.
* `services/tenants/gate_pairing.py`: `pair/start` (uniform answer; a decoy attempt with a random code hash for a number on no card in
  the link's building, a capped or a paused number; the same statements on both paths; the send is queued and never awaited) and
  `pair/verify` (five tries per attempt, compare-and-set single use, the pause after three dead attempts in a day, limit Y in the
  write transaction, approval mode). The code goes through `wa.send_code` (row WA) with the number's keyed hash only; an outcome other
  than sent / unknown ends the attempt `undelivered`; a code not handed over within two minutes is never sent.
* `services/tenants/gate_session.py`: the exchange (credential -> 15-minute gate session): rotation at every exchange, a 20-second
  retry grace for the child that was never used, reuse of an older credential ends the device (`reuse`); the app's exchange is signed
  (ES256 over `arx-gate-exchange-v1`, device id, time, credential hash; +-120 s); the cards are read again at every exchange (no live
  card ends the device `no_card`); lifetimes (browser 90 days total and 30 days idle, app idle per setting).
* `services/tenants/gate_devices.py`: device states and reasons, the cards of a number, ending a device (activity + audit), the card
  hook (number changed / card removed ends the number's devices unless another live card still holds the number), the device counter
  for the card list, the number's caps and pause, retention (attempts 24 h, ended devices 30 days, request ids 24 h).
* `services/tenants/gate_app.py`: the route family itself (an ASGI edge in front of a closed inner app): request hardening (headers
  64 / 16 KiB, JSON 16 KiB, read deadline 10 s, idle 5 s, 12 in flight), the uniform 404 for anything not in the table (also any query
  string), the limits, the session header, the cookie only on its two routes, the answers' headers (no CORS, no-store, the listener's
  security headers), the page shell, the resident's own routes, and the interfaces for later rows (below).
* `routers/tenants_devices.py` + `wire/tenants_gate.py` (+ the generated `frontend/src/api/generated/wire-tenants-gate.ts`): the
  operator's routes (below).
* The listener: `services/tickets/public_runtime.py` runs it when either family wants it (the add-on option, or Tenant Relations with
  its gate on); with the gate alone the tickets family stays closed (its uniform 404) and the partner API is not attached; the janitor
  refreshes the gate switch, writes the refusal counts, ends idle pairings (every ten minutes) and starts the listener within a minute
  when the gate is turned on later. `services/tickets/public_app.py` hands `/<gate prefix>/...` to the gate family before the tickets
  edge. `main.py` calls `start()` always (it decides).

### The gate's routes (`/<prefix>/...`, prefix `tenants.gate.path_prefix`, default `home`)

| Route | What |
|---|---|
| `GET /`, `GET /d`, `GET /assets/{name}` | the residents' page (row PAGE's bundle in `www-resident` beside the public pages; a two-line fallback page until it exists) |
| `GET /api/building` (header `x-gate-building`) | the building's public face |
| `POST /api/pair/start` {phone, client} | always `{attempt, expires_in, resend_in}` |
| `POST /api/pair/verify` {attempt, code, device} | the device and its first credential (app: in the body; browser: the cookie) |
| `POST /api/session` | credential -> `{session, expires_in}` (+ the next credential) |
| `POST /api/signout`, `GET /api/me`, `POST /api/consent`, `GET /api/devices`, `POST /api/devices/seen`, `DELETE /api/devices/{id}` | session routes (header `x-gate-session`) |

### Operator API (`/api/v1`, under the module's uniform 404 while it is off)

| Route | Permission |
|---|---|
| `GET /tenants/cards/{id}/devices` - the number's phones and its pairing state | `tenants.view` on the building |
| `DELETE /tenants/devices/{id}` - end a phone now | `tenants.manage` on a building of the number's cards |
| `POST /tenants/cards/{id}/devices/approve` {device_id, approve} | `tenants.manage` |
| `POST /tenants/cards/{id}/pairing/resume` - lift the pause and the caps | `tenants.manage` |
| `GET /tenants/buildings/{id}/gate-link`, `POST .../gate-link/replace` | `tenants.manage` |

## Interfaces later rows use

| For | Interface |
|---|---|
| MSG, INBOX, PAY, LINK, PRIVACY | a module named in CORE's `registry.GATE_ROUTER_MODULES` exposes `router` (FastAPI `APIRouter`, paths relative to the prefix, e.g. `/api/messages`) and optionally `router.gate_rules = {(METHOD, path): {"kind": "read"/"write"/"photo"/"page"/"download", "body": "none"/"json"/"multipart", "max_body": n}}` (default: GET read, other methods write with a JSON body). A pairing or exchange kind is refused when the table is built. The module's name (without `gate_`) appears in `/api/me` `features` |
| every session route | `gate_app.resident(request, conn)` -> `Resident` (`device`, `cards`, `device_id`, `card_ids`, `actor()`): the only way a gate route learns who asks; `request.app.state.family.db` is the database |
| writes | `gate_app.write_once(request, route, body, conn, who, do)`: the body carries `client_request_id`; the same id and body answers again with `x-idempotent-replay: 1`, the same id with another body 409 `request_reused` |
| refusals | `raise gate_app.GateAnswer(status, code, **fields)`; 404 is always the uniform one |
| LINK | `GateLimits.download_net` (6 an hour per network) for kind `download`; `gate_links.building_link` / `page_url` for the download page |
| PAGE | the bundle folder `www-resident` (sibling of the public pages' folder): `index.html` and `assets/<name>-<hash>.<ext>` |
| activity rows | the device id is the resident actor; `gate_devices.new_device_id()` never has a run of seven digits (the activity log refuses such an actor) |

## Tests

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_gate_2690.py` + `tests/test_tenants_gate_attacks_2690.py` at a2c319e7a (tests only) - **red first** | PC | 12 failed, 75 errors (87 tests; the gate did not exist) |
| `tests/test_tenants_gate_attacks_2690.py` at f02a3e335 | PC | 50 passed |
| `tests/test_tenants_gate_2690.py` at f02a3e335 | PC | 39 passed, then the plug-in test added: 1 passed (40 tests) |
| `scripts/gen_wire_types.py --check`, `scripts/wire_ratchet.py`, `scripts/request_strict_ratchet.py --check`, `scripts/wire_route_coverage.py` | PC | all exit 0 (892 unmodelled JSON routes, equal to the baseline: every new operator route has a model) |
| neighbour lane at ebf43c73a (after the merge of the finished WhatsApp row): `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_core_2690`, `test_tenants_wa_2690`, `test_tickets_public_app`, `test_tickets_public_server`, `test_tickets_public_prefix`, `test_tickets_s4_wiring`, `test_janitor`, `test_backup`, `test_wire_route_coverage_2460`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_migrations` | PC (the test server was offline) | 460 passed, 1 skipped, exit 0 |

Every name of the security document's test map (section 13) that belongs to this row exists in
`tests/test_tenants_gate_attacks_2690.py`; `test_payment_row_hides_reporter` (T10) belongs to row PAY, and the messages / inquiries /
charges part of `test_foreign_ids_not_found_everywhere` is added by those rows (here: devices).

NOT_RUN: the wider neighbour lane on the test server (the other migration, backup and inventory files, `test_release_check`) - the test server went offline during the run; the full backend suite (the release gate's job); the Android JVM tests of the map (row ANDROID); the page's own tests (row
PAGE); a real socket test of the gate family through the listener thread (the tickets listener's own real-socket test runs, and the
family is plain ASGI behind it); any device or site (none touched).

## Merge notes

* **Migration 0251** is in the reserved block 0250-0259: the contiguity tests are red on row branches until the train renumbers -
  expected, not fixed here.
* One-line additions to shared files: `services/tenants/activity.py` (`pair.resumed` in `ACTIONS`), `routers/__init__.py` (the
  `tenants_devices` mount), `scripts/gen_wire_types.py` (family `TenantsGate`), `tests/test_tickets_s4_wiring.py` (the start-up check
  now expects no `if settings.tickets_public:` - `start()` asks both families).
* The tickets public runtime / app changes (above) are this row's; the tickets family's behaviour with the add-on option on is
  unchanged.
* For CORE (not edited here): `activity.record` refuses a resident actor whose id has seven digits in a row, which a 16-hex id has
  about one time in six. The gate draws device ids without such a run; CORE may prefer to exempt a 16-hex id there (as it already does
  for detail values).
* The newer CORE commits (0ec147050, 64e0e2e21, a2852a0d9) are not merged into this branch; the train merges CORE first.
* `contracts/API_INVENTORY.md` is regenerated at the release (as for CORE's routes).

## Decisions and open points (recommendation taken, listed for the owner)

1. The organisation name on the first screen is the product's own name setting, else the site's name.
2. The app's key is not checked for hardware attestation yet (a software key is accepted); the signature is checked.
3. A manager of one building can end a phone whose number has cards in other buildings too (the phone is one device).
4. When the gate's prefix equals the tickets' prefix, tickets keep it and the gate answers nothing (one log line when the clash
   starts). Recommended follow-up for CORE's settings page: refuse a gate prefix equal to the tickets' prefix when it is saved.
5. Turning the gate or the module off ends every pairing (residents pair again).
6. "Resume" lifts both the pause and the code caps of the number.
7. With cards in two buildings, limit Y is the smaller of the two buildings' values.
8. Gate sessions live in memory: after a restart the app exchanges its credential again (invisible to the resident).
9. A switch changed outside the settings route reaches the gate within one janitor tick (30 s).
10. An attempt whose code was not delivered behaves like a decoy (wrong code) - nothing tells an outsider whether a number is known.
11. The code caps count every attempt, decoys included, keyed by the number's hash.
12. The pairing attempts table is bounded by the installation cap (300 an hour) and the 24-hour retention (at most 7,200 rows),
    instead of a separate hard cap.
13. Limit X (numbers per apartment) is held where the card is written (CORE); limit Y in the pairing transaction.
