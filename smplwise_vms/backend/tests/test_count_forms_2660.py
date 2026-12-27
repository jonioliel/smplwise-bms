"""TEXTS-FLAKES-2660: the server's counted texts read right for one, and for two where Hebrew has a word for it."""
from __future__ import annotations

import ast
import json
import re
from pathlib import Path

import pytest

from smplwise import count_form, i18n

CASES = json.loads((Path(__file__).resolve().parents[3] / "contracts" / "count_forms_cases.json").read_text(encoding="utf-8"))["cases"]


@pytest.mark.parametrize(("text", "params", "want"), CASES, ids=[f"{c[0]}|{c[1]}" for c in CASES])
def test_cases_both_sides_answer_alike(text: str, params: dict, want: str) -> None:
    assert i18n.fill(text, params) == want


# ---------------------------------------------------------------- the guard: no new text that reads wrong for one

ROOT = Path(i18n.__file__).resolve().parent
# RELEASE-2660-FIX: a 1 after "מתוך" is a total and keeps its plural ("1 מתוך 1 מצלמות"); count_form._TOTAL
HE_LEFT = re.compile(r"(?:^|(?<!מתוך)[\s(\"“·:]|(?<=[א-ת])[־-])1[ \u00a0]([א-ת]+(?:ים|ות))(?![א-ת'\"׳״־-])")
EN_AFTER = re.compile(r"(?:^|[^\d.#,:/–A-Za-z-])1((?:[ \u00a0][A-Za-z][A-Za-z-]*){1,4})(?![A-Za-z'’=-])")
# words that end the noun phrase after a number, and verbs that stand after a name
EN_STOP = frozenset((
    "a all an and are as at because before between by can cannot for from had has have if in into is it its no not of off on once only or over per so than that the "
    "their then this to was were when which while will with without does do did still already also always").split(" "))
# a plural after a `{name}` that is right as it is: "<word>": why
ALLOW: dict[str, str] = {
    "costs": "a word after a name ('View {tickets} costs')", "belongs": "a verb after a name", "requires": "a verb after a name", "appears": "a verb after a name",
    "stays": "a verb after a name ('The card of {name} stays')", "covers": "a verb after a number that is a name ('bill {number} covers')",
    "ms": "a unit",
}
# an f-string whose number is never one, by its module, expression and word
ALLOW_F: tuple[str, ...] = (
    "services/bill_message.py: {said} הפרטים",  # a whole sentence, not a count
    "services/energy_billing.py: {n} טיוטות",  # its own text for one beside it
    "services/nvr_capacity.py: {value} זרמים",  # more than half of the recorder's channels
    "services/plan_geometry.py: {len(oid)} תווים",  # longer than the limit
    "services/plan_geometry.py: {second} חופפים",  # an id, not a count
    "services/plan_glass.py: {n} לוחות",  # its own text for one beside it
    "services/schedule_policy.py: {hi} תווים",  # a limit
    "services/storage.py: {len(out['cameras'])} מצלמות",  # a total after "מתוך": keeps its digit and plural (RELEASE-2660-FIX)
)


def _left(out: str, hebrew: bool) -> str:
    """The plural that still stands after a 1, or ''."""
    if hebrew:
        m = HE_LEFT.search(out)
        return m.group(1) if m else ""
    m = EN_AFTER.search(out)
    singular = {*count_form._lexicon().en_noun.values(), *count_form._lexicon().en_verb.values()}  # "bus", "1 carries over"
    for w in (m.group(1) if m else "").strip().lower().split():
        if w in EN_STOP or w in singular:
            return ""
        if re.search(r"[^su]s$", w):
            return w
    return ""


def _wrong_for_one(text: str) -> list[str]:
    names = list(dict.fromkeys(re.findall(r"\{(\w+)\}", text)))
    found = (_left(i18n.fill(text, {**dict.fromkeys(names, "#"), n: 1}), bool(re.search("[א-ת]", text))) for n in names)
    return [w for w in found if w and w not in ALLOW]


def _modules() -> list[tuple[str, ast.Module]]:
    return [(p.relative_to(ROOT).as_posix(), ast.parse(p.read_text(encoding="utf-8"))) for p in sorted(ROOT.rglob("*.py"))]


def test_no_text_keeps_a_plural_after_one() -> None:
    """The catalogue, the error texts in both languages, and every `{slot}` text written in a module (the reports' label tables)."""
    import smplwise.main  # noqa: F401 - registers every module's texts

    tpl = json.loads((ROOT / "error_text_tpl_en.json").read_text(encoding="utf-8"))["templates"]
    texts = {t: f"catalogue {k}" for k, e in i18n.CATALOGUE.items() for t in e.values()} | {t: "error_text_tpl_en.json" for pair in tpl.items() for t in pair}
    for name, tree in _modules():
        for n in ast.walk(tree):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and re.search("[א-ת]", n.value) and re.search(r"\{\w+\}", n.value):
                texts.setdefault(n.value, f"{name}:{n.lineno}")
    assert len(texts) > 2000
    found = [f"{where}: 1 {w} - {t[:90]}" for t, where in texts.items() for w in _wrong_for_one(t)]
    assert found == [], "add the word to frontend/src/i18n/count-words.ts (then node scripts/count_forms_check.mjs --sync)"


def test_no_f_string_writes_a_plural_beside_a_count() -> None:
    """`f"{n} חורים"` never takes the form of one: write `counted(n, "חורים")`. A constant (`{MAX_TAGS} תגיות`) is not a count."""
    found = []
    for name, tree in _modules():
        for n in ast.walk(tree):
            for a, b in zip(n.values, n.values[1:]) if isinstance(n, ast.JoinedStr) else ():
                if not (isinstance(a, ast.FormattedValue) and isinstance(b, ast.Constant)):
                    continue
                m = re.match(r"[ \u00a0]([א-ת]+(?:ים|ות))(?![א-ת'\"׳״־-])", b.value)
                value = ast.unparse(a.value)
                if m and not re.search(r"\b[A-Z][A-Z_0-9]{2,}\b", value):
                    found.append(f"{name}: {{{value}}} {m.group(1)}")
    assert sorted(set(found)) == sorted(ALLOW_F), "use count_form.counted(n, '<plural>')"
