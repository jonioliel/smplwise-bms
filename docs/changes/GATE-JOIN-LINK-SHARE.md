# GATE-JOIN-LINK-SHARE + GATE-LINK-READ-COUNT - the rows' acceptance through the listener, and the download offer's Retry-After

Branch `pilot/GATE-JOIN-LINK-SHARE` (worktree `C:\cloude\wt-GATE-JOIN-LINK-SHARE`), cut from `origin/pilot/TRAIN-2740` (`65c4d9df1`).
Two rows for 2.75: **GATE-JOIN-LINK-SHARE** (P1) and **GATE-LINK-READ-COUNT** (P2). Backend tests, one backend fix and documents: no UI
file, no migration, no setting, no device or site contact. `management/*.json` is not edited (section 7 has the registry lines).

## State and next step

**State: done and pushed; not merged.** Red 2 failed / 10 passed, green 335 passed, all seven mutations caught (section 5).

Next step: the lead merges the branch into the 2.75 train and applies the registry lines of section 7. The open points of section 6 are
answered (1 a, 2 a, 3 a), each as built.

## 1. What was found: both rows were delivered in 2.73.0

Both rows come from the internal review of the public surface of 2.71 (private review of 18.12, findings M1 and M2). They were registered
as BACKLOG on 18.12 and implemented the same week under another row name, which is why the registry still shows them as not started:

| Row | Delivered by | In |
|---|---|---|
| GATE-JOIN-LINK-SHARE | `GATE-PUBLIC-HARDEN-2730` (section 1 of its note: the share `start_link_net`, `join_windows`, `join_problem` in the settings and the gate, the health sentences) and `GATE-JOIN-LIMITS-2730` (the share is two thirds of the building's hour; IPv6 joining by the /48; share refusals on the health page) | 2.73.0 (tag `v2.73.0`), full gate PASS |
| GATE-LINK-READ-COUNT | `GATE-PUBLIC-HARDEN-2730` section 2 (the edge reads `link_read_all`, the routes count it once the link was found) | 2.73.0 |

GATE-PUBLIC-HARDEN-2730 also delivered GATE-JOIN-CODE-EDGES and ADDON-OPTION-TEXT, which are still BACKLOG in the registry too (not part of
this branch).

The acceptance of each row was checked clause by clause against the code at `65c4d9df1`:

| Clause | Where it holds | Test before this branch | This branch |
|---|---|---|---|
| A building's join window is limited per network, one network cannot fill it | `gate_limits.join_windows` (`start_link_net`: two thirds of the building's hour), `gate_app` edge (read) and `r_pair_start` (count) | `test_gate_public_harden_2730.py`, `test_gate_join_limits_2730.py` - **IPv6 test networks only** (`tenants_gate_world.net` is IPv6) | IPv4 through the listener |
| IPv6 counted by a wider prefix (the row says /56) | `gate_limits.join_key`: the /48 since GATE-JOIN-LIMITS-2730 (section 6, point 1) | the network's ten-minute window by the /48; the share's key by unit test only | the share of a building by the /48 through the listener |
| A consistency check between the related settings | `settings_doc._cross_problem` (before a save) and `GateFamily._tune` (before the gate applies a set) | the settings route's 422 | nothing saved on a 422; the gate keeps its windows on a failing set (that path had no test) |
| A health line shows the state | `health_report.tenants_gate_networks_check` ("Shared networks at the residents' gate": share, buildings, installation, networks) | yes | the line through IPv4 and IPv6 refusals, never an address |
| The link-read window counts only after the link is found | the edge reads `link_read_all`; `r_building` and `gate_download.app_release_offer` count it after `resolve` | found and unknown links, small numbers | a found link counted once per read; an unknown link pays only its network; a flood of 600 invented reads in one minute at the default limits |

## 2. The one defect found, and its fix

**The download offer's "slow down" had no `Retry-After`.** `GET /<prefix>/api/app/release` answered each of its link-read refusals - the
network's read window and unknown-link window before the lookup, the installation's window after it - with
`raise GateAnswer(429, "rate_limited", retry_after_s=wait)`. The gate's route handler turns that into a JSON body without headers, so the
wait was in the body only. The first screen (`GET /<prefix>/api/building`) answers the same refusals with the wait in the body **and** in
`Retry-After`, and GATE-PUBLIC-HARDEN-2730 section 2 says "429 with `Retry-After` when it is full" for both routes. Nothing visible broke:
the download page reads only the status (it shows "try again"), and the residents' page falls back to the body when the header is missing
(`resident/api.ts`, `retryAfterOf`). A client or proxy that reads only the standard header got no wait.

Fix (`services/tenants/gate_download.py`, `app_release_offer`): both refusals return the module's own `_slow_down(wait)`, the 429 the
module already uses for the file address. The status, the `code` and `retry_after_s` stay the same, and `Retry-After` is added. Nothing
changes for a request inside the limits.

## 3. Documents

`docs/security/TENANTS_RESIDENT_GATE.md` section 7, the limits table:

- The row "Unknown or dead building links, per client network | 20 a minute; installation-wide 300 a minute" read as if unknown links had an
  installation-wide window. It becomes three rows: building-link reads per network (60 a minute), building-link reads for the whole
  installation (300 a minute, counted only once the link was found, the same "slow down" with `Retry-After` on both routes), and unknown
  links per network (20 a minute, then that network's building-link requests wait).
- The `pair/start` per-network row names the IPv4 /24, and says that the /48 holds for the share of a building's window too.

## 4. What does not change

- Every limit, window and default: 20 joins in ten minutes and 100 a day per network, 40 an hour per network per building, 60 an hour per
  building, 300 an hour for the installation; 60 link reads a minute per network, 300 for the installation, 20 unknown links a minute per
  network.
- The keys: IPv4 by the listener's /24, IPv6 joining by the /48, every other window by the listener's key.
- Where a window is read and where it is counted, and the health line's sentences and meta.

## 5. Tests

Two new files, written first and committed alone (`1be398918`):

- `smplwise_vms/backend/tests/test_gate_join_link_share_2750.py` (8 tests, AT-GATE-JOIN-LINK-SHARE-1): IPv4 - two addresses of one /24 share
  the network's ten-minute window and its share of a building's hour, another /24 and another building are not touched, the health line
  counts the share and the network without an address; the IPv4 keys are the /24 and never widened; IPv6 - forty /56 networks of one /48 fill
  one share, a /64 of the same /48 waits, another /48 joins; the IPv6 share keys; the settings refuse an inconsistent set and save nothing; the
  gate keeps its join windows (and logs the rule) when a set fails the check; a consistent raised set reaches every join window; the health
  line is green when quiet and again after 24 hours.
- `smplwise_vms/backend/tests/test_gate_link_read_count_2750.py` (4 tests, AT-GATE-LINK-READ-COUNT-1): a found link is counted once per read
  on both routes, and both answer a full window with the same "slow down" and `Retry-After`; an unknown link (well-formed or malformed)
  spends nothing of the installation's window; it still pays the caller's network (that /24 waits a minute, another network does not); a
  flood of 600 invented reads from 30 networks in one minute, twice the installation's window, leaves that window holding only the found
  reads, and a resident of a fresh network opens the first screen and the download offer.

The red step could not fail where the behaviour was already on the base. To show that the new tests do hold the behaviour, each clause
was also broken on purpose in a throw-away worktree of the branch head (never committed), and the new files were run against it
(section 5.2).

Where it ran: every pytest run on the test server, in one job through its slot queue (`~/work/slotb.sh`, the lead's rule update of
20.12 01:05: the workstation was full), in throw-away worktrees of the pushed commits (`~/work/GATE-JOIN-LINK-SHARE-<sha>`, removed
afterwards), Python 3.12.3 of the server's repository venv. ruff 0.17.5 on this workstation.

### 5.1 Red and green

| Run | Commit | Files | Result |
|---|---|---|---|
| Red, before the code | `1be398918` | the two new files | **2 failed, 10 passed** (60 s), as expected: `test_a_found_link_is_counted_once_per_read_on_both_routes` and `test_an_unknown_link_still_pays_the_callers_network`, both on the download offer's 429 without `Retry-After`. The other ten hold behaviour that was already on the base (section 1) |
| Green | `1698e2433` | the two new files and nine row files: `test_gate_public_harden_2730.py`, `test_gate_join_limits_2730.py`, `test_gate_edge_visibility_2730.py`, `test_health_report.py`, `test_tenants_gate_attacks_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_answers_a_2690.py`, `test_tenants_link_2690.py`, `test_tenants_android_2690.py` | **335 passed**, 0 failed (4 min 24 s) |
| ruff | `1be398918`, `1698e2433` | the new test files, `gate_download.py` | All checks passed (workstation) |

### 5.2 Mutations (the new files against a deliberately broken copy)

Each mutation was applied to a throw-away worktree of `1698e2433`, the two new files were run, and the worktree was restored (`git checkout`, then a clean `git status`) before the next one. Every mutation was caught.

| Mutation | What it breaks | Result | Failing tests |
|---|---|---|---|
| `v6_prefix_64` | `JOIN_V6_PREFIX = 64`: IPv6 joining by the /64 | caught: 2 failed, 10 passed | `test_ipv6_the_share_of_a_building_is_counted_per_48`, `test_ipv6_share_keys_group_by_the_48` |
| `share_per_link_only` | the share's key drops the network: one share for the whole building | caught: 4 failed, 8 passed | both IPv4 tests, both IPv6 tests |
| `share_is_whole_building` | `NET_SHARE = (3, 3)`: one network may take the whole building's hour | caught: 4 failed, 8 passed | the IPv4 and IPv6 share tests, `test_the_settings_refuse_an_inconsistent_set_and_save_nothing` (the windows after it), `test_a_consistent_raised_set_is_applied_to_every_join_window` |
| `gate_skips_check` | `_tune` applies a set without `join_problem` | caught: 1 failed, 11 passed | `test_the_gate_keeps_its_join_windows_when_a_set_fails_the_check` |
| `settings_skip_check` | the settings save without the join-window rule | caught: 1 failed, 11 passed | `test_the_settings_refuse_an_inconsistent_set_and_save_nothing` |
| `health_drops_share` | the health line never counts share refusals | caught: 3 failed, 9 passed | the IPv4 and IPv6 share tests, `test_the_health_line_is_green_when_quiet_and_again_after_a_day` |
| `link_read_all_at_edge` | the installation's link-read window counted before the lookup, on both routes (the 2.71 code) | caught: 3 failed, 9 passed | `test_a_found_link_is_counted_once_per_read_on_both_routes`, `test_an_unknown_link_spends_nothing_of_the_installations_window`, `test_a_flood_of_unknown_links_never_exhausts_the_installations_window` |

Machine: the test server, slot B, one job `~/work/gjls-job.sh` (23:19-23:29 UTC, 19.12; 01:19-01:29 local, 20.12). The job, its mutation helper, its output and its three worktrees were removed afterwards.

NOT_RUN:

- The runner entry check (it runs by itself after the push) and the 2.75 train's full gate. Command when the lead runs it: the train's full
  gate as in the release procedure (`bash private/handoff-package/scripts-2026-12-15/r.sh '<the r2700g1.sh wrapper> --full <the 2.75 train
  branch>'`, SHARDS=3, PW_SLOTS=10).
- The full backend suite (the PC rule: only the row's files).
- Any UI lane: no UI file changed, so no screenshots and no pixel baselines.
- Any real phone, carrier network, IPv4 or IPv6 site, tunnel or browser: documentation addresses only.

## 6. Open points (built with the recommendation)

The lead's answers of 20.12: 1 a, 2 a, 3 a (the lead registers the separate row of point 3). Nothing more to build here.

1. **The IPv6 prefix of joining: the row says /56, the product counts by the /48.** The row's text was copied on 18.12 from the review's
   recommendation ("by /56 or by /48, as the reading pool already does"). On 19.12 GATE-JOIN-LIMITS-2730 chose the /48 (the prefix of the
   shared reading pool and the usual largest assignment to one site), and 2.73.0 shipped it after a full gate. A /56 would let one site that
   holds a /48 count as 256 networks and fill a building's window by itself - the very thing this row closes. Recommended: (a) keep the /48,
   as built, and the lead corrects the row's acceptance text to "/48" when it applies section 7; (b) go back to the /56 (a code change in
   `gate_limits.JOIN_V6_PREFIX` and its tests).
2. **The gate's own consistency refusal is told in the log only.** When the gate refuses to apply a set (`_tune`), it keeps its windows and
   writes a warning; the health page says nothing. Today no stored set can reach it: the settings refuse such a set before they save it, a
   stored set that breaks a rule reads as the defaults, and every value in range passes the check (tested). Recommended: (a) leave it as a
   log line - it only guards a later code change, which the range test would catch first; (b) a sentence on the health line "the gate's
   join settings were not applied".
3. **Outside these rows, for the record:** the windows other than joining (link reads, unknown links, the page) still count an IPv6 client by
   its /64, so one holder of a /48 can fill the gate's tracking table and push new clients onto the shared slow series (review N4, "known
   from earlier reviews" in the 18.12 review). Recommended: (a) a separate row, with its own decision on which windows move to the /48;
   (b) nothing.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `GATE-JOIN-LINK-SHARE`: `status` BACKLOG -> REVIEW; `commit` `<this branch's head>`; `acceptance`: "/56" ->
  "/48" (open point 1, recommendation a); `evidence` += "2026-12-20: delivered in 2.73.0 by GATE-PUBLIC-HARDEN-2730 and GATE-JOIN-LIMITS-2730
  (IPv6 joining by the /48). pilot/GATE-JOIN-LINK-SHARE (1be398918 the row's acceptance tests, 1698e2433 the download offer's Retry-After,
  docs head): tests/test_gate_join_link_share_2750.py (8) green on the base and at the head, each clause caught by a deliberate mutation
  (7 of 7); with the nine row files 335 passed on the test server. Runner and full gate NOT_RUN. docs/changes/GATE-JOIN-LINK-SHARE.md".
- `management/tasks.json`, `GATE-LINK-READ-COUNT`: `status` BACKLOG -> REVIEW; `commit` `<this branch's head>`; `acceptance`: "target
  version 2.73" -> "delivered in 2.73.0; the download offer's Retry-After in 2.75"; `evidence` += "2026-12-20: delivered in 2.73.0 by
  GATE-PUBLIC-HARDEN-2730 section 2. pilot/GATE-JOIN-LINK-SHARE: tests/test_gate_link_read_count_2750.py (4) - red on the base (2 failed,
  10 passed with the other file), green at 1698e2433 (335 passed with the row files); the download offer's 429 now carries Retry-After (gate_download.app_release_offer). Runner and full gate NOT_RUN.
  docs/changes/GATE-JOIN-LINK-SHARE.md".
- `management/test_catalog.json`, `AT-GATE-JOIN-LINK-SHARE-1`: stays NOT_RUN until the runner run; `expected`: "/56" -> "/48"; `notes` +=
  "Test-server run 2026-12-20 (slot B): tests/test_gate_join_link_share_2750.py green at 1698e2433 (335 passed with the row files), 7 of 7 mutations caught; entry check and full gate NOT_RUN." Evidence file:
  `smplwise_vms/backend/tests/test_gate_join_link_share_2750.py`.
- `management/test_catalog.json`, `AT-GATE-LINK-READ-COUNT-1`: stays NOT_RUN until the runner run; `notes` += "Test-server run
  2026-12-20 (slot B): tests/test_gate_link_read_count_2750.py red on 1be398918 (2 failed: the download offer's Retry-After), green at 1698e2433; entry check and full gate NOT_RUN."
  Evidence file: `smplwise_vms/backend/tests/test_gate_link_read_count_2750.py`.
- Optional, for the lead: GATE-JOIN-CODE-EDGES and ADDON-OPTION-TEXT were delivered by the same GATE-PUBLIC-HARDEN-2730 (its sections 3 and 4)
  and are still BACKLOG.

## 8. Migration and rollback

No migration, no stored data, no setting added or renamed. Rollback: revert the branch's commits; the limiter's memory is rebuilt at the
next start.
