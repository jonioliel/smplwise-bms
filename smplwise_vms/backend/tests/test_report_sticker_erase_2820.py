"""REPORT-STICKER-2820: erasing a resident takes the telephone number he left on a report from a sticker, however it was typed. The words of
the report and the numbers of other people stay. Every name and number is invented."""
from __future__ import annotations

import pytest
from tenants_gate_world import PHONE_A
from test_customers_2780 import erase, g  # noqa: F401 - the residents' world

from smplwise.db import now_iso
from smplwise.services.tickets import report_stickers

DANA, SOMEBODY = "דנה לוי", "050-000-0177"


def reports(g, *phones: str) -> None:  # noqa: F811
    with g.db.connection() as conn:
        for n, typed in enumerate(phones):
            digits = report_stickers.digits_of(typed)
            conn.execute("INSERT INTO report_sticker_reports(id, sticker_id, draft_id, client_request_id, problem_key, details, phone, last4, at) "
                         "VALUES (?, 's1', 'd1', ?, 'between', ?, ?, ?, ?)", (f"r{n}", f"c{n}", f"מילים {n}", digits, digits[-4:], now_iso()))


def left(g) -> list[tuple]:  # noqa: F811
    with g.db.connection(mode="read") as conn:
        return [tuple(r) for r in conn.execute("SELECT phone, last4, details FROM report_sticker_reports ORDER BY id").fetchall()]


def forms(number: str) -> list[str]:
    """The same number as people type it."""
    digits = report_stickers.digits_of(number)
    local = "0" + digits[3:]
    return [local, f"{local[:3]}-{local[3:6]}-{local[6:]}", f"+972 {digits[3:5]} {digits[5:]}", f"00{digits}"]


def test_the_number_goes_however_it_was_typed_and_the_words_stay(g):  # noqa: F811
    typed = forms(PHONE_A)
    reports(g, *typed, SOMEBODY)
    other = report_stickers.digits_of(SOMEBODY)
    assert len({p for p, _, _ in left(g)}) == 2, "one form of the number is kept"
    erase(g, g.cards[DANA]["id"])
    assert left(g) == [*((None, None, f"מילים {n}") for n in range(len(typed))), (other, other[-4:], f"מילים {len(typed)}")]


@pytest.mark.parametrize("phone", [None, ""])
def test_a_card_without_a_number_changes_no_report(g, phone):  # noqa: F811
    reports(g, SOMEBODY)
    with g.db.connection() as conn:
        conn.execute("UPDATE report_sticker_reports SET phone = ? WHERE id = 'r0'", (phone,))
        conn.execute("UPDATE tenant_cards SET phone = '' WHERE id = ?", (g.cards[DANA]["id"],))
    before = left(g)
    erase(g, g.cards[DANA]["id"])
    assert left(g) == before
