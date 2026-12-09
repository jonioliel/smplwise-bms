#!/usr/bin/env python3
"""Push watcher for the SmplWise runner (run on a schedule by the runner; see INSTALL_ON_RUNNER.md).
Fetch origin; for every NEW commit on origin/pilot/* and origin/integ/*: tsc --noEmit + the backend test files
touched by the change (via ~/run_remote.sh, own worktree). Writes ~/smplwise-results/watch/<branch>__<sha8>.json
and keeps ~/smplwise-results/push_status.json compatible with the dashboard. No secrets are read or written.
Env: SW_RESULTS (default ~/smplwise-results), SW_BASE (default ~/smplwisebms), SW_RUNNER (default ~/run_remote.sh),
     SW_DRY=1 -> only print what would be tested, SW_LOCKDIR (default ~; lock + pending-flag files, for dry runs),
     SW_DEBOUNCE_S (240), SW_BUDGET_S (2700: wall time of one pass), SW_MAX_BRANCHES (3), SW_MAX_REMOTE (4).
Lock hygiene (2026-10-06): the pass holds the SHARED tests lock, so it must never outlive its welcome.
  * no pass starts while ~/.gate-pending or ~/.nightly-pending exists (younger than 6 h / 4 h);
  * while running it re-checks both flags before every branch and every step; when one appears it finishes the step in
    flight (never kills it), skips the rest, does NOT mark the unfinished branch as tested and releases the lock;
  * a branch runs only after its tip was unchanged for SW_DEBOUNCE_S (burst of pushes = one run, newest sha);
  * a pass is capped at SW_BUDGET_S and SW_MAX_BRANCHES branches, and is skipped while SW_MAX_REMOTE run_remote.sh
    jobs (agents) are already running.
Disk hygiene (RUNNER-DISK-2600, disk_trim.py next to this file; SW_DISK_TRIM=0 turns it off; log ~/smplwise-results/disk_trim.log):
  * every pass starts with disk_trim.watcher_maintenance(): pytest dirs in /tmp/pytest-of-<user> older than 2 h go (pytest-current
    stays), and once per 24 h node_modules / .tmp_* of every idle ~/work/pilot-* worktree older than 2 h (deferred while a flag is set);
  * before each branch: the disk-pressure guard (free < 50 GB: trim first; still < 20 GB: start no check, the branch is not marked);
  * after each branch: its worktree drops node_modules, frontend/node_modules and .tmp_* (only when no process uses it).
  Worktrees themselves are never removed here."""
import fcntl
import json
import os
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import watchlib as wl  # noqa: E402

try:
    import disk_trim as dt  # noqa: E402
except Exception:  # the watcher must keep working without it
    dt = None

HOME = Path.home()
RES = Path(os.environ.get("SW_RESULTS", HOME / "smplwise-results"))
BASE = Path(os.environ.get("SW_BASE", HOME / "smplwisebms"))
RUNNER = os.environ.get("SW_RUNNER", str(HOME / "run_remote.sh"))
OUT = RES / "watch"
STATE = OUT / "state.json"
STATUS = RES / "push_status.json"
CAP_S = 25 * 60
LOCKDIR = Path(os.environ.get("SW_LOCKDIR", HOME))
DEBOUNCE = OUT / "debounce.json"
DEBOUNCE_S = int(os.environ.get("SW_DEBOUNCE_S", "240"))
BUDGET_S = int(os.environ.get("SW_BUDGET_S", str(45 * 60)))
MAX_BRANCHES = int(os.environ.get("SW_MAX_BRANCHES", "3"))
MAX_REMOTE = int(os.environ.get("SW_MAX_REMOTE", "4"))


class Yield(Exception):
    """A gate/nightly is waiting for the exclusive lock: stop starting work."""


def _mtime(p):
    try:
        return p.stat().st_mtime
    except OSError:
        return None


def waiting_flag():
    """Name of the pending flag that is active now, else None."""
    now = time.time()
    if wl.flag_active(_mtime(LOCKDIR / ".gate-pending"), now, 6 * 3600):
        return ".gate-pending"
    if wl.flag_active(_mtime(LOCKDIR / ".nightly-pending"), now, 4 * 3600):
        return ".nightly-pending"
    if wl.flag_active(_mtime(OUT / "GATE_WAITING"), now, 3 * 3600):
        return "GATE_WAITING"
    return None


def running_remote():
    rc, o = sh(["ps", "-eo", "pid,etimes,args"], timeout=20)
    return len(wl.parse_remote_ps(o)) if rc == 0 else 0


def sh(args, cwd=None, timeout=120):
    p = subprocess.run(args, cwd=cwd, capture_output=True, text=True, errors="replace", timeout=timeout)
    return p.returncode, (p.stdout + p.stderr)


def git(*a):
    rc, o = sh(["git", *a], cwd=BASE)
    return rc, o.strip()


def load(p):
    try:
        return json.loads(p.read_text())
    except Exception:
        return {}


def save(p, d):
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(d, indent=1, ensure_ascii=False))
    os.replace(tmp, p)


def timed(argv, deadline):
    left = int(deadline - time.time())
    if left < 20:
        return 124, "", True
    p = subprocess.run(["timeout", "-k", "15", str(left)] + argv, capture_output=True, text=True, errors="replace")
    return p.returncode, p.stdout + p.stderr, p.returncode == 124


def changed(old, sha):
    if old and git("cat-file", "-e", old)[0] == 0:
        rc, o = git("diff", "--name-only", old, sha)
        if rc == 0:
            return o.splitlines()
    rc, mb = git("merge-base", "origin/g0/intake", sha)
    rc, o = git("diff", "--name-only", mb if rc == 0 and mb else sha + "~1", sha)
    return o.splitlines() if rc == 0 else []


def process(branch, sha, old, pass_deadline=None):
    t0 = time.time()
    deadline = min(t0 + CAP_S, pass_deadline) if pass_deadline else t0 + CAP_S
    files = changed(old, sha)
    steps, fails, notes = [], [], []
    if waiting_flag():
        raise Yield(waiting_flag())
    s0 = time.time()
    rc, out, to = timed([RUNNER, "tsc", branch], deadline)
    ok = rc == 0 and "tsc ok" in out
    steps.append(wl.step("tsc", "ok" if ok else "timeout" if to else "failed", time.time() - s0))
    if not ok:
        fails += wl.failure_lines(out) or [f"tsc rc={rc}"]
    tests = HOME / "work" / wl.tag_of(branch) / "smplwise_vms" / "backend" / "tests"
    all_tests = sorted(p.name for p in tests.glob("test_*.py")) if tests.is_dir() else []
    imports = {}
    for t in all_tests:
        try:
            imports[t] = (tests / t).read_text(errors="replace").splitlines()
        except Exception:
            imports[t] = []
    bmap = wl.map_backend(files, all_tests, imports)
    if waiting_flag():  # the tsc step is done; do not start the (long) backend step while a gate/nightly waits
        raise Yield(waiting_flag())
    if bmap:
        s0 = time.time()
        rc, out, to = timed([RUNNER, "backend", branch] + ["tests/" + t for t, _ in bmap], deadline)
        p, f = wl.tally(out)
        if rc != 0 and f == 0:
            f = 1
        st = "ok" if rc == 0 else "timeout" if to else "failed"
        steps.append(wl.step("backend", st, time.time() - s0, files=len(bmap), counts={"passed": p, "failed": f}))
        if rc != 0:
            fails += wl.failure_lines(out) or [f"backend rc={rc}"]
    else:
        steps.append(wl.step("backend", "skipped", 0, files=0))
        notes.append("no backend test mapped to the changed files")
    res = wl.build_result(branch, sha, steps, len(files), t0, time.time() - t0, fails, notes)
    save(OUT / wl.result_name(branch, sha), res)
    st = load(STATUS)
    st[branch] = wl.push_status_entry(res, time.time())
    save(STATUS, st)
    return res


def trim_on():
    return dt is not None and dt.enabled()


def disk_maintenance():
    """Pass start: old pytest dirs; once a day the idle pilot-* worktrees (not while a gate/nightly flag is set)."""
    if not trim_on():
        return
    try:
        dt.watcher_maintenance(dt.Cfg(), defer_daily=waiting_flag())
    except Exception as ex:  # noqa: BLE001 - a trim problem must never stop the watcher
        print(time.strftime("%F %T"), "disk maintenance error", type(ex).__name__)


def disk_guard():
    """True when a new check may start. Below 50 GB free it trims first; below 20 GB after that it refuses."""
    if not trim_on():
        return True
    try:
        r = dt.guard(dt.Cfg())
    except Exception as ex:  # noqa: BLE001 - fail open: the old behaviour (no guard)
        print(time.strftime("%F %T"), "disk guard error", type(ex).__name__)
        return True
    if r.get("pressure") or not r["ok"]:
        print(time.strftime("%F %T"), "disk guard", json.dumps(r))
    return r["ok"]


def trim_after(branch):
    """The check of `branch` is over: its worktree drops node_modules and pytest scratch, unless a process still uses it."""
    if not trim_on():
        return
    try:
        cfg = dt.Cfg()
        r = dt.trim_worktree(cfg, cfg.work / wl.tag_of(branch), apply=True, reason="after-check")
        if r["state"] == "trimmed":
            print(time.strftime("%F %T"), branch, f"trimmed {r['bytes'] // (1024 * 1024)} MB ({','.join(r['items'])})")
        elif r["state"] == "busy":
            print(time.strftime("%F %T"), branch, "worktree in use, not trimmed")
    except Exception as ex:  # noqa: BLE001
        print(time.strftime("%F %T"), branch, "trim error", type(ex).__name__)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    lock = open(LOCKDIR / ".smplwise-watch.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("watcher already running")
        return
    disk_maintenance()
    t_pass = time.time()
    why = waiting_flag()  # a release gate / the nightly is waiting for the exclusive tests lock: yield, start nothing
    if why:
        print(time.strftime("%F %T"), "pending flag", why, "- skip")
        return
    n_remote = running_remote()
    if n_remote >= MAX_REMOTE:
        print(time.strftime("%F %T"), f"{n_remote} run_remote.sh jobs already running - skip")
        return
    try:  # do not compete with a nightly / manual run
        tl = open(LOCKDIR / ".smplwise-tests.lock", "w")
        fcntl.flock(tl, fcntl.LOCK_SH | fcntl.LOCK_NB)  # shared: agents runs and the watcher go in parallel; only the gate is exclusive
    except OSError:
        print("test run in progress, skip")
        return
    rc, o = git("fetch", "--prune", "origin")
    if rc != 0:
        print("fetch failed")
        return
    rc, o = git("for-each-ref", "--format=%(refname:short) %(objectname) %(committerdate:unix)",
                "refs/remotes/origin/pilot/", "refs/remotes/origin/integ/")
    refs = [(a, b, int(c)) for a, b, c in (l.split() for l in o.splitlines() if l.strip())]
    state = load(STATE)
    todo, seen = wl.select_work(refs, state, time.time(), limit=10**6)  # one entry per branch = its newest tip
    ready, deb = wl.debounce(todo, load(DEBOUNCE), time.time(), DEBOUNCE_S)
    ready = ready[:MAX_BRANCHES]
    if os.environ.get("SW_DRY"):
        print(json.dumps({"test": ready, "debouncing": [b for b, _ in todo if (b, _) not in ready],
                          "mark_seen": len(seen)}))
        return
    save(DEBOUNCE, deb)
    state.update(seen)
    save(STATE, state)
    pass_deadline = t_pass + BUDGET_S
    for branch, sha in ready:
        if time.time() > pass_deadline - 120:
            print(time.strftime("%F %T"), "pass budget used up, the rest waits for the next pass")
            break
        if not disk_guard():
            print(time.strftime("%F %T"), branch, sha[:8], "disk below the refuse threshold: no check started (not marked tested)")
            break
        old = state.get(branch)
        try:
            r = process(branch, sha, old, pass_deadline)
            print(time.strftime("%F %T"), branch, sha[:8], r["state"])
        except Yield as y:
            print(time.strftime("%F %T"), branch, sha[:8], f"yielded to {y} (not marked tested)")
            trim_after(branch)
            break
        except Exception as ex:
            print(time.strftime("%F %T"), branch, "watcher error", type(ex).__name__)
        trim_after(branch)
        state[branch] = sha
        save(STATE, state)
    names = [p.name for p in sorted(OUT.glob("*__*.json"), key=lambda p: p.stat().st_mtime)]
    for n in wl.prune(names):
        (OUT / n).unlink(missing_ok=True)


if __name__ == "__main__":
    main()
