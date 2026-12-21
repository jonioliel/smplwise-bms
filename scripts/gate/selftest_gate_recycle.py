#!/usr/bin/env python3
"""Self-test of GATE-BACKEND-RECYCLE and GATE-MEM-RECAL (docs/changes/GATE-BACKEND-RECYCLE.md) with FAKE data and tiny REAL pytest
runs in a temp directory. No runner, no real suite, no network; the only processes started are `python -m pytest` on a 7-file fake
backend (through the engine's own shard path) and the recycle driver the engine writes. Runs on the runner and on the Windows PC (a
small shim stands in for os.killpg there; the signal case is POSIX-only and says SKIP):

  python3 scripts/gate/selftest_gate_recycle.py   -> one OK / BROKEN / SKIP line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part S  backend_segments: a shard's files cut into consecutive segments of at most GATE_BACKEND_RECYCLE_FILES files, balanced by
        weight; every file exactly once, in the shard's order; small shards and GATE_BACKEND_RECYCLE_FILES=0 stay one process.
Part N  no test file is left out on THIS tree: the v2 shard plan with recycling hands pytest exactly the files of the plan without it
        (the commands the engine would start, captured; the same pytest arguments in every segment).
Part R  real pytest end to end (backend_start_v2 + backend_finish on a fake backend): the same tests, counts and retries with and
        without recycling; the progress record per segment; a shard killed in segment 2 re-runs only what did not finish (segments
        3-4 included); a segment that dies without a summary is a death, never the earlier segment's summary; a collection error
        is a FAIL; an all-deselected segment is no failure; POSIX: a signal reaches the engine and the kernel's OOM line names the
        segment's own pid; the per-segment memory record reaches the report.
Part M  the recalibrated memory model (GATE-MEM-RECAL): every recorded 2.67-2.73 backend process fits its estimate (the old model
        reserved 2983 MB for shards measured at 3.3-5.5 GB); the envelope is minimal, monotone, has a floor and extrapolates up; the
        calibration reads the recorded reports (window, age, segments, heavy files); the recorded simultaneous peaks fit the
        planned reservations; GATE_MEM_CAL=0 / GATE_MEM_PER_SHARD_MB keep the old models.
Part W  wiring: main() and both planners pass each shard's largest segment; the install map, README and change note.
"""
import importlib.util
import json
import math
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import textwrap
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_recycle_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_"))]:
    del os.environ[_k]
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
os.environ["GATE_SCHEDULE"] = "v2"
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []
POSIX = os.name == "posix"

if not hasattr(os, "killpg"):   # Windows shim: the engine's timeout / reap path signals a process group (POSIX only)
    def _killpg(pid, sig):
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            raise ProcessLookupError(pid)
    os.killpg = _killpg
if not hasattr(signal, "SIGKILL"):
    signal.SIGKILL = signal.SIGTERM


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {str(detail)[:900]}"))
    if not cond:
        BAD.append(name)


def skip(name, why):
    print(f"SKIP    {name} ({why})")


def _has_pytest(py):
    try:
        return subprocess.run([str(py), "-c", "import pytest"], capture_output=True, timeout=60).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def pick_python():
    """RECYCLE_SELFTEST_PY, else this interpreter when it has pytest, else the gate's test venv (the runner's system python3 has none)."""
    real_home = Path(os.path.expanduser("~"))
    for py in (os.environ.get("RECYCLE_SELFTEST_PY"), sys.executable, real_home / "smplwisebms" / ".venv" / "bin" / "python"):
        if py and Path(py).exists() and _has_pytest(py):
            return str(py)
    return None


PYT = pick_python()


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_engine():
    rg = load("rg_recycle", HERE / "release_gate.py")
    rg.PY = PYT or sys.executable
    return rg


def reset(rg, recycle=None):
    for d in (rg.COUNTS, rg.SHARD_FILES, rg.SHARD_PROCS, rg.FILE_WEIGHT, rg.ENVIRONMENT, rg.RERUN_EST, rg.MEM_PLAN, rg.RECYCLED):
        d.clear()
    rg.ITEMS.clear()
    rg.PHASES.clear()
    rg.DEADLINE = time.time() + 3000
    rg.SHARD_RERUN = True
    rg.SCHEDULE = "v2"
    if recycle is None:
        os.environ.pop("GATE_BACKEND_RECYCLE_FILES", None)
    else:
        os.environ["GATE_BACKEND_RECYCLE_FILES"] = str(recycle)


# ------------------------------------------------------------------------------------------------------------ Part S: segments
def part_s(rg):
    names = [f"test_{i:03d}.py" for i in range(463)]
    w = {n: 1.0 + (i % 7) for i, n in enumerate(names)}
    segs = rg.backend_segments(names, w, 120)
    flat = [n for s in segs for n in s]
    check("S 463 files at 120 per process: 4 segments, every file exactly once, in the shard's order", len(segs) == 4 and flat == names,
          [len(s) for s in segs])
    check("S no segment holds more than GATE_BACKEND_RECYCLE_FILES files", all(1 <= len(s) <= 120 for s in segs), [len(s) for s in segs])
    sw = [sum(w[n] for n in s) for s in segs]
    check("S the segments are balanced by weight (within 15 % of the mean)", max(sw) <= 1.15 * (sum(sw) / len(sw)), sw)
    skew = {n: (200.0 if i < 5 else 1.0) for i, n in enumerate(names)}   # five heavy files first, the rest cheap
    segs2 = rg.backend_segments(names, skew, 120)
    check("S skewed weights: still every file once, in order, at most 120 per segment",
          [n for s in segs2 for n in s] == names and all(len(s) <= 120 for s in segs2), [len(s) for s in segs2])
    # the runner's 2.74 shards: cheap files first, the file cap cut early and left the rest to the last segment ([900, 628, 938, 1145]);
    # the reservation follows the LARGEST segment, so it must be as small as the file cap allows
    nm = [f"test_c{i:03d}.py" for i in range(466)]
    capped = {n: (1.0 if i < 120 else 3.0) for i, n in enumerate(nm)}
    segs3 = rg.backend_segments(nm, capped, 120)
    sw3 = [sum(capped[n] for n in s) for s in segs3]
    check("S cheap files first, heavy after: 4 segments, the largest as small as 120 files allow (348 = 116 heavy files)",
          len(segs3) == 4 and max(sw3) == 348.0 and [n for s in segs3 for n in s] == nm and all(len(s) <= 120 for s in segs3),
          ([len(s) for s in segs3], sw3))
    check("S a shard of at most GATE_BACKEND_RECYCLE_FILES files stays ONE process (a targeted run is unchanged)",
          rg.backend_segments(names[:120], w, 120) == [names[:120]] and rg.backend_segments(names[:7], w, 120) == [names[:7]])
    check("S GATE_BACKEND_RECYCLE_FILES=0: no recycling", rg.backend_segments(names, w, 0) == [names])
    check("S no weights known: the files are cut by count", [len(s) for s in rg.backend_segments(names[:10], {}, 4)] in ([4, 3, 3], [3, 4, 3], [3, 3, 4], [4, 4, 2]),
          [len(s) for s in rg.backend_segments(names[:10], {}, 4)])
    check("S an empty shard: no segment", rg.backend_segments([], w, 120) == [])
    reset(rg)
    # the default was 120 at first; at 120 the cheap files of the 2.74 tree hit the file cap and left 1028 s segments (~2.5 GB each,
    # 3 Playwright slots beside 3 shards); at 100 the largest is 765-824 s (~2.2 GB, 4 slots) for one more process start per shard
    check("S the knob: v2 default 100 files per process, v1 off (the 2.9.2 gate unchanged), the environment wins",
          rg.recycle_files() == 100, rg.recycle_files())
    rg.SCHEDULE = "v1"
    v1 = rg.recycle_files()
    rg.SCHEDULE = "v2"
    os.environ["GATE_BACKEND_RECYCLE_FILES"] = "150"
    v150 = rg.recycle_files()
    os.environ.pop("GATE_BACKEND_RECYCLE_FILES")
    check("S ... v1 -> 0, GATE_BACKEND_RECYCLE_FILES=150 -> 150", v1 == 0 and v150 == 150, (v1, v150))


# ------------------------------------------------------------------------------------------------------------ Part N: this tree
class FakeP:
    def __init__(self, pid):
        self.pid, self.returncode = pid, 0

    def poll(self):
        return 0

    def wait(self, timeout=None):
        return 0


def captured_start(rg, root, n, recycle):
    """backend_start_v2 on this tree with spawn() captured: [(pytest files of every process, its pytest arguments)] per shard."""
    reset(rg, recycle)
    rg._BCOSTS = None
    logd = TMP / f"pn_{n}_{recycle}"
    logd.mkdir()
    started = []
    orig = rg.spawn

    def fake_spawn(cmd, cwd, log, env=None):
        started.append([str(c) for c in cmd])
        return FakeP(10000 + len(started))

    rg.spawn = fake_spawn
    try:
        procs, nfiles, plan = rg.backend_start_v2(root, logd, n)
    finally:
        rg.spawn = orig
    out = []
    for cmd, x in zip(started, plan):
        if "-m" in cmd and "pytest" in cmd:
            out.append([(cmd, x)])
        else:   # the recycle driver: its plan names the pytest command of every segment
            pl = json.loads(Path(cmd[-1]).read_text(encoding="utf-8"))
            out.append([(s["cmd"], x) for s in pl["segments"]])
    return out, nfiles, plan


def files_of(cmd):
    return [c[len("tests/"):] for c in cmd if c.startswith("tests/") and c.endswith(".py")]


def args_of(cmd):
    """The pytest arguments without the files and the per-process paths (basetemp, junit)."""
    out, skip_next = [], False
    for c in cmd:
        if skip_next:
            skip_next = False
            continue
        if c in ("--basetemp", "--junitxml"):
            skip_next = True
            continue
        if not (c.startswith("tests/") and c.endswith(".py")):
            out.append(c)
    return out


def part_n(rg):
    root = HERE.parent.parent
    bt = root / "smplwise_vms" / "backend" / "tests"
    if not bt.is_dir():
        skip("N no file left out on this tree", "an installed copy has no tree next to it")
        return
    allf = sorted(p.name for p in bt.glob("test_*.py"))
    seed = json.loads((HERE / "gate_durations.json").read_text(encoding="utf-8")).get("backend_seconds") or {}
    files = [(f, (bt / f).stat().st_size) for f in allf]
    for n in (3, 6):
        parts = rg.plan_backend_shards(files, n, seed)
        wmap = rg.backend_weights(files, seed)
        segs = [rg.backend_segments(names, wmap, 120) for names, _, alone in parts if names]
        flat = [f for ss in segs for s in ss for f in s]
        check(f"N {n} shards on this tree ({len(allf)} files): the segments of every shard hold every test file exactly once",
              sorted(flat) == allf and len(flat) == len(set(flat)), (len(flat), len(set(flat)), len(allf)))
        check(f"N {n} shards: each shard's segments are its own files in its own order",
              all([f for s in ss for f in s] == names for ss, (names, _, _) in zip(segs, [p for p in parts if p[0]])))
    on, nf_on, plan_on = captured_start(rg, root, 3, None)
    off, nf_off, plan_off = captured_start(rg, root, 3, 0)
    f_on = [f for sh in on for cmd, _ in sh for f in files_of(cmd)]
    f_off = [f for sh in off for cmd, _ in sh for f in files_of(cmd)]
    check("N the processes the engine starts (recycling on) hand pytest every test file of the tree exactly once",
          sorted(f_on) == allf and len(f_on) == len(set(f_on)), (len(f_on), len(set(f_on)), len(allf)))
    check("N ... exactly the files of the run without recycling, shard for shard",
          [sorted(f for cmd, _ in sh for f in files_of(cmd)) for sh in on] == [sorted(f for cmd, _ in sh for f in files_of(cmd)) for sh in off]
          and nf_on == nf_off, (nf_on, nf_off))
    big = [sh for sh in on if len(sh) > 1]
    check("N the 3 balanced shards of a full run are recycled (more than one process each), the heavy one-file shards are not",
          len(big) == 3 and all(len(sh) == 1 for sh in on if sh not in big), [len(sh) for sh in on])
    a0 = [args_of(cmd) for sh in off for cmd, _ in sh]
    check("N every segment runs the same pytest arguments as an unrecycled shard (markers, plugins, retention, lane selection)",
          all(args_of(cmd) == a0[0] for sh in on for cmd, _ in sh), (a0[0], [args_of(c) for sh in on for c, _ in sh][:2]))
    xmls = [cmd[cmd.index("--junitxml") + 1] for sh in on for cmd, _ in sh]
    check("N each segment writes its own junit XML that still matches backend_s*.xml (the next gate's per-file costs), none shared",
          len(xmls) == len(set(xmls)) and all(Path(x).name.startswith("backend_s") and x.endswith(".xml") for x in xmls), xmls[:4])
    seg_rec = [x.get("segments") for x in plan_on if not x.get("alone")]
    check("N the shard plan of the report lists each recycled shard's segments (files, weight) and its largest segment",
          all(s and sum(y["files"] for y in s) == x["files"] and x.get("chunk_weight") == max(y["weight"] for y in s)
              for s, x in zip(seg_rec, [x for x in plan_on if not x.get("alone")])), plan_on[:1])


# ------------------------------------------------------------------------------------------------------------ Part R: real pytest
TESTS = {
    "test_r1.py": """
        def test_one():
            assert True
        def test_two():
            assert True
    """,
    "test_r2.py": """
        import os, pathlib
        M = pathlib.Path(os.environ["RCY_MARKS"])
        def test_ok():
            assert True
        def test_flaky_once():
            p = M / "r2_flaky"
            if not p.exists():
                p.write_text("x")
                assert False, "first run"
    """,
    "test_r3.py": """
        import pytest
        def test_ok():
            assert True
        def test_skip():
            pytest.skip("not here")
    """,
    "test_r4.py": """
        import os, pathlib, signal
        M = pathlib.Path(os.environ["RCY_MARKS"])
        def test_ok():
            assert True
        def test_killer():
            p = M / "r4_killed"
            how = os.environ.get("RCY_KILL", "")
            if how and not p.exists():
                p.write_text("x")
                if how == "signal":
                    os.kill(os.getpid(), signal.SIGKILL)
                os._exit(137)   # what the OOM killer leaves: no summary, rc 137 / -9
    """,
    "test_r5.py": """
        import pytest
        @pytest.mark.timing_lane
        def test_lane_only():
            assert True
    """,
    "test_r6.py": """
        import pytest
        @pytest.mark.timing_lane
        def test_lane_only_too():
            assert True
    """,
    "test_r7.py": """
        def test_last_a():
            assert True
        def test_last_b():
            assert True
    """,
}
COSTS = {f: 10.0 for f in TESTS}   # equal weights: 2 files per segment -> [r1, r2] [r3, r4] [r5, r6] [r7]


def make_backend(name, extra=None, drop=()):
    wt = TMP / name
    td = wt / "smplwise_vms" / "backend" / "tests"
    td.mkdir(parents=True)
    for f, src in {**TESTS, **(extra or {})}.items():
        if f not in drop:
            (td / f).write_text(textwrap.dedent(src), encoding="utf-8")
    marks = TMP / f"{name}_marks"
    marks.mkdir()
    logd = TMP / f"{name}_logs"
    logd.mkdir()
    return wt, logd, marks


def shard_run(rg, name, recycle, kill="", extra=None, drop=(), kernel=None):
    reset(rg, recycle)
    rg._BCOSTS = dict(COSTS)
    wt, logd, marks = make_backend(name, extra, drop)
    os.environ.update(RCY_MARKS=str(marks), RCY_KILL=kill, GATE_BACKEND_HEAVY="0")
    procs, nfiles, plan = rg.backend_start_v2(wt, logd, 1)
    if kernel is not None:
        rg.kernel_oom_events = kernel(logd)
    rg.backend_finish(procs, wt, logd)
    return wt, logd, plan


def junit_ids(logd, pattern):
    import xml.etree.ElementTree as ET
    ids = set()
    for xp in sorted(Path(logd).glob(pattern)):
        for _, el in ET.iterparse(str(xp)):
            if el.tag == "testcase":
                ids.add(el.get("classname", "") + "::" + el.get("name", ""))
    return ids


def items(rg):
    return {i["id"]: i for i in rg.ITEMS if i["category"] == "backend"}


def part_r(rg):
    if not PYT:
        skip("R real pytest", "no interpreter with pytest (set RECYCLE_SELFTEST_PY)")
        return
    orig_kernel = rg.kernel_oom_events
    # 1. the same tests with and without recycling
    _, l0, p0 = shard_run(rg, "r_off", 0)
    c0, it0, v0 = dict(rg.COUNTS.get("backend", {})), items(rg), rg.compute_verdict([])
    _, l1, p1 = shard_run(rg, "r_on", 2)
    c1, it1, v1 = dict(rg.COUNTS.get("backend", {})), items(rg), rg.compute_verdict([])
    check("R without recycling: 8 passed, 1 skipped, the fail-once test FLAKY, verdict pass (the reference)",
          c0.get("pass") == 8 and c0.get("skipped") == 1 and c0.get("fail") == 0 and c0.get("flaky") == 1 and v0 == "pass", (c0, it0))
    check("R with recycling (2 files per process): the same counts, the same retry verdicts, verdict pass",
          c1 == c0 and {k: v["status"] for k, v in it1.items()} == {k: v["status"] for k, v in it0.items()} and v1 == "pass", (c1, it1))
    ids0, ids1 = junit_ids(l0, "backend_s1.xml"), junit_ids(l1, "backend_s1_r*.xml")
    check("R the same test ids ran (junit of the one process = the union of the segments' junit): none left out, none added",
          ids0 and ids0 == ids1 and len(ids1) == 10, (sorted(ids0 ^ ids1), len(ids1)))
    check("R one junit XML per segment, all matching backend_s*.xml; the per-file costs cover every file that has tests",
          len(list(l1.glob("backend_s1_r*.xml"))) == 4 and set(rg.junit_costs(l1 / "backend_s1_r1.xml")) == {"test_r1.py", "test_r2.py"}
          and {f for x in l1.glob("backend_s*.xml") for f in rg.junit_costs(x)} == {"test_r1.py", "test_r2.py", "test_r3.py", "test_r4.py", "test_r7.py"})
    log = (l1 / "backend_s1.log").read_text(errors="replace")
    c, fails = rg.parse_pytest(log)
    check("R the shard log ends with ONE summary over all segments that parse_pytest reads (8 passed, 1 failed, 1 skipped)",
          c.get("passed") == 8 and c.get("failed") == 1 and c.get("skipped") == 1 and rg.RECYCLE_MARK in log
          and [n for n, _ in fails] == ["tests/test_r2.py::test_flaky_once"], (c, fails, log[-800:]))
    st = rg.recycle_state(l1, 1) or {}
    segs = st.get("segments") or []
    check("R the driver's record: 4 segments complete, files 2/2/2/1, the fail-once segment rc 1, the deselected one rc 5",
          st.get("complete") is True and [s.get("files") for s in segs] == [2, 2, 2, 1] and [s.get("rc") for s in segs] == [1, 0, 5, 0]
          and st.get("rc") == 1, st)
    check("R every segment is its own pytest process (its own pid)", len({s.get("pid") for s in segs}) == 4, segs)
    if POSIX and sys.platform.startswith("linux"):
        check("R each segment's peak resident memory is recorded (wait4 ru_maxrss)", all((s.get("maxrss_mb") or 0) > 0 for s in segs), segs)
    else:
        skip("R each segment's peak resident memory is recorded", "wait4 is Linux-only here")
    prog = (l1 / "backend_s1.progress").read_text(errors="replace")
    check("R the progress record marks every segment's files before its process starts (B lines)",
          [ln.split("\t")[1] for ln in prog.splitlines() if ln.startswith("B\t")] == ["1", "2", "3", "4"], prog[:400])
    shards = [dict(x) for x in p1]
    rg.attach_recycle_records(shards, l1)
    check("R the report's shard plan gets each segment's record (weight, files, peak, wall, rc)",
          len(shards[0].get("segments") or []) == 4 and all("wall_s" in s and "rc" in s and "weight" in s for s in shards[0]["segments"]), shards)

    # 2. killed in segment 2: segments 3 and 4 never ran - their files must be re-run, not taken as finished
    def oom_log(logd):
        def ev(since, runner=None):
            st = rg.recycle_state(logd, 1) or {}
            pid = ((st.get("segments") or [{}])[-1]).get("pid")
            return ([{"pid": pid, "name": "python", "kind": "global", "anon_rss_mb": 2400, "oom_score_adj": 300,
                      "time": "2026-12-20T01:00:00+0000"}], "journalctl -k")
        return ev

    _, lk, _ = shard_run(rg, "r_kill", 2, kill="exit", kernel=oom_log)
    ck, itk = dict(rg.COUNTS.get("backend", {})), items(rg)
    sh = itk.get("shard 1", {})
    check("R killed in segment 2 (rc 137): RECOVERED, re-run alone, the counts are complete (8 passed, 1 skipped) - nothing lost",
          sh.get("status") == "RECOVERED" and ck.get("pass") == 8 and ck.get("skipped") == 1 and ck.get("fail") == 0
          and rg.compute_verdict([]) == "pass", (sh, ck))
    rtext = (lk / "backend_rerun_s1.log").read_text(errors="replace") if (lk / "backend_rerun_s1.log").exists() else ""
    deaths = (rg.ENVIRONMENT.get("shard_deaths") or [{}])[0]
    check("R ... the re-run took test_r4 (killed inside) and the never-started segments' files (test_r5-7), not test_r1-3",
          deaths.get("rerun_files") == 4 and deaths.get("finished") == 3 and "4 passed" in rtext, (deaths, rtext[-400:]))
    check("R ... the kernel's OOM line names the SEGMENT's pid (the driver's child), so the cause is 'OOM: kernel OOM killer'",
          "OOM: kernel OOM killer at 2026-12-20T01:00:00+0000" in sh.get("reason", "") and sh.get("environment") == "oom", sh)
    rg.kernel_oom_events = orig_kernel

    # 3. a segment that ends without a summary but with rc 1: a death, never the previous segment's summary
    _, ld, _ = shard_run(rg, "r_nosum", 2, extra={"conftest.py": """
        import os, pathlib
        def pytest_sessionfinish(session, exitstatus):
            p = pathlib.Path(os.environ["RCY_MARKS"]) / "nosum"
            if any(i.nodeid.startswith("tests/test_r3.py") for i in session.items) and not p.exists():
                p.write_text("x")
                os._exit(1)
    """})
    cd, itd = dict(rg.COUNTS.get("backend", {})), items(rg)
    log = (ld / "backend_s1.log").read_text(errors="replace")
    check("R a segment without a summary (rc 1): the driver stops and prints no total; the engine treats the shard as died",
          rg.RECYCLE_MARK not in log and rg.shard_counts(1, log)[0] == {} and itd.get("shard 1", {}).get("status") == "RECOVERED", (itd, log[-500:]))
    check("R ... and after the re-run of the unfinished segments the counts are complete (8 passed, 1 skipped)",
          cd.get("pass") == 8 and cd.get("skipped") == 1 and cd.get("fail") == 0, cd)
    rg.RECYCLED[1] = {"state": str(ld / "backend_s1.recycle.json")}
    check("R shard_counts: a recycled shard's log without the driver's total is no summary; with it, the total",
          rg.shard_counts(1, "3 passed in 1.00s\n")[0] == {} and rg.shard_counts(1, f"1 passed in 1.00s\n4 passed in 2.00s {rg.RECYCLE_MARK} x\n")[0] == {"passed": 4}
          and rg.shard_counts(2, "3 passed in 1.00s\n")[0] == {"passed": 3})
    rg.RECYCLED.clear()

    # 4. a collection error in segment 2: FAIL (rc 2) - and the other segments still ran
    _, lc, _ = shard_run(rg, "r_coll", 2, extra={"test_r3.py": "def test_ok(:\n    pass\n"})
    itc, cc = items(rg), dict(rg.COUNTS.get("backend", {}))
    check("R a collection error in segment 2 is a FAIL of the shard (pytest rc=2), the gate is red",
          itc.get("shard 1", {}).get("status") == "FAIL" and "rc=2" in itc["shard 1"].get("reason", "") and rg.compute_verdict([]) == "fail", itc)
    check("R ... and the segments after it still ran (test_r1 2 + test_r2 1 + test_r7 2 = 5 passed; test_r4 shared the broken segment)",
          cc.get("pass") == 5, cc)

    # 5. a shard whose every test is deselected gets the verdict an unrecycled one gets (the base engine: pytest's "2 deselected" line
    #    is no summary for parse_pytest -> "died", every file finished by the progress record -> RECOVERED, nothing re-run); one
    #    deselected segment among others is no failure (case 1)
    drop = ("test_r1.py", "test_r2.py", "test_r3.py", "test_r4.py", "test_r7.py")
    shard_run(rg, "r_desel0", 0, drop=drop)
    it0 = dict(items(rg).get("shard 1") or {})
    shard_run(rg, "r_desel", 1, drop=drop)
    ite = items(rg)
    check("R every segment deselected (nothing ran): the same verdict and reason as the unrecycled shard of the same files",
          bool(it0) and {k: ite.get("shard 1", {}).get(k) for k in ("status", "reason")} == {k: it0.get(k) for k in ("status", "reason")},
          (it0, ite.get("shard 1")))

    # 6. POSIX: a segment killed by a signal -> the driver dies of the same signal (rc < 0 for the engine)
    if POSIX:
        _, ls, _ = shard_run(rg, "r_sig", 2, kill="signal")
        sts = rg.recycle_state(ls, 1) or {}
        its = items(rg)
        check("R POSIX: a segment killed by SIGKILL -> the driver ends by SIGKILL too (rc -9), the shard re-runs and recovers",
              (sts.get("segments") or [{}])[-1].get("rc") == -9 and its.get("shard 1", {}).get("status") == "RECOVERED"
              and rg.COUNTS["backend"].get("pass") == 8, (sts, its))
    else:
        skip("R a segment killed by a signal", "POSIX only")
    for k in ("RCY_MARKS", "RCY_KILL", "GATE_BACKEND_HEAVY", "GATE_BACKEND_RECYCLE_FILES"):
        os.environ.pop(k, None)


# ------------------------------------------------------------------------------------------------------------ Part M: memory model
# Recorded on the runner (read-only, the reports' environment.guard.shard_rss_max_mb and backend_shards), 2.67-2.73, balanced shards:
# report -> [(weight, peak MB)], the shards' simultaneous peak (shards_rss_sum_max_mb) and the engine's reservation of that run.
RECORDED = {
    "2.73 r2 935d17395": ([(3587.4, 3300), (3587.4, 2811), (3587.4, 3245)], 9350, 2983),
    "2.73 r1 6ceda1edb": ([(3389.8, 2948), (3389.8, 3150), (3389.8, 3168)], 9185, 2981),
    "2.72 r2 da23ffb1e": ([(747.2, 1029), (747.2, 1190), (747.2, 1588)], 3589, 1031),
    "2.72 r1 bc0652bb2": ([(3107.5, 2573), (3107.5, 3895), (3107.5, 2804)], 9238, 2983),
    "2.71 r2 f48200ca2": ([(1822.4, 2148), (1822.4, 2362), (1822.4, 2002)], 6346, 1813),
    "2.71 r1 6e65fd33c": ([(2970.3, 3764), (2970.3, 3243), (2970.3, 2654)], 9623, 2981),
    "2.70 r2 219f0d797": ([(3105.3, 4441), (3105.3, 4753), (3105.3, 4452)], 13585, 2981),
    "2.70 r1 583dfd457": ([(3142.6, 5454), (3142.6, 3466), (3142.6, 4129)], 12734, 2980),
    "2.69 f9160b3de": ([(724.0, 1558), (724.0, 1504), (723.9, 1484)], 4278, 1071),
    "2.69 2fb02bfd9": ([(628.9, 1303), (628.9, 1304), (628.9, 1991)], 4588, 1012),
    "2.69 399bc5b1c": ([(3188.4, 4260), (3188.4, 4344), (3188.4, 4229)], 12231, 2982),
    "2.69 c1785102f": ([(1375.0, 2532), (1375.0, 2747), (1375.0, 2767), (1375.0, 2040), (1375.0, 2110), (1375.0, 2372)], 13209, 1741),
    "2.67 3d0a9a454": ([(528.2, 1182), (528.2, 1273), (528.2, 2107)], 4513, 986),
}
HEAVY = {"test_doorwin2_calendar.py": 805, "test_error_contract_inventory_2490.py": 1182, "test_request_strict_f123_2520.py": 1337}


def write_report(res, name, shards, peaks, age_s=0, recycle=None, extra_name=None):
    doc = {"verdict": "pass", "tier": "L", "backend_shards": shards,
           "environment": {"guard": {"shard_rss_max_mb": {str(k): v for k, v in peaks.items()}}}}
    if recycle:
        doc["environment"]["recycle"] = recycle
    p = res / name
    p.write_text(json.dumps(doc), encoding="utf-8")
    t = time.time() - age_s
    os.utime(p, (t, t))
    return p


def part_m(rg):
    reset(rg)
    rg._MEMCAL[0] = None
    cal = rg.mem_calibration()
    check("M no recorded report next to the engine: the calibration falls back to the committed seed of the recorded runs",
          cal.get("source") == "seed" and cal.get("chunks", 0) >= 39, {k: cal.get(k) for k in ("source", "chunks", "reports")})
    old = [rg.MEM_SHARD_BASE_MB + rg.MEM_BACKEND_GROWTH_MB * w / (3 * w + 75) for w, _ in RECORDED["2.70 r1 583dfd457"][0]]
    check("M (the defect) the old model reserved ~2983 MB for a full-run shard that was measured at 5454 MB (2.70 r1)",
          max(old) < 3000 < 5454, old)
    miss = [(r, w, p, rg.chunk_mb(w)) for r, (pts, _, _) in RECORDED.items() for w, p in pts if rg.chunk_mb(w) < p]
    check("M every recorded backend process (13 reports, 42 shards) fits its recalibrated estimate: no overcommit", not miss, miss[:6])
    hmiss = [(f, p, rg.heavy_mb(f)) for f, p in HEAVY.items() if rg.heavy_mb(f) < p]
    check("M the heavy one-file shards fit too (test_request_strict_f123_2520.py: 1337 MB measured, 1200 reserved before)", not hmiss, hmiss)
    ws = [0, 100, 300, 528.2, 700, 900, 1200, 1822.4, 2500, 3142.6, 3587.4, 5000, 10000]
    est = [rg.chunk_mb(w) for w in ws]
    check("M the estimate never falls as a process gets heavier, and a fresh process gets at least the base",
          all(a <= b for a, b in zip(est, est[1:])) and est[0] >= rg.MEM_SHARD_BASE_MB, list(zip(ws, est)))
    check("M beyond the heaviest recorded process the estimate keeps growing in proportion (a 1-shard backend is not 'free')",
          rg.chunk_mb(10000) > rg.chunk_mb(5000) > rg.chunk_mb(3587.4), est[-3:])
    hull = cal.get("hull") or []
    check("M the envelope is minimal: each corner of it is a recorded process (est == the measurement there)",
          hull and all(rg.chunk_mb(w) == int(round(p)) for w, p in hull[1:]), hull)
    check("M a typical recycled segment (~900 s of a 3-shard full run) is estimated below a whole shard",
          rg.chunk_mb(900) < rg.chunk_mb(3587.4), (rg.chunk_mb(900), rg.chunk_mb(3587.4)))
    over = []
    for r, (pts, simul, _) in RECORDED.items():
        mb = rg.shard_reservations([w for w, _ in pts], [False] * len(pts))
        if sum(mb) < simul:
            over.append((r, sum(mb), simul))
    check("M every recorded run's simultaneous shard peak fits the sum of its recalibrated reservations (the 2.70 r2 13,585 MB too)",
          not over, over)
    check("M the recorded runs' OLD reservations did not (2.70 r2: 3 x 2981 = 8943 < 13585 MB) - the reason of this row",
          sum(r for r in [RECORDED["2.70 r2 219f0d797"][2]] * 3) < RECORDED["2.70 r2 219f0d797"][1])

    # reservations with chunks / heavy names / the switches
    mb = rg.shard_reservations([3587.4, 3587.4, 27.5], [False, False, "test_doorwin2_calendar.py"], None, chunks=[900.0, None, None])
    check("M shard_reservations: a recycled shard reserves its LARGEST SEGMENT's estimate, an unrecycled one its whole weight's, "
          "a heavy file its own record", mb == [rg.chunk_mb(900.0), rg.chunk_mb(3587.4), rg.heavy_mb("test_doorwin2_calendar.py")], mb)
    check("M equal_shard_mb (the planner's shard-count search): 3 equal shards of a full run, recycled at the default 100 files",
          rg.equal_shard_mb(3) == [rg.chunk_mb(cal["full_weight"] / 3 / math.ceil(cal["full_files"] / 3 / 100))] * 3,
          (rg.equal_shard_mb(3), cal.get("full_weight"), cal.get("full_files")))
    keep = rg.MEM_CAL_ON
    rg.MEM_CAL_ON = False
    check("M GATE_MEM_CAL=0: the GATE-MEM-2630 model (500 + a share of 7500 MB), with the segment as the share when recycled",
          rg.shard_reservations([4151.1] * 3 + [31.2], [False] * 3 + [True], 12530.9) == [2985] * 3 + [1200]
          and rg.shard_reservations([4151.1], [False], 12530.9, chunks=[1000.0]) == [int(round(500 + 7500 * 1000 / 12530.9))])
    rg.MEM_CAL_ON = keep
    rg._FLAT_SHARD, kf = "2000", rg.MEM_PER_SHARD_MB
    rg.MEM_PER_SHARD_MB = 2000
    check("M GATE_MEM_PER_SHARD_MB set: still the flat value for every shard", rg.shard_reservations([4000, 30], [False, True], chunks=[900, None]) == [2000, 2000])
    rg._FLAT_SHARD, rg.MEM_PER_SHARD_MB = "", kf
    # the planner (gate2_select.estimate) weighs the files by the cost seed (gate2_costs.json: 18,297 s for the backend), the engine by
    # the runner's junit (~10.8k s): the envelope is in the engine's seconds, so the planner converts with cost_scale(its full weight)
    # (on the runner without it the planner put 3 recycled shards at 3.3-3.7 GB and one-process shards at 9.7 GB)
    sc = rg.cost_scale(18297.0)
    check("M cost_scale: the calibration's full-suite weight over the caller's (the planner's seed seconds -> the engine's)",
          sc is not None and abs(sc - cal["full_weight"] / 18297.0) < 1e-9, (sc, cal.get("full_weight")))
    check("M ... shard_reservations(scale=) on the seed's seconds = the reservations of the same shards in the engine's seconds",
          rg.shard_reservations([6000.0, 30.0], [False, "test_doorwin2_calendar.py"], 18297.0, chunks=[1500.0, None], scale=sc)
          == rg.shard_reservations([6000.0 * sc, 30.0 * sc], [False, "test_doorwin2_calendar.py"], None, chunks=[1500.0 * sc, None])
          and rg.shard_reservations([6000.0], [False], 18297.0, chunks=[1500.0], scale=sc)[0] < rg.shard_reservations([6000.0], [False], 18297.0, chunks=[1500.0])[0])
    check("M ... no scale (the engine, --plan) and no total: unchanged; GATE_MEM_CAL=0 has no scale (its share is scale-free)",
          rg.cost_scale(None) is None and rg.cost_scale(0) is None)
    plan = rg.mem_plan(14706, 3, 10, shard_mb=rg.equal_shard_mb(3))
    check("M the memory plan line names the calibrated model", "recorded" in plan.get("model", "") or "seed" in plan.get("model", ""), plan.get("model"))

    # the calibration reads the recorded reports of the results directory
    res = TMP / "results"
    for f in res.glob("*"):
        f.unlink()
    write_report(res, "gate_a_1.json", [{"shard": 1, "files": 400, "weight": 3000.0}, {"shard": 2, "files": 1, "weight": 20.0, "alone": "test_heavy_x.py"}],
                 {1: 4000, 2: 1500}, age_s=300)
    write_report(res, "gate_b_2.json", [{"shard": 1, "files": 460, "weight": 3500.0, "chunk_weight": 900.0,
                                         "segments": [{"files": 115, "weight": 900.0, "maxrss_mb": 1800}, {"files": 115, "weight": 850.0, "maxrss_mb": 1700},
                                                      {"files": 115, "weight": 880.0, "maxrss_mb": 2100}, {"files": 115, "weight": 870.0, "maxrss_mb": None}]}],
                 {1: 2300}, age_s=200)
    write_report(res, "gate_c_3.json", [{"shard": 1, "files": 60, "weight": 600.0}], {1: 1400}, age_s=100)
    write_report(res, "gate_c_3.selection.json", [{"shard": 1, "files": 60, "weight": 600.0}], {1: 99999}, age_s=50)
    write_report(res, "gate_old_0.json", [{"shard": 1, "files": 60, "weight": 600.0}], {1: 88888}, age_s=40 * 86400)
    rg._MEMCAL[0] = None
    recs = rg.mem_records([res])
    pts = sorted((round(w, 1), p) for w, p, _ in recs["chunks"])
    check("M records: an unrecycled shard -> (its weight, its peak); a recycled one -> one record per segment (its own peak; a "
          "segment without wait4 -> the shard's peak); the selection/engine JSONs and reports older than 30 days are not read",
          pts == [(600.0, 1400), (850.0, 1700), (870.0, 2300), (880.0, 2100), (900.0, 1800), (3000.0, 4000)], pts)
    check("M records: a heavy one-file shard -> its file's record", recs["heavy"] == {"test_heavy_x.py": 1500}, recs["heavy"])
    res2 = TMP / "results_full"
    res2.mkdir(exist_ok=True)
    write_report(res2, "gate_f_1.json", [{"shard": 1, "files": 100, "weight": 1000.0}, {"shard": 2, "files": 1, "weight": 30.0, "alone": "test_heavy_x.py"}],
                 {1: 2000, 2: 900}, age_s=100)
    check("M records: the full-suite weight / files = the largest run's shards together, the heavy one-file shards included",
          recs["full"] == (3500.0, 460) and rg.mem_records([res2])["full"] == (1030.0, 101), (recs["full"], rg.mem_records([res2])["full"]))
    os.environ["GATE_MEM_CAL_REPORTS"] = "1"
    rg.MEM_CAL_REPORTS = 1
    r1 = rg.mem_records([res])
    check("M GATE_MEM_CAL_REPORTS=1: only the newest report", sorted(p for _, p, _ in r1["chunks"]) == [1400], r1["chunks"])
    os.environ.pop("GATE_MEM_CAL_REPORTS")
    rg.MEM_CAL_REPORTS = 12
    rg._MEMCAL[0] = None
    cal2 = rg.mem_calibration()
    check("M with recorded reports the calibration comes from them (source 'recorded runs', 3 reports), not the seed",
          cal2.get("source") == "recorded runs" and cal2.get("reports") == 3 and rg.chunk_mb(900) >= 2100 and rg.chunk_mb(3000) >= 4000,
          {k: cal2.get(k) for k in ("source", "reports", "chunks", "hull")})
    for f in res.glob("*"):
        f.unlink()
    rg._MEMCAL[0] = None


# ------------------------------------------------------------------------------------------------------------ Part W: wiring
def part_w():
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("W main(): each shard reserves by its largest segment, the growth rate per segment, the records reach the report",
          "chunks=[x.get(\"chunk_weight\") for x in bsh]" in src and "SHARD_WALL[x[\"shard\"]] = mb, float(x.get(\"chunk_weight\") or x[\"weight\"] or 0.0)" in src
          and "attach_recycle_records(extra.get(\"backend_shards\"), logd)" in src)
    check("W the shards' deaths and summaries go through shard_counts() (a recycled shard without the driver's total died)",
          src.count("shard_counts(k, ") >= 2)
    g2 = (HERE / "gate2_select.py").read_text(encoding="utf-8")
    check("W gate2_select's planner and --plan reserve by the largest segment too", "chunks=" in g2 and "rg.backend_segments(" in g2
          and src.count("backend_segments(") >= 3)
    check("W gate2_select's planner converts its seed seconds to the engine's (scale=rg.cost_scale(...))", "scale=rg.cost_scale(" in g2)
    import engine_sync as es
    check("W install map: the self-test goes to ~/gate2 next to the others", es.INSTALL_MAP.get("selftest_gate_recycle.py") == ["gate2/selftest_gate_recycle.py"])
    rd = HERE / "README_GATE_FAST.md"
    if rd.is_file():
        t = rd.read_text(encoding="utf-8")
        check("W README_GATE_FAST.md documents the knobs", all(k in t for k in ("GATE_BACKEND_RECYCLE_FILES", "GATE_MEM_CAL", "GATE_MEM_CAL_REPORTS")))
    doc = HERE.parent.parent / "docs" / "changes" / "GATE-BACKEND-RECYCLE.md"
    if doc.is_file():
        t = doc.read_text(encoding="utf-8")
        check("W the change note: knobs, the measurement, the expected saving, rollback",
              all(k in t for k in ("GATE_BACKEND_RECYCLE_FILES", "GATE_MEM_CAL", "saving", "Rollback")))
    else:
        skip("W the change note", "an installed copy has no docs next to it")


def main():
    try:
        rg = load_engine()
        for name, part in (("S", lambda: part_s(rg)), ("N", lambda: part_n(rg)), ("R", lambda: part_r(rg)), ("M", lambda: part_m(rg)),
                           ("W", part_w)):
            try:
                part()
            except Exception as e:   # noqa: BLE001 - a missing function on an older engine is a broken case, not a crash of the test
                import traceback
                traceback.print_exc(limit=3)
                check(f"{name} the part ran to its end", False, f"{type(e).__name__}: {e}")
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print("SELFTEST PASSED" if not BAD else f"SELFTEST BROKEN: {len(BAD)} case(s)")
    return 0 if not BAD else 1


if __name__ == "__main__":
    sys.exit(main())
