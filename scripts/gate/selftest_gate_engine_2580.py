#!/usr/bin/env python3
"""Self-test of GATE-ENGINE-2580 with FAKE data only: a throw-away git repository, fake gate reports, a fake runner home and a fake
backend tree in a temp directory. No runner, no real suite, no network, no process is started except git (and bash when present).

  python3 scripts/gate/selftest_gate_engine_2580.py   -> one OK / BROKEN line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part A  CD5-01: a targeted --after run whose report did NOT complete its own run (stopped at once by the early layout stage, budget
        exhausted, terminated, a partial run, a missing requirement, a crashed process without files) anchors nothing, even with a
        green full run in range; when the anchor is ANOTHER report the selection base is the anchor's sha (gate_entry "select_base",
        release_gate2.sh anchor_base / BASE).
Part B  the memory-heavy backend files each run in a pytest process of their own (release_gate.plan_backend_shards,
        backend_start_v2), every file still exactly once; GATE_BACKEND_HEAVY replaces / switches off the list.
Part C  CD5-07: the default install set is every strict row; gate_release.sh and engine_sync.py are strict, branch_check.sh is
        compared, the entry check runs the drift check warn-only, the install document no longer says the gate-2 files never refuse.
"""
import datetime as dt
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_engine_2580_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_", "ENTRY_"))]:
    del os.environ[_k]
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {str(detail)[:700]}"))
    if not cond:
        BAD.append(name)


def wj(p, d):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d), encoding="utf-8")


def git(repo, *a):
    return subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@t", "-c", "user.name=t", *a], capture_output=True, text=True,
                          check=True).stdout.strip()


NOW = dt.datetime(2026, 11, 29, 12, 0, tzinfo=dt.timezone.utc)
BR = "release/2580-train"


def ts(hours_ago):
    return (NOW - dt.timedelta(hours=hours_ago)).strftime("%Y-%m-%dT%H:%M:%S%z")


def report(sha, verdict="pass", full=True, hours_ago=1, items=(), backend=100, **extra):
    d = {"branch": BR, "sha": sha, "tier": "L", "verdict": verdict, "finished": ts(hours_ago),
         "counts": {"backend": {"pass": backend, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}}, "items": list(items), **extra}
    if not full:
        d["selection"] = {"base": "v2.57.0", "reduced": {"backend": "10 of 1000 files"}}
    return d


# ------------------------------------------------------------------------------------------------------------ Part A: CD5-01
def part_a():
    import gate_entry as ge
    repo = TMP / "repo"
    repo.mkdir()
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    git(repo, "config", "core.autocrlf", "false")
    shas = []
    for i in range(6):
        p = repo / "frontend" / "src" / f"f{i}.ts"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(f"export const v{i} = {i};\n", encoding="utf-8")
        git(repo, "add", "-A")
        git(repo, "commit", "-qm", f"c{i}")
        shas.append(git(repo, "rev-parse", "--short", "HEAD"))
    head = shas[5]
    green = report(shas[1], hours_ago=10)                     # (1) the full gate green at Z
    q = TMP / "no_quarantine.json"

    def run(name, after_doc, accept=""):
        d = TMP / "anchor" / name
        wj(d / f"gate_release-2580-train_{shas[1]}.json", green)
        wj(d / f"gate_release-2580-train_{after_doc['sha']}.json", after_doc)
        ap = TMP / "anchor" / f"{name}.after.json"
        wj(ap, after_doc)
        return ge.anchor_check(d, repo, head, BR, ap, NOW, quarantine=q, accept=accept)

    spec_fail = {"category": "preview", "id": "home-simple-2420.spec.ts:253 [desktop] scene toast", "status": "FAIL"}
    incomplete = {
        # (3) the gate at X stops at the early-layout stage: one spec FAIL + one `gate` FAIL; the backend shards were killed uncollected
        "early layout stop": report(shas[3], "fail", hours_ago=3, backend=0, items=[
            spec_fail, {"category": "gate", "id": "early layout stage failed (fail-fast): 1 spec(s) red - the gate stopped at once",
                        "status": "FAIL"}]),
        "budget exhausted": report(shas[3], "fail", hours_ago=3, backend=30000, items=[
            {"category": "gate", "id": "180-minute budget exhausted: the run is incomplete", "status": "FAIL"}]),
        "terminated": report(shas[3], "fail", hours_ago=3, backend=30000, items=[
            {"category": "gate", "id": "terminated (time budget): KeyboardInterrupt", "status": "FAIL"}]),
        "partial run": report(shas[3], "fail", hours_ago=3, items=[spec_fail], skipped_categories=["dev"]),
        "requirement missing": report(shas[3], "fail", hours_ago=3, items=[
            {"category": "requirements", "id": "paramiko: not installed", "status": "FAIL"}]),
        "a selection with a crashed shard naming no files": report(shas[3], "fail", full=False, hours_ago=3, items=[
            {"category": "backend", "id": "shard 2", "status": "FAIL", "reason": "no pytest summary"}]),
    }
    for name, doc in incomplete.items():
        r = run(name.replace(" ", "_"), doc)
        check(f"CD5-01 --after an incomplete report ({name}) + an older GREEN full run in range -> no anchor (FULL tier), and it says why",
              not r["ok"] and "did not complete its own run" in r.get("why", "") and not r.get("select_base"), r)
    # the review's exact sequence, as the pure functions see it (section 0 / section 4 of DEEP-REVIEW-2573-CORE-DATA-RELEASE.md)
    early = incomplete["early layout stop"]
    ok_full, why_full = ge.full_run_completed(early, is_after=True)
    check("CD5-01 the early-stopped report is itself no anchor (full_run_completed)", not ok_full and "backend did not run" in why_full, why_full)
    r = run("accept", early, accept="lead: hotfix, nightly covers it")
    check("CD5-01 --accept-no-anchor still keeps the targeted run, with the reason on record and no foreign select base",
          r["ok"] and r.get("accepted") and "ACCEPTED" in r["why"] and not r.get("select_base"), r)
    # completed --after reports keep their anchors
    sel_red = report(shas[3], "fail", full=False, hours_ago=3, items=[spec_fail])
    r = run("complete_selection", sel_red)
    check("CD5-01 a COMPLETE red selection run + a green full run in range -> anchored on the green run",
          r["ok"] and r["anchor"]["sha"] == shas[1], r)
    check("CD5-01 ... and the selection base is the ANCHOR's sha, not the --after report's (nothing between them goes untested)",
          r.get("select_base") == shas[1] and r.get("after_sha") == shas[3], r)
    full_red = report(shas[3], "fail", hours_ago=3, items=[spec_fail])
    r = run("complete_full_red", full_red)
    check("CD5-01 a COMPLETE red full run that IS the --after report anchors itself; the base stays its own sha",
          r["ok"] and r["anchor"]["sha"] == shas[3] and r.get("select_base") == shas[3], r)
    named = report(shas[3], "fail", hours_ago=3, items=[{"category": "backend", "id": "shard 3", "status": "FAIL",
                                                         "reason": "no pytest summary", "files": ["test_a.py"]}])
    r = run("named_shard", named)
    check("CD2-01 kept: a full run whose crashed shard names its files is complete enough to anchor itself",
          r["ok"] and r["anchor"]["sha"] == shas[3], r)
    # release_gate2.sh: the anchor's base reaches BASE (real run and dry run), before the plan
    sh = (HERE / "release_gate2.sh").read_text(encoding="utf-8")
    i_an = sh.find('if ! anchor_check "$REPO"')
    i_ab = sh.find('AB="$(anchor_base "$RES/gate_${TAG}_${HSHA}.anchor.json")"')
    i_plan = sh.find('PLAN="$("$PY3" "$G2/gate2_select.py" plan')
    check("CD5-01 release_gate2.sh: after the anchor check, BASE = the anchor's select base, before the selection",
          0 < i_an < i_ab < i_plan and 'BASE="$AB"' in sh[i_ab:i_plan], (i_an, i_ab, i_plan))
    check("CD5-01 release_gate2.sh --dry-run uses the same base", sh.count('anchor_base "${TMPDIR:-/tmp}/gate2_dry_${TAG}.anchor.json"') == 1)
    bash = shutil.which("bash")
    a0 = sh.find("anchor_base() {")
    fn = sh[a0:sh.find("\n}\n", a0) + 3] if a0 >= 0 else ""
    if not bash or not fn:
        check("CD5-01 anchor_base() exists in release_gate2.sh", bool(fn))
        print("SKIP    anchor_base() shell run (no bash)")
        return
    def ab(rec):
        p = TMP / "ab.json"
        wj(p, rec)
        env = dict(os.environ, PY3=sys.executable)
        r = subprocess.run([bash, "-c", fn + '\nanchor_base "$1"', "x", p.as_posix()], capture_output=True, text=True, env=env)
        return r.stdout.strip()
    got = (ab({"ok": True, "select_base": "abc1234", "after_sha": "def5678"}), ab({"ok": True, "select_base": "def5678", "after_sha": "def5678"}),
           ab({"ok": True, "accepted": "x", "select_base": "abc1234", "after_sha": "def5678"}), ab({"ok": False, "select_base": "abc1234"}))
    check("CD5-01 anchor_base(): the anchor's sha only for an OK anchor that is another report (never accepted / no anchor)",
          got == ("abc1234", "", "", ""), got)


# ------------------------------------------------------------------------------------------------------------ Part B: heavy shards
def load_engine():
    spec = importlib.util.spec_from_file_location("rg_2580", HERE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


HEAVY = ["test_error_contract_inventory_2490.py", "test_request_strict_f123_2520.py", "test_doorwin2_calendar.py"]


def part_b():
    rg = load_engine()
    rg.SCHEDULE = "v2"
    files = [(f"test_f{i:02d}.py", 1000 + i) for i in range(30)] + [(h, 5000) for h in HEAVY]
    costs = {f: 40.0 + i for i, (f, _) in enumerate(files)}
    has_plan = hasattr(rg, "plan_backend_shards")
    check("heavy: release_gate.plan_backend_shards exists", has_plan)
    if has_plan:
        parts = rg.plan_backend_shards(files, 6, costs)
        names = [n for p in parts for n in p[0]]
        alone = [p for p in parts if p[2]]
        check("heavy: every backend file still runs exactly once", sorted(names) == sorted(f for f, _ in files), names)
        check("heavy: each of the three heavy files is the ONLY file of its shard",
              sorted(p[0][0] for p in alone) == sorted(HEAVY) and all(len(p[0]) == 1 for p in alone), alone)
        check("heavy: the other files keep 6 time-balanced shards", len([p for p in parts if not p[2]]) == 6, parts)
        sel = rg.plan_backend_shards([x for x in files if x[0] not in HEAVY], 6, costs)
        check("heavy: a selection without heavy files plans no extra shard", len(sel) == 6 and not any(p[2] for p in sel), sel)
        os.environ["GATE_BACKEND_HEAVY"] = "0"
        try:
            off = rg.plan_backend_shards(files, 6, costs)
        finally:
            del os.environ["GATE_BACKEND_HEAVY"]
        check("heavy: GATE_BACKEND_HEAVY=0 switches it off (the split before 2.58)",
              [(a, b) for a, b, _ in off] == rg.split_backend(files, 6, costs), off)
        os.environ["GATE_BACKEND_HEAVY"] = "tests/test_f03.py, test_f04.py"
        try:
            own = rg.plan_backend_shards(files, 6, costs)
        finally:
            del os.environ["GATE_BACKEND_HEAVY"]
        check("heavy: GATE_BACKEND_HEAVY names its own list", sorted(p[0][0] for p in own if p[2]) == ["test_f03.py", "test_f04.py"], own)
    # backend_start_v2 on a fake tree, spawn replaced: what the engine would start
    wt = TMP / "wt"
    td = wt / "smplwise_vms" / "backend" / "tests"
    td.mkdir(parents=True)
    for f, s in files:
        (td / f).write_text("#" * s, encoding="utf-8")
    started = []

    class FakeProc:
        pid = 0

    def fake_spawn(cmd, cwd, log, env=None):
        started.append([str(c) for c in cmd])
        return FakeProc()

    rg.spawn = fake_spawn
    rg._BCOSTS = dict(costs)
    logd = TMP / "logs"
    logd.mkdir()
    procs, nfiles, plan = rg.backend_start_v2(wt, logd, 6)
    tests_of = [[c[len("tests/"):] for c in cmd if c.startswith("tests/test_")] for cmd in started]
    mixed = [t for t in tests_of if any(h in t for h in HEAVY) and len(t) > 1]
    check("heavy: backend_start_v2 starts each heavy file in a pytest process of its own (the 2.57 shard 5 OOM)",
          not mixed and sum(1 for t in tests_of if len(t) == 1 and t[0] in HEAVY) == 3, mixed or tests_of)
    check("heavy: ... every file in exactly one process, and each process's files are named for a crash item (CD2-01)",
          sorted(sum(tests_of, [])) == sorted(f for f, _ in files) and nfiles == len(files)
          and all(rg.SHARD_FILES[k] == t for (k, _, _), t in zip(procs, tests_of)), (rg.SHARD_FILES, tests_of))
    check("heavy: the report's shard plan says which file ran alone",
          sorted(x.get("alone") for x in plan if x.get("alone")) == sorted(HEAVY), plan)
    check("heavy: each process has its own log and junit file", len({c[c.index("--junitxml") + 1] for c in started}) == len(started)
          and len({str(lg) for _, _, lg in procs}) == len(procs), started)


# ------------------------------------------------------------------------------------------------------------ Part C: CD5-07
def part_c():
    import engine_sync as es
    strict = [rel for rel, _, s in es.CHECK_RELEASE if s]
    check("CD5-07 the default install set holds every strict row of the release check",
          set(strict) <= set(es.ENGINE_GROUP), sorted(set(strict) - set(es.ENGINE_GROUP)))
    rows = {(rel, inst): s for rel, inst, s in es.CHECK_RELEASE}
    check("CD5-07 gate_release.sh (FULL or SELECT) and engine_sync.py itself (the drift judge) are strict",
          rows.get(("gate_release.sh", "gate2/gate_release.sh")) is True and rows.get(("engine_sync.py", "gate2/engine_sync.py")) is True, rows)
    check("CD5-07 branch_check.sh is compared (it was in no row)", ("branch_check.sh", "gate2/branch_check.sh") in rows, rows)
    if (HERE / "INSTALL_ON_RUNNER.md").exists():   # a checkout; the installed copy in ~/gate2 has no document next to it
        doc = (HERE / "INSTALL_ON_RUNNER.md").read_text(encoding="utf-8")
        check("CD5-07 INSTALL_ON_RUNNER.md no longer says gate_entry.py / gate2_select.py are 'never refused'",
              "`gate_entry.py`, ...) are compared too and reported loudly, never refused" not in doc
              and all(f"`{f}`" in doc for f in strict), [f for f in strict if f"`{f}`" not in doc])
    else:
        print("SKIP    CD5-07 INSTALL_ON_RUNNER.md (not next to this copy)")
    bc = (HERE / "branch_check.sh").read_text(encoding="utf-8")
    i_chk, i_eng = bc.find('engine_sync.py" check'), bc.find('"$PY3" "$G/release_gate.py" "$BR"')
    check("CD5-07 the entry check runs the drift check (warn only) before its engine",
          0 < i_chk < i_eng and "--warn-only" in bc[i_chk:i_chk + 200], (i_chk, i_eng))
    # functional: a DEFAULT install from a tree, then the release check - in sync, nothing refused (no hand copies)
    repo = TMP / "es_repo"
    gd = repo / "scripts" / "gate"
    (gd / "gate2").mkdir(parents=True)
    for rel, _ in {(r, i) for r, i, _ in es.CHECK_RELEASE} | {(f, "") for f in es.INSTALL_MAP}:
        if not (gd / rel).exists():
            (gd / rel).write_bytes(f"# {rel}\n".encode("utf-8"))
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    git(repo, "config", "core.autocrlf", "false")
    git(repo, "add", "-A")
    git(repo, "commit", "-qm", "tree")
    home = TMP / "es_home"
    for d in ("gate2", "nightly-gate", "smplwise-results/nightly"):
        (home / d).mkdir(parents=True)
    probe = es.PROC_PROBE
    es.PROC_PROBE = lambda pat: []          # never the machine's process table (a gate may run on this runner)
    try:
        import contextlib
        import io
        with contextlib.redirect_stdout(io.StringIO()):
            rc_i = es.main(["install", "--src", str(repo), "--home", str(home), "--apply", "--suffix", ".bak_t"])
            rc_c = es.main(["check", "--repo", str(repo), "--ref", "HEAD", "--home", str(home), "--json", str(TMP / "es.json")])
    finally:
        es.PROC_PROBE = probe
    rec = json.loads((TMP / "es.json").read_text(encoding="utf-8"))
    check("CD5-07 a default install, then the release check: no strict drift, nothing refused (it refused before for the missing files)",
          rc_i == 0 and rc_c == 0 and rec["strict_drift"] == 0, (rc_i, rc_c, [r for r in rec["rows"] if r["strict"] and r["state"] != "same"]))


try:
    for part in (part_a, part_b, part_c):
        try:
            part()
        except Exception as exc:  # noqa: BLE001 - a crash is a broken part, not a pass; the other parts still run
            check(f"{part.__name__} crashed: {type(exc).__name__}: {str(exc)[:300]}", False)
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print("SELFTEST PASSED" if not BAD else f"SELFTEST FAILED ({len(BAD)}): " + "; ".join(BAD))
sys.exit(0 if not BAD else 1)
