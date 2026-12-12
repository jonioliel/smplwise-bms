# WISKEY-PKG-2590 - Arx distributes and installs WisKey from signed packages

Branch `pilot/WISKEY-PKG-2590`, from `origin/release/2580-train` @ 299bda15a. Contract: `docs/wiskey/PACKAGE_CONTRACT_v1.md`
(copied unchanged from the planning folder; it carries no secret).

Arx becomes the only channel that distributes and installs the WisKey Home Assistant integration (`hikvision_intercom`). A package is a
deterministic zip with `wiskey-package.json` (manifest), `wiskey-package.sig` (ed25519 over the exact manifest bytes) and
`custom_components/hikvision_intercom/**`. Arx verifies it against a key pinned in this repository, stores it, installs it atomically
with a backup, rolls back, and never restarts Home Assistant.

No WisKey code, package or private key is in the repository. Every test builds a tiny fake integration and an ed25519 key at test time.
The pinned keys file pins one key, `wiskey-2026-12` (public ed25519 key only, from WisKey's handoff kit, owner-approved 08.12,
commit `fa1c94836`); the tests assert that exactly this key is pinned. The private key never leaves WisKey.

## What changed

### Verifier core - `smplwise_vms/backend/smplwise/services/wiskey_package_verify.py` (new)

Standalone (stdlib + `cryptography`, no package-relative import), shared by the service and the command-line tool. `verify(zip, keys=...,
site_is_lab=...)` returns closed finding codes (`level`, `code`, `detail`); a package is accepted only with zero `error` findings.

| Contract | Check (finding code) |
|---|---|
| §2 zip | size cap 40 MiB (`zip_too_large`), unreadable / not a zip (`zip_unreadable`, `zip_invalid`), entry count (`too_many_files`), uncompressed total 120 MiB checked from the central directory AND while reading, so a zip bomb stops at the cap (`too_large_uncompressed`), CRC (`zip_entry_corrupt`), only stored / deflate (`compression_unsupported`), no encryption (`encrypted_entry`) |
| §2 paths | absolute, drive letter, `..`, backslash (read from the raw entry name), control characters, empty segments (`path_unsafe`); duplicates (`duplicate_path`); directory entries (`directory_entry`); symlinks and non-regular files from the Unix mode (`symlink`, `not_regular_file`); anything outside the three allowed roots (`path_not_allowed`); build junk, tests, probes, `private/`, `docs/`, evidence, VCS / editor files, source maps, `.env*`, key and certificate files, logs, nested zips (`forbidden_file`); fixed timestamp / mode / sorted order (`not_deterministic`) |
| §3 manifest | 4 MiB cap, UTF-8 JSON object, every field with its type and format (`manifest_field`), `format == 1`, `domain == hikvision_intercom` (`domain_mismatch`), channel `stable`/`lab`, semver versions, acceptance object with `failed == 0` (`acceptance_failed`), `passed > 0` (`acceptance_empty`) |
| §3 files | list sorted and unique, every listed file present with the exact size and sha256, no unlisted file (`files_not_sorted`, `files_duplicate`, `file_missing`, `file_extra`, `size_mismatch`, `hash_mismatch`) |
| §3 component | `manifest.json` of the integration present, its `version` equals the package version (`version_mismatch`), its `requirements` equal the package's (`requirements_mismatch`) |
| §4 signature | `.sig` present, base64 of 64 bytes, key looked up by `key_id` in the PINNED keys only (`unknown_key_id`), ed25519 over the exact manifest bytes (`signature_bad`) |
| §5 channel | `lab` package refused at a customer site (`lab_package_at_customer_site`) |
| §5 lab-only files | a `stable` package that carries `akuvox_lab_service.py`, `client/akuvox_lab.py` or `tools/akuvox_lab_write.py` is refused (`lab_file_in_stable_package`, detail = the path). Matched by path suffix below `custom_components/hikvision_intercom/` on whole segments (`x/client/akuvox_lab.py` matches, `my_akuvox_lab_service.py` does not), over the zip entries and the manifest's files list. Arx's promise to WisKey, 08.12 (`LAB_ONLY_FILES`, `is_lab_only_file`). A `lab` package may carry them (and is refused at a customer site anyway). The tool, the upload and the install all run this one verifier. Texts: `f_lab_file_in_stable_package` in the Hebrew catalogue and the English pack |
| §2 secrets | text files scanned for private keys, private IPv4 and MAC addresses (`secret_pattern`) |

`extract_component()` writes only the listed files (exclusive create) and re-checks size and sha256 while writing.
`build_package()` is the deterministic builder used by the example tool and the tests.

### Service - `smplwise_vms/backend/smplwise/services/wiskey_package.py` (new)

- Sources: the add-on's bundled folder (`/app/vendor/wiskey/`, from `smplwise_vms/vendor/wiskey/`, git-ignored except its README) and
  an administrator's upload (streamed to disk in chunks, stopped at the cap). (Superseded by WISKEY-BUNDLE-2631, owner decision 11.12:
  the bundled source is now the tracked slot `smplwise_vms/wiskey_bundled/` -> `/app/wiskey_bundled/`; see that change note.)
- Arx-side minimums on top of the verifier: `arx_min` against the running Arx version, `bridge_min` against the bridge in this add-on,
  `ha_min` against the known Home Assistant version (finding codes `arx_too_old`, `bridge_too_old`, `ha_too_old`).
- Store: `<data>/wiskey/packages/<version>/` (zip + manifest + summary), the newest 3 by version kept, the installed one never pruned.
  The same version with different bytes is refused (`version_conflict`): a fix is a new version.
- Install into `<HA config>/custom_components/hikvision_intercom`: the package is extracted (and re-hashed) into a hidden staging folder
  in the same `custom_components` directory first; only then the current folder is copied to
  `<data>/wiskey/backups/<old-version>-<utc>/` (newest 3 kept) and the folders are swapped by rename. A failure while extracting leaves
  the installed folder untouched and makes no backup; a failure in the swap puts the old folder back and removes the new backup.
- Downgrade refused unless the request explicitly allows it AND the installed package's `rollback_safe_to` permits the target
  (`downgrade_refused`, `downgrade_not_safe`). A folder whose version cannot be read, or that is not a plain folder, is never replaced.
- Rollback restores the newest backup the same way (current folder kept as a backup unless it is an unmodified stored package).
- Installed version from the installed `manifest.json`; integrity (`match`, `modified`, `replaced`, `unknown`, `not_installed`) from the
  per-file sha256 recorded at install.
- Never restarts Home Assistant: `restart_needed` stays on until an administrator confirms the restart (`POST .../restart-done`).
- New setting `wiskey.package.lab_site` (default off = customer site); kept by settings backup / restore.

### API - `smplwise_vms/backend/smplwise/routers/wiskey_package.py` (new), wire models `smplwise/wire/wiskey_package.py`

| Route | Audit action |
|---|---|
| `GET /api/v1/wiskey/package` | (read) |
| `POST /api/v1/wiskey/package/upload` (multipart `file`, body limit = 40 MiB + multipart slack) | `wiskey.package.uploaded` |
| `POST /api/v1/wiskey/package/install` `{version, allow_downgrade?}` | `wiskey.package.installed` |
| `POST /api/v1/wiskey/package/rollback` | `wiskey.package.rolled_back` |
| `PUT /api/v1/wiskey/package/site` `{lab}` | `settings.changed` (key, before, after) |
| `POST /api/v1/wiskey/package/restart-done` | `wiskey.package.restart_acknowledged` |

All routes: system administrator (`require_system_admin`: `system.configure` + system admin; the step-up gate applies to the write
routes as everywhere). Every write is audited, allowed and refused (refusals with `reason=<code>` and the finding codes). Refusals use
the error envelope with closed codes and Hebrew text (English in `error_text_en.json`); findings go in `details.findings`. Every route
answers a modelled wire view: the wire ratchet does not go up.

### Screen - Settings > Security > WisKey, card "גרסת WisKey"

`frontend/src/screens/system-security-wiskey-package.ts` (new), mounted under the managed-install card of `system-security-wiskey.ts`.
Installed version and integrity, origin, site type; the restart notice ("נדרשת הפעלה מחדש של תשתית המערכת" - no platform name on the
face) with "הפעלתי מחדש"; the available packages (version, channel, build and acceptance dates, acceptance counts, Hebrew changelog,
refusal reason); upload; install with a confirmation dialog; an older version only with an explicit approval box; rollback with a
confirmation; the verifier findings of a refused package. Hebrew catalogue in `frontend/src/i18n/wiskey-package.ts`; the English text is
in the language pack `frontend/src/i18n/lang/en/i18n/wiskey-package.ts` (moved by `node scripts/i18n-split-langs.mjs`, train commit
`4a3fed28a`, picked into this row; `src/i18n/lang/en.ts` regenerated). A non-administrator (403) does not see the card. The module look
is kept. Design debt: no px literal in the card's styles (sizes on the `--sw-s-*` tokens, hairlines `thin`, the phone width
`47.9375em`), and the "install an older version" approval is the shared switch (`sw-toggle size="sm" in-label`), not a hand-made check
box (TRAIN-2590-CLEANUP: the 2.59 train's design-debt ratchet went up by 56 px literals and 1 hand switch on this file; now 0 / 0).

### Tools

- `scripts/wiskey_pkg_verify.py <zip> --pubkey <pem-file | base64> [--site lab|customer]` - the same verifier, prints every finding,
  last line `OK` (exit 0) or `REFUSED` (exit 1). Refuses a private key given as `--pubkey`.
- `scripts/wiskey_pkg_build_example.py` - builds a deterministic sample package from a folder (`--new-key` makes a throwaway key);
  refuses to write keys or packages inside the repository.

### Guards

- `hikvision_intercom.akuvox_lab_test` is never called (Arx's promise to WisKey, 08.12). The add-on's one generic "service by name" path,
  `ha_client.call_service`, refuses every name in `ha_client.DENIED_SERVICES` (this one; case and spaces ignored) with 403
  `service_denied` ("השירות חסום ואינו נקרא מהמערכת." / English in `error_text_en.json`) before any request leaves. The bridge was not
  changed (no version bump, no restart): its service paths are allow-lists - `execute` (`ALLOWED_SERVICES`) and the automation
  builder (`config_policy.classify_service`) - and neither admits the name; a test holds both, and that no bridge source names it.

- `.gitignore`: `smplwise_vms/vendor/wiskey/*` (README kept). `scripts/release_check.py`: a release fails if anything under
  `smplwise_vms/vendor/` other than the README is tracked. `Dockerfile`: `COPY vendor/ /app/vendor/`. (Superseded by
  WISKEY-BUNDLE-2631: the vendor folder is retired; the release check verifies the bundle slot instead.)
- Pinned keys: `smplwise_vms/backend/smplwise/services/wiskey_package_keys.json` - one row, `key_id` `wiskey-2026-12` (public key,
  its PEM sha256, `pinned_at` 2026-12-08, `approved_by` owner). A further key or a revocation is a reviewed commit.

## Tests

Run so far (real):

- PC, after the lab-only file rule and the denied service (WisKey promise, 08.12): `tests/test_wiskey_pkg_2590.py` - 70 passed
  (54 + 16 new: the three lab-only files and three nested suffixes refused in a stable package and allowed in a lab one; six similar names
  accepted; the suffix rule; the verify tool REFUSED and the service upload refused with `lab_file_in_stable_package`; the Hebrew / English
  texts; `call_service` refuses `hikvision_intercom.akuvox_lab_test` with no request sent, and the bridge allow-lists refuse it).

- PC (Windows, one file): `tests/test_wiskey_pkg_2590.py` - 54 passed. Covers good install; zip-slip, symlink, absolute path, backslash,
  extra / missing file, bad hash, bad size, bad signature, unknown key_id, wrong domain, version mismatch, requirements mismatch,
  oversize zip and zip bomb, lab package at a customer site, failed acceptance, downgrade refused / refused-not-safe / allowed, atomic
  install with a failure half-way (extract) and in the swap, rollback, keep-3 pruning, bundled source, no HA mapping, builder
  determinism, the verify tool OK / REFUSED, the build tool's repository guard, the standalone import of the core, API flow with audit
  rows, non-administrator 403 with denied audit rows, upload size cap.
- Runner: `ruff check` (rule set F) on all new Python files - all checks passed.

NOT_RUN (queued on the runner behind the 2.58 release gate, which holds every test slot; they start by themselves):

- `~/work/p2590_wp_be.sh` -> `~/work/p2590_wp_results/` : fail-before of the new test file on the base 299bda15a (expected: collection
  error, the module does not exist there), then 3 shards: wire / ratchet / body limit / step-up / audit / error contract / i18n (A),
  release check / build guards / backup / bridge install / wire routers (B), every other `test_wiskey_*` file (C).
- `~/work/p2590_wp_fe.sh` -> `~/work/p2590_wp_fe_out/` : i18n split (already done, `4a3fed28a`; the step must find nothing to move), api_inventory,
  gen_wire_types --check, tsc, typecheck, eslint, lazy-tags, unused-exports, api-client-check, build, i18n / wire / WisKey unit specs,
  `evidence-wiskey-package-2590.spec.ts` desktop + phone with compare shots (light + dark, before + after), and the neighbouring
  `evidence-wiskey-managed-2382` / `evidence-switchui-295`.
- The compare page (needs the shots from the frontend job).

## Not done / open

- Restart detection is manual (administrator confirms); Arx never contacts Home Assistant for it.
- The existing managed-install path (`wiskey_managed_install`) and the owner's manual-upgrade marker are unchanged; both can still write
  the same folder. Retiring them in favour of packages is an open question.
- Only packages signed with `wiskey-2026-12` are accepted; rotating the key needs a new reviewed row in `wiskey_package_keys.json`.
