# WISKEY-FEED-2600 - Arx downloads WisKey packages from the updates source by itself

Branch `pilot/WISKEY-FEED-2600`, from `origin/release/2590-train` @ 7442c2259. Protocol: `docs/wiskey/FEED_PROTOCOL_v1.md` (new, DRAFT
until the owner decisions below). Builds on WISKEY-PKG-2590 (signed packages, `docs/changes/WISKEY-PKG-2590.md`).

Owner decision for 2.60: nobody uploads WisKey files by hand and the code is never public. Arx fetches signed packages from OUR private
storage with a license key per site. Where that storage lives is not decided yet, so the implementation is storage-agnostic: the source
is any HTTPS address that answers two GET requests (the signed index and the package files).

No WisKey code, package, address or key is in the repository. Every test builds a tiny fake integration, an ed25519 key and a fake source
(httpx.MockTransport) at test time.

## What changed

### Service - `smplwise_vms/backend/smplwise/services/wiskey_feed.py` (new)

- Settings (`wiskey.package.feed.*`): address (https only: no user, query or fragment), license key (sealed with the installation key,
  `connection_store.seal_wiskey_feed_license`, associated data `wiskey_feed|license|value`; write-only), channel (`stable`; `lab` only at
  a site marked as the lab - a customer site always reads `stable`), interval in hours (default 12, 0 = off, max 168), automatic download
  (default on), automatic installation (default OFF). Kept by the settings backup through the existing `wiskey.package.` prefix (never
  exported, never restored).
- A check: `GET <source>/v1/<channel>/index.json` with `Authorization: Bearer <license>`, `X-Arx-Version`, `X-Arx-Channel` and the
  user agent - nothing else, and only to the source's own origin (a package on another origin, also after a redirect, gets no license).
  Redirects followed by Arx itself: at most 3, https only.
- The index envelope is verified first: ed25519 over `wiskey-feed-index.v1\n` + the exact index bytes, with a PINNED key looked up by
  `key_id` in `wiskey_package_keys.json` (the same file and key `wiskey-2026-12` as the packages; tests inject theirs through
  `wiskey_package.EXTRA_KEYS`, as the 2.59 tests do). Then the exact fields, the channel, `expires_at` in the future and `sequence` never
  lower than the last accepted one (a replayed old index is refused).
- Per offered version a status (installed / downloaded / conflict / older / wrong_channel / too_large / needs_newer_arx / rejected /
  available). The newest `available` one is downloaded (automatic download on) or offered with a button (off). One package per check.
- Download: streamed in 1 MiB chunks into `<data>/wiskey/incoming/`, stopped past the signed size (and on a larger `Content-Length`),
  a 10-minute deadline, connect 10 s / read 30 s, 3 attempts with 2 s and 8 s waits on a network failure or a 5xx; then size and
  sha256 against the signed row; then `wiskey_package.accept(..., source="feed", expect=...)`: the SAME verifier as a manual upload plus
  the check that the manifest's version, channel, `arx_min` and `rollback_safe_to` equal the signed row (`index_mismatch`). The
  downloaded file is always removed; a package refused for its content is remembered by sha256 and not fetched again by the schedule
  (the administrator's explicit download tries again).
- Automatic installation (only when switched on): only an upgrade of an installed WisKey, through the same `wiskey_package.install`
  (backup, atomic swap, restart notice; never a restart).
- The outcome in `<data>/wiskey/feed.json` (last / next check, last code and error, the last index, refused sha256s, the highest
  sequence per channel). Next check: after the interval; after `feed_offline` / `feed_unavailable` / `download_failed` in 1 h.
- Scheduler: `worker_loop` (main.py, `SW_WISKEY_FEED_WORKER`, default on; tests set it off) looks once a minute whether a check is due;
  idle while no address and license are set or the interval is 0.
- Behaviour per answer (401 `license_invalid`, 403 `license_forbidden`, 404 `channel_not_found` / `package_missing`, 5xx / 429
  `feed_unavailable`, no network `feed_offline`, ...): `FEED_PROTOCOL_v1.md` section 6.

### `services/wiskey_package.py`

`accept()` takes `expect` (manifest fields the package must carry; one `index_mismatch` finding per differing field) and records a feed
package's result as action `download`. Nothing else changed.

### API - `routers/wiskey_package.py`, wire models in `wire/wiskey_package.py`

| Route | Audit |
|---|---|
| `GET /api/v1/wiskey/package/feed` | (read) |
| `PUT /api/v1/wiskey/package/feed` (`url`, `license`, `clear_license`, `channel`, `interval_h`, `auto_download`, `auto_install`; all optional, strict body) | `settings.changed` one row per key (`before` / `after`; the license as `set` / `unset`); a refusal: denied with the code and the field names |
| `POST /api/v1/wiskey/package/feed/check` | `wiskey.feed.checked` (+ `wiskey.feed.downloaded` / `wiskey.feed.rejected` / `wiskey.feed.auto_installed`) |
| `POST /api/v1/wiskey/package/feed/download` `{version}` | as above |

System administrator only (`require_system_admin`, the step-up gate on the writes as everywhere). "Check now" runs on its own thread and
answers when the run ended or after 25 s with `running: true` (the screen then reads the view every 3 s). A second run while one goes:
409 `feed_busy`. The view answers the license only as `license_set` + `license_last4`. The license is validated by the service, so a
refused value is never echoed. New refusal texts in Hebrew with English in `error_text_en.json`. The wire ratchet does not go up (every
new route answers a model).

### Screen - Settings > Security > WisKey, card "גרסת WisKey", part "מקור עדכונים"

`frontend/src/screens/system-security-wiskey-feed.ts` (new), mounted inside `system-security-wiskey-package.ts` below the packages:
state pill, last check, next check, channel, the last error in Hebrew with its time, "בדיקה עכשיו", "הורדו, מוכנות להתקנה" rows (their
install button opens the card's own install dialog with backup and confirmation), the versions at the source (a download button, or the
reason a version is not for this site), and the settings form (address, license as a password field with "set, ending in 1234", channel,
interval, automatic download, automatic installation with the recommendation to keep it off, delete the key). Pure rules in
`src/api/wiskey-package.ts` (`feedTone`, `feedUrlOk`, `licenseOk`, `readyRows`, `offeredRows`, `intervalChoices`, `feedChanges`); words in
`src/i18n/wiskey-package.ts` + the English pack (`fs_` state, `fe_` errors, `fd_` outcomes, `st_` statuses). Design debt: no px literal,
the selects inside `sw-field`, the switches are `sw-toggle`. A package's source `feed` reads "הורדה ממקור העדכונים".

## Tests

Run (real, PC, Windows, 08.12; no runner):

- Fail-before: `tests/test_wiskey_feed_2600.py` against the base 7442c2259 - collection error (`cannot import name 'wiskey_feed'`).
  `tests/unit-wiskey-feed-2600.spec.ts` against the base `src/api/wiskey-package.ts` + catalogues - fails (`does not provide an export
  named 'feedChanges'`).
- Pass-after: `tests/test_wiskey_feed_2600.py` + `tests/test_wiskey_pkg_2590.py` - 103 passed (33 new + the 70 of 2.59). The new file
  covers: the happy path (newest only, stored as `feed`, nothing installed); exactly what Arx sends; no license to another origin, also
  after a redirect; a redirect to http refused; index signed by another key / unknown key_id / changed after signing / a package
  manifest's signature reused; wrong channel, expired, replayed (lower sequence), malformed, oversized index; wrong sha256 (refused,
  remembered, retried only on request); oversized package (never requested), more bytes than signed, a large Content-Length; a package
  with a bad signature (the same verifier: `signature_bad`); a package that contradicts the signed index (`index_mismatch`); a lab
  package at a customer site; the lab channel needs a lab site and falls back to stable; `needs_newer_arx`; 401 / 403 / 404 (no retry,
  next check after the interval); 5xx and offline (3 attempts, waits 2 s + 8 s, next check in 1 h); a download cut mid-way (retried);
  not configured / an unreadable license; automatic download off (offered, then downloaded on request); automatic installation (off by
  default; on = upgrade with backup and restart notice); settings validation, sealed write-only license, audit rows; the backup keeps the
  keys; the scheduler; no license in logs, state file, audit rows or answers; every outcome code has Hebrew and English; the API (settings,
  check, download, busy 409, non-administrator 403).
- Guards (one run with the new file): `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_drift_2550`,
  `test_body_limit`, `test_error_contract_inventory_2490`, `test_i18n_errors_en_2520`, `test_request_strict_f123_2520`,
  `test_mfa_stepup_gates_2490`, `test_routers_table_2440`, `test_secfix_restore_settings_2520`, `test_shutdown_safely`,
  `test_wiskey_station_encryption` - 176 tests, 174 passed, 2 failed: (1) the new code-catalogue test (an English text in double quotes;
  test fixed, passes in the 103 above); (2) `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed`
  names `PUT /home/shades/{entity_id}/favourites` and `PUT /infra/temperature/settings` - NOT this row: the same test fails the same way
  on the base 7442c2259 (run separately). The new feed routes are not in its list.
- `scripts/wire_ratchet.py`: 897 = baseline. `scripts/gen_wire_types.py --check`: OK. `scripts/design_ratchet.py`: no count above the
  baseline.
- Frontend: `tsc --noEmit -p tsconfig.json` OK, `npm run typecheck` OK, eslint on the changed / new files OK,
  `tests/unit-wiskey-feed-2600.spec.ts` (playwright.unit.config.ts, 1 worker) 8 passed.

NOT_RUN: the full eslint of `src`, the build, the bundle / unused-export gates, the evidence specs (`evidence-wiskey-package-2590` and a
new one for the panel), the full backend suite. `contracts/API_INVENTORY.md` not regenerated here (on this train it already lags
other rows; regenerate at the train cleanup).

## Owner decisions needed

1. Where the source is hosted. The protocol works with any of these; Arx code does not change:
   - a. Object storage (S3 / R2 / B2) with the files private, behind a small auth proxy (for example a Cloudflare Worker) that checks the
     license and answers the index; packages either through the proxy or as short-lived pre-signed URLs in the index (the license is
     never sent to the storage). Recommended: cheapest, no server to maintain.
   - b. A private GitHub release of a private repository, behind the same kind of small proxy (GitHub's own tokens cannot be per-site
     licenses and must never sit at a customer site).
   - c. A small service of our own (for example on the M-center host).
2. How license keys are issued and revoked: one random key per site (recommended: 32+ random characters, kept by us in a list of
   site -> key -> channels -> expiry), who creates it, how it reaches the installer (typed once into the screen), and what an expiry means
   (401 -> the screen shows "license refused"; nothing installed changes).
3. Who signs the index and how often: WisKey's publisher with the same `wiskey-2026-12` key (recommended, one key to guard), or a
   separate feed key (then a second pinned row). The index must be re-signed at least before `expires_at` (suggested 14 days).
4. Whether the lab site gets the `lab` channel automatically, or only when the administrator picks it (now: picked by hand, and only at a
   site marked as the lab).
5. Automatic installation stays OFF by default (as asked). Confirm that it may be switched on per site at all, or remove the switch.

## Not done / open

- No real source exists yet: nothing was tested against a hosted feed, only against the in-process fake.
- No hand-made screenshot / Playwright evidence of the new panel (NOT_RUN, PC only for this row).
- The bundled-package path and manual upload stay as in 2.59.

## Owner update 08.12 night (supersedes the "nobody uploads by hand" line above, recorded, not silently resolved)

- Hosting: GitHub (decision 1 = b).
- Licenses: none at this stage, for simplicity; added later. Until then the feed stays unconfigured (idle: no address, no license) and
  WisKey packages reach a site through the 2.59 path: the administrator uploads the signed zip in the WisKey package panel, Arx verifies
  it against the pinned key and installs with a backup. The feed code ships but is not used until the license step is decided.
- Consequence for the later license step: GitHub's own tokens are still not placed at customer sites (see option b above); the license
  step will be a small proxy or a service of our own, decided when it is picked up.
- Index signing (decision 3): WisKey's publisher with `wiskey-2026-12` (owner approved signing). Not needed for package 1.

## Review fixes (Fable 09.12)

Branch `pilot/WISKEY-FEED-FIX-2600` from `origin/pilot/WISKEY-FEED-2600` @ 1dfd2524d. Review findings 3, 8, 11, 12 and 13 of the 2.60
review (private planning file, not in the repository). The feed still ships idle (no address, no license; owner update above): these
fixes harden the code for the later license step and change nothing at a site that has not configured the source.

- **Finding 3 - the license could be read back by changing the address.** `update_settings`: when the address moves to another origin
  (scheme, host, port; also to or from an empty address), the stored license is deleted unless the same change carries a new one. The
  audit row of the address now carries `before_host` / `after_host` (host names, with the port when it is not 443; never a path or a
  query); the license row says `after: unset, reason: origin_changed`. A path change on the same origin keeps the license. The form's
  address hint says so ("Moving to another server deletes the stored license key").
- **Finding 8 - an unexpected error left no trace and repeated every minute.** `_check` catches any other exception around the fetch and
  act block (an answer httpx cannot decode, a bad redirect address, a bug) and records the closed code `feed_bad_answer` (Hebrew and
  English texts already existed for it: it is also the code of an unexpected HTTP status). The state, the denied
  `wiskey.feed.checked` row and the interval apply as for any refusal; the log line names the exception class only.
- **Finding 11 - `feed.json` kept package addresses.** The stored index rows have no `url` (the next check reads the index again); the
  view validates stored rows without it and drops it from a state written before this fix.
- **Finding 12 - the replay floor survived a change of source.** On an origin change the state's `sequence`, `index` and `rejected`
  are forgotten. The state also records the origin its index came from (`origin`, scheme://host:port, no path), so a run that started
  before the address changed, or an older index, is not shown or used for another source.
- **Finding 13 - smaller points.** The index read has the same overall deadline as a download (`INDEX_DEADLINE_S` = 10 minutes per
  attempt; past it `feed_unavailable`, retried as a 5xx). Only `hash_mismatch` is remembered from a download (`size_mismatch` is tried
  again by the schedule: a proxy that closes early must not block a version). `license_last4` is given only for a license of 16 or more
  characters; the screen then reads "set" without the ending (`licenseNote`, new text `fLicenseSetShort` in Hebrew and English).
- `docs/wiskey/FEED_PROTOCOL_v1.md` updated (sections 2, 3, 5, 6, 7 and the audit table).

Tests (PC, Windows, 09.12; no runner):

- Fail-before: the 12 new backend tests against the unchanged service of 1dfd2524d - 9 failed for the reason each fix names
  (`KeyError: 'before_host'`; the API view still `license_set: true` after the move to another origin; `httpx.DecodingError`
  escaping `tick`; the pre-signed address in `feed.json`; `sequence {'stable': 50}` kept; no `INDEX_DEADLINE_S`; a `size_mismatch`
  remembered; `license_last4` of an 8- and a 15-character license), 3 passed as guards (a new license in the same request, a path change on the same origin, the 16-character
  case). `tests/unit-wiskey-feed-2600.spec.ts` against the base `src/` - fails (`does not provide an export named 'licenseNote'`).
- Pass-after (`SW_WIRE_STRICT=1`): `tests/test_wiskey_feed_2600.py` + `tests/test_wiskey_pkg_2590.py` - 115 passed. With the guards
  of the first run (`test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_drift_2550`, `test_body_limit`,
  `test_error_contract_inventory_2490`, `test_i18n_errors_en_2520`, `test_request_strict_f123_2520`, `test_mfa_stepup_gates_2490`,
  `test_routers_table_2440`, `test_secfix_restore_settings_2520`, `test_shutdown_safely`, `test_wiskey_station_encryption`) - 258 tests,
  257 passed, 1 failed: `test_mfa_stepup_gates_2490::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed` naming
  `PUT /home/shades/{entity_id}/favourites` and `PUT /infra/temperature/settings`, the same base failure recorded above (not this row).
- Frontend: `tsc --noEmit -p tsconfig.json` OK, `npm run typecheck` OK, eslint on the changed files OK, `npm run lint` (eslint `src`) OK; unit specs
  (`playwright.unit.config.ts`, `--workers=1`) every `unit-*wiskey*` and `unit-*i18n*` spec - 384 passed.

NOT_RUN: the full backend suite, the other unit specs, the build and bundle gates, the evidence specs.
