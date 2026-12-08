# PROVISION-TEST-CLARITY-2590 - the NVR connection test says why it failed and what to do next

Branch `pilot/PROVISION-TEST-CLARITY-2590` from `origin/release/2580-train` (f5fdc9197). Target: 2.59.

## Why

A real site (the owner's NMC installation, Arx 2.56.0) could not add a Provision-ISR NVR8-16400AN(1U)-V2 (newer firmware than
the 1.4.7 unit the adapter was built on). Read-only diagnosis by the lead on 2026-12-08, from the test answers:

- HTTPS chosen, HTTPS port empty (443), certificate pinning without a pin: the bare TLS handshake failed and the test answered
  only `{"ok": false, "code": "source_unavailable"}` - the screen said "cannot connect". Later fact from the site: the NVR's
  HTTPS IS on at 443 (the owner's browser opens it), so the handshake failed on the TLS itself - most likely an old embedded
  TLS stack that browsers still accept but OpenSSL 3's defaults refuse.
- HTTP: `{"ok": false, "code": "source_forbidden", ..., "warnings": ["vendor_auth_version"]}` - the NVR challenges with the
  vendor's Digest variant (`AuthVersion="1.1"`), refuses our standard Digest answer, and the screen said "wrong username or
  password"; the info warning beside it went unseen. The cure on the device: "API server > Encryption type > Base64" (Basic),
  preferably with HTTPS - which the owner then did.

## What changed

### Backend

- `services/connection_probe.py`: a failed result keeps its `code` (existing clients see the same answer) and gains an additive
  `reason` (`REASONS`), a fixed word, never an address or exception text:
  - `source_unavailable`: `name_not_resolved`, `name_lookup_timeout`, `host_unreachable`, `port_closed`, `https_port_closed`,
    `tls_handshake_failed` (the port answers, not with TLS), `tls_protocol_too_old` (below TLS 1.2), `tls_legacy_renegotiation`
    (no RFC 5746), `tls_weak_crypto` (small DH / RSA key, old ciphers or signatures), `tls_certificate_untrusted`,
    `connect_timeout`;
  - `source_forbidden`: `vendor_auth_unsupported` (401 while the device's challenge carried `AuthVersion` and the adapter did not
    answer with the vendor variant), `credentials_refused` (any other 401), `permission_denied` (403 / device code 4),
    `account_locked` (device code 10).
  - `tls_error`: OpenSSL's fixed reason token of a failed handshake (e.g. `DH_KEY_TOO_SMALL`,
    `UNSAFE_LEGACY_RENEGOTIATION_DISABLED`), only when it is an upper-case identifier.
  - `tls_compat_available` (Provision-ISR): when the default handshake failed for a reason the compatibility level can cure,
    ONE more credential-free handshake at that level is made; on success the result carries the certificate it read.
  - Lockout-safe as before: one credentialed attempt per test (the adapter's 5-minute refusal backoff and the 5 tests / minute
    limit unchanged); a 401 is never retried in a loop (tested: exactly one request with credentials per test).
  - The Hikvision probe sets `credentials_refused` / `permission_denied` / the connect reasons the same way.
- `services/recorders/provision_isr.py`:
  - `TlsHandshakeFailed` (an `OSError`: every existing `except OSError` keeps its behaviour) is raised by `peer_certificate` when
    the TCP connection was accepted but the TLS handshake failed; it carries OpenSSL's token and the reason category.
  - The TLS compatibility level `tls_compat` (new catalogue switch `tls_legacy`, "תאימות TLS למכשיר ישן (רק עם נעיצת תעודה)"):
    security level 1 (1024-bit DH / RSA, SHA-1 MACs) and legacy servers without secure renegotiation
    (`OP_LEGACY_SERVER_CONNECT`); **never below TLS 1.2**. Applied ONLY with HTTPS + certificate pinning + the switch on (the pin
    is the device's identity there and is still checked before any request byte); ignored in verify / trust mode.
- `routers/nvr_connection.py`: a save refused by its test carries `details.reason` and a reason-specific Hebrew sentence with the
  next step (`REASON_MESSAGES`, English in `error_text_en.json`); the audit rows of a test and of a refused save record the
  reason. Turning `tls_legacy` on is a new destination of the stored password (it must be typed again), like a scheme change.
- `wire/recorders.py` `RecorderProbe`: `reason`, `tls_error`, `tls_compat_available` (generated types regenerated).

### Frontend (the NVR connection form, Settings > connections, the setup wizard)

- `components/nvr-connection-test-text.ts` (new, Node-safe): one sentence per reason - cause and next step - the same sentences
  as the server's; the code lines moved here unchanged.
- `nvr-connection-form.ts`:
  - the test line shows the reason's sentence (e.g. "פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP.");
  - the vendor-auth case: a prominent box (`role="alert"`, no close button) with the steps on the device, naming the exact field
    „שרת API > סוג הצפנה” ל־Base64; its old dismissible info line is not shown twice;
  - an old TLS stack: OpenSSL's token as a small LTR line, and when the compatibility handshake worked, the offer "הפעל תאימות
    ונעץ את התעודה" (sets pin mode, the pin and `tls_legacy` together);
  - a refused save shows the reason's sentence;
  - the HTTPS port field's placeholder is 443 (an empty field is visibly the default); `tls_legacy` is hidden over plain HTTP.
- English catalogue entries for every new sentence. The settings module's look is kept (existing note / line styles; one new
  `.alertbox` with the danger tokens).

### Research

`docs/integrations/provision-isr/AUTHVERSION_1_1.md`: the `AuthVersion="1.1"` computation is not publicly documented (searched
2026-12-08); `VendorDigestV11` stays an empty slot; what would be needed to implement it.

## Tests

PC (Windows, Python 3.12, one file at a time):

| Command | Result |
|---|---|
| `pytest tests/test_provision_test_clarity_2590.py` | PASS (exit 0) |
| `pytest tests/test_provision_tls_pin.py` | PASS (exit 0) |
| `pytest tests/test_provision_wiring.py` | PASS (exit 0) |
| `pytest tests/test_cr022_security_review.py` | PASS (exit 0) |
| `ruff check` on the changed backend files | PASS |
| `scripts/gen_wire_types.py` (regenerated `wire-recorders.ts`) | written |

Runner (slot B), 2026-12-08:

Run 1 at 601ed829f (backend + frontend):

| Check | Result |
|---|---|
| New backend test file at the base f5fdc9197 (fail-before) | 33 failed, 2 passed (expected red) |
| New backend test file at head | 35 passed |
| Seven related backend shards | 116, 185, 164, 98, 215 (+1 failed, see below), 62, 449 passed |
| `gen_wire_types.py --check`, wire ratchet, backend error-text i18n, `lint_backend` (ruff F) | all exit 0 |
| `ruff` on the changed files | NOT_RUN on the runner (no `ruff` on its PATH); PASS on the PC; `lint_backend` ruff F found 0 |
| design ratchet | FAILED: px-literal 19 -> 27 in `nvr-connection-form.ts` (fixed in 1e25d1658, see below) |
| tsc (tests), eslint, lazy-tags, unused-exports, i18n split --dry, build | all rc=0 |
| Unit specs (12 files) | 93 passed, 1 failed: this row's own check sliced into the next method's doc comment (fixed in 1e25d1658) |
| Row evidence spec, desktop + tablet + mobile | 18 passed |
| Neighbouring connection evidence + layout specs | 102 passed, 28 skipped |
| Row unit spec at the base (fail-before) | fails: the module does not exist |
| Row evidence spec at the base (fail-before) | 12 failed |

The one backend failure, `test_capmap_295.py::test_the_receiver_source_is_the_one_the_vectors_were_made_from`,
is a provenance hash of `services/ha_bridge.py`. This branch does not touch that file; the file is identical to
the base f5fdc9197, so the failure comes from the base and not from this row.

Run 2 at 52f385e2f (after the two fixes and the dark-theme capture fix): build rc=0, row evidence spec
18 passed, captures after 12 passed and before 12 passed (28 pictures). The design ratchet at 1e25d1658 was run
on the PC: no count above its baseline (px-literal 25510 against 25513).
NOT_RUN at 52f385e2f: the unit specs and eslint (that job was cancelled to free the runner for 2.59).

Compare page (private): `private/planning/provision_clarity_2590_compare_2026-11-28.html`.

Existing assertions adapted (additive key): `test_nvr_connection.py` (401 answer now carries `reason: credentials_refused`),
`test_cr022_security_review.py` (unresolved name now carries `reason: name_not_resolved`).

## Known limits

- `vendor_auth_unsupported` needs the device's challenge: with "שיטת אימות" forced to Digest in the form, the challenge is not
  read and a refusal shows as `credentials_refused`.
- The compatibility level keeps TLS 1.2 as the floor and security level 1: a device that only speaks TLS 1.0 / 1.1, or needs
  SHA-1 handshake signatures (OpenSSL 3 refuses them at level 1), still fails with `tls_protocol_too_old` / `tls_weak_crypto`
  (open question to the owner).
- Legacy renegotiation could not be reproduced with a local server (Python cannot serve without RFC 5746); it is covered by the
  token mapping test only. The DH-too-small path is tested end to end with a local TLS 1.2 server.
- The `tls_legacy` field label (like the other catalogue labels) has no English yet.

## Rollback

Revert the branch's commits. The wire change is additive; stored connections are unchanged (`tls_legacy` absent = off).
