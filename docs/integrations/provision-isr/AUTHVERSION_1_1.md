# Provision-ISR `AuthVersion="1.1"` Digest - research note

Task: PROVISION-TEST-CLARITY-2590 (2026-12-08). Status: **not implemented - the computation is not publicly documented.**
The slot `VendorDigestV11` in `smplwise_vms/backend/smplwise/services/recorders/provision_isr_auth.py` stays empty
(`IMPLEMENTED = False`); selecting it still fails locally before any request.

## What the devices send

Two units have shown the challenge, both on the HTTP API port, both read without credentials:

| Where | Device | Challenge |
|---|---|---|
| Lab NVR, 2026-10-04 (CR-025 section 6.1) | Provision-ISR NVR, firmware 1.4.7 | `Digest realm="Web Service", qop="auth", stale="TRUE", AuthVersion="1.1"` (fresh 32-char nonce per request, no `algorithm` = MD5, `Connection: close`) |
| NMC site, 2026-12-08 (this task, read-only test answers) | NVR8-16400AN(1U)-V2, newer firmware | same parameter; the standard Digest answer was refused (`source_forbidden`, warning `vendor_auth_version`) |

On the lab unit two hand-built standard Digest answers (RFC 2617, MD5, `qop=auth`, uri with and without the leading slash)
from correct credentials were refused (CR-025 section 6.1). After the owner set the device's API server encryption type to
Base64 (= HTTP Basic) and enabled HTTPS, the first Basic attempt succeeded (section 6.2). The owner did the same on the NMC
NVR on 2026-12-08 ("API server > Encryption type > Base64").

## What public sources say (searched 2026-12-08)

- No public page, SDK, forum post or vendor document found that mentions a Digest parameter named `AuthVersion`, for
  Provision-ISR or for its ODM platform. Searches covered the literal challenge string, `AuthVersion` with Digest / NVR /
  `WWW-Authenticate`, the ODM's HTTP API, and Home Assistant / GitHub integrations of these recorders.
- The vendor's HTTP API guides in this repository (v1, and the v2 tables for newer firmware) document Basic and a standard
  Digest only; `AuthVersion` appears in none of them (CR-025 section 6.1). The guide's own Digest example cannot be reproduced
  from its stated password with any standard combination, so it proves nothing about a variant.
- A third-party "HTTP API 3.26" PDF for NVR / DVR / IP cameras of the same product family exists on a reseller CDN; it could
  not be read here (over the fetch size limit) and its origin is unverified. Not used.
- RFC 7616 (Digest, SHA-256 / SHA-512-256, `userhash`) defines no `AuthVersion` parameter; the value is a vendor extension.
- Other NVR vendors' "digest" APIs (for example a token API whose digest uses `GET` for A2 regardless of the request) show
  that vendor variants of A1 / A2 exist, but they are other vendors' documented schemes, not evidence for this one.
- The device's own web client does NOT use HTTP Digest (its login script uses a nonce / token / session exchange with
  SHA-512 of the password, CR-025 section 6.1), so a working web login says nothing about the API's Digest.

Conclusion: the computation of the `AuthVersion="1.1"` response is not publicly documented. Per the task rule, nothing is
implemented without a published vector; no guessed variant is shipped and no device is probed to "try" variants (every
refused attempt counts toward the device's account lockout).

## What would be needed to implement it

1. A source of truth, one of:
   - the vendor's (or the ODM's) API document for the firmware that sends `AuthVersion="1.1"` - requested through the
     distributor;
   - a client that is known to work with this scheme (the vendor's own NVR-management or mobile app / SDK) - reading its
     published code or documentation, not reverse engineering a licensed binary;
   - the device's own web client script, read-only, IF it turns out to call the API with this scheme (on the lab unit it did
     not). Needs the owner's task-specific approval, since it means fetching files from the device.
2. At least one published (or owner-approved, recorded) vector: username, password, realm, nonce, cnonce, nc, method, uri,
   qop and the expected `response`. The test then checks `VendorDigestV11.response()` against it offline.
3. One live confirmation on a device, with the owner's approval and the existing lockout rule (one attempt, then the
   5-minute backoff `REFUSED_BACKOFF_S`).

The flow around the slot (challenge parsing, `nc`, `cnonce`, echoing `AuthVersion`, `opaque`) is already implemented and
tested with a stand-in (`test_vendor_slot_flow_with_a_stand_in`); only `response()` is missing.

## What the product does meanwhile (this task)

- The connection test answers `code: "source_forbidden"` (unchanged) plus `reason: "vendor_auth_unsupported"` when the device
  challenged with `AuthVersion` and refused our standard Digest answer. Exactly one credentialed attempt per test (no 401 loop;
  the adapter's backoff and the 5 tests / minute limit apply).
- The form shows a prominent, non-dismissible box: in the NVR's web interface change "API server > Encryption type" to Base64
  (Basic), preferably enable HTTPS (with certificate pinning here), then test again.

## Sources

- RFC 7616, HTTP Digest Access Authentication: https://datatracker.ietf.org/doc/html/rfc7616
- RFC 2617: https://www.rfc-editor.org/rfc/rfc2617.txt
- TP-Link VIGI NVR OpenAPI (another vendor's digest variant, for contrast only): https://www.tp-link.com/fr/support/faq/4797/
- In this repository: `docs/changes/CR-025-PROVISION-ISR.md` sections 6.1 and 6.2; `docs/integrations/provision-isr/API_STUDY.md`.
