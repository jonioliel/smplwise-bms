# COOKIE-HOST-PREFIX-PUBLIC-2740 - the public pages' cookies move to `__Host-` (2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/COOKIE-HOST-PREFIX-PUBLIC-2740`, from `pilot/COOKIE-HOST-PREFIX-2740` (`fcd7c5a48`, the design note, on `pilot/PUBLIC-ORIGIN-SPLIT-2730`), with `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` (`d645b3ba2`) merged in |
| Source | `docs/security/COOKIE_PREFIX_DESIGN.md`, option C, part 1 (its recommendation; the owner did not answer, so it stands) and risk R1 |
| Status | **Built.** Red tests first (their own commit), then the code, the guides and this note. Every number under "Tests" is from a real run on the PC |
| Migration | **None** (no table, no stored value, no setting). The browsers' cookies move by themselves (below) |
| Default | Nothing to switch on. An installation without the residents' gate and the vendor portal sees no change |
| Legacy read until | **2027-03-22** at the earliest (`cookie_names.LEGACY_READ_UNTIL`; see "When the legacy read may go") |
| Next step | 1. the 2.74 train merges this branch after `pilot/PUBLIC-ORIGIN-SPLIT-2730` and `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` (both already inside it); 2. the runner's entry check (NOT_RUN: the runner is off); 3. the registry lines at the end go into `management/*.json`; 4. a later row removes the legacy read on or after 2027-03-22 |

## Why

The residents' gate and the vendor portal kept their browser cookies under the `__Secure-` prefix with a narrow `Path`. `__Secure-`
only requires `Secure`: a page or server on a *sibling hostname* of the same site can still set a cookie of that name with
`Domain=<parent>` (cookie tossing), and the browser then sends the planted cookie next to the real one. `__Host-` forbids `Domain`,
requires `Path=/` and `Secure`, so no other hostname can set or shadow it. The public hostname of 2730 serves nothing but the public
listener, so `Path=/` costs almost nothing there (design 3.2). The operator's cookies stay as they are (their hostname also carries the
home system; design option C, part 2 is a later row).

## What changed

### One list of cookie names (risk R1)

- `smplwise/cookie_names.py` (new): every cookie name the server sets - the operator's four (`__Secure-arx_session`, `arx_session`,
  `__Secure-arx_pending`, `arx_pending`, unchanged) and the public pages' four (`__Host-arx_res`, `__Host-arx_vp` and their legacy
  `__Secure-` names). A constants module that imports nothing; `ha_user_auth`, `local_identity`, the gate and the portal take their
  names from it.
- `remote_channel.SESSION_COOKIES` is now `cookie_names.ALL`: a state-changing request on the remote channel that carries ANY product
  cookie must prove its origin (before: only the two Arx session names). Only the Arx session authenticates there; the others were
  never honoured and are now refused on a cross-site write instead of passing to the route (which would refuse it for lack of a
  session anyway). `_session_cookie` picks by name in the list's order (the Arx session first), so the refusal's audit still names the
  real session when a request carries several cookies.
- The test scans every place in the server's source that sets a cookie (below) and fails for a name that is not in the list.

### The residents' gate (`services/tenants/gate_app.py`)

- The cookie: `__Host-arx_res=<credential>; Max-Age=<n>; Path=/; Secure; HttpOnly; SameSite=Strict` (no Domain).
- Read (only on `COOKIE_IN`: the session exchange and the sign-out, as before): by NAME, never by the order of the header - the new
  name when present, else `__Secure-arx_res`. Two pairs of the name in use are never believed (401 `credential_invalid`, as before for
  a doubled cookie); with the new name present the legacy one is never used, whatever it holds (a planted legacy cookie cannot take over).
- A successful exchange sets the (rotated) credential under the new name, exactly as it always rotated it, with the browser lifetime
  the exchange computes (the pairing's absolute limit is not extended); when the request carried the legacy name, the same answer
  expires it: `__Secure-arx_res=; Max-Age=0; Path=/<gate prefix>/api/session; Secure; HttpOnly; SameSite=Strict` - exactly its old path.
- The sign-out of a browser expires both names, each at its own path. Pairing sets the new name only.
- `GateCtx.set_cookie` became `set_cookies` (a list) and `_send` takes `cookies`.

### The vendor portal (`services/tickets/public_http.py`, `public_portal.py`)

- The cookie: `__Host-arx_vp=<value>; Path=/; Max-Age=1800; Secure; HttpOnly; SameSite=Strict` (`portal_set_cookie`).
- `read_portal_cookie`: the same rule as the gate (by name, new first, exactly one pair, the value's strict shape); `portal_cookie`
  keeps its old meaning (the value). Read only on `PORTAL_SESSION_ROUTES`, as before.
- The move: on a session route, when the request carried the legacy name and the route found a LIVE session, `live_session` notes the
  session's remaining seconds in the request's state (`PORTAL_MOVE_KEY`); the edge then adds, to that answer only and only when it is
  not a refusal (< 400), `__Host-arx_vp=<the same value>; Max-Age=<remaining>` (when the value came from the legacy name) and
  `__Secure-arx_vp=; Path=/<prefix>/api/portal; Max-Age=0` (exactly the old path). The session is never extended and never renewed; a
  refusal and the uniform 404 stay byte-identical and set nothing. Routes still cannot set a cookie: `PORTAL_COOKIE_SETTERS` is
  unchanged (`verify`, `logout`), and their own `Set-Cookie` passes the allow-list only for the new name or the legacy name's end.
- Logout expires both names, each at its own path (the answer stays the same for a live, a dead and no session).

### Tests changed by design (expected churn, design R9)

- `tests/tenants_gate_world.py`: the world's cookie name is `__Host-arx_res`, and a credential is put in the jar at `Path=/`.
- `tests/test_tenants_gate_attacks_2690.py`: `test_cookie_attributes_and_path` expects `Path=/`; the gate's import allow-list names
  `smplwise.cookie_names` (constants only; the new test checks that it imports nothing).
- `tests/test_tickets_vendor_portal.py`: `test_the_cookie_is_..._scoped_to_the_portal_api` expects `Path=/` (its name is kept).

### Guides

`docs/ops/CLOUDFLARE_SETUP_HE.md` (step 0: a sibling hostname can no longer plant the public pages' cookies), `docs/ops/TENANTS_GATE_SETUP_HE.md`
(the gate's cookie, and that a paired browser moves by itself), `smplwise_vms/DOCS.md` (the public listener paragraph), and one line
in `docs/security/COOKIE_PREFIX_DESIGN.md` pointing here. The operator cookie's text in `DOCS.md` / `DOCS_HE.md` is unchanged (still true).

### Merge

`origin/pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` (`d645b3ba2`) merged into the base without a conflict (`ee6f2eac5`).

## Moving without signing anybody out

| who | holds today | first visit after 2.74 | after |
|---|---|---|---|
| a resident's browser | `__Secure-arx_res` at `/<prefix>/api/session` | the page's session exchange reads it, succeeds, answers with `__Host-arx_res` (the rotated credential) and the legacy cookie's end | only `__Host-arx_res`; no new pairing, no code |
| a vendor in the portal | `__Secure-arx_vp` at `/<prefix>/api/portal` (at most 30 minutes) | the first session route (items, open, rfqs, techs) succeeds and moves it with the session's remaining lifetime | only `__Host-arx_vp`, the same session, ending when it always would |
| the residents' app | a credential in its own storage, no cookie | nothing changes | - |
| the operator (browser, app WebView) | `__Secure-arx_session`, `__Secure-arx_pending` | nothing changes | - |

Tested: `test_gate_legacy_cookie_moves_to_the_new_name_and_the_resident_stays_signed_in` (the same device, a session, then the new
cookie alone works and moves nothing), `test_portal_legacy_cookie_keeps_the_session_and_moves_it_with_its_remaining_lifetime` (10 of 30
minutes gone: Max-Age 1190-1200, the same value), both orders of a header with both names, and both sign-outs.

## When the legacy read may go

- The longest legacy cookie: the gate's browser credential. Its lifetime is the browser idle window (`pairing.browser_idle_days`,
  default 30, at most 90) within the absolute limit (`pairing.browser_max_days`). A browser that visits within its idle window moves;
  one that does not is ended by the server anyway.
- **Earliest removal: 2027-03-22** - 90 days after the 2.74 window (2026-12-21), so it covers the longest idle window an installation can
  set. With the default settings only, 30 days would be enough (2027-01-20); the task's minimum is 30 days. If 2.74 is published later
  than 2026-12-21, the date moves by the same number of days. The vendor portal's legacy cookie is gone 30 minutes after 2.74 in any
  case; one removal row takes both.
- The removal: delete `GATE_LEGACY` / `PORTAL_LEGACY` reads (`_cookie_value`, `read_portal_cookie`), the move (`_legacy_clear` in the
  exchange, `portal_move_cookies`, `PORTAL_MOVE_KEY`), and keep the legacy names in `cookie_names.ALL` and the two sign-outs' second
  `Set-Cookie` for one more release (a browser that never came back still holds the old cookie until it expires; expiring it costs
  nothing).

## `Path=/`: collisions and where the cookie now goes

- **The same name at `/` on the same host:** none. `__Host-arx_res` and `__Host-arx_vp` are new names; the scan proves the server sets
  each name from one surface only (`test_each_cookie_name_belongs_to_one_surface`), no page script sets any cookie
  (`test_no_page_script_sets_a_cookie`: no `document.cookie` in `frontend/src`), and the only other cookies on the public hostname are
  the tunnel provider's own (other names). `__Host-arx_req` appears in an old design note (`CR-INTAKE99.md`), was never built, and
  is a different name.
- **The gate cookie on unrelated routes:** with `Path=/` the browser now sends `__Host-arx_res` to every route of the public hostname
  (the gate's pages, building link, pairing and session routes, the tickets pages and API, the vendor portal, document and evidence
  links, the partner API). What it can do there:
  - the gate's edge reads it only on the exchange and the sign-out; on every other gate route the header never reaches the app, and
    a session route still needs `X-Gate-Session` (tested: `/api/me` with only the cookie is 401 `session_required`);
  - the tickets edge drops the `Cookie` header before its app (as before); the portal reads only its own name on its session routes;
  - the partner API refuses any request that carries a `Cookie` header (401, as before): a browser that holds a resident's or a
    vendor's cookie cannot use the partner API from that browser. The partner API is for server integrations (Bearer token, no CORS),
    so nothing changes for its users - see question 3;
  - no public log line contains a header, so the value is not logged anywhere new; the header cap (64 headers / 16 KiB) is far away.
- **The portal cookie on unrelated routes:** the same list; the gate reads only its own name.
- **A shared hostname** (the layout PUBLIC-ORIGIN-SPLIT-2730 forbids and warns about in the health report): there both cookies would
  now also reach the home system and the operator's remote channel. The remote channel never honours them and now refuses a
  cross-site write that carries one; the home system ignores unknown cookies but its server receives them. See question 2.
- **Cache and tunnel rules (design R6):** the documented rules (`DOCLINKS_CLOUDFLARE_CACHE_RULE.md`, `CLOUDFLARE_SETUP_HE.md`) are
  path-based; none is keyed on a cookie being present. Nothing to change.

## Where the scan looks (R1)

`tests/test_cookie_host_prefix_public_2740.py` reads every `.py` file under `smplwise/` (AST, no import). It parses only the modules
that spell what it looks for (`set_cookie`, `delete_cookie`, `HttpOnly`, `Set-Cookie`, or the name of a function whose call sites it
follows) and the modules a name leads to; a sound filter - a module cannot write any of these without spelling it - that keeps
the test at seconds and megabytes instead of parsing well over a thousand modules three times:

- every `set_cookie` / `delete_cookie` call, and every function that writes a cookie line by hand (it contains `HttpOnly` - every product
  cookie is HttpOnly), takes the name expression, and follows it through constants, imports, locals, loops, the return values of the
  functions it calls and - for a builder's parameter (`local_identity.cookie_header(name, ...)`) - every call site;
- a name it cannot follow fails the test (a cookie name must stay traceable); a test of the scan itself proves it finds a name behind a
  constant, a builder, a loop and a literal, and reports an untraceable one;
- a second test lists the files that write a raw `Set-Cookie` header; a new one fails until it is reviewed and listed;
- every name found must be in `remote_channel.SESSION_COOKIES`, and the eight known names must be found (the scan is not silently empty);
- a parametrised test sends each of the eight names, alone, on a cross-site POST through the remote channel: 403 each, 200 with
  `Sec-Fetch-Site: same-origin`.

## Tests

All on the PC (Python 3.12 venv, from `smplwise_vms/backend`), through `run_heavy.sh`.

| run | what | result |
|---|---|---|
| red | the new test file (commit `5a1b1a7fd`) against the code before this row (`ee6f2eac5`, a `git archive` snapshot), `SW_WIRE_STRICT=1` | **21 failed, 7 passed, 1 skipped** (476 s). Failed: every check of the new name, the move, the legacy cookie's end, both sign-outs, the two R1 scan tests (they stop at their first assertion: the old code sets neither new name; the list check after it is not reached there), 6 of the 8 names on the remote channel (only the two Arx session names were checked) and the names module (absent). Passed, as they should before and after: the gate cookie opens nothing on other routes, the portal sets nothing outside its session routes, the scan's own test, the two Arx session names on the remote channel, the list of files writing `Set-Cookie`, the operator's cookies unchanged. Skipped: the page-script check (the snapshot had no frontend sources) |
| green | this branch (code + the committed test file), `SW_WIRE_STRICT=1`, 18 files: the row's file and the gate, portal, public-origin, tickets public app, partner API, remote channel and local identity files (the list under NOT_RUN) | **892 passed, 0 failed**, exit 0 (65 minutes: the PC was at 100% CPU with other runs in the queue) |
| green 2 | the row's file after the scan's index became lazy (below) | **29 passed, 0 failed**, exit 0 (299 s; the three scan tests now 11.5 s, 5.7 s and under that, instead of minutes and about a gigabyte; the slowest left are the first gate setup, 96 s of imports on the loaded PC, and the page-script check, 90 s reading the frontend sources) |
| ruff | the seven product files | clean. The test files: only the `F811` of an imported fixture, the pattern the existing tests use |

## NOT_RUN

- **The runner is off (19.12):** the runner's entry check (push_watch) does not run for this push, and nothing was run on the runner.
  The exact command for the lead (the runner's own worktree):
  `cd smplwise_vms/backend && SW_WIRE_STRICT=1 python -m pytest -q -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1 tests/test_cookie_host_prefix_public_2740.py tests/test_public_origin_split_2730.py tests/test_tenants_gate_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_tenants_privacy_2690.py tests/test_tickets_vendor_portal.py tests/test_tickets_vendor_portal_more.py tests/test_vendor_portal_origin_2730.py tests/test_tickets_public_app.py tests/test_partner_api_113.py tests/test_remote_access.py tests/test_remote_auth_first.py tests/test_remote_hardening.py tests/test_local_identity.py tests/test_local_identity_units.py tests/test_local_passkeys.py tests/test_secfix2_pub07_guard_first.py tests/test_app_session_295.py`
- The other gate files (`test_tenants_answers_a/b`, `_file`, `_inquiries`, `_link`, `_messages`, `_multi_unit`, `_payments`,
  `_privacy_on_behalf`): they pair browsers through the same world helper (`tenants_gate_world`, changed here) but never look at the
  cookie; the train's gate covers them. Command: `python -m pytest -q tests/test_tenants_*_2690.py tests/test_tenants_*_2700.py tests/test_tenants_*_2710.py`.
- The full backend suite and the release gate.
- Any frontend check: no frontend file changed (the residents' page and the portal page use HttpOnly cookies they never read).
- The Android shell: its "forget this site" code is name-agnostic and already covers `__Host-` and `Path=/` (design section 2); not run.
- A real browser, a real tunnel and a real sibling hostname (that a browser accepts the `__Host-` lines and drops the legacy cookie at
  its old path): not done; no site was contacted. The exact `Set-Cookie` strings are asserted in the tests (design R7).

## Rollback

- Revert the commits of this branch. No data, setting or migration to undo.
- **Effect on browsers:** a browser that already moved holds only the new cookie (the legacy one was expired), and 2.73 reads only the
  legacy name: a resident's browser looks unpaired and must pair again (a code by WhatsApp; the old device row stays until its idle
  window ends or a manager ends it), and a vendor signs in again (his session lasts 30 minutes anyway). The residents' app, the operator
  and every installation without the gate or the portal are not affected.
- The design (section 6.3) recommended leaving the legacy cookie in place for one release so a rollback signs nobody out. This row
  follows the task instead (expire it when it is moved). Note for the gate: its exchange rotates the credential, so a legacy cookie left
  in place would hold a credential that no longer works - only writing BOTH names on every exchange would make a rollback silent. Question 1.

## Open questions (recommendation first)

1. **The legacy cookie when it is moved:** (a) expire it at once, as built (the task's rule; a rollback makes residents pair again);
   (b) write both names for one release (gate: both with the rotated credential; portal: both), expire the legacy one in the next
   release - a silent rollback, two cookies for a while. Recommendation (a).
2. **A shared hostname (public pages on the home system's hostname, already forbidden by the guide and warned about in the health
   report):** with `Path=/` the residents' and vendors' cookies would also reach the home system's server there. (a) leave it, as built
   (the layout is already unsupported and the health line names it); (b) in that layout keep the old `__Secure-` name and path (a second
   code path, decided per request). Recommendation (a).
3. **The partner API on the public hostname refuses any request with a cookie:** a browser that holds a resident's or vendor's cookie
   (now at `Path=/`) cannot call the partner API. (a) leave it (the partner API is server-to-server, no CORS); (b) let it ignore exactly
   the two public cookie names. Recommendation (a).
4. **The removal date:** (a) 2027-03-22 (90 days: the longest idle window an installation can set), as recorded; (b) 2027-01-20 (30
   days: the default window and the task's minimum). Recommendation (a).

## Registry lines (for the lead; this row does not edit `management/*.json`)

- `tasks.json`, row `COOKIE-HOST-PREFIX-PUBLIC-2740` (already registered as BACKLOG on `release/2720-all`): status DONE once merged;
  commit = the head of `pilot/COOKIE-HOST-PREFIX-PUBLIC-2740`; evidence: "2026-12-19: built on pilot/COOKIE-HOST-PREFIX-PUBLIC-2740 -
  `__Host-arx_res` / `__Host-arx_vp` with Path=/, both names read (new first, by name), the legacy cookie expired at its old path when
  moved, sign-out / logout end both; cookie_names.ALL is the remote channel's cross-site list and a source scan fails for a set cookie
  missing from it; red first; change note docs/changes/COOKIE-HOST-PREFIX-PUBLIC-2740.md; legacy read until 2027-03-22".
- `tasks.json`, a new BACKLOG row for a later release: `COOKIE-LEGACY-READ-REMOVE-2760` (title: "Stop reading the legacy
  `__Secure-` cookies of the residents' gate and the vendor portal"; not before 2027-03-22; acceptance: the reads and the move go, the
  legacy names stay in `cookie_names.ALL` and the sign-outs expire them for one more release; depends on `COOKIE-HOST-PREFIX-PUBLIC-2740`).
- `test_catalog.json`: `AT-COOKIE-HOST-PREFIX-PUBLIC-2740-1` -> `tests/test_cookie_host_prefix_public_2740.py` - backend, tier M, fixtures
  only (no device, no tunnel, no browser).
