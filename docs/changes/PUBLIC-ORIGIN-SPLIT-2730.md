# PUBLIC-ORIGIN-SPLIT-2730 - a hostname of their own for the public pages; an Origin check on the gate's cookie routes (2.73)

## State and next step

| | |
|---|---|
| Branch | `pilot/PUBLIC-ORIGIN-SPLIT-2730`, from `v2.71.0` (`57d805184`) |
| Source | The security review F1 of the 2.71 public surface (18.12, private): finding **H1** (the guide puts the public pages, the operator's remote interface and the home system on one hostname - one browser origin) and **L3** (no `Origin` check on the gate's cookie routes) |
| Decision | The owner has not answered H1. By the standing rule the recommendation is built: (a) a dedicated hostname for the public pages and an orange health warning |
| Status | **Built.** Red first (`79ea6b34d`, tests only), then the code and the guides (`9d7f80804`), then this note. Every number under "Tests" is from a real run on the PC |
| Migration | **None.** No table, no stored value, no setting added |
| Default | **No change for an installation whose residents' gate is off:** no health line, no new answer. The two observers (below) only keep hostnames in memory |
| Next step | 1. the 2.73 train merges this branch; the runner's entry check runs after the push (push_watch); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the owner moves his site's public pages to a dedicated hostname before residents are invited (`docs/ops/CLOUDFLARE_SETUP_HE.md` step 0, "moving a running site") |

## Why

CR-038 chose a separate listener **and** a separate hostname for the public pages, so that a script running on a public page could not
read the home system's tokens kept by the browser or act in the operator's interface with its cookie. Since 2.5.4 the tunnel guide
(`docs/ops/CLOUDFLARE_SETUP_HE.md`) put everything on one hostname (`/support` to port 18093, `/arx` to 8099, the rest to the home
system). A browser isolates by origin (scheme, hostname, port) and never sees the port a tunnel forwards to, so on one hostname the
separate listener isolated nothing a browser sees. The remote channel's CSRF rule (`Sec-Fetch-Site: same-origin`) and the cookie's path
do not help either: a request from a public page on that hostname IS same-origin. No injection was found; the review flagged a missing
layer of isolation the design relies on. The fix is in the deployment; the product now says when the deployment lacks it.

## What changed

### 1. The public hostname: the existing setting

The setting already exists: the public pages' address `public.base_url` (Settings › Service management › General › "דף המטפלים"). Every
tickets link and every residents' link is built from it. Its hostname is the public hostname. **No new setting.**

**A bug found on the way (fixed, with a regression test):** `tenants/link_send.base_url` returned the address as stored. An address saved
with the tickets path (`https://<host>/support`, the 2.5.4 form, still valid and still shown in the 2.5.4 release notes) built the
residents' link as `https://<host>/support/<gate prefix>/d#...`: the first segment is the tickets prefix, so the listener answered the
uniform 404 and the link never opened the gate. `base_url` now gives the origin (`https://<host>`); the gate serves under its own prefix at
the hostname's root. Red on the 2.71 code: the address with a path failed, the one without passed.

### 2. The observers (`services/public_origin.py`, new)

- `OPERATOR`: the hostname of every request the remote channel serves (`remote_channel.RemoteChannel`, after its refusals - remote access
  off, blocked paths, CSRF - so a 404 there notes nothing; local / Ingress requests are not the remote channel).
- `PUBLIC`: the hostname of every request the public listener receives (`tickets/public_app.PublicApp.__call__`: the gate, the tickets
  pages and the partner API).
- Memory only (a restart starts empty), at most 16 hostnames per side, the one seen longest ago dropped first, each with its last-seen
  time. A Host value with a path, user info, a space or a control byte, or over 253 characters is ignored. Nothing is written to the
  database, a log or an audit row. Registered with `test_reset`.
- `verdict(base_url)`: `no_public_host` (no https public address), `shared` (the operator's interface answered on the public hostname
  within the last week), `public_on_operator_host` (the public listener answered on an operator hostname within the last 24 hours - an
  old tunnel route still in place), `separate`, `not_compared` (the remote interface has not answered since the start).

### 3. The health line "שם המארח של הדפים הציבוריים" / "Public pages hostname"

`health_report.public_origin_check`, in `/health/report` only:

- shown **only while the residents' gate is open** (`gate_app.listener_state` = `open`: Tenant Relations on, the gate on, the add-on
  option `tickets_public` on, the listener running, no prefix clash). Gate off: no line (the default rule of this row);
- `warn` (level `warning`, orange) for `no_public_host`, `shared`, `public_on_operator_host`; `ok` for `separate` and `not_compared`
  (since HEALTH-PUBLIC-LINES-2730 `not_compared` is the neutral `unknown`, and a warning kept from before a restart is shown);
- never a `summary` item, so never the top banner (owner rule 10.12, HEALTH-WARN-2620) and never the bell;
- the text never names a hostname (Hebrew and English in `health_report_text.py`; "the platform" for the home system, as everywhere in
  the interface). The module-health page puts the new id under "core" (an unlisted id), like `tenants_gate`.

Limits, said in the guide: the operator's hostname is known only after the remote interface answered since the add-on started; with
remote access off the product cannot know the home system's hostname (the guide's `curl` checks cover it). A process on the add-ons'
internal network can send any Host to the listener or the remote port: it can add a false warning or, with a flood of more than 16
made-up names, push the real one out of memory for a while. The line is an installer's aid, not a security control.

### 4. L3: the gate's cookie routes refuse another origin

The routes that read or set the browser's cookie (`COOKIE_OUT`: `pair/verify`, `session`, `signout`) now check the request's fetch
metadata right after its shape checks, before the limits, the body and any database read (`gate_app._foreign_origin`, the rule in
`public_http.cross_origin` - inside the gate's import allow-list):

- `Sec-Fetch-Site` present and not `same-origin` (`cross-site`, `same-site` - a sibling hostname of the same site, which a
  SameSite=Strict cookie still reaches - or `none`) -> refused;
- no `Sec-Fetch-Site` and an `Origin` that is not the request's own scheme-host-port (another hostname, another port of the same
  hostname, `null`, a path, malformed), or a repeated `Origin` / `Sec-Fetch-Site` -> refused;
- neither header -> allowed: the residents' app is a native client (`GateHttp`, no fetch metadata) and has no ambient cookie a page
  could use.

A refusal is `403 {"code":"cross_site"}`, pays the static window a scan pays anyway (`static_net`; full -> 429), closes the connection
when a body was not read, sets no cookie and spends no pairing attempt. Every other gate route is unchanged (they carry the session in a
header, never a cookie). Today the protection was indirect (a JSON body needs a CORS preflight, and `OPTIONS` is the uniform 404); this
adds the direct check. The tunnel must not set `httpHostHeader` (the Origin fallback compares with the Host the browser asked for); the
guides say so.

### 5. The guides (generic names only)

- `docs/ops/CLOUDFLARE_SETUP_HE.md` rewritten for two hostnames: `PUBLIC_HOST` (dedicated; one route, empty path, to port 18093) and
  `HOME_HOST` (the home system, `/arx`, assetlinks; no route to 18093). New step 0 (why, which name - another zone best, a sibling
  hostname enough -, decide before inviting residents, moving a running site: new route first, the new address, re-send links and the
  lobby QR, residents of the app join again, then remove the old routes), step 7 (the health line's states). The separate case-insensitive
  `/Support` routes and the unverified `(?i)` are no longer needed (the whole hostname goes to the listener). The site name the old guide
  carried is gone.
- `docs/ops/TENANTS_GATE_SETUP_HE.md` (new, short): the order of installing the gate - the hostname first, the tunnel, the add-on option,
  the public address (a local session, the service management module on), Tenant Relations and the gate, the two health lines, `curl`
  checks, then inviting.
- `docs/user-guide/he/46-tickets_HE.md` part 7 and `smplwise_vms/DOCS.md` aligned (one route on the dedicated hostname; a generic name).

## Tests

All on the PC (Python 3.12 venv, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`).

| what | command | result |
|---|---|---|
| red, before the code | `pytest tests/test_public_origin_split_2730.py` (the first 26 tests) | **24 failed, 2 passed** (the passes: the app's exchange without metadata and a session-header route - both unchanged by design) |
| red, the link test | the same file, `-k residents_link`, with `link_send.py` of `v2.71.0` | **1 failed** (address with `/support`), **1 passed** (address without a path) |
| the new file, after the code | `pytest tests/test_public_origin_split_2730.py` | **28 passed** |
| the row's files (18 files, one run through `run_heavy.sh`) | see below | **539 passed, 1 skipped** |

The row's files, one run through `run_heavy.sh`: `test_public_origin_split_2730`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`,
`test_tenants_link_2690`, `test_tenants_android_2690`, `test_tenants_answers_a_2690`, `test_remote_access`, `test_tickets_public_app`,
`test_health_report`, `test_health_report_char_2450`, `test_health_warn_2620`, `test_health_summary`, `test_module_health_2610`,
`test_singletons_registered`, `test_i18n_backend_2490`, `-2490b`, `-2490c`, `test_docs_config_consistency`.

Result: **539 passed, 1 skipped**, 0 failed (27 min 37 s, exit 0). The skip is not reported by `-rfE`; the new file alone ran 28 passed with no skip, so it is one of the existing
files' conditional skips.

## NOT_RUN

- The full backend suite, the release gate and the runner's entry check (the entry check runs after the push, by push_watch).
- Any frontend check: no frontend file changed (the health page renders report checks generically; the resident page's own fetch sends
  `Sec-Fetch-Site: same-origin`).
- A real tunnel, a real browser and a real phone: the guides' steps, the `curl` checks, `httpHostHeader`, whether Cloudflare creates the
  DNS record for a new route, per-hostname Bot Fight Mode. Not done; no site was contacted.
- The residents' Android app against the new check (it sends no fetch metadata by code reading, `GateHttp.kt`; not run on a device).

## Not done here (follow-ups)

- **The vendor portal's cookie routes** (the review's L3 mentions them too): not changed - this row's brief was the gate's cookie routes and
  "no change while the gate is off". Recommended as its own small row with the same rule.
- **L4** (the first screen's SVG logo is a navigable document): not in this brief.
- **Cookie tossing between sibling hostnames:** with a sibling public hostname (same site), a script there could still set a cookie for the
  parent domain. The Arx and gate cookies use the `__Secure-` prefix, not `__Host-` (their paths are not `/`). The guide therefore prefers a
  hostname in another zone. A follow-up could move the cookies to `__Host-` with `Path=/` (a design change; not done).
- **The public address needs the service management module and a local session** (`routers/tickets_admin_settings.py`, `module_gate`):
  a site that uses only Tenant Relations must switch service management on to set it. Pre-existing; said in the gate guide.

## Rollback

Revert the two commits. No data, setting or migration to undo. The guides revert with them (the old guide's single-hostname layout would
come back with the site name it carried).

## Open questions (recommendation first)

1. **H1 on the owner's site:** (a) move the public pages to a dedicated hostname before inviting residents, ideally in another zone; (b) keep
   one hostname and accept the warning. Recommendation (a).
2. **The vendor portal's cookie routes:** (a) the same Origin check in a small row of its own; (b) leave as is. Recommendation (a).
3. **The health line while only the tickets pages are public (gate off):** (a) keep it gate-only as built (the brief's default rule);
   (b) show it whenever the public listener runs. Recommendation (a) now, (b) after the owner's site moved.

## Registry lines (for the lead; this row does not edit `management/*.json`)

- `tasks.json`: `PUBLIC-ORIGIN-SPLIT-2730` - "Public pages on a hostname of their own: health warning, Origin check on the gate's cookie
  routes, tunnel and gate guides (security review F1 H1, L3)" - version 2.73, state DONE once merged, branch
  `pilot/PUBLIC-ORIGIN-SPLIT-2730`, change note `docs/changes/PUBLIC-ORIGIN-SPLIT-2730.md`.
- `test_catalog.json`: `tests/test_public_origin_split_2730.py` - backend, tier M, 28 tests, fixtures only (no device, no tunnel).
