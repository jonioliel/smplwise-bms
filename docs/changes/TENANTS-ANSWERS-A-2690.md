# TENANTS-ANSWERS-A-2690 - the owner's answers of 16.12: the gate, the app link, WhatsApp and the residents' page

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-ANSWERS-A-2690`, from `origin/release/2690-all` at `872f55cd5` (the train had not moved at the last fetch) |
| Source | the owner's answers of 16.12 (private planning notes, "OWNER_ANSWERS_2026-12-16"), the lead's addition Q61 |
| Migration | `0250_tenants_join_codes.sql` (after row PRIVACY's `0249`; renumbered at the merge if another row takes `0250` first) |
| Status | **Built. Tests of this row, the touched test files and the evidence in three views run on the workstation, one at a time - see "Tests".** |
| Next step | 1. the lead reviews and registers the row (`management/*.json` was not edited - suggested lines below); 2. merge with rows PRIVACY, FILE and B as in "Merge notes"; 3. the runner's targeted gate with the train; 4. the owner answers the open questions at the end |

## The answers and what was built

Every new setting is a row of the existing Tenant Relations settings screen (Settings > Tenant Relations), registered in
`services/tenants/settings_doc.py` `SCHEMA` like every other (default, range, owner: the management = `tenants.configure`, the system
administrator = `system.configure`), with its label and a short plain explanation in Hebrew and English (`i18n/tenants-screens.ts`).
Two groups were added to the screen's group list: "השער: מגבלות וזמני המתנה" (`gate.*`) and "דף הדייר וההזמנה" (`page.*`, `invite.*`).

| Q | The owner's answer | What was built | Where in the settings (key, default, range) |
|---|---|---|---|
| 5 | Wider per-network join limits, as settings; a counter of shared networks | The gate's join limit per client network is read from the settings (`gate_app.Tuning`, pushed into the limiter on every refresh); the new health line "Shared networks at the residents' gate" counts networks that met the limit in the last 24 hours (a count only, never a network) and says when the tracking table was full - an orange warning, never a banner | The gate: `gate.join_per_10min` 20 (5-200), `gate.join_per_day` 100 (20-2000; never below the ten-minute value) - system administrator |
| 6 | On a commercial or mixed site the install invitation needs the marketing consent | The invitation's preview asks `wa.may_receive(..., publishing=True)`: `marketing_consent` is a live reason in the preview and in the send; the send goes as a publishing message (with the opt-out line) only on a commercial or mixed site. A residential site is unchanged | - (follows `site.kind`) |
| 17 | The WhatsApp ceiling and the daily join codes stay settings; residents cannot contact the management over WhatsApp unless the management turns it on; the opt-out word always works | Ceiling and daily codes were already settings (verified and tested: default, range, owner). New: `wa.resident_inbound` - the opt-out word FIRST (never stopped), then a live card of the number: with the setting off (default) the tickets intake answers `intake_resident_off` - no draft, no reply, nothing counted. Numbers that are on no card are untouched (the intake decides as before) | Messages: `messages.whatsapp_inbound` off; `messages.whatsapp_ceiling_pct` 70 (20-75) and Pairing: `pairing.code_allowance_day` 120 (10-1000) - system administrator |
| 18 | Invitations per card per day as a setting, default 1 | The preview counts the live link's sends per card in the last day; at the setting's number the card is `sent_recently` | Page and invitation: `invite.per_card_day` 1 (1-10) |
| 19 | Sending again to those who got the link and did not install, as a setting, default yes | Off: in a send to many, "got it and did not install" is listed and not sent (`again_sends` false in the preview, worded on the screen); the card's own key still sends it on purpose | Page and invitation: `invite.resend` on |
| 34 | The residents' page name as a setting, default "הבניין שלי" | The building's face carries `page_name`; the page uses it as its title and its fallback heading. Empty = "הבניין שלי" / "My Building" | Page and invitation: `page.name` '' (up to 40 characters) |
| 35 | The first screen shows our logo, the developer's logo and the site name, each changeable | Our SmplWise logo is drawn by the page itself (inline SVG, a checked copy of the approved artwork); the developer's logo is the existing company logo of Settings > General > system look, served by the gate itself at `/<prefix>/logo/<stamp>.png|svg` (CSP `img-src 'self'`; no external address); the site name above the building. Each has its own switch | Page and invitation: `page.show_our_logo` on, `page.show_developer_logo` on, `page.show_site_name` on |
| 48 | WhatsApp reminders off by default; when on, at most two WhatsApp messages per message | A reminder plans WhatsApp only when the setting is on; the existing cap of two WhatsApp messages per recipient per message holds | Messages: `messages.whatsapp_reminders` off |
| 55 | The tracking table's size and behaviour as settings; a default for a 1000-resident complex; when full, the shared slow rate | Size and behaviour are settings pushed into the limiter. "Forget the oldest" drops the least recently used series of the limiter's map only (the device, link and installation windows stay in their fixed store) and is never the default. The calculation is below | The gate: `gate.tracking_size` 20000 (5000-200000), `gate.tracking_full` "shared slow rate" / "forget the oldest" - system administrator |
| 56 | Phones waiting for approval as a setting with "no limit"; default like the device limit, at least 3 | `gate_devices.waiting_cap(limit, setting)`: the larger of the device limit and the setting; 0 = no limit | Pairing: `pairing.pending_max` 3 (1-20, 0 = no limit) |
| 57 | Request timeouts as settings (3 s, 1.5 s on a slow network, 30 s upload); the gate sends them to the page; a plain explanation | The gate's body deadlines scale with the settings; `/api/building` and `/api/me` carry `timeouts`; the page waits that time plus 10 seconds for an answer and then says "the network is slow, nothing was saved, try again" (also for the gate's own 408). The settings rows explain: a timeout is how long we wait for the phone's request; when it passes the request stops, nothing is half saved, and the resident is offered to try again | The gate: `gate.request_ms` 3000 (2000-10000), `gate.slow_request_ms` 1500 (1000-5000; never above the normal one), `gate.upload_s` 30 (10-120) - system administrator |
| 58 | For a number that refused WhatsApp, the system administrator may produce a one-time join code and hand it over in person | `POST /api/v1/tenants/cards/{id}/join-code`: system administrator only (others: the audited 403), only for a number that refused WhatsApp (else 409), through the step-up hook and the per-user reveal window (`privacy.phone_search_per_minute`, 429 past it). Six digits, valid 30 minutes, shown once, stored as a keyed hash only (`tenant_join_codes`), one live code per number (a new one replaces the old), used once, logged as `pair.join_code` in the activity log and `tenants.pair.join_code` in the audit log. Never sent by WhatsApp; the refusal stays. The resident starts a pairing on the page as usual and types the join code instead of a WhatsApp code; the attempt's tries and the number's pause still hold. A "manual join code" row in the resident card, for the system administrator only | - (no setting) |
| 2 | (test only) no resident sees another resident's number | A crawl of every gate route, twice, as one resident: no trace of the other residents' numbers in any answer | - |
| 61 | The app's name is "SmplWise Resident", in English in the Hebrew interface too | The Android resident flavor's label (`resident_app_name`, one value for every language, not translatable); the download page's title; the README and the operator note. `applicationId` and signing untouched. The page name (Q34) stays a setting with its own default | - |

### The tracking table for a 1000-resident complex (Q55)

The limiter keeps one series per (rule, network). The day-long window of join requests may take at most a quarter of the table
(`LONG_SHARE` = 4), so that one long window can never crowd out the short ones. A complex of 1000 residents with two phones each, each
phone seen from two networks in a day (home Wi-Fi and cellular), is 1000 x 2 x 2 = 4000 day-long series; the default 20000 leaves
20000 / 4 = 5000 for them, room to spare, and 15000 for the short windows. Past that, the default "shared slow rate" puts new networks on
one shared series with the same cap, so every limit still holds; "forget the oldest" keeps the newcomer on a series of its own but lets a
patient client come back to an empty series - so it is a choice, never the default.

### A finding fixed on the way: the page's assets did not match a gate route

`gate_app._regex` matched every `{placeholder}` with the id segment `[A-Za-z0-9_-]{1,64}` - no dot - so `/<prefix>/assets/index-<hash>.js`
never matched `/r/assets/{name}` and the page's own scripts and styles could not load through the gate. `{name}` placeholders now match a
file-name segment (`[A-Za-z0-9][A-Za-z0-9_.-]{0,127}`, no slash, no leading dot); the route still checks the name itself (`_ASSET`,
`_LOGO`). Test: `test_the_page_assets_and_the_logo_route_take_a_file_name`.

## Files

Backend (`smplwise_vms/backend/smplwise`)
- `migrations/0250_tenants_join_codes.sql` - `tenant_join_codes` (no number, no code); `services/tenants/backup_lists.py` NEVER.
- `services/tenants/settings_doc.py` - the 16 new keys and two cross rules (`gate.join_per_day:below_10min`,
  `gate.slow_request_ms:above_normal`).
- `services/tenants/gate_limits.py` - the configurable join windows, size and full-table behaviour; `capped_networks`, `full_recently`.
- `services/tenants/gate_app.py` - `Tuning` (the settings the gate applies on refresh), the scaled deadlines, `timeouts` in the face and in
  `me`, the logo route, the `{name}` segment fix.
- `services/tenants/gate_links.py` - the face's `page_name`, `show_site_name`, `logos`.
- `services/tenants/gate_devices.py` - `waiting_cap`; the join codes' retention (a day after they ended).
- `services/tenants/gate_pairing.py` - the waiting cap from the setting; the join-code path of verify.
- `services/tenants/gate_join_codes.py` (new) - make, match, use.
- `services/tenants/link_send.py` - Q6, Q18, Q19.
- `services/tenants/wa.py` - `resident_inbound`; `services/tickets/intake.py` - its hook.
- `services/tenants/activity.py` - `pair.join_code`; `services/tenants/text.py` - the join code's refusals.
- `routers/tenants_devices.py` - the join-code route; `routers/tenants_messages.py` - Q48.
- `services/health_report.py`, `services/health_report_text.py` - the shared-networks line.
- `wire/tenants_devices.py` (`TenantJoinCode`), `wire/tenants_link.py` (`again_sends`), `wire/tenants_resident.py` (`ResidentTimeouts`,
  `ResidentLogos`, `ResidentBuilding`, `ResidentMe.timeouts`); the generated `frontend/src/api/generated/wire-tenants-*.ts`.

Frontend (`frontend/src`)
- `tenants/logic.ts` (groups `page`, `gate`), `tenants/system-tenants.ts` (`x.<key>` explanations, `z.<key>` zero texts),
  `i18n/tenants-screens.ts` + English.
- `tenants/tenants-invite.ts` (the reasons' words, `again_sends`) + English; `tenants/residents-card.ts`, `tenants/residents-api.ts`
  (the join-code row) + English.
- `resident/api.ts` (timeouts, `timeout` failure), `resident/flow.ts` + `resident/text.ts` (`tooSlow`), `resident/app.ts` (page name,
  logos), `resident/logo.ts` (new), `resident/base.ts` (`logoAddress`), `resident/dom.ts` (`logoImage`), `resident/store.ts`,
  `resident/styles.css`, `resident/download-page.ts` (Q61).

Android: `mobile/android-shell/app/src/resident/res/values/strings.xml`, `values-en/strings.xml`, `gradle.properties` and `app/build.gradle.kts` (comments only),
`README.md`; `docs/operations/RESIDENT_APP_HE.md`.

Tests: `tests/test_tenants_answers_a_2690.py` (new); updated for the new defaults: `test_tenants_gate_attacks_2690.py` (the first
screen's keys, the import allow-list for the logo, the ten-minute cap read from the limits), `test_tenants_gate_2690.py` (the audit row
test reads the cap), `test_tenants_android_2690.py` (the strings test: translatable strings only), `test_tenants_messages_2690.py` (the five tests that send WhatsApp reminders turn the setting on). Frontend:
`tests/unit-resident-answers-a-2690.spec.ts` (new), `tests/unit-tenants-core-2690.spec.ts` (the groups).

## Merge notes

- **Row PRIVACY (`pilot/TENANTS-PRIVACY-2690`)**: it owns the opt-out word and migration `0249`. `wa.resident_inbound` returns `opt_out`
  for the word BEFORE anything else, and the intake hook stops only on `off` - so the word is never blocked here, whichever order the two
  rows land in. If PRIVACY handles the word inside `intake.accept`, keep its handling before or beside this hook, never after an early
  return of `intake_resident_off`.
- **Row FILE**: the reveal's per-user window is `app.state.tenants_reveals` with `privacy.phone_search_per_minute`. The join-code route
  uses the same store through `routers/tenants_devices.reveal_window` (it creates the store when FILE is not merged yet); after FILE
  joins, switch it to FILE's `take_window(request, v, building, "reveal")` so both count in one window.
- **Row B (`pilot/TENANTS-ANSWERS-B-2690`)**: shared files are `settings_doc.py` (each row adds its own keys at the end of `SCHEMA` -
  keep both blocks), `tenants/logic.ts` `SETTING_GROUPS` and the groups test in `unit-tenants-core-2690.spec.ts` (keep both rows'
  groups), `i18n/tenants-screens.ts` and its English (both blocks). Migration `0250` may collide - the later one renumbers.
- **The limits' defaults changed** (start_net 5 / 10 min and 20 / day became 20 / 10 min and 100 / day): any gate test of another row that
  loops a fixed five starts should read `limits.start_net[0][1]` as the tests here do.

## Tests

Run on the workstation, one file at a time, through `run_heavy.sh` (backend: the project's Python 3.12 venv; frontend: Node 24).

| Check | Result |
|---|---|
| Red first: `tests/test_tenants_answers_a_2690.py` at the base (settings change set aside) | 32 failed - every setting and behaviour above; 4 passed (the shared slow rate, the 1000-resident sizing, the residential invitation, the Q2 crawl: behaviour that was already right) |
| `tests/test_tenants_answers_a_2690.py` | 38 passed (with the app-name test of Q61, added after the change: it never ran red) |
| `tests/test_tenants_core_2690.py`, `tests/test_tenants_link_2690.py` | passed |
| `tests/test_tenants_messages_2690.py` | first run: 4 failed - reminder tests written for WhatsApp reminders on (now off by default, Q48); they turn the setting on now: passed |
| `tests/test_intake_service_098.py`, `test_tenants_wa_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_migrations.py`, `test_health_report_char_2450.py`, `test_wire_consumption_2450.py`, `test_tenants_inquiries_2690.py`, `test_tenants_residents_2690.py` | passed |
| `tests/test_tenants_android_2690.py` | first run: 1 failed - the strings test wanted every name in both languages; the app's name is now one value marked not translatable (Q61), so the test compares the translatable strings and checks the fixed name is never repeated in English: 21 passed |
| `scripts/gen_wire_types.py --check`, `scripts/wire_ratchet.py` | passed (892 unmodelled routes = baseline) |
| `tsc --noEmit -p tsconfig.json` (the app), `-p tsconfig.tests.json` | passed |
| eslint on the changed frontend files | passed |
| unit: `unit-resident-answers-a-2690`, `unit-resident-2690`, `unit-tenants-core-2690`, `unit-tenants-link-2690` | 67 passed, 1 skipped (the built-bundle check); after the page build `unit-resident-2690` + `unit-resident-answers-a-2690`: 42 passed (the page bundle 38.4 KB gzip of its 40 KB budget) |
| `npm run build`, `npm run build:resident` | passed |
| evidence: `evidence-tenants-settings-answers-a-2690.spec.ts` (desktop, tablet 1024x768, phone) | 9 passed - `docs/design/evidence/answers-a-2690/settings-*.png` |
| evidence: `evidence-resident-answers-a-2690.spec.ts` (desktop, tablet 1024x768, phone) | 9 passed (after the logo size fix for the phone) - `docs/design/evidence/answers-a-2690/<view>-first-*.png` |

## Not run

- The whole backend suite: never on the workstation; on the runner's gate with the train.
- The settings page scrolls down on a phone for its longer groups, as its existing groups already do (a settings page, not a control
  screen); nothing scrolls sideways in any view.

## Follow-up rows

| Row | What |
|---|---|
| TENANTS-WHITELABEL | Branding per developer or management company: the app's name and icon, the page's name and colours, the logos - per building or per company. **Not built now** (the lead's decision, Q61): today one app name ("SmplWise Resident", or `-PresidentAppName=` at build time), one page name setting, the system's company logo. |

## Suggested registry lines (management/*.json was not edited)

- task `TENANTS-ANSWERS-A-2690`: "The owner's answers of 16.12 (A): gate limits and timeouts, invitation rules, resident WhatsApp
  default off, reminders, page name and logos, waiting phones, admin join code, app name" - branch `pilot/TENANTS-ANSWERS-A-2690`.
- follow-up `TENANTS-WHITELABEL` (not started).
- tests: `tests/test_tenants_answers_a_2690.py`, `frontend/tests/unit-resident-answers-a-2690.spec.ts`, evidence `frontend/tests/evidence-resident-answers-a-2690.spec.ts` and `frontend/tests/evidence-tenants-settings-answers-a-2690.spec.ts`.

## Open questions for the owner (the recommendation first)

1. "Forget the oldest" when the gate's table is full: (a, recommended) keep it as an option for the system administrator, never the
   default; (b) remove it - it opens a way around the limits.
2. The administrator's join code: (a, recommended) six digits, 30 minutes, one live code per number; (b) longer (eight digits) or
   shorter-lived (10 minutes).
3. The developer's logo: (a, recommended) the company logo already uploaded in Settings > General > system look; (b) a separate upload
   for the residents' page only (part of TENANTS-WHITELABEL).
