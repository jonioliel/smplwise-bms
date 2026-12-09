# FEED-SSRF-NAVFIT-2600 - two pre-gate fixes for 2.60

Branch `pilot/FEED-SSRF-NAVFIT-2600`, from `origin/release/2600-all` at `ef32f7039`. Not merged. PC only (the runner was busy
with a WisKey acceptance run and was not used).

## 1. SSRF guard for the WisKey package feed address (lead decision: option b)

The problem: `test_security::test_no_route_fetches_a_caller_supplied_url_and_media_paths_stay_relative` failed on 2.60 because
WISKEY-FEED-2600's `PUT /api/v1/wiskey/package/feed` stores a `url` that the server later fetches. It already had: system
administrator only, https only, no redirects to non-https, a signed index, closed error codes. It did not refuse private, loopback,
link-local, multicast or reserved addresses.

What changed (`smplwise_vms/backend/smplwise/services/wiskey_feed.py`):

- `Guard` reuses the partner webhook's check as it is (`services/partner/ssrf.py`: `parse` + `check`). It does not copy it. The same
  rules apply: refused names (`localhost`, the platform's names, `.local` / `.internal` / `.lan` / ..., single-label names, this
  machine's name, the home system's host and the remote-access host from the settings). EVERY resolved address must be globally
  routable: no private, loopback, link-local or metadata, CGNAT, multicast, reserved, documentation or ULA address, and no IPv4-mapped,
  NAT64, 6to4 or Teredo form that hides one. This machine's addresses and the trusted proxies are refused too. Decimal, octal, hex and
  shortened IPv4 forms are refused as syntax. The feed keeps its own port rule (any port, default 443).
- **When the address is saved**, the new address is resolved and checked before anything is written. A refused name or address gives
  `feed_url_refused` (422). A name that does not resolve gives `feed_url_unresolved` (422). A syntax refusal from the guard gives
  `feed_url_invalid`. An unchanged address is not resolved again, so an interval or license change never depends on DNS. The router
  passes the app settings, so the installation's own hosts and trusted proxies count.
- **On every fetch**, `_open` checks every hop again before a request is built: the index, each redirect and each package address,
  including object storage on another origin. A refused hop gives run code `feed_url_refused` (new in `ERROR_CODES`, not retried,
  nothing requested). A package refused this way is not remembered, so it is downloaded once its address is public again. A name
  that stopped resolving is `feed_offline`, a transient failure retried as before.
- **At connect time** (the DNS-rebinding pin): the real transport is `_PinnedTransport`, httpx's own `HTTPTransport` whose connection
  pool takes its sockets only from `_PinnedBackend`. `_PinnedBackend.connect_tcp` resolves the host once, checks every answer with the
  same guard, and opens the socket to that checked IP, never to the name. Nothing resolves the name again between the check and the
  socket. TLS SNI, the certificate check and Host stay the name. A refused answer raises `feed_url_refused` before any socket opens.
  A unix socket is always refused. The client sets `trust_env=False`, so no proxy variables are read. If an httpx release builds its
  pool differently, the transport fails closed (RuntimeError) instead of silently skipping the pin.
- Texts: Hebrew in the router (`_TEXT`), English in `smplwise/error_text_en.json`. The screen texts are in
  `frontend/src/i18n/wiskey-package.ts` and `lang/en/i18n/wiskey-package.ts`: `code_feed_url_refused`, `code_feed_url_unresolved`
  and `fe_feed_url_refused`.
- `docs/wiskey/FEED_PROTOCOL_v1.md`: the failures table, the settings row and the transport paragraph now describe the guard.

Security test (`tests/test_security.py`): the allowance stays exact (path, field) pairs, the way the partner webhook is accepted.
`("/api/v1/wiskey/package/feed", "url")` is added with a comment that names the guard. The test also proves the feed really goes
through the guard: `wiskey_feed.ssrf` is the partner module, `_PinnedBackend` is the socket layer, and `save_problem` refuses
`https://127.0.0.1/`, `https://[::1]/` and a name that resolves into a refused range (mocked resolver). There is no blanket allowance.

New tests (`tests/test_wiskey_feed_ssrf_2600.py`, synthetic only: mocked `ssrf.RESOLVE`, `httpx.MockTransport` or a fake socket
layer; no real DNS and no socket):

- Refused at save, over the API (422 `feed_url_refused`, Hebrew text, the address never in the audit row, nothing written):
  127.0.0.1, 10/8, 192.168/16, 169.254.169.254, ::1, fc00::/7 (two forms), fe80::/10, IPv4-mapped IPv6 (loopback and 10/8),
  multicast, 240/4, a documentation address, a name that resolves to a private address, to an IPv4-mapped private address, a name
  with one public and one private answer, a name that resolves into a documentation range, `localhost`, a `.local` name, and this
  machine's name.
- Numeric and shortened IPv4 forms are refused. A name that does not resolve is `feed_url_unresolved`.
- A public address (a mocked name, and an IP literal with a port) is accepted.
- The home system's own host and a trusted proxy are refused.
- An unchanged address is not resolved again.
- Both codes have an English text.
- At fetch: a saved address that now resolves to a private address is refused with no request. A name that stopped resolving is
  `feed_offline`. A redirect to a private host or to `[::1]` is refused and not followed. A package on a private object-storage host
  is refused, not remembered, and downloaded once public again.
- At connect, the pin: the socket goes to the checked IP while TLS `server_hostname` stays the name. In the rebinding case (the hop
  check sees a public answer, the connect-time resolution a private one) the run ends with `feed_url_refused` and no connect. The
  backend refuses private, mapped, loopback, ULA and refused names by itself, and refuses a unix socket. The real client uses the
  pinned pool and ignores `HTTPS_PROXY`.
- Addresses: loopback, documentation ranges, and the public `93.184.216.34` that the partner tests already use. The private literals
  are the synthetic ones from the partner tests (for example `10.1.2.3`). The new test file is in `tests/ip_literal_allowlist.txt`
  under the repo's rule for SSRF-guard tests. `tests/test_wiskey_feed_2600.py` gets an autouse mocked resolver (`*.example.test`
  answers the public address), so none of its tests resolves a real name.

## 2. Settings side column at 1440x900 (layout regression)

2.60 added two rows, "יומן חי" and "נמצא ולא ממופה", to the settings side column, so the "system" group now has 18 entries.

- Before, on the release build (`vite build` + `vite preview`, `--workers=1`, desktop project):
  `layout-settings-nav-fit-402.spec.ts:31` at 1440x900 **failed**. `system: the column needs no scroll of its own`: scrollHeight
  860 > clientHeight 852, an 8 px inner scroll. 1366x768 passed (it falls in the denser ≤800 px band). 1280x800 also passed on the
  unfixed build.
- Fix (product, not test), `frontend/src/screens/system-nav.ts`: in the short-desktop band (`min-width:1101px and max-height:960px`)
  a link row is 26 px (was 28) and a sub-row 24 px (was 26). Type size, weight, ink, radius, padding, the current-row field and the
  group headers are unchanged. The module keeps its look; only the row pitch is tighter. The bubble skin keeps its 44 px touch rows
  (`--sw-settings-row-h` wins through `max()`), as before.
- After: the 'system' group at 1440x900 is 824 px tall with 28 px to spare (measured: scrollHeight = clientHeight = 824). At 1366x768
  and 1280x800 it is 666 px with no scroll.
- The spec now also covers 1280x800 (`SIZES` gained `[1280, 800]`). No expectation was relaxed.

## Results (PC, Windows, Python 3.12 `.venv`, Node 24.21.0)

| Check | Command | Result |
|---|---|---|
| Backend, the asked suites + guards | `SW_WIRE_STRICT=1 C:\cloude\smplwisebms\.venv\Scripts\python.exe -m pytest tests/test_security.py tests/test_wiskey_feed_2600.py tests/test_wiskey_feed_ssrf_2600.py tests/test_partner_api_113.py tests/test_notices_security_295.py tests/test_audited_refusals_sa2_04.py tests/test_i18n_errors_en_2520.py tests/test_no_ip_literals.py tests/test_singletons_registered.py` | **299 passed** (18 min 28 s, PC under load) |
| The new SSRF tests alone (earlier run) | `pytest tests/test_wiskey_feed_ssrf_2600.py` | 36 passed |
| Settings column spec, before the fix | `npx playwright test tests/layout-settings-nav-fit-402.spec.ts --project=desktop --workers=1` (preview of the unfixed build) | 1440x900 **FAILED** (860 > 852), 1366x768 passed, header toggle passed; 1280x800 passed |
| Settings column spec, after the fix | same, rebuilt | **4 passed** (1440x900, 1366x768, 1280x800, header toggle) |
| tsc (app) | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tsc (tests + scripts) | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Design ratchet | `python scripts/design_ratchet.py` | no count above the baseline (scroll-container 13 = 13; px-literal 25503 <= 25509) |

`test_partner_api_113.py` holds the partner webhook's SSRF tests. There is no separate `partner ssrf` file: the feed reuses that
module unchanged. `test_notices_security_295.py` is the other user of `ssrf.address_refused` and still passes.

## Known limits

- The guard resolves the name twice per hop on a real fetch: once in the hop check, which gives the closed code under the test
  transport, and once in the socket layer, which is the authoritative pinned check. Both use the system resolver.
- Before this change an administrator could already have saved a private address. It stays stored, but no fetch goes there:
  every run now ends with `feed_url_refused` until the address is changed.
- Not run here: the full backend suite, the full Playwright suite, and the runner gate. They belong to the 2.60 release gate.

## Rollback

Revert the branch's commit. The guard adds no setting, no schema change and no data migration.
