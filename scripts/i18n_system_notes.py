#!/usr/bin/env python3
"""I18N-SYSNOTES-2630: inventory of the system notes the server writes in Hebrew only (report only; it never edits a source file).

A system note is a text the server writes ITSELF beside a stored record and later shows to people: the NVR change history's note, the
automatic notes on a ticket, a case item's note, a restored plan version's note, the structure's uncertainty notes, the texts inside a
bell notification's params. The language-neutral way to write one is a catalogue note (smplwise/sysnote.py `note(name, **params)`,
texts in smplwise/sysnote_text.py); a Hebrew literal or f-string written straight into one of the sinks below has no English.

It reads smplwise_vms/backend/smplwise/ with the AST (nothing is imported) and counts, per module, the Hebrew literals and f-strings
(an f-string counts once) that reach a note sink directly:
  call      - an argument of a call that stores a note: the NVR change log (`apply_change`, `_record`, `_rec`, `_insert_pending`,
              `_command_failed`), the tickets (`create_by_rule`, `insert_event`'s `body`), the case items (`insert_event_item`,
              `insert_clip_item`), a restored plan version (`insert_restored`); any call's keyword `note=` / `notes=` /
              `source_note=` / `absorb_note=`;
  params    - a value of a `params={...}` dict literal (a notification's template params: Signal, Cond) and a `detail=` keyword of a
              notification condition (`Cond`);
  constant  - a module constant named `*_NOTE` / `*_NOTES` holding Hebrew;
  list      - an item appended to (or listed in) a `notes` list (the structure's uncertainty notes).
A line carrying the marker `i18n-sysnote: paired` is not counted (a Hebrew template whose English lives beside it, e.g. the ticket
rules' notes in services/tickets/rule_engine.ENGINE_NOTES).

Usage (from the repository root):
  py -3.12 scripts/i18n_system_notes.py              # the summary per kind and module
  py -3.12 scripts/i18n_system_notes.py --list       # also every site (file:line, kind, text)
  py -3.12 scripts/i18n_system_notes.py --ratchet    # lower docs/i18n/SYSNOTES_RATCHET.json to today's counts (never raises a count
                                                     # unless --allow-raise is given too; explain a raise in the change note)
The ratchet is read by smplwise_vms/backend/tests/test_i18n_sysnotes_2630.py.
"""
from __future__ import annotations

import ast
import json
import re
import sys
from collections import Counter
from collections.abc import Iterator
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
RATCHET = ROOT / "docs" / "i18n" / "SYSNOTES_RATCHET.json"

HEB = re.compile(r"[֐-׿]")
MARKER = "i18n-sysnote: paired"
# calls that store a note: every Hebrew literal among their arguments (None) or only the named keywords
SINK_CALLS: dict[str, tuple[str, ...] | None] = {
    "apply_change": None, "_record": None, "_rec": None, "_insert_pending": None, "_command_failed": None,
    "create_by_rule": ("source_note", "absorb_note"), "insert_event": ("body",),
    "insert_event_item": None, "insert_clip_item": None, "insert_restored": None,
}
NOTE_KEYWORDS = ("note", "notes", "source_note", "absorb_note")
PARAM_CALLS = {"Signal", "Cond"}  # `params={...}` of any call counts; `detail=` only of these
CONST_NAME = re.compile(r"^[A-Z0-9_]*_NOTES?$")


def _name(f: ast.AST) -> str:
    return f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else ""


def _hebrew(n: ast.AST) -> bool:
    if isinstance(n, ast.Constant) and isinstance(n.value, str):
        return bool(HEB.search(n.value))
    if isinstance(n, ast.JoinedStr):
        return any(isinstance(v, ast.Constant) and HEB.search(str(v.value)) for v in n.values)
    return False


def _texts(n: ast.AST) -> Iterator[ast.AST]:
    """The Hebrew literals / f-strings inside `n` (an f-string once, not its pieces)."""
    if _hebrew(n):
        yield n
        return
    if isinstance(n, ast.JoinedStr):
        return
    for c in ast.iter_child_nodes(n):
        yield from _texts(c)


def _shown(n: ast.AST) -> str:
    if isinstance(n, ast.Constant):
        return str(n.value)
    return "f" + repr("".join(str(v.value) if isinstance(v, ast.Constant) else "{…}" for v in n.values))  # type: ignore[attr-defined]


def _sites(tree: ast.AST) -> Iterator[tuple[str, ast.AST]]:
    for n in ast.walk(tree):
        if isinstance(n, ast.Call):
            fname = _name(n.func)
            if fname in SINK_CALLS:
                only = SINK_CALLS[fname]
                args = [k.value for k in n.keywords if k.arg in only] if only else [*n.args, *(k.value for k in n.keywords)]
                for a in args:
                    for x in _texts(a):
                        yield "call", x
            else:
                for k in n.keywords:
                    if k.arg in NOTE_KEYWORDS:
                        for x in _texts(k.value):
                            yield "call", x
            for k in n.keywords:
                if k.arg == "params" and isinstance(k.value, ast.Dict):
                    for v in k.value.values:
                        for x in _texts(v):
                            yield "params", x
                elif k.arg == "detail" and fname in PARAM_CALLS:
                    for x in _texts(k.value):
                        yield "params", x
            if fname == "append" and isinstance(n.func, ast.Attribute) and _name(n.func.value) == "notes":
                for a in n.args:
                    for x in _texts(a):
                        yield "list", x
        elif isinstance(n, ast.Dict):
            for k, v in zip(n.keys, n.values):
                if isinstance(k, ast.Constant) and k.value == "notes" and isinstance(v, ast.List):
                    for x in _texts(v):
                        yield "list", x
        elif isinstance(n, (ast.Assign, ast.AnnAssign)):
            targets = n.targets if isinstance(n, ast.Assign) else [n.target]
            if any(isinstance(t, ast.Name) and CONST_NAME.match(t.id) for t in targets) and n.value is not None:
                for x in _texts(n.value):
                    yield "constant", x


def inventory(pkg: Path = PKG) -> dict[str, Any]:
    """{sites: {module: [(file:line, kind, text)]}, by_kind: {kind: count}} for the package `pkg`."""
    sites: dict[str, list[tuple[str, str, str]]] = {}
    by_kind: Counter[str] = Counter()
    for p in sorted(pkg.rglob("*.py")):
        rel = p.relative_to(pkg).as_posix()
        src = p.read_text(encoding="utf-8")
        lines = src.splitlines()
        seen: set[tuple[int, int]] = set()
        for kind, n in _sites(ast.parse(src)):
            pos = (n.lineno, n.col_offset)
            if pos in seen:
                continue
            seen.add(pos)
            if any(MARKER in lines[i - 1] for i in range(n.lineno, (getattr(n, "end_lineno", None) or n.lineno) + 1) if 0 < i <= len(lines)):
                continue
            sites.setdefault(rel, []).append((f"{rel}:{n.lineno}", kind, _shown(n)))
            by_kind[kind] += 1
    for v in sites.values():
        v.sort(key=lambda s: int(s[0].rsplit(":", 1)[1]))
    return {"sites": dict(sorted(sites.items())), "by_kind": dict(sorted(by_kind.items()))}


def ratchet_of(inv: dict[str, Any]) -> dict[str, Any]:
    modules = {m: len(v) for m, v in inv["sites"].items()}
    return {"total": sum(modules.values()), "byKind": inv["by_kind"], "modules": modules}


def main(argv: list[str]) -> int:
    inv = inventory()
    now = ratchet_of(inv)
    kinds = ", ".join(f"{k} {c}" for k, c in now["byKind"].items()) or "none"
    print(f"Hebrew-only system notes: {now['total']} sites in {len(now['modules'])} modules ({kinds})")
    for m, c in sorted(now["modules"].items(), key=lambda x: (-x[1], x[0])):
        print(f"  {c:4d}  {m}")
    if "--list" in argv:
        for rows in inv["sites"].values():
            for where, kind, text in rows:
                print(f"  {where} [{kind}] {text}")
    if "--ratchet" in argv:
        old = json.loads(RATCHET.read_text(encoding="utf-8")) if RATCHET.exists() else None
        raised = [f"{m}: {old['modules'].get(m, 0)} -> {c}" for m, c in now["modules"].items() if old and c > old["modules"].get(m, 0)]
        if raised and "--allow-raise" not in argv:
            print("refused: the ratchet would go up (write the note as smplwise/sysnote.note(...) with its English in smplwise/sysnote_text.py, "
                  "or pass --allow-raise with a reason in the change note):\n  " + "\n  ".join(raised), file=sys.stderr)
            return 1
        note = ("I18N-SYSNOTES-2630: written by `py -3.12 scripts/i18n_system_notes.py --ratchet` (it only lowers); read by "
                "smplwise_vms/backend/tests/test_i18n_sysnotes_2630.py")
        RATCHET.write_text(json.dumps({"note": note, **now}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        print(f"wrote {RATCHET.relative_to(ROOT).as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
