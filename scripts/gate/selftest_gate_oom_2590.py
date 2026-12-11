#!/usr/bin/env python3
"""Self-test of GATE-OOM-2590 (docs/changes/GATE-OOM-2590.md) with FAKE data and tiny REAL pytest runs in a temp directory. No runner,
no real suite, no network; the only processes started are `python -m pytest` on a 3-file fake backend and `python -c sleep`.
Runs on the runner and on the Windows PC (on Windows a small shim stands in for os.killpg / SIGKILL, which only the timeout path uses):

  python3 scripts/gate/selftest_gate_oom_2590.py   -> one OK / BROKEN line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part A  the progress plugin (real pytest): a shard killed in the middle of a file (os._exit(137)) leaves a record that names the
        finished files, their results and the unfinished files; a cut last line, no record, an import-time skip.
Part B  backend_finish end to end (real pytest): a shard killed by the "OOM killer" is re-run alone - only its unfinished files - and
        RECOVERED ("shard killed (OOM: ...), re-run alone: pass"), the counts are complete for the count-drop check, the failure of a
        finished file is still retried alone; a re-run that dies too is a FAIL with the files; no time left -> FAIL; GATE_SHARD_RERUN=0
        -> the old FAIL; killed after its last test -> no re-run needed.
Part C  OOM detection: kernel log lines (journalctl / dmesg, global / cgroup / the old two-line form), the journalctl -> dmesg ->
        unreadable fallback, the cause text per evidence, shard_died.
Part D  memory: cgroup v2 headroom (own and ancestor limits, inactive_file), oom_kill counter, the budget, slot_cap / mem_plan on the
        2.58 run-2 numbers, the shards' remaining growth, run_pool under a moving cap and the memory guard.
Part E  the renderer guard on a fake /proc: only this engine's headless Chrome renderers are raised to 1000; the guard tick sees a
        shard die and moves the pool's deadline earlier by its re-run estimate.
Part F  the time reserve (settle / re-run reserve, run(until=...) ends a process when the deadline moves) and the reports (the md
        environment section, gate2_verdict, gate_summary "environment") and the wiring (install map, pool, README).
"""
import importlib.util
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import textwrap
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_oom_2590_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_"))]:
    del os.environ[_k]
# GATE-MEM-2630: this self-test checks the GATE-OOM-2590 / GATE-PLAN-MEM-2600 mechanism on the numbers it was written with, so it
# pins that (flat) model; the recalibrated defaults are checked by selftest_gate_mem_2630.py
os.environ.update(GATE_MEM_PER_SHARD_MB="2000", GATE_MEM_PER_PW_WORKER_MB="650", GATE_MEM_RESERVE_MB="1200", GATE_MEM_SHM_MB="0",
                  GATE_MEM_FLOOR_MB="0", GATE_MEM_SHARD_MIN_GROWTH_MB="0", GATE_MEM_EARLY_LIVE="1")
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []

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


def _has_pytest(py):
    try:
        return subprocess.run([str(py), "-c", "import pytest"], capture_output=True, timeout=60).returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def pick_python():
    """The interpreter for the real pytest runs: OOM_SELFTEST_PY, else this one when it has pytest, else the gate's test venv
    (~/smplwisebms/.venv/bin/python on the runner, where the system python3 has no pytest). None: no pytest anywhere."""
    real_home = Path(os.path.expanduser("~"))
    for py in (os.environ.get("OOM_SELFTEST_PY"), sys.executable, real_home / "smplwisebms" / ".venv" / "bin" / "python"):
        if py and Path(py).exists() and _has_pytest(py):
            return str(py)
    return None


PYT = pick_python()


def load_engine():
    spec = importlib.util.spec_from_file_location("rg_oom_2590", HERE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.PY = PYT or sys.executable
    return mod


def reset(rg):
    for d in (rg.COUNTS, rg.SHARD_FILES, rg.SHARD_PROCS, rg.FILE_WEIGHT, rg.ENVIRONMENT, rg.RERUN_EST, rg.MEM_PLAN):
        d.clear()
    rg.ITEMS.clear()
    rg.PHASES.clear()
    rg.DEADLINE = time.time() + 3000
    rg.SHARD_RERUN = True
    rg._BCOSTS = {}


# A fake backend: tests/test_a.py (pass, a fail-once test, skip), test_b.py (pass, then the process dies the first time), test_c.py (2
# passes, never reached by the killed run). A marker directory makes "the first time" (the re-run alone passes).
TESTS = {
    "test_a.py": """
        import os, pathlib, pytest
        M = pathlib.Path(os.environ["OOM_MARKS"])
        def test_a_ok():
            assert True
        def test_a_flaky_once():
            p = M / "a_flaky"
            if not p.exists():
                p.write_text("x")
                assert False, "first run"
        def test_a_skip():
            pytest.skip("not here")
    """,
    "test_b.py": """
        import os, pathlib
        M = pathlib.Path(os.environ["OOM_MARKS"])
        def test_b_ok():
            assert True
        def test_b_killer():
            p = M / "b_killed"
            if os.environ.get("OOM_ALWAYS") == "1" or not p.exists():
                p.write_text("x")
                os._exit(137)   # what the OOM killer leaves: no summary, rc 137 / -9
    """,
    "test_c.py": """
        def test_c_one():
            assert True
        def test_c_two():
            assert True
    """,
}


def make_backend(name, extra=None):
    wt = TMP / name
    td = wt / "smplwise_vms" / "backend" / "tests"
    td.mkdir(parents=True)
    for f, src in {**TESTS, **(extra or {})}.items():
        (td / f).write_text(textwrap.dedent(src), encoding="utf-8")
    marks = TMP / f"{name}_marks"
    marks.mkdir()
    logd = TMP / f"{name}_logs"
    logd.mkdir()
    return wt, logd, marks


# ------------------------------------------------------------------------------------------------------------ Part A: progress plugin
def part_a(rg):
    wt, logd, marks = make_backend("pa", {"test_d.py": """
        import pytest
        pytest.importorskip("gate_oom_missing_mod")
        def test_never():
            assert True
    """})
    bd = wt / "smplwise_vms" / "backend"
    pargs, env = rg.progress_args(logd, "s1")
    check("A plugin: progress_args gives -p gate_shard_progress and writes the plugin next to the logs (nothing installed)",
          pargs == ["-p", "gate_shard_progress"] and (logd / "_gate_plugins" / "gate_shard_progress.py").is_file()
          and env["GATE_SHARD_PROGRESS"].endswith("backend_s1.progress") and env["PYTHONPATH"].startswith(str(logd / "_gate_plugins")), (pargs, env))
    e = dict(os.environ, **env, OOM_MARKS=str(marks))
    r = subprocess.run([PYT, "-m", "pytest", "-o", "addopts=", "-q", "-p", "no:cacheprovider", "-rfEs"] + pargs
                       + ["tests/test_a.py", "tests/test_d.py", "tests/test_b.py", "tests/test_c.py"], cwd=str(bd), env=e,
                       capture_output=True, text=True, timeout=300)
    c, _ = rg.parse_pytest(r.stdout)
    check("A real pytest: the killed shard exits 137 without a pytest summary (the 2.58 run-2 shape)", r.returncode == 137 and not c,
          (r.returncode, r.stdout[-600:], r.stderr[-600:]))
    check("A shard_died: no summary + rc 137 is a death", rg.shard_died(c, r.returncode))
    rec = rg.read_progress(logd / "backend_s1.progress")
    check("A record: the collection is complete and names every file's test count",
          rec is not None and rec["collected"] == {"test_a.py": 3, "test_b.py": 2, "test_c.py": 2}, rec)
    fin, unfin, credit, fails, skips = rg.split_progress(rec, ["test_a.py", "test_b.py", "test_c.py", "test_d.py"])
    check("A split: test_a / test_d finished, test_b (killed inside) and test_c (never reached) unfinished",
          fin == ["test_a.py", "test_d.py"] and unfin == ["test_b.py", "test_c.py"], (fin, unfin))
    check("A split: the finished files' results are credited (1 passed, 1 skipped); test_b's pass before the kill is NOT (its file re-runs)",
          credit == {"passed": 1, "skipped": 1}, credit)
    check("A split: the failure of a finished file is kept with its node id and message (it is retried alone later)",
          [n for n, _ in fails] == ["tests/test_a.py::test_a_flaky_once"] and "first run" in fails[0][1], fails)
    rg.PRODUCT_MODULES["gate_oom_missing_mod"] = "gate-oom-missing"
    req = rg.requirement_skips("\n".join(skips))
    check("A SA2-05: a module skipped by importorskip in a finished file still reaches the product-requirement check",
          any(m == "gate_oom_missing_mod" for _, m, _ in req), (skips, req))
    rg.PRODUCT_MODULES.pop("gate_oom_missing_mod", None)
    # a line cut by the kill, a record without the collection marker, no record at all
    cut = logd / "cut.progress"
    cut.write_text("C\ttests/test_x.py\t2\nD\t2\nT\ttests/test_x.py::t1\tpassed\t\nT\ttests/test_x.py::t2\tpas", encoding="utf-8")
    fin2, unfin2, _, _, _ = rg.split_progress(rg.read_progress(cut), ["test_x.py"])
    check("A record: a test line cut by the kill is no outcome (the file stays unfinished)", unfin2 == ["test_x.py"], (fin2, unfin2))
    nod = logd / "nod.progress"
    nod.write_text("C\ttests/test_x.py\t2\n", encoding="utf-8")
    check("A record: killed during the collection (no D line) -> None -> the whole shard re-runs",
          rg.read_progress(nod) is None and rg.split_progress(None, ["a.py", "b.py"])[1] == ["a.py", "b.py"])
    check("A record: a missing file -> None", rg.read_progress(logd / "none.progress") is None)


# ------------------------------------------------------------------------------------------------------------ Part B: backend_finish
def shard_run(rg, name, always=False, kernel=None, extra=None):
    reset(rg)
    wt, logd, marks = make_backend(name, extra)
    os.environ["OOM_MARKS"] = str(marks)
    os.environ["OOM_ALWAYS"] = "1" if always else "0"
    os.environ["GATE_BACKEND_HEAVY"] = "0"
    procs, nfiles, plan = rg.backend_start_v2(wt, logd, 1)
    if kernel is not None:
        rg.kernel_oom_events = kernel(procs)
    rg.backend_finish(procs, wt, logd)
    return wt, logd, procs


def part_b(rg):
    orig_kernel = rg.kernel_oom_events

    def oom_log(procs):
        pid = procs[0][1].pid
        return lambda since, runner=None: ([{"pid": pid, "name": "python", "kind": "global", "anon_rss_mb": 2400, "oom_score_adj": 300,
                                              "time": "2026-12-08T13:27:42+0000"}], "journalctl -k")

    wt, logd, procs = shard_run(rg, "pb1", kernel=oom_log)
    st = {i["id"]: i for i in rg.ITEMS if i["category"] == "backend"}
    sh = st.get("shard 1", {})
    check("B the killed shard is RECOVERED, not FAIL: 'shard killed (OOM: ...), re-run alone: pass'",
          sh.get("status") == "RECOVERED" and "shard killed (OOM: kernel OOM killer at 2026-12-08T13:27:42+0000, anon-rss 2400 MB" in sh.get("reason", "")
          and "re-run alone: pass" in sh.get("reason", "") and sh.get("environment") == "oom", sh)
    rlog = logd / "backend_rerun_s1.log"
    rtext = rlog.read_text(errors="replace") if rlog.exists() else ""
    check("B the re-run ran ONLY the unfinished files (test_b, test_c), alone, with its own log (not backend_s*.log / .xml)",
          "4 passed" in rtext and (logd / "backend_rerun_s1.xml").exists() and not (logd / "backend_s1_rerun.log").exists(), rtext[-500:])
    c = rg.COUNTS.get("backend", {})
    check("B the counts are complete after the re-run (1 kept + 4 re-run = 5 passed + the fail-once test): the count-drop check sees them",
          c.get("pass") == 5 and c.get("skipped") == 1 and c.get("fail") == 0, c)
    check("B the finished file's failure is still retried alone (FLAKY: failed in the shard, passed alone)",
          st.get("tests/test_a.py::test_a_flaky_once", {}).get("status") == "FLAKY", st)
    check("B the gate verdict is pass", rg.compute_verdict([]) == "pass", (rg.COUNTS, rg.ITEMS))
    env = rg.ENVIRONMENT
    check("B the environment record names the kernel log, the OOM event and the shard's outcome",
          env.get("kernel_log") == "journalctl -k" and len(env.get("oom_events", [])) == 1
          and env.get("shard_deaths", [{}])[0].get("outcome") == "re-run alone: pass" and env["shard_deaths"][0]["rerun_files"] == 2, env)
    check("B the baseline check counts the re-run: 5 of a baseline of 5 is ok",
          not [w for w in rg.check_baselines({"tiers": {"L": {"backend": 5}}}, "L") if "backend" in w] and rg.BASELINE_ROWS["backend"]["state"] == "ok",
          rg.BASELINE_ROWS)
    md = "\n".join(rg.environment_md(env))
    check("B the report's environment section says killed -> re-run alone: pass, environment oom",
          "shard 1: killed (OOM: kernel OOM killer" in md and "-> re-run alone: pass" in md and "environment: oom" in md, md)
    rg.BASELINE_ROWS.clear()

    # the re-run dies too -> FAIL with the unfinished files, environment oom
    wt, logd, procs = shard_run(rg, "pb2", always=True, kernel=oom_log)
    sh = next((i for i in rg.ITEMS if i["id"] == "shard 1"), {})
    check("B a re-run that dies too is a FAIL naming the unfinished files (the --after re-run selects them)",
          sh.get("status") == "FAIL" and "the re-run alone died too" in sh.get("reason", "") and sh.get("files") == ["test_b.py", "test_c.py"]
          and sh.get("environment") == "oom" and rg.compute_verdict([]) == "fail", sh)

    # no time left for the re-run
    reset(rg)
    wt, logd, marks = make_backend("pb3")
    os.environ["OOM_MARKS"], os.environ["OOM_ALWAYS"] = str(marks), "0"
    rg.kernel_oom_events = lambda since, runner=None: ([], "unreadable: test")
    procs, _, _ = rg.backend_start_v2(wt, logd, 1)
    procs[0][1].wait(timeout=300)
    rg.DEADLINE = time.time() + 200
    rg.backend_finish(procs, wt, logd)
    sh = next((i for i in rg.ITEMS if i["id"] == "shard 1"), {})
    check("B no time left for the re-run: FAIL 'no time left to re-run its 2 unfinished file(s)', cause from the signal",
          sh.get("status") == "FAIL" and "no time left to re-run its 2 unfinished file(s)" in sh.get("reason", "")
          and not (logd / "backend_rerun_s1.log").exists(), sh)

    # GATE_SHARD_RERUN=0 -> the old FAIL
    reset(rg)
    wt, logd, marks = make_backend("pb4")
    os.environ["OOM_MARKS"] = str(marks)
    procs, _, _ = rg.backend_start_v2(wt, logd, 1)
    rg.SHARD_RERUN = False
    rg.backend_finish(procs, wt, logd)
    sh = next((i for i in rg.ITEMS if i["id"] == "shard 1"), {})
    check("B GATE_SHARD_RERUN=0: the old 'no pytest summary' FAIL, no re-run", sh.get("status") == "FAIL" and "no pytest summary" in sh.get("reason", "")
          and not (logd / "backend_rerun_s1.log").exists(), sh)
    rg.SHARD_RERUN = True

    # killed after its last test (in sessionfinish, before the summary) -> every file finished, nothing to re-run
    reset(rg)
    wt, logd, marks = make_backend("pb5", {"conftest.py": """
        import os
        def pytest_sessionfinish(session, exitstatus):
            os._exit(137)
    """})
    for f in ("test_a.py", "test_b.py"):
        (wt / "smplwise_vms" / "backend" / "tests" / f).unlink()
    procs, _, _ = rg.backend_start_v2(wt, logd, 1)
    rg.backend_finish(procs, wt, logd)
    sh = next((i for i in rg.ITEMS if i["id"] == "shard 1"), {})
    check("B killed after its last test: RECOVERED from the progress record, no re-run, the 2 passes counted",
          sh.get("status") == "RECOVERED" and "no re-run needed" in sh.get("reason", "") and rg.COUNTS["backend"]["pass"] == 2
          and not (logd / "backend_rerun_s1.log").exists(), (sh, rg.COUNTS))

    # a shard the engine did not start (no files known) keeps the old FAIL (selftest_gate.py's fake shards)
    reset(rg)
    logd = TMP / "pb6"
    logd.mkdir()
    log = logd / "backend_s1.log"
    p = rg.spawn([sys.executable, "-c", "import sys; print('Traceback'); sys.exit(1)"], TMP, log)
    rg.backend_finish([(1, p, log)], TMP, logd)
    check("B a shard this engine did not start is not re-run (no files known): the old FAIL",
          [i["status"] for i in rg.ITEMS if i["id"] == "shard 1"] == ["FAIL"], rg.ITEMS)
    rg.kernel_oom_events = orig_kernel
    for k in ("OOM_MARKS", "OOM_ALWAYS", "GATE_BACKEND_HEAVY"):
        os.environ.pop(k, None)


# ------------------------------------------------------------------------------------------------------------ Part C: OOM detection
JOURNAL = """2026-12-08T13:27:42+0000 runner kernel: python invoked oom-killer: gfp_mask=0x140cca(GFP_HIGHUSER_MOVABLE|__GFP_COMP), order=0, oom_score_adj=300
2026-12-08T13:27:42+0000 runner kernel: Out of memory: Killed process 4242 (python) total-vm:3100000kB, anon-rss:2457600kB, file-rss:0kB, shmem-rss:0kB, UID:1000 pgtables:5000kB oom_score_adj:300
2026-12-08T13:27:43+0000 runner kernel: oom_reaper: reaped process 4242 (python), now anon-rss:0kB, file-rss:0kB, shmem-rss:0kB
2026-12-08T13:56:01+0000 runner kernel: Memory cgroup out of memory: Killed process 5151 (chrome) total-vm:9000kB, anon-rss:409600kB, file-rss:0kB, shmem-rss:0kB, UID:1000 pgtables:100kB oom_score_adj:1000
"""
DMESG_OLD = """[12345.6] Out of memory: Kill process 777 (python) score 900 or sacrifice child
[12345.6] Killed process 777 (python) total-vm:100kB, anon-rss:2048000kB, file-rss:0kB
"""


def part_c(rg):
    ev = rg.parse_oom_lines(JOURNAL)
    check("C journalctl: two kills (global python 2400 MB adj 300 at 13:27:42; cgroup chrome adj 1000), the oom_reaper line is no kill",
          [(e["pid"], e["kind"], e["anon_rss_mb"], e["oom_score_adj"]) for e in ev] == [(4242, "global", 2400, 300), (5151, "cgroup", 400, 1000)]
          and ev[0]["time"] == "2026-12-08T13:27:42+0000", ev)
    ev2 = rg.parse_oom_lines(DMESG_OLD)
    check("C old kernels' two-line form: the 'Killed process' line, no time stamp", [(e["pid"], e["anon_rss_mb"], e["time"]) for e in ev2] == [(777, 2000, "")], ev2)
    calls = []

    def runner_ok(cmd):
        calls.append(cmd[0])
        return 0, JOURNAL
    evs, src = rg.kernel_oom_events(0, runner=runner_ok)
    check("C kernel_oom_events: journalctl -k first, read without sudo", src == "journalctl -k" and len(evs) == 2 and calls == ["journalctl"]
          and all("sudo" not in c for c in calls), (src, calls))

    def runner_hint(cmd):
        if cmd[0] == "journalctl":
            return 0, "-- No entries --\nHint: You are currently not seeing messages from other users and the system."
        return 0, "2026-12-08T13:27:42,123456+00:00 Out of memory: Killed process 4242 (python) total-vm:1kB, anon-rss:1024kB"
    evs, src = rg.kernel_oom_events(0, runner=runner_hint)
    check("C no access to the journal's kernel messages -> dmesg", src == "dmesg" and [e["pid"] for e in evs] == [4242], (src, evs))
    evs, src = rg.kernel_oom_events(time.time() + 10 ** 9, runner=runner_hint)
    check("C dmesg: a kill from before the gate started is not this run's", src == "dmesg" and evs == [], evs)
    evs, src = rg.kernel_oom_events(0, runner=lambda cmd: (1, "dmesg: read kernel buffer failed: Operation not permitted"))
    check("C both unreadable: no events, the source says why", evs == [] and src.startswith("unreadable:") and "Operation not permitted" in src, src)
    oom = [{"pid": 4242, "kind": "global", "anon_rss_mb": 2400, "time": "13:27:42"}]
    check("C cause: the kernel line for the pid -> oom", rg.death_cause(4242, -9, oom, None) == ("OOM: kernel OOM killer at 13:27:42, anon-rss 2400 MB, pid 4242", "oom"))
    check("C cause: SIGKILL + the cgroup's oom_kill counter moved -> oom", rg.death_cause(1, -9, oom, 2)[1] == "oom" and "2 OOM kill(s)" in rg.death_cause(1, -9, oom, 2)[0])
    check("C cause: SIGKILL without evidence -> 'OOM?' signal", rg.death_cause(1, 137, [], 0) == ("OOM?: SIGKILL, the kernel log did not name pid 1", "signal"))
    check("C cause: SIGTERM -> signal 15; no signal, no summary -> crash",
          rg.death_cause(1, -15, [], None) == ("signal 15, pid 1", "signal") and rg.death_cause(1, 1, [], None)[1] == "crash")
    check("C shard_died: no summary / rc<0 / 137 / 143 die; a summary with rc 0/1/2/5 or a running process (rc None) do not",
          all(rg.shard_died(c, rc) for c, rc in (({}, 1), ({"passed": 3}, -9), ({"passed": 1}, 137), ({}, 143)))
          and not any(rg.shard_died(c, rc) for c, rc in (({"passed": 3}, 0), ({"failed": 1}, 1), ({"error": 1}, 2), ({"passed": 1}, 5), ({}, None))))


# ------------------------------------------------------------------------------------------------------------ Part D: memory
def part_d(rg):
    root = TMP / "cg"
    unit = root / "system.slice" / "gate2590-run1.service"
    unit.mkdir(parents=True)
    (root / "system.slice" / "memory.max").write_text("max\n")
    (unit / "memory.max").write_text(str(14848 * 1024 * 1024) + "\n")            # MemoryMax=14.5G
    (unit / "memory.current").write_text(str(12000 * 1024 * 1024) + "\n")
    (unit / "memory.stat").write_text(f"anon 1\ninactive_file {1000 * 1024 * 1024}\nactive_file 5\n")
    (unit / "memory.events").write_text("low 0\nhigh 0\nmax 12\noom 3\noom_kill 3\n")
    path = rg.cgroup_path("0::/system.slice/gate2590-run1.service\n")
    check("D cgroup v2 path from /proc/self/cgroup; v1 -> None", path == "/system.slice/gate2590-run1.service"
          and rg.cgroup_path("12:memory:/x\n") is None)
    check("D headroom = MemoryMax - (current - inactive_file) = 14848 - 11000", rg.cgroup_headroom_mb(str(root), path) == 3848,
          rg.cgroup_headroom_mb(str(root), path))
    (root / "system.slice" / "memory.max").write_text(str(13000 * 1024 * 1024))
    (root / "system.slice" / "memory.current").write_text(str(12500 * 1024 * 1024))
    check("D a tighter ancestor limit wins", rg.cgroup_headroom_mb(str(root), path) == 500, rg.cgroup_headroom_mb(str(root), path))
    check("D no limit anywhere / no cgroup -> None", rg.cgroup_headroom_mb(str(TMP / "nocg"), path) is None)
    check("D the cgroup's oom_kill counter", rg.cgroup_oom_kills(str(root), path) == 3)
    ma, ch = rg.mem_available_mb, rg.cgroup_headroom_mb
    rg.mem_available_mb, rg.cgroup_headroom_mb = (lambda: 9000), (lambda: 3848)
    check("D budget = min(MemAvailable, cgroup headroom)", rg.mem_budget_mb() == 3848)
    rg.cgroup_headroom_mb = lambda: None
    check("D budget without a cgroup limit = MemAvailable", rg.mem_budget_mb() == 9000)
    rg.mem_available_mb = lambda: None
    check("D budget without /proc = None (guards off)", rg.mem_budget_mb() is None)
    rg.mem_available_mb, rg.cgroup_headroom_mb = ma, ch
    # the 2.58 run 2 numbers: ~14 GB budget, 4 balanced shards, 10 slots asked
    check("D slot_cap: 14000 MB, 4 shards x 2000 + 1200 reserve -> 7 of 10 slots (650 MB each)", rg.slot_cap(14000, 4, 10) == 7, rg.slot_cap(14000, 4, 10))
    check("D slot_cap rises as shards end: 3 live -> 10 (never above the request); 2800 MB per shard would leave 2",
          rg.slot_cap(14000, 3, 10) == 10 and rg.slot_cap(14000, 4, 10, per_shard=2800) == 2)
    check("D slot_cap never below GATE_PW_MIN_SLOTS (2), nor above a smaller request", rg.slot_cap(8000, 4, 10) == 2 and rg.slot_cap(8000, 4, 1) == 1)
    check("D slot_cap: no /proc or GATE_MEM_SIZING=0 -> the request", rg.slot_cap(None, 4, 10) == 10)
    rg.MEM_SIZING = False
    check("D GATE_MEM_SIZING=0 -> the request", rg.slot_cap(14000, 4, 10) == 10 and "GATE_MEM_SIZING=0" in rg.mem_plan(14000, 4, 10)["note"])
    rg.MEM_SIZING = True
    mp = rg.mem_plan(14000, 4, 10)
    check("D mem_plan: the decision is logged in words (7 of the 10 requested slots, need 15700 MB)",
          mp["slots"] == 7 and mp["need_mb_at_request"] == 1200 + 4 * 2000 + 10 * 650 and "room for 7 of the 10 requested" in mp["note"], mp)
    check("D shard growth: a shard at 1000 MB may still grow 1000, one at 2600 none", rg.shard_growth_mb({1: 1000, 2: 2600}) == 1000)
    # run_pool under a moving cap: at most 2 at a time while the cap says 2, then up to 5
    lock, state = threading.Lock(), {"now": 0, "max_early": 0, "max_late": 0}
    phase = {"late": False}

    def job_runner(j):
        with lock:
            state["now"] += 1
            key = "max_late" if phase["late"] else "max_early"
            state[key] = max(state[key], state["now"])
        time.sleep(0.4)
        with lock:
            state["now"] -= 1
        return j["label"]
    jobs = [{"label": f"j{i}", "workers": 1, "est": 10.0 - i * 0.01} for i in range(10)]
    timer = threading.Timer(1.0, lambda: phase.update(late=True))
    timer.start()
    out = rg.run_pool(jobs, 5, job_runner, min_free_mb=0, mem=lambda: None, cap=lambda: 5 if phase["late"] else 2)
    timer.cancel()
    check("D run_pool: every job ran; at most 2 at a time under cap 2, more once the cap rises",
          sorted(out) == sorted(j["label"] for j in jobs) and state["max_early"] <= 2 and state["max_late"] > 2, state)
    state.update(now=0, max_early=0, max_late=0)
    phase["late"] = False
    out = rg.run_pool(jobs[:4], 5, job_runner, min_free_mb=1500, mem=lambda: 100)
    check("D run_pool: free memory under GATE_MIN_FREE_MB admits one job at a time (the pool never stalls)",
          len(out) == 4 and state["max_early"] == 1, state)


# ------------------------------------------------------------------------------------------------------------ Part E: renderer guard
def fake_proc(root, pid, ppid, cmd, adj=300, rss_pages=2560):
    d = root / str(pid)
    d.mkdir(parents=True)
    name = cmd.split()[0].rsplit("/", 1)[-1][:15]
    (d / "stat").write_text(f"{pid} ({name}) S {ppid} {pid} {pid} 0 -1 4194560 0 0 0 0\n")
    (d / "cmdline").write_bytes(cmd.replace(" ", "\0").encode() + b"\0")
    (d / "oom_score_adj").write_text(f"{adj}\n")
    (d / "statm").write_text(f"10000 {rss_pages} 0 0 0 0 0\n")


def part_e(rg):
    reset(rg)
    proc = TMP / "proc"
    me = os.getpid()
    fake_proc(proc, me, 1, "python3 release_gate.py")
    fake_proc(proc, 20001, me, "node npx playwright test")
    fake_proc(proc, 20002, 20001, "/ms-playwright/chrome --headless")
    fake_proc(proc, 20003, 20002, "/ms-playwright/chrome --type=renderer --lang=en", adj=300)
    fake_proc(proc, 20004, 20002, "/ms-playwright/chrome --type=renderer --lang=en", adj=1000)
    fake_proc(proc, 20005, 20002, "/ms-playwright/chrome --type=gpu-process", adj=300)
    fake_proc(proc, 20006, me, "python -m pytest -q tests/test_a.py", adj=300, rss_pages=256000)   # a shard, 1000 MB
    fake_proc(proc, 30001, 1, "/usr/bin/chrome --type=renderer (another user's browser)", adj=0)
    (proc / "self").mkdir()
    table = rg.proc_table(str(proc))
    mine = rg.descendants(table, me)
    check("E proc_table / descendants: this engine's tree only", mine == {20001, 20002, 20003, 20004, 20005, 20006}, mine)
    raised = rg.raise_renderer_oom(table, mine, str(proc), target=1000)
    adj = {p: int((proc / str(p) / "oom_score_adj").read_text()) for p in (20003, 20004, 20005, 20006, 30001)}
    check("E renderers raised to 1000 (the OOM killer's first choice); the shard, the GPU process and a foreign renderer untouched",
          raised == [20003] and adj == {20003: 1000, 20004: 1000, 20005: 300, 20006: 300, 30001: 0}, (raised, adj))
    check("E GATE_RENDERER_OOM_SCORE_ADJ=off: the guard raises nothing", (setattr(rg, "RENDERER_OOM_ADJ", "off") or rg.renderer_target()) is None)
    rg.RENDERER_OOM_ADJ = "1000"

    class DeadShard:   # a shard that has just ended without a summary (killed)
        pid = 20006

        def poll(self):
            return -9
    logd = TMP / "pe_logs"
    logd.mkdir()
    (logd / "backend_s1.log").write_text("....\n")
    (logd / "backend_s1.progress").write_text("C\ttests/test_x.py\t1\nC\ttests/test_y.py\t1\nD\t2\nT\ttests/test_x.py::a\tpassed\t\n")
    rg.SHARD_FILES[1] = ["test_x.py", "test_y.py"]
    rg.FILE_WEIGHT.update({"test_x.py": 500.0, "test_y.py": 900.0})
    rg.SHARD_PROCS[1] = (DeadShard(), logd / "backend_s1.log")
    rg.TOTAL = 16200
    before = rg.pool_deadline()
    rg.oom_guard_tick(str(proc))
    after = rg.pool_deadline()
    check("E guard tick: a shard that ended without a summary reserves its re-run (unfinished test_y 900 s + 60) at once",
          rg.RERUN_EST.get(1) == 960 and abs((before - after) - (960 + rg.RETRY_AFTER_RERUN_SECS)) < 2, (rg.RERUN_EST, before - after))
    g = rg.ENVIRONMENT.get("guard", {})
    check("E guard tick: the shard's resident memory peak is recorded (for tuning GATE_MEM_PER_SHARD_MB)",
          g.get("shard_rss_max_mb", {}).get("1") == 1000 and g.get("shards_rss_sum_max_mb") == 1000 and g.get("rest_rss_max_mb", 0) > 0, g)


# ------------------------------------------------------------------------------------------------------------ Part F: reserve, reports, wiring
def part_f(rg):
    reset(rg)
    rg.TOTAL = 16200
    check("F settle reserve: 6 % of a 16200 s limit = 972 s; 5400 -> 324; a short 2000 s run keeps at most a tenth (200)",
          rg.settle_reserve_secs() == 972 and (setattr(rg, "TOTAL", 5400) or rg.settle_reserve_secs()) == 324
          and (setattr(rg, "TOTAL", 2000) or rg.settle_reserve_secs()) == 200)
    os.environ["GATE_SETTLE_RESERVE_SECS"] = "1500"
    check("F GATE_SETTLE_RESERVE_SECS wins", rg.settle_reserve_secs() == 1500)
    del os.environ["GATE_SETTLE_RESERVE_SECS"]
    rg.TOTAL = 16200
    rg.RERUN_EST.update({1: 1000, 2: 3000, 3: 0})
    check("F re-run reserve: the longest dead shard's re-run + the alone-retry (they run side by side), capped at a quarter",
          rg.rerun_reserve_secs() == 3150 and (rg.RERUN_EST.update({4: 10 ** 6}) or rg.rerun_reserve_secs()) == 4050)
    rg.RERUN_EST.clear()
    rg.DEADLINE = time.time() + 3000
    log = TMP / "until.log"
    moving = {"end": time.time() + 600}
    threading.Timer(1.5, lambda: moving.update(end=time.time() - 1)).start()
    t = time.time()
    rc, to = rg.run([sys.executable, "-c", "import time; time.sleep(120)"], TMP, log, timeout=300, until=lambda: moving["end"])
    check("F run(until=...): a pool process ends when the deadline moves earlier mid-run (a shard died)", to and rc == 124 and time.time() - t < 30,
          (rc, to, time.time() - t))
    rc, to = rg.run([sys.executable, "-c", "print('hi')"], TMP, log, timeout=60, until=lambda: time.time() + 600)
    check("F run(until=...): a process that finishes in time is untouched", rc == 0 and not to, (rc, to))
    rc, to = rg.run([sys.executable, "-c", "print('hi')"], TMP, log, timeout=60, until=lambda: time.time() + 5)
    check("F run(until=...): no process starts when under 20 s are left before the pool deadline", rc == 124 and to)
    # reports
    import gate_summary as gs
    import gate2_verdict as gv
    it_fail = {"category": "backend", "id": "shard 2", "status": "FAIL", "reason": "shard killed (OOM: ...); the re-run alone died too", "environment": "oom"}
    check("F gate_summary: an OOM item is 'environment' (a run problem, not the product)",
          gs.classify_item(it_fail, 5.0)[0] == "run" and "OOM" in gs.classify_item(it_fail, 5.0)[1], gs.classify_item(it_fail, 5.0))
    rep = {"branch": "release/2590-train", "sha": "abc", "verdict": "pass", "wall_seconds": 600, "schedule": "v2",
           "items": [{"category": "backend", "id": "shard 3", "status": "RECOVERED", "reason": "shard killed (OOM: ...), re-run alone: pass", "environment": "oom"}],
           "environment": {"memory_plan": {"note": "14000 MB available: room for 4 of the 10 requested"}, "kernel_log": "journalctl -k",
                           "oom_events": [{"pid": 1}], "cgroup_oom_kills": 1}}
    md = gv.summary_md(rep, None, gv.classify(rep, []), [], "release/2590-train", TMP / "r.json", False)
    check("F gate2_verdict: an Environment section with the memory plan, the OOM kills and the RECOVERED shard; still PASS",
          "## Environment" in md and "re-run alone: pass" in md and "room for 4 of the 10" in md and "OOM kills in the kernel log (journalctl -k): 1" in md
          and "**PASS**" in md, md)
    rep2 = dict(rep, verdict="fail", items=[it_fail])
    md2 = gv.summary_md(rep2, None, gv.classify(rep2, []), [], "release/2590-train", TMP / "r.json", False)
    check("F gate2_verdict: a FAIL the engine marked is tagged [environment: oom]", "[environment: oom]" in md2, md2)
    # wiring
    src = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("F wiring: the pool's Playwright processes run with until=pool_deadline; the pool gets the memory cap",
          src.count("until=pool_deadline") >= 2 and "run_pool(jobs, slots, runner, cap=cap" in src and "run_pool(early_jobs, slots, runner, cap=early_cap)" in src
          and "early_cap = None if MEM_EARLY_LIVE else cap" in src)   # GATE-MEM-2630: the early stage on the live guard
    check("F wiring: main() starts the guard thread, records the cgroup's OOM counter and the memory plan",
          "target=oom_guard" in src and "cgroup_oom_kills_start=cgroup_oom_kills()" in src and "MEM_PLAN.update(mem_plan(budget0, balanced" in src)
    check("F wiring: the killed shards are settled inside backend_finish, before the count-drop check",
          src.index("settle_dead_shards(dead, wt, logd, tot, allfails)") < src.index('count("backend", "pass", tot["passed"])'))
    import engine_sync as es
    check("F install map: the self-test is installed next to the others (gate2/)", es.INSTALL_MAP.get("selftest_gate_oom_2590.py") == ["gate2/selftest_gate_oom_2590.py"])
    rd = HERE / "README_GATE_FAST.md"
    if rd.is_file():   # an installed copy (~/gate2) has no README next to it
        readme = rd.read_text(encoding="utf-8")
        check("F README_GATE_FAST.md documents the knobs", all(k in readme for k in ("GATE_MEM_PER_SHARD_MB", "GATE_SHARD_RERUN", "GATE_SETTLE_RESERVE_SECS",
                                                                                    "GATE_RENDERER_OOM_SCORE_ADJ", "GATE-OOM-2590")))
    else:
        print("SKIP    README_GATE_FAST.md is not next to this installed copy")


def main():
    rg = load_engine()
    try:
        if PYT:
            print(f"(real pytest runs with {PYT})")
            part_a(rg)
            part_b(rg)
        else:
            check("pytest importable (parts A and B run real pytest; set OOM_SELFTEST_PY)", False, sys.executable)
        part_c(rg)
        part_d(rg)
        part_e(rg)
        part_f(rg)
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print()
    print("SELFTEST PASSED" if not BAD else f"SELFTEST BROKEN: {len(BAD)} case(s)")
    return 0 if not BAD else 1


if __name__ == "__main__":
    sys.exit(main())
