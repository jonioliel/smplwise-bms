# GATE-WINDOWS-V6-48-2750 - the per-network windows of the residents' gate count IPv6 by a prefix: joining /48, the others /56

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

First version (`3b2d705a8`): every per-network window by the /48. The independent review (M3-1, 2026-12-20) found that too wide: the
values of the other windows are set for one household, neighbours of one provider share a /48, so a /48 put them in one window (10
code verifications a minute, 30 downloads an hour for all of them), and one client could fill the request-body window of the whole /48
and get an Android resident thrown out when the 15-minute session was renewed. Decision (owner, review option 1a): the other windows
count by the /56, joining keeps the /48, IPv4 stays the /24.

* `gate_limits.net_key` (IPv6 by its /48; `join_key` is the same function) is the key of joining, the reading pool and the download slots.
  `gate_limits.window_key` (IPv6 by its /56, `WINDOW_V6_PREFIX`) is the key of every other per-network window. A /48 now holds at most 256
  series per window, not 65,536.
* `gate_limits.NET_WINDOWS` names the windows whose key is a bare client network, `JOIN_NET_WINDOWS` (`start_net`) those by the /48.
  `GateLimiter.admit` (checks and `also_over`), `over` and `fail` map the key through `_k`, so no caller can forget it and the routes
  need no change. The windows of a building link, the installation and a device are untouched; a network's share of a building's window
  (`start_link_net`) keeps `share_key` (the /48).
* `docs/security/TENANTS_RESIDENT_GATE.md` section 7: the /56 and the /48, the window table completed, the download value corrected from
  6 to the code's 30 an hour (an older mismatch, review I-2), and the known limit for 6to4 / Teredo (L3-1).
* `tests/test_tenants_link_2690.py`: one existing test read the page window's series under the /64; it now reads it under `window_key`.

IPv4 is unchanged. Known limit (L3-1): 6to4 (`2002::/16`) and Teredo (`2001:0::/32`) addresses are not folded to the IPv4 /24; rare, and
the key only bounds the table.

## 3. Tests (`smplwise_vms/backend/tests/test_gate_windows_v6_48_2750.py`)

* The key functions: `net_key` /48, `window_key` /56, IPv4 and `unknown` as they are, the reading pool and the download slots equal `net_key`.
* For each of the nine windows other than joining: /64s of one /56 are one network, a neighbour household (another /56 of the same /48)
  and another /48 are other networks; admitted requests share a window by the /56.
* Joining: /56s of one /48 still share the window; another /48 does not.
* IPv4 /24 for all ten windows; 2,000 /64s make a handful of series; through the gate: the page, the unknown-link and the link-read
  windows with a neighbour household that is not held.

Every address is a documentation address (2001:db8::/32, 192.0.2.0/24, 198.51.100.0/24).

## 4. What ran

Machine: the workstation (the test server was not available for this round), the main checkout's `.venv` python, pytest directly on the
two files, no queue.

* **First version** (server): red `8d2faa1e6` 23 failed; green `3b2d705a8` all dots with the wide gate neighbours, ruff clean; 9 of 10
  window mutations caught (see the first note's evidence in git history, commit `f73b442bb`).
* **Review round (M3-1), red** `dbdd1c260` (tests only): `test_gate_windows_v6_48_2750.py` 20 failed, 13 passed (the 13 are the IPv4 cases,
  the join case and the table case that held before).
* **Review round, green** `3f76edaf0`: `test_gate_windows_v6_48_2750.py` and `test_gate_join_limits_2730.py`: 39 passed. ruff (workstation)
  clean on `gate_limits.py`, the line file and `test_tenants_link_2690.py`.
* **Mutations** (line file, section 5).
* **NOT_RUN** (server unavailable): ruff on the whole `smplwise/services/tenants`; the wide neighbours (`test_gate_public_harden_2730.py`,
  `test_tenants_link_2690.py`, `test_tenants_answers_a_2690.py`, `test_tenants_gate_attacks_2690.py` and every `tests/test_*gate*.py`):
  `cd smplwise_vms/backend && ~/work/slotb.sh ~/smplwisebms/.venv/bin/python -m pytest -o addopts= -q tests/test_gate_public_harden_2730.py tests/test_tenants_link_2690.py tests/test_tenants_answers_a_2690.py tests/test_tenants_gate_attacks_2690.py $(ls tests/test_*gate*.py)`;
  the runner and the full gate.

## 5. Mutations

Review round, on `3f76edaf0`, the line file, each restored with `git checkout` (tree clean after):

| Mutation | Result |
|---|---|
| the other windows by the /48 (`WINDOW_V6_PREFIX = 48`) | caught: 20 failed, 13 passed |
| everything by the /64 (both prefixes 64) | caught: 23 failed, 10 passed |
| joining by the /56 too (`JOIN_V6_PREFIX = 56`) | caught: 3 failed, 30 passed |
| `JOIN_NET_WINDOWS` empty (joining by the /56 through the window key) | caught: 2 failed, 31 passed |

First version: 9 of the 10 windows dropped from `NET_WINDOWS` (all but `exchange_net`, whose sed did not apply) were each caught.

## 6. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `GATE-WINDOWS-V6-48-2750`: `status` REVIEW; `commit` the branch head; `evidence` per section 7.
- `management/test_catalog.json`, `AT-GATE-WINDOWS-V6-48-2750-1`: the line file `smplwise_vms/backend/tests/test_gate_windows_v6_48_2750.py`;
  stays NOT_RUN for the runner and the full gate.

## 7. Evidence of the first version (the review round is in sections 4 and 5)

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
