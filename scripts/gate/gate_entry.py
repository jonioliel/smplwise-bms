#!/usr/bin/env python3
"""The single release-gate entry point's decision logic (GATE-FAST-2291, item 2). Runs no test.

gate_release.sh <branch> is the ONE command for a release gate. It asks this module two things:

  1. is the fast (change-based) gate ENABLED?   Default OFF. Owner answer 2A: it is switched on by the lead only after the Friday
     30.10 full run ended green or with explained failures: `touch ~/.gate_fast_enabled` (or GATE_FAST_FLAG=<file>). Without the flag
     the entry runs the FULL tier (the v2 schedule), exactly as before.
  2. when it is enabled, what does the newest full nightly on main allow?  THE RULE (printed by `rule`):

       nightly GREEN (verdict pass, <= 36 h old, backend ran)                       -> SELECT: change-based gate
       nightly RED, every failing test is quarantined (ticket + owner + reason + expiry <= 7 d, gate2_quarantine.json)
                                                                                    -> SELECT, the explained failures are listed
       nightly RED with any failure that is not quarantined, or an engine-level failure -> FULL tier, the failing tests are named
       nightly with ANY hard (non-test) failure - count drop, requirements, tsc, build, release_check, addon build, visual-run,
       lint, ... - or a partial nightly (--no-dev / --frontend-only)                   -> FULL tier (FIX-GATE3-2571)
       nightly STALE (> 36 h) or MISSING                                           -> FULL tier
       --full on the command line                                                   -> FULL tier
     Selection never skips the always-run core (docs/release/GATE_V2.md); the nightly stays the safety net for everything else.

CLI (all print JSON, except rule):
  gate_entry.py enabled [--flag FILE]                 rc 0 enabled / 1 not
  gate_entry.py decide  --results DIR [--quarantine FILE] [--max-age-h 36] [--now ISO] [--lint [--root CHECKOUT]]
  gate_entry.py tagcheck --results DIR [--days 7]     rc 0 when a FULL green nightly on main is <= N days old (plan rule 3A for tagging)
  gate_entry.py rule
  gate_entry.py lint [--root CHECKOUT] [--json OUT]    the backend static check (lint_backend.py); rc 1 when it blocks, else 0
  gate_entry.py anchor --results DIR --repo DIR --head REF --branch B --after REPORT [--max-commits 80] [--max-hours 36]
                       [--max-product-files 40] [--accept REASON] [--json OUT] [--now ISO]
                                                       rc 0 when a targeted --after run has a coverage anchor (TR-09), 1 when not
  gate_entry.py fallback --results DIR --kind no_anchor|same_sha|nightly_unhealthy --after REPORT [--why TEXT | --anchor-json FILE]
                                                       one line of JSON: the note of a targeted run that became a FULL one

Backend lint lane (CR-BE-GATES-2436; BLOCKING since CR-PYFLAKES-ENFORCE-2442): the backend static check (ruff, the pyflakes rule set F
over the package smplwise/). A finding in a tree that carries the `# ruff-lane: blocking` marker (smplwise_vms/backend/pyproject.toml)
blocks; a tree without the marker is only reported; a missing ruff or a missing lint_backend.py next to this file prints NOT_RUN and
never blocks. GATE_BACKEND_LINT=0 switches the lane off, =warn keeps the report and never blocks.
GATE-TRUST-2540 (TR-05): the release gate runs the lane as `gate_entry.py lint --root <its own worktree>` in release_gate2.sh, right
after it checked out the branch under test (an --after run too, which skipped the lane before). `decide` no longer lints by default:
it runs before any worktree exists, so it linted whatever ~/smplwisebms had checked out. `decide --lint` keeps the old behaviour for a
manual call (summary on STDERR, exit LINT_BLOCK_RC = 3 when it blocks); the tree is --root / GATE_LINT_ROOT, else the checkout this
script sits in, else ~/smplwisebms, and every summary names the tree it linted.

Coverage anchor of a targeted re-run (GATE-TRUST-2540, TR-09): `release_gate2.sh --after <red report>` runs only the failed tests' files,
what the diff since that report touches, and the core. The rest of the suite is covered only by an earlier FULL run. `anchor` looks
for one behind the head: a FULL tier-L report (gate_*.json in --results, or a nightly in --results/nightly) whose sha is an ancestor of
the head, at most --max-commits commits and --max-hours hours behind it, with at most --max-product-files product source files
(frontend/src, smplwise_vms/backend/smplwise, custom_components) changed since. It qualifies when it is
  * a nightly judged green (or red only through quarantined tests), or
  * a release-gate FULL run that completed (the backend ran, no engine-level failure, no count-drop failure) and is either green or
    the --after report ITSELF (its failures are exactly what the targeted run re-selects). FIX-GATE-2570 (lead 28.11): before, any
    red full run of the same branch qualified, and its failures were re-run only if they also failed in the --after report.
    FIX-GATE-2570 (CD2-01): a run with a PROCESS-LEVEL failure (a crashed / timed-out backend shard, a Playwright process with no
    report / a timeout / zero tests, a fixture group that never started, a crashed pool job) did not run that process's tests. It
    qualifies only when it IS the --after report and every such item names the files its process owned (`files`, written by the
    engine since 2.57): those files are then re-selected whole by the targeted run. Otherwise it is no anchor.
The --after report's own sha must be an ancestor of the head as well. GATE-ENGINE-2580 (CD5-01): and the --after report must have
completed its OWN run (after_run_completed: no `gate` / `baseline` / `requirements` FAIL - "stopped at once", "budget exhausted",
"terminated" -, not a partial run, the backend ran in a full run, every process-level failure names its files); else nothing anchors
it. When the anchor is ANOTHER report, the record carries "select_base" = the anchor's sha and release_gate2.sh selects by the diff
from there (plus the --after report's failures), never from the --after report's sha. No anchor -> rc 1, and release_gate2.sh runs the FULL tier
instead, with the reason printed and stored in gate_<b>_<sha>.anchor.json (gate2_verdict.py puts it into the gate-2 summary).
--accept "<reason>" (release_gate2.sh --accept-no-anchor) keeps the targeted run, with the reason on record.

The limits (GATE-ANCHOR-FILES-2740): what decides is WHAT changed since the anchor - at most 40 product source files - and its AGE -
at most 36 h. The commit count is only a loose backstop, 80 (it was 20): a train's after-part merges about 30 rows, so the 2.73 second
run was 49 commits behind with 28 product files and ran the FULL tier (194 min) on the commit count alone. The targeted selection
follows the changed files (the tree diff base...head), so the file count measures what it re-tests; a merge hides no file from a tree
diff. The backstop stays because the 40-file count sees only the three product paths: a change made of many commits outside them
(tests, scripts, the committed bundles) is bounded by nothing else. The product files are counted with --no-renames, as the selection
sees them (a rename = a removed and an added path). GATE2_ANCHOR_MAX_COMMITS / _MAX_HOURS / _MAX_PRODUCT_FILES override the limits.

Known release_check failures (GATE-ANCHOR-RELCHECK): a failed release_check leaves the count-drop row `baseline: release_check` (0
passed vs 1), and every `baseline` FAIL made a run "incomplete" - so a full run red only because the committed UI bundle was not
rebuilt (2.66, 2.70, 2.71) could not anchor its targeted re-run. That ONE row no longer counts as incomplete when the engine's own
release_check record (`release_check` in the report, written since this change) shows exit 1, a finished checklist, and EVERY failed
check on the closed list RELCHECK_ANCHOR_NEUTRAL (matched by name and by the shape of its detail), at least one of them not the tag
check. release_check is a static check of the committed tree (seconds) and runs again in every targeted run, so the re-run's own
verdict still needs it green. The gate's Playwright runs test the dist the gate builds itself; the backend tests that READ the
committed bundle (select_tests.BUNDLE_READERS / BUNDLE_READ_RE) read the old one in the first run, and they run again in the targeted
run: the rebuild that fixes these checks changes smplwise_vms/www*, and any such change selects them (review F1). The exemption holds
for the --after report too, a full run or a selection run (after_run_completed); a selection --after report is then anchored by
another green full run within the limits (review F2). Anything else - another failed
check, an unreadable checklist, a timeout or crash, a report of an older engine, tsc / build / count drops / engine-level failures -
keeps the rule above. The anchor record lists every tolerated case with its reason (`tolerated`, and in its `why`). The nightly rule
(`decide`, `judge_nightly`) is unchanged: there a release_check failure is still a hard failure.

A chain of targeted runs (GATE-ANCHOR-CHAIN-2760): full red -> targeted --after it, green -> targeted --after the GREEN one found no anchor
(21.12: three hours of a FULL run), because a red full run anchored only the run --after itself. It now also anchors a later targeted run
when the --after report leads back to it one targeted run at a time (chain_walk: the anchor record of each run names the report it
followed; the same branch, each run completed, each an ancestor of the head) and every failure of the full run was re-run and PASSED in
one of them (chain_covers). The evidence is the engine's record `after_recheck`; for a report of an older engine it is the selection
record (the failed file selected whole, nothing of it failed). The selection base is the FULL run's sha, so no change goes untested. A
missing or ambiguous record, a failure that was not re-run or did not pass, a run that was cut off, another branch: no anchor, the FULL
tier, and the reason is in `rejected` and `why`. The limits are unchanged and count from the full run.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gate2_verdict as g2v          # noqa: E402  (quarantine loader + matcher, one implementation)
import gate_budget as gb             # noqa: E402  (mode_of)

TEST_CATS = g2v.TEST_CATS
DEFAULT_FLAG = os.environ.get("GATE_FAST_FLAG") or str(Path.home() / ".gate_fast_enabled")
RULE_TEXT = __doc__.split("THE RULE (printed by `rule`):")[1].split("Selection never skips")[0].rstrip()


def parse_ts(s: str | None) -> dt.datetime | None:
    if not s:
        return None
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%S"):
        try:
            d = dt.datetime.strptime(s, fmt)
            return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)
        except ValueError:
            continue
    return None


def fast_enabled(flag: str | None = None) -> bool:
    return Path(flag or DEFAULT_FLAG).exists()


def nightly_reports(results: Path) -> list[tuple[dt.datetime, dict, str]]:
    """[(finished, doc, filename)] of nightly/gate_main_*.json, newest first. 'finished' falls back to the file mtime."""
    nd = Path(results) / "nightly"
    out = []
    for p in nd.glob("gate_main_*.json") if nd.is_dir() else []:
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if not isinstance(d, dict):
            continue
        fin = parse_ts(d.get("finished")) or dt.datetime.fromtimestamp(p.stat().st_mtime, dt.timezone.utc)
        out.append((fin, d, p.name))
    return sorted(out, key=lambda t: t[0], reverse=True)


def skipped_categories(doc: dict) -> list[str]:
    """FIX-GATE3-2571 (CD3-08): the test categories a partial run left out on purpose (the engine's GATE_SKIP_BACKEND / GATE_SKIP_DEV,
    nightly_tests.sh --frontend-only / --no-dev), as the engine writes them into the report (`skipped_categories`, since 2.57).
    Such a run is not FULL: it is no tag nightly, no selection nightly and no coverage anchor."""
    v = doc.get("skipped_categories")
    return sorted(str(x) for x in v) if isinstance(v, list) else []


def judge_nightly(doc: dict, finished: dt.datetime, now: dt.datetime, entries: list[dict], max_age_h: float = 36.0) -> dict:
    """{"state": green|explained|red|stale|broken, "ok": bool, "failing": [...], "explained": [...], "why": str}. ok = selection allowed.
    FIX-GATE3-2571 (CD3-03): every FAIL whose category is not a test category (gate, baseline, requirements, tsc, build, release_check,
    addon_build, fe_static, visual-run, lint, ...) is a hard failure: it can never be "explained" by a quarantined test.
    FIX-GATE3-2571 (CD3-08, CD4-02): a partial nightly (skipped_categories) is broken, never green or explained.
    FIX-GATE3-2571 (CD4-03): a process-level failure (a shard / Playwright process that did not run) is hard, even when quarantined.
    FIX-GATE3-2571 (CD4-08): a nightly whose selection audit counted missed reds (`selection_audit.missed`) is broken."""
    age = (now - finished).total_seconds() / 3600
    c = doc.get("counts", {})
    ran_be = (c.get("backend") or {}).get("pass", 0)
    items = doc.get("items", [])
    hard = [i for i in items if i.get("category") not in TEST_CATS and i.get("status") == "FAIL"]
    # FIX-GATE3-2571 (CD4-03): a whole shard / Playwright process that did not run is hard too, whatever the quarantine says
    hard += process_failures(doc)
    # FIX-GATE3-2571 (CD4-08): the selection audit found nightly reds a selection run dropped (or could not attribute)
    audit = doc.get("selection_audit") if isinstance(doc.get("selection_audit"), dict) else {}
    if audit.get("missed"):
        hard.append({"category": "selection_audit", "id": f"{audit['missed']} nightly red(s) a selection run dropped or could not "
                     f"attribute ({audit.get('file', 'selection audit')})", "status": "FAIL"})
    fails = [i for i in items if i.get("status") == "FAIL" and i.get("category") in TEST_CATS]
    partial = skipped_categories(doc)
    q = [(i, g2v.quarantined(i, entries)) for i in fails]
    real = [i for i, e in q if not e]
    expl = [i for i, e in q if e]
    base = {"age_h": round(age, 1), "sha": doc.get("sha"), "verdict": doc.get("verdict")}
    if age > max_age_h:
        return {**base, "state": "stale", "ok": False, "failing": [], "explained": [], "why": f"newest nightly is {age:.0f} h old (limit {max_age_h:.0f} h)"}
    if ran_be <= 0 or hard or partial:
        why = ("the nightly did not run the backend" if ran_be <= 0
               else f"a partial nightly (categories not run: {', '.join(partial)})" if partial
               else f"the nightly has {len(hard)} hard (non-test) failure(s), e.g. {hard[0].get('category')}: {str(hard[0].get('id'))[:80]}")
        return {**base, "state": "broken", "ok": False, "failing": [f"[{i.get('category')}] {str(i.get('id'))[:140]}" for i in hard][:20],
                "explained": [], "why": why}
    if doc.get("verdict") == "pass" and not real:
        return {**base, "state": "green", "ok": True, "failing": [], "explained": [i["id"][:150] for i in expl], "why": "nightly green"}
    if not real and (expl or doc.get("verdict") == "pass"):
        return {**base, "state": "explained", "ok": True, "failing": [], "explained": [i["id"][:150] for i in expl],
                "why": f"nightly red only through {len(expl)} quarantined test(s) (ticket + expiry)"}
    return {**base, "state": "red", "ok": False, "failing": [i["id"][:150] for i in real][:20], "explained": [i["id"][:150] for i in expl],
            "why": f"nightly red: {len(real)} failure(s) that are not quarantined" if real else "nightly red with no failing item listed"}


def decide(results: Path, quarantine: Path | None = None, now: dt.datetime | None = None, max_age_h: float = 36.0,
           flag: str | None = None, full_requested: bool = False) -> dict:
    now = now or dt.datetime.now(dt.timezone.utc)
    if full_requested:
        return {"mode": "full", "state": "requested", "why": "--full requested"}
    if not fast_enabled(flag):
        return {"mode": "full", "state": "fast-gate-off",
                "why": "the fast gate is not enabled (no flag file): owner answer 2A, enabled by the lead after the Friday 30.10 full run"}
    reps = nightly_reports(results)
    if not reps:
        return {"mode": "full", "state": "missing", "why": f"no nightly report in {Path(results) / 'nightly'}"}
    entries, probs = g2v.load_quarantine(quarantine or HERE / "gate2_quarantine.json", now.date())
    fin, doc, name = reps[0]
    j = judge_nightly(doc, fin, now, entries, max_age_h)
    j["report"] = name
    j["mode"] = "select" if j["ok"] else "full"
    if probs:
        j["quarantine_problems"] = probs
    return j


def tag_ok(results: Path, days: float = 7.0, now: dt.datetime | None = None) -> dict:
    """Plan rule 3A: tag a release only when a FULL (unselected) green nightly run on main is at most `days` old."""
    now = now or dt.datetime.now(dt.timezone.utc)
    for fin, doc, name in nightly_reports(results):
        age_d = (now - fin).total_seconds() / 86400
        if doc.get("verdict") == "pass" and gb.mode_of(doc) == "full" and not skipped_categories(doc) and age_d <= days:
            return {"ok": True, "report": name, "sha": doc.get("sha"), "age_days": round(age_d, 1)}
    return {"ok": False, "why": f"no full green nightly on main within {days:g} days"}


LINT_BLOCK_RC = 3   # `decide` exit code when the backend lint lane blocks (gate_release.sh stops on it)


def backend_lint_lane(stream=None, root=None, json_out=None) -> tuple[str, bool]:
    """Run the backend lint lane on `root` (default: lint_backend.default_root()) and print its summary to `stream` (stderr). Never
    raises. Returns (the text printed, blocked): blocked is True only for a finding in a tree that carries the blocking marker
    (lint_backend.blocks); a lane that could not run is NOT_RUN and does not block. `json_out` gets the result as JSON (the record
    release_gate2.sh keeps next to the gate report: gate_<b>_<sha>.lint.json)."""
    stream = stream if stream is not None else sys.stderr
    knob = os.environ.get("GATE_BACKEND_LINT", "1")
    if knob == "0":
        write_json(json_out, {"state": "OFF", "why": "GATE_BACKEND_LINT=0", "root": str(root or ""), "blocked": False})
        return "", False
    blocked = False
    try:
        import lint_backend as lb
        res = lb.run(Path(root) if root else lb.default_root())
        txt, blocked = lb.text(res), lb.blocks(res) and knob != "warn"
        res = {**res, "blocked": blocked, "knob": knob}
    except Exception as exc:  # noqa: BLE001  (a lane problem must never touch the gate decision)
        txt = f"backend lint (ruff F): NOT_RUN - {exc.__class__.__name__}: {str(exc)[:200]} (not blocking: the lint did not run)"
        res = {"state": "NOT_RUN", "why": txt, "root": str(root or ""), "blocked": False}
    write_json(json_out, res)
    print(txt, file=stream)
    return txt, blocked


def write_json(path, doc) -> None:
    if not path:
        return
    try:
        Path(path).write_text(json.dumps(doc, indent=1, ensure_ascii=False), encoding="utf-8")
    except OSError as exc:
        print(f"gate_entry: could not write {path}: {exc}", file=sys.stderr)


# ---------------------------------------------------------------- coverage anchor of a targeted --after run (GATE-TRUST-2540, TR-09)
# GATE-ANCHOR-FILES-2740: the product files and the age decide; the commit count is a loose backstop (80, was 20 - rule in the module doc)
ANCHOR_MAX_COMMITS = int(os.environ.get("GATE2_ANCHOR_MAX_COMMITS", "80"))
ANCHOR_MAX_HOURS = float(os.environ.get("GATE2_ANCHOR_MAX_HOURS", "36"))
ANCHOR_MAX_PRODUCT_FILES = int(os.environ.get("GATE2_ANCHOR_MAX_PRODUCT_FILES", "40"))
PRODUCT_PATHS = ("frontend/src", "smplwise_vms/backend/smplwise", "custom_components")
# side files next to the reports that are not a run of their own. NOT skipped: the kept copies of real runs - `.pre-gate2.json` (an
# earlier run of the same sha, renamed when the sha is gated again) and `.gate2-first.json` (the full first run of a gate whose failures
# were all quarantined; the re-run then wrote a selection report under the plain name): either can be the anchor.
REPORT_SKIP = (".checkpoint", ".selection", ".engine", ".anchor", ".lint", ".early", "quarantine", "gate_status")


def _git(repo: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True, encoding="utf-8", errors="replace",
                          timeout=60, check=False)


def git_relation(repo: Path, sha: str, head: str) -> dict:
    """{"ancestor": bool, "commits": int|None, "product_files": int|None} of `sha` relative to `head` in `repo`."""
    none = {"ancestor": False, "commits": None, "product_files": None}
    if not sha:
        return none
    try:
        if _git(repo, "merge-base", "--is-ancestor", sha, head).returncode != 0:
            return none
        n = _git(repo, "rev-list", "--count", f"{sha}..{head}")
        # GATE-ANCHOR-FILES-2740: --no-renames - a rename counts as the removed and the added path, as select_tests.changed_files sees it
        d = _git(repo, "diff", "--name-only", "--no-renames", sha, head, "--", *PRODUCT_PATHS)
    except (OSError, subprocess.SubprocessError):
        return none
    return {"ancestor": True, "commits": int(n.stdout.strip()) if n.returncode == 0 and n.stdout.strip().isdigit() else None,
            "product_files": len([x for x in d.stdout.splitlines() if x.strip()]) if d.returncode == 0 else None}


def run_reports(results: Path) -> list[tuple[dt.datetime, dict, str, str]]:
    """[(finished, doc, file name, kind)] of every run report under `results` (kind "gate") and `results`/nightly (kind "nightly"),
    newest first. Side files (.selection, .engine, .anchor, .lint, checkpoints, copies) are skipped."""
    out = []
    for kind, d in (("gate", Path(results)), ("nightly", Path(results) / "nightly")):
        for p in d.glob("gate_*.json") if d.is_dir() else []:
            if any(m in p.name for m in REPORT_SKIP):
                continue
            try:
                doc = json.loads(p.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if not isinstance(doc, dict) or "verdict" not in doc or not doc.get("sha"):
                continue
            fin = parse_ts(doc.get("finished")) or dt.datetime.fromtimestamp(p.stat().st_mtime, dt.timezone.utc)
            out.append((fin, doc, p.name, kind))
    return sorted(out, key=lambda t: t[0], reverse=True)


_TEST_ID = re.compile(r"^(tests/test_[^:]+\.py|[\w.-]+\.spec\.ts)")


def process_failures(doc: dict) -> list[dict]:
    """FIX-GATE-2570 (CD2-01): the FAIL items of a test category that name no test (`shard 3`, `preview_desktop_c2: timeout`,
    `fixture g: seed`, `vite preview`, a crashed job): a process whose tests did not (all) run. Visual cases are tests."""
    out = []
    for i in doc.get("items", []):
        if i.get("status") != "FAIL" or i.get("category") not in TEST_CATS or i.get("category") == "visual":
            continue
        if not _TEST_ID.match(str(i.get("id", ""))):
            out.append(i)
    return out


# GATE-ANCHOR-RELCHECK: the CLOSED list of release_check failures that do not stop a run from anchoring its targeted re-run: each is
# fixed by a rebuild of the committed bundle or a later release step, and the targeted run checks it again. Exact check names of
# scripts/release_check.py, each with the shape its detail must have (re.match: anchored at the start) and the reason it is tolerated.
# A new entry is an engine change with a security review (it widens what a gate result is trusted for). Order is the report order.
RELCHECK_TAG_CHECK = "git tag for this version"
_V = r"\d+\.\d+\.\d+"
RELCHECK_ANCHOR_NEUTRAL: tuple[dict, ...] = (
    {"check": "shipped UI bundle built from these sources (www/build-stamp.json)",
     "detail": rf"the frontend sources differ from the ones www was built from \(|www/build-stamp\.json says version {_V}, config\.yaml says {_V}:",
     "reason": "stale UI build stamp: the committed bundle (smplwise_vms/www*) was built from older frontend sources or for the "
               "previous version. The gate's Playwright runs test the dist the gate builds from the tree under test, not the committed "
               "bundle; the backend tests that read the committed bundle saw the old one, and they run again in the targeted run "
               "(the rebuild changes smplwise_vms/www*, which selects them: select_tests.BUNDLE_READERS / BUNDLE_READ_RE). Fix: cd "
               "frontend && npm run build:addon, commit www; the targeted run runs release_check and those tests again"},
    {"check": "shipped UI bundle built for this version (www/arx-sw.js shell cache)",
     "detail": rf"www/arx-sw\.js carries arx-shell-{_V}, config\.yaml says {_V}:",
     "reason": "the committed bundle's service worker carries the previous version's shell cache: the bundle was not rebuilt after the "
               "version bump (same cause and fix as the build stamp). The Playwright runs do not use the committed bundle; the backend "
               "tests that read it run again in the targeted run (the rebuild changes smplwise_vms/www*, which selects them), and so "
               "does release_check"},
    {"check": RELCHECK_TAG_CHECK,
     "detail": rf"v{_V} not yet \(",
     "reason": "the version tag does not exist yet: it is created after the owner approves the release, and release_check never "
               "counts it in its result (it is listed as failed in every run before the tag)"},
)
INCOMPLETE_CATS = ("gate", "baseline", "requirements")


def _is_relcheck_row(i: dict) -> bool:
    return i.get("category") == "baseline" and str(i.get("id")) == "release_check"


def release_check_known(doc: dict) -> tuple[bool, str, list[dict]]:
    """GATE-ANCHOR-RELCHECK: (ok, why, known). ok when the report's release_check failure is KNOWN: the engine's record says exit 1 (a
    finished "NOT ready" checklist), not timed out, the checklist was read, the report counts exactly that one release_check failure,
    and every failed check is on RELCHECK_ANCHOR_NEUTRAL by name and detail shape, at least one of them not the tag check (the tag never
    makes release_check exit 1). known = [{"check", "reason", "detail"}] in report order. Fail closed: anything unexpected is not ok."""
    rec = doc.get("release_check") if isinstance(doc, dict) else None
    if not isinstance(rec, dict):
        return False, "the report carries no release_check record (an engine before GATE-ANCHOR-RELCHECK)", []
    rc, to = rec.get("rc"), rec.get("timed_out")
    if to is not False or rc != 1 or isinstance(rc, bool):
        return False, f"release_check exit {rc}{' (timed out)' if to else ''} - only exit 1 with a finished checklist can be known", []
    if rec.get("checklist_error"):
        return False, f"its checklist could not be read ({str(rec['checklist_error'])[:80]})", []
    c = ((doc.get("counts") or {}).get("release_check")) or {}
    if c.get("fail") != 1 or c.get("pass", 0) != 0:
        return False, f"the report's release_check count ({c}) is not one failure", []
    failed = rec.get("failed")
    if not isinstance(failed, list) or not failed:
        return False, "the record lists no failed check", []
    known, unknown = [], []
    for f in failed:
        if not isinstance(f, dict):
            unknown.append(repr(f)[:60])
            continue
        name, detail = str(f.get("name", "")), str(f.get("detail", ""))
        rule = next((r for r in RELCHECK_ANCHOR_NEUTRAL if r["check"] == name), None)
        if rule is None or not re.match(rule["detail"], detail):
            unknown.append(f"{name}: {detail[:80]}")
        else:
            known.append({"check": name, "reason": rule["reason"], "detail": detail[:200]})
    if unknown:
        return False, f"release_check failed on a check outside the known list ({unknown[0]})", []
    if all(k["check"] == RELCHECK_TAG_CHECK for k in known):
        return False, "exit 1 with only the tag check failed - not a known failure", []
    return True, "known release_check failure(s) only: " + "; ".join(k["check"] for k in known), known


def incomplete_items(doc: dict) -> tuple[list[dict], list[dict], str]:
    """(the FAIL items that make a run incomplete, the known release_check failures tolerated, a note). The incomplete items are every
    `gate` / `baseline` / `requirements` FAIL, except the count-drop row `baseline: release_check` when release_check_known() says the
    failure is known (GATE-ANCHOR-RELCHECK); the note says why that row was NOT tolerated, when it is present and not tolerated."""
    bad = [i for i in doc.get("items", []) if i.get("status") == "FAIL" and i.get("category") in INCOMPLETE_CATS]
    if not any(_is_relcheck_row(i) for i in bad):
        return bad, [], ""
    ok, why, known = release_check_known(doc)
    if not ok:
        return bad, [], f"not a known release_check failure: {why}"
    return [i for i in bad if not _is_relcheck_row(i)], known, ""


def _incomplete_text(bad: list[dict], note: str) -> str:
    """'category: id' of the first incomplete item, with the note when that item is the release_check row (GATE-ANCHOR-RELCHECK)."""
    first = bad[0]
    return f"{first.get('category')}: {str(first.get('id'))[:80]}" + (f"; {note}" if note and _is_relcheck_row(first) else "")


def _tolerated_text(known: list[dict]) -> str:
    return "known release_check failure tolerated: " + "; ".join(k["check"] for k in known) + " - GATE-ANCHOR-RELCHECK"


def full_run_completed(doc: dict, is_after: bool = False) -> tuple[bool, str]:
    """A FULL tier-L run that really ran the suite: not a selection, the backend ran, no engine-level (`gate`) failure and no
    count-drop (`baseline`) failure. Its verdict may be red (its failures are listed).
    FIX-GATE-2570 (CD2-01): a process-level failure means that process's tests ran in no run - such a run is an anchor only when it
    is the --after report itself (`is_after`) and every such item names its files (the targeted run re-selects them whole)."""
    if doc.get("tier") != "L":
        return False, f"tier {doc.get('tier')}"
    if gb.mode_of(doc) != "full":
        return False, "a diff selection"
    if skipped_categories(doc):   # FIX-GATE3-2571 (CD3-08): GATE_SKIP_DEV / GATE_SKIP_BACKEND left whole categories out
        return False, f"a partial run (categories not run: {', '.join(skipped_categories(doc))})"
    if ((doc.get("counts") or {}).get("backend") or {}).get("pass", 0) <= 0:
        return False, "the backend did not run"
    # FIX-GATE-2570 (SA2-05 a): `requirements` = a product requirement missing from the test interpreter: its tests did not run
    # GATE-ANCHOR-RELCHECK: the count-drop row of a KNOWN release_check failure is not an incomplete-run reason (incomplete_items)
    bad, known, note = incomplete_items(doc)
    if bad:
        return False, f"incomplete ({_incomplete_text(bad, note)})"
    for i in process_failures(doc):
        if not is_after:
            return False, (f"incomplete (process-level failure {i.get('category')}: {str(i.get('id'))[:80]} - its tests ran in no run; "
                           "only the --after report itself, with the files named, can be the anchor)")
        if not (isinstance(i.get("files"), list) and i["files"]):
            return False, (f"incomplete (process-level failure {i.get('category')}: {str(i.get('id'))[:80]} names no files - "
                           "the targeted run could not re-select them)")
    return True, f"complete ({_tolerated_text(known)})" if known else "complete"


def after_run_completed(adoc: dict) -> tuple[bool, str]:
    """GATE-ENGINE-2580 (CD5-01): did the --after report finish ITS OWN run (a full run or a selection)? The targeted run diffs from the
    report's sha and trusts the anchor for the rest, so a report that stopped early ("stopped at once" by the early layout stage, "budget
    exhausted", "terminated", a missing product requirement, a partial run, a crashed process that names no files) leaves the changes
    between the anchor and its sha tested by nobody. Such a report anchors nothing: the FULL tier runs. A process-level failure that
    names its files is complete enough - the targeted run re-selects those files whole (CD2-01)."""
    if not isinstance(adoc, dict) or not adoc:
        return False, "the --after report could not be read"
    if skipped_categories(adoc):
        return False, f"a partial run (categories not run: {', '.join(skipped_categories(adoc))})"
    bad, known, note = incomplete_items(adoc)     # GATE-ANCHOR-RELCHECK: a KNOWN release_check failure's count row is not one
    if bad:
        return False, f"it stopped before its end ({_incomplete_text(bad, note)})"
    if gb.mode_of(adoc) == "full" and ((adoc.get("counts") or {}).get("backend") or {}).get("pass", 0) <= 0:
        return False, "the backend did not run"
    for i in process_failures(adoc):
        if not (isinstance(i.get("files"), list) and i["files"]):
            return False, (f"process-level failure {i.get('category')}: {str(i.get('id'))[:80]} names no files - "
                           "the targeted run could not re-select them")
    return True, f"complete ({_tolerated_text(known)})" if known else "complete"


def _same_report(doc: dict, adoc: dict) -> bool:
    """FIX-GATE-2570: `doc` is the --after report (same branch, sha and finish time)."""
    return bool(adoc) and all(doc.get(k) == adoc.get(k) for k in ("branch", "sha", "finished")) and bool(doc.get("sha"))


# ---------------------------------------------------------------- GATE-ANCHOR-CHAIN-2760: a red full run covered by a chain of targeted runs
CHAIN_MAX = 10                       # targeted runs between the full run and the --after report; a longer chain is no chain
WHOLE_TREE_CATS = ("tsc", "build", "build_resident", "fe_static", "release_check", "addon_build")   # checks of the whole tree, in every run
VISUAL_RUN_CAT = "visual-run"
_PW_ID = re.compile(r"^([\w.-]+\.spec\.ts):\d+ (\[[\w-]+\] .*)$", re.S)
_LINT_ID = re.compile(r"^([\w.-]+\.spec\.ts):\d+$")


def failure_key(i: dict) -> tuple[str, str]:
    """(category, identity) of a report item, without the line number: a fix above a test moves its line, not the test."""
    cat, ident = str(i.get("category") or ""), str(i.get("id") or "")
    m = _PW_ID.match(ident)
    if m:
        return cat, f"{m.group(1)} {m.group(2)}"
    m = _LINT_ID.match(ident) if cat == "lint" else None
    return cat, m.group(1) if m else ident


def _fails(doc: dict) -> list[dict]:
    return [i for i in doc.get("items", []) if isinstance(i, dict) and i.get("status") == "FAIL"]


def _reran_files(files: list, cat: str, doc: dict, sel: dict) -> str:
    """'' when the targeted run `doc` ran these test files whole and none of them failed, else why not. The proof is the selection
    record: a --after run selects the failed files of its report whole."""
    side = "backend" if cat == "backend" else "frontend"
    named = {Path(str(f)).name for f in files}
    for part in ((sel.get("after") or {}).get(side), (sel.get(side) or {}).get("selected")):
        gone = sorted(named - set(part or []))
        if gone:
            return f"was not re-run ({gone[0]} was not selected)"
    for x in _fails(doc):
        m = _TEST_ID.match(str(x.get("id", "")))
        hit = named & ({Path(m.group(1)).name} if m else {Path(str(f)).name for f in x.get("files") or []})
        if hit and x.get("category") != "lint":
            return f"was not proved ({sorted(hit)[0]} failed again)"
    return ""


def rerun_state(i: dict, doc: dict, sel: dict) -> tuple[str, str]:
    """What the targeted run `doc` (selection record `sel`) says about the failure `i` of an earlier run: ("passed" | "failed" | "unknown", why).
    Passed needs positive evidence. For a test it is the engine's own record (`after_recheck`, written since this change); a report of
    an older engine has none, and there it is the evidence a direct --after run was always trusted on: the file was selected whole, the
    run completed, and nothing of it failed."""
    cat, key = failure_key(i)
    if cat == "baseline" and key == "release_check":        # the count row of a known release_check failure (GATE-ANCHOR-RELCHECK)
        cat = "release_check"
    counts = doc.get("counts") or {}
    ran = int((counts.get(cat) or {}).get("pass", 0) or 0) > 0
    here = {failure_key(x): str(x.get("status")) for x in doc.get("items", []) if isinstance(x, dict) and x.get("status") != "FLAKY"}
    st = here.get((cat, key))
    if st == "FAIL":
        return "failed", "failed again"
    if st:
        return "unknown", f"was not run ({st})"
    if cat == VISUAL_RUN_CAT:
        ok = int((counts.get("visual") or {}).get("pass", 0) or 0) > 0 and not any(x.get("category") == VISUAL_RUN_CAT for x in _fails(doc))
        return ("passed", "") if ok else ("unknown", "was not re-run (the visual step compared nothing)")
    if not ran:
        return "unknown", f"was not re-run (the category {cat} did not run)"
    if cat in WHOLE_TREE_CATS or cat == "lint":             # the engine counts a `lint` pass only after it linted the --after run again
        return "passed", ""
    if cat not in TEST_CATS:
        return "unknown", f"is of a category no re-run is known to check ({cat})"
    m = _TEST_ID.match(key)
    if cat != "visual" and not m:                           # a process-level failure: its files, whole
        files = i.get("files")
        why = _reran_files(files, cat, doc, sel) if isinstance(files, list) and files else "names no files"
        return ("unknown", why) if why else ("passed", "")
    rec = doc.get("after_recheck")
    if isinstance(rec, dict):
        got = {(str(x.get("category")), str(x.get("key"))): str(x.get("status")) for x in rec.get("results") or [] if isinstance(x, dict)}
        s = got.get((cat, key), "not listed")
        return ("passed", "") if s == "passed" else ("unknown", f"did not pass in the re-run ({s})")
    if cat == "visual":
        return "unknown", "is a visual case, and the report does not say which cases passed"
    why = _reran_files([Path(m.group(1)).name], cat, doc, sel)
    return ("unknown", why) if why else ("passed", "")


def _side_record(results: Path, name: str, suffix: str) -> dict | None:
    try:
        d = json.loads((Path(results) / (name[:-len(".json")] + suffix)).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return d if isinstance(d, dict) else None


def _selection_record(results: Path, name: str, doc: dict) -> tuple[dict | None, str]:
    """The selection record next to a targeted run's report, when it really is that run's."""
    sel = _side_record(results, name, ".selection.json")
    if sel is None:
        return None, f"no selection record of {name}: what it re-ran is not on record"
    if sel.get("error") or sel.get("policy") != "gate2" or not isinstance(sel.get("after"), dict):
        return None, f"the selection record of {name} is not a targeted --after selection (policy {sel.get('policy')}, error {sel.get('error')})"
    if str(sel.get("base") or "") != str((doc.get("selection") or {}).get("base") or "?"):
        return None, f"the selection record of {name} has another base ({sel.get('base')}) than the report ({(doc.get('selection') or {}).get('base')})"
    return sel, ""


def _iso(s) -> dt.datetime | None:
    try:
        d = dt.datetime.fromisoformat(str(s))
    except ValueError:
        return parse_ts(str(s))
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)


def _followed_report(results: Path, reports: list, name: str, doc: dict, branch: str) -> tuple[tuple[str, dict] | None, str]:
    """The report a targeted run was started --after, by its anchor record: ((name, doc), "") or (None, why it is in doubt)."""
    a = _side_record(results, name, ".anchor.json")
    if a is None:
        return None, f"no anchor record of {name}: the report it followed is not named"
    if a.get("accepted") or a.get("ok") is not True:
        return None, f"{name} itself had no coverage anchor" + (" (accepted by hand)" if a.get("accepted") else "")
    if a.get("branch") != branch or not str(a.get("head") or "").startswith(str(doc.get("sha") or "?")):
        return None, f"the anchor record next to {name} is of another branch or head"
    at, started = _iso(a.get("checked_at")), parse_ts(doc.get("started"))
    if at is None or started is None or at > started:
        return None, f"the anchor record next to {name} was not written before that run started (another attempt)"
    sha, exact = str(a.get("after_sha") or ""), a.get("after_report")
    cand = [(n, d) for _, d, n, kind in reports if kind == "gate" and d.get("branch") == branch and str(d.get("sha")) == sha
            and (not isinstance(exact, dict) or d.get("finished") == exact.get("finished"))]
    if len(cand) != 1:
        return None, (f"the report {name} followed (@ {sha or '?'}) is not on record on this branch" if not cand
                      else f"{len(cand)} reports @ {sha} on this branch: which one {name} followed is not on record")
    done = parse_ts(cand[0][1].get("finished"))
    if done is None or done > at:
        return None, f"{cand[0][0]} finished after {name} was planned"
    return cand[0], ""


def chain_walk(results: Path, reports: list, repo: Path, head: str, branch: str, adoc: dict) -> dict:
    """From the --after report back to the FULL run, one targeted run at a time: {"full": (name, doc) | None, "links": [oldest first], "why"}."""
    out: dict = {"full": None, "links": [], "why": ""}
    own = [(n, d) for _, d, n, kind in reports if kind == "gate" and _same_report(d, adoc)]
    if len(own) != 1:
        return {**out, "why": f"the --after report is in the results directory {len(own)} times"}
    cur = own[0]
    for _ in range(CHAIN_MAX + 1):
        name, doc = cur
        if not branch or doc.get("branch") != branch:
            return {**out, "why": f"{name} is of another branch ({doc.get('branch')})"}
        if gb.mode_of(doc) == "full":
            return {**out, "full": cur}
        ok, why = after_run_completed(doc)
        if not ok:
            return {**out, "why": f"{name} did not complete its own run ({why})"}
        if not git_relation(Path(repo), str(doc.get("sha")), head)["ancestor"]:
            return {**out, "why": f"{name} is not an ancestor of the head"}
        sel, why = _selection_record(results, name, doc)
        prev, why2 = _followed_report(results, reports, name, doc, branch) if sel else (None, why)
        if not prev:
            return {**out, "why": why2}
        out["links"].insert(0, {"name": name, "doc": doc, "sel": sel})
        cur = prev
    return {**out, "why": f"more than {CHAIN_MAX} targeted runs back to a full run"}


def chain_covers(full: dict, links: list[dict]) -> tuple[bool, str, int]:
    """(ok, why, failures of the full run covered). ok when every failure of the full run was re-run and PASSED in one of the targeted runs,
    and every failure of the targeted runs themselves passed later or is a failure of the last one, the --after report, whose failures
    the run under test selects again."""
    first = _fails(full)
    open_ = [(failure_key(i), i, full.get("sha"), "was not re-run") for i in first]
    never = {k for k, *_ in open_}                          # failures of the full run that passed nowhere yet
    for ln in links:
        still = []
        for k, i, origin, _ in open_:
            st, why = rerun_state(i, ln["doc"], ln["sel"])
            if st == "passed":
                never.discard(k)
            elif st != "failed":
                still.append((k, i, origin, f"{why} in {ln['doc'].get('sha')}"))   # "failed": it is in the new failures below
        open_ = still + [(failure_key(i), i, ln["doc"].get("sha"), "was not re-run") for i in _fails(ln["doc"])]
    last = {failure_key(i) for i in _fails(links[-1]["doc"])} if links else set()
    left = [(k, i, o, why) for k, i, o, why in open_ if k not in last]
    if left:
        k, i, origin, why = left[0]
        return False, f"{len(left)} failure(s) not covered, e.g. [{k[0]}] {str(i.get('id'))[:140]} of {origin} {why}", 0
    if never:
        k = sorted(never)[0]
        return False, f"{len(never)} failure(s) of the full run passed in no targeted run, e.g. [{k[0]}] {k[1][:140]}", 0
    return True, "", len(first)


FALLBACK_REASONS = ("no_anchor", "same_sha", "nightly_unhealthy")


def tier_fallback(results: Path, reason: str, why: str, after: str, now: dt.datetime | None = None, plan_text: str = "") -> dict:
    """GATE-ANCHOR-CHAIN-2760: the note of a targeted run that became a FULL one; the engine writes it into every gate_status.json of the run
    (`tier_fallback`) and into its report. The expected minutes are the median wall time of the last (up to 3) full gate runs that completed
    within 14 days, else the high end of the plan's estimate for the full tier, else null."""
    now = now or dt.datetime.now(dt.timezone.utc)
    walls = []
    for fin, doc, _name, kind in run_reports(results):
        if kind == "gate" and dt.timedelta(0) <= now - fin <= dt.timedelta(days=14) and full_run_completed(doc, is_after=True)[0]:
            w = doc.get("wall_seconds")
            if isinstance(w, (int, float)) and w > 0:
                walls.append(int(w) // 60)
        if len(walls) == 3:
            break
    minutes, src = None, "unknown: no full run on record and no estimate"
    if walls:
        minutes, src = sorted(walls)[len(walls) // 2], f"median of the last {len(walls)} full run(s): {', '.join(map(str, walls))} min"
    else:
        m = re.search(r"full tier on the same tree: ~(\d+)-(\d+) min", plan_text or "")
        if m:
            minutes, src = int(m.group(2)), f"the plan's estimate for the full tier: {m.group(1)}-{m.group(2)} min"
    return {"requested": "targeted", "running": "full", "reason": reason, "why": why, "after": Path(str(after)).name if after else "",
            "expected_minutes": minutes, "expected_from": src,
            "expected_end": (now + dt.timedelta(minutes=minutes)).strftime("%Y-%m-%dT%H:%M:%S%z") if minutes is not None else None}


def anchor_check(results: Path, repo: Path, head: str, branch: str, after, now=None, max_commits: int = ANCHOR_MAX_COMMITS,
                 max_hours: float = ANCHOR_MAX_HOURS, max_product_files: int = ANCHOR_MAX_PRODUCT_FILES, quarantine=None,
                 accept: str = "") -> dict:
    """The coverage anchor of a targeted --after run (rule in the module doc). Returns {"ok", "why", "anchor"?, "after_sha", "limits",
    "rejected": [the nearest candidates and why]}; ok is also True, with "accepted", when `accept` (a reason) is given."""
    now = now or dt.datetime.now(dt.timezone.utc)
    limits = {"max_commits": max_commits, "max_hours": max_hours, "max_product_files": max_product_files}
    out: dict = {"ok": False, "head": head, "branch": branch, "limits": limits, "rejected": [], "checked_at": now.isoformat()}
    entries, _ = g2v.load_quarantine(Path(quarantine) if quarantine else HERE / "gate2_quarantine.json", now.date())
    adoc: dict = {}
    if after is not None:
        try:
            adoc = json.loads(Path(after).read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            adoc = {}
            out["after_error"] = exc.__class__.__name__
        asha = str((adoc if isinstance(adoc, dict) else {}).get("sha") or "")
        out["after_sha"] = asha
        # GATE-ANCHOR-CHAIN-2760: exactly which report this run follows (a sha can have several); the next run's chain reads it
        out["after_report"] = {"name": Path(after).name, **{k: (adoc if isinstance(adoc, dict) else {}).get(k) for k in ("branch", "sha", "finished")}}
        if not git_relation(Path(repo), asha, head)["ancestor"]:
            out["why"] = f"the --after report's sha {asha or '(none)'} is not an ancestor of {head}: its failures were measured on another line"
            return _accepted(out, accept)
        # GATE-ENGINE-2580 (CD5-01): an --after report that did not finish its own run anchors nothing - neither itself
        # (full_run_completed refuses it) nor through another report (the changes between that report and its sha ran nowhere)
        a_ok, a_why = after_run_completed(adoc if isinstance(adoc, dict) else {})
        if not a_ok:
            out["after_incomplete"] = a_why
            out["why"] = (f"the --after report @ {asha} did not complete its own run ({a_why}): what it did not reach ran in no run, "
                          "so no earlier run can anchor a targeted re-run from its sha -> FULL tier")
            return _accepted(out, accept)
        # GATE-ANCHOR-RELCHECK: every known release_check failure the decision tolerated goes on record, with its reason
        a_known = incomplete_items(adoc if isinstance(adoc, dict) else {})[1]
        if a_known:
            out["tolerated"] = [{"report": Path(after).name, "sha": asha, "role": "the --after report", "item": "baseline: release_check",
                                 "why": "a known release_check failure is not an incomplete run (GATE-ANCHOR-RELCHECK)", "checks": a_known}]
    nearest, walk = "", None
    reports = run_reports(results)
    for fin, doc, name, kind in reports:
        age_h = (now - fin).total_seconds() / 3600
        if age_h > max_hours:
            break                                   # newest first: everything after this one is older still
        chain = None
        if kind == "nightly":
            j = judge_nightly(doc, fin, now, entries, max_hours)
            qual, what = j["state"] in ("green", "explained"), f"nightly {j['state']}"
        else:
            is_after = _same_report(doc, adoc if isinstance(adoc, dict) else {})
            qual, what = full_run_completed(doc, is_after=is_after)
            if qual and doc.get("verdict") != "pass" and not is_after:
                # FIX-GATE-2570 (lead 28.11, Q1 a): a RED full run is the anchor only when it IS the --after report - only then are its
                # failures exactly what the targeted run re-selects; another red run's failures would be re-run by nobody
                qual, what = False, "a red full run that is not the --after report (its failures are re-run by nobody)"
            if not qual and not is_after and after is not None and doc.get("verdict") != "pass" and full_run_completed(doc, is_after=True)[0]:
                # GATE-ANCHOR-CHAIN-2760: unless a chain of targeted runs re-ran them: full red -> targeted --after it -> ... -> --after
                walk = walk or chain_walk(Path(results), reports, Path(repo), head, branch, adoc if isinstance(adoc, dict) else {})
                if walk["full"] is None or not _same_report(doc, walk["full"][1]):
                    what += f"; no chain of targeted runs leads to it: {walk['why'] or 'the --after report follows another full run'}"
                else:
                    c_ok, c_why, c_n = chain_covers(doc, walk["links"])
                    if c_ok:
                        qual, chain = True, {"n": c_n, "links": walk["links"]}
                    else:
                        what += f"; the chain of targeted runs does not cover it: {c_why}"
            if not qual and ("process-level failure" in what or "not the --after report" in what):   # say why it is not the anchor
                if len(out["rejected"]) < 5:
                    out["rejected"].append({"report": name, "kind": kind, "sha": doc.get("sha"), "branch": doc.get("branch"),
                                            "verdict": doc.get("verdict"), "problems": [what]})
                nearest = nearest or f"{name} @ {doc.get('sha')}: {what}"
            what = f"full run, verdict {doc.get('verdict')}"
            if chain:
                what += (f"; its {chain['n']} failure(s) were re-run and passed by the chain of targeted run(s) "
                         + " -> ".join(str(ln["doc"].get("sha")) for ln in chain["links"]) + " - GATE-ANCHOR-CHAIN-2760")
        if not qual:
            continue
        rel = git_relation(Path(repo), str(doc.get("sha")), head)
        cand = {"report": name, "kind": kind, "sha": doc.get("sha"), "branch": doc.get("branch"), "verdict": doc.get("verdict"),
                "age_h": round(age_h, 1), "commits": rel["commits"], "product_files": rel["product_files"], "what": what}
        problems = []
        if not rel["ancestor"]:
            problems.append("not an ancestor of the head")
        else:
            if rel["commits"] is None or rel["commits"] > max_commits:
                problems.append(f"{rel['commits']} commits behind (limit {max_commits})")
            if rel["product_files"] is None or rel["product_files"] > max_product_files:
                problems.append(f"{rel['product_files']} product source files changed since (limit {max_product_files})")
        if not problems:
            # GATE-ENGINE-2580 (CD5-01, the stronger half): when the anchor is ANOTHER report, the targeted run selects by the diff
            # from the ANCHOR's sha (plus the --after report's failures): everything it does not select is unchanged since a run that
            # covered it. From the --after report itself it is that report's sha, as before.
            is_self = kind == "gate" and _same_report(doc, adoc if isinstance(adoc, dict) else {})
            out["select_base"] = str(out.get("after_sha") or "") if is_self or after is None else str(doc.get("sha"))
            if chain:
                out["chain"] = [{"report": ln["name"], "sha": ln["doc"].get("sha"), "verdict": ln["doc"].get("verdict"),
                                 "finished": ln["doc"].get("finished"), "evidence": "after_recheck" if isinstance(ln["doc"].get("after_recheck"), dict)
                                 else "selection (whole files, no failure)"} for ln in chain["links"]]
                out["chain_covers"] = chain["n"]
                f_known = incomplete_items(doc)[1]
                if f_known:
                    out.setdefault("tolerated", []).append({"report": name, "sha": doc.get("sha"), "role": "the chain's full run", "item": "baseline: release_check",
                                                            "why": "a known release_check failure is not an incomplete run (GATE-ANCHOR-RELCHECK)", "checks": f_known})
            tol = [k for t in out.get("tolerated") or [] for k in t["checks"]]
            out.update({"ok": True, "anchor": cand,
                        "why": f"coverage anchor {name} ({what}) @ {doc.get('sha')}: {rel['commits']} commit(s) and {age_h:.0f} h behind "
                               f"the head, {rel['product_files']} product source file(s) changed since"
                               + (f"; {_tolerated_text(tol)} (reasons in `tolerated`; the targeted run runs release_check again)" if tol else "")})
            return out
        cand["problems"] = problems
        if len(out["rejected"]) < 5:
            out["rejected"].append(cand)
        nearest = nearest or f"{name} @ {doc.get('sha')}: " + "; ".join(problems)
    out["why"] = ("no full run and no green nightly behind the head within the limits "
                  f"({max_commits} commits, {max_hours:g} h, {max_product_files} product source files)"
                  + (f"; nearest: {nearest}" if nearest else "; none qualifying finished in that time"))
    return _accepted(out, accept)


def _accepted(out: dict, accept: str) -> dict:
    if accept and not out.get("ok"):
        out.update({"ok": True, "accepted": accept, "why": out.get("why", "") + f" - ACCEPTED anyway: {accept}"})
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("cmd", choices=["enabled", "decide", "tagcheck", "rule", "lint", "anchor", "fallback"])
    ap.add_argument("--results", default=os.environ.get("GATE_RESULTS_DIR") or str(Path.home() / "smplwise-results"))
    ap.add_argument("--quarantine")
    ap.add_argument("--flag")
    ap.add_argument("--max-age-h", type=float, default=36.0)
    ap.add_argument("--days", type=float, default=7.0)
    ap.add_argument("--now")
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--lint", action="store_true", help="decide: also run the backend lint lane (the behaviour before GATE-TRUST-2540)")
    ap.add_argument("--root", help="lint / decide --lint: the checkout to lint (the gate passes its own worktree)")
    ap.add_argument("--json", help="lint / anchor: also write the result as JSON here")
    ap.add_argument("--repo", help="anchor: the git repository (the gate's ~/smplwisebms)")
    ap.add_argument("--head", help="anchor: the head under test (a ref or a sha)")
    ap.add_argument("--branch", default="", help="anchor: the branch under test")
    ap.add_argument("--after", help="anchor: the red report the targeted run follows")
    ap.add_argument("--max-commits", type=int, default=ANCHOR_MAX_COMMITS)
    ap.add_argument("--max-hours", type=float, default=ANCHOR_MAX_HOURS)
    ap.add_argument("--max-product-files", type=int, default=ANCHOR_MAX_PRODUCT_FILES)
    ap.add_argument("--accept", default="", help="anchor: keep the targeted run without an anchor, with this reason on record")
    ap.add_argument("--kind", default="no_anchor", choices=FALLBACK_REASONS, help="fallback: why a requested targeted run became a FULL one")
    ap.add_argument("--why", default="", help="fallback: the reason in words (default: the anchor record's)")
    ap.add_argument("--anchor-json", help="fallback: the anchor record to take the reason from")
    ap.add_argument("--plan-text", default="", help="fallback: the plan's estimate lines (used when no full run is on record)")
    ns = ap.parse_args(argv)
    now = parse_ts(ns.now) if ns.now else None
    if ns.cmd == "rule":
        print(RULE_TEXT)
        return 0
    if ns.cmd == "enabled":
        return 0 if fast_enabled(ns.flag) else 1
    if ns.cmd == "lint":
        return 1 if backend_lint_lane(sys.stdout, ns.root, ns.json)[1] else 0
    if ns.cmd == "anchor":
        if not ns.repo or not ns.head:
            ap.error("anchor needs --repo and --head")
        r = anchor_check(Path(ns.results), Path(ns.repo), ns.head, ns.branch, Path(ns.after) if ns.after else None, now,
                         ns.max_commits, ns.max_hours, ns.max_product_files, ns.quarantine, ns.accept)
        write_json(ns.json, r)
        print(json.dumps(r, indent=1, ensure_ascii=False))
        return 0 if r["ok"] else 1
    if ns.cmd == "fallback":
        why = ns.why
        if not why and ns.anchor_json:
            try:
                why = str(json.loads(Path(ns.anchor_json).read_text(encoding="utf-8")).get("why") or "")
            except (OSError, ValueError, AttributeError):
                why = "the anchor check could not run"
        print(json.dumps(tier_fallback(Path(ns.results), ns.kind, why, ns.after or "", now, ns.plan_text), ensure_ascii=False))
        return 0
    if ns.cmd == "tagcheck":
        r = tag_ok(Path(ns.results), ns.days, now)
        print(json.dumps(r, indent=1))
        return 0 if r["ok"] else 1
    r = decide(Path(ns.results), Path(ns.quarantine) if ns.quarantine else None, now, ns.max_age_h, ns.flag, ns.full)
    print(json.dumps(r, indent=1, ensure_ascii=False))
    sys.stdout.flush()
    if not ns.lint:     # GATE-TRUST-2540 (TR-05): a release gate lints its own worktree in release_gate2.sh
        return 0
    return LINT_BLOCK_RC if backend_lint_lane(None, ns.root)[1] else 0


if __name__ == "__main__":
    sys.exit(main())
