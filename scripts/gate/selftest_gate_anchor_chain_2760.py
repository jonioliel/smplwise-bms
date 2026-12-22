#!/usr/bin/env python3
"""Self-test of GATE-ANCHOR-CHAIN-2760 (docs/changes/GATE-ANCHOR-CHAIN-2760.md) with FAKE data only: a throw-away git repository and
fake gate reports in a temp directory. No runner, no real suite, no browser, no network; works on Windows (Git for Windows) and Linux.

  python scripts/gate/selftest_gate_anchor_chain_2760.py   -> one OK / BROKEN line per case, last line "SELFTEST PASSED", exit 0 (1 = broken)

Part A  the coverage anchor (gate_entry.py anchor): the case of 21.12 - full red `46908340f` (8 failures) -> targeted `f28528167`
        --after it, green -> a targeted run --after the GREEN report. The red full run anchors it through the chain, and the selection
        base is the full run's sha. Every doubt keeps the old answer (no anchor): a missing report or record, a failure that was not
        re-run, a run that was cut off, another branch, the old limits.
Part B  the engine's record of the re-check (`after_recheck`): passed / failed / skipped / not seen, from the finished logs.
Part C  gate_status.json says at once that a requested targeted run became a FULL run, why, and the expected minutes.
Part D  the planner makes no Playwright job for a (file, project) pair that holds no test by `playwright --list` (21.12:
        preview_desktop-tablet-mobile_h5, `b23a74c6c`), records it, and never drops a file whose list was not read.
Part E  wiring: release_gate2.sh, the install map.
"""
import copy
import datetime as dt
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
TMP = Path(tempfile.mkdtemp(prefix="gate_anchor_chain_"))
for _k in [k for k in os.environ if k.startswith(("GATE_", "GATE2_", "ENTRY_"))]:
    del os.environ[_k]
os.environ["GATE_HOME"] = str(TMP / "home")
os.environ["GATE_RESULTS_DIR"] = str(TMP / "results")
(TMP / "home").mkdir()
(TMP / "results").mkdir()
sys.path.insert(0, str(HERE))
BAD = []


def check(name, cond, detail=""):
    print(("OK      " if cond else "BROKEN  ") + name + ("" if cond else f"   <- {str(detail)[:900]}"))
    if not cond:
        BAD.append(name)


def wj(p, d):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d), encoding="utf-8")
    return Path(p)


BR = "pilot/TRAIN-2750"
TAG = "pilot-TRAIN-2750"
NOW = dt.datetime(2026, 12, 21, 13, 39, 24, tzinfo=dt.timezone.utc)      # the anchor check of the 21.12 run


def git(repo, *a):
    return subprocess.run(["git", "-C", str(repo), "-c", "user.email=t@example.invalid", "-c", "user.name=t", *a], capture_output=True, text=True,
                          check=True).stdout.strip()


def make_repo(n=6):
    """n commits, one product file each; returns (repo, short shas)."""
    repo = TMP / "repo"
    repo.mkdir()
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    git(repo, "config", "core.autocrlf", "false")
    shas = []
    for i in range(n):
        p = repo / "frontend" / "src" / f"f{i}.ts"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(f"export const v{i} = {i};\n", encoding="utf-8")
        git(repo, "add", "-A")
        git(repo, "commit", "-qm", f"c{i}")
        shas.append(git(repo, "rev-parse", "--short", "HEAD"))
    return repo, shas


def make_side(repo, at):
    head = git(repo, "rev-parse", "HEAD")
    git(repo, "checkout", "-q", "--detach", at)
    (repo / "side.txt").write_text("side\n", encoding="utf-8")
    git(repo, "add", "-A")
    git(repo, "commit", "-qm", "side")
    sha = git(repo, "rev-parse", "--short", "HEAD")
    git(repo, "checkout", "-q", "--detach", head)
    return sha


def cnt(p=0, f=0, fl=0, sk=0):
    return {"pass": p, "fail": f, "flaky": fl, "known": 0, "skipped": sk}


LINT = ["evidence-resident-committee-redraw-2750.spec.ts:230", "evidence-resident-lang-2750.spec.ts:379",
        "evidence-tenants-floor-fit-by-height-2750.spec.ts:217"]
PW = [f"unit-date-format-module.spec.ts:55 [{p}] every lit date/time input outside the public pages carries lang=dateInputLang()"
      for p in ("desktop", "tablet", "mobile")]
BE = ["tests/test_mfa_stepup_gates_2490.py::test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed",
      "tests/test_tenants_unit_kind_parking_2740.py::test_the_migration_widens_the_check_and_keeps_every_unit_column_and_child_row"]
BE_FILES = ["test_mfa_stepup_gates_2490.py", "test_tenants_unit_kind_parking_2740.py"]
FE_FILES = ["evidence-resident-committee-redraw-2750.spec.ts", "evidence-resident-lang-2750.spec.ts",
            "evidence-tenants-floor-fit-by-height-2750.spec.ts", "unit-date-format-module.spec.ts"]


def fail(cat, ident, **kw):
    return {"category": cat, "id": ident, "status": "FAIL", "reason": "assert", **kw}


def full_red(sha, branch=BR):
    """The shape of 46908340f: a completed FULL run, 8 failures (3 spec-lint, 3 of one spec file, 2 backend)."""
    return {"branch": branch, "sha": sha, "tier": "L", "verdict": "fail", "started": "2026-12-20T22:23:55+0000", "finished": "2026-12-21T01:22:30+0000",
            "wall_seconds": 10715, "skipped_categories": [],
            "counts": {"requirements": cnt(1), "lint": cnt(0, 3), "tsc": cnt(1), "build": cnt(1), "release_check": cnt(1), "preview": cnt(32853, 3, 4),
                       "dev": cnt(1193), "fixture": cnt(324), "visual": cnt(72), "pixel": cnt(542), "backend": cnt(52662, 2)},
            "items": [fail("lint", x) for x in LINT]
            + [{"category": "preview", "id": "preview_desktop-tablet-mobile_h4: all skipped", "status": "SKIPPED_ALL", "reason": "allowed"}]
            + [fail("preview", x) for x in PW] + [fail("backend", x) for x in BE]}


def targeted(sha, base, started="2026-12-21T01:49:26+0000", finished="2026-12-21T02:07:15+0000", items=(), branch=BR):
    """The shape of f28528167: a completed selection run after the full run, green without items."""
    items = list(items)
    return {"branch": branch, "sha": sha, "tier": "L", "verdict": "fail" if any(i["status"] == "FAIL" for i in items) else "pass",
            "started": started, "finished": finished, "wall_seconds": 1068, "skipped_categories": [],
            "counts": {"requirements": cnt(1), "lint": cnt(1), "tsc": cnt(1), "build": cnt(1), "release_check": cnt(1), "preview": cnt(3481, 0, 3),
                       "dev": cnt(18), "fixture": cnt(1), "visual": cnt(72), "pixel": cnt(7), "backend": cnt(5711)},
            "selection": {"base": base, "error": None, "full": {"backend": [], "frontend": []}, "reduced": {"backend": "208 of 1419 files"}},
            "items": items}


def selection(base, be=(), fe=(), policy="gate2"):
    be, fe = sorted(be), sorted(fe)
    return {"policy": policy, "base": base, "head": "HEAD", "full": {"backend": [], "frontend": []},
            "after": {"backend": be, "frontend": fe, "visual": [], "full": {"backend": [], "frontend": []}, "failures": len(be) + len(fe), "lint": []},
            "backend": {"selected": sorted(set(be) | {"test_db_gate.py"}), "dropped": ["test_z.py"], "total": 1419},
            "frontend": {"selected": sorted(set(fe) | {"unit-router.spec.ts"}), "dropped": ["z.spec.ts"], "total": 1660}}


def anchor_rec(head_full, after_sha, checked="2026-12-21T01:49:19.456998+00:00", **kw):
    return {"ok": True, "head": head_full, "branch": BR, "checked_at": checked, "after_sha": after_sha, "select_base": after_sha, "why": "x", **kw}


_n = [0]


def world(files):
    """A results directory with these {file name: doc}; None = the file is missing."""
    _n[0] += 1
    d = TMP / "w" / str(_n[0])
    d.mkdir(parents=True)
    for name, doc in files.items():
        if doc is not None:
            wj(d / name, doc)
    return d


def main_part_a():
    import gate_entry as ge
    repo, s = make_repo()
    F, T, U, H = s[1], s[2], s[3], s[4]
    head, tfull = git(repo, "rev-parse", H), git(repo, "rev-parse", T)
    fn, tn, un = (f"gate_{TAG}_{x}" for x in (F, T, U))

    def today():
        return {f"{fn}.json": full_red(F), f"{tn}.json": targeted(T, F), f"{tn}.selection.json": selection(F, BE_FILES, FE_FILES),
                f"{tn}.anchor.json": anchor_rec(tfull, F)}

    def ask(w, after=f"{tn}.json", now=NOW, branch=BR, **kw):
        d = world(w)
        return ge.anchor_check(d, repo, head, branch, d / after, now, quarantine=TMP / "none.json", **kw)

    def refused(name, w, needle, **kw):
        r = ask(w, **kw)
        check(name, not r["ok"] and needle in json.dumps(r["rejected"]) + r["why"] and "select_base" not in r, r)

    def but(change):
        w = today()
        change(w)
        return w

    r = ask(today())
    check("A1 the case of 21.12: full red (8 failures) -> green targeted --after it -> targeted --after the green one: the full run is the anchor",
          r["ok"] and not r.get("accepted") and r["anchor"]["sha"] == F and r["anchor"]["verdict"] == "fail", r)
    check("A1 ... the selection base is the FULL run's sha (nothing between it and the head goes untested)", r.get("select_base") == F and r["after_sha"] == T, r)
    check("A1 ... the record names the chain and how many failures it covers",
          [c.get("sha") for c in r.get("chain") or []] == [T] and r.get("chain_covers") == 8 and "chain" in r["why"] and T in r["why"], r)
    check("A1 ... and names the --after report by branch, sha and finish time", (r.get("after_report") or {}).get("finished") == "2026-12-21T02:07:15+0000", r)

    # ---- a missing report or record
    refused("A2 the full report is gone -> no anchor", but(lambda w: w.pop(f"{fn}.json")), "no full run")
    refused("A2 the targeted run's anchor record is missing (which report did it follow?) -> no anchor", but(lambda w: w.pop(f"{tn}.anchor.json")), "no anchor record")
    refused("A2 the targeted run's selection record is missing (what did it re-run?) -> no anchor", but(lambda w: w.pop(f"{tn}.selection.json")), "selection record")
    refused("A2 the targeted run followed a report that is not on record -> no anchor", but(lambda w: w.update({f"{tn}.anchor.json": anchor_rec(tfull, s[0])})), "not on record")
    twice = but(lambda w: w.update({f"{fn}.pre-gate2.json": dict(full_red(F), finished="2026-12-20T22:00:00+0000")}))
    refused("A2 two reports of the sha it followed (an earlier kept copy): which one? -> no anchor", twice, "2 reports")
    twice[f"{tn}.anchor.json"] = anchor_rec(tfull, F, after_report={"name": f"{fn}.json", "branch": BR, "sha": F, "finished": "2026-12-21T01:22:30+0000"})
    r = ask(twice)
    check("A2 ... but the new record names the report exactly: accepted", r["ok"] and r["anchor"]["report"] == f"{fn}.json", r)

    # ---- a failure that was not re-run, or did not pass
    refused("A3 one failed backend file was not selected by the targeted run -> no anchor",
            but(lambda w: w.update({f"{tn}.selection.json": selection(F, BE_FILES[:1], FE_FILES)})), "test_tenants_unit_kind_parking_2740")
    refused("A3 one failed spec file was not selected -> no anchor",
            but(lambda w: w.update({f"{tn}.selection.json": selection(F, BE_FILES, FE_FILES[:3])})), "unit-date-format-module")
    refused("A3 a failure ran again and failed again (its line moved): it passed in no run of the chain -> no anchor",
            but(lambda w: w.update({f"{tn}.json": targeted(T, F, items=[fail("preview", PW[1].replace(":55 ", ":57 "))])})), "unit-date-format-module")
    refused("A3 the spec lint failed in the full run and did not run in the targeted run -> no anchor",
            but(lambda w: w[f"{tn}.json"]["counts"].update(lint=cnt(0))), "evidence-resident-committee-redraw-2750")
    refused("A3 the backend did not run in the targeted run -> no anchor", but(lambda w: w[f"{tn}.json"]["counts"].update(backend=cnt(0))), "test_mfa_stepup_gates_2490")
    vis = but(lambda w: (w[f"{fn}.json"]["items"].append(fail("visual", "home / ready / light / desktop")), w[f"{fn}.json"]["counts"].update(visual=cnt(71, 1))))
    refused("A3 a visual failure: an older report does not say which cases passed -> no anchor", vis, "home / ready / light / desktop")
    keys = [ge.failure_key(i) for i in vis[f"{fn}.json"]["items"] if i["status"] == "FAIL"]
    vis[f"{tn}.json"]["after_recheck"] = {"results": [{"category": c, "key": k, "status": "passed"} for c, k in keys]}
    r = ask(vis)
    check("A3 ... with the engine's own re-check record (every case passed) it is an anchor", r["ok"] and r.get("chain_covers") == 9, r)
    vis = copy.deepcopy(vis)
    for x in vis[f"{tn}.json"]["after_recheck"]["results"]:
        if "test_mfa_stepup" in x["key"]:
            x["status"] = "skipped"
    refused("A3 ... and the record wins over the selection: a failure that was SKIPPED in the re-run is no pass -> no anchor", vis, "test_mfa_stepup_gates_2490")

    # ---- a process-level failure in the full run (the b23a74c6c shape): its files must have run again whole
    lux = "layout-noticeboard-luxury-2300.spec.ts"

    def proc_world(files, sel_fe):
        w = today()
        w[f"{fn}.json"]["items"] = [fail("preview", "preview_desktop-tablet-mobile_h5: zero tests", **({"files": files} if files else {}))]
        w[f"{tn}.selection.json"] = selection(F, (), sel_fe)
        return w

    r = ask(proc_world([lux], [lux]))
    check("A4 a process-level failure whose files the targeted run re-ran whole is covered", r["ok"] and r["anchor"]["sha"] == F, r)
    refused("A4 ... not when one of its files was not re-run", proc_world([lux, "x-other.spec.ts"], [lux]), "x-other.spec.ts")
    refused("A4 ... and not when it names no files", proc_world([], [lux]), "process-level failure")

    # ---- a run that was cut off
    refused("A5 the full run was cut off -> no anchor", but(lambda w: w[f"{fn}.json"]["items"].append(fail("gate", "terminated (time budget): signal 15"))), "no full run")
    refused("A5 the targeted run was cut off -> no anchor",
            but(lambda w: w.update({f"{tn}.json": targeted(T, F, items=[fail("gate", "47-minute budget exhausted: the run is incomplete")])})), "did not complete its own run")
    refused("A5 the targeted run left a category out -> no anchor", but(lambda w: w[f"{tn}.json"].update(skipped_categories=["backend"])), "partial run")

    # ---- another branch, an operator override, records that do not fit together
    refused("A6 the full run is of another branch -> no anchor", but(lambda w: w[f"{fn}.json"].update(branch="release/other")), "not on record")
    refused("A6 the run under test is of another branch than the chain -> no anchor", today(), "another branch", branch="pilot/OTHER")
    refused("A6 the targeted run itself had no anchor (accepted by hand) -> no anchor", but(lambda w: w[f"{tn}.anchor.json"].update(accepted="the lead said so")), "accepted by hand")
    refused("A6 the selection record does not belong to the report (another base) -> no anchor", but(lambda w: w[f"{tn}.selection.json"].update(base=s[0])), "another base")
    refused("A6 a quarantine re-run is not a targeted --after run -> no anchor", but(lambda w: w[f"{tn}.selection.json"].update(policy="gate2-rerun-only")), "policy")
    refused("A6 the anchor record is newer than the run it sits next to (another attempt) -> no anchor",
            but(lambda w: w[f"{tn}.anchor.json"].update(checked_at="2026-12-21T05:00:00+00:00")), "another attempt")
    side = make_side(repo, F)
    refused("A6 the --after report is not behind the head -> no anchor (as before)", but(lambda w: w.update({f"gate_{TAG}_{side}.json": targeted(side, F)})),
            "not an ancestor", after=f"gate_{TAG}_{side}.json")

    # ---- the limits are the old ones, measured from the full run
    refused("A7 the 36-hour limit counts from the FULL run", today(), "no full run", now=NOW + dt.timedelta(hours=26))
    refused("A7 the product-file limit counts from the FULL run", today(), "product source files changed since", max_product_files=2)
    refused("A7 the commit limit counts from the FULL run", today(), "commits behind", max_commits=2)
    check("A7 the limits did not change (80 commits, 36 h, 40 files)", (ge.ANCHOR_MAX_COMMITS, ge.ANCHOR_MAX_HOURS, ge.ANCHOR_MAX_PRODUCT_FILES) == (80, 36.0, 40))

    # ---- a longer chain: full red -> targeted red (one new failure) -> targeted green -> now
    def chain2(sel2_fe, mid=(), last=()):
        w = today()
        w[f"{tn}.json"] = targeted(T, F, items=[fail("preview", "unit-new-thing.spec.ts:9 [desktop] a new failure"), *mid])
        w[f"{un}.json"] = targeted(U, F, started="2026-12-21T03:00:10+0000", finished="2026-12-21T03:20:00+0000", items=last)
        w[f"{un}.selection.json"] = selection(F, (), sel2_fe)
        w[f"{un}.anchor.json"] = anchor_rec(git(repo, "rev-parse", U), T, checked="2026-12-21T03:00:00+00:00", select_base=F)
        return w

    r = ask(chain2(["unit-new-thing.spec.ts"]), after=f"{un}.json")
    check("A8 a chain of two targeted runs (the second re-ran what the first one broke) is covered back to the full run",
          r["ok"] and [c["sha"] for c in r["chain"]] == [T, U] and r["select_base"] == F, r)
    refused("A8 ... not when the failure of the middle run was never re-run", chain2([]), "unit-new-thing", after=f"{un}.json")
    refused("A8 ... not when a failure of the full run failed again in the middle and was not re-run after that",
            chain2(["unit-new-thing.spec.ts"], mid=[fail("backend", BE[0])]), "test_mfa_stepup_gates_2490", after=f"{un}.json")
    r = ask(chain2(["unit-new-thing.spec.ts"], last=[fail("preview", "unit-third.spec.ts:1 [desktop] another one")]), after=f"{un}.json")
    check("A8 the --after report may be red through its own new failure: this run re-selects it", r["ok"] and r["anchor"]["sha"] == F, r)

    # ---- the normal flows did not move
    r = ask({f"{fn}.json": full_red(F)}, after=f"{fn}.json")
    check("A9 the direct flow (--after the full red run itself) is unchanged: its own anchor, no chain", r["ok"] and r["select_base"] == F and not r.get("chain"), r)
    green = dict(full_red(U), verdict="pass", items=[], started="2026-12-21T02:30:00+0000", finished="2026-12-21T04:00:00+0000")
    r = ask(but(lambda w: w.update({f"{un}.json": green})))
    check("A9 a newer GREEN full run is still the first choice", r["ok"] and r["anchor"]["sha"] == U and not r.get("chain"), r)
    d = world(today())
    out, old = d / "cli.out", sys.stdout
    sys.stdout = io.StringIO()
    try:
        rc = ge.main(["anchor", "--results", str(d), "--repo", str(repo), "--head", head, "--branch", BR, "--after", str(d / f"{tn}.json"), "--json", str(out),
                      "--now", "2026-12-21T13:39:24+0000", "--quarantine", str(TMP / "none.json")])
    finally:
        sys.stdout = old
    check("A9 the CLI: rc 0 and select_base = the full run's sha, which release_gate2.sh takes as the base",
          rc == 0 and json.loads(out.read_text(encoding="utf-8")).get("select_base") == F, rc)


def pw_report(rows):
    """[(file, line, project, title, status)] -> a Playwright JSON report (the shape collect_pw reads)."""
    return {"errors": [], "suites": [{"title": f, "suites": [], "specs": [{"title": t, "file": f, "line": ln, "tests": [
        {"projectName": p, "status": st, "annotations": [{"type": "skip"}] if st == "skipped" else [], "results": [{"status": st}]}]}]} for f, ln, p, t, st in rows]}


def main_part_b():
    import gate_entry as ge
    import release_gate as g
    logd = TMP / "logs"
    title = "every lit date/time input outside the public pages carries lang=dateInputLang()"
    f = "unit-date-format-module.spec.ts"
    wj(logd / "pw_preview_p0.json", pw_report([(f, 61, "desktop", title, "expected"), (f, 61, "tablet", title, "unexpected"), (f, 61, "mobile", title, "skipped")]))
    (logd / "backend_s1.xml").write_text(
        '<testsuites><testsuite><testcase classname="tests.test_mfa_stepup_gates_2490" name="test_every_write_route_that_uses_a_gated_permission_is_gated_or_listed" time="1"/>'
        '<testcase classname="tests.test_x.TestC" name="test_p[a::b]" time="1"><skipped/></testcase></testsuite></testsuites>', encoding="utf-8")
    wj(logd / "visual" / "results.json", [{"screen": "home", "state": "ready", "scheme": "light", "project": "desktop", "status": "pass"}])
    rep = full_red("abc")
    rep["items"] += [fail("backend", "tests/test_x.py::TestC::test_p[a::b]"), fail("visual", "home / ready / light / desktop")]
    after = wj(TMP / "after_b.json", rep)
    g.ITEMS.clear()
    check("B1 no --after report: no record", g.after_recheck(logd) is None)
    os.environ["GATE2_AFTER_REPORT"] = str(after)
    try:
        g.ITEMS.append(fail("preview", f"{f}:61 [tablet] {title}"))
        rec = g.after_recheck(logd)
    finally:
        del os.environ["GATE2_AFTER_REPORT"]
        g.ITEMS.clear()
    st = {x["key"]: x["status"] for x in rec["results"]}

    def of(cat, ident):
        return st.get(ge.failure_key({"category": cat, "id": ident})[1])

    check("B2 the record says what happened to every failure of the --after report, by a key without the line number",
          [of("preview", x) for x in PW] == ["passed", "failed", "skipped"], st)
    check("B2 ... backend from the junit files: passed, not seen, skipped",
          [of("backend", x) for x in (*BE, "tests/test_x.py::TestC::test_p[a::b]")] == ["passed", "not seen", "skipped"], st)
    check("B2 ... and the visual case that matched its baseline", of("visual", "home / ready / light / desktop") == "passed", st)
    check("B2 ... the record names the report it checked", rec.get("sha") == "abc" and rec.get("report") == "after_b.json", rec)


def main_part_c():
    import gate_entry as ge
    import release_gate as g
    res = TMP / "c"
    for sha, wall, fin in (("aaa1", 10715, "2026-12-21T01:22:30+0000"), ("aaa2", 11700, "2026-12-20T14:17:00+0000"),
                           ("aaa3", 10909, "2026-12-19T16:41:16+0000"), ("aaa4", 99999, "2026-11-01T00:00:00+0000")):
        wj(res / f"gate_x_{sha}.json", dict(full_red(sha), wall_seconds=wall, finished=fin))
    wj(res / "gate_x_bbb1.json", targeted("bbb1", "aaa1"))
    wj(res / "gate_x_cut1.json", dict(full_red("cut1"), wall_seconds=60, items=[fail("gate", "terminated")], finished="2026-12-21T02:00:00+0000"))
    n = ge.tier_fallback(res, "no_anchor", "no full run behind the head", "/r/gate_x_bbb1.json", NOW)
    check("C1 the note: targeted requested, FULL running, why, the --after report", (n["requested"], n["running"], n["reason"]) == ("targeted", "full", "no_anchor")
          and n["why"] == "no full run behind the head" and n["after"] == "gate_x_bbb1.json", n)
    check("C1 ... the expected minutes = the median of the last full runs that completed (178, 181, 195), and the expected end",
          n["expected_minutes"] == 181 and "3 full run" in n["expected_from"] and n["expected_end"] == "2026-12-21T16:40:24+0000", n)
    n = ge.tier_fallback(TMP / "nowhere", "no_anchor", "x", "a.json", NOW, plan_text="  ESTIMATE gate2: ~24-28 min wall   (full tier on the same tree: ~155-194 min; y)")
    check("C1 ... without a full run on record: the high end of the plan's own estimate", n["expected_minutes"] == 194 and "estimate" in n["expected_from"], n)
    n = ge.tier_fallback(TMP / "nowhere", "no_anchor", "x", "a.json", NOW)
    check("C1 ... with neither: null, never a made-up number", n["expected_minutes"] is None and n["expected_end"] is None, n)
    old = sys.stdout
    sys.stdout = buf = io.StringIO()
    try:
        rec = wj(TMP / "c_anchor.json", {"ok": False, "why": "no full run and no green nightly"})
        rc = ge.main(["fallback", "--results", str(res), "--kind", "no_anchor", "--anchor-json", str(rec), "--after", "/r/gate_x_bbb1.json", "--now", "2026-12-21T13:39:24+0000"])
    finally:
        sys.stdout = old
    line = buf.getvalue().strip()
    check("C2 the CLI prints ONE line of JSON with the anchor record's reason", rc == 0 and "\n" not in line and json.loads(line)["why"] == "no full run and no green nightly", line)
    g.STATUS = TMP / "gate_status.json"
    g.TIER_FALLBACK = g.read_tier_fallback(line)
    g.status("running", "starting")
    st = json.loads(g.STATUS.read_text(encoding="utf-8"))
    check("C3 gate_status.json: the field is there from the first write, with the minutes", (st.get("tier_fallback") or {}).get("expected_minutes") == 181
          and st["tier_fallback"]["reason"] == "no_anchor", st)
    g.TIER_FALLBACK = g.read_tier_fallback("")
    g.status("running", "starting")
    check("C3 an ordinary run has no such field", "tier_fallback" not in json.loads(g.STATUS.read_text(encoding="utf-8")))
    check("C3 a broken note never stops the gate", g.read_tier_fallback("{not json") == {} and g.read_tier_fallback("[1]") == {})


def main_part_d():
    import release_gate as g
    lux, big, new = "layout-noticeboard-luxury-2300.spec.ts", "evidence-big.spec.ts", "evidence-new.spec.ts"
    label = "preview_desktop-tablet-mobile"

    def pw(lab, names, projects):
        return {"kind": "pw", "cat": "preview", "label": lab, "names": list(names), "projects": list(projects), "workers": 1, "est": 0.0}

    jobs = [pw(f"{label}_h0", [big], ["desktop"]), pw(f"{label}_h1", [big], ["tablet", "mobile"]), pw(f"{label}_h4", [lux], ["desktop"]),
            pw(f"{label}_h5", [lux], ["tablet", "mobile"]), pw(f"{label}_p0", ["a.spec.ts", "b.spec.ts"], ["desktop", "tablet", "mobile"]),
            {"kind": "visual", "cat": "visual", "label": "visual", "names": [], "projects": [], "workers": 4, "est": 90.0}]
    listed_all = {lux: {"desktop": 60}, big: {"desktop": 5, "tablet": 5, "mobile": 5}}
    asked = []

    def lister(listed, why="", err=None):
        def f(cat, names):
            asked.append((cat, sorted(names)))
            if err:
                raise err
            return listed, why
        return f

    kept, rec = g.drop_empty_units(jobs, lister(listed_all))
    labels = [j["label"] for j in kept]
    check("D1 the case of 21.12: the group (luxury lobby spec, tablet + mobile) holds no test by the list: it is not made; every other job stays in order",
          labels == [j["label"] for j in jobs if j["label"] != f"{label}_h5"], labels)
    check("D1 ... and the omission is on record: label, file, projects, reason", [(o["label"], o["files"], o["projects"]) for o in rec["omitted"]]
          == [(f"{label}_h5", [lux], ["tablet", "mobile"])] and "0 tests" in rec["omitted"][0]["reason"], rec)
    check("D1 ... only the files that were split between jobs are listed (no list of the whole suite)", asked == [("preview", sorted([big, lux]))], asked)
    for what, li in (("the list could not run", lister(None, "rc=1, timeout")), ("the lister crashed", lister(None, err=RuntimeError("x")))):
        kept, rec = g.drop_empty_units(jobs, li)
        check(f"D2 {what}: nothing is dropped, and the record says the list was not read", kept == jobs and not rec["omitted"] and rec["not_read"], rec)
    kept, rec = g.drop_empty_units(jobs, lister({big: listed_all[big]}))
    check("D2 a file the list does not show at all (not read) is NOT dropped, and it is named", kept == jobs and not rec["omitted"]
          and any(lux in x for x in rec["not_read"]), rec)
    only = [pw("preview_mobile_h0", [lux], ["mobile"]), pw("preview_mobile_h1", [lux], ["tablet"])]
    kept, rec = g.drop_empty_units(only, lister(listed_all))
    check("D3 a file that would then run nowhere keeps its jobs: the process that runs nothing stays a failure", kept == only and not rec["omitted"], rec)
    asked.clear()
    kept, rec = g.drop_empty_units(jobs[4:], lister(listed_all))
    check("D3 nothing split between jobs: no list is run", kept == jobs[4:] and not asked and not rec["omitted"], (asked, rec))
    # the real reader: a Playwright --list JSON report
    logd = TMP / "list_logs"
    logd.mkdir()
    calls, ans = [], {"rc": 0, "doc": pw_report([(lux, 135, "desktop", f"t{i}", "skipped") for i in range(3)] + [(big, 5, "tablet", "t", "skipped")])}

    def fake_run(cmd, cwd, log, env=None, timeout=None, until=None):
        calls.append(" ".join(map(str, cmd)))
        wj(env["PLAYWRIGHT_JSON_OUTPUT_NAME"], ans["doc"])
        return ans["rc"], False

    orig, g.run = g.run, fake_run
    try:
        got, why = g.list_tests(TMP, [lux, big], logd, "preview")
        check("D4 list_tests: tests per file and project from `playwright test <files> --list`, every project, the preview filter",
              got == {lux: {"desktop": 3}, big: {"tablet": 1}} and not why and "--list" in calls[0] and "pixel-stable" in calls[0] and "--project" not in calls[0], (got, why, calls))
        ans["rc"] = 1
        check("D4 ... a list that ended with an error is not read", g.list_tests(TMP, [lux], logd, "preview")[0] is None)
        ans.update(rc=0, doc=dict(ans["doc"], errors=[{"message": "SyntaxError: x.spec.ts"}]))
        got, why = g.list_tests(TMP, [lux, big], logd, "preview")
        check("D4 ... a list with a load error is not read, and says why", got is None and "SyntaxError" in why, (got, why))
        check("D4 ... the list leaves no pw_*.json behind (the cost history reads those)", not list(logd.glob("pw_*.json")), list(logd.iterdir()))
    finally:
        g.run = orig
    # the planner's own split that made the empty group
    g.SCHEDULE = "v2"
    g._COSTS, g._PCOSTS, g._PXWALL = {lux: 900.0, new: 10.0, "a.spec.ts": 10.0}, {lux: {"desktop": 900.0}}, {}
    table = {n: {"projects": ["desktop", "tablet", "mobile"], "workers1": False, "one": False} for n in (lux, new, "a.spec.ts")}
    plan = g.plan_pw_jobs("preview", table, g._COSTS, 1500, 8, 6, 3)
    empty = [j for j in plan if j["names"] == [lux] and set(j["projects"]) == {"tablet", "mobile"}]
    kept, rec = g.drop_empty_units(plan, lister({lux: {"desktop": 60}}))
    check("D5 the planner's own split gives that group (est 0 s), and it does not reach the pool", len(empty) == 1 and empty[0]["est"] == 0 and empty[0] not in kept
          and len(rec["omitted"]) == 1 and len(kept) == len(plan) - 1, (plan, rec))


def main_part_e():
    sh = (HERE / "release_gate2.sh").read_text(encoding="utf-8")
    i_exp, i_eng = sh.find("export GATE2_TIER_FALLBACK"), sh.find('timeout -k 30 "$GATE_TOTAL_SECS"')
    check("E1 release_gate2.sh hands the note to the engine before it starts", 0 < i_exp < i_eng and '"$G2/gate_entry.py" fallback' in sh, (i_exp, i_eng))
    check("E1 ... for each of the three ways a requested targeted run becomes a FULL one", all(f"FB_KIND={k}" in sh for k in ("no_anchor", "same_sha", "nightly_unhealthy")))
    i_re = sh.find('GATE2_RERUN_ONLY=1 GATE_SELECT_ENABLE=1')
    check("E1 ... and the automatic re-run of quarantined failures does not inherit it", i_re > 0 and 'GATE2_TIER_FALLBACK=""' in sh[i_re - 200:i_re + 100], i_re)
    check("E2 the install map carries this self-test", "selftest_gate_anchor_chain_2760.py" in (HERE / "engine_sync.py").read_text(encoding="utf-8"))
    eng = (HERE / "release_gate.py").read_text(encoding="utf-8")
    check("E2 the engine writes the re-check record and the omissions into the report", 'extra["after_recheck"]' in eng and '"unit_list"' in eng)


try:
    for part in (main_part_a, main_part_b, main_part_c, main_part_d, main_part_e):
        try:
            part()
        except Exception as exc:  # noqa: BLE001 - a crash is a broken part, not a pass; the other parts still run
            check(f"{part.__name__} crashed: {type(exc).__name__}: {str(exc)[:300]}", False)
finally:
    shutil.rmtree(TMP, ignore_errors=True)
print("SELFTEST PASSED" if not BAD else f"SELFTEST FAILED ({len(BAD)}): " + "; ".join(BAD))
sys.exit(0 if not BAD else 1)
