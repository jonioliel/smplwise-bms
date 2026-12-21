#!/usr/bin/env python3
"""Self-test of GATE-ESLINT-TESTS-2750: the release gate runs `lint:tests` (eslint over frontend/tests, ESLINT-TESTS-2730) as a SECOND
background step beside the src lint - its own time budget, its own heap cap, its own entry in the memory plan, its own report line,
and a finding fails the gate. No runner, no network, no real frontend.
  python3 scripts/gate/selftest_gate_eslint_tests_2750.py      (exit 0 = every case OK)
The pure cases (command, skip rules, memory decision, verdicts incl. the timeout, with a fake process handle) run everywhere. The real
process cases (a fake eslint.js: pass / finding / over its budget) need a POSIX machine (process groups) and `node`; elsewhere SKIP.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
for k in [k for k in os.environ if k.startswith("GATE_")]:   # hermetic: no knob of the machine reaches the engine
    os.environ.pop(k)
sys.path.insert(0, str(HERE))
import release_gate as g  # noqa: E402

FAILS = []


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {detail}"))
    if not cond:
        FAILS.append(name)


def reset(mode="auto"):
    g.COUNTS.clear()
    g.ITEMS.clear()
    g.FE_STATIC = mode
    g.LANE = False


class FakeProc:
    """A background process handle for fe_lint_tests_finish: finishes with rc, or never (rc None -> wait() times out once)."""
    pid = 424242

    def __init__(self, rc):
        self.rc, self.killed = rc, False

    def wait(self, timeout=None):
        if self.rc is None and timeout is not None:
            raise subprocess.TimeoutExpired("fake", timeout)
        return 124 if self.rc is None else self.rc


class QuietLog:
    def close(self):
        pass


def handle(rc, log):
    p = FakeProc(rc)
    p._gate_log = QuietLog()
    return {"proc": p, "t0": time.time() - 5, "log": log}


def make_tree(root, with_script=True, with_mark=True, with_eslint=True):
    fe = root / "frontend"
    (fe / "scripts").mkdir(parents=True)
    pkg = {"scripts": {"lint:src": "eslint src"}}
    if with_script:
        pkg["scripts"]["lint:tests"] = "node --max-old-space-size=6144 node_modules/eslint/bin/eslint.js tests --pass-on-unpruned-suppressions"
    (fe / "package.json").write_text(json.dumps(pkg), encoding="utf-8")
    if with_mark:
        (fe / "scripts" / "gates-baseline.json").write_text("{}", encoding="utf-8")
    if with_eslint:
        (fe / "node_modules" / "eslint" / "bin").mkdir(parents=True)
        (fe / "node_modules" / "eslint" / "bin" / "eslint.js").write_text("console.log('fake eslint');\n", encoding="utf-8")
        (fe / "node_modules" / "typescript-eslint").mkdir(parents=True)
    return fe


TMP = Path(tempfile.mkdtemp(prefix="eslint_tests_2750_"))
try:
    logd = TMP / "logs"
    logd.mkdir()

    # ---- the command: tests/, its own budget, its own heap cap, nothing of src
    cmd = g.lint_tests_cmd(Path("/x/eslint.js"), 900, 6144)
    check("cmd: eslint over tests (not src) with the unpruned-suppressions flag", "tests" in cmd and "src" not in cmd and "--pass-on-unpruned-suppressions" in cmd, cmd)
    check("cmd: the heap cap is --max-old-space-size=6144 (the npm script's cap)", "--max-old-space-size=6144" in cmd, cmd)
    check("cmd: its own time budget (timeout -k 10 900) and nice", cmd[:4] == ["timeout", "-k", "10", "900"] and "nice" in cmd, cmd)
    check("knobs: default budget 900 s, heap 6144 MB, planned memory 5000 MB, own env names",
          (g.FE_LINT_TESTS_SECS, g.FE_LINT_TESTS_HEAP_MB, g.MEM_LINT_TESTS_MB) == (900, 6144, 5000), (g.FE_LINT_TESTS_SECS, g.FE_LINT_TESTS_HEAP_MB, g.MEM_LINT_TESTS_MB))
    check("knobs: independent of the src lint's budget", g.FE_LINT_TESTS_SECS != g.FE_LINT_SECS or "GATE_FE_LINT_TESTS_SECS" in Path(g.__file__).read_text(encoding="utf-8"))

    # ---- which worktrees run the step
    full = make_tree(TMP / "full")
    old_nomark = make_tree(TMP / "old_nomark", with_mark=False)
    old_noscript = make_tree(TMP / "old_noscript", with_script=False)
    no_eslint = make_tree(TMP / "no_eslint", with_eslint=False)
    reset()
    check("skip: a branch without the baseline file runs nothing", g.fe_lint_tests_start(TMP / "old_nomark", old_nomark, logd) is None)
    check("skip: a branch whose package.json has no lint:tests script runs nothing (older than ESLINT-TESTS-2730)",
          g.fe_lint_tests_start(TMP / "old_noscript", old_noscript, logd) is None)
    reset("off")
    check("skip: GATE_FE_STATIC=off runs nothing", g.fe_lint_tests_start(TMP / "full", full, logd) is None)
    reset()
    g.LANE = True
    check("skip: the timing lane runs nothing", g.fe_lint_tests_start(TMP / "full", full, logd) is None)
    reset()
    h = g.fe_lint_tests_start(TMP / "no_eslint", no_eslint, logd)
    check("eslint missing: a handle that settles as NOT_RUN with the reason", h is not None and "done" in h and "node_modules" in h["done"], h)
    out = g.fe_lint_tests_finish(h, {})
    check("eslint missing: NOT_RUN in auto - skipped item, the gate is not red",
          out["result"] == "NOT_RUN" and g.compute_verdict([]) == "pass" and [i["status"] for i in g.ITEMS] == ["SKIPPED_NOT_RUN"], (out, g.ITEMS))
    reset("require")
    out = g.fe_lint_tests_finish(h, {})
    check("eslint missing: a FAIL under GATE_FE_STATIC=require", out["result"] == "FAIL" and g.compute_verdict([]) == "fail", out)

    # ---- the memory plan: the step starts beside the other work only when it fits, else after Playwright
    check("mem: fits with room for the lint, the floor and the minimum Playwright slots",
          g.lint_tests_fits(g.MEM_LINT_TESTS_MB + g.MEM_FLOOR_MB + g.PW_MIN_SLOTS * g.MEM_PER_PW_WORKER_MB))
    check("mem: one MB short does not fit", not g.lint_tests_fits(g.MEM_LINT_TESTS_MB + g.MEM_FLOOR_MB + g.PW_MIN_SLOTS * g.MEM_PER_PW_WORKER_MB - 1))
    check("mem: no /proc (None) is treated as fitting (the guard is off there)", g.lint_tests_fits(None))
    plan = g.mem_plan(14000, 3, 10)
    check("mem: the plan records the step's memory and its rule", plan.get("lint_tests_mb") == g.MEM_LINT_TESTS_MB and "lint:tests" in plan.get("lint_tests_note", ""), plan)
    reset()
    spawned = []
    real_spawn = g.spawn
    g.spawn = lambda c, cwd, log, env=None: spawned.append(c) or FakeProc(0)
    try:
        h = g.fe_lint_tests_start(TMP / "full", full, logd, avail_mb=1500)
        check("mem: too little memory -> deferred, nothing spawned", h is not None and h.get("defer") and not spawned, (h, spawned))
        h = g.fe_lint_tests_start(TMP / "full", full, logd, avail_mb=14000)
        check("mem: enough memory -> spawned at once, one process, the tests lint", "proc" in h and len(spawned) == 1 and "tests" in spawned[0], (h, spawned))
        spawned.clear()
        h = g.fe_lint_tests_start(TMP / "full", full, logd, avail_mb=1500)
        g.DEADLINE = time.time() + 600
        out = g.fe_lint_tests_finish(h, {})
        check("mem: a deferred step is started at the collection point (after Playwright) and settles", len(spawned) == 1 and out["result"] == "PASS", (spawned, out))
    finally:
        g.spawn = real_spawn

    # ---- the verdicts, with a fake process handle: pass, finding, timeout
    log = logd / "fe_static_eslint_tests.log"
    log.write_text("", encoding="utf-8")
    g.os.killpg = getattr(g.os, "killpg", None) or (lambda *a: None)   # Windows has no process groups; the fake handle needs none
    if not hasattr(g.signal, "SIGKILL"):   # nor SIGKILL: the timeout path names it (the same shim as selftest_gate_oom_2590.py)
        g.signal.SIGKILL = g.signal.SIGTERM
    real_killpg, real_sleep = g.os.killpg, g.time.sleep

    reset()
    ex = {}
    out = g.fe_lint_tests_finish(handle(0, log), ex)
    check("pass: exit 0 is a PASS, the gate stays green, one pass is counted",
          out["result"] == "PASS" and g.compute_verdict([]) == "pass" and g.COUNTS[g.FE_STATIC_CAT]["pass"] == 1 and not g.ITEMS and "eslint_tests" in ex["fe_static"], (out, g.COUNTS, g.ITEMS))

    reset()
    log.write_text("tests/a.spec.ts\n  3:5  error  Unexpected any  @typescript-eslint/no-explicit-any\n", encoding="utf-8")
    ex = {}
    out = g.fe_lint_tests_finish(handle(1, log), ex)
    bad = [i for i in g.ITEMS if i["status"] == "FAIL"]
    check("finding: exit 1 fails the gate with category fe_static and the log tail",
          out["result"] == "FAIL" and g.compute_verdict([]) == "fail" and len(bad) == 1 and bad[0]["category"] == g.FE_STATIC_CAT and "no-explicit-any" in bad[0]["reason"], (out, g.ITEMS))
    check("finding: its item id names the TESTS lint, not the src lint", "tests" in bad[0]["id"] and bad[0]["id"] != g.FE_LINT_IDENT, bad[0])
    check("finding: the summary calls it a real failure", __import__("gate_summary").classify_item(bad[0], 50.0)[0] == "real", bad[0])
    out = g.fe_lint_tests_finish(handle(2, log), {})
    check("finding: exit 2 (a crash, a broken config) is a FAIL too", out["result"] == "FAIL", out)

    reset()
    g.fe_static_record("eslint", g.FE_LINT_IDENT, g.fe_static_settle(0, False, ""), ex := {})
    g.fe_lint_tests_finish(handle(1, log), ex)
    check("independent: src lint PASS + tests lint FAIL -> red, both recorded under their own names",
          g.compute_verdict([]) == "fail" and set(ex["fe_static"]) == {"eslint", "eslint_tests"} and ex["fe_static"]["eslint"]["result"] == "PASS", ex)

    reset()
    killed = []
    g.os.killpg = lambda pid, sig: killed.append(sig)
    g.time.sleep = lambda s: None
    try:
        p = handle(None, log)
        g.FE_LINT_TESTS_SECS = 1
        ex = {}
        out = g.fe_lint_tests_finish(p, ex)
    finally:
        g.os.killpg, g.time.sleep, g.FE_LINT_TESTS_SECS = real_killpg, real_sleep, 900
    check("timeout: a run over its budget is killed (SIGTERM then SIGKILL to its group) and is NOT_RUN, never a pass",
          out["result"] == "NOT_RUN" and out["status"] == "skipped" and len(killed) == 2 and "budget" in out["reason"], (out, killed))
    check("timeout: the gate is not red and nothing counts as passed",
          g.compute_verdict([]) == "pass" and g.COUNTS[g.FE_STATIC_CAT]["pass"] == 0 and [i["status"] for i in g.ITEMS] == ["SKIPPED_NOT_RUN"], (g.COUNTS, g.ITEMS))
    reset("require")
    g.os.killpg, g.time.sleep, g.FE_LINT_TESTS_SECS = (lambda *a: None), (lambda s: None), 1
    try:
        out = g.fe_lint_tests_finish(handle(None, log), {})
    finally:
        g.os.killpg, g.time.sleep, g.FE_LINT_TESTS_SECS = real_killpg, real_sleep, 900
    check("timeout: GATE_FE_STATIC=require turns the timeout into a FAIL", out["result"] == "FAIL" and g.compute_verdict([]) == "fail", out)

    # ---- the report names the new line
    src = Path(g.__file__).read_text(encoding="utf-8")
    check("report: the fe_static section heading names the tests lint", "ESLint (src)" in src and "ESLint (tests)" in src)
    check("engine: the main flow starts and collects the step (fe_lint_tests_start / fe_lint_tests_finish)",
          src.count("fe_lint_tests_start(") >= 2 and src.count("fe_lint_tests_finish(") >= 2)

    # ---- real processes (POSIX + node): a fake eslint.js that passes, finds, or hangs
    # os.name, not hasattr(os, "killpg"): the shim above gives Windows an os.killpg (RELEASE-2750-TRAIN)
    if not (os.name == "posix" and shutil.which("node")):
        print("SKIP    process cases: need a POSIX machine and node")
    else:
        pfe = make_tree(TMP / "proc")
        cli = pfe / "node_modules" / "eslint" / "bin" / "eslint.js"
        g.DEADLINE = time.time() + 600

        def run_case(js, secs):
            reset()
            cli.write_text(js, encoding="utf-8")
            g.FE_LINT_TESTS_SECS = secs
            ex = {}
            h = g.fe_lint_tests_start(TMP / "proc", pfe, logd, avail_mb=14000)
            out = g.fe_lint_tests_finish(h, ex)
            g.FE_LINT_TESTS_SECS = 900
            return out, g.compute_verdict([]), ex

        out, v, ex = run_case("console.log('args', process.argv.slice(2).join(' ')); process.exit(0);\n", 60)
        check("process: a clean tests lint is a PASS, green; it ran over `tests`", out["result"] == "PASS" and v == "pass" and "tests" in Path(logd / "fe_static_eslint_tests.log").read_text(), out)
        out, v, ex = run_case("console.log('tests/x.ts 1:1 error boom'); process.exit(1);\n", 60)
        check("process: a finding is a FAIL, red, with the message", out["result"] == "FAIL" and v == "fail" and "boom" in out["reason"], out)
        out, v, ex = run_case("setTimeout(() => {}, 600000);\n", 2)
        check("process: a hang is killed at its budget: NOT_RUN, not red", out["result"] == "NOT_RUN" and v == "pass", out)
finally:
    shutil.rmtree(TMP, ignore_errors=True)

print()
print("SELFTEST " + ("OK" if not FAILS else f"BROKEN ({len(FAILS)}): " + "; ".join(FAILS)))
sys.exit(1 if FAILS else 0)
