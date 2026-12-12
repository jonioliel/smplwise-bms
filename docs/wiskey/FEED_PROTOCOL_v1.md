# WisKey updates source - feed protocol v1 (Arx downloads WisKey packages by itself) - 2026-12-08

Status: DRAFT for 2.60 (row WISKEY-FEED-2600). Set by Arx (the lead). Binding once the owner has chosen where the source is hosted and
how license keys are issued (docs/changes/WISKEY-FEED-2600.md, "Owner decisions"). Changes only through a new version of this file.

It extends `PACKAGE_CONTRACT_v1.md`; it does not change it. A package that arrives through the source is the same signed package, checked
by the same verifier as a manual upload.

## 1. Principle

- Nobody uploads WisKey files by hand at a customer site, and the WisKey code is never public: the packages sit in OUR private storage,
  and each Arx installation fetches them with a license key of its own site.
- The protocol is storage-agnostic. "The source" is any HTTPS address that answers the two requests below: a static bucket behind a small
  auth proxy, a private release store behind a proxy, or a small service of our own. Arx needs nothing else.
- Arx downloads and stores. Installing stays the administrator's click (backup + rollback, as in 2.59) unless the administrator switches
  automatic installation on at that site (default OFF; then only an upgrade of an installed WisKey, never a first install or a downgrade).

## 2. What Arx sends

Only this, and only to the source's own origin (scheme + host + port of the configured address):

| Header | Value |
|---|---|
| `Authorization` | `Bearer <license key of this site>` |
| `X-Arx-Version` | the running Arx version, e.g. `2.60.0` |
| `X-Arx-Channel` | `stable`, or `lab` at a site marked as the lab |
| `User-Agent` | `smplwise-arx/<Arx version>` |

No body, no query string, no cookie, no site name, no address, no hardware data. A package address on another origin (object storage,
a pre-signed URL) gets only the `User-Agent`: the license never leaves the source's origin, also not after a redirect (Arx follows at
most 3 redirects itself, https only, and builds the headers again for every hop).

When the administrator changes the address to another origin, Arx deletes the stored license unless the same change carries a new one,
and forgets the old source's highest sequence, last index and refused packages (section 7).

## 3. The index

`GET <source>/v1/<channel>/index.json` - `<channel>` is `stable` or `lab`. Read with the same deadline as a download (10 minutes per
attempt; past it `feed_unavailable`, retried as a 5xx).

The answer (`200`, at most 1 MiB) is an envelope:

```json
{
  "format": 1,
  "key_id": "wiskey-2026-12",
  "index": "<base64 of the exact index bytes>",
  "signature": "<base64 of the 64-byte ed25519 signature>"
}
```

- The signature is ed25519 over `b"wiskey-feed-index.v1\n" + <index bytes>` (the context line makes an index signature useless as a
  package signature and the other way round).
- `key_id` must be a key PINNED in Arx: `smplwise_vms/backend/smplwise/services/wiskey_package_keys.json`, the SAME file and the same key
  (`wiskey-2026-12`) as the packages. A new or rotated key is a reviewed commit of that file.
- Arx checks the signature BEFORE it reads anything inside the index.

The index bytes are a JSON object with exactly these fields:

```json
{
  "format": 1,
  "kind": "wiskey-feed-index",
  "channel": "stable",
  "sequence": 17,
  "generated_at": "2026-12-08T10:00:00Z",
  "expires_at": "2026-12-22T10:00:00Z",
  "key_id": "wiskey-2026-12",
  "packages": [
    {
      "version": "2.0.1",
      "channel": "stable",
      "sha256": "<64 lowercase hex of the zip>",
      "size": 4400000,
      "url": "wiskey-ha-2.0.1.zip",
      "min_arx": "2.60.0",
      "rollback_safe_to": "2.0.0"
    }
  ]
}
```

| Field | Rule (a breach refuses the whole index) |
|---|---|
| `format`, `kind` | `1`, `"wiskey-feed-index"` |
| `channel` | equals the channel Arx asked for (`index_wrong_channel`) |
| `sequence` | whole number >= 0; never lower than the last index Arx accepted on that channel (`index_replayed`: an old index replayed to hide a fix). Raise it with every publication |
| `generated_at`, `expires_at` | `YYYY-MM-DDTHH:MM:SSZ`; `expires_at` in the future (`index_expired`). Re-sign at least weekly; suggested lifetime 14 days |
| `key_id` | equals the envelope's |
| `packages` | at most 50 rows; versions unique |
| `version` | semantic version, the package's `version` |
| `channel` | `stable` or `lab`, the package's `channel` (a `stable` index should list only `stable` packages, a `lab` index may list both; Arx never requests a `lab` package at a customer site) |
| `sha256`, `size` | of the zip file, exactly |
| `url` | a relative path under `<source>/v1/<channel>/` (letters, digits, `._~-`, `/`; no `..`, no query) or an absolute `https://` address (it may carry a query, e.g. a pre-signed URL) |
| `min_arx` | the package's `arx_min` |
| `rollback_safe_to` | the package's `rollback_safe_to` (`""` or a semantic version) |

The reference signer is `services/wiskey_feed.py`: `index_bytes_of(index)` (canonical bytes; any bytes verify) and
`sign_index(private_key, index_bytes, key_id)` (the envelope). The private key stays with WisKey's publisher.

## 4. What Arx does with the index

For every row, in this order: the installed version -> `installed`; already stored with the same sha256 -> `downloaded` (another
sha256 -> `conflict`); not newer than the installed version or the newest stored package -> `older`; a `lab` package at a customer site
-> `wrong_channel`; `size` above the contract's 40 MiB -> `too_large`; `min_arx` above the running Arx -> `needs_newer_arx`; a sha256
Arx refused before -> `rejected`; otherwise `available`.

With automatic download on (the default), Arx downloads the NEWEST `available` row - one package per check. With it off, the row is
shown with a download button. `too_large` and `wrong_channel` rows are audited once as refused and never requested.

## 5. The download

`GET <package url>` - headers as in section 2.

- Streamed to disk in 1 MiB chunks. Refused as soon as more bytes arrive than the signed `size`, or when a `Content-Length` above it
  is announced (`size_mismatch`). A deadline of 10 minutes per attempt; connect timeout 10 s, read timeout 30 s.
- After the last byte: the size and the sha256 must equal the signed row (`size_mismatch`, `hash_mismatch`).
- Then the SAME verifier as a manual upload (`PACKAGE_CONTRACT_v1.md` sections 2-5 + the Arx minimums), plus: the manifest's `version`,
  `channel`, `arx_min` and `rollback_safe_to` equal the signed row (`index_mismatch`). Any finding refuses the package
  (`package_refused`, the findings kept with the result).
- Accepted: stored in the package store (`<data>/wiskey/packages/<version>/`, source `feed`) and listed on the WisKey version screen as
  "downloaded, ready to install". The downloaded file is removed in every case.
- A package refused for its content (`hash_mismatch`, `package_refused`, `version_conflict`) is remembered by sha256 and not downloaded
  again by the schedule; the administrator's explicit download tries it again. A fix is a new version (contract section 5). A
  `size_mismatch` is not remembered (a proxy that closed the download early must not block that version): the next check tries again.

## 6. Answers and failures

| Answer | Code | Retries | Next scheduled check |
|---|---|---|---|
| `200` + valid signed index | `up_to_date`, `available`, `downloaded`, `installed` | - | after the interval (default 12 h) |
| `401` | `license_invalid` (license unknown, expired or revoked) | none | after the interval |
| `403` | `license_forbidden` (license valid, not for this channel / site) | none | after the interval |
| `404` on the index | `channel_not_found` | none | after the interval |
| `404` on a package | `package_missing` | none | after the interval |
| `429`, `5xx` | `feed_unavailable` (`download_failed` for a package) | 3 attempts, waits 2 s and 8 s | in 1 h (or the interval, when shorter) |
| no connection, DNS, TLS, timeout, cut stream | `feed_offline` (`download_failed` / `feed_offline` for a package) | 3 attempts, waits 2 s and 8 s | in 1 h (or the interval, when shorter) |
| other status, or an answer that cannot be read (a bad content encoding, a bad redirect address) | `feed_bad_answer` | none | after the interval |
| redirect to non-https, or more than 3, or a redirect target the address guard refuses on its syntax or port (longer than 8192 characters, a host name that is not letters, digits and hyphens, a port outside 1-65535) (FEED-SSRF-FIX-2600) | `redirect_refused` (`entry_url_invalid` when it is the package address itself) | none | after the interval |
| the source, a redirect or a package address names (or resolves to) a private, loopback, link-local, multicast, reserved or documentation address, or this installation's own host (FEED-SSRF-NAVFIT-2600) | `feed_url_refused` (nothing is requested) | none | after the interval |
| envelope / index not as section 3 | `index_invalid`, `index_too_large`, `index_unknown_key`, `index_signature_bad`, `index_wrong_channel`, `index_expired`, `index_replayed` | none | after the interval |

On every failure nothing that is stored or installed changes, and the screen shows the code in Hebrew with its time. TLS is the
system's normal certificate check (no certificate pinning, no "insecure" switch). The address guard (services/partner/ssrf.py, the
partner webhook's) runs when the address is saved and again on every hop of every fetch; the socket goes only to the address the
transport has just resolved and checked itself (DNS-rebinding pin; TLS SNI, the certificate and Host stay the name); proxy
variables are not read. The response body of an error is never read into a log.

FEED-SSRF-FIX-2600: the pin tries every resolved address in the resolver's order (all of them checked; one refused answer refuses the
name) within the 10 s connect timeout, so a dual-stack source with a broken IPv6 route or a CDN with one dead address still
connects. Each name lookup is bounded (10 s, or what is left of the connect timeout). A `#fragment` in a `Location` is dropped. Host
names follow the guard's rules: letters, digits and hyphens per label (an underscore, as in some legacy object-storage bucket
names, is refused; use the bucket's path-style address). A saved source address is at most 512 characters, a package address in the
index at most 2048, a redirect target at most 8192 (a pre-signed object-storage query).

## 7. Settings (per installation, system administrator)

| Setting | Key | Default |
|---|---|---|
| Source address (https only, no user, query or fragment; resolved when saved: a name or address the partner webhook's guard refuses is `feed_url_refused`, a name that does not resolve is `feed_url_unresolved`, both 422) | `wiskey.package.feed.url` | empty (off) |
| License key (write-only; sealed with the installation key; shown as "set, ending in 1234", the last 4 only for a key of 16 or more characters; deleted when the address moves to another origin without a new key) | `wiskey.package.feed.license` | empty |
| Channel | `wiskey.package.feed.channel` | `stable` (`lab` only at a site marked as the lab; a customer site always reads `stable`) |
| Check interval, hours (0 = off, max 168) | `wiskey.package.feed.interval_h` | 12 |
| Automatic download | `wiskey.package.feed.auto_download` | on |
| Automatic installation | `wiskey.package.feed.auto_install` | OFF |

The keys are kept by the settings backup (`wiskey.package.` prefix): never exported, never restored from an archive.

## 8. Audit

| Action | When |
|---|---|
| `wiskey.feed.checked` | every check (allowed = the signed index was accepted; denied with `reason` = the code) |
| `wiskey.feed.downloaded` | a package was downloaded, verified and stored (version, sha256, size, channel, trigger) |
| `wiskey.feed.rejected` | a package was refused (reason = the code; the verifier's finding codes) |
| `wiskey.feed.auto_installed` | an automatic installation (allowed / denied) |
| `settings.changed` | one row per changed key; the license as `set` / `unset`, never its value (`reason: origin_changed` when an address change deleted it); the address with `before_host` / `after_host` (host names only, no path or query) |

Never in a log line, an audit row, the state file or an answer: the license key (only its last 4 characters on the screen), a
signature, index or package bytes, a package address (the state file keeps the index rows without `url`).

## 9. One-click install (WISKEY-ONECLICK-2630, 2026-12-11)

An addition; nothing above changes. `docs/changes/WISKEY-ONECLICK-2630.md` has the flow and the owner's open decisions.

- The source is "the download service", and the per-site key is a DOWNLOAD key, not a licence. The header stays
  `Authorization: Bearer <key>`; the setting and the wire field keep the name `license`; the screen says "download key".
- "Install the latest" (`POST /api/v1/wiskey/package/feed/install-latest`, system administrator, audited `wiskey.feed.installed`):
  one run reads the index (section 3), takes the newest row that is `available` or `downloaded` and newer than the installed
  version, downloads it when needed (section 5) and installs it through the package install of `PACKAGE_CONTRACT_v1.md` section 6
  (backup, atomic swap, a restart asked for and never done). A first install is allowed here; a downgrade never. Closed outcomes
  besides those of section 6: `no_package` (nothing usable is offered and WisKey is not installed), `needs_newer_arx` (the only newer
  version needs a newer Arx), `install_refused` (the install step refused; the installed version is untouched).
- Automatic installation (section 7, default OFF) installs only a `stable` package, only as an upgrade of an installed WisKey, and
  also a package that was downloaded before the switch was turned on.
- A built-in address (`services/wiskey_feed.DEFAULT_SOURCE_URL`) is used while the administrator has typed none. It is EMPTY until
  the owner has approved and deployed the service. The origin rule of section 2 (the key never follows the address to another
  server) applies to the address in use, built-in or typed.
- The local fake of this service, for tests and a demo: `scripts/wiskey_fake_download_service.py` (loopback only, synthetic).
