# ORIGIN-HTTPS-ONLY-2730 - only the secure origin counts as the page's own on the public cookie routes (2.73)

## State and next step

| | |
|---|---|
| Branch | `pilot/ORIGIN-HTTPS-ONLY-2730`, from `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` (`d645b3ba2`) - it changes the rule that row and PUBLIC-ORIGIN-SPLIT-2730 share, so it merges after both (or with them) |
| Source | Open question 3 of `docs/changes/VENDOR-PORTAL-ORIGIN-CHECK-2730.md` (recommendation (a)); the BACKLOG row for 2.73. Added while building: the security review of 2.73, finding L-5 (the gate's list of checked routes) |
| Status | **Built.** Red first (`38442859e`, tests only; `1355af87b`, the L-5 test), then the code and this note in one commit. Every number under "Tests" is from a real run on the PC |
| Migration | **None.** No table, no stored value, no setting |
| Default | **No change for a request without an `Origin`**, for `Sec-Fetch-Site`, for an `https` Origin of the request's own hostname and port, and for the add-on's own origin rule (local and remote interface) |
| Next step | 1. the 2.73 train merges `pilot/PUBLIC-ORIGIN-SPLIT-2730`, `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` and then this branch; 2. the NOT_RUN list below (the runner is off); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## Why

PUBLIC-ORIGIN-SPLIT-2730 added a direct origin check to the residents' gate's cookie routes and VENDOR-PORTAL-ORIGIN-CHECK-2730 put the
same rule on the vendor portal's. When a request carries no `Sec-Fetch-Site`, the rule falls back to the `Origin` header. That fallback
compared the hostname and the port only, each side with the default port of the Origin's own scheme, so an `Origin` of the insecure
scheme with the public hostname was taken for the page's own origin. A browser treats the two schemes as two origins, and the public
pages are served over HTTPS only (the tunnel, HSTS): such an `Origin` can only come from a page that is not one of ours. Defence in
depth: no exploit was found, and every current browser sends `Sec-Fetch-Site`, which the rule reads first.

## What changed

### The rule (`public_http.cross_origin`, one line of logic)

An `Origin` counts as the request's own only when it is the **secure origin** of the request: scheme `https`, the request's own
hostname (the Host header: behind the tunnel, the hostname the browser asked for) and the request's own port (no port on either side:
443). Everything else is `origin_mismatch`, which `foreign_origin` turns into the refusal:

- `http` with the public hostname - with or without a port, in capitals, with a trailing dot, on the Host's own port;
- any other scheme (`ws`, `wss`, `ftp`, ...) - these were already refused;
- unchanged: another hostname, another port of the same hostname, `null`, a path, a malformed value, a repeated header.

The answer is the one every other origin gets, on every cookie route of both families: `403 {"code":"cross_site"}`, before the limits,
the body and any database read (it pays the static window a scan pays; full -> 429), no cookie, the connection closes when a body was
not read; on the vendor portal while it is off, the uniform 404. The routes are the existing ones (gate: `pair/verify`, `session`,
`signout`; portal: `verify`, `open`, `logout`, `rfqs/open`, `techs`, `techs/cancel` - every method but GET).

### Unchanged, on purpose

- **No `Origin` and no `Sec-Fetch-Site`:** allowed, as before (a client without fetch metadata is not a browser page and has no
  ambient cookie a page could use - the residents' app).
- **`Sec-Fetch-Site` present:** it wins, as before (`same-origin` passes, anything else is refused). The `Origin` is not consulted
  then: the public pages send `Referrer-Policy: no-referrer`, and a browser may send `Origin: null` on a same-origin request of some
  request modes; the browser's own fetch metadata is the stronger signal (open question 1).
- **The add-on's own origin rule** (`remote_channel.csrf_ok`, the local and remote interface, the local sign-in, the self-update
  route): a separate rule that accepts the request's own scheme (a local page over `http` on its own host and port). Not touched; a
  test pins it.

### One rule

Searched the gate's and the portal's paths for another origin or `Referer` check: there is none. The gate (`gate_app._foreign_origin`)
and the portal's edge (`PublicHttp._handle`) each read the `Origin` header in one place and decide through `public_http.foreign_origin`
-> `cross_origin`. A test pins this (no other file under `services/tickets` or `services/tenants` reads the `Origin` header, none reads
`Referer`, and the gate's `foreign_origin` is the edge's).

**Which routes, the same way on both sides (security review of 2.73, L-5).** The portal's edge derives its checked routes from both of
its cookie sets (`PORTAL_SESSION_ROUTES | PORTAL_COOKIE_SETTERS`); the gate checked `COOKIE_OUT` (the routes that set its cookie) only.
Today `COOKIE_IN` (the routes that read it: `session`, `signout`) is inside `COOKIE_OUT`, so nothing was open - but a route added one
day to `COOKIE_IN` alone (one that only reads the cookie) would have skipped the check. The gate now asks `gate_app._origin_checked`:
`COOKIE_IN | COOKIE_OUT`, read at call time. No answer changes today (the same three routes). A test adds a session-header route to
`COOKIE_IN` (monkeypatched) and expects the refusal; the same route without it answers as before.

## Tests

All on the PC (Python 3.12 venv, `SW_WIRE_STRICT=1`, from `smplwise_vms/backend`), through `run_heavy.sh`.

| what | command | result |
|---|---|---|
| red, before the code (on `38442859e`: the tests over `d645b3ba2`) | `pytest tests/test_origin_https_only_2730.py` (24 tests) | **12 failed, 12 passed**, exit 1 (2 min 48 s). The failures are exactly the insecure scheme with the public hostname: the rule (7: `http`, `http:80`, capitals, a trailing dot, and the three Host-with-a-port cases), the gate (3: the session exchange answered 200 with a new session, `pair/verify` signed the browser in, `signout` reached the route - `422 invalid_body`) and the portal (2: the cookie routes and the verify that spends no guess both reached the route - `422 code_invalid`). The passes are the cases that must not change: the other schemes and `http` on the secure port (already refused), the https origin, the other answers of the rule, one rule, the add-on's own rule, the portal's https origin and no metadata, the portal off |
| the L-5 test (`test_gate_checks_every_route_of_its_cookie`, commit `1355af87b`) | - | **not run before its fix** (see NOT_RUN): it was added while the green run below was still queued, and the fix went in before that run started, to spend one queue turn instead of two |
| the row's files, after the code (11 files, one run) | see below | **481 tests: 480 passed, 1 skipped, 0 failed**, exit 0 (33 min 35 s) |
| static check | `ruff check` (the project's configuration) and `ruff check --select F` on `public_http.py`, `gate_app.py` and the new test file | **0 findings** |

The row's files, one run: `test_origin_https_only_2730` (new, 25 tests), and the ten files of VENDOR-PORTAL-ORIGIN-CHECK-2730's run:
`test_vendor_portal_origin_2730`, `test_tickets_vendor_portal`, `test_tickets_vendor_portal_more`, `test_secfix2_pub04_portal_start_worker`,
`test_public_origin_split_2730` (the gate's Origin tests), `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690` (with the gate's
import allow-list), `test_tickets_public_app` (the edge), `test_tickets_public_prefix`, `test_singletons_registered`. That run had 456
tests; 456 + 25 = 481. The one skip is the existing one in `test_tickets_public_prefix` (the committed public bundle predates TK255;
the release rebuilds it). The counts come from pytest's progress lines (this suite's `-q` output prints no final count line).

## NOT_RUN

- **The L-5 test against the code before its fix.** By reading: the old condition was `rule.template in COOKIE_OUT`, and the test
  adds a route to `COOKIE_IN` only, so the old code answers it 200 and the test's first refusal fails. To see it red (a worktree at
  `1355af87b`, which has the test and not the fix):
  `cd smplwise_vms/backend && SW_WIRE_STRICT=1 python -m pytest -q tests/test_origin_https_only_2730.py -k every_route_of_its_cookie`.
- **The runner:** nothing was run there (it is kept for the trains' full gates; no push_watch entry check was asked for). The exact
  command for the lead (the row's files, the runner's own worktree):
  `cd smplwise_vms/backend && SW_WIRE_STRICT=1 python -m pytest -q -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1 tests/test_origin_https_only_2730.py tests/test_vendor_portal_origin_2730.py tests/test_tickets_vendor_portal.py tests/test_tickets_vendor_portal_more.py tests/test_secfix2_pub04_portal_start_worker.py tests/test_public_origin_split_2730.py tests/test_tenants_gate_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_tickets_public_app.py tests/test_tickets_public_prefix.py tests/test_singletons_registered.py`
  (the same files ran green on the PC, above).
- The other public-listener files (`test_tickets_public_server`, `_logs`, `_multipart`, `_camera_header`, `_theme`) and the other files
  of the gate's world (`test_tenants_link_2690`, `_android_2690`, `_answers_*`, `_messages_2690`, `_payments_2690`, `_privacy_*`, ...):
  not run. They send no `Origin` to a cookie route (searched), and the gate's checked routes are the same three today; the train's gate
  covers them.
- The add-on's own origin rule's files (`test_remote_access`, `test_self_update_s3*`, `test_local_passkeys`, ...): not run -
  `remote_channel` and the routers are not changed; the new file's guard test of `remote_channel.csrf_ok` ran.
- The full backend suite and the release gate.
- Any frontend check: no frontend file changed (the public pages fetch from their own https origin).
- A real browser, a real tunnel and a real hostname: not done; no site was contacted.

## Rollback

Revert the commits of this branch. No data, setting or migration to undo; the gate and the portal keep their check (the rule then
compares hostname and port only, as before).

## Open questions (recommendation first)

1. **An `Origin` that disagrees with `Sec-Fetch-Site: same-origin`:** (a) leave it as built - `Sec-Fetch-Site` wins (a browser computes
   both; the public pages' `no-referrer` policy can make a same-origin request carry `Origin: null`, which a stricter rule would
   refuse); (b) refuse whenever an `Origin` is present and is not the secure origin. Recommendation (a).
2. **Compare with the public address setting (`public.base_url`) instead of the Host header:** (a) no, keep the Host (the check runs
   before any database read and before the limits, and behind the tunnel the Host is the hostname the browser asked for); (b) read the
   setting's origin. Recommendation (a).
3. **The method on the gate's checked routes (L-5 follow-on):** the portal exempts GET (read-only, its answer unreadable by another
   origin); the gate checks every method of its cookie routes (all three are POST today). (a) leave the gate as is - stricter, and a
   future cookie-reading GET is refused to another origin too; (b) exempt GET on the gate as on the portal. Recommendation (a).

## Registry lines (for the lead; this row does not edit `management/*.json`)

- `tasks.json`: `ORIGIN-HTTPS-ONLY-2730` - "Public cookie routes (residents' gate, vendor portal): an Origin counts as the page's own
  only when it is https with the request's own hostname and port; another scheme gets 403 cross_site; the gate checks every route of
  its cookie, those that read it too (security review of 2.73, L-5)" - version 2.73, depends on
  `PUBLIC-ORIGIN-SPLIT-2730` and `VENDOR-PORTAL-ORIGIN-CHECK-2730`, state DONE once merged, branch `pilot/ORIGIN-HTTPS-ONLY-2730`,
  change note `docs/changes/ORIGIN-HTTPS-ONLY-2730.md`.
- `test_catalog.json`: `tests/test_origin_https_only_2730.py` - backend, tier M, 25 tests, fixtures only (no device, no tunnel).
