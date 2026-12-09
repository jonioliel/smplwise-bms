# RUNNER-DISK-2600 - runner disk hygiene for the push watcher's worktrees

## Problem

On 2026-12-09 the runner disk (232 GB) filled to 100%. The push watcher (cron `*/5`, `python3 $HOME/watcher/push_watch.py`) runs
`~/run_remote.sh tsc|backend <branch>` for every pushed `pilot/*` / `integ/*` branch. `run_remote.sh` keeps one worktree per branch,
`~/work/pilot-<TAG>`, and leaves behind:

* `frontend/node_modules`: a symlink to the clone's when `package-lock.json` is identical, otherwise a real `npm ci` (2-10 GB);
* the pytest base-temp dirs `.tmp_b`, `.tmp_s1`, `.tmp_s2`;
* pytest sessions without `--basetemp` fill `/tmp/pytest-of-sw/pytest-N`.

Nothing removed them in time:

* `~/gate_clean.sh` removes only clean worktrees older than 6 h whose HEAD is on a remote. A worktree with tracked changes was kept
  for ever, together with its node_modules.
* `~/runner_cleanup.sh --apply` (daily 04:30) explicitly never touches `~/work/pilot-*`, and it removes `/tmp/pytest-of-sw` dirs only
  after 48 h.
* `~/prune_gate_dirs.sh` (Sun/Wed) handles only `~/work/gate-*`. `~/cleanup_orphans.sh` (every 15 min) kills processes and frees no disk.
* Found while reading: the RUNNER-CLEAN-2300 call of `~/runner_tmp_clean.sh` was appended to `~/gate_clean.sh` after its `exit 0`,
  so it never ran.

## Change

Until now the watcher sources lived only on the runner and in the gitignored `private/runner/`. They are now in the repo, which is
the source to install from:

| Repo file | Runner file | Change |
|---|---|---|
| `scripts/gate/watcher/disk_trim.py` | `~/watcher/disk_trim.py` | new: the trim library and CLI |
| `scripts/gate/watcher/push_watch.py` | `~/watcher/push_watch.py` | the deployed version (md5 `9d83f555...`) plus three hooks |
| `scripts/gate/watcher/watchlib.py` | `~/watcher/watchlib.py` | unchanged copy of the deployed file. The deployed file has CRLF line endings; the repo stores LF (`.gitattributes`). Python reads both the same way. It is not reinstalled |
| `scripts/gate/watcher/selftest_disk_trim.py` | `~/watcher/selftest_disk_trim.py` | new hermetic self-test |
| `scripts/gate/gate_clean.sh` | `~/gate_clean.sh` | the deployed version plus the trim of kept worktrees and the fixed `runner_tmp_clean.sh` call |

`runner_cleanup.sh`, `prune_gate_dirs.sh`, `cleanup_orphans.sh` and the crontab are not changed. The repo's
`scripts/gate/runner_cleanup.sh` (BL1) is NOT the version deployed on the runner (the runner runs the 2026-10-09 allow-list
script). This is recorded here and not resolved in this change.

### What is trimmed (disk_trim.py)

* **Worktree trim**: in `~/work/<name>`, `frontend/node_modules`, `node_modules` and every `.tmp_*` directly in the root (the pytest
  base temp). Symlinks are never followed or removed, so a symlinked node_modules stays. **The worktree itself is never removed**,
  so tracked changes and unpushed commits always stay. Refused targets: anything not directly under `~/work`, `gate-*`, `main`,
  `rel-build`, `integ-263/264`, the clone `~/smplwisebms`, and directories without `.git`.
* **Idle** means that no process of the runner user has its cwd inside the worktree, names a path inside it in its arguments
  (`--basetemp=...`, `cd ~/work/...` in `bash -c` included), or is a `run_remote.sh` / `branch_check.sh` job for its branch.
  `pilot-A` is not matched by `pilot-AB`. Read from `/proc` (cmdline, cwd, start time).
* **pytest temp**: `/tmp/pytest-of-<user>/pytest-N` whose newest file is older than 2 h. Always kept: `pytest-current` and the
  dir it points to, a dir in use (cwd or argument), and any dir a still-running pytest may own. That last case means a live pytest
  process started before the dir's newest file. A gate shard that runs for hours therefore keeps its session dir.
* Every removal goes to `~/smplwise-results/disk_trim.log` (UTC time, kind, path with `~`, MB). The log is cut to the last 5000 lines
  at 2 MB. Line kinds: `TRIM after-check|daily|pressure|manual|pytest-tmp`, `DAILY` (summary), `PRESSURE`, `REFUSE` and `DRY-RUN ...`.

### When it runs (push_watch.py hooks)

1. **Every pass start** (every 5 min, right after the watcher lock, before the pending-flag checks):
   `watcher_maintenance()` removes old pytest dirs (2 h). Once per 24 h (stamp
   `~/smplwise-results/watch/disk_trim_daily.stamp`) it runs the **daily trim**: node_modules and `.tmp_*` of every idle
   `~/work/pilot-*` worktree whose last activity is older than 2 h. Last activity is the newest mtime of the worktree, its
   children, `frontend/`'s children and its git index/HEAD. The daily trim is deferred while `.gate-pending`, `.nightly-pending`
   or `GATE_WAITING` is active. The pytest trim is not, because it is protected by the live-pytest rule.
2. **Before each branch: the disk-pressure guard.** If free space on `/` is at least 50 GB, it does nothing. Below 50 GB it trims
   first: pytest dirs plus all idle `pilot-*` worktrees that were quiet for 15 min. If free space is still below 20 GB after
   that, it **refuses**: no check starts, the branch is not marked tested (it runs on a later pass), and the pass ends.
3. **After each branch** (also after a yield to a gate): that branch's worktree is trimmed if no process uses it. Agents that run
   `run_remote.sh spec|tsc` on the same branch later get a fresh `npm ci` from `need_modules`.

Kill switch: `SW_DISK_TRIM=0` in the watcher's environment. A missing `disk_trim.py` (import error) also disables every hook, and
the watcher then behaves exactly as before. A trim error is printed to `watch.log` and never stops the watcher. Thresholds:
`SW_TRIM_LOW_GB` (50), `SW_TRIM_REFUSE_GB` (20), `SW_PYTEST_MAX_AGE_S` (7200), `SW_TRIM_IDLE_S` (7200), `SW_TRIM_PRESSURE_IDLE_S` (900).

### gate_clean.sh

* A KEPT worktree (tracked changes or HEAD on no remote) stays. Its node_modules and `.tmp_*` are now trimmed through
  `disk_trim.py worktree <path> --apply`, so the idle rules above apply. Kept worktrees outside `pilot-*` (e.g. `redfix-*`) are
  covered here too.
* Old pytest dirs (2 h) are removed, using the same rules.
* `~/runner_tmp_clean.sh` now runs before the free-space measurement. Before, it sat after `exit 0` and never ran. It removes
  `.tmp_s1/.tmp_s2` and `gate_*.logs/tmp_b*` older than 30 min in `~/work/*`, `~/gate2/*` and `~/smplwisebms`, and it skips
  itself while a gate runs or holds the lock. **This activates RUNNER-CLEAN-2300 behaviour for the first time.** If that is not
  wanted, delete the `runner_tmp_clean.sh` line before installing.

## Tests

`scripts/gate/watcher/selftest_disk_trim.py` is hermetic. Everything lives in one temp dir: fake worktrees with a `.git` file
and a gitdir, a fake pytest root, a fake process table (passed in, or `SW_FAKE_PS` for the CLI) and a fake free-space reading.
`push_watch.main()` runs with a stubbed `git` / `process`.

Workstation (Windows 11, Python 3.12.x), 2026-12-09:
`py -3.12 scripts/gate/watcher/selftest_disk_trim.py` gave **22 tests, OK, 2 skipped**. The skipped cases are
`test_symlinked_node_modules_is_not_followed` (Windows refused to create the symlink) and `RealProcessTable` (needs Linux `/proc`).
Both are NOT_RUN until the self-test runs on the runner (install step 3).
Covered: after-check trim keeps the worktree, its tracked edit, `.git` and logs; dry run; empty; busy by cwd, `--basetemp=` arg,
`bash -c "cd ~/work/..."`, `run_remote.sh ... pilot/A` and `branch_check.sh origin/pilot/A`; the sibling-prefix trap; refused
targets (`gate-*`, outside `~/work`, no `.git`, `main`); the idle age; the daily trim (old/fresh/busy pilot worktrees, gate and
non-pilot dirs untouched); the pytest 2 h rule (current, fresh, owned by a live pytest, in use); the guard (>= 50 none, < 50 trim
and allow, < 20 refuse, env thresholds); daily once per 24 h and deferred by a flag; the CLI modes and exit codes; the watcher
pass (check then trim, refusal does not start the check or mark the branch, kill switch).
`ruff check` on `disk_trim.py` and `selftest_disk_trim.py` is clean. `bash -n scripts/gate/gate_clean.sh` passes.
`gate_clean.sh` itself was not executed (its paths are hard-coded to the runner).

## Install (lead, AFTER the running gate has finished; nothing here edits the crontab)

Run from the workstation in Git Bash. `R` is the runner helper:

```bash
R=/c/cloude/smplwisebms/private/handoff-package/agents-1012/scripts/r.sh
B=origin/pilot/RUNNER-DISK-2600
```

0. The gate must be finished and the runner quiet:
   ```bash
   bash $R 'systemctl --user is-active gate2580-run2590r1 2>/dev/null; systemctl is-active gate2580-run2590r1 2>/dev/null; grep -o "\"state\": *\"[a-z]*\"" ~/smplwise-results/gate_status.json; ls -la ~/.gate-pending 2>&1 | tail -1; pgrep -fa "[r]elease_gate|[b]ranch_check.sh|[n]ightly_tests.sh" | cut -c1-120'
   ```
   Go on only when the unit is not `active`, the state is not `running`, and no gate, entry check or nightly process is listed.
1. Fetch the branch into the runner clone (refs only; the worktree of `~/smplwisebms` is not touched). Then check that the deployed
   `watchlib.py`, with its CRs stripped, equals the repo copy. Both lines must show `429e29151a2198607f39053633e20376`:
   ```bash
   bash $R "cd ~/smplwisebms && git fetch -q origin pilot/RUNNER-DISK-2600 && git rev-parse --short $B && tr -d '\r' < ~/watcher/watchlib.py | md5sum && git show $B:scripts/gate/watcher/watchlib.py | md5sum"
   ```
2. Back up, then install. Each file is written to `*.new` and moved into place, so a cron pass never reads a half-written file:
   ```bash
   bash $R "set -e; cd ~/smplwisebms; S=.bak-20261209-disk
     cp -p ~/watcher/push_watch.py ~/watcher/push_watch.py\$S; cp -p ~/gate_clean.sh ~/gate_clean.sh\$S
     for f in disk_trim.py push_watch.py selftest_disk_trim.py; do git show $B:scripts/gate/watcher/\$f > ~/watcher/\$f.new; chmod 755 ~/watcher/\$f.new; mv ~/watcher/\$f.new ~/watcher/\$f; done
     git show $B:scripts/gate/gate_clean.sh > ~/gate_clean.sh.new; chmod 755 ~/gate_clean.sh.new; mv ~/gate_clean.sh.new ~/gate_clean.sh
     python3 -m py_compile ~/watcher/disk_trim.py ~/watcher/push_watch.py && bash -n ~/gate_clean.sh && echo INSTALLED"
   ```
3. Self-test on the runner. It is hermetic (temp dir only, about 3 s) and expects 22 tests, OK, 0 skipped:
   ```bash
   bash $R 'cd ~/watcher && python3 selftest_disk_trim.py -v 2>&1 | tail -5'
   ```
4. Dry runs. They remove nothing and print what would go:
   ```bash
   bash $R 'python3 ~/watcher/disk_trim.py status; python3 ~/watcher/disk_trim.py daily | tail -15; python3 ~/watcher/disk_trim.py pytest'
   ```
5. Optional one-off apply now, instead of waiting for the first watcher pass (the daily trim runs on the first pass anyway,
   because no stamp exists yet):
   ```bash
   bash $R 'python3 ~/watcher/disk_trim.py daily --apply | tail -3; df -h / | tail -1'
   ```
6. Verify after the next 5-minute pass:
   ```bash
   bash $R 'tail -5 ~/smplwise-results/watch.log; tail -20 ~/smplwise-results/disk_trim.log; ls -la ~/smplwise-results/watch/disk_trim_daily.stamp'
   ```

## Rollback

* Turn the hooks off but keep the code: `bash $R 'mv ~/watcher/disk_trim.py ~/watcher/disk_trim.py.off'`. The watcher's import
  fails and it runs as before.
* Full rollback:
  ```bash
  bash $R 'S=.bak-20261209-disk; cp -p ~/watcher/push_watch.py$S ~/watcher/push_watch.py; cp -p ~/gate_clean.sh$S ~/gate_clean.sh; rm -f ~/watcher/disk_trim.py ~/watcher/selftest_disk_trim.py'
  ```

## Known limits

* Process detection covers the runner user's processes only (`/proc` of other users is not readable). Root processes inside a
  worktree are not seen.
* A worktree whose agent is between two `run_remote.sh` calls looks idle. Its node_modules may be trimmed, and the next call
  reinstalls it (`npm ci`, about 1-2 min). Under pressure the floor is 15 min of quiet. The daily trim and `gate_clean.sh` wait 2 h
  and 6 h.
* The guard measures `/` only. `/tmp` is on the same filesystem on this runner.
* Worktrees are not removed by this change. Removal stays with `gate_clean.sh` (clean, on a remote, 6 h) and `runner_cleanup.sh`.
