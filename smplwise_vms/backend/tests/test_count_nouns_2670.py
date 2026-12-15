"""COUNT-NOUNS-2670: a count of one with no noun after it takes the masculine ("{n} נסגרו" -> "1 נסגר"), which reads wrong for something
feminine. The server texts that count requests, cameras and pictures write the noun; every other such text is listed, with what it counts,
in contracts/count_bare_reviewed.json (the frontend's guard, scripts/count_forms_check.mjs, reads the same file)."""
from __future__ import annotations

import ast
import json
import re
from pathlib import Path

import pytest

from smplwise import i18n
from smplwise.count_form import fmt
from smplwise.services import building_report

ROOT = Path(i18n.__file__).resolve().parent
REVIEWED = json.loads((Path(__file__).resolve().parents[3] / "contracts" / "count_bare_reviewed.json").read_text(encoding="utf-8"))["server"]


def _he(key: str, **params: object) -> str:
    import smplwise.main  # noqa: F401 - registers every module's texts

    return str(i18n.t(key, **params))


def _en(key: str, **params: object) -> str:
    import smplwise.main  # noqa: F401

    return i18n.t(key, **params).render("en")


def test_monthly_report_tickets_line_names_the_requests() -> None:
    he, en = building_report.LABELS["he"]["s_tickets"], building_report.LABELS["en"]["s_tickets"]
    assert fmt(he, o=1, c=1, e=1) == "בקשה אחת נפתחה · בקשה אחת נסגרה · בקשה אחת פתוחה"
    assert fmt(he, o=12, c=2, e=0) == "12 בקשות נפתחו · 2 בקשות נסגרו · 0 בקשות פתוחות"
    assert fmt(en, o=1, c=1, e=1) == "1 opened · 1 closed · 1 open"


def test_self_heal_lines_name_the_cameras() -> None:
    assert _he("health.self_heal.detail", attempts=3, recovered=1, waiting=0) == (
        "פועל · 3 הפעלות מחדש ב־24 השעות האחרונות · מצלמה אחת חזרה · 0 בהמתנה")
    assert _he("health.self_heal.detail", attempts=1, recovered=2, waiting=1) == (
        "פועל · הפעלה אחת מחדש ב־24 השעות האחרונות · 2 מצלמות חזרו · 1 בהמתנה")
    assert _he("health.self_heal.escalated", n=1) == " · מצלמה אחת לא חזרה אחרי אתחול"
    assert _he("health.self_heal.escalated", n=4) == " · 4 מצלמות לא חזרו אחרי אתחול"
    assert _en("health.self_heal.escalated", n=1) == " · 1 did not come back after a restart"


def test_event_pictures_line_names_the_pictures() -> None:
    assert _he("health.thumbs.detail", generated=1, failed=1, queued=1, last="") == "תמונה אחת נוצרה · תמונה אחת נכשלה · 1 בתור"
    assert _he("health.thumbs.detail", generated=40, failed=2, queued=0, last="") == "40 תמונות נוצרו · 2 תמונות נכשלו · 0 בתור"
    assert _en("health.thumbs.detail", generated=1, failed=1, queued=1, last="") == "1 created · 1 failed · 1 queued"


def test_portal_intake_line_names_the_requests() -> None:
    assert _he("health.portal.detail", accepted=1, dropped=1, dropped_1h=1, depth=0, max=50) == (
        "בקשה אחת התקבלה · בקשה אחת נפלה (בשעה האחרונה: 1) · תור 0/50")
    assert _he("health.portal.detail", accepted=7, dropped=2, dropped_1h=0, depth=3, max=50) == (
        "7 בקשות התקבלו · 2 בקשות נפלו (בשעה האחרונה: 0) · תור 3/50")


# ---------------------------------------------------------------- the guard: a new text with a bare count is read before it ships

def _texts() -> dict[str, str]:
    import smplwise.main  # noqa: F401

    tpl = json.loads((ROOT / "error_text_tpl_en.json").read_text(encoding="utf-8"))["templates"]
    texts = {e["he"]: f"catalogue {k}" for k, e in i18n.CATALOGUE.items()} | {t: "error_text_tpl_en.json" for t in tpl}
    for p in sorted(ROOT.rglob("*.py")):
        for n in ast.walk(ast.parse(p.read_text(encoding="utf-8"))):
            if isinstance(n, ast.Constant) and isinstance(n.value, str) and re.search("[א-ת]", n.value) and re.search(r"\{\w+\}", n.value):
                texts.setdefault(n.value, f"{p.relative_to(ROOT).as_posix()}:{n.lineno}")
    return {t: w for t, w in texts.items() if re.search("[א-ת]", t)}


def _bare(text: str, name: str) -> bool:
    """The twin of `bare` in scripts/count_forms_check.mjs: a count of one with no noun whose words took the masculine only by default."""
    names = list(dict.fromkeys(re.findall(r"\{(\w+)\}", text)))
    base = dict.fromkeys(names, "#")
    slot = "{" + name + "}"
    before = i18n.fill(text[:text.index(slot)], base)
    one = i18n.fill(text, {**base, name: 1})
    if not one.startswith(before + "1"):
        return False
    plain = i18n.fill(text, {**base, name: 7}).replace(before + "7", before + "1", 1)

    def as_(noun: str, form: str) -> str:
        return i18n.fill(text.replace(slot, f"{slot} {noun}", 1), {**base, name: 1}).replace(form, "1", 1)

    fem = as_("מצלמות", "מצלמה אחת")
    return one != plain and one == as_("חיישנים", "חיישן אחד") and fem not in (one, plain)


def test_every_bare_count_is_reviewed() -> None:
    texts = _texts()
    assert len(texts) > 2000
    found = sorted(f"{w}: {t}" for t, w in texts.items() if t not in REVIEWED and any(_bare(t, n) for n in dict.fromkeys(re.findall(r"\{(\w+)\}", t))))
    assert found == [], "write the noun into the text ('{n} בקשות נסגרו'), or list it in contracts/count_bare_reviewed.json with what it counts"
    assert sorted(t for t in REVIEWED if t not in texts) == [], "a reviewed text no longer exists: remove it from contracts/count_bare_reviewed.json"


@pytest.mark.parametrize("text", sorted(REVIEWED))
def test_a_reviewed_text_says_what_it_counts(text: str) -> None:
    assert REVIEWED[text].strip(), text
