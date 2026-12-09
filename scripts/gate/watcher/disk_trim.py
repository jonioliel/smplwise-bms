#!/usr/bin/env python3
"""Disk trim for the SmplWise test runner (RUNNER-DISK-2600). Installed next to push_watch.py in ~/watcher/.

Why: on 2026-12-09 the runner disk filled to 100%. Every pushed pilot branch gets a worktree ~/work/pilot-<TAG> (run_remote.sh,
used by the push watcher and by the agents) and each one kept a real frontend/node_modules (2-10 GB, `npm ci` when its
package-lock.json differs from the clone's) plus pytest base-temp dirs (.tmp_b, .tmp_s1, .tmp_s2) after its check was done.

What it removes (and nothing else):
  * in a worktree ~/work/<name> (never gate-*, never ~/smplwisebms): `node_modules`, `frontend/node_modules` and every `.tmp_*`
    directly in the worktree root. Symlinks are never followed or removed (a symlinked node_modules points at the clone's).
    node_modules can be reinstalled (run_remote.sh need_modules does `npm ci` again); .tmp_* is pytest scratch.
    The worktree itself is NEVER removed, so tracked changes and unpushed commits are always kept.
  * /tmp/pytest-of-<user>/pytest-N older than 2 h; `pytest-current` and the dir it points to are always kept.
A worktree is trimmed only when it is IDLE: no process of this user has its cwd inside it, names it in its arguments, or is a
run_remote.sh / branch_check.sh job for its branch. A pytest-N dir is kept while any live pytest process started before its
newest file (it may still own it), or while a process has its cwd in it / names it.

Modes (dry run unless --apply; every action is appended to ~/smplwise-results/disk_trim.log):
  disk_trim.py worktree <path> [--apply]   trim one worktree (after its check; idle required, no age limit)
  disk_trim.py pytest [--apply]            old pytest dirs (2 h)
  disk_trim.py daily [--apply]             every idle ~/work/pilot-* worktree whose last activity is older than 2 h
  disk_trim.py guard [--apply]             the disk-pressure guard the watcher runs before each check: free < 50 GB -> trim
                                           (pytest + idle pilot-* worktrees, 15 min), then exit 4 if free is still < 20 GB
  disk_trim.py status                      free space and the thresholds
Env: SW_HOME (~), SW_WORK (~/work), SW_RESULTS (~/smplwise-results), SW_PYTEST_ROOT (/tmp/pytest-of-<user>), SW_DISK_PATH (/),
     SW_TRIM_LOW_GB (50), SW_TRIM_REFUSE_GB (20), SW_PYTEST_MAX_AGE_S (7200), SW_TRIM_IDLE_S (7200),
     SW_TRIM_PRESSURE_IDLE_S (900), SW_FAKE_PS (a JSON process list, for the self-test only).
Exit codes: 0 ok, 2 usage / refused target, 4 guard: free space below the refuse threshold after trimming.
"""
import getpass
import json
import os
import re
import shutil
import sys
import time
from pathlib import Path

GB = 1024 ** 3
JOB_MARKERS = ("run_remote.sh", "branch_check.sh", "branch_check.py")


def _env_path(name, default):
    v = os.environ.get(name)
    return Path(v) if v else Path(default)


class Cfg:
    """All paths and thresholds; read from the environment at construction (the self-test builds one per case)."""

    def __init__(self, **over):
        home = _env_path("SW_HOME", Path.home())
        self.home = home
        self.work = _env_path("SW_WORK", home / "work")
        self.results = _env_path("SW_RESULTS", home / "smplwise-results")
        self.base = _env_path("SW_BASE", home / "smplwisebms")
        try:
            user = getpass.getuser()
        except (KeyError, OSError):
            user = "sw"
        self.pytest_root = _env_path("SW_PYTEST_ROOT", Path("/tmp") / f"pytest-of-{user}")
        self.disk_path = os.environ.get("SW_DISK_PATH", "/")
        self.low_gb = float(os.environ.get("SW_TRIM_LOW_GB", "50"))
        self.refuse_gb = float(os.environ.get("SW_TRIM_REFUSE_GB", "20"))
        self.pytest_max_age = int(os.environ.get("SW_PYTEST_MAX_AGE_S", "7200"))
        self.idle_s = int(os.environ.get("SW_TRIM_IDLE_S", "7200"))
        self.pressure_idle_s = int(os.environ.get("SW_TRIM_PRESSURE_IDLE_S", "900"))
        self.fake_ps = os.environ.get("SW_FAKE_PS")
        for k, v in over.items():
            setattr(self, k, v)

    @property
    def log(self):
        return self.results / "disk_trim.log"


# ---------------------------------------------------------------- logging

def _short(cfg, p):
    s, h = _norm(p), _norm(cfg.home)
    return "~" + s[len(h):] if s == h or s.startswith(h + "/") else s


def log(cfg, msg):
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} {msg}"
    try:
        cfg.results.mkdir(parents=True, exist_ok=True)
        with open(cfg.log, "a", encoding="utf-8") as f:
            f.write(line + "\n")
        if cfg.log.stat().st_size > 2 * 1024 * 1024:  # keep the last ~5000 lines
            lines = cfg.log.read_text(encoding="utf-8", errors="replace").splitlines()[-5000:]
            tmp = cfg.log.with_suffix(".tmp")
            tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
            os.replace(tmp, cfg.log)
    except OSError:
        pass
    return line


# ---------------------------------------------------------------- processes

def _boot_time():
    try:
        with open("/proc/stat") as f:
            for line in f:
                if line.startswith("btime "):
                    return int(line.split()[1])
    except OSError:
        pass
    return None


def processes(cfg):
    """Processes of this user: [{"pid", "start" (epoch s), "cwd", "args" [list]}]. SW_FAKE_PS replaces the real table."""
    if cfg.fake_ps:
        data = json.loads(Path(cfg.fake_ps).read_text())
        now = time.time()
        return [{"pid": d.get("pid", 0), "start": d.get("start", now - d.get("etimes", 0)),
                 "cwd": d.get("cwd", ""), "args": d.get("args", [])} for d in data]
    out = []
    proc = Path("/proc")
    if not proc.is_dir():
        return out
    btime = _boot_time()
    tick = os.sysconf("SC_CLK_TCK") if hasattr(os, "sysconf") else 100
    me = os.getuid() if hasattr(os, "getuid") else None
    for p in proc.iterdir():
        if not p.name.isdigit() or int(p.name) == os.getpid():
            continue
        try:
            if me is not None and p.stat().st_uid != me:
                continue
            args = [a for a in (p / "cmdline").read_bytes().decode("utf-8", "replace").split("\0") if a]
            try:
                cwd = os.readlink(p / "cwd")
            except OSError:
                cwd = ""
            start = None
            if btime is not None:
                stat = (p / "stat").read_text()
                fields = stat[stat.rfind(")") + 2:].split()
                start = btime + int(fields[19]) / tick  # field 22 (starttime) = index 19 after "pid (comm)"
            out.append({"pid": int(p.name), "start": start, "cwd": cwd, "args": args})
        except (OSError, ValueError, IndexError):
            continue
    return out


def _norm(p):
    return str(p).replace("\\", "/").rstrip("/")


def _inside(path, root):
    path, root = _norm(path), _norm(root)
    return path == root or path.startswith(root + "/")


def tag_of(branch):
    return re.sub(r"[^A-Za-z0-9._-]", "-", branch)


def _path_tokens(arg, home):
    """Absolute paths inside one argument: split on blanks and '=' (--basetemp=/x), strip shell quoting, expand '~/'."""
    for tok in re.split(r"[\s=]+", arg):
        tok = tok.strip("\"'`;&|(){}<>")
        if tok.startswith("~/"):
            tok = _norm(home) + tok[1:]
        if tok and os.path.isabs(tok):
            yield tok


def users_of(path, procs, name=None, home=None):
    """PIDs that use `path`: cwd inside it, an argument inside it, or a run_remote.sh/branch_check job whose branch tags to `name`."""
    res = []
    rp = os.path.realpath(path)
    home = home or Path.home()
    for pr in procs:
        hit = bool(pr["cwd"]) and (_inside(pr["cwd"], path) or _inside(pr["cwd"], rp))
        if not hit:
            hit = any(_inside(t, path) or _inside(t, rp) for a in pr["args"] for t in _path_tokens(a, home))
        if not hit and name and any(m in " ".join(pr["args"]) for m in JOB_MARKERS):
            hit = any(tag_of(tok.replace("origin/", "", 1)) == name for a in pr["args"] for tok in a.split())
        if hit:
            res.append(pr["pid"])
    return res


# ---------------------------------------------------------------- filesystem helpers

def tree_size(p):
    """Bytes under p without following symlinks."""
    total = 0
    stack = [str(p)]
    while stack:
        d = stack.pop()
        try:
            with os.scandir(d) as it:
                for e in it:
                    try:
                        st = e.stat(follow_symlinks=False)
                    except OSError:
                        continue
                    total += st.st_size
                    if e.is_dir(follow_symlinks=False):
                        stack.append(e.path)
        except OSError:
            continue
    return total


def newest_mtime(p, stop_after=None):
    """Newest mtime under p (no symlink follow). With stop_after: returns as soon as one entry is newer than it."""
    try:
        best = os.lstat(p).st_mtime
    except OSError:
        return None
    stack = [str(p)]
    while stack:
        d = stack.pop()
        try:
            with os.scandir(d) as it:
                for e in it:
                    try:
                        st = e.stat(follow_symlinks=False)
                    except OSError:
                        continue
                    if st.st_mtime > best:
                        best = st.st_mtime
                        if stop_after is not None and best > stop_after:
                            return best
                    if e.is_dir(follow_symlinks=False):
                        stack.append(e.path)
        except OSError:
            continue
    return best


def _rmtree(p):
    def onerr(func, path, _exc):
        try:
            os.chmod(path, 0o700)
            func(path)
        except OSError:
            pass
    if sys.version_info >= (3, 12):
        shutil.rmtree(p, onexc=onerr)
    else:
        shutil.rmtree(p, onerror=onerr)


def _gitdir(wt):
    g = Path(wt) / ".git"
    try:
        if g.is_file():
            line = g.read_text(errors="replace").strip()
            if line.startswith("gitdir:"):
                return Path(line.split(":", 1)[1].strip())
        elif g.is_dir():
            return g
    except OSError:
        pass
    return None


def last_activity(wt):
    """Last activity of a worktree: newest mtime of the worktree, its direct children, frontend/'s children and its git index/HEAD."""
    wt = Path(wt)
    cands = [wt]
    for d in (wt, wt / "frontend"):
        try:
            cands += list(d.iterdir())
        except OSError:
            pass
    gd = _gitdir(wt)
    if gd:
        cands += [gd / "index", gd / "HEAD"]
    best = 0.0
    for c in cands:
        try:
            best = max(best, os.lstat(c).st_mtime)
        except OSError:
            pass
    return best


def free_gb(cfg):
    return shutil.disk_usage(cfg.disk_path).free / GB


# ---------------------------------------------------------------- trims

def check_worktree_target(cfg, wt):
    """None when `wt` is a worktree this tool may trim, else the reason it is refused."""
    wt = Path(wt)
    if wt.is_symlink():
        return "symlink"
    real = Path(os.path.realpath(wt))
    work = Path(os.path.realpath(cfg.work))
    if real.parent != work:
        return "not directly under the work dir"
    if real.name.startswith("gate-") or real.name in ("main", "rel-build", "integ-263", "integ-264"):
        return "protected name"
    if _inside(real, os.path.realpath(cfg.base)):
        return "the runner clone"
    if not (real / ".git").exists():
        return "not a git worktree"
    return None


def trim_targets(wt):
    wt = Path(wt)
    out = [wt / "frontend" / "node_modules", wt / "node_modules"]
    try:
        out += sorted(p for p in wt.iterdir() if p.name.startswith(".tmp_"))
    except OSError:
        pass
    return [p for p in out if p.is_dir() and not p.is_symlink()]


def trim_worktree(cfg, wt, apply=False, reason="after-check", min_idle_s=0, procs=None, now=None):
    """Trim one worktree. Returns {"path", "state": trimmed|would|busy|fresh|refused|empty, "bytes", "items"}."""
    wt = Path(wt)
    now = time.time() if now is None else now
    res = {"path": str(wt), "state": "empty", "bytes": 0, "items": []}
    why = check_worktree_target(cfg, wt)
    if why:
        res["state"] = "refused"
        res["why"] = why
        return res
    targets = trim_targets(wt)
    if not targets:
        return res
    if min_idle_s and now - last_activity(wt) < min_idle_s:
        res["state"] = "fresh"
        return res
    procs = processes(cfg) if procs is None else procs
    busy = users_of(wt, procs, wt.name, home=cfg.home)
    if busy:
        res["state"] = "busy"
        res["pids"] = busy
        return res
    for t in targets:
        size = tree_size(t)
        res["bytes"] += size
        res["items"].append(t.name if t.parent == wt else f"{t.parent.name}/{t.name}")
        if apply:
            _rmtree(t)
            log(cfg, f"TRIM {reason} {_short(cfg, t)} {size // (1024 * 1024)} MB")
    res["state"] = "trimmed" if apply else "would"
    return res


def trim_pytest(cfg, apply=False, procs=None, now=None):
    """Old /tmp/pytest-of-<user>/pytest-N dirs. Returns a list of result dicts."""
    now = time.time() if now is None else now
    root = cfg.pytest_root
    out = []
    if not root.is_dir() or root.is_symlink():
        return out
    keep = None
    cur = root / "pytest-current"
    if cur.is_symlink():
        try:
            keep = os.path.realpath(cur)
        except OSError:
            keep = None
    procs = processes(cfg) if procs is None else procs
    pytest_starts = [p["start"] for p in procs if p["start"] is not None
                     and any("pytest" in a or "py.test" in a for a in p["args"])]
    for d in sorted(root.iterdir()):
        if not d.name.startswith("pytest-") or d.name == "pytest-current" or d.is_symlink() or not d.is_dir():
            continue
        r = {"path": str(d), "state": "kept", "bytes": 0}
        out.append(r)
        if keep and os.path.realpath(d) == keep:
            r["why"] = "pytest-current"
            continue
        newest = newest_mtime(d, stop_after=now - cfg.pytest_max_age)
        if newest is None:
            continue
        if now - newest < cfg.pytest_max_age:
            r["why"] = "fresh"
            continue
        if any(s <= newest + 1 for s in pytest_starts):
            r["why"] = "a live pytest is older than it"
            continue
        if users_of(d, procs, home=cfg.home):
            r["why"] = "in use"
            continue
        r["bytes"] = tree_size(d)
        if apply:
            _rmtree(d)
            log(cfg, f"TRIM pytest-tmp {_norm(d)} {r['bytes'] // (1024 * 1024)} MB")
            r["state"] = "trimmed"
        else:
            r["state"] = "would"
    return out


def pilot_worktrees(cfg):
    try:
        return sorted(p for p in cfg.work.iterdir() if p.name.startswith("pilot-") and p.is_dir() and not p.is_symlink())
    except OSError:
        return []


def trim_all_pilots(cfg, apply=False, reason="daily", min_idle_s=None, procs=None, now=None):
    procs = processes(cfg) if procs is None else procs
    idle = cfg.idle_s if min_idle_s is None else min_idle_s
    return [trim_worktree(cfg, w, apply=apply, reason=reason, min_idle_s=idle, procs=procs, now=now)
            for w in pilot_worktrees(cfg)]


def guard(cfg, apply=True, free_fn=None, procs=None, now=None):
    """Disk-pressure guard, run by the watcher before it starts a check.
    Returns {"ok": bool, "free_gb_before", "free_gb_after", "trimmed_bytes"}. ok=False = do NOT start the check."""
    free_fn = free_fn or (lambda: free_gb(cfg))
    before = free_fn()
    res = {"ok": True, "pressure": False, "free_gb_before": round(before, 1), "free_gb_after": round(before, 1),
           "trimmed_bytes": 0}
    if before >= cfg.low_gb:
        return res
    res["pressure"] = True
    dry = "" if apply else "DRY-RUN "
    log(cfg, f"{dry}PRESSURE free={before:.1f}GB < {cfg.low_gb:g}GB: trimming before the next check")
    procs = processes(cfg) if procs is None else procs
    freed = 0
    for r in trim_pytest(cfg, apply=apply, procs=procs, now=now):
        freed += r["bytes"] if r["state"] in ("trimmed", "would") else 0
    for r in trim_all_pilots(cfg, apply=apply, reason="pressure", min_idle_s=cfg.pressure_idle_s, procs=procs, now=now):
        freed += r["bytes"] if r["state"] in ("trimmed", "would") else 0
    after = free_fn()
    res.update(free_gb_after=round(after, 1), trimmed_bytes=freed)
    if after < cfg.refuse_gb:
        res["ok"] = False
        log(cfg, f"{dry}REFUSE free={after:.1f}GB < {cfg.refuse_gb:g}GB after trimming {freed // (1024 * 1024)} MB: no new check starts")
    else:
        log(cfg, f"{dry}PRESSURE done free={after:.1f}GB (trimmed {freed // (1024 * 1024)} MB)")
    return res


def enabled():
    """Kill switch for the watcher hooks: SW_DISK_TRIM=0 turns every automatic trim and the guard off."""
    return os.environ.get("SW_DISK_TRIM", "1") != "0"


def watcher_maintenance(cfg, defer_daily=None, procs=None, now=None):
    """Run by push_watch.py at the start of every pass (every 5 min), before its own skip checks:
    old pytest dirs always; the daily pilot-* trim once per 24 h, deferred while `defer_daily` (a gate/nightly flag) is set."""
    now = time.time() if now is None else now
    procs = processes(cfg) if procs is None else procs
    trim_pytest(cfg, apply=True, procs=procs, now=now)
    stamp = cfg.results / "watch" / "disk_trim_daily.stamp"
    try:
        last = stamp.stat().st_mtime
    except OSError:
        last = 0
    if defer_daily or now - last < 24 * 3600:
        return None
    res = trim_all_pilots(cfg, apply=True, reason="daily", procs=procs, now=now)
    done = [r for r in res if r["state"] == "trimmed"]
    log(cfg, f"DAILY {len(res)} pilot worktrees checked, {len(done)} trimmed, "
             f"{sum(r['bytes'] for r in done) // (1024 * 1024)} MB, {sum(r['state'] == 'busy' for r in res)} busy")
    stamp.parent.mkdir(parents=True, exist_ok=True)
    stamp.write_text(time.strftime("%F %T"))
    os.utime(stamp, (now, now))
    return res


# ---------------------------------------------------------------- CLI

def _print(results):
    tot = 0
    for r in results:
        if r["state"] in ("trimmed", "would"):
            tot += r["bytes"]
        extra = r.get("why") or (",".join(r["items"]) if r.get("items") else "")
        if r.get("pids"):
            extra = f"pids {r['pids'][:5]}"
        print(f"{r['state']:8} {r['bytes'] // (1024 * 1024):>7} MB  {r['path']}  {extra}")
    print(f"total {tot // (1024 * 1024)} MB")


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    mode, rest = argv[0], argv[1:]
    apply = "--apply" in rest
    rest = [a for a in rest if a != "--apply"]
    cfg = Cfg()
    if mode == "worktree":
        if len(rest) != 1:
            print("usage: disk_trim.py worktree <path> [--apply]")
            return 2
        r = trim_worktree(cfg, rest[0], apply=apply, reason="manual")
        _print([r])
        return 2 if r["state"] == "refused" else 0
    if mode == "pytest":
        _print(trim_pytest(cfg, apply=apply))
        return 0
    if mode == "daily":
        procs = processes(cfg)
        res = trim_pytest(cfg, apply=apply, procs=procs) + trim_all_pilots(cfg, apply=apply, reason="daily", procs=procs)
        _print(res)
        return 0
    if mode == "guard":
        r = guard(cfg, apply=apply)
        print(json.dumps(r))
        return 0 if r["ok"] else 4
    if mode == "status":
        print(json.dumps({"free_gb": round(free_gb(cfg), 1), "low_gb": cfg.low_gb, "refuse_gb": cfg.refuse_gb,
                          "pilot_worktrees": len(pilot_worktrees(cfg)), "log": _short(cfg, cfg.log)}))
        return 0
    print(f"unknown mode {mode} (see --help)")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
