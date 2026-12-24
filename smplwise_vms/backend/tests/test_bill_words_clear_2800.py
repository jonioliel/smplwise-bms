"""BILL-WORDS-CLEAR-2800 (docs/changes/BILL-WORDS-CLEAR-2800.md): a turnover that is stopped by a bill or a draft sends to the page where they
are. The tab of the bills is "חיובים"; "חשבונות" is the tab beside it, of the accounts."""
from __future__ import annotations

import re
from pathlib import Path

import pytest

from smplwise.services import customer_turnover, turnover_hour  # noqa: F401 - they register their words

SERVICES = Path(customer_turnover.__file__).parent


@pytest.mark.parametrize(("file", "codes"), [("customer_turnover.py", ("billed_after", "draft_after", "correction_after")),
                                             ("turnover_hour.py", ("billed_whole_day", "correction_whole_day"))])
def test_what_is_in_the_way_is_looked_for_on_the_page_of_the_bills(file, codes):
    source = (SERVICES / file).read_text(encoding="utf-8")
    assert "במסך החשבונות" not in source
    for code in codes:
        said = re.search(rf'^    "{code}": \((.*?)\),$', source, re.M | re.S)
        assert said and "במסך החיובים" in said[1] and "on the bills screen" in said[1], code


def test_the_page_is_named_as_its_tab():
    nav = (Path(__file__).resolve().parents[3] / "frontend/src/shell/nav.ts").read_text(encoding="utf-8")
    for medium in ("electricity", "water"):
        assert f"{{ id: 'bills', label: tr('חיובים'), href: '#/infra/{medium}/bills' }}" in nav
