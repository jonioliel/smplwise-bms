# HEALTH-PUBLIC-LINES-2730 - two health lines of the public surface read the last 24 hours and say "not known" before a comparison

Branch `pilot/HEALTH-PUBLIC-LINES-2730` (worktree `C:\cloude\wt-healthlines`), cut from `pilot/GATE-JOIN-LIMITS-2730` (`2ef57a705`).
Row for 2.73, priority P2. Source: an internal review of the public surface of 2.73 (two low findings about health lines). Backend,
health texts and two installer guides only: no UI file, no migration, no device or site contact. One new settings value (section 2.2),
written by the janitor. `management/*.json` is not edited (section 7).

## State and next step

**State: implemented and pushed; not merged.** Section 5 lists what ran and what did not.

Next step: the lead merges the branch into the 2.73 train, taking the branch's `health_report_text.py` for the one textual conflict
(section 3). It contains `pilot/GATE-JOIN-LIMITS-2730` and, by a merge (section 3), `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` with
`pilot/PUBLIC-ORIGIN-SPLIT-2730`; the last two are in the train already.

## 1. Root cause

**"Shared networks at the residents' gate" (GATE-EDGE-VISIBILITY-2730).** The parts about requests without the client-address header
(`no_header`) and requests that failed inside the gate (`route_errors`) read counters that run since the listener started, and warned
when either was not zero. One failed request, or one request from a trusted peer without the header (any probe from the add-ons'
network), turned the line orange until the next restart - weeks - while the line's other parts read the last 24 hours. A line that is
always orange stops being read. And "at least one" is not what the header check means: when a proxy drops the header, nearly every
request comes without it.

**"Public pages hostname" (PUBLIC-ORIGIN-SPLIT-2730).** The hostnames the line compares are kept in memory only, so after every restart
(every update) the verdict is `not_compared` until someone uses the remote interface - and `not_compared` was shown as green ("not
compared yet"). An installer who checks health right after an update saw green on a site whose public pages share the operator's
hostname.

## 2. Change

### 2.1 The residents' gate line: the last 24 hours

- `services/tickets/public_log.py` `PublicStats`: beside its totals since the start, a 24-hour series (`MinuteCounter`, the ring the
  listener already uses for its 429 count) of the requests and of the 5xx answers, and of the counter names given in a new keyword
  `recent`. `snapshot()` adds `requests_24h`, `errors_24h` and `recent_24h`. The totals are unchanged; the tickets edge passes no
  `recent` and keeps no extra series.
- `services/tenants/gate_app.py`: the gate's `PublicStats` keeps `client_trusted_no_header` over 24 hours.
- `services/health_report.py` `tenants_gate_networks_check`: `route_errors` is the 5xx answers of the last 24 hours; `no_header` is the
  header-less requests of the last 24 hours and warns only when they are **at least a tenth of the gate's requests in that time, and at
  least five** (`NO_HEADER_PERCENT = 10`, `NO_HEADER_MIN = 5`). The meta adds `no_header_share` (a whole percent) and `requests_24h`.
- `services/health_report_text.py`: both sentences say "in the last 24 hours"; the header sentence starts with the share
  ("37% of the gate's requests in the last 24 hours (6 requests) came from the proxy without the client-address header ...").

### 2.2 The public hostname line: neutral before a comparison, the last warning kept

- `services/health_report.py` `public_origin_check`: `not_compared` is shown as `unknown` - the neutral state the health page already has
  ("not known", level ok, never the banner) - not as `ok`. While it is `not_compared` and a warning was kept from before the restart,
  the line is an orange warning that says so, with how many hours ago (`kept_shared`, `kept_public_on_operator_host`). The meta adds
  `last_warning` (a state word or null) and `last_warning_at` (epoch seconds or null).
- `services/public_origin.py`:
  - `REMEMBER_KEY = "public_origin.last_warning"`: one settings value, `{"state": <verdict>, "at": <epoch seconds>}` - a state word and a
    time, never a hostname.
  - `remember(db, base_url)`: a warning verdict that comes from what was seen (`shared`, `public_on_operator_host`) is stored - again
    only when the state changed or the stored time is an hour old (`REMEMBER_EVERY_S`), so a site that keeps the warning writes once an
    hour; `separate` (the hostnames were compared and are apart) deletes it; any other verdict leaves it. `no_public_host` is not kept:
    it comes from the settings and is computed again at once after a restart.
  - `remembered(raw, now)` / `kept_warning(conn)`: the kept warning while its window lasts - the verdict's own window
    (`REMEMBER_FOR_S`: a week for `shared`, as an operator hostname counts; 24 hours for `public_on_operator_host`); a malformed value,
    another state word or a time ahead of now gives nothing.
- `services/tickets/public_runtime.py`: the public listener's janitor tick calls `remember` while the listener runs
  (`_origin_janitor`, guarded; a failure is logged at debug and the next tick tries again). The health report stays a read only.
- `services/health_report_text.py`: the two "kept" sentences, Hebrew and English.
- `docs/ops/CLOUDFLARE_SETUP_HE.md` step 7 and `docs/ops/TENANTS_GATE_SETUP_HE.md`: the neutral state and the kept warning.

## 3. The merge of PUBLIC-ORIGIN-SPLIT-2730

The public hostname line (`services/public_origin.py`, `public_origin_check`) exists only on `pilot/PUBLIC-ORIGIN-SPLIT-2730`, which
forks from `v2.71.0` beside the gate rows; the base of this row (`pilot/GATE-JOIN-LIMITS-2730`) does not have it. The branch therefore
merges `pilot/VENDOR-PORTAL-ORIGIN-CHECK-2730` (`d645b3ba2`, which contains PUBLIC-ORIGIN-SPLIT-2730) in commit `2a030fa4f`, before the
red tests. Two textual conflicts, resolved exactly as the local 2.73 train resolved them (compared file by file):

- `services/tenants/gate_app.py`, the import block: both lines kept - `UNIFORM_404, final_headers, foreign_origin, is_json_type, payload`
  and the `public_log` line of GATE-EDGE-VISIBILITY-2730;
- `services/health_report_text.py`: both blocks kept, the gate's texts first, then the public hostname texts.

`git merge-tree` of the merge commit `2a030fa4f` against the local `train/2730-all` (then `a740235e3`) gave no conflict.
VENDOR-PORTAL-ORIGIN-CHECK-2730 was taken rather than PUBLIC-ORIGIN-SPLIT-2730 alone so that the import line matches the train's
(`foreign_origin`); with the older line the train's merge would conflict again.

**Merging this branch into the train (checked at the head against `train/2730-all` `6ceda1edb`).** `pilot/GATE-JOIN-LIMITS-2730`
merges with no conflict. This branch has two merge bases with the train (`d645b3ba2` and `ec115a565`), and the gate texts and the
public hostname texts were added at the same place of `health_report_text.py` by both, so the row's own edits there (the two 24-hour
sentences and the two kept-warning sentences) come back as two textual conflicts in that one file. The resolution is the branch's
side of both: the resolved file is byte for byte this branch's `health_report_text.py` (`git checkout --theirs --
smplwise_vms/backend/smplwise/services/health_report_text.py` while merging the branch), and its difference from the train's file is
only this row's 17 lines. Every other file merges cleanly.

## 4. What does not change

- Every other part of both lines, their labels, and the states `no_public_host`, `shared`, `public_on_operator_host`, `separate`.
- The counters' totals since the start (`counters`, `by_class`, `requests`), which the tickets edge and the listener snapshot show.
- No hostname is stored, logged or shown; the kept value is a state word and a time.

## 5. Tests

New file `smplwise_vms/backend/tests/test_health_public_lines_2730.py` (9 tests), written first, and two existing tests whose
expectation changes: `test_public_origin_split_2730.py::test_ok_on_a_dedicated_hostname` (`not_compared` is `unknown`) and
`test_gate_edge_visibility_2730.py::test_health_warns_about_a_proxy_that_sends_no_address_header` (six header-less requests instead of
four, since five is the minimum).

All runs on this workstation through the PC-wide heavy-job queue (`run_heavy.sh`), Python 3.12 of the repository's venv; ruff 0.17.5.

| Run | Commit | Files | Result |
|---|---|---|---|
| Red, before the code | `b43b958e4` (the red tests, a snapshot) | `test_health_public_lines_2730.py`, `test_public_origin_split_2730.py`, `test_gate_edge_visibility_2730.py` | **10 failed**, the rest passed (the totals line was not printed: a doubled `-q`): all 9 new tests and `test_ok_on_a_dedicated_hostname`; the edge-visibility test with six header-less requests passes on the old code too (it warned at one) |
| Green | `1c6f51231` (the code `3113d53c6` and the GATE-JOIN-LIMITS-2730 fix `f7146c64f`) | `test_health_public_lines_2730.py`, `test_public_origin_split_2730.py`, `test_vendor_portal_origin_2730.py`, `test_gate_edge_visibility_2730.py`, `test_gate_join_limits_2730.py`, `test_gate_public_harden_2730.py`, `test_health_report.py`, `test_tenants_gate_attacks_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_answers_a_2690.py`, `test_tickets_s4_wiring.py`, `test_i18n_backend_2490.py`, `test_count_forms_2660.py` | **388 passed** (20 min 34 s) |
| ruff | `1c6f51231` | the six changed modules and the three test files | All checks passed |

The commits after the green run (`1f5448de4`, the docs head) change documents only.

`test_public_origin_split_2730.py` does not exist on this row's base (`pilot/GATE-JOIN-LIMITS-2730`); it comes with the merge of
section 3 and runs here.

NOT_RUN:

- The runner entry check and the 2.73 train's full gate (the server is off for this wave). Command when it is on: the train's full
  gate as in the release procedure (`bash private/handoff-package/scripts-2026-12-15/r.sh '<the r2700g1.sh wrapper> --full <the
  2.73 train branch>'`, SHARDS=3, PW_SLOTS=10).
- The health page in a browser (no UI file changed; the neutral state already exists there as "not known").
- A real tunnel, proxy or restart of the add-on: the restart is simulated by the module's reset, the proxy by a trusted test network.

## 6. Open points (built with the recommendation)

1. **The merge of section 3.** Built: the public hostname branch is merged into this one, with the train's conflict resolutions.
   The alternative was a separate branch for the hostname part on top of VENDOR-PORTAL-ORIGIN-CHECK-2730.
2. **The header-less threshold.** Built: at least a tenth of the gate's requests in 24 hours and at least five. A proxy that drops the
   header sends nearly every request without it, so the share is far above a tenth; a probe or two from the add-ons' network stays
   below.
3. **Failed requests.** Built: one 5xx answer in the last 24 hours warns (a failure inside the gate is a bug, and the line clears a
   day later by itself). The alternative is a threshold like the header's.
4. **A changed public address.** Built: a kept warning is shown until the hostnames are compared again or its window ends, also when
   the public address was changed in the meantime (the kept value has no hostname to tell). The text says the warning was seen before
   the restart and how long ago.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `HEALTH-PUBLIC-LINES-2730`: `status` BACKLOG -> REVIEW; `commit` `<this branch's head>`; `evidence` +=
  "2026-12-19: pilot/HEALTH-PUBLIC-LINES-2730 (on pilot/GATE-JOIN-LIMITS-2730; merge 2a030fa4f of VENDOR-PORTAL-ORIGIN-CHECK-2730;
  b43b958e4 red tests, 3113d53c6 code, docs head). Red 10 failed; green 388 passed (13 files); ruff clean. Merging into the train:
  take the branch's health_report_text.py (section 3). Runner and full gate NOT_RUN (server off).
  docs/changes/HEALTH-PUBLIC-LINES-2730.md".
- `management/test_catalog.json`, `AT-HEALTH-PUBLIC-LINES-2730-1`: stays NOT_RUN until the runner run; `notes` += "Local workstation
  run 2026-12-19: tests/test_health_public_lines_2730.py (new, 9 tests) green with 12 neighbouring files; runner NOT_RUN." Evidence
  file: `smplwise_vms/backend/tests/test_health_public_lines_2730.py`.

## 8. Migration and rollback

No migration. One settings row may appear, `public_origin.last_warning` (a state word and a time); an older version ignores it.
Rollback: revert the branch's own commits (the merge of section 3 stays with its rows); the row can be deleted by hand or left.
