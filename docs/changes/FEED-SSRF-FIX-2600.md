# FEED-SSRF-FIX-2600 - review fixes for the WisKey feed SSRF guard

Branch `pilot/FEED-SSRF-FIX-2600`, from `origin/release/2600-all` at `790933d92`. Not merged. PC only (the runner was busy with
WisKey runs and was not used). Review: `private/planning/review_feed_ssrf_2600.md` (critical 0, high 0, medium 2, low 5).

## What changed

### M1 - no name lookup while the write lock is held

- `services/wiskey_feed.update_settings`: the lookup of a new source address (`save_problem`) runs inside `db.unlocked(conn)`, the
  `db.py` rule for network-bound phases. Nothing has been written at that point, so handing the lock on commits nothing. After the
  lock is taken back, the config, the stored address and the lab-site rule are read again, because another writer may have changed
  them in between.
- Partner webhooks (small, same pattern): `check_url` parses and checks the syntax under the lock, and resolves under
  `db.unlocked(conn)`. The callers write nothing before it (their refusals are raised earlier). After the lookup, `create_endpoint`
  checks the client state and the endpoint count again (`_room_for_endpoint`). `update_endpoint` reads the endpoint again and refuses
  with 404 if it was disabled meanwhile, so a URL change can never revive a disabled endpoint.

### M2 - the pin falls back across every checked address

- `ssrf.check_all(target, ...)` returns every resolved address in the resolver's order, without duplicates. Every one has passed the
  address rules, and one refused answer still refuses the whole name. `ssrf.check` returns `check_all(...)[0]`, so the partner callers
  are unchanged. `ssrf.screen` is the part that needs no lookup (extra names, IP literal).
- `_PinnedBackend.connect_tcp` tries the checked addresses in order and stops on the first that connects. On
  `httpcore.ConnectError` / `ConnectTimeout` it moves to the next one and re-raises the last failure. The lookup and the attempts
  share the connect timeout. An address gets an equal share of what is left, at least `CONNECT_TRY_MIN_S` (3 s), and the last one
  gets whatever remains.

### L1 - honest codes for redirect targets

- `_vet_hop(client, url, invalid)`: `refused_name` / `refused_address` give `feed_url_refused`, and `dns` gives `feed_offline`.
  `syntax` / `scheme` / `port` now give the caller's code:
  - a redirect target gives `redirect_refused`;
  - a package address gives `entry_url_invalid`;
  - the index address keeps `feed_url_refused`. It passed the same parser when it was saved, so a syntax refusal cannot happen
    there in practice.
- A `#fragment` in a `Location` is stripped before the check.
- A redirect target may be up to `HOP_URL_MAX = 8192` characters (`ssrf.parse(..., max_len=)`), for a pre-signed object-storage
  query. A saved address stays capped at 512 characters and a package address in the index at 2048.
- Not changed: an underscore in a host name (a legacy bucket name) is still refused, now as `redirect_refused` /
  `entry_url_invalid`. `docs/wiskey/FEED_PROTOCOL_v1.md` §6 documents the limits and the host-name rule.

### L2 - fewer lookups, bounded in time

- `Guard.own()` lists this machine's addresses (its interfaces, plus what its own name resolves to) once per Guard. That is once
  per run (`_client(Guard.of(settings))`) or once per save. If it does not answer in time, the result is `dns`: it fails closed and
  is not cached.
- On the real (pinned) transport, `_vet_hop` does no lookup. It runs `Guard.screen` only: syntax, scheme, port, refused names and an
  IP literal's address. The connect-time check is the one that decides. A transport that does not pin (the tests' `MockTransport`)
  still gets the full check per hop. Result: one lookup of the target name per new connection (it was 2), and one lookup of this
  machine's name per run (it was 2 per hop).
- Every lookup runs in a daemon worker thread with a bound (`RESOLVE_TIMEOUT_S` = 10 s, or what is left of the connect timeout).
  No answer in time counts as no answer.

### L3 - this installation's own interface addresses

`ssrf.LOCAL_ADDRESSES` now defaults to `connection_probe.LOCAL_ADDRESSES` (`_interface_addresses`, read from `/proc`, with no network
call, never raises, and empty where the system does not list them). It is looked up per call, so tests that replace either seam
are honoured. This also applies to the partner webhooks. Not done: refusing the resolved addresses of the `extra_names` hosts
(follow-up).

### L5

`ANY_PORT = range(1, 65536)`. `ssrf.parse(ports=)` is typed `Container[int]`.

### L4 - tests (`tests/test_wiskey_feed_ssrf_2600.py`)

- The fake TLS step records the context: `verify_mode == CERT_REQUIRED` and `check_hostname` are asserted.
- A redirect through the real pinned transport, with a scripted HTTP/1.1 socket layer:
  - a 302 to a name that resolves to a private address is refused at connect time, with no second connect;
  - a 302 to a public host is followed, with no fragment in the request, the right `Host`, and no license header.
- M2:
  - the first address (IPv6, no route) fails and the second connects, with the timeout shares asserted;
  - when every address is down, the last `ConnectError` is raised;
  - a private answer among them refuses the name before any connect;
  - `ssrf.check` vs `check_all`.
- The former test "rebinding between hop check and connect" is replaced, because the hop check no longer resolves on the real
  transport. The new test shows one lookup per connection, the first (public) answer connected, the retry's private answer refused
  with no socket, and one lookup of this machine's name per run.
- L1: `:0` port and underscore-host redirects give `redirect_refused`, and a private one gives `feed_url_refused`. A 3000-character
  pre-signed redirect with a `#fragment` is followed. An underscore-host package address gives `entry_url_invalid`.
- M1: while a new address's lookup is blocked, another writer's transaction completes within the bound (under 5 s; without the fix
  it would wait the full 10 s busy timeout and fail). The PUT then succeeds.
- L2: a lookup that does not answer within `RESOLVE_TIMEOUT_S` gives `feed_url_unresolved`. This machine's addresses are looked up
  once per Guard, and `screen` does no lookup.
- L3: the default seam and an interface address are refused. L5: `ANY_PORT` is a range.

## Files

- `smplwise_vms/backend/smplwise/services/partner/ssrf.py`
- `smplwise_vms/backend/smplwise/services/partner/webhooks.py`
- `smplwise_vms/backend/smplwise/services/wiskey_feed.py`
- `smplwise_vms/backend/tests/test_wiskey_feed_ssrf_2600.py`
- `docs/wiskey/FEED_PROTOCOL_v1.md`
- this note

## Test results (PC, workstation venv, Python 3.12, `SW_WIRE_STRICT=1`)

- `pytest tests/test_security.py tests/test_wiskey_feed_2600.py tests/test_wiskey_feed_ssrf_2600.py tests/test_partner_api_113.py
  tests/test_no_ip_literals.py tests/test_audited_refusals_sa2_04.py tests/test_i18n_errors_en_2520.py -p no:cacheprovider -rfE`
  (from `smplwise_vms/backend`): **exit 0, 250 passed, 0 failed**. pytest printed no summary line under this project's options, so
  the count comes from the progress markers. The exit status is pytest's own, read with no pipe.
- `tests/test_no_ip_literals.py` was run again after this note and the doc change were staged (it reads `git ls-files`): **exit 0,
  2 passed**.
- Backend lint: `scripts/gate/lint_backend.py --root . --strict` (ruff F, blocking lane) gave **0 findings** (ruff 0.17.5). The repo
  lints the package only, and it has no type-check lane.
- Not run: the frontend (no frontend change), the full backend suite, and the runner gate.

## Known limits and follow-ups

- L3 rest: the resolved addresses of the home system's host and the remote-access host are refused by name only, not by address.
- A daemon resolver thread whose lookup outlives its bound ends when the system resolver gives up. It holds no lock and no
  connection.
- No partner-specific M1 regression test was added. The partner suite was run as a regression check.
- Rollback: revert the commit. There is no schema, setting or wire change.
