# GATE-WINDOWS-V6-48-2750 - every per-network window of the residents' gate counts IPv6 by the /48

Branch `pilot/GATE-WINDOWS-V6-48-2750` (worktree `C:\cloude\wt-gatev6`), cut from `origin/main` (`3d189c7b5`, v2.73.0). Row for 2.74,
priority P3, backend. Source: the review of `pilot/GATE-JOIN-LINK-SHARE` (`ed591992f`), which found that after GATE-JOIN-LIMITS-2730 only
the join window counted by the /48. Backend, one security-document sentence and tests: no UI file, no migration, no setting, no device or
site contact. `management/*.json` is not edited (section 6).

## 1. Root cause

The listener hands the gate a client network as an IPv4 /24 or an IPv6 /64. GATE-JOIN-LIMITS-2730 added `join_key` (IPv6 by its /48) and
used it for `start_net` and the share of a building's join window. Every other window counted per client network still used the /64
as given: the page and unmatched paths (`static_net`), the building-link read (`link_read_net`), unknown links (`unknown_link_net`),
`pair/verify`, the session exchange, session requests, bodies, slow bodies and the app package download. One host with a /48 holds 65,536
/64 networks, so it could make 65,536 series in each of those windows and fill the limiter's table (`max_keys`, then the shared slow
series every newcomer is moved to). The same /48 rule was also written twice more, in `gate_app._reading_key` (the reading pool) and
`gate_download._share_key` (the download slots).

## 2. Change

* `gate_limits.net_key` is the one function: IPv6 by its /48 (`JOIN_V6_PREFIX`), any other key (an IPv4 /24, `unknown`) as it is.
  `join_key` is the same function under its old name; `_reading_key` and `_share_key` now call it.
* `gate_limits.NET_WINDOWS` names the windows whose key is a bare client network. `GateLimiter.admit` (checks and `also_over`), `over` and
  `fail` map the key of those windows through `net_key`, so no caller can forget it and the routes need no change. The windows of a
  building link, the installation and a device are untouched; a network's share of a building's window (`start_link_net`) keeps
  `share_key`, which already uses `net_key`.
* `docs/security/TENANTS_RESIDENT_GATE.md` section 7 says every per-network window counts IPv6 by the /48 and IPv4 by the /24.
* `tests/test_tenants_link_2690.py`: one existing test read the page window's series under the /64; it now reads it under `net_key`.

IPv4 is unchanged (the /24 key is used as it is). The trade-off is the one GATE-JOIN-LIMITS-2730 already accepted for joining: phones of
one carrier that share a /48 now also share the page, read and verify windows, as behind IPv4 carrier NAT.

## 3. Tests (`smplwise_vms/backend/tests/test_gate_windows_v6_48_2750.py`)

* `net_key` is one function for every window, the reading pool and the download slots.
* For each of the ten windows: different /64s of one /48 are one network, another /48 is another network; admitted requests share a
  window; IPv4 is still counted by its /24 under its own key.
* Many /64s of one /48 make one series, not one each.
* Through the gate: the page window, the unknown-link window and the link-read window count the /48.

Every address is a documentation address (2001:db8::/32, 192.0.2.0/24, 198.51.100.0/24).

## 4. What ran

Section 7.

## 5. Mutations

For each of the ten windows: the window dropped from `NET_WINDOWS` - the line file fails (caught). Also: the reading pool and download
delegates made to return the network as it is (the /64) - caught; `net_key` back to the /64 - caught; `net_key` made a no-op - caught.

## 6. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `GATE-WINDOWS-V6-48-2750`: `status` REVIEW; `commit` the branch head; `evidence` per section 7.
- `management/test_catalog.json`, `AT-GATE-WINDOWS-V6-48-2750-1`: the line file `smplwise_vms/backend/tests/test_gate_windows_v6_48_2750.py`;
  stays NOT_RUN for the runner and the full gate.

## 7. Evidence

Machine for every line: the test server (slot B queue, `.venv` python, worktree per sha, removed after). The workstation ran only ruff.

* **Red** (`8d2faa1e6`, tests only): the line file `test_gate_windows_v6_48_2750.py` - 23 failed: the `net_key` test, `two_64s` x10 windows,
  `admitted_requests` x8 windows, the table-fill test and the three gate tests (page, unknown link, link read). The 10 IPv4-/24 cases
  are not in the failed list (derived: 33 cases by construction, 23 failed, so 10 not failed); the pass count line was not printed by
  the server's pytest options, see NOT_RUN below.
* **Green** (`3b2d705a8`): the line file, `test_gate_public_harden_2730.py`, `test_gate_join_limits_2730.py`, `test_tenants_link_2690.py`,
  `test_tenants_answers_a_2690.py`, `test_tenants_gate_attacks_2690.py` and every other `tests/test_*gate*.py`: one run, every test a
  dot, no failure or error, 100%; the final count line was cut by `tail` and is not quoted. ruff (server, 0.17.x) on
  `smplwise/services/tenants`, the line file and `test_tenants_link_2690.py`: clean. ruff on the workstation: clean.
* **Mutations**: 9 of the 10 windows (all but `exchange_net`) dropped from `NET_WINDOWS` - each caught by its own case; `exchange_net`'s
  sed did not apply (the name ends its line) and was queued again; the delegate and `net_key` mutations (3) caught.
* **NOT_RUN**: the runner and the full gate. The exact pass counts, and the `exchange_net` mutation, if not completed in the session
  that wrote this note: `cd smplwise_vms/backend && ~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q tests/test_gate_windows_v6_48_2750.py`
  and the same with `exchange_net` removed from `NET_WINDOWS` and `-k exchange_net`.

Registry rows for the lead (REVIEW, AT):

- `GATE-WINDOWS-V6-48-2750`: status BACKLOG -> REVIEW, commit = this branch's head, evidence = the Red/Green/Mutations lines above.
- `AT-GATE-WINDOWS-V6-48-2750-1`: NOT_RUN until the runner; notes = "server run 2026-12-20: line file and the gate neighbours green, ruff clean".

## 8. Migration and rollback

No migration, no stored data, no setting. Rollback: revert the branch's commits; the limiter's memory is rebuilt at the next start.
