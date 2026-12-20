"""GATE-ANCHOR-FILES-2740: the coverage anchor of a targeted --after re-run (TR-09) is judged by WHAT changed since it - the product
source files - and by its age; the commit count is only a loose backstop.

Before: three limits, any one of them refused the anchor: 20 commits, 36 h, 40 product source files (frontend/src,
smplwise_vms/backend/smplwise, custom_components). The 2.73 second run (`935d17395`: its first run's report 1 h old, 28 product files
changed, 49 commits behind - the train's after-part merged about 30 rows with 11 merge commits) was refused on the commit count alone
and ran the FULL tier: 194 min instead of a 12-26 min targeted run (docs/changes/GATE-SPEED-ANALYSIS-2720.md, proposal 1).
After: the 40-file and 36-hour limits are unchanged; the commit limit is 80 (GATE2_ANCHOR_MAX_COMMITS still overrides it - the
rollback lever). The product file count no longer folds a rename into one path: it counts a renamed file as removed + added, the way
the targeted selection sees it (select_tests.changed_files, --no-renames). A merge never hides a file: the count is a tree diff.
Fake data only: temp directories, fake reports, temp git repositories built with `git fast-import`; no runner, no Playwright.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
GATE = ROOT / "scripts" / "gate"
if str(GATE) not in sys.path:
    sys.path.insert(0, str(GATE))

import gate_entry as ge  # noqa: E402

BR = "release/2740-train"
NOW = dt.datetime(2026, 12, 20, 12, 0, tzinfo=dt.timezone.utc)
NOW_S = NOW.strftime("%Y-%m-%dT%H:%M:%S+0000")


# ------------------------------------------------------------------------------------------------ helpers

def _write(p: Path, doc) -> Path:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(doc), encoding="utf-8")
    return p


def red_full(sha: str, hours_ago: float = 1.0) -> dict:
    """The shape of a train's first run: a completed FULL tier-L run, red on a few test failures (what its targeted re-run
    re-selects). As the --after report it is its own anchor (the normal full-red -> fix -> --after flow)."""
    fin = (NOW - dt.timedelta(hours=hours_ago)).strftime("%Y-%m-%dT%H:%M:%S+0000")
    return {"branch": BR, "sha": sha, "tier": "L", "verdict": "fail", "finished": fin,
            "counts": {"backend": {"pass": 52000, "fail": 1, "flaky": 0, "known": 0, "skipped": 0},
                       "preview": {"pass": 32000, "fail": 2, "flaky": 0, "known": 0, "skipped": 0}},
            "items": [{"category": "preview", "id": "evidence-studio-views.spec.ts:12 [desktop] views", "status": "FAIL", "reason": "assert"},
                      {"category": "backend", "id": "tests/test_x.py::test_y", "status": "FAIL", "reason": "assert"}]}


def make_repo(tmp: Path, commits: list[dict]) -> tuple[Path, list[str]]:
    """A temp git repository built in ONE `git fast-import` (80+ commits stay fast on Windows too). One commit per entry:
    {"files": {path: text, or None to delete}, "parent": index (default: the previous entry), "merge": index (a second parent)}.
    fast-import does not merge trees: a merge entry lists the side's files itself, as the tree of a real merge holds them.
    Returns (repo, [full sha of every entry])."""
    repo = tmp / "repo"
    subprocess.run(["git", "init", "-q", str(repo)], check=True, capture_output=True)
    for k, v in (("core.autocrlf", "false"), ("diff.renames", "true")):     # diff.renames: git's porcelain default, pinned here
        subprocess.run(["git", "-C", str(repo), "config", k, v], check=True, capture_output=True)
    out = bytearray()
    for n, c in enumerate(commits, 1):
        msg = f"c{n}".encode()
        out += b"commit refs/heads/main\nmark :%d\ncommitter t <t@example.invalid> %d +0000\ndata %d\n%s\n" % (n, 1766200000 + 60 * n, len(msg), msg)
        parent = c.get("parent", n - 2)            # entry index; the first entry has none
        if n > 1 and parent is not None and parent >= 0:
            out += b"from :%d\n" % (parent + 1)
        if c.get("merge") is not None:
            out += b"merge :%d\n" % (c["merge"] + 1)
        for path, text in (c.get("files") or {}).items():
            if text is None:
                out += b"D %s\n" % path.encode()
            else:
                data = text.encode()
                out += b"M 100644 inline %s\ndata %d\n%s\n" % (path.encode(), len(data), data)
        out += b"\n"
    marks = tmp / "marks.txt"
    subprocess.run(["git", "-C", str(repo), "fast-import", "--quiet", f"--export-marks={marks}"], input=bytes(out), check=True,
                   capture_output=True)
    m = dict(line.split() for line in marks.read_text(encoding="utf-8").splitlines() if line.strip())
    return repo, [m[f":{n}"] for n in range(1, len(commits) + 1)]


def chain(n_commits: int, product_files: int, base_files: dict | None = None) -> list[dict]:
    """The anchor commit (entry 0) and `n_commits` commits after it: the first `product_files` of them each add one product source
    file (spread over the three product paths), the rest change a document only (not a product path)."""
    roots = ("frontend/src/feature", "smplwise_vms/backend/smplwise/services", "custom_components/smplwise")
    out = [{"files": base_files or {"frontend/src/base.ts": "export const base = 0;\n", "README.md": "base\n"}}]
    for i in range(n_commits):
        if i < product_files:
            root = roots[i % 3]
            ext = "ts" if root.startswith("frontend") else "py"
            out.append({"files": {f"{root}/f{i}.{ext}": f"v{i} = {i}\n"}})
        else:
            out.append({"files": {"docs/changes/NOTE.md": f"note {i}\n"}})
    return out


def run_anchor(tmp: Path, repo: Path, anchor_sha: str, head: str, hours_ago: float = 1.0, env_extra: dict | None = None):
    """`gate_entry.py anchor` as release_gate2.sh calls it - the real CLI, the real git, the DEFAULT limits (every GATE2_ANCHOR_*
    variable removed from the environment unless `env_extra` sets it). The first run's red full report is both the --after report
    and the only report in --results. Returns (exit code, the anchor record)."""
    case = tmp / f"case_{anchor_sha[:7]}_{hours_ago:g}_{len(env_extra or {})}"
    doc = red_full(anchor_sha, hours_ago)
    _write(case / "results" / f"gate_release-2740-train_{anchor_sha[:9]}.json", doc)
    after = _write(case / "after.json", doc)
    rec = case / "anchor.json"
    env = {k: v for k, v in os.environ.items() if not k.startswith("GATE2_ANCHOR_")}
    env.update(env_extra or {})
    p = subprocess.run([sys.executable, str(GATE / "gate_entry.py"), "anchor", "--results", str(case / "results"), "--repo", str(repo),
                        "--head", head, "--branch", BR, "--after", str(after), "--now", NOW_S, "--quarantine", str(case / "noq.json"),
                        "--json", str(rec)], capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, timeout=120)
    assert rec.exists(), (p.returncode, p.stdout[-2000:], p.stderr[-2000:])
    return p.returncode, json.loads(rec.read_text(encoding="utf-8"))


# ------------------------------------------------------------------------------------------------ the 2.73 second run: now targeted

def test_the_2730_second_run_shape_has_an_anchor_49_commits_28_product_files_1_hour(tmp_path):
    repo, shas = make_repo(tmp_path, chain(49, 28))
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1], hours_ago=1.0)
    assert rc == 0 and r["ok"] and not r.get("accepted"), r            # before: refused, "49 commits behind (limit 20)" -> FULL tier
    a = r["anchor"]
    assert a["sha"] == shas[0] and a["commits"] == 49 and a["product_files"] == 28 and a["age_h"] == 1.0, a
    assert r["select_base"] == shas[0], r                               # the targeted run diffs from the anchor = the --after report
    assert "49 commit(s)" in r["why"] and "28 product source file(s)" in r["why"], r["why"]


def test_the_default_limits_are_80_commits_36_hours_40_product_files(tmp_path):
    repo, shas = make_repo(tmp_path, chain(1, 1))
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1])
    assert rc == 0 and r["limits"] == {"max_commits": 80, "max_hours": 36.0, "max_product_files": 40}, r
    env = {k: v for k, v in os.environ.items() if not k.startswith("GATE2_ANCHOR_")}
    p = subprocess.run([sys.executable, "-c", "import gate_entry as g; print(g.ANCHOR_MAX_COMMITS, g.ANCHOR_MAX_HOURS, g.ANCHOR_MAX_PRODUCT_FILES)"],
                       cwd=str(GATE), capture_output=True, text=True, env=env, timeout=60)
    assert p.returncode == 0 and p.stdout.split() == ["80", "36.0", "40"], (p.stdout, p.stderr[-1000:])


# ------------------------------------------------------------------------------------------------ the commit limit: a loose backstop

def test_80_commits_behind_with_no_product_change_is_an_anchor_81_is_not(tmp_path):
    repo, shas = make_repo(tmp_path, chain(81, 0))
    rc, r = run_anchor(tmp_path, repo, shas[1], shas[-1])               # 80 commits behind
    assert rc == 0 and r["ok"] and r["anchor"]["commits"] == 80 and r["anchor"]["product_files"] == 0, r
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1])               # 81 commits behind
    assert rc == 1 and not r["ok"], r
    assert "81 commits behind (limit 80)" in r["why"] and r["rejected"][0]["problems"] == ["81 commits behind (limit 80)"], r


def test_the_environment_still_sets_the_commit_limit_the_rollback_lever(tmp_path):
    repo, shas = make_repo(tmp_path, chain(49, 28))
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1], env_extra={"GATE2_ANCHOR_MAX_COMMITS": "20"})
    assert rc == 1 and not r["ok"] and "49 commits behind (limit 20)" in r["why"] and r["limits"]["max_commits"] == 20, r


# ------------------------------------------------------------------------------------------------ the product-file limit: unchanged (40)

def test_40_product_files_changed_is_an_anchor_41_is_not(tmp_path):
    many = {f"frontend/src/wide/w{i}.ts": f"export const w{i} = {i};\n" for i in range(40)}
    repo, shas = make_repo(tmp_path, [{"files": {"README.md": "base\n"}}, {"files": {"smplwise_vms/backend/smplwise/one.py": "x = 1\n"}},
                                      {"files": many}])
    rc, r = run_anchor(tmp_path, repo, shas[1], shas[-1])               # 1 commit, 40 product files
    assert rc == 0 and r["ok"] and r["anchor"]["product_files"] == 40, r
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1])               # 2 commits, 41 product files
    assert rc == 1 and not r["ok"], r
    assert "41 product source files changed since (limit 40)" in r["why"], r["why"]
    assert r["rejected"][0]["commits"] == 2 and r["rejected"][0]["problems"] == ["41 product source files changed since (limit 40)"], r


def test_files_outside_the_product_paths_do_not_count(tmp_path):
    other = {f"frontend/tests/s{i}.spec.ts": "t\n" for i in range(30)} | {f"scripts/s{i}.py": "s\n" for i in range(30)}
    repo, shas = make_repo(tmp_path, [{"files": {"README.md": "base\n"}}, {"files": other}])
    rel = ge.git_relation(repo, shas[0], shas[-1])
    assert rel == {"ancestor": True, "commits": 1, "product_files": 0}, rel


def test_a_renamed_product_file_counts_as_removed_plus_added_as_the_targeted_selection_sees_it(tmp_path):
    body = "export const value = 1;\n" * 8
    repo, shas = make_repo(tmp_path, [{"files": {"frontend/src/old_name.ts": body, "frontend/src/gone.ts": "g\n"}},
                                      {"files": {"frontend/src/old_name.ts": None, "frontend/src/new_name.ts": body}},
                                      {"files": {"frontend/src/gone.ts": None}}])
    rel = ge.git_relation(repo, shas[0], shas[1])
    assert rel["product_files"] == 2, rel                               # before: 1 (git's rename detection folded the two paths)
    assert ge.git_relation(repo, shas[0], shas[2])["product_files"] == 3     # a deleted file counts as well


def test_a_merge_does_not_hide_a_file_from_the_count(tmp_path):
    # anchor A; trunk M1 changes main.ts; side S (from A) changes side.ts; merge commit M (parents M1 + S) holds both
    repo, shas = make_repo(tmp_path, [{"files": {"frontend/src/a.ts": "a\n"}},
                                      {"files": {"frontend/src/main.ts": "m\n"}},
                                      {"files": {"frontend/src/side.ts": "s\n"}, "parent": 0},
                                      {"files": {"frontend/src/side.ts": "s\n"}, "parent": 1, "merge": 2}])
    rel = ge.git_relation(repo, shas[0], shas[3])
    assert rel == {"ancestor": True, "commits": 3, "product_files": 2}, rel
    assert ge.git_relation(repo, shas[2], shas[3])["ancestor"] is True       # the side commit is an ancestor of the merge too


# ------------------------------------------------------------------------------------------------ the age limit: unchanged (36 h)

def test_an_anchor_36_hours_old_qualifies_and_one_older_than_36_hours_does_not(tmp_path):
    repo, shas = make_repo(tmp_path, chain(3, 3))
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1], hours_ago=36.0)
    assert rc == 0 and r["ok"] and r["anchor"]["age_h"] == 36.0, r
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1], hours_ago=36.5)
    assert rc == 1 and not r["ok"], r
    assert "36 h" in r["why"] and "none qualifying finished in that time" in r["why"], r["why"]


def test_a_large_train_within_the_file_limit_but_older_than_36_hours_still_runs_the_full_tier(tmp_path):
    repo, shas = make_repo(tmp_path, chain(49, 28))
    rc, r = run_anchor(tmp_path, repo, shas[0], shas[-1], hours_ago=40.0)
    assert rc == 1 and not r["ok"] and "36 h" in r["why"], r


# ------------------------------------------------------------------------------------------------ the help texts name the same limits

def test_the_help_texts_name_the_limits_of_the_code():
    sh = (GATE / "release_gate2.sh").read_text(encoding="utf-8")
    assert re.search(r"GATE2_ANCHOR_MAX_COMMITS \(80\) commits / GATE2_ANCHOR_MAX_HOURS \(36\) h /", sh), "release_gate2.sh --help"
    assert "GATE2_ANCHOR_MAX_PRODUCT_FILES (40) product files" in sh
    doc = ge.__doc__ or ""
    assert "[--max-commits 80] [--max-hours 36]" in doc and "[--max-product-files 40]" in doc, "gate_entry.py CLI line"
    assert "GATE-ANCHOR-FILES-2740" in doc, "the module doc states the rule"
