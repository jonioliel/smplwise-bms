# TENANTS-GATE-2690 - the residents' gate and device pairing (server)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-GATE-2690`, from `pilot/TENANTS-WA-2690` at cede2ccaf (the WhatsApp interface, on CORE 71c9fabc4); the finished WhatsApp row (d3952757e) is merged in |
| Design | `docs/security/TENANTS_RESIDENT_GATE.md` (the specification of this row) and `docs/changes/CR-TENANTS-2690.md` |
| Status | **Built, reviewed twice, second round of fixes in.** Security review 2026-12-15 (`private/review/REVIEW_TENANTS_GATE_SECURITY_2026-12-15.md`): H1, M1, M2, M3, L1-L4 and L6 (owner rule) fixed in round 1. Delta review 2026-12-15 (`private/review/REVIEW_TENANTS_GATE_DELTA_2026-12-15.md`): N1 and N2 (required before merge), N3, N4, N5, N6 and the health line of L4 fixed in round 2 (`fix/TENANTS-GATE-2690`), each with a test that was red first (see "Tests"). L5, L7 and L8 are follow-up tasks (below). For row INBOX (inquiries review 2026-12-16, `private/review/REVIEW_TENANTS_INBOX_SECURITY_2026-12-16.md`): M2 (the photo's 8 MiB cap only after the session) and L6 (the per-file import allowance) fixed here on the gate's side, test red first. Round 3 (2026-12-16, same branch): the resident's consent switch (`consent_editable`), row CORE merged (its save-time prefix refusal) with the health line's `prefix_ignored`, and delta review 2 (`private/review/REVIEW_TENANTS_GATE_DELTA2_2026-12-16.md`): R1 (required before merge), R2, R3, R4, R5, R6 and R8 fixed, each with a test that was red first; R7 and R9-R12 recorded. Round 4 (2026-12-16, same branch; review `private/review/REVIEW_TENANTS_GATE_ROUND3_2026-12-16.md`, verdict "not ready" for G1): G1 (required), G2, G4, G5 and row LINK's L3 (the limiter's side) fixed, each with a test that was red first; G3 and G7 in the notes, G8's docstring corrected |
| Next step | 1. the lead's merge review; 2. delete every development or test-server database that ran an earlier 0251 (merge notes); 3. CORE: the browser-switch text (merge notes); 4. rows PAGE / LINK / MSG / INBOX / PAY / PRIVACY / ANDROID plug in through the interfaces below (merge notes for them); 5. the migration block joins main with its train |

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
  64 / 16 KiB, JSON 16 KiB, read deadlines, 12 requests processed at once), the uniform 404 for anything not in the table (also any query
  string), the limits, the session header, the cookie only on its two routes, the answers' headers (no CORS, no-store, the listener's
  security headers), the page shell, the resident's own routes, and the interfaces for later rows (below). After round 2 of the
  review fixes: the limits (and the session check) come before the body is read; a JSON body has 3 s in all and 2 s without a byte; at
  most 16 bodies are read at once (two per network, one once half the pool is busy) and reading a body holds none of the 12 processing
  slots. Every body is at most 16 KiB except an upload route's own declared cap, which applies only once the session is known (an
  upload has 30 s / 5 s, at most two are read at once - for row INBOX's photo).
* `routers/tenants_devices.py` + `wire/tenants_gate.py` (+ the generated `frontend/src/api/generated/wire-tenants-gate.ts`): the
  operator's routes (below).
* The listener: `services/tickets/public_runtime.py` runs it only with the add-on option `tickets_public` (security review L6, owner
  rule); on it each family opens by its own switch - the tickets family by its module, the gate by Tenant Relations with its gate on -
  so the gate needs both, and with the option off it stays closed whatever the settings say (the health line `tenants_gate` says why).
  The janitor refreshes the gate switch, writes the refusal counts, ends idle pairings (every ten minutes) and, with the option on,
  starts a listener that is not running within a minute. `services/tickets/public_app.py` hands `/<gate prefix>/...` to the gate family
  before the tickets edge. `main.py` calls `start()` always (it decides).

### Security review fixes (2026-12-15)

| Finding | Fix | Test (red first) |
|---|---|---|
| **H1** approval mode bypassed through the device limit | `gate_pairing._complete`: whether the newcomer waits is decided from the number's phones as the transaction began, before any release; in approval mode a pairing never releases an active phone - at the limit only older phones that still wait are released (so at most Y wait); the limit over the active phones applies when the management approves (`gate_devices.approve`, used by the approve route) | `test_approval_mode_cannot_be_bypassed_by_the_device_limit[1]`, `[2]` |
| **M1** the device kind was whatever the client said | `tenant_devices.attested` (0/1); `gate_pairing.key_attested(spec)` is the hook of row ANDROID (Key Attestation) and answers no for now; `gate_devices.rules_kind`: an app key without an attestation lives by the browser's rules - refused while browser pairing is off, the browser lifetimes, shown as a browser to the management and the resident (`SHOWN_KIND_SQL`). The stored `kind` stays the transport (credential in the body, signed exchange) | `test_unattested_android_gets_browser_rules` |
| **M2** the limiter forgot the installation and per-link windows under a flood of keys | `gate_limits`: the installation-wide and per-link series live in their own store, never evicted while they hold a time (empty ones dropped by the janitor); per-network / per-device series are evicted only when empty; a map full of live windows refuses a new key (`limiter_full`) instead of forgetting one | `test_limiter_never_forgets_installation_windows` |
| **M3** a slow body held a gate slot and paid nothing | `gate_app`: the body phase pays `body_net` (60 a minute per network) before the first read; a 408 counts as a failure (`slow_body_net`: three in ten minutes and the network's next body is refused before any read) and as a refusal for the audit row; at most two bodies of one network and eight in all are read at once (four slots stay for requests without a body). Round 2 replaced the refusal after timeouts and the slot sharing (N1, N2 below) | `test_slow_body_pays_its_budget` |
| **L1** two tabs ended a browser pairing as a false reuse | `tenant_device_tokens.sibling_hash`: the child replaced by a retry inside the grace stays valid for the same 20 s, so whichever answer the browser keeps works; outside the grace it is a reuse again. Round 2: the sibling lives until one of the two values is used (N3 below) | `test_grace_sibling_does_not_end_device` |
| **L2** the fifth wrong try did more database work for a real number | `gate_pairing._fail` does the same reads for every attempt; the `pair.failed` rows (and the pause row) are written after the answer by the dispatcher (`Ended`, queued for a decoy too) | `test_verify_fifth_try_same_database_work` |
| **L3** the device label was free text | `gate_pairing.device_label`: a closed list (`<platform> · <browser>` or `<platform>`; anything else `other`); the app version is a version (`1.2.3`) or empty | `test_label_is_from_a_closed_list` |
| **L4** the prefix clash and a shorter reserved list | `gate_app.RESERVED_PREFIXES` = the tickets listener's reserved names + the gate's own (`healthz` included): the gate never claims such a prefix, nor one equal to the tickets prefix (one log line; `GateFamily.conflict` = `reserved` / `tickets`). Refusing it when it is saved is CORE's (merge note). Round 2: the health line warns while they clash (below) | `test_gate_never_claims_a_reserved_prefix` |
| **L6** turning the gate on opened the public listener although the add-on option was off | owner rule (recommendation taken, 2026-12-15): the listener opens only with the add-on option `tickets_public`; each family then opens by its own switch, so the gate needs Tenant Relations with its gate on AND the option (`public_runtime.wanted`, the janitor never starts the listener for the gate alone). The health report has one line on why the gate is (not) active (`tenants_gate`: open / option_off (warning) / gate_off / both_off / listener_down (warning); only while Tenant Relations is on) | `test_gate_listener_needs_module_and_addon_option` (four states), `test_gate_turned_on_later_needs_the_addon_option` |

### Delta review fixes (2026-12-15, round 2, branch `fix/TENANTS-GATE-2690`)

Guiding rule for the limits of this round: a client that misbehaves loses rate; slowness never locks anybody out. (Corrected in
round 3, delta review 2 R9: the earlier wording, "nothing an attacker does locks out the other residents who share its network", was
wider than the code. The ordinary per-network windows of the design's table still hold for everybody on one network - one carrier's
/24, one building's Wi-Fi, or every client while the proxy header is missing (L5): ten verifications a minute, thirty exchanges a
minute, sixty bodies a minute and twenty pairing starts a day, used up by anyone there, stop that network's pairing and the app's
sign-in for the rest of the window. Since round 3 a request that carries a valid session, or a browser exchange whose cookie names
its device, is held by its device's windows only and never by the network's.)

| Finding | Fix | Test (red first) |
|---|---|---|
| **N1** (medium) a slow body that completed in time paid nothing; eight of them from four networks held every body slot | `gate_app`: the route's own window (`start_net`, `start_link`, `start_all`, `verify_net`, `exchange_net`, the session's device windows) and the body budget (`body_net`) are charged BEFORE the first read, from the headers; the session is checked before the read too (401 without reading); the exchange's per-device window after the read (the credential is in the body); a malformed building link still gets the uniform 404 after the read, so it looks exactly like any other 404 (T15). A JSON body has 3 s in all and 2 s without a byte (an upload 30 s / 5 s, since the inquiries review fix below). The reading pool is 16: at most two bodies of one network, one once half the pool is busy, and a request over a cap is answered 429 at once without being read. Reading a body no longer holds one of the 12 processing slots, so requests without a body are never kept out by bodies still arriving. A body that took over 1 s counts as slow for its network (no audit count: it is not a refusal) | `test_slow_complete_bodies_cannot_hold_the_body_slots`; `test_slow_body_pays_its_budget` updated (route window and body budget before the read) |
| **N2** (medium) three stalled bodies locked a network out of pairing and sign-in for ten minutes | slowness never refuses: slow and timed-out bodies fill `slow_body_net` (six in ten minutes), and while it is full that network's bodies get a 1.5 s deadline (1 s without a byte). The penalty takes away the time the slow bodies abused - an honest body of the same network is read and answered at once; no answer asks a network to wait ten minutes | `test_slow_body_penalty_never_refuses_an_honest_body` |
| **N3** (low, was L1) the sibling lived 20 s; the page comes back after 15 minutes | `gate_session._rotate`: a sibling is made only inside the 20-second grace, but stays valid until it or the current value is presented, however much later; the first of the two to come back becomes the parent and the other dies, so a second holder still ends the device. Nothing widens for a copied credential: creating a sibling still needs the parent inside the grace | `test_grace_sibling_does_not_end_device` (the kept value presented a whole session later, then the other one), `test_retry_grace_only_for_unused_child` updated |
| **N4** (low) a limiter full of live windows refused every new client for 60 s | `gate_limits`: while the map is full of live windows, a request that needs a new series uses its window's shared overflow series (kept with the installation-wide ones): every new client shares the budget of one network - new clients lose rate, nobody is locked out, no live window is forgotten (`limiter_full` now counts these requests). Decision: evicting the oldest live series was not taken - a flood could then reset a device's write budget and a network's unknown-link failures, which the M2 fix closed | `test_full_limiter_still_serves_a_new_network_within_the_overflow_budget`; the M2 test expects the overflow instead of a refusal |
| **N5** (low) a newcomer released the resident's own waiting phone | `gate_pairing._complete`: in approval mode a pairing releases nothing - neither the active phone (H1) nor a phone that waits - so the management sees every waiting phone next to Approve; past `gate_devices.waiting_cap` (the device limit, at least 3) a new pairing is refused `device_limit` and nothing is released; `refuse` mode still refuses at the limit | `test_newcomer_never_replaces_a_waiting_phone`; the H1 test now holds every newcomer up to the bound, then expects `device_limit` |
| **N6** (info) `approve` released the active phone before it knew the new one still waited | `gate_devices.approve`: the phone is made active first, only if it still waits (otherwise False and nothing changes); then the limit applies to the number's other active phones | `test_approve_checks_the_phone_still_waits_first` |
| **L4** (partly closed in round 1) the health line said "open" while the gate answered nothing | `gate_app.listener_state` compares the gate's prefix with the reserved names and with the tickets prefix (read by `health_report.tenants_gate_check`, so the gate modules stay inside their import allow-list): state `conflict` (a warning) while the gate's prefix is a reserved name or the tickets prefix; one rule (`gate_app.prefix_clash`) for the claim and the health line; texts in Hebrew and English (`health_report_text.py`), no prefix in the text. Refusing such a prefix when it is saved belongs to CORE's fix row | `test_health_warns_while_the_gate_prefix_clashes` |
| Row WA's opt-out rule (the lead's addition) | a test through the gate and the REAL send path (`wa.send_code`, its worker, the account mapping and pacing, a faked WhatsApp transport - not the tests' stand-in sender, which does not know the rule): a number whose live card answered "no" gets the uniform answer, WhatsApp is never called for it, and the attempt ends undelivered; a number without a stored answer still gets its code. The rule itself is row WA's (`pilot/TENANTS-WAFIX-2690`, 6dee9d528), not on this branch: the test skips with that reason until the merge (trial merge result in "Tests") | `test_no_code_to_a_number_that_opted_out_through_the_real_sender` |

### For row INBOX: inquiries review fixes on the gate's side (2026-12-16, same branch)

The inquiries review (`private/review/REVIEW_TENANTS_INBOX_SECURITY_2026-12-16.md`) found two points whose fix belongs in this row's
files. They are fixed here so that row INBOX merges onto a gate that already holds them.

| Finding | Fix | Test (red first) |
|---|---|---|
| **M2** (medium, INBOX) the photo route made the gate read 8 MiB bodies before it knew there was a session | `gate_app`: a gate route may declare its own body cap (`gate_rules` `max_body`), but only the explicit upload kind (`photo`, `UPLOAD_KINDS`) may go above 16 KiB or take a multipart body, never above `UPLOAD_MAX` (8 MiB + 64 KiB); anything else stops the route table from being built (`_route_cap`). At request time the read limit is the route's own cap only once the session is known, else at most 16 KiB; since round 2 a session route answers 401 before reading any byte, and the device's photo window is charged before the read. Uploads have a reading pool of their own (`LARGE_READS_MAX` = 2, inside the 16; since round 3: 4, one per device, outside the shared pool), so they never take the JSON writes' slots; they have 30 s (5 s without a byte) and are held by the session, the photo window and that pool, not by the slow-body rule (a photo on a slow line is slow by nature and must not shorten its network's deadline) | `test_upload_cap_is_the_route_own_and_only_after_the_session` |
| **L6** (low, INBOX) the import allow-list was widened for every gate module | the allow-list test has a per-file table: the hostile-upload pair (`tickets.image_intake`, `tickets.public_multipart`) is allowed for `gate_inquiries.py` and `gate_inquiry_store.py` only, and a name of that table may never sit in the common list - so the merge must drop INBOX's two lines from the common list (merge notes) | `test_gate_modules_import_allow_list` (extended; it cannot be red before INBOX's files exist) |
| INBOX's interface request (its change note) | `build_inner` names a router's feature by its own `gate_feature` when set, else by the module of its endpoints, else by its place in the registry - the registry's `zip` named a router after the first missing row (INBOX's tab came out as `messages` while MSG was absent) | the same test (last part) |

Also from the messages row's neighbour check (the lead's addition): `test_tenants_gate_attacks_2690.py` walks every
`services/tenants/gate_*.py` module (the import allow-list), so a later row's new gate module reaches it through no import closure -
it is now on `tests/gate_always_run.json` and runs in every gate. `test_tenants_core_2690.py` (row CORE's, it walks the whole package)
is listed in the same change, because the list's completeness guard (`test_gate_always_run.py`) was red on it.

Not changed here: the photo is still parsed by INBOX's route when photos are off in the settings (the gate cannot see that setting; the
body is now read only for a known session and the photo window) - INBOX may refuse before it parses. M1, M3, M4 and the other low
points of that review are row INBOX's own.

### Round 3 (2026-12-16, same branch): consent switch, row CORE merged, delta review 2

* **The resident's consent switch** (owner choice a): `GET /api/me` carries `consent_editable` - whether the resident may change their
  own WhatsApp consent. One decision, `gate_app.consent_editable(conn)` (the module and the gate on, and
  `privacy.consent_question` = `after_first_sign_in`), behind both the field and `POST /api/consent`, so the switch and the route never
  disagree; `consent.asked` follows it. Wire model `wire/tenants_resident.py` (`ResidentMe`, `ResidentDevice`, `ResidentCard`,
  `ResidentConsent`; a NON_ROUTE file of `scripts/gen_wire_types.py`), generated types `frontend/src/api/generated/wire-tenants-resident.ts`.
  Test `test_me_says_whether_the_resident_may_change_consent` (red first: the model check failed on the missing key).
* **Row CORE merged** (`pilot/TENANTS-CORE-2690` at 87b301a5b): CORE's settings page now refuses, when saved, a residents' page prefix
  that is a reserved name (its reserved list now includes the tickets listener's names) or the tickets prefix - what this row asked
  of it (security review L4). The two gate tests that saved such a prefix through the settings page now first check that refusal and
  then store the prefix directly, as an older database or a restore would (the same wording as row LINK's merge fix), and
  `test_settings_page_refuses_a_reserved_or_tickets_prefix` holds the refusal (reserved, tickets, nothing saved).
  Why the health line said "open" after the merge (root cause, a code gap, not a test fault): `settings_doc.switches()` drops a stored
  prefix that is reserved or malformed and uses the default `home`, so the gate really answered under `home` while the saved value said
  otherwise, and nobody was told. `gate_app.listener_state` now compares the saved value with the one in use and reports
  `prefix_ignored` - a warning, with its own Hebrew and English text (no prefix named): "the saved prefix cannot be used, the gate
  answers under the default prefix; save another prefix". A clash with the tickets prefix (not reserved, so still used) stays
  `conflict` and is checked first. Test `test_health_warns_while_the_gate_prefix_clashes` (red first: "open" for a stored `healthz`).
* **Delta review 2** (verdict "merge after R1"). The reviewer's seven probes were adopted as tests that assert the fix (each red first
  against the code before it):

| Finding | Fix | Test (red first) |
|---|---|---|
| **R1** (medium, required before merge) a "busy, retry in a second" answer had already spent the caller's window | `gate_app._handle`: the reading slot is taken (or refused) at once BEFORE the route's windows are counted, so a refused body costs no pairing start, no write and no photo (`body_net` stays paid, a 408 keeps paying - N1); a 503 (every processing slot taken) gives back what was counted (`GateLimiter.refund`, fed by `admit(..., held=)`), the exchange's device window included | `test_busy_answer_costs_no_window` (probes P1 and P3: eight busy answers to `pair/start`, then served; six 503s, then served; 25 busy writes and 12 busy photos, then served) |
| **R2** (medium) sixteen networks held the whole reading pool | three pools: a request whose device is known before the read (a session route's session, a browser exchange's cookie) reads its JSON body in that device's own slot (one at a time); uploads in a pool of four (R3); every other body (pairing, the app's exchange) in a shared pool of 128 (a JSON body is at most 16 KiB: 2 MiB at worst), at most two per network and one once half of it is busy, and IPv6 is counted by its /48 for that cap (one host with a /48 holds two slots, not 65,536) | `test_slow_networks_never_hold_out_a_signed_in_resident` (probe P2: twenty never-ending bodies from twenty networks; a signed-in write, a new network's `pair/start` and the browser's renewal are all served) |
| **R3** (low) the upload pool: two slots, 30 s each, no cap per device | one upload per device at a time (its JSON body has its own slot, so a write still goes while a photo goes up), four uploads in all, and after its first 5 s an upload must average at least 8 KiB/s, else 408 (`UPLOAD_MIN_RATE`) - holding a slot for 30 s now costs at least 240 KiB of traffic. 8 KiB/s (the lead's proposal) rather than the reviewer's 32 KiB/s: a resident on a weak mobile line (about 64 kbit/s) is not cut early; a full photo on such a line still meets the 30 s deadline, so the page must shrink it (merge note for PAGE / INBOX) | `test_uploads_one_per_device_four_in_all_and_a_minimum_rate`; `test_upload_cap_is_the_route_own_and_only_after_the_session` (its pool lines follow the new pool) |
| **R4** (low, medium once row LINK merges) the shared overflow series was drained by the flood itself | (a) the per-device windows (`read_device`, `write_device`, `photo_device`, `exchange_device`) live in the limiter's fixed store - bounded by the paired devices, never evicted while live, never sent to an overflow series; (b) a session route looks the session up first and counts `session_net` only for a request without a valid session; a request with one, and a browser exchange whose cookie names its device, pays no network window at all (`body_net` included); (c) a window longer than ten minutes (`start_net`, LINK's hour-long `download_net`) takes at most a quarter of the map, so one request a few seconds cannot fill it with series that live an hour | `test_an_unauthenticated_flood_never_drains_a_signed_in_resident` (probe P4, with LINK's 30-an-hour download window: the hour-long window stops at its share; with the map then full and the shared series drained, the resident still reads, writes and renews) |
| **R5** (low) an upload route with a small cap was read in the JSON pool with the upload deadline | one notion of an upload, the route's kind (`photo`): its pool, its deadline, its minimum rate and the slow rule follow it | `test_an_upload_route_with_a_small_cap_still_reads_as_an_upload` (probe P6) |
| **R6** (low) a router's own feature name was free text | `build_inner`: a feature name must be one of `registry.GATE_ROUTER_MODULES` (without `gate_`), each once, or the route table is not built; the comment says the list is a display hint for the page, never a permission | `test_feature_names_are_checked_against_the_gate_modules` (probe P7) |
| **R8** (low, older) a browser exchange with `{}` never met its device window | `_credential_device` falls back to the cookie when the body carries no credential (the one `r_session` uses); since the cookie is a header, the browser's `exchange_device` (12 an hour) is checked before the read | `test_browser_exchange_meets_its_device_window` (probe P5) |

Recorded, not changed in this round (the lead's decision):

* **R7** (low) the import allow-list test sees direct imports only: a re-export through another `gate_*.py`, an attribute walk from an
  allowed package, and `importlib` / `__import__` pass it. It guards against an honest slip, not a determined author (review still
  does). Cheap follow-up: refuse `importlib` and `__import__` in gate modules, refuse `from .gate_x import <name>` where the name is a
  module of the per-file table, and import each gate module in a fresh interpreter and check that no identity or operator module was
  loaded because of it.
* **R9** (info) the round-2 rule was worded wider than the code - corrected above (the per-network windows of the design's table
  still hold for a shared network; a request with a valid session or cookie is now held by its device's windows only).
* **R10** (info) the slow penalty keeps itself going and is shared by a network: it never refuses, but on a really bad line, or where
  the whole site is one bucket (L5), it can keep a resident at 408 for a JSON body. L5's counter would make the shared bucket visible.
* **R11** (info) a copied browser credential presented inside the 20-second grace, once, is no longer noticed (the price of two tabs:
  the server cannot tell a second tab from a thief). The app's exchange is signed with its key, so it does not apply there. Row
  PAGE's one exchange at a time (a Web Lock) would allow closing it later.
* **R12** (info) approval mode: whoever gets three codes of a number fills its waiting places, and the resident's own new phone is
  refused until the management refuses one. Follow-up: end a phone that waited more than seven days, and show the pairing time next to
  Approve.

### Round 4 (2026-12-16, same branch): the round-3 review

The round-3 review (`private/review/REVIEW_TENANTS_GATE_ROUND3_2026-12-16.md`) closed R1-R6 and R8, and found one medium defect in
round 3's own long-window share (G1). With row LINK's review (`private/review/REVIEW_TENANTS_LINK_ROUND2_2026-12-16.md`, L3), the
limiter's side of LINK's finding is fixed here; LINK's own code (its edge read and the count whose refusal it ignores) stays LINK's.

| Finding | Fix | Test (red first) |
|---|---|---|
| **G1** (medium, required) the long window's quarter of the map counted series that had expired long ago: once 5,000 networks had started a pairing (or, with LINK, downloaded) since the add-on started, every new network shared one series for the life of the process | `gate_limits.sweep` (every janitor tick, 30 s) drops the map's empty series too and lowers the per-window count, so the share counts live series only; the map stops carrying dead series up to its cap (at most `max_keys` entries walked per tick) | `test_a_long_window_share_counts_live_series_only` (5,000 networks start a pairing, a day passes, one janitor tick, a new network gets a window of its own) |
| **G2** (low; medium with LINK) a window only READ (`also_over`) never followed the overflow rule | one placement rule, `GateLimiter._place`: a key's own series when it exists, or when its window is not crowded and the map has (or can make) room; else the window's shared series with the same cap - used for every `also_over` key on its own | `test_a_new_network_is_always_measured_under_pressure` |
| **L3** (row LINK; the code is the limiter's) under pressure the download budget did not apply to a new network | the same rule: a new network is always measured - on its own series or on the shared one with the same cap, never on nothing. LINK's edge reads `download_net` as `also_over`, so its read now refuses on the shared series; LINK still has to honour the refusal of its count (its review, L3) | the same test (a read-only new network against a crowded window and against a full map) |
| **G4** (low) `over` and `fail` disagreed with `admit` about when a key is in overflow | both use `_place`: a map full of empty series makes room first, so a network that was never slow is not read on the shared slow series | the same test (last part) |
| **G5** (low, older) a pairing start with a made-up link spent the installation's window (300 an hour) | the edge counts the network's window (`start_net`) and only READS the installation's (`start_all`) and the link's (`start_link`) - a full one still refuses before any database read; the route counts those two once the link resolved, and answers a full one with the edge's own "slow down". Chosen over separate counts: one read at the edge and one count in the route, no new window and no new cache, and a made-up link no longer makes a per-link series in the never-evicted store | `test_a_made_up_link_never_spends_the_installation_window`; `test_start_caps_network_link_installation` unchanged and green |

Notes from the same review:

* **G3** (merge note below) - one JSON body per device at a time: two requests of one device at the same moment, one is answered
  429 with `Retry-After: 1`.
* **G6** (info) the shared reading pool: about ninety-six networks that each hold bodies that never complete still fill it; signed-in
  residents and browsers are not touched, the app's pairing and renewal are (decision 22).
* **G7** - decision 22 now names the whole pairing stage too.
* **G8** - the docstring of `consent_editable` says "the installation" (the question is an installation value, not a building's).
* **G9** (info) the health line `prefix_ignored` - no finding.
* **G10** (info) row CORE moved on after the merge (`716885cd7`, `1ffc073bf` are not on this branch): the train merges CORE's tip, and
  the core, gate and wiring files run again after it.
* G5's change, weighed: the installation's window no longer brakes how fast made-up starts open `start_net` series (a day long). With
  G1's fix and the share, the most such a flood reaches is the share itself: networks without a series of their own then share
  `start_net`'s series (5 in ten minutes, 20 a day) for as long as 5,000 networks a day keep starting. Before, 300 made-up starts an
  hour stopped every pairing of the installation. Recorded under decision 24.

Follow-up tasks (not fixed here by decision; recorded for their rows and the owner):

* **L5** a shared client bucket is invisible: count the source of `classify_client` (e.g. `trusted_no_header`) in the gate's health
  figures; residents on one mobile carrier may share a /24, so the per-network start values may be tight on an invitation day. (Since
  round 2 a shared bucket can no longer be locked by slow bodies - N2 - but the per-network start window is still shared.)
* **L7** no installation-wide brake on failed pairings: N dead attempts in an hour could pause new pairings and raise a health
  warning (`test_many_dead_attempts_pause_the_installation`).
* **L8** (`services/tenants/wa.py:498`, row WA - not changed on this branch): log the type and the place of a failed send job, not
  `log.exception`.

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
| LINK | `GateLimits.download_net` for kind `download` (6 an hour per network here; row LINK sets 30); a window longer than ten minutes takes at most a quarter of the limiter's map (round 3, R4); `gate_links.building_link` / `page_url` for the download page |
| PAGE | the bundle folder `www-resident` (sibling of the public pages' folder): `index.html` and `assets/<name>-<hash>.<ext>` |
| activity rows | the device id is the resident actor; `gate_devices.new_device_id()` never has a run of seven digits (the activity log refuses such an actor) |
| ANDROID | `gate_pairing.key_attested(spec)` - replace it with the Key Attestation check (chain to Google's roots, challenge bound to the attempt, hardware level, package and signing certificate; the verify body gains the attestation field and a larger `max_body`). Until then an app key counts as a browser (`gate_devices.rules_kind`) |
| PAGE, ANDROID | `device.label` in `pair/verify`: one of `gate_pairing.LABEL_PLATFORMS` alone or with one of `LABEL_BROWSERS` (`Android · Chrome`; case and separator free), else stored `other`; `device.app_version` like `2.1.0` |
| PAGE | a browser may exchange from two tabs at once: both answers stay valid until one of them is used, then the other dies (a third tab inside the same 20 s can still end the pairing); one exchange at a time per page (a Web Lock) is still the cleaner way |
| PAGE, ANDROID | in approval mode `pair/verify` answers 409 `device_limit` once the number already has its bound of waiting phones (the device limit, at least 3): show "ask the management to approve or remove a waiting phone" |
| PAGE, ANDROID | `GET /api/me` carries `consent_editable` (bool): the resident may change their own WhatsApp consent - false while the management keeps it (`privacy.consent_question` = `management_only`); the module or the gate off gives no answer at all. It is the same decision as `POST /api/consent` (`gate_app.consent_editable`), so the switch and the route never disagree. Types: `frontend/src/api/generated/wire-tenants-resident.ts` (`ResidentMe`, from `wire/tenants_resident.py`, a NON_ROUTE file of `scripts/gen_wire_types.py`; a test matches the real answer key for key). A page that meets a gate without the key keeps its earlier behaviour |

## Tests

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_gate_2690.py` + `tests/test_tenants_gate_attacks_2690.py` at a2c319e7a (tests only) - **red first** | PC | 12 failed, 75 errors (87 tests; the gate did not exist) |
| `tests/test_tenants_gate_attacks_2690.py` at f02a3e335 | PC | 50 passed |
| `tests/test_tenants_gate_2690.py` at f02a3e335 | PC | 39 passed, then the plug-in test added: 1 passed (40 tests) |
| `scripts/gen_wire_types.py --check`, `scripts/wire_ratchet.py`, `scripts/request_strict_ratchet.py --check`, `scripts/wire_route_coverage.py` | PC | all exit 0 (892 unmodelled JSON routes, equal to the baseline: every new operator route has a model) |
| neighbour lane at ebf43c73a (after the merge of the finished WhatsApp row): `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_core_2690`, `test_tenants_wa_2690`, `test_tickets_public_app`, `test_tickets_public_server`, `test_tickets_public_prefix`, `test_tickets_s4_wiring`, `test_janitor`, `test_backup`, `test_wire_route_coverage_2460`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_migrations` | PC (the test server was offline) | 460 passed, 1 skipped, exit 0 |
| security review: the eight new tests of `test_tenants_gate_attacks_2690.py` at 05e902ea3 (tests only) - **red first** | PC | 9 failed (H1 x2, M1, M2, M3, L1, L2, L3, L4) |
| the M2 test corrected (its first loop mixed the installation and the link window, so it stopped at the link's 60 for the wrong reason): the corrected test against the code before the fix - **red first** | PC (the test function alone) | failed: "the installation's hour is never forgotten"; against the fixed code: passed |
| L6 (owner rule): the four-state test and the janitor test at 5b143fe92 (tests only) - **red first** | PC | 5 failed (4 states: `tenants_gate_check` missing / the listener wanted with the option off; the janitor opened the listener for the gate alone) |
| `test_tenants_gate_2690.py` + `test_tenants_gate_attacks_2690.py` at 7bdb616c5 (the fixes) | PC | 102 passed, exit 0 |
| neighbour lane at 7bdb616c5: `test_tenants_core_2690`, `test_tenants_wa_2690`, `test_tickets_public_app`, `test_tickets_public_server`, `test_tickets_public_prefix`, `test_tickets_s4_wiring`, `test_janitor`, `test_backup`, `test_wire_route_coverage_2460`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_migrations`, `test_health_report`, `test_health_report_char_2450`, `test_health_warn_2620`, `test_i18n_backend_2490`, `test_i18n_backend_2490b`, `test_i18n_backend_2490c`, `test_log_export_t033`, `test_module_health_2610` | PC | 484 passed, 1 skipped, exit 0 |
| **round 2** (delta review): the new and changed tests at 5e29fee91 (tests only) against the code of 843427bf1 - **red first** | PC | `test_tenants_gate_attacks_2690.py` (the eleven N1-N6 tests): 11 failed; `test_tenants_gate_2690.py -k health_warns` (L4): 1 failed |
| round 2: `test_tenants_gate_attacks_2690.py` at 44786db81 (the round-2 fix) | PC | 64 passed, 1 skipped (the real-sender test, until row WA's fixes are merged), exit 0 |
| round 2: `test_tenants_gate_2690.py` at 44786db81 | PC | 44 passed, exit 0 |
| round 2 neighbours at 44786db81, one file at a time: `test_health_report`, `test_health_report_char_2450`, `test_health_warn_2620`, `test_module_health_2610`, `test_i18n_backend_2490b`, `test_tickets_public_app`, `test_tickets_public_server`, `test_tickets_s4_wiring` | PC | 1, 2, 19, 22, 13, 54, 36 passed, exit 0; `test_tickets_s4_wiring`: all 39 passed, then the Windows interpreter crashed at exit (exit 139) - re-run at the final head below |
| round 2, trial merge (local, not pushed) with row WA's review fixes `pilot/TENANTS-WAFIX-2690` at 814fd2b5c: `test_no_code_to_a_number_that_opted_out_through_the_real_sender`; `test_tenants_wa_budget_2690.py` | PC | the opt-out test RUNS (no skip) and passes: 1 passed; 13 passed, exit 0. The merge is clean |
| inquiries review (for row INBOX): `test_upload_cap_is_the_route_own_and_only_after_the_session` at 506936acb (test only) against the code of 44786db81 - **red first** | PC | 1 failed (the large reading pool did not exist: `_reading_enter(..., large=True)` TypeError); the extended allow-list test passes (it cannot be red before INBOX's files exist) |
| inquiries review: the upload test, the allow-list test, the router plug-in test and the three slow-body tests at f627b5ff9 | PC | 6 passed |
| inquiries review, trial merge (local, not pushed) with `pilot/TENANTS-INBOX-2690` at d6da21f79: the upload and allow-list tests; `test_tenants_inquiries_2690.py` | PC | upload test passed; allow-list test FAILED as designed (INBOX's two lines in the common list) and passed once they were dropped; `test_tenants_inquiries_2690.py` 28 passed, exit 0. The merge is clean |
| `test_gate_always_run.py` at b9a7287ee (the list now names the gate's attack file and row CORE's test) | PC | 19 passed, exit 0 (before the list change: 1 failed - `test_tenants_core_2690.py` walks the package and was not listed) |
| `ruff check` of the changed Python files (copied with `pyproject.toml` to a temporary folder on the test server, removed after) | test server | All checks passed, exit 0 |
| **final code head b9a7287ee** (round 2 + the inquiries-review fixes + the always-run list), one file at a time: `test_tenants_gate_attacks_2690.py`; `test_tenants_gate_2690.py`; `test_tickets_s4_wiring.py` | PC | 65 passed, 1 skipped (the real-sender test, see the trial merge); 44 passed; 39 passed - all exit 0 |
| final head, neighbours one file at a time: `test_tenants_core_2690`, `test_janitor`, `test_tenants_wa_2690`, `test_backup` | PC | 29, 12, 30, 8 passed, all exit 0 |
| **round 3**, consent switch: `test_me_says_whether_the_resident_may_change_consent` at f2cc34370 (test, model and generated types) against the code before 3affd2adc - **red first** | PC | 1 failed (`ResidentMe` validation: `consent_editable` missing) |
| round 3, consent switch at 3affd2adc: `test_tenants_gate_2690.py -k consent`; `scripts/gen_wire_types.py --check` | PC | 3 passed; exit 0 |
| round 3, row CORE merged (6ae26063e), before any change | PC | the two stored-prefix tests and the health test: 3 failed (CORE's 422 on save; the health line "open"); `test_prefix_setting_moves_the_family` 1 passed |
| round 3, the prefix tests at b4a094a74 (tests only) - **red first** | PC | the health test: 1 failed ("open" for a stored `healthz`); the two stored-prefix tests and the new refusal test: 3 passed (test changes only) |
| round 3, the prefix tests at 3e4dc5339 (`prefix_ignored`) and again at 5c1f8e067 (LINK's wording) | PC | 8 passed (the four prefix tests and the four listener-state cases); 4 passed |
| round 3, delta review 2: the eight new or changed tests at d545dc518 (tests only) - **red first** | PC | 8 failed, each on its finding (R1: the sixth busy answer said `Retry-After: 600`; R2: 16 of 20 bodies read; R4: no long-window share; R3: a pool of 2; R5: read in the JSON pool; R6: no refusal; R8: 14 of 14 exchanges served; the upload test: the pool API) |
| round 3, delta review 2 at 5f13826ec: the eight tests; then `test_tenants_gate_attacks_2690.py` whole | PC | 8 passed; 72 passed, 1 skipped (the real-sender test), exit 0 (counted from the progress line - the summary line did not reach the log) |
| round 3, the reviewer's seven probes (copied in, run, removed - not committed) against 5f13826ec | PC | 7 failed: none of the findings reproduces any more (P1 served, P2 the 17th network served, P3 the old pool API is gone, P4 the resident served, P5 the 13th exchange refused, P6 read as an upload, P7 the duplicate name stops the table) |
| round 3, final code head 5f13826ec, one file at a time through the PC's heavy-command queue: `test_tenants_gate_2690`, `test_tenants_core_2690`, `test_gate_always_run`, `test_wire_route_coverage_2460`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_wire_consumption_2450`, `test_error_envelope_step0_2500`, `test_health_report`, `test_health_report_char_2450`, `test_health_warn_2620`, `test_module_health_2610`, `test_i18n_backend_2490b`, `test_tickets_public_app`, `test_tickets_public_server`, `test_tickets_s4_wiring`, `test_janitor`, `test_mfa_stepup_gates_2490`; `scripts/gen_wire_types.py --check` | PC | 46, 43, 19, 5, 7, 15, 13, 17, 1, 2, 19, 22, 13, 54, 36, 39, 12, 21 passed - all exit 0; check exit 0 |
| round 3, same head: `test_wire_routers_e_2480` | PC | 109 passed, **4 failed** - all four on `smplwise.wire.tenants_devices` missing; present on this branch since f02a3e335 (not caused by round 3), closed by row LINK's rename (merge notes) |
| after round 3, `ruff check` of `tests/test_tickets_s4_wiring.py` on the test server (the file piped in, no working copy there) | test server | two F401 (unused imports) at 97ce2e429; removed in 204f78092, then "All checks passed!"; the file on the PC: 39 passed |
| round 4, red: the three new tests at fbe1b68bc against the code before the fix | PC | 3 failed (the share counted dead series; a read-only new network read nothing; the fourth made-up start was refused 429); G2 and G4 also shown on the limiter directly (a read-only new network passed under a full map; a never-slow network read as slow) |
| round 4, final code head 133d2fc58, one file at a time through the PC's heavy-command queue: `test_tenants_gate_attacks_2690`, `test_tenants_gate_2690`, `test_tenants_core_2690`, `test_tickets_s4_wiring` | PC | 75 passed and 1 skipped (the real-sender test); 46 passed; 43 passed; 39 passed - each exit 0 (counted from the progress line) |
| round 4 on the test server (Linux lane, `ruff check`) | - | NOT_RUN: the test server is closed to this row's work (the lead's instruction). `ruff` is not on the PC; a small syntax-tree check of the changed functions found no unused name, and the lint selects F rules only |
| full backend suite, the page and the Android app against the fixed gate | - | NOT_RUN (rows PAGE / ANDROID; the full suite is the release gate's job) |
| the round-2 job on the test server (red / green / trial merge on Linux, targeted queue) | - | NOT_RUN: queued, but a release gate held the queue for hours; the job was cancelled and its files removed. The lead's Linux lane of this branch covers it |
| round 3 on the test server (Linux lane, `ruff check`) | - | NOT_RUN: test-server work waits for the 2.66 release check (the lead's instruction); the lead's collection job of 97ce2e429 was left alone. `ruff` is not installed on the PC |

Every name of the security document's test map (section 13) that belongs to this row exists in
`tests/test_tenants_gate_attacks_2690.py`; `test_payment_row_hides_reporter` (T10) belongs to row PAY, and the messages / inquiries /
charges part of `test_foreign_ids_not_found_everywhere` is added by those rows (here: devices).

NOT_RUN: the wider neighbour lane on the test server (the other migration, backup and inventory files, `test_release_check`) - in round 1 the test server went offline, in round 2 a release gate held its targeted queue; in round 2 the neighbours of the PC list above were run instead (not `test_migrations`, `test_tickets_public_prefix`, the wire files and the other i18n files - green at 7bdb616c5; round 2 changed no migration and no wire model); the full backend suite (the release gate's job); the Android JVM tests of the map (row ANDROID); the page's own tests (row PAGE); a real socket test of the gate family through the listener thread (the tickets listener's own real-socket test runs, and the family is plain ASGI behind it); any device or site (none touched).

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
* Row CORE is merged into this branch up to `pilot/TENANTS-CORE-2690` at 87b301a5b (round 3, 6ae26063e); later CORE commits come with the train.
* `contracts/API_INVENTORY.md` is regenerated at the release (as for CORE's routes).
* Row CORE's save-time refusal of a reserved or clashing residents' page prefix (security review L4) is merged here (round 3,
  `pilot/TENANTS-CORE-2690` at 87b301a5b, merge commit 6ae26063e; the always-run list kept one line per file). A stored value that
  the page would now refuse is not used by `settings_doc.switches()`, and the gate's health line says so (`prefix_ignored`). Still
  open for CORE: the reverse check on the tickets settings (a tickets prefix equal to the gate's).
* Shared files touched by the L6 fix: `services/health_report.py` (the optional check `tenants_gate`, shown only while Tenant
  Relations is on - the health characterisation is unchanged), `services/health_report_text.py` (its six texts, Hebrew and English),
  `services/tickets/public_runtime.py` (`wanted` = the add-on option). `tests/test_tenants_gate_2690.py`: the old
  `test_listener_wanted_by_either_family` / `test_gate_turned_on_later_starts_listener` asserted the replaced rule and were rewritten.
* Migration 0251 gained `tenant_devices.attested` and `tenant_device_tokens.sibling_hash` in place (the migration is not released:
  it is in no tag, not on main, release or addon). **Delete every development or test-server database that ran an earlier 0251**
  (worktree data folders, the test server's lane databases, demo data): the migration is `CREATE TABLE IF NOT EXISTS` and no content
  hash is kept, so such a database keeps the old tables - pairing then fails on `attested` and the exchange on `sibling_hash`, which
  would look like a product defect. No site has it. Round 2 did not touch the migration.
* For CORE's settings screen (not edited here - the screen and its texts are on CORE's branch,
  `frontend/src/i18n/tenants-screens.ts` and its English file): the help text of the browser switch (`h.switch.gate_browser`) should
  say that, until the app's key attestation (row ANDROID) is built, turning browser sign-in off blocks the app too. Proposed: Hebrew
  "גם בלי להתקין את האפליקציה. כל עוד אימות המפתח של האפליקציה לא נבנה, כיבוי המתג חוסם גם את האפליקציה - השאירו אותו דלוק.";
  English "Without installing the app. Until the app's key check is built, turning this off blocks the app too - leave it on." The
  switch is on by default (`settings_doc.SWITCH_DEFAULTS["gate_browser"] = True`) and stays so.
* Shared files touched by round 2: `services/health_report.py` (state `conflict` is a warning) and `services/health_report_text.py`
  (one text, Hebrew and English) - both one-line additions to this row's own health line. Round 3 adds the state `prefix_ignored` to
  the same two places (one word and one text).
* Round 3, new files: `smplwise/wire/tenants_resident.py` and `frontend/src/api/generated/wire-tenants-resident.ts`; one line in
  `scripts/gen_wire_types.py` (`NON_ROUTE`).

### Merging with row LINK (round 3; LINK's branch is not merged here)

* `tests/test_tenants_gate_2690.py::test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone` and
  `tests/test_tenants_gate_attacks_2690.py::test_gate_never_claims_a_reserved_prefix` read word for word as LINK's merge fix
  (8f093990e, b55cc2fe3), so they merge without a conflict.
* `test_health_warns_while_the_gate_prefix_clashes` differs on purpose: LINK's merge fix (6c01dcaa6) expects "open" for a stored
  `healthz`, which was the gap this round closed. On a conflict take this row's version (`prefix_ignored`, the gate answering under
  `home`; `conflict` for the tickets prefix).
* `services/tenants/gate_app.py` `_handle` / `_forward`: keep both sides - LINK's streamed download (`_forward(..., outer_receive=
  receive)`, the `stream` / `streaming` capture) and this row's order (the device first, the reading slot before the windows, the
  refund on the 503, the in-flight cap around `_forward`). `_feature`: LINK's `gate_module` stamp (and the one line in
  `registry.gate_routers`) fits the closed list of R6 as it is - the stamp is a gate module's name. `gate_limits.py`: LINK's
  `download_net` 30 an hour fits the long-window share (R4).
* LINK's test `test_later_row_router_plugs_in` reads the download budget from `GateLimits` - unchanged here, no conflict.
* Round 4, `gate_limits.py`: `admit` places every `also_over` key with `_place` (G2 / L3), and `over` / `fail` / `sweep` changed (G1,
  G4) - keep this side; LINK's `download_net` of 30 an hour comes with LINK (not added here). LINK's edge read of `download_net` now
  refuses a new network on the shared series under pressure; LINK's count must honour its own refusal (LINK's review, L3).
* Round 4, `gate_app.py` `_handle`: the `pair_start` branch counts `start_net` and reads `start_link` / `start_all` (`over += ...`);
  `r_pair_start` counts them after the link resolved. Keep with LINK's `download` branch.
* `tests/test_wire_routers_e_2480.py` fails 4 tests on this branch since the first build (f02a3e335): it imports
  `smplwise.wire.<router>`, and this row's models file is `wire/tenants_gate.py` while its router is `tenants_devices`. Row LINK's
  15ce6551c renames the file to `wire/tenants_devices.py` (with its H1 route removal, placed in LINK's row by the lead), which closes
  it; not renamed here as well, so the two rows do not edit the same router import line.

### For the rows built on the gate (round 2 changed behaviour they see)

* **All rows with gate routes (LINK, MSG, INBOX, PAY, PRIVACY):** the route's window is now charged before the body is read (a body
  that times out still pays it), and a session route answers 401 `session_required` before reading any body. A JSON body must arrive
  within 3 s (2 s without a byte); a network with many slow bodies gets 1.5 s. A test that sends a body in slow parts must patch
  `gate_app.DEADLINE_S` / `IDLE_S` (and `PENALTY_*`), as this row's tests do.
* **INBOX and PAY (photos, kind `photo`, multipart):** only kind `photo` may declare `max_body` above 16 KiB or `body: multipart`,
  at most `gate_app.UPLOAD_MAX` (8 MiB + 64 KiB; INBOX's 8 MiB + 16 KiB fits) - any other declaration stops the route table from being
  built, so a row's import fails loudly instead of opening a large body. The cap applies only once the session is known; uploads have
  30 s in all and 5 s without a byte (`MULTIPART_DEADLINE_S` / `MULTIPART_IDLE_S`), and a 408 of an upload does not count as a slow
  body. Since round 3 (R3, R5): one upload per device at a time, four in all, at least 8 KiB/s on average after the first 5 s (else
  408), and every route of kind `photo` is read as an upload whatever its cap. The page must shrink a photo before it sends it (a
  2048 px JPEG is 1-3 MB; a full 8 MiB photo needs about 2.2 Mbit/s up to arrive in 30 s).
* **PAGE, INBOX and ANDROID, round 4 (G3):** one body per device at a time. Two requests of one device at the same moment (two
  writes, a write during the browser's exchange, a second photo while the first goes up): one of them is answered 429
  `rate_limited` with `Retry-After: 1`. Nothing was charged; wait the second and send it again once. Send uploads one after another.
* **All rows with gate routes, round 3:** a busy answer (429 `Retry-After: 1` for a body, or 503) costs none of the caller's windows -
  retrying it is safe (R1). A request with a valid session pays only its device's windows (R4). `router.gate_feature`, when set,
  must be the row's own module name without `gate_` (`registry.GATE_ROUTER_MODULES`), used once - another name stops the route table
  from being built (R6); INBOX's `"inquiries"` fits.
* **All rows, gate selection:** `test_tenants_gate_attacks_2690.py` and `test_tenants_core_2690.py` are on `tests/gate_always_run.json`
  (both walk the package). If row CORE's fix adds the same `test_tenants_core_2690.py` line, keep one. Row MSG's
  `gate_message_store.py` imports only `db` and `activity`, so it stays inside the common list (checked against
  `pilot/TENANTS-MSG-2690` at b345660e6, clean merge).
* **INBOX, merge:** in `test_gate_modules_import_allow_list` drop INBOX's two lines from the common `allowed` set (the per-file table
  of this branch already names `tickets.image_intake` and `tickets.public_multipart` for `gate_inquiries.py` and
  `gate_inquiry_store.py`); if both stay, the test fails on purpose. If INBOX later imports the pair from another `gate_*.py`, add that
  file to the table. INBOX's `router.gate_feature = "inquiries"` is now honoured (no further change needed on INBOX's side).
* **LINK:** its hour-long `download_net` series no longer turns a full limiter into a refusal of every new client (N4): new clients
  share the overflow series while the map is full.
* **MSG / notifications and row WA:** `test_no_code_to_a_number_that_opted_out_through_the_real_sender` skips until row WA's review
  fixes (`pilot/TENANTS-WAFIX-2690`) are merged; after that merge it must RUN and pass - the train should check it is not in the skip
  list.
* **PAGE:** two tabs - both answers stay valid until one is used (N3); approval mode may answer `device_limit` when the waiting bound is
  reached (N5); a 429 with `Retry-After: 1` for a body means "send again in a second", never a long wait, and since round 3 it costs
  nothing (R1). A browser's exchange now meets its device's window too: 12 an hour (R8) - renew only when the session ends (15
  minutes), not on every page load. `GET /api/me` `consent_editable` (above).
* **ANDROID:** until Key Attestation is built every app key lives by the browser's rules, so a site that turns browser sign-in off has
  no way in for the app either (owner note under decision 2). A retry after a lost answer follows the same sibling rule as two tabs.

## Decisions and open points (recommendation taken, listed for the owner)

1. The organisation name on the first screen is the product's own name setting, else the site's name.
2. The app's key is not checked for hardware attestation yet: until row ANDROID's check exists, an app key lives by the browser's
   rules (security review M1); the signature is checked. Owner note: as long as the app's key attestation is not built, a site that
   turns browser sign-in off (`tenants.gate.browser`) blocks the app too - there is no way in at all. So the switch stays ON by
   default, and the settings screen should say so (merge note for CORE).
3. A manager of one building can end a phone whose number has cards in other buildings too (the phone is one device).
4. When the gate's prefix equals the tickets' prefix, or is a reserved name, the gate answers nothing (one log line when it starts).
   CORE's settings page refuses both when saved (merged in round 3); a reserved or malformed value already stored is not used - the
   gate answers under `home` and the health line warns (`prefix_ignored`).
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
14. Approval mode (round 2, N5): a pairing releases nothing - not an approved phone and not a waiting one; at most the device limit,
    but at least 3, phones of a number wait at once, and past that a new pairing is refused `device_limit`; approving applies the
    limit to the other active phones and releases the one seen longest ago even in `refuse` mode (the approval is the management's own
    choice; a pairing in `refuse` mode never goes past the limit, so only a limit lowered meanwhile gets there).
15. Under a flood that fills the limiter with live windows (round 2, N4), a request that needs a new window shares that window's
    overflow series with every other new client (one network's budget) - no limit is forgotten and new clients are slowed, not
    refused for a minute. Evicting the oldest live window instead was not taken (it would reset device and failure windows).
16. Body budget (round 2, N1/N2; pools changed in round 3): 60 bodies a minute per network, paid before the read together with the
    route's own window, by requests that carry no session or device cookie; a JSON body has 3 s (2 s idle); a known device reads one
    JSON body at a time in a slot of its own, every other body in a shared pool of 128 (two per network, IPv6 by /48, one once half the
    pool is busy); six slow bodies (over 1 s, or timed out) in ten minutes give that network a 1.5 s deadline - nothing is refused for
    being slow.
17. The gate's listener (L6, owner rule): the add-on option and the gate switch are both needed; the health line warns when the gate
    is switched on but cannot open - also while its prefix is a reserved name or the tickets prefix (round 2, `conflict`).
18. The sibling of two tabs (round 2, N3) lives until one of the two values is used, not 20 s.
19. Opt-out and pairing codes: the rule (no code to a number that answered "no") is row WA's; the gate still creates a real attempt
    for such a number and the attempt ends undelivered after WA refuses. Not creating a code at all for it at `pair/start` was
    considered (optional) and not done here: it needs one more statement on both paths (T1 uniformity) and belongs after row WA's
    merge - recommendation: add it then.
20. Uploads (inquiries review M2, for row INBOX): only kind `photo` may declare a cap above 16 KiB (at most 8 MiB + 64 KiB) or a
    multipart body, and the cap applies only once the session is known; 30 s in all (5 s without a byte), at most two uploads read at
    once in all, and an upload never counts as a slow body. The 30 s (was 10 s for multipart in round 2, when no upload route existed)
    lets a 2-3 MB photo through a slow mobile uplink; an upload needs a paired device and its photo window (10 an hour), and the pool of
    two keeps JSON writes untouched. Alternative not taken: a per-route deadline in `gate_rules` (one more knob for one route).
    Round 3 (R3): one upload per device, four in all, and at least 8 KiB/s on average after the first 5 s.
21. A busy answer is free (round 3, R1): the reading slot comes before the windows, and a 503 refunds them. `body_net` stays paid for
    a busy answer (it is the budget that bounds attempts to read at all).
22. Who pays the network's windows (round 3, R4): only a request that carries neither a valid session nor a browser cookie that names
    its device. A request with one is held by that device's windows (in memory, bounded by the paired devices). The app's exchange
    still pays `exchange_net` and `body_net` before the read (its credential is in the body), and loading the page's shell and assets
    pays `static_net`: under a flood that fills the limiter, these can share the drained overflow series - a residual, recorded;
    giving the app's credential a header would close the first (row ANDROID), the page's own cache the second (row PAGE). The
    whole pairing stage is in the same place (round-3 review G7): `link_read_net`, `start_net`, `verify_net` and `body_net` are the
    network's windows, so under a flood that fills the limiter nobody new pairs, and a resident who has to pair again cannot, until
    the flood ends (the flood needed is unchanged: about 250-330 new networks a second for the short windows; since G1's fix the
    long windows no longer fill the map, and the residual ends with the flood).
23. A window longer than ten minutes takes at most a quarter of the limiter's map (round 3, R4): past that, new clients of that window
    share its overflow series (for LINK's download: 30 an hour for all new networks while the share is full), so the rest of the map
    keeps its room. The share counts live series only (round 4, G1: the janitor drops the map's empty series every tick).
24. Pairing windows and made-up links (round 4, G5): the edge counts the network's pairing window and only reads the installation's
    and the link's; the route counts those two once the link resolved. A made-up link costs its network's window and an unknown-link
    failure, never the installation's 300 an hour. Weighed: made-up starts are no longer braked by the installation window, so a
    flood of many networks can take `start_net`'s share of the map (5,000 day-long series); new networks then share that window's
    series until the series age out - strictly harder (5,000 networks) and narrower (new networks only) than the 300 starts an hour
    that stopped all pairing before. Possible follow-up: key `start_net` by a wider IPv6 prefix under pressure.
