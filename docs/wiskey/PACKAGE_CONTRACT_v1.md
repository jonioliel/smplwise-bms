# WisKey package contract v1 (Arx is the only distribution channel) - 2026-12-08

Status: BINDING from 2026-12-08. Set by Arx (the lead), approved by the owner. Changes only through a new version of this file.

## 1. Principle

- WisKey (`hikvision_intercom`) is distributed and installed ONLY through Arx. No HACS, no public GitHub release, no manual copy at
  customer sites, no self-update inside the integration.
- Every WisKey version that may reach any Home Assistant (lab included) is delivered to Arx as ONE signed package, built by a
  reproducible tool, checked with the Arx verifier before delivery.
- Arx verifies, stores, and installs the package into Home Assistant's `custom_components/` (with backup and rollback). Arx decides
  which WisKey version ships with which Arx release.

## 2. The package

File name: `wiskey-ha-<version>.zip` (version exactly as in the integration's `manifest.json`, e.g. `2.0.1-rc.12`).

Zip content, nothing else:

```
wiskey-package.json          the package manifest (section 3)
wiskey-package.sig           ed25519 signature over the exact bytes of wiskey-package.json, base64, one line
custom_components/hikvision_intercom/...   the integration, as Home Assistant loads it
```

Rules:
- Only regular files. No symlinks, no absolute paths, no `..`, no empty directories, no `__pycache__`, `*.pyc`, `.DS_Store`, tests,
  probes, `private/`, `docs/`, evidence, source maps, `.env` or any secret, IP address, serial number, MAC address or password.
- Deterministic build: entries sorted by path, fixed timestamp 1980-01-01 00:00:00, fixed permissions, deflate. Two builds of the same
  git commit give the same sha256.
- Size limit: 40 MB compressed, 120 MB uncompressed, 5,000 files.
- The domain stays `hikvision_intercom` (existing config entries depend on it), also when other manufacturers are added.

## 3. `wiskey-package.json`

```json
{
  "format": 1,
  "domain": "hikvision_intercom",
  "version": "2.0.1-rc.12",
  "channel": "lab",
  "git_sha": "<40 hex>",
  "git_tag": "v2.0.1-rc.12",
  "built_at": "2026-12-08T10:00:00Z",
  "ha_min": "2026.11.0",
  "ha_tested": ["2026.11.1", "2026.12.0"],
  "arx_min": "2.58.0",
  "bridge_min": "0.10.11",
  "requirements": ["defusedxml==0.7.1", "httpx==0.28.1", "cryptography==48.0.1"],
  "rollback_safe_to": "2.0.1-rc.10",
  "migrations": "none | short English description of any stored-data migration",
  "changelog": { "he": "...", "en": "..." },
  "acceptance": { "suite": "<name>", "passed": 0, "failed": 0, "not_run": 0, "report_sha256": "<hex>" },
  "key_id": "wiskey-2026-12",
  "files": [ { "path": "custom_components/hikvision_intercom/__init__.py", "sha256": "<hex>", "size": 1234 } ]
}
```

- `channel`: `lab` (rc builds, lab only) or `stable` (may go to customers). Arx refuses a `lab` package at a customer site.
- `version` must equal `custom_components/hikvision_intercom/manifest.json` `version`; `requirements` must equal its `requirements`.
- `files` lists every file under `custom_components/` with its sha256 and size; nothing more, nothing less.
- `rollback_safe_to`: the oldest version Arx may roll back to without data loss (empty string when a migration forbids rollback).
- `acceptance`: the real numbers of WisKey's acceptance run on this exact commit. `failed` > 0 or a hidden NOT_RUN is a refused package.

## 4. Signature and keys

- WisKey creates ONE ed25519 key pair for package signing. The private key never leaves WisKey's machines, never enters any git
  repository, chat, log or document.
- WisKey sends the PUBLIC key once (PEM or raw base64) with its `key_id`. Arx pins it in its code.
- Key rotation: a new public key is announced in a file signed by the old key. A lost key is reported at once; Arx then accepts
  nothing until a new key is pinned with the owner's approval.
- Version floor (SEC-2600-LOW): a pinned key may carry an optional `min_version`. Arx then refuses every package signed with that
  key whose version is below it (finding `below_min_version`), so an old signed package cannot be installed again on a site that
  has no WisKey folder yet. Without `min_version` there is no floor. Arx raises the floor by a reviewed commit, with the owner's
  approval, when WisKey reports that older versions must not be installed any more.

## 5. Delivery (every version, rc included)

1. Build with the reproducible tool (`tools/build_arx_package.py` in the WisKey repo).
2. Self-check with the Arx verifier: `py -3.12 C:\cloude\smplwise-wiskey-pkg-2590\scripts\wiskey_pkg_verify.py <zip> --pubkey <pem>`
   (branch `pilot/WISKEY-PKG-2590`; after the Arx release that carries it: `C:\cloude\smplwisebms\scripts\wiskey_pkg_verify.py`).
   Its last line must be `OK`. Arx tells you when the verifier is ready.
3. Put into `C:\cloude\wiskey-releases\<version>\` (local folder on the Windows PC, outside every repository):
   - `wiskey-ha-<version>.zip`
   - `VERIFY.txt` - the verifier output
   - `RELEASE_NOTE_HE.md` - what changed, what Arx must do (new fields, new APIs, contract changes), known issues, NOT_RUN items
   - `ACCEPTANCE.md` - the acceptance report whose sha256 is in the manifest
   Work done on the Mac is delivered to this folder by the Windows side (the Mac cannot write Windows paths).
4. Append one line to `C:\cloude\wiskey-releases\INBOX.md`: `<date time> | <version> | <channel> | <zip sha256> | one-line summary`.
5. Never overwrite a delivered version: a fix is a new version.

## 6. What Arx does

- Verifies (signature, file hashes, paths, sizes, domain, version, channel, requirements, acceptance), stores the package, and installs
  it into Home Assistant with a backup of the previous version and a one-step rollback. Home Assistant needs a restart to load the new
  version; Arx shows that and never restarts Home Assistant without the owner's approval for that site.
- Arx answers each delivery within one working day: accepted / refused with the reason.

## 7. Working rules for WisKey (unchanged)

- No live action on stations, doors, relays or the lab Home Assistant without the owner's explicit approval for that action.
- Never touch go2rtc streams named `smplwise_*`.
- No IP addresses, serial numbers, MAC addresses or passwords in code, tests, logs, packages or reports.
