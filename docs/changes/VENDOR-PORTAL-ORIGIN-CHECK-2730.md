# VENDOR-PORTAL-ORIGIN-CHECK-2730 - the vendor portal's cookie routes refuse another origin (2.73)

## State and next step

| | |
|---|---|
| Branch | `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730`, from `pilot/PUBLIC-ORIGIN-SPLIT-2730` (`9df7e5103`) - it reuses that row's rule, so it merges after it (or with it) |
| Source | Follow-up 2 of `docs/changes/PUBLIC-ORIGIN-SPLIT-2730.md` (its open question 2, recommendation (a)): the security review of the 2.71 public surface, finding L3, names the vendor portal's cookie routes too |
| Status | **Built.** Red first (`437cf4bde`, tests only), then the code (`2071a87d4`), then this note. Every number under "Tests" is from a real run on the PC |
| Migration | **None.** No table, no stored value, no setting |
| Default | **No change for an installation whose vendor portal is off:** every portal route answers the uniform 404 as before, whatever the origin |
| Next step | 1. the 2.73 train merges `pilot/PUBLIC-ORIGIN-SPLIT-2730` and then this branch; 2. the runner's entry check (NOT_RUN: the runner is off, see below); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## Why

The vendor portal's session is a browser cookie (`__Secure-arx_vp`: Secure, HttpOnly, SameSite=Strict, its path the portal's API). A
SameSite=Strict cookie is not sent by a request from another *site*, but it is sent by a request from another hostname of the *same*
site (a sibling hostname, for example the operator's interface or the home system beside the public pages). Before this row the portal's
state-changing routes relied on that cookie attribute and on the JSON body (a cross-site JSON request needs a CORS preflight, and
`OPTIONS` is the uniform 404). PUBLIC-ORIGIN-SPLIT-2730 added a direct check of the request's origin to the residents' gate's cookie
routes; this row applies the same rule, with the same answer, to the vendor portal. Defence in depth: no exploit was found.

## What changed

### The routes

`public_http.portal_origin_checked(rule)`: every method but GET on a route that reads or sets the portal cookie
(`PORTAL_SESSION_ROUTES | PORTAL_COOKIE_SETTERS`). Today that is six POST routes:

| route | what a page of another origin could do before (from a sibling hostname of the same site) |
|---|---|
| `POST /t/api/portal/verify` | spend the vendor's wrong-guess budget on his own network (five wrong guesses end his code) and the network's verify window; sign the browser in to a session of the page's choosing (with a code its author holds) |
| `POST /t/api/portal/open` | write the "opened" audit row of an item |
| `POST /t/api/portal/logout` | end the vendor's session |
| `POST /t/api/portal/rfqs/open` | the same as `open`, for an invitation to quote |
| `POST /t/api/portal/techs` | send a technician request in the company's name |
| `POST /t/api/portal/techs/cancel` | withdraw the company's pending technician request |

Not checked, on purpose:

- **GET** (`config`, `items`, `rfqs`, `techs`): read-only; a page of another origin cannot read the answer (no CORS headers, and
  `Cross-Origin-Resource-Policy: same-origin`).
- **`POST /t/api/portal/start`**: it carries no cookie and sets none; any client can send it directly (like the gate's `pair/start`).
- **Every link-token route** (the handler page, the RFQ page, the documents, the evidence page): the token travels in a header, never in
  an ambient credential.
- **PUT, PATCH, DELETE**: the portal has no route with these methods; the edge answers the uniform 404 for them whatever the origin
  (no route enumeration). The rule is by method, so a route added one day with one of them is checked without another line.

### The rule and the answer: the gate's

One function for both listeners' families: `public_http.foreign_origin` (the header values as received) over `public_http.cross_origin`
(the rule of PUBLIC-ORIGIN-SPLIT-2730). The gate's `_foreign_origin` now calls it; its behaviour is unchanged.

- `Sec-Fetch-Site` present and not `same-origin` (`cross-site`, `same-site`, `none`) -> refused;
- no `Sec-Fetch-Site` and an `Origin` that is not the request's own host and port (another hostname, another port of the same
  hostname, `null`, a path, a malformed value), or a repeated `Origin` / `Sec-Fetch-Site` -> refused. The scheme is not compared:
  behind the tunnel the listener cannot see the scheme the browser used (open question 3). **Changed by ORIGIN-HTTPS-ONLY-2730:**
  only an `https` Origin of the request's own hostname and port counts as the page's own;
- **neither header -> allowed**, as on the gate: a client without fetch metadata is not a browser page and has no ambient cookie a page
  could use (every current browser sends `Sec-Fetch-Site`, and an `Origin` on every cross-origin POST). The portal's own page fetches
  with `credentials: 'same-origin'` from its own origin, so the browser sends `Sec-Fetch-Site: same-origin`.

The refusal is the gate's: `403 {"code":"cross_site"}`, checked in the edge right after the route is matched - **before the limits**
(a page in the vendor's own browser is on his network: it must not spend the portal's per-network windows or burn his code), the body
and any database read. It pays the static window a scan pays (full -> `429 rate_limited` with `Retry-After`), closes the connection
when a body was not read and sets no cookie.

### The portal off

While the portal is off the same request gets the uniform 404 it got before (the edge's copy of the switch, `PublicEdge.portal_on`, the
one that already serves the bare root). The request never reaches the route in either state, so a lag of that copy behind the setting
(until the janitor's next tick) cannot open the route to another origin: it only changes which answer it gets (fail closed).

### A hostname of its own (PUBLIC-ORIGIN-SPLIT-2730)

The rule compares the `Origin` with the request's own hostname (behind the tunnel: the hostname the browser asked for), exactly as on
the gate. With the public pages on a hostname of their own, a page of the operator's interface on a sibling hostname is another origin
(`same-site` / a different `Origin`) and is refused. With one hostname for both, the two are the same origin by definition - that is
what the health line of PUBLIC-ORIGIN-SPLIT-2730 warns about; the fix there is the deployment. The tunnel must not rewrite the Host
header (the guides already say so).

## Tests

All on the PC (Python 3.12 venv, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`), through `run_heavy.sh`.

| what | command | result |
|---|---|---|
| red, before the code (on `9df7e5103`) | `pytest tests/test_vendor_portal_origin_2730.py` (15 tests) | **9 failed, 6 passed**, exit 1 (4 min 12 s). The failures: every refusal (200 / 422 instead of 403, the route ran and ended the session), the missing `portal_origin_checked`, and the lag case. The passes are the cases that must not change: GET and `start`, PUT / PATCH / DELETE (3), the portal off, the same origin and no metadata |
| the row's files, after the code (10 files, one run) | see below | **456 tests: 455 passed, 1 skipped, 0 failed**, exit 0 (28 min 32 s) |
| static check (the backend lane's rule set) | `ruff check --select F` on the three changed package files | **0 findings** |

The row's files, one run: `test_vendor_portal_origin_2730` (new), `test_tickets_vendor_portal`, `test_tickets_vendor_portal_more`,
`test_secfix2_pub04_portal_start_worker`, `test_public_origin_split_2730` (the gate's Origin tests: the refactored `_foreign_origin`),
`test_tenants_gate_2690`, `test_tenants_gate_attacks_2690` (with the gate's import allow-list), `test_tickets_public_app` (the edge),
`test_tickets_public_prefix` (the prefix and the portal's root), `test_singletons_registered`. The one skip is the existing one in
`test_tickets_public_prefix` (the committed public bundle predates TK255; the release rebuilds it). The counts come from pytest's
progress lines (this suite's `-q` output prints no final count line); the new file alone collects 15 tests.

One change after the red run, before the red commit: an `Origin` of `http://` with the public hostname was taken out of the list of
foreign origins (it passes the shared rule - open question 3) and two other foreign values were put in (a longer hostname that starts
with the public one, a malformed value). Every test that uses the list failed on its first request in the red run, before that entry.

## NOT_RUN

- **The runner is off (19.12):** the runner's entry check (push_watch) does not run for this push, and nothing was run on the runner.
  The exact command for the lead (the row's files, the runner's own worktree):
  `cd smplwise_vms/backend && SW_WIRE_STRICT=1 python -m pytest -q -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1 tests/test_vendor_portal_origin_2730.py tests/test_tickets_vendor_portal.py tests/test_tickets_vendor_portal_more.py tests/test_secfix2_pub04_portal_start_worker.py tests/test_public_origin_split_2730.py tests/test_tenants_gate_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_tickets_public_app.py tests/test_tickets_public_prefix.py tests/test_singletons_registered.py`
  (the same files ran green on the PC, above). The other public-listener files (`test_tickets_public_server`, `_logs`, `_multipart`,
  `_camera_header`, `_theme`) did not run: they send no fetch metadata and no portal request; the train's gate covers them.
- The full backend suite and the release gate.
- Any frontend check: no frontend file changed (the portal page already fetches from its own origin).
- A real browser, a real tunnel and a real sibling hostname: not done; no site was contacted.

## Rollback

Revert the commits of this branch. No data, setting or migration to undo; the gate keeps its check (it lives in PUBLIC-ORIGIN-SPLIT-2730).

## Open questions (recommendation first)

1. **`POST /t/api/portal/start` with another origin:** (a) leave it unchecked, as built (no cookie; a page can do nothing a direct client
   cannot); (b) check it too. Recommendation (a).
2. **A counter of the refusals on the health page:** (a) not now (the gate has none; the request log already records each 403 by route);
   (b) a counter in the listener's statistics. Recommendation (a).
3. **An `Origin` with `http` and the public hostname** (found while writing the tests): the shared rule compares host and port only, so
   `http://<the public hostname>` (port 80 against a Host without a port) counts as the same origin, on the gate as on the portal. The
   public hostname is HTTPS-only by construction (the tunnel, HSTS with subdomains), so such a page should not exist. (a) a small row of
   its own that refuses an `Origin` whose scheme is not `https` on both families (one line in the shared rule, with the gate's tests);
   (b) leave it. Recommendation (a). Not changed here: the brief was to reuse the gate's rule as it is. **Built (a) in
   ORIGIN-HTTPS-ONLY-2730** (`docs/changes/ORIGIN-HTTPS-ONLY-2730.md`).

## Registry lines (for the lead; this row does not edit `management/*.json`)

- `tasks.json`: `VENDOR-PORTAL-ORIGIN-CHECK-2730` - "Vendor portal: the state-changing cookie routes refuse a request of another origin
  (the gate's rule and answer; security review F1, L3)" - version 2.73, depends on `PUBLIC-ORIGIN-SPLIT-2730`, state DONE once merged,
  branch `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730`, change note `docs/changes/VENDOR-PORTAL-ORIGIN-CHECK-2730.md`.
- `test_catalog.json`: `tests/test_vendor_portal_origin_2730.py` - backend, tier M, fixtures only (no device, no tunnel).
