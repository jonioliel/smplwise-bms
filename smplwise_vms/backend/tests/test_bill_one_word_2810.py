"""BILL-ONE-WORD-2810 (docs/changes/BILL-ONE-WORD-2810.md): the document a customer pays is "חשבון" in every word of the server. "חיוב" stays
only for how much is charged, never for the document. The group of meters behind a bill is "קבוצת מונים"."""
from __future__ import annotations

import ast
import json
import re
from pathlib import Path

import smplwise
from smplwise.sysnote_text import NOTES

PKG = Path(smplwise.__file__).parent
WORD = re.compile(r"(?<![א-ת])[בהולמכש]{0,2}חיוב(?:ים|י(?= (?:ה?מים|ה?חשמל)))?(?![א-ת])")
# what issued bills are sealed with: these exact sentences stay in the catalogue, so that a reader in English still gets them in English
SEALED = {he for key, (he, _) in NOTES.items() if key.endswith("_before_2810")}
AMOUNT = re.compile(r"לחיוב \(")  # a column: the part of the usage that is charged


def _said(text: str) -> bool:
    return bool(WORD.search(AMOUNT.sub("", text)))


def _texts(path: Path):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    docs = {id(n.body[0].value) for n in ast.walk(tree) if isinstance(n, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
            and n.body and isinstance(n.body[0], ast.Expr)}
    for n in ast.walk(tree):
        if isinstance(n, ast.JoinedStr):
            yield n.lineno, "".join(v.value if isinstance(v, ast.Constant) else "{}" for v in n.values)
        elif isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs:
            yield n.lineno, n.value


def test_the_scan_sees_the_document_and_not_the_amount_or_a_positive_number():
    for text in ("החיוב לא נמצא.", "חיובים שכבר הונפקו", "חיובי מים: טיוטה מוכנה", "טיוטת תיקון לחיוב זה."):
        assert _said(text), text
    for text in ("המחיר חייב להיות מספר חיובי", "לחיוב (קוט״ש)", "התקופה כבר חויבה", "החשבון לא נמצא"):
        assert not _said(text), text


def test_no_word_of_the_server_calls_the_document_by_the_other_name():
    bad = [f"{p.relative_to(PKG).as_posix()}:{line}: {text[:70]}" for p in sorted(PKG.rglob("*.py")) for line, text in _texts(p) if _said(text) and text not in SEALED]
    for name in ("error_text_en.json", "error_text_tpl_en.json"):
        bad += [f"{name}: {key[:70]}" for key in re.findall(r'"((?:[^"\\]|\\.)*)": "', (PKG / name).read_text(encoding="utf-8")) if _said(key)]
    assert not bad, "\n".join(bad)


def test_only_three_sealed_sentences_keep_the_other_name():
    assert len(SEALED) == 3 and all(_said(text) for text in SEALED)
    assert not [key for key, (he, _) in NOTES.items() if _said(he) and he not in SEALED]


def test_a_missing_bill_and_a_missing_group_of_meters_are_two_sentences():
    english = json.loads((PKG / "error_text_en.json").read_text(encoding="utf-8"))
    assert english["החשבון הזה לא נמצא."] == "This bill was not found."
    assert english["קבוצת המונים לא נמצאה."] == "The account was not found."
    for service in ("energy_billing.py", "water_billing.py"):
        source = (PKG / "services" / service).read_text(encoding="utf-8")
        assert "קבוצת המונים לא נמצאה." in source and '"החשבון לא נמצא."' not in source, service
