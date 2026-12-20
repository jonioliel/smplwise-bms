"""GATE-ANCHOR-RELCHECK: a KNOWN failure of the release readiness check (release_check.py) no longer makes a full run "incomplete"
as the coverage anchor of a targeted --after re-run.

Before: a full run whose release_check failed carried a count-drop row `baseline: release_check` (0 passed vs 1); gate_entry counted
every `baseline` FAIL as "the run stopped before its end", so the 2.66, 2.70 and 2.71 first runs - red only because the committed UI
bundle had not been rebuilt - could not anchor the targeted re-run, and the next run was a full 3-hour run (or --accept-no-anchor).

After: that one row is tolerated ONLY when the engine's structured release_check record shows exit 1, a finished checklist, and every
failed check on a CLOSED list (stale UI build stamp / bundle built for the previous version / the version tag not created yet), each
matched by name AND by the shape of its detail, with at least one of them a real (non-tag) failure. Anything else - another failed
check, a missing or unreadable checklist, a timeout, a report of an older engine, a tsc / build / engine-level failure next to it -
keeps the old rule. Every tolerated case is written into the anchor record (and the gate-2 summary) with its reason.
Fake data only: temp directories, a temp git repository for the wording pins, no runner, no Playwright.
"""
from __future__ import annotations

import importlib.util
import json
import os
import re
import subprocess
import sys
import types
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
if str(GATE) not in sys.path:
    sys.path.insert(0, str(GATE))

import gate2_select as g2s  # noqa: E402
import gate2_verdict as g2v  # noqa: E402
import gate_entry as ge  # noqa: E402
import select_tests as st  # noqa: E402

BR = "release/2720-all"
NOW = ge.parse_ts("2026-12-19T12:00:00+0000")
STAMP = "shipped UI bundle built from these sources (www/build-stamp.json)"
SHELL = "shipped UI bundle built for this version (www/arx-sw.js shell cache)"
TAG = "git tag for this version"
STAMP_STALE = ("the frontend sources differ from the ones www was built from (stamp 0123456789ab over 1800 files, this checkout "
               "ba9876543210 over 1801 files); changed since the build commit c4c38e41a: frontend/src/wire/intercom.ts: the add-on "
               "would ship a UI that is not the build of this source; rebuild the shipped UI (cd frontend && npm run build:addon)")
STAMP_VERSION = ("www/build-stamp.json says version 2.71.0, config.yaml says 2.72.0: the add-on would ship a UI that is not the build "
                 "of this source; rebuild the shipped UI")
SHELL_OLD = "www/arx-sw.js carries arx-shell-2.71.0, config.yaml says 2.72.0: the add-on would ship an old UI; rebuild the shipped UI"
TAG_NOT_YET = "v2.72.0 not yet (created after the owner approves)"
KNOWN_2710 = [(STAMP, STAMP_STALE), (TAG, TAG_NOT_YET)]          # the 2.71 first run (tr2710r1): the www not rebuilt


def _write(p: Path, doc) -> Path:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(doc), encoding="utf-8")
    return p


def relcheck_red(failed=KNOWN_2710, rc=1, timed_out=False, items=(), record=True, sha="abc1234", **kw) -> dict:
    """A completed FULL tier-L run whose release_check failed (exit `rc`) on the `failed` checks: the engine's two items for it (the
    release_check FAIL and its count-drop row) plus `items`."""
    doc = {"branch": BR, "sha": sha, "tier": "L", "verdict": "fail", "finished": "2026-12-19T10:00:00+0000",
           "counts": {"backend": {"pass": 45000, "fail": 0, "flaky": 0, "known": 0, "skipped": 0},
                      "release_check": {"pass": 0, "fail": 1, "flaky": 0, "known": 0, "skipped": 0}},
           "items": [{"category": "release_check", "id": "scripts/release_check.py", "status": "FAIL", "reason": f"rc={rc}; [FAIL] ..."},
                     {"category": "baseline", "id": "release_check", "status": "FAIL",
                      "reason": "0 passed vs baseline 1 (0%, from gate_baselines.json (floor)), below the release_check threshold 70%"},
                     *items]}
    if record:
        doc["release_check"] = {"rc": rc, "timed_out": timed_out, "checks": 31,
                                "failed": [{"name": n, "detail": d} for n, d in failed]}
    doc.update(kw)
    return doc


def _anchor(tmp_path, doc, monkeypatch):
    monkeypatch.setattr(ge, "git_relation", lambda repo, a, b: {"ancestor": True, "commits": 2, "product_files": 0})
    res = tmp_path / "results"
    _write(res / f"gate_release-2720-all_{doc['sha']}.json", doc)
    after = _write(tmp_path / "after.json", doc)
    return ge.anchor_check(res, tmp_path, "head", BR, after, NOW, quarantine=tmp_path / "noq.json")


# ------------------------------------------------------------------------------------------------ the 2.71 case: now an anchor

def test_a_full_run_red_only_through_a_stale_ui_build_stamp_anchors_its_targeted_rerun(tmp_path, monkeypatch):
    doc = relcheck_red(items=[{"category": "preview", "id": "x.spec.ts:3 [desktop] t", "status": "FAIL", "reason": "assert"}])
    assert ge.after_run_completed(doc)[0], ge.after_run_completed(doc)
    ok, why = ge.full_run_completed(doc, is_after=True)
    assert ok and "release_check" in why, why
    r = _anchor(tmp_path, doc, monkeypatch)
    assert r["ok"] and not r.get("accepted") and r["anchor"]["sha"] == "abc1234" and r["select_base"] == "abc1234", r
    # every tolerated case is on record, with its reason, and the summary line says so
    tol = r["tolerated"]
    assert len(tol) == 1 and tol[0]["sha"] == "abc1234" and tol[0]["item"] == "baseline: release_check", tol
    checks = {k["check"]: k for k in tol[0]["checks"]}
    assert set(checks) == {STAMP, TAG} and all(k["reason"] for k in checks.values()) and "differ" in checks[STAMP]["detail"]
    assert "GATE-ANCHOR-RELCHECK" in r["why"] and STAMP in r["why"], r["why"]


def test_the_bundle_built_for_the_previous_version_is_known_too(tmp_path, monkeypatch):
    doc = relcheck_red(failed=[(SHELL, SHELL_OLD), (STAMP, STAMP_VERSION), (TAG, TAG_NOT_YET)])
    r = _anchor(tmp_path, doc, monkeypatch)
    assert r["ok"] and {k["check"] for k in r["tolerated"][0]["checks"]} == {SHELL, STAMP, TAG}, r


def test_a_selection_report_red_only_through_a_known_release_check_failure_completed_its_own_run():
    sel = relcheck_red(selection={"base": "v2.71.0", "reduced": {"backend": "10 of 1400 files"}})
    sel["counts"]["backend"]["pass"] = 900
    assert ge.after_run_completed(sel) == (True, "complete (known release_check failure tolerated: "
                                                   f"{STAMP}; {TAG} - GATE-ANCHOR-RELCHECK)")


def test_the_closed_list_names_each_known_failure_with_its_reason():
    names = [k["check"] for k in ge.RELCHECK_ANCHOR_NEUTRAL]
    assert names == [STAMP, SHELL, TAG]                                     # closed: a new entry is a reviewed engine change
    for k in ge.RELCHECK_ANCHOR_NEUTRAL:
        assert len(k["reason"]) > 40 and re.compile(k["detail"])          # a reason and a detail shape for every entry


# ------------------------------------------------------------------------------------------------ everything else: still no anchor

@pytest.mark.parametrize("failed, why", [
    ([(STAMP, STAMP_STALE), ("migrations contiguous", "253 files, last 0254_x.sql"), (TAG, TAG_NOT_YET)], "outside the known list"),
    ([("design-debt ratchet (no count above scripts/design_ratchet_baseline.json)", "1 count above"), (TAG, TAG_NOT_YET)],
     "outside the known list"),
    ([(STAMP, "www/build-stamp.json is missing (a bundle built by hand, before GATE-TRUST-2540, or a build that stopped half way): x")],
     "outside the known list"),                                             # the right name, but a missing stamp is not "stale"
    ([(STAMP, "the build inputs could not be hashed on this checkout (git failed): x")], "outside the known list"),
    ([(SHELL, "www/arx-sw.js is missing, config.yaml says 2.72.0: the add-on would ship an old UI")], "outside the known list"),
    ([("built UI present in the add-on (www)", "/x/smplwise_vms/www")], "outside the known list"),
    ([(TAG, TAG_NOT_YET)], "only the tag"),                                  # exit 1 cannot come from the tag check alone
    ([(TAG, "None not yet (created after the owner approves)")], "outside the known list"),
    ([], "no failed check"),
])
def test_any_other_release_check_failure_still_disqualifies(tmp_path, monkeypatch, failed, why):
    doc = relcheck_red(failed=failed)
    ok, text = ge.after_run_completed(doc)
    assert not ok and "baseline: release_check" in text and why in text, text
    assert not ge.full_run_completed(doc, is_after=True)[0]
    r = _anchor(tmp_path, doc, monkeypatch)
    assert not r["ok"] and "did not complete its own run" in r["why"] and not r.get("tolerated"), r


@pytest.mark.parametrize("change, why", [
    ({"rc": 124, "timed_out": True}, "exit 124"),                            # killed by the time limit: no finished checklist
    ({"rc": 2}, "exit 2"),                                                   # a crash (argparse / traceback), not "NOT ready"
    ({"record": False}, "no release_check record"),                          # a report of an engine before GATE-ANCHOR-RELCHECK
])
def test_a_release_check_that_did_not_finish_its_checklist_still_disqualifies(change, why):
    doc = relcheck_red(**change)
    ok, text = ge.after_run_completed(doc)
    assert not ok and why in text, text


def test_an_unreadable_checklist_or_inconsistent_counts_still_disqualify():
    doc = relcheck_red()
    doc["release_check"] = {"rc": 1, "timed_out": False, "failed": [], "checklist_error": "FileNotFoundError: release_check.json"}
    assert not ge.after_run_completed(doc)[0] and "checklist" in ge.after_run_completed(doc)[1]
    doc = relcheck_red()
    doc["release_check"]["failed"].append("not a dict")
    assert not ge.after_run_completed(doc)[0]
    doc = relcheck_red()
    doc["counts"]["release_check"] = {"pass": 1, "fail": 0}                  # the count says it passed: the row is not about this run
    assert not ge.after_run_completed(doc)[0]


@pytest.mark.parametrize("extra", [
    {"category": "baseline", "id": "tsc", "status": "FAIL", "reason": "0 passed vs baseline 1"},          # tsc red
    {"category": "baseline", "id": "build", "status": "FAIL", "reason": "0 passed vs baseline 1"},        # vite build red
    {"category": "baseline", "id": "backend", "status": "FAIL", "reason": "30000 passed vs baseline 44902"},
    {"category": "gate", "id": "time limit: budget exhausted", "status": "FAIL", "reason": "stopped"},
    {"category": "requirements", "id": "paramiko: not installed", "status": "FAIL", "reason": "missing"},
])
def test_a_known_release_check_failure_next_to_another_incomplete_run_reason_still_disqualifies(tmp_path, monkeypatch, extra):
    doc = relcheck_red(items=[extra])
    ok, text = ge.after_run_completed(doc)
    assert not ok and f"{extra['category']}: {extra['id']}" in text, text
    assert not ge.full_run_completed(doc, is_after=True)[0]
    assert not _anchor(tmp_path, doc, monkeypatch)["ok"]


def test_a_known_release_check_failure_does_not_widen_the_anchor_to_another_after_report(tmp_path, monkeypatch):
    """The red full run is still the anchor only of ITS OWN targeted re-run (FIX-GATE-2570 Q1 a), and a nightly stays judged as before."""
    monkeypatch.setattr(ge, "git_relation", lambda repo, a, b: {"ancestor": True, "commits": 2, "product_files": 0})
    res = tmp_path / "results"
    _write(res / "gate_release-2720-all_abc1234.json", relcheck_red())
    other = _write(tmp_path / "after_other.json", {**relcheck_red(sha="def5678", finished="2026-12-19T11:00:00+0000"),
                                                   "selection": {"base": "v2.71.0", "reduced": {"backend": "1 of 2"}}})
    r = ge.anchor_check(res, tmp_path, "head", BR, other, NOW, quarantine=tmp_path / "noq.json")
    assert not r["ok"] and "not the --after report" in r["why"], r
    nightly = relcheck_red(branch="main")
    j = ge.judge_nightly(nightly, ge.parse_ts(nightly["finished"]), NOW, [], 36)
    assert j["state"] == "broken" and not j["ok"]                           # unchanged: a nightly with any hard failure selects nothing


# ------------------------------------------------------------------------------------------------ the engine records the facts

@pytest.fixture()
def rg(monkeypatch, tmp_path):
    for k in [k for k in os.environ if k.startswith("GATE_")]:
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("GATE_RESULTS_DIR", str(tmp_path / "results"))
    monkeypatch.setenv("GATE_HOME", str(tmp_path / "home"))
    (tmp_path / "results").mkdir()
    spec = importlib.util.spec_from_file_location("release_gate_anchor_relcheck", GATE / "release_gate.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_the_engine_records_release_checks_exit_and_failed_checks_from_its_checklist(rg, tmp_path):
    p = _write(tmp_path / "release_check.json", {"version": "2.72.0", "ok": False, "checks": [
        {"name": "one version everywhere", "ok": True, "detail": "config.yaml=2.72.0"},
        {"name": STAMP, "ok": False, "detail": STAMP_STALE},
        {"name": "green nightly or full gate at this head or an ancestor (TR-03)", "ok": True, "warn": True, "detail": "NOT_CHECKED"},
        {"name": TAG, "ok": False, "detail": TAG_NOT_YET}]})
    rec = rg.release_check_record(1, False, p)
    assert rec["rc"] == 1 and rec["timed_out"] is False and rec["checks"] == 4 and "checklist_error" not in rec, rec
    assert [f["name"] for f in rec["failed"]] == [STAMP, TAG] and rec["failed"][0]["detail"].startswith("the frontend sources differ")
    doc = relcheck_red()
    doc["release_check"] = rec
    assert ge.after_run_completed(doc)[0]                                    # the record the engine writes is the one the rule reads


def test_the_engine_records_an_unreadable_checklist_as_such(rg, tmp_path):
    rec = rg.release_check_record(1, False, tmp_path / "missing.json")
    assert rec["failed"] == [] and rec["checklist_error"].startswith("FileNotFoundError"), rec
    bad = _write(tmp_path / "bad.json", {"ok": False, "checks": [{"name": STAMP, "ok": False, "detail": "x"}, "not a check"]})
    assert "checklist_error" in rg.release_check_record(1, False, bad)
    assert "checklist_error" in rg.release_check_record(1, False, _write(tmp_path / "empty.json", {"ok": False, "checks": []}))
    rec = rg.release_check_record(124, True, tmp_path / "missing.json")
    assert rec["rc"] == 124 and rec["timed_out"] is True



def test_a_checklist_nested_too_deep_is_a_checklist_error_not_a_crash(rg, tmp_path):
    """Review F5: json.loads raises RecursionError on a hostile, deeply nested checklist; the record says so and the rule refuses it."""
    p = tmp_path / "deep.json"
    p.write_text("[" * 200_000 + "]" * 200_000, encoding="utf-8")
    rec = rg.release_check_record(1, False, p)
    assert rec["failed"] == [] and rec["checklist_error"].startswith("RecursionError"), rec
    doc = relcheck_red()
    doc["release_check"] = rec
    assert not ge.after_run_completed(doc)[0]

def test_the_release_check_stage_removes_an_old_checklist_and_stores_the_record():
    src = (GATE / "release_gate.py").read_text(encoding="utf-8")
    stage = src[src.index('with Phase("release_check", "release_check.py"):'):src.index('with Phase("addon-build-start"')]
    i_rm = stage.find("unlink(missing_ok=True)")
    i_run = stage.find('run([PY, "scripts/release_check.py"')
    i_rec = stage.find('extra["release_check"] = release_check_record(rc, to, rjson)')
    assert 0 <= i_rm < i_run < i_rec, (i_rm, i_run, i_rec)                  # never let an earlier run's checklist speak for this one


# ------------------------------------------------------------------------------------------------ the closed list matches release_check.py

spec = importlib.util.spec_from_file_location("release_check_anchor_relcheck", ROOT / "scripts" / "release_check.py")
rc = importlib.util.module_from_spec(spec)
assert spec.loader
spec.loader.exec_module(rc)


def _git(root: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(root), "-c", "user.email=t@t", "-c", "user.name=t", *args], check=True, capture_output=True)


def _known(name: str, detail: str) -> bool:
    doc = relcheck_red(failed=[(name, detail)] + ([] if name == TAG else [(TAG, TAG_NOT_YET)]))
    return ge.release_check_known(doc)[0]


def test_the_closed_list_matches_the_details_release_check_really_writes(tmp_path):
    root = tmp_path / "repo"
    inputs = ["frontend/src"]
    for rel, text in {"frontend/scripts/build-stamp-inputs.json": json.dumps({"paths": inputs}), "frontend/src/a.ts": "export const a = 1;\n",
                      "smplwise_vms/config.yaml": 'version: "2.72.0"\n'}.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(text.encode("utf-8"))
    www = root / "smplwise_vms" / "www"
    www.mkdir(parents=True)
    subprocess.run(["git", "init", "-q", str(root)], check=True)
    _git(root, "config", "core.autocrlf", "false")
    _git(root, "add", "-A")
    _git(root, "commit", "-qm", "v1")
    d = rc.inputs_digest(root, inputs)
    head = subprocess.run(["git", "-C", str(root), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    stamp = {"schema": 1, "version": "2.72.0", "inputs_sha256": d["digest"], "files": d["files"], "inputs": inputs, "source_commit": head}
    (www / "build-stamp.json").write_text(json.dumps(stamp), encoding="utf-8")
    assert rc.shipped_build_stamp(root, "2.72.0", released=True)["ok"]
    # stale: a frontend change committed after the rebuild (the 2.66 / 2.70 / 2.71 case)
    (root / "frontend" / "src" / "a.ts").write_text("export const a = 2;\n", encoding="utf-8")
    _git(root, "commit", "-qam", "a fix after the rebuild")
    r = rc.shipped_build_stamp(root, "2.72.0", released=True)
    assert not r["ok"] and _known(STAMP, r["detail"]), r
    # built for the previous version
    (www / "build-stamp.json").write_text(json.dumps({**stamp, "version": "2.71.0"}), encoding="utf-8")
    r = rc.shipped_build_stamp(root, "2.72.0", released=True)
    assert not r["ok"] and _known(STAMP, r["detail"]), r
    # missing: NOT on the list
    (www / "build-stamp.json").unlink()
    r = rc.shipped_build_stamp(root, "2.72.0", released=True)
    assert not r["ok"] and not _known(STAMP, r["detail"]), r
    # the service worker's shell cache of the previous version: on the list; a missing service worker: not
    (www / "arx-sw.js").write_text('const C="arx-shell-2.71.0";\n', encoding="utf-8")
    r = rc.shipped_bundle_version(root / "smplwise_vms", "2.72.0", released=True)
    assert not r["ok"] and _known(SHELL, r["detail"]), r
    (www / "arx-sw.js").unlink()
    r = rc.shipped_bundle_version(root / "smplwise_vms", "2.72.0", released=True)
    assert not r["ok"] and not _known(SHELL, r["detail"]), r


def test_the_closed_list_names_checks_release_check_really_has():
    src = (ROOT / "scripts" / "release_check.py").read_text(encoding="utf-8")
    for k in ge.RELCHECK_ANCHOR_NEUTRAL:
        assert f'check("{k["check"]}"' in src, k["check"]                  # a renamed check falls off the list (fail closed) - and this says so
    assert "not yet (created after the owner approves)" in src and 'c["name"] != "git tag for this version"' in src
    assert _known(TAG, TAG_NOT_YET) is False                               # the tag alone never explains exit 1


# ------------------------------------------------------------------------------------------------ the gate-2 summary says so

def test_the_gate2_summary_of_a_run_red_only_through_a_known_release_check_failure_gives_the_targeted_rerun(tmp_path):
    doc = relcheck_red(items=[{"category": "preview", "id": "x.spec.ts:3 [desktop] t", "status": "FAIL", "reason": "assert"}])
    rp = _write(tmp_path / "gate_release-2720-all_abc1234.json", doc)
    md = g2v.summary_md(doc, None, g2v.classify(doc, []), [], BR, rp, False)
    nxt = md[md.index("## Next step"):]
    assert f"release_gate2.sh {BR} --after {rp}" in nxt and "GATE-ANCHOR-RELCHECK" in nxt and STAMP in nxt, nxt
    assert "npm run build:addon" in nxt and "run the gate again" not in nxt
    other = relcheck_red(failed=[("migrations contiguous", "253 files"), (TAG, TAG_NOT_YET)])
    md = g2v.summary_md(other, None, g2v.classify(other, []), [], BR, rp, False)
    assert "fix it and run the gate again" in md[md.index("## Next step"):] and "--after" not in md[md.index("## Next step"):]
    tsc = relcheck_red(items=[{"category": "tsc", "id": "tsc --noEmit", "status": "FAIL", "reason": "rc=2"}])
    md = g2v.summary_md(tsc, None, g2v.classify(tsc, []), [], BR, rp, False)
    assert "fix it and run the gate again" in md[md.index("## Next step"):]


def test_the_gate2_summary_of_the_targeted_rerun_lists_what_its_anchor_tolerated(tmp_path, monkeypatch):
    r = _anchor(tmp_path, relcheck_red(), monkeypatch)
    rp = _write(tmp_path / "gate_release-2720-all_fff9999.json", relcheck_red(sha="fff9999"))
    _write(rp.with_name(rp.name[:-5] + ".anchor.json"), r)
    lines = g2v.side_records(rp)
    assert any("coverage anchor" in x and "OK" in x for x in lines), lines
    tol = [x for x in lines if "tolerated" in x]
    assert tol and STAMP in tol[0] and "abc1234" in tol[0], lines


# ------------------------------------------------------------------------------------------------ review F1: the rebuilt bundle is re-tested
# The way out of a first run red only through a stale bundle is "npm run build:addon, commit smplwise_vms/www*, run --after": the diff
# between the two runs is then the bundle alone. The backend tests that read the committed bundle saw the OLD one in the first run, so
# the targeted run must select them for a bundle-only diff (before this fix no mapping reached them: only test_third_party_notices.py
# ran, through gate_always_run.json).
BUNDLE_READERS = ("test_lovelace_card.py", "test_font_licences.py", "test_camera_viewfinder_policy.py", "test_tickets_public_prefix.py",
                  "test_third_party_notices.py")
WWW_ONLY = [("M", "smplwise_vms/www/index.html"), ("M", "smplwise_vms/www/arx-sw.js"), ("M", "smplwise_vms/www/build-stamp.json"),
            ("A", "smplwise_vms/www/assets/index-NEW12345.js"), ("D", "smplwise_vms/www/assets/index-OLD12345.js"),
            ("M", "smplwise_vms/www-public/index.html"), ("M", "smplwise_vms/www-resident/index.html")]


def _bundle_why(why: dict, name: str) -> bool:
    return "committed UI bundle" in why.get(name, "")


def test_a_bundle_only_change_selects_the_backend_tests_that_read_the_committed_bundle():
    res = st.select(ROOT, WWW_ONLY)
    assert not res["full"]["backend"], res["full"]                          # not by falling back to the full tier
    sel, why = res["backend"]["selected"], res["backend"]["why"]
    assert [n for n in BUNDLE_READERS if n not in sel] == [], why
    assert all(_bundle_why(why, n) for n in BUNDLE_READERS[:4]), {n: why.get(n) for n in BUNDLE_READERS}


def test_the_gate2_selection_of_a_bundle_only_diff_selects_them_too(monkeypatch):
    """release_gate2.sh --after: gate 2 hands the bundle paths to select_tests.select (they are not BUILD_ONLY)."""
    monkeypatch.setattr(g2s.st, "changed_files", lambda root, base, head="HEAD": list(WWW_ONLY))
    res = g2s.select_gate2(ROOT, "r1sha", "HEAD", after={"backend": [], "frontend": []}, costs=None, defer_heavy=False)
    assert not res["full"]["backend"], res["full"]
    assert [n for n in BUNDLE_READERS if n not in res["backend"]["selected"]] == [], res["backend"]["why"]


def test_an_installed_select_tests_without_the_bundle_mapping_makes_gate2_run_the_full_backend(monkeypatch):
    """Fail closed: gate 2 imports the INSTALLED select_tests (~/gate2/select_tests_v1.py, a non-strict engine file). One older than the
    bundle-reader mapping would leave the bundle readers out of a bundle-only diff; gate 2 (strict) runs the full backend instead."""
    old = types.ModuleType("select_tests_before_f1")
    old.__dict__.update({k: v for k, v in vars(st).items() if not k.startswith("BUNDLE_")})
    old.changed_files = lambda root, base, head="HEAD": list(WWW_ONLY)
    monkeypatch.setattr(g2s, "st", old)
    res = g2s.select_gate2(ROOT, "r1sha", "HEAD", after=None, costs=None, defer_heavy=False)
    assert res["full"]["backend"] and "no bundle-reader mapping" in res["full"]["backend"][0], res["full"]


def _tree(root: Path, tests: dict) -> Path:
    (root / "smplwise_vms" / "backend" / "smplwise").mkdir(parents=True)
    (root / "smplwise_vms" / "backend" / "smplwise" / "__init__.py").write_text("", encoding="utf-8")
    (root / "frontend" / "tests").mkdir(parents=True)
    (root / "smplwise_vms" / "backend" / "tests").mkdir(parents=True)
    for name, text in tests.items():
        (root / "smplwise_vms" / "backend" / "tests" / name).write_text(text, encoding="utf-8")
    return root


READERS_TEXT = {
    "test_new_public_reader.py": "W = Path(__file__).resolve().parents[2] / 'www-public' / 'assets'\n",
    "test_new_repo_reader.py": "WWW = REPO / 'smplwise_vms' / 'www' / 'fonts'\n",
    "test_new_check_reader.py": "by = rc.run_checks(ROOT)\n",
    "test_own_temp_bundle.py": "def test_x(tmp_path):\n    (tmp_path / 'smplwise_vms' / 'www').mkdir(parents=True)\n",
}


def test_a_new_test_that_reads_the_committed_bundle_is_picked_up_without_a_list_edit(tmp_path):
    root = _tree(tmp_path, READERS_TEXT)
    res = st.select(root, [("M", "smplwise_vms/www-resident/index.html")])
    sel, why = res["backend"]["selected"], res["backend"]["why"]
    assert {"test_new_public_reader.py", "test_new_repo_reader.py", "test_new_check_reader.py"} <= set(sel), why
    assert "test_own_temp_bundle.py" not in sel, why                       # a bundle of its own temp directory is not the shipped one


def test_a_change_outside_the_committed_bundles_does_not_select_the_bundle_readers(tmp_path):
    root = _tree(tmp_path, READERS_TEXT)
    for path in ("smplwise_vms/integration/smplwise_bridge/www/smplwise-card.js", "smplwise_vms/wwwroot.txt", "frontend/public/x.svg"):
        why = st.select(root, [("M", path)])["backend"]["why"]
        assert not any(_bundle_why(why, n) for n in why), (path, why)


def test_the_reasons_of_the_closed_list_say_which_tests_read_the_committed_bundle():
    """Review F1: the stamp / shell-cache reasons said no test depends on the committed bundle; backend tests do read it."""
    for k in ge.RELCHECK_ANCHOR_NEUTRAL[:2]:
        r = k["reason"]
        assert "no test" not in r.lower(), r
        assert "backend tests that read" in r and "smplwise_vms/www*" in r and "targeted run" in r, r
