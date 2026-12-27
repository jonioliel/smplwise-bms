"""STICKER-DANGER-ASK-2830 over INTAKE-URGENT-MANAGERS-2820: a danger that joins a waiting report of a sticker is told to the managers of its
department too, as a later message that makes a request urgent is. FAKES ONLY."""
from __future__ import annotations

import pytest
from test_intake_urgent_managers_2820 import rang
from test_intake_urgent_rings_2811 import night, world  # noqa: F401 - `world` and `night` are fixtures
from test_sticker_rings_2820 import Wall

from smplwise.services.tickets import report_stickers as rs


@pytest.fixture()
def wall(night) -> Wall:  # noqa: F811
    night.managers_too(True)
    return Wall(night)


def managers(wall: Wall, did: str) -> list[dict]:
    """What the managers of the department were told about a report, the newest first. joni = administrator, mona = the department's manager."""
    return wall.n.rows("SELECT * FROM notifications WHERE dedupe_key = ? ORDER BY rowid DESC", f"ticket-intake-managers:{did}")


@pytest.mark.parametrize("problem, words, answer", [("between", "", "yes"), ("between", "יש אדם לכוד", None), ("noise", "יש אדם לכוד", None)])
def test_a_danger_that_joins_a_quiet_report_rings_the_manager_too(wall, problem, words, answer):
    did = wall.report(problem)
    assert managers(wall, did) == [], "an ordinary report is told as before"
    before = wall.n.ringing()
    assert wall.report(problem, words, in_danger=answer) == did
    row, = managers(wall, did)
    assert row["severity"] == "critical" and wall.n.told(row["id"]) == {"mona"} and rang(wall.n, row) == {"mona": ("sent", None)}
    assert wall.n.ringing() == before + 2, "each of them once"


def test_a_danger_that_joins_later_rings_the_manager_again(wall):
    did = wall.report("between", in_danger="yes")
    assert len(managers(wall, did)) == 1
    wall.report("between", in_danger="yes")
    before = wall.n.ringing()
    wall.report("between", in_danger="yes")
    assert wall.n.ringing() == before, "once in a quarter of an hour"
    wall.report("between", in_danger="yes", minutes=rs.RING_AGAIN_MIN + 1)
    rows = managers(wall, did)
    assert wall.n.ringing() == before + 2 and [r["state"] for r in rows] == ["open"] + ["resolved"] * (len(rows) - 1)


def test_a_manager_who_is_an_administrator_too_is_told_of_it_once(wall):
    wall.n.joni_manages()
    did = wall.report("between")
    before = wall.n.ringing()
    wall.report("between", in_danger="yes")
    assert wall.n.told(managers(wall, did)[0]["id"]) == {"mona"} and wall.n.ringing() == before + 2


def test_the_approval_closes_it_and_does_not_ring_the_manager_again(wall):
    n = wall.n
    n.policy({"rule": "ticket_managers"}, "ticket.new_unassigned")
    did = wall.report("between")
    wall.report("between", in_danger="yes")
    before = n.ringing()
    log = n.log(n.new_ticket(n.approve(did))["id"])
    assert log[("webpush", "mona")] == ("skipped", "deduped") and n.ringing() == before
    assert {r["state"] for r in managers(wall, did)} == {"resolved"}
