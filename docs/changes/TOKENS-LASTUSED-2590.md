# TOKENS-LASTUSED-2590 - "last used" + a masked address for every kind of key Arx issues

Branch `pilot/TOKENS-LASTUSED-2590`, cut from `origin/release/2580-train` at `299bda15a`. Owner plan
`private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md` item 4 (wave A, 2.59); owner answer 4a: addresses stay MASKED as today
(no full address, not even for an administrator). No lab, Home Assistant, NVR, go2rtc or WisKey contact; fakes and mocks only.

## 1. Inventory: the keys Arx issues and what they showed before

| Key kind | Table | "Last used" before | Address before | Now |
|---|---|---|---|---|
| Home Assistant tokens seen on the bearer path (read-only in Arx) | `remote_token_uses` | yes (`arx_last_seen_at`) | masked (`last_address`) | unchanged; the list's address span gets the same hint / marker as the others |
| Remote sign-in sessions | `auth_local_sessions`, `app_web_sessions`, in-memory HA sessions | yes | masked (`ip_masked`) | unchanged |
| Phone key (`dk_`, MFA-DEVICEKEY-2490) | `auth_device_keys` | yes | none | masked `last_used_addr` |
| Passkey (`pk_`, USR2 phase 4 / MFA-PASSKEYS-2490) | `auth_webauthn_credentials` | yes | none | masked `last_used_addr` |
| Phone app saved sign-in (`arf_` family, APPREFRESH-295) | `app_refresh_families` | yes (at issue / refresh) | none | masked `last_used_addr` |
| Partner token (`ptk_`, PARTNERAPI113-295) | `partner_tokens` | yes | **FULL caller address** stored and answered (`last_used_addr`, not shown in the card) | masked on write, on read and by the migration; shown in the card |

Not included (question for the owner in the report): the presence device tokens (`mobile_devices.last_seen_at`), the calendar
subscription links (`cal_feeds.last_used_at`) and the one-time links (tickets, RFQ, intercom consent, notice board, cast). They are
links or device registrations rather than keys of a person, and none of them stores an address today.

## 2. What changed

* **Migration `0230_key_last_used_addr.sql`** (PROVISIONAL number: the first free one on the 2.58 train; renumber at integration if
  another 2.59 row takes 0230 first - the content does not depend on it). Adds `last_used_addr TEXT` to `auth_device_keys`,
  `auth_webauthn_credentials` and `app_refresh_families`; cuts the partner tokens' stored full IPv4 addresses to their /24 and clears
  anything else (IPv6, odd values). Additive; older code never reads the new columns.
* **Masking, one rule.** What is written is `redact.ip_network` (IPv4 /24, IPv6 /48 - the same function as the sessions list and the
  HA tokens). What is read back goes through the new `redact.stored_network`, which keeps a masked network and cuts a full address
  (or a `/32`) - so no full address leaves the server even from a row an older version wrote. `ha_user_auth.masked_client(request)`
  gives the request's masked address (never raises).
* **Where it is recorded** (no extra writes - the address rides on an update each use already makes):
  * phone key: `device_keys.check(..., address=)` -> the existing `last_used_at` / `sign_count` update; callers: step-up verify
    (`routers/device_keys.py`), the push approval (`routers/push_approval.py`), the sign-in factor (`ha_user_auth`, `local_identity`);
  * passkey: `local_passkeys._check(..., address)` -> the existing conditional sign-count update; callers: the Arx-only second step and
    passwordless sign-in (`local_passkeys`), the HA sign-in factor (`passkey_sign_in.check_answer`), step-up (`user_passkeys`);
  * saved sign-in: `app_refresh.issue(..., address=)` and `refresh(..., address=)` in the issue / rotation transaction;
  * partner token: `UsageMeter.note` masks before anything is kept in memory; `flush` writes it with `COALESCE` (a use without an
    address keeps the last known network). Still written at most every `UsageMeter.FLUSH_S` (30 s) per token.
  A schema before 0230 (a downgrade window) records the use without the address instead of failing.
* **Answers.** `last_used_addr` (masked or null) is a new key of: `DeviceKeyRow` (`GET auth/device-keys`), `Passkey`
  (`GET auth/passkeys` and the passkey answers), `TokenRow` (`GET auth/tokens`: set for the saved sign-ins, null for HA rows whose
  address stays `arx_address`), `AppRefreshFamiliesFamily` (the administrator's families list) and the partner token view
  (`GET partners/tokens`, now masked). Generated client types regenerated (`scripts/gen_wire_types.py`). The privacy export of a
  person's own data lists the masked address of their passkeys and phone keys.
* **Screens** (each module keeps its look; the address follows "used ..." in the form the HA tokens already had):
  `sw-access-tokens` (saved sign-ins; the HA "from outside" address span gets the same marker), `sw-device-keys`, `sw-passkeys`
  (inside its `<small>` line, `<bdi>`), `sw-partner-api-card` (token row, `<bdi>`). Every address carries `data-last-used-addr`, is
  bidi-isolated (a network reads left to right in the RTL row) and has the hint "כתובת חלקית (רשת בלבד)" / "Partial address (network
  only)" as its title. No address is shown for a key never used.

## 3. Tests (real results)

Windows 11 PC, Python 3.12 (`.venv`), Node 24.21.0; backend counts from `--junitxml`, one pytest process per step.

- Row (`b95b0404f`, TRAIN-2590-CLEANUP): `tests/test_tokens_lastused_2590.py` + `tests/test_mfa_devicekey_2490.py` - 44 passed, 0 failed.
- Train (RELEASE-2590-TRAIN, after the merge): the same two files 44 passed; `test_migrations.py`, `test_migration_downgrade_check.py`,
  `test_migrations_263_upgrade.py` 35 passed; `scripts/wire_ratchet.py` 897 = baseline; `gen_wire_types.py --check` exit 0;
  `npm run typecheck` / `npm run lint` green. ruff F on this row's new test file: 8x F811 (pytest fixtures imported and used as
  parameters) + 1x F401 (`TestClient` unused) - outside the gate's blocking lane, not fixed.

NOT_RUN (Playwright with the preview server / runner): `evidence-tokens-lastused-2590.spec.ts`; pixel baselines for the masked address
line in the four key lists (none committed).

Migration number: `0230` is provisional. At TRAIN-2590-CLEANUP no `0230_*` exists on `origin/pilot/PROVISION-V2-2590` or
`origin/pilot/CAMWALL-SCALE-2590` (see `docs/changes/RELEASE-2590-TRAIN.md`); re-check at the re-merge onto 2.58.2.

## 4. Limits, rollback

* The phone app's saved sign-in is "used" when it is issued or refreshed (as its `last_used_at` already was), not on every request
  with its short access token.
* The partner card's address shows the network the token was last used from, not where the partner is allowed from
  (`source_cidrs`, unchanged).
* Rollback: revert the branch; the three new columns stay unread. The partner addresses the migration masked are not restored (by
  design - a full address should never have been kept).
