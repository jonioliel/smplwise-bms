# WISKEY-ONECLICK-2630 - WisKey installs in one click

Branch `pilot/WISKEY-ONECLICK-2630`, from `origin/release/2620-all` at `006b32f5b`. Not merged, no tag. PC only (the runner was
running a release gate and was not used).

Owner's intent (11.12): installing WisKey must not be complicated - ideally it comes with our install. Limits: WisKey's code may NOT
be bundled in our public add-on repository (it would publish their code; there is no licence yet). Owner's choice: a small download
service of ours with a per-site DOWNLOAD key (not a licence). Both install paths stay: the manual signed upload of 2.59 is unchanged.
No cloud resource may be created without the owner's approval, so everything here is built and tested against a LOCAL FAKE service.

Builds on WISKEY-PKG-2590 (signed packages: verify, store, install, rollback, key floor) and WISKEY-FEED-2600 + its two review rows
(the updates source that shipped idle in 2.60, with the SSRF guard). The protocol is `docs/wiskey/FEED_PROTOCOL_v1.md`; this row adds
section 9 to it and changes no existing rule.

## 1. The flow, from the site's side

1. The installer installs Arx as today. WisKey is not in the add-on image.
2. Settings > Security > WisKey, card "WisKey version", part "Updates source". On top is a new line, "One-click install". It shows ONE
   state, decided by the server, and ONE button.
3. First time at a site: the line says "The site's download key is missing" and carries one field. The installer pastes the key and
   presses "Save and install". That is the one click. (While no service address is built in - see section 6 - the address is typed
   once as well, in the source settings below.)
4. Arx then, in one run and with no further question:
   - reads the signed index of the `stable` channel from the download service, with the site's key;
   - picks the newest version this site may use (not a lab build at a customer site, not one that needs a newer Arx, never older
     than what is installed);
   - downloads it (size and sha256 against the signed index), unless that exact package is already in the store;
   - verifies it with the SAME verifier as a manual upload: signature against the key pinned in the repository, the key's minimum
     version (key floor), every file's hash, paths, channel, acceptance numbers, and the Arx / bridge / Home Assistant minimums;
   - installs it through the SAME install as the manual button: staging folder, backup of the installed version, atomic swap;
   - reports that a restart of the home system is needed. Arx never restarts it.
5. The line reads "WisKey 2.0.1 is installed. It loads after the platform is restarted" until the administrator confirms the restart
   in the version card (as in 2.59); then "WisKey 2.0.1 is installed and up to date".
6. Later versions: the scheduled check (every 12 hours) downloads a new stable version by itself and the line reads "2.0.1 is
   installed. Version 2.0.2 is available" with the button "Update to 2.0.2" - one click, with a backup. With automatic installation
   switched on, the update is installed by the schedule and the line asks only for the restart.
7. Going back: the version card's "Back to the previous version" (2.59), unchanged.

The line never says "installed" for a version that was only downloaded: `installed_version` is read from the integration's own
`manifest.json` on disk, and the green state is only "installed and up to date".

### States of the one-click line (`one_click.state`, closed)

| State | Hebrew | English | Button |
|---|---|---|---|
| `needs_source` | עוד לא הוגדרה כתובת של שירות ההורדות | The download service address is not set yet | "Set the address" |
| `needs_key` | חסר מפתח ההורדה של האתר | The site's download key is missing | key field + "Save and install" |
| `no_target` | תיקיית ההגדרות של תשתית המערכת אינה זמינה, ולכן אי אפשר להתקין מכאן | The platform configuration folder is not available, so nothing can be installed from here | none |
| `not_installed` | WisKey עוד לא מותקן | WisKey is not installed yet | "Install WisKey" |
| `working` | מוריד, בודק ומתקין… | Downloading, checking and installing… | none |
| `restart_needed` | WisKey {v} הותקן. הוא ייטען אחרי הפעלה מחדש של תשתית המערכת | WisKey {v} is installed. It loads after the platform is restarted | none |
| `update_available` | מותקן {a}. גרסה {b} זמינה | {a} is installed. Version {b} is available | "Update to {b}" |
| `up_to_date` | WisKey {v} מותקן ומעודכן | WisKey {v} is installed and up to date | none |
| `not_checked` | WisKey {v} מותקן. עוד לא נבדק אם יש גרסה חדשה | WisKey {v} is installed. No check for a new version has run yet | "Check and update" |
| `problem` | הפעולה האחרונה לא הצליחה (+ the reason below) | The last action did not succeed | "Try again" |

### Failure states (the reason under `problem`)

Every code has a Hebrew and an English text in the catalogues (`fe_<code>`); the full list is `services/wiskey_feed.ERROR_CODES`. On
every failure nothing that is stored or installed changes. The ones an installer will meet:

| Code | Hebrew | English |
|---|---|---|
| `license_invalid` (401) | מפתח ההורדה נדחה: הוא אינו מוכר או שבוטל | The download key was refused: it is not known or was revoked |
| `license_forbidden` (403) | מפתח ההורדה אינו מתיר את הערוץ הזה | The download key does not allow this channel |
| `feed_offline` | אין חיבור למקור. ננסה שוב בעוד שעה | No connection to the source. Trying again in an hour |
| `feed_unavailable` (5xx, 429) | המקור אינו זמין כרגע. ננסה שוב בעוד שעה | The source is not available right now |
| `download_failed` | ההורדה נכשלה. ננסה שוב בעוד שעה | The download failed |
| `hash_mismatch` / `size_mismatch` | תוכן / גודל החבילה אינו תואם לרשימה החתומה | The package does not match the signed list |
| `package_refused` | החבילה נדחתה בבדיקה | The package was refused by the check (bad signature, below the key floor, needs a newer home system, ...) |
| `index_signature_bad`, `index_expired`, `index_replayed`, ... | החתימה על רשימת הגרסאות אינה תקינה, ... | The list of versions is not valid |
| `no_package` (new) | שירות ההורדות אינו מציע כרגע גרסה לאתר הזה | The download service offers no version for this site right now |
| `needs_newer_arx` (new) | הגרסה החדשה דורשת גרסת מערכת חדשה יותר. יש לעדכן את המערכת תחילה | The new version needs a newer system version. Update the system first |
| `install_refused` (new) | ההתקנה לא בוצעה והגרסה הקודמת נשארה כפי שהייתה. הפרטים בכרטיס הגרסה | Nothing was installed and the previous version stayed as it was |
| `feed_url_refused` | כתובת המקור מפנה לכתובת פנימית, מקומית או שמורה. ההורדה נחסמה | The source address points to an internal address. The download was blocked |

## 2. The download-service API contract

`docs/wiskey/FEED_PROTOCOL_v1.md` in full; in short, two GET requests and nothing else:

| Request | Answer |
|---|---|
| `GET <service>/v1/<channel>/index.json` | `200` the signed index envelope (ed25519, a key pinned in Arx, context `wiskey-feed-index.v1`), listing for each package: version, channel, sha256, size, address, `min_arx`, `rollback_safe_to` |
| `GET <service>/v1/<channel>/<file>` (or the absolute https address the index gives) | `200` the package zip (the same signed package as a manual upload) |

- Per-site key: `Authorization: Bearer <download key>`. `401` = unknown or revoked key, `403` = the key may not read that channel,
  `404` = no such channel / package, `429` / `5xx` = try later.
- What Arx sends besides the key: `X-Arx-Version`, `X-Arx-Channel`, `User-Agent: smplwise-arx/<version>`. No body, no query, no
  cookie, no site name, no user, no hardware data, no personal data. The key goes to the service's own origin only (never to object
  storage behind a redirect or a pre-signed address).
- The service is not trusted for integrity: a wrong, old or tampered answer is refused by the signature on the index and the
  signature inside the package. The service only decides who may download.
- The service must keep, per key: the key's hash (not the key), the site label we give it, the channels, a revoked flag. Its request
  log holds a network address by nature of HTTP; keep it short-lived and never join it with anything else.

## 3. Where the per-site key lives

- Setting `wiskey.package.feed.license` in Arx's own database (the name is kept from 2.60; on the screen it is "download key"),
  SEALED with the installation key (`connection_store.seal_wiskey_feed_license`, associated data `wiskey_feed|license|value`).
  Write-only: the API answers `license_set` and the last 4 characters (only for a key of 16 or more).
- NOT an add-on option: add-on options are stored in plain text by the home system and shown in its add-on page.
- Never in a log line, an audit row (`set` / `unset` only), the state file, an API answer or an export. The settings backup keeps the
  `wiskey.package.` keys in place and never exports or restores them.
- Moving the address to another server deletes the stored key unless the same change carries a new one; this now also covers a move
  to or from the built-in address.

## 4. Settings and recommended defaults

| Setting | Default | Recommendation |
|---|---|---|
| Download service address (`...feed.url`) | empty; the built-in `DEFAULT_SOURCE_URL` is used when it is set (empty today) | set the built-in address in the release that follows the deployment, so a site types only its key |
| Download key (`...feed.license`) | empty | one random key per site |
| Automatic check (`...feed.interval_h`) | ON, every 12 hours (0 = off) | keep ON |
| Automatic download (`...feed.auto_download`) | ON | keep ON: the update is then one click away and works offline at click time |
| Automatic installation of a stable version (`...feed.auto_install`) | OFF | keep OFF by default (see question 3): an install changes the files of an integration that controls doors, and takes effect at the next restart, possibly an unattended one. ON is safe to offer per site: stable only, upgrade only, backup, never a first install |

## 5. What changed in the code

### Backend

- `services/wiskey_feed.py`
  - `check(..., install=True)` / `start_run(..., install=True)`: "install the latest". Newest of the versions the index offers that are
    `available` (downloaded now) or `downloaded` (already in the store), newer than the installed one; a once-refused package is tried
    again on this explicit click. Then `wiskey_package.install` - also a first install; a downgrade is impossible by selection and
    refused by the install anyway. Outcomes: `installed`, `up_to_date`, or a closed error (`no_package`, `needs_newer_arx`,
    `install_refused`, and every existing check / download code).
  - `one_click_view()` -> `one_click` in the view: `state`, `action`, `installed_version` (from disk), `target_version`,
    `restart_needed`, `problem_code`.
  - `DEFAULT_SOURCE_URL` (empty): the address in use while none is typed. `url_default` in the view. The origin rule (the key never
    follows the address to another server) compares the addresses in use.
  - Automatic installation: only a `stable` package (a lab build waits for the click, also at the lab), and also a package that was
    downloaded before the switch was turned on (before, such a package was never installed by the schedule).
- `routers/wiskey_package.py`: `POST /api/v1/wiskey/package/feed/install-latest` (no body; the server picks the version). System
  administrator, step-up gate as every write route, `feed_busy` 409 while a run goes. The refusal texts say "download key".
- `wire/wiskey_package.py`: `WiskeyPackageFeedOneClick`; `url_default` and `one_click` on `WiskeyPackageFeedView`. Every route still
  answers a model (the wire ratchet does not go up).
- Audit: `wiskey.feed.installed` (allowed: version, from_version, result, trigger `one_click`, restart_needed; denied: the install's
  refusal code and finding codes), next to the existing `wiskey.feed.checked`, `.downloaded`, `.rejected`, `.auto_installed`.
- SSRF: nothing was loosened. The address guard, the pinned connect, the redirect rules and the "no key to another origin" rule are
  the 2.60 code; the one-click run goes through the same client. The built-in address passes the same checks on every hop.

### Frontend

- `screens/system-security-wiskey-feed.ts`: the one-click line on top of the "Updates source" part (same card, same look: the
  card's pill, `sw-button`, `sw-field`; sizes on tokens, no px literal; one short block, no new scrolling region).
- `api/wiskey-package.ts`: `installLatest`, `oneClickTone`, `oneClickButton`, the wire-fit row of the new route.
- Words: `i18n/wiskey-package.ts` + the English pack. New `oc_*`, three `fe_*`; every "licence" wording became "download key"
  (Hebrew "מפתח הורדה").

### The local fake download service

`scripts/wiskey_fake_download_service.py` - the publisher's side of the contract written on its own (it does not import Arx's feed
code): per-site keys with channels, a signed index, packages, and faults (a status, a cut download, a flipped byte, stop).
Loopback only, synthetic packages, a throwaway signing key.

- `serve` - serve the two requests on a loopback port and print curl lines (to read the contract's answers; a running Arx refuses
  loopback addresses and an unpinned key, by design).
- `demo` - the whole flow in one process and a temporary folder: a fresh Arx backend through its real API, the key, one click, an
  update with a cut download, a tampered package, a wrong key, a rollback. It uses the backend's existing test seams (transport,
  resolver, extra signing key); nothing in the product is switched off.
- pytest: the `download_service` fixture of `tests/test_wiskey_oneclick_2630.py` runs the same class on a loopback port (real
  sockets) and carries Arx's requests for the public test name to it.

## 6. What the owner must decide to deploy the service (nothing is chosen, nothing is deployed)

1. Hosting. The contract is two authenticated GET requests over static files, so every option is small. Costs are rough list-price
   estimates to check at decision time, not quotes.
   - a. A serverless function in front of private object storage (for example a Cloudflare Worker + R2). At our scale (tens of
     sites, a 5 MB package, a check every 12 hours) this fits the free tiers or a few dollars a month; no server to maintain; the
     storage is never public. Recommended.
   - b. A small service on a host we already run (for example the M-center host). No new bill; its availability and patching are on
     us, and it puts a public endpoint on that host.
   - c. A small rented server. A few dollars a month plus maintenance; no advantage over a.
   - d. A private GitHub release as the storage (the owner's earlier hosting choice) - only as the storage behind a or b: GitHub's
     own tokens cannot be per-site keys and must never sit at a customer site.
2. The address (a name under our domain) - it becomes `DEFAULT_SOURCE_URL` in the release after the deployment.
3. Who issues and revokes keys, and where the list lives (site label -> key hash -> channels -> revoked). Recommended: one random
   key of 32+ characters per site, made by the lead with a small tool, the list private.
4. Who signs the index: WisKey's publisher with the pinned `wiskey-2026-12` key (the owner approved this on 08.12), re-signed at
   least every 14 days - or an own feed key (a second pinned row) so that publishing does not depend on WisKey's machine.
5. Log retention of the service (recommended: 14 days, no joining with other data).

## 7. Tests (real runs, PC, Windows, workstation venv Python 3.12; no runner)

All from `smplwise_vms/backend` with `SW_WIRE_STRICT=1`, `-p no:cacheprovider`; the workstation was heavily loaded by other work, so
the runs were slow but none was skipped.

- New file `tests/test_wiskey_oneclick_2630.py` - 28 tests against the fake download service on a loopback port: the happy path on a
  fresh site (download, verify, install, restart notice, audit rows, what the service saw); the contract (Arx's parser accepts the
  script's own signing); update with backup and rollback; a wrong key (401), a key without the channel (403), no key; a package
  tampered on the way (refused, removed, retried on the next click); a package signed by another key (refused by the same verifier
  as an upload); too old (below the signing key's floor); too new (needs a newer Arx: not downloaded, the site is not called up to
  date); needs a newer home system; an older version never replaces a newer one; an empty source; a lab build at a customer site;
  network down (3 attempts, nothing changes); a download cut half-way (retried from the start; always cut: nothing left behind);
  a 503 on the package; an install that fails half-way (the installed version, no backup, no staging folder left); no mapped config
  folder; automatic installation (a package downloaded before the switch; never a first install; never a lab build); the built-in
  address and the key that never follows a move; the shipped built-in address is empty; no key in logs, state, audit, answers or the
  service's request record; every state and code has Hebrew and English words and no "licence" wording is left; the API (one click,
  audit, busy 409, non-administrator 403, no body).
- Run 1: the new file + `test_wiskey_feed_2600.py` + `test_wiskey_feed_ssrf_2600.py` + `test_wiskey_pkg_2590.py` - 206 tests, 205
  passed, 1 failed: the new wording test read the catalogue files' comments and key names (a fault of the test; fixed to read the
  values only). The 178 tests of the three existing files passed with the final product code.
- Run 2: the new file (28) + `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_drift_2550`, `test_body_limit`,
  `test_error_contract_inventory_2490`, `test_i18n_errors_en_2520`, `test_request_strict_f123_2520`, `test_mfa_stepup_gates_2490`,
  `test_routers_table_2440`, `test_no_ip_literals`, `test_wire_consumption_2450`, `test_audited_refusals_sa2_04`,
  `test_secfix_restore_settings_2520` - exit 0, 193 passed, 0 failed (count from the progress markers).
- `scripts/wiskey_fake_download_service.py demo` - 10 of 10 steps ok, `DEMO OK`, exit 0 (the first run showed 1 failed step: the demo
  packages forbade rollback; the demo was fixed, not the product).
- `scripts/gen_wire_types.py` - regenerated `frontend/src/api/generated/wire-wiskey-package.ts`; `scripts/api_inventory.py` -
  `contracts/API_INVENTORY.md` regenerated (1993 routes, +1); `scripts/design_ratchet.py` - no count above the baseline.
- Frontend (Node 24): `tsc --noEmit -p tsconfig.json` exit 0; `tsc --noEmit -p tsconfig.tests.json` exit 0; eslint on the three changed
  source files exit 0; unit specs (`playwright.unit.config.ts`) every `unit-*wiskey*` and `unit-*i18n*` spec - 397 passed (the new
  `unit-wiskey-oneclick-2630.spec.ts` has 5); `scripts/api-client-check.mjs` run (report only).

NOT_RUN: the full backend suite; the full eslint of `src`; `tsconfig.scripts.json`; the build and the bundle / unused-export gates;
every evidence / pixel spec (`evidence-wiskey-package-2590` renders the new line: its baselines need a refresh on the runner before
this branch boards a train); the runner entry check. The registry rows (`management/tasks.json`, `test_catalog.json`) are left to the
train's owner, as on the previous trains.

## 8. Known limits

- No real service exists: nothing was tested against a hosted endpoint, only against the local fake (real loopback sockets) and the
  in-process fake of 2.60.
- "Pre-installed with our install" is not possible while WisKey's code may not be in our public repository; the closest is: key
  typed once -> one click. With the built-in address set, the key is the only thing typed.
- A first install still needs the home-system restart and WisKey's own set-up there; Arx does not restart it.
- The restart confirmation stays manual (2.59).
- The UI was not rebuilt into `smplwise_vms/www` (the release train rebuilds it) and no screenshot evidence was made on this row.
- Rollback of this row: revert the commits; no schema change; the two new view fields and the new route disappear with it.
