"""ROLE-NAME-2820 (owner, 25.12.2026): the `system_admin` role has one name wherever a person reads it - "מנהל מערכת", "System administrator".
Read from the sources (docs/design/UI_COPY_RULES.md, "Product name: Arx"). An administrator of Home Assistant, of a site, of a team or of
the home interface is somebody else and keeps their own name."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HE = re.compile(r"מנהלי? ?(?:מערכת )?(?:ה[-־])?(?:VMS|Arx|ARX|SMPLWISE)(?![A-Za-z])|מנהל(?:י)? ה?הרשאות|מנהל ראשון|המנהל הראשון|מנהל[ -]על(?![א-ת])|אדמין")
EN = re.compile(r"\b(?:VMS|Arx|permissions?|installation|super) admin(?:istrator)?s?\b|\bfirst admin(?:istrator)?\b", re.IGNORECASE)
CODE = [*sorted((ROOT / "frontend/src").rglob("*.ts")), *sorted((ROOT / "smplwise_vms/backend/smplwise").rglob("*.py")), *sorted((ROOT / "smplwise_vms/backend/smplwise").glob("*.json"))]
READ = [*sorted((ROOT / "smplwise_vms/translations").glob("*.yaml")), ROOT / "smplwise_vms/DOCS_HE.md", ROOT / "smplwise_vms/DOCS.md", *sorted((ROOT / "docs/user-guide").glob("*/*.md")),
        *sorted((ROOT / "docs/guides").rglob("*.md"))]
WORDS = [*sorted((ROOT / "frontend/src/i18n").rglob("*.ts")), ROOT / "smplwise_vms/backend/smplwise/error_text_en.json", ROOT / "smplwise_vms/backend/smplwise/rbac_text.py"]


def _hits(files: list[Path], names: re.Pattern[str]) -> list[str]:
    assert files
    hits = []
    for p in files:
        text = p.read_text(encoding="utf-8")
        hits += [f"{p.relative_to(ROOT).as_posix()}:{text.count(chr(10), 0, m.start()) + 1}: {m.group(0)}" for m in names.finditer(text)]
    return hits


def test_the_name_of_the_role() -> None:
    from smplwise.rbac_text import ROLES

    roles = json.loads((ROOT / "smplwise_vms/backend/smplwise/roles.json").read_text(encoding="utf-8"))["roles"]
    assert next(r["name_he"] for r in roles if r["id"] == "system_admin") == "מנהל מערכת"
    assert ROLES["system_admin"] == ("מנהל מערכת", "System administrator")


def test_no_text_calls_it_anything_else_in_hebrew() -> None:
    assert _hits(CODE + READ, HE) == []


def test_no_text_calls_it_anything_else_in_english() -> None:
    assert _hits(WORDS + READ, EN) == []
