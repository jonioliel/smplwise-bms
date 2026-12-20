# GATE-JOIN-LIMITS-2730 - one network's share of a building's join window, its refusals on the health page, IPv6 joining by the /48

Branch `pilot/GATE-JOIN-LIMITS-2730` (worktree `C:\cloude\wt-joinlimits`), cut from `origin/pilot/GATE-EDGE-VISIBILITY-2730`
(`ec115a565`), which sits on `pilot/GATE-PUBLIC-HARDEN-2730`. Row for 2.73, priority P1. Source: an internal review of the public
surface of 2.73 (two medium findings about the join limits of GATE-PUBLIC-HARDEN-2730). Backend, health text and documents only: no UI
file, no migration, no setting, no device or site contact. `management/*.json` is not edited (section 7).

## State and next step

**State: implemented and pushed; not merged.** Section 5 lists what ran and what did not.

Next step: the lead merges the branch into the 2.73 train after `pilot/GATE-EDGE-VISIBILITY-2730` (it sits on that branch). The branch
`pilot/HEALTH-PUBLIC-LINES-2730` sits on this one.

## 1. Root cause

**The share's shape.** GATE-PUBLIC-HARDEN-2730 gave one client network a share of a building link's join window (`start_link_net`)
so that one network never fills a building's window by itself. The share was a third of the building's hour, counted over an hour, while
the network's own limit (`gate.join_per_10min`) is counted over ten minutes. At the default settings that is 20 an hour per building,
where before that row one network could join 20 in ten minutes and 60 an hour. The owner's premise for the wide per-network setting
(answer Q5) is that the residents of one cellular carrier look like one network, so on a busy evening resident 21 of that carrier, and
everyone after, waited up to an hour. That row's change note said that a raised setting "means what it says"; it held for the first ten
minutes only.

**The refusals were invisible.** The limiter remembered a full network window (`_capped`) and a full building or installation window
(`_window_full`), but not a refusal by the share. The health line "Shared networks at the residents' gate" stayed green while residents
were refused, and nothing told the administrator that raising the setting would help.

**IPv6.** Joining counted an IPv6 client by its /56. A site that holds a wider assignment could still be counted as many networks, so a
few sites could fill a building's window. The shared reading pool of the same gate already counts IPv6 by the /48.

## 2. Change

- `services/tenants/gate_limits.py`
  - `NET_SHARE = (2, 3)`: the share is two thirds of the building's join hour. With the network's own ten-minute window, which already
    holds in every building, one network joins at the default settings **20 in ten minutes and 40 an hour per building**, and leaves
    20 of the building's 60 to the other networks. `join_windows` derives it from the setting (`BUILDING_PER_NET = 3` ten-minute limits
    make the building's hour, at least 60): a raised `gate.join_per_10min` holds for ten minutes, and the hour grows with it (50 gives
    50 in ten minutes and 100 an hour per building of 150). The share has one window, the hour: a ten-minute window of the setting's
    value inside the share would repeat `start_net` (same key, same count) and only mark the same refusal twice.
  - `join_problem`: `share_above_two_thirds` replaces `share_above_third`; the other two rules are unchanged. Every value in the
    settings' range passes it (tested).
  - The limiter remembers a refusal by the share like a full building window: `FULL_TRACKED` holds `start_link_net`, the key kept is the
    building link's hash only (`share_building` drops the network part), for 24 hours, at most `CAPPED_MAX` links.
    `join_windows_full()` returns `shares`: in how many building links one network's share refused a request.
  - `share_key(link_hash, net)` and `share_building(key)` live with the limiter; `gate_app.share_key` calls it.
  - `JOIN_V6_PREFIX = 48` (section 3).
- `services/health_report.py` + `health_report_text.py`: the line "Shared networks at the residents' gate" adds one sentence, as an orange
  warning (never the banner, owner rule 10.12): "In the last 24 hours one network reached its share of a building's join request limit
  ({n} buildings), probably many residents behind one cellular network, and the limit can be raised in Settings › Tenant Relations ›
  The gate." Hebrew and English; `share_full` in the line's meta. A count of buildings only, never a link or a network.
- `services/tenants/gate_app.py`, `services/tenants/settings_doc.py`: comments and the `share_key` delegation only.
- `docs/security/TENANTS_RESIDENT_GATE.md` section 7: the share, the prefix and the health sentence.
- `docs/changes/GATE-PUBLIC-HARDEN-2730.md`: the sentence about a raised setting is corrected in place, with a pointer here.

## 3. Why the /48 for IPv6 joining

- The gate's shared reading pool already counts an IPv6 client by its /48 (`gate_app._reading_key`, round-2 review R2). Joining now
  counts alike; a test pins that both give the same key for the same client.
- The /48 is the usual largest assignment to one site, so one site counts as one network however its addresses are split.
- The cost: many phones of one carrier may share a /48, as they share an address behind IPv4 carrier NAT. That is exactly the case the
  per-network setting was widened for (owner answer Q5), and the share above keeps such a carrier from being stopped at 20 an hour.
- IPv4 is unchanged (the listener's /24), and so is any key that is not an address.

## 4. What does not change

- The building's window (60 an hour at the default settings) and the installation's (300 an hour), and their derivation.
- Where the windows are read and counted: the edge reads the share before any database read, the route counts it once the link resolved
  (a made-up link spends none of it, as round-3 review G5).
- The network's own window and its health count (`capped_networks`).

## 5. Tests

New file `smplwise_vms/backend/tests/test_gate_join_limits_2730.py` (6 tests), written first, and the GATE-PUBLIC-HARDEN tests whose
numbers change (`test_gate_public_harden_2730.py`: the share's numbers, the consistency rule's name, and the two IPv6 tests rewritten
without the old prefix - their /48 versions are in the new file).

All runs on this workstation through the PC-wide heavy-job queue (`run_heavy.sh`), Python 3.12 of the repository's venv; ruff 0.17.5.

| Run | Commit | Files | Result |
|---|---|---|---|
| Red, before the code | `761f287c7` (the red tests, a snapshot) | `test_gate_join_limits_2730.py`, `test_gate_public_harden_2730.py` | **9 failed, 12 passed** (21): all 6 new tests and the 3 GATE-PUBLIC-HARDEN tests whose numbers change; the two rewritten IPv6 tests pass on the old code (they hold for any prefix wider than the /64) |
| Green 1 | `2ef57a705` | the two above, `test_gate_edge_visibility_2730.py`, `test_health_report.py`, `test_tenants_gate_attacks_2690.py`, `test_tenants_answers_a_2690.py`, `test_tenants_gate_2690.py`, `test_i18n_backend_2490.py`, `test_count_forms_2660.py` | **1 failed**, the rest passed (the totals line was not printed: a doubled `-q`): `test_the_join_windows_are_consistent_for_every_setting_in_range` still built its refused case with the old share (a ten-minute limit of 40 fits in the new share of 40). Fixed in the test (`f7146c64f`: 41) |
| Green 2 | `f7146c64f` | `test_gate_public_harden_2730.py`, `test_gate_join_limits_2730.py` | **21 passed** |
| Green 3 (in HEALTH-PUBLIC-LINES-2730) | `1c6f51231` (contains `f7146c64f`) | the nine files of green 1 and four more (section 5 of HEALTH-PUBLIC-LINES-2730.md) | **388 passed** |
| ruff | `2ef57a705`, `f7146c64f` | the changed Python files | All checks passed |

NOT_RUN:

- The runner entry check and the 2.73 train's full gate (the server is off for this wave). Command when it is on: the train's full
  gate as in the release procedure (`bash private/handoff-package/scripts-2026-12-15/r.sh '<the r2700g1.sh wrapper> --full <the
  2.73 train branch>'`, SHARDS=3, PW_SLOTS=10).
- Any real phone, carrier network or IPv6 site: the counts are tested with documentation addresses only.

## 6. Open points (built with the recommendation)

1. **The share's shape.** Built: one window of an hour, two thirds of the building's (40 at the default settings); the ten-minute
   shape comes from the network's own window (`start_net`, 20 in ten minutes), which already holds in every building. Not built: a
   second, ten-minute share window - it would repeat `start_net` and record the same refusal twice.
2. **IPv6 by the /48.** Built: the prefix of the shared reading pool and the usual largest assignment to one site. The cost: phones of
   one carrier that share a /48 count as one network, as they do behind IPv4 carrier NAT; the per-network join settings were widened
   for that (owner answer Q5) and the share leaves a third of the building's hour to the other networks.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `GATE-JOIN-LIMITS-2730`: `status` BACKLOG -> REVIEW; `commit` `<this branch's head>`; `evidence` +=
  "2026-12-19: pilot/GATE-JOIN-LIMITS-2730 (761f287c7 red tests, 2ef57a705 code, f7146c64f test fix, docs head). Red 9 failed / 12
  passed; green 21 passed (2 files) and 388 passed in HEALTH-PUBLIC-LINES-2730 (13 files); ruff clean. Runner and full gate NOT_RUN
  (server off). docs/changes/GATE-JOIN-LIMITS-2730.md".
- `management/test_catalog.json`, `AT-GATE-JOIN-LIMITS-2730-1`: stays NOT_RUN until the runner run; `notes` += "Local workstation
  run 2026-12-19: tests/test_gate_join_limits_2730.py (new, 6 tests) and tests/test_gate_public_harden_2730.py green; runner NOT_RUN."
  Evidence file: `smplwise_vms/backend/tests/test_gate_join_limits_2730.py`.

## 8. Migration and rollback

No migration, no stored data, no setting added or renamed. Rollback: revert the branch's commits; the limiter's memory is rebuilt at the
next start.
