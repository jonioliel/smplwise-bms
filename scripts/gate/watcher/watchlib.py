"""Pure logic for the SmplWise push watcher (no I/O, no subprocess). Stdlib only (runs on the runner's python3)."""
import fnmatch
import json
import re
import time
from pathlib import PurePosixPath

WATCH_PREFIXES = ("origin/pilot/", "origin/integ/")
BACKEND_SRC = "smplwise_vms/backend/smplwise/"
BACKEND_TESTS = "smplwise_vms/backend/tests/"
RE_IP = re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}\b")
RE_HOME = re.compile(r"/home/[A-Za-z0-9_.-]+")
RE_MAC = re.compile(r"\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b")


def branch_of(ref):
    """'origin/pilot/x' -> 'pilot/x'; None when the ref is not watched."""
    if not ref.startswith(WATCH_PREFIXES):
        return None
    return ref[len("origin/"):]


def tag_of(branch):
    return re.sub(r"[^A-Za-z0-9._-]", "-", branch)


def result_name(branch, sha):
    return f"{tag_of(branch)}__{sha[:8]}.json"


def scrub(s, limit=300):
    """Remove IPs, MACs and home paths; clip. Results never carry lab values."""
    if not isinstance(s, str):
        return s
    s = RE_MAC.sub("<mac>", RE_IP.sub("<ip>", RE_HOME.sub("~", s)))
    return s[:limit]


def select_work(refs, state, now, max_age_s=7 * 86400, limit=3, bootstrap_age_s=86400):
    """refs: [(refname, sha, commit_epoch)]. state: {branch: last tested sha}.
    Returns (to_test [(branch, sha)], new_state_seen {branch: sha} to record without testing).
    First run (empty state): only branches whose tip is younger than bootstrap_age_s are tested; the rest are
    recorded as seen. Branches older than max_age_s are never tested. At most `limit` per run, newest first."""
    first_run = not state
    todo, seen = [], {}
    for ref, sha, ts in sorted(refs, key=lambda r: -r[2]):
        b = branch_of(ref)
        if not b or state.get(b) == sha:
            continue
        age = now - ts
        if age > max_age_s or (first_run and age > bootstrap_age_s):
            seen[b] = sha
            continue
        todo.append((b, sha))
    return todo[:limit], seen


def _norm_imports(lines):
    return [l for l in lines if re.match(r"\s*(from|import)\s", l)]


def map_backend(files, all_tests, imports_by_test, cap=80):
    """files: changed paths (repo relative). all_tests: ['test_x.py'...]. imports_by_test: {test: [import lines]}.
    Returns [(test, reason)] most specific first, capped."""
    chosen, special = {}, False

    def add(t, why):
        chosen.setdefault(t, why)

    for f in files:
        if f.startswith(BACKEND_TESTS) and f.endswith(".py"):
            n = f[len(BACKEND_TESTS):]
            if n in all_tests:
                add(n, "changed itself")
            continue
        if not f.startswith(BACKEND_SRC):
            continue
        rel = f[len(BACKEND_SRC):]
        if rel.startswith("migrations/") or rel in ("roles.json", "main.py"):
            special = True
        if not rel.endswith(".py"):
            continue
        stem = PurePosixPath(rel).stem
        if stem in ("__init__", "__main__"):
            continue
        for t in all_tests:
            if t == f"test_{stem}.py" or fnmatch.fnmatch(t, f"test_{stem}_*.py"):
                add(t, f"name of {rel}")
        if stem != "main":
            rx = re.compile(r"\b" + re.escape(stem) + r"\b")
            for t in all_tests:
                if any(rx.search(l) for l in _norm_imports(imports_by_test.get(t, []))):
                    add(t, f"imports {stem}")
    if special:
        for t in ("test_migrations.py", "test_access.py"):
            if t in all_tests:
                add(t, "migration / roles / main changed")
    prio = lambda w: 0 if w.startswith("changed") else 1 if w.startswith(("name", "migration")) else 2
    out = sorted(chosen.items(), key=lambda kv: (prio(kv[1]), kv[0]))
    return out[:cap]


def tally(text):
    """(passed, failed) from pytest summary output."""
    p = f = 0
    for m in re.finditer(r"(\d+) passed", text):
        p = int(m.group(1))
    for m in re.finditer(r"(\d+) failed", text):
        f = int(m.group(1))
    return p, f


def failure_lines(text, n=10):
    return [scrub(l) for l in text.splitlines() if l.startswith(("FAILED", "ERROR")) or " error TS" in l or "error TS" in l][:n]


def step(name, state, duration_s=0, **extra):
    d = {"name": name, "state": state, "duration_s": int(duration_s)}
    d.update(extra)
    return d


def overall_state(steps):
    states = [s["state"] for s in steps]
    if any(s == "timeout" for s in states):
        return "timeout"
    if any(s in ("failed", "error") for s in states):
        return "failed"
    return "ok"


def build_result(branch, sha, steps, changed_files, started_epoch, duration_s, failures=(), notes=()):
    """The JSON stored per branch+SHA. No secrets: everything free-text is scrubbed."""
    return {
        "schema": 1,
        "branch": branch,
        "sha": sha,
        "short": sha[:8],
        "state": overall_state(steps),
        "started": time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(started_epoch)),
        "started_epoch": int(started_epoch),
        "finished_epoch": int(started_epoch) + int(duration_s),
        "duration_s": int(duration_s),
        "changed_files": int(changed_files),
        "steps": steps,
        "failures": [scrub(x) for x in list(failures)[:10]],
        "notes": [scrub(x) for x in list(notes)[:5]],
    }


def push_status_entry(result, now):
    """Compatible with the dashboard's existing push_status.json ({branch: {sha, short, epoch, state, summary}})."""
    parts = []
    for s in result["steps"]:
        c = s.get("counts")
        parts.append(f"{s['name']} {s['state']}" + (f" {c['passed']}p/{c['failed']}f" if c else ""))
    d = result["duration_s"]
    summary = "; ".join(parts) + f"; {d // 60}m{d % 60:02d}s"
    if result["failures"]:
        summary += "; " + result["failures"][0][:120]
    return {"sha": result["sha"], "short": result["short"], "epoch": int(now),
            "time": time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime(now)),
            "state": result["state"], "summary": summary}


def prune(names, keep=200):
    """names: result file names; returns those to delete (oldest by name order is not meaningful, so caller passes
    names sorted oldest-first by mtime)."""
    return names[:-keep] if len(names) > keep else []


def parse_remote_ps(text):
    """Parse `ps -eo pid,etimes,args` lines of run_remote.sh runs -> [{mode, branch, elapsed_s}]. Branch names only."""
    runs = []
    for ln in text.splitlines():
        m = re.match(r"\s*(\d+)\s+(\d+)\s+(?:\S*bash\s+)?(?:\S*/)?run_remote\.sh\s+(backend|spec|preview|tsc|clean)\s+(\S+)", ln)
        if m:
            runs.append({"mode": m.group(3), "branch": scrub(m.group(4), 120), "elapsed_s": int(m.group(2))})
    return runs


def summarize_results(blobs, now, limit=12):
    """blobs: raw JSON strings of result files -> compact rows for the dashboard, newest first. Bad files skipped."""
    rows = []
    for b in blobs:
        try:
            d = json.loads(b)
            rows.append({"branch": scrub(d["branch"], 120), "short": str(d["short"])[:8], "state": d.get("state", "?"),
                         "duration_s": d.get("duration_s"), "changed": d.get("changed_files"),
                         "steps": [{"name": s.get("name"), "state": s.get("state"), "counts": s.get("counts")}
                                   for s in d.get("steps", [])],
                         "failure": (d.get("failures") or [""])[0],
                         "age_s": max(0, int(now - int(d.get("finished_epoch") or d.get("started_epoch") or now)))})
        except Exception:
            continue
    rows.sort(key=lambda r: r["age_s"])
    return rows[:limit]


def debounce(todo, deb, now, quiet_s):
    """Coalesce pushes per branch. todo: [(branch, sha)] (one entry per branch: its newest tip). deb: {branch:
    {"sha", "first"}} remembered between passes. A branch runs only after its tip has been unchanged for quiet_s
    seconds (first sighting of a new sha starts the clock), so a burst of pushes yields ONE run, for the newest sha.
    Returns (ready [(branch, sha)], new_deb). Branches no longer in todo are dropped from deb."""
    ready, new = [], {}
    for b, sha in todo:
        e = deb.get(b)
        if not e or e.get("sha") != sha:
            new[b] = {"sha": sha, "first": int(now)}
            continue
        new[b] = e
        if now - int(e.get("first", now)) >= quiet_s:
            ready.append((b, sha))
    return ready, new


def flag_active(mtime, now, max_age_s):
    """A pending-flag file (gate / nightly waiting for the exclusive lock) counts only while it is younger than
    max_age_s, so a stale file left by a crashed waiter cannot block the watcher forever. mtime None = no file."""
    return mtime is not None and now - mtime < max_age_s
