#!/usr/bin/env python3
"""Spec lane check (SPEC-LANE-CHECK-2850): finds in seconds what the full gate of 2.83 said after four hours. Reads files only, starts nothing.

1. The server of a spec. The gate runs a spec on the BUILD unless its first 70 lines say "Needs the vite dev" (release_gate.classify). A page of
   tests/ (electricity-harness and its like) and a module of /src/ that a page imports are on the dev server only, so such a spec waits on the build
   until its time is over. Also found when a helper opens the page (electricity-ui.open), however far away it is.
     build     it needs the dev server, and the gate would run it on the build
     desktop   it runs on the dev server and its header names no size, so the gate runs it on a desktop only. Write
               `--project=desktop --project=tablet --project=mobile`, or "one project" with the reason
   A spec that skips itself on the build says so in its first 70 lines: `spec-lane: ok` and the reason.
2. The size budget of the public page is written twice, in unit-public-ticket.spec.ts and in evidence-public-ui5.spec.ts.
     budget    a rule or a cap that is in one of them alone, or a chunk of src/public-ticket that has no rule (it would be counted into the page of a
               ticket link; when that is meant, its name goes into TICKET_PAGE below)

  lint_spec_lane.py [--root <checkout>]                     the spec files of the whole tree: `build` and `budget`; `desktop` is counted only
  lint_spec_lane.py --new-since <ref> [--root <checkout>]   `desktop` too, for the spec files that were added or changed since <ref>
  lint_spec_lane.py <file.spec.ts> ... [--root <checkout>]  `desktop` too, for the given files of frontend/tests
Exit 0 = nothing found, 1 = something, 2 = could not look.
"""
from __future__ import annotations

import argparse
import json
import posixpath
import re
import subprocess
import sys
from pathlib import Path

# the three of release_gate.py (DEV_HDR, SRC_IMPORT, the 70 lines): a test holds them together
DEV_HDR = re.compile(r"needs? the vite dev|on the vite dev|drives the app on the vite dev", re.I)
SRC_IMPORT = re.compile(r"""['"`]/src['"`/]""")
HEADER = 70
OK = "spec-lane: ok"

# an address that only the dev server has: a page of tests/, or a module of the source tree asked for by its address
DEV_ONLY = re.compile(r"""/tests/[\w./-]*(?:\.html|harness)\b|['"`]/(?:tests|@fs)/|(?<!includes\()(?<!split\()(?<!endsWith\()['"`]/src/""")
DECL = re.compile(r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+(\w+)", re.M)
IMPORT = re.compile(r"""import\s+(?!type\b)(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s+as\s+(\w+))?\s*from\s*['"](\.[^'"]+)['"]""")
RULE = re.compile(r"if \((/(?:[^/\\\n]|\\.)+/)\.test\(f\)\) (\w+)(?:\[[^\]\n]*\])? \+= n")
CAP = re.compile(r"expect\(([\w.]+)\)\.toBeLessThanOrEqual\(([\d.]+) \* 1024\)")
BUDGETS = ("unit-public-ticket.spec.ts", "evidence-public-ui5.spec.ts")
LAZY = re.compile(r"""(?<!typeof )\bimport\(\s*['"]\./([\w./-]+)['"]\s*\)""")
# chunks that a ticket link does fetch: they belong to the budget of its page
TICKET_PAGE = {"main", "claim-step", "quote-card", "capture-editor", "arrived-card"}


def code_of(text: str) -> str:
    """Without the comments. A `/*` inside a line is a pattern of addresses, not a comment."""
    text = re.sub(r"^\s*/\*.*?\*/", "", text, flags=re.M | re.S)
    return re.sub(r"^\s*//[^\n]*$|(?<=\s)//\s[^\n]*$", "", text, flags=re.M)


class Tree:
    """The .ts files under frontend/tests, and which of their names lead to a page of the dev server."""

    def __init__(self, tests: Path):
        self.tests = tests
        self.code: dict[str, str] = {}
        self.busy: set[str] = set()
        self.found: dict[str, set[str]] = {}

    def read(self, name: str) -> str | None:
        if name not in self.code:
            f = self.tests / name
            if not f.is_file():
                return None
            self.code[name] = code_of(f.read_text(encoding="utf-8", errors="replace"))
        return self.code[name]

    def imported(self, name: str, code: str) -> dict[str, str]:
        """{the name used here: "file: name there"} of what `name` imports and leads to a page of the dev server."""
        out = {}
        for default, names, star, src in IMPORT.findall(code):
            path = posixpath.normpath(posixpath.join(posixpath.dirname(name), src))
            path = next((p for p in (path, path + ".ts", path + "/index.ts") if p.endswith(".ts") and self.read(p) is not None), None)
            if path is None:
                continue
            hot = self.hot(path)
            for part in (names or "").split(","):
                pair = part.strip().split(" as ")
                if pair[0].strip() in hot:
                    out[pair[-1].strip()] = f"{path}: {pair[0].strip()}"
            if hot and (star or default):
                out[star or default] = f"{path}"
        return out

    def hot(self, name: str) -> set[str]:
        if name in self.found:
            return self.found[name]
        if name in self.busy:   # two helpers that import each other
            return set()
        self.busy.add(name)
        code = self.read(name) or ""
        starts = list(DECL.finditer(code))
        body = {m[1]: code[m.end():(starts[i + 1].start() if i + 1 < len(starts) else len(code))] for i, m in enumerate(starts)}
        known = set(self.imported(name, code))
        hot = {n for n, b in body.items() if DEV_ONLY.search(b) or uses(b, known)}
        while more := {n for n, b in body.items() if n not in hot and uses(b, hot)}:
            hot |= more
        self.busy.discard(name)
        self.found[name] = hot
        return hot

    def why_dev(self, spec: str) -> str:
        code = self.read(spec) or ""
        if m := DEV_ONLY.search(code):
            return "it asks for " + code[m.start():m.end() + 40].lstrip("'\"`").split("\n")[0].split("'")[0].split("`")[0].split('"')[0]
        rest = IMPORT.sub("", code)
        return next((f"through {where}" for n, where in self.imported(spec, code).items() if uses(rest, {n})), "")


def uses(code: str, names: set[str]) -> bool:
    return any(re.search(rf"(?<![\w.$]){re.escape(n)}\b(?!\s*:)", code) for n in names)


def by_fixture(tests: Path) -> set[str]:
    """The specs that the gate runs beside a server of their own (fixture_specs.json): not sorted by their header."""
    try:
        groups = json.loads((tests / "fixtures" / "fixture_specs.json").read_text(encoding="utf-8"))["groups"]
    except (OSError, ValueError, KeyError):
        return set()
    return {n for g in groups.values() for n, s in g["specs"].items() if s.get("gate")}


def lane(tree: Tree, spec: str) -> tuple[str, str] | None:
    """('build' | 'desktop', why) or None."""
    text = (tree.tests / spec).read_text(encoding="utf-8", errors="replace")
    header = "\n".join(text.splitlines()[:HEADER])
    if OK in header:
        return None
    dev = bool(DEV_HDR.search(header) and "fresh build" not in header) or bool(SRC_IMPORT.search(text))
    if not dev:
        why = tree.why_dev(spec)
        return ("build", f'{why}; its first {HEADER} lines do not say "Needs the vite dev server"') if why else None
    if not re.search(r"--project=(desktop|tablet|mobile)", header) and not re.search(r"\bone project\b", header, re.I):
        return "desktop", f"no --project= in its first {HEADER} lines: the gate runs it on a desktop only"
    return None


def budget_of(text: str) -> dict[str, float | None]:
    """{the rule: its cap in KB} of one of the two specs, and the cap of the page itself."""
    rules = RULE.findall(text)
    if not rules:
        return {}
    first = RULE.search(text).start()
    end = re.search(r"^ {0,2}test(?:\.\w+)*\(", text[first:], re.M)
    caps = {n: float(v) for n, v in CAP.findall(text[first:first + end.start()] if end else text[first:])}
    out = {rx: caps.get(var, min((v for n, v in caps.items() if n.startswith(var + ".")), default=None)) for rx, var in rules}
    out["the page itself"] = caps.get("gz")
    return out


def budgets(fe: Path) -> list[str]:
    src = fe / "src" / "public-ticket"
    if not src.is_dir():
        return []
    both = {}
    for name in BUDGETS:
        f = fe / "tests" / name
        both[name] = budget_of(f.read_text(encoding="utf-8", errors="replace")) if f.is_file() else {}
        if not both[name]:
            return [f"{name}: no rule of a size was read there; this check has to be taught its new form"]
    a, b = BUDGETS
    out = []
    for rule in dict.fromkeys([*both[a], *both[b]]):
        for x, y in ((a, b), (b, a)):
            if rule in both[x] and rule not in both[y]:
                out.append(f"{y}: no rule {rule}, which is in {x}")
        if rule in both[a] and rule in both[b]:
            if both[a][rule] is None or both[b][rule] is None:
                out.append(f"{a if both[a][rule] is None else b}: {rule} has no cap")
            elif both[a][rule] != both[b][rule]:
                out.append(f"{rule}: {both[a][rule]:g} KB in {a}, {both[b][rule]:g} KB in {b}")
    rules = [re.compile(r[1:-1]) for r in {**both[a], **both[b]} if r.startswith("/")]
    for f in sorted(src.rglob("*.ts")):
        for path in LAZY.findall(code_of(f.read_text(encoding="utf-8", errors="replace"))):
            chunk = path.rsplit("/", 1)[-1]
            if chunk not in TICKET_PAGE and not any(r.search(chunk + "-") for r in rules):
                out.append(f"the chunk {chunk} ({f.relative_to(fe).as_posix()}) has no rule, so it is counted into the page of a ticket link")
    return list(dict.fromkeys(out))


def changed(root: Path, ref: str) -> list[str]:
    r = subprocess.run(["git", "-C", str(root), "diff", "--name-only", "--diff-filter=ACMR", ref, "--", "frontend/tests"], capture_output=True, text=True)
    if r.returncode != 0:
        print(f"spec lane: git diff {ref}: {r.stderr.strip()[:200]}")
        raise SystemExit(2)
    return [p.rsplit("/", 1)[1] for p in r.stdout.split() if re.fullmatch(r"frontend/tests/[^/]+\.spec\.ts", p)]


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    ap.add_argument("files", nargs="*")
    ap.add_argument("--new-since")
    ap.add_argument("--root", default=".")
    ns = ap.parse_args(argv)
    fe = Path(ns.root) / "frontend"
    tests = fe / "tests"
    every = sorted(f.name for f in tests.glob("*.spec.ts"))
    if not every:
        print(f"spec lane: no spec files under {tests}")
        return 2
    strict = set(changed(Path(ns.root), ns.new_since)) if ns.new_since else {Path(f).name for f in ns.files}
    if missing := [f for f in ns.files if Path(f).name not in every]:
        print(f"spec lane: not a file of frontend/tests: {', '.join(missing)}")
        return 2
    tree, own, found, one_size = Tree(tests), by_fixture(tests), [], 0
    for spec in every:
        if spec in own or not (hit := lane(tree, spec)):
            continue
        if hit[0] == "build" or spec in strict:
            found.append(f"{hit[0]:8}{spec}: {hit[1]}")
        else:
            one_size += 1
    found += [f"{'budget':8}{x}" for x in budgets(fe)]
    print("\n".join([*found, f"spec lane: {len(found)} finding(s) in {len(every)} spec file(s); {one_size} older one(s) run on a desktop only"]))
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
