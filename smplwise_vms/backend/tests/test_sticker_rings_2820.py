"""REPORT-STICKER-2820: a serious report from a sticker rings in the quiet hours like any urgent request that waits (INTAKE-URGENT-RINGS-2811), the
first one and one that joins an open draft; an approval right after it does not ring the same person again. FAKES ONLY: the push service, the SMTP
server and the WhatsApp transport of test_intake_urgent_rings_2811.py."""
from __future__ import annotations

import datetime as dt
import time
import uuid

import pytest
from test_intake_urgent_rings_2811 import API, CHANNELS, MAINT, Night, night, statuses, world  # noqa: F401 - `world` and `night` are fixtures

from smplwise.services.tickets import links, report_stickers as rs


LATER = rs.RING_AGAIN_MIN + 1  # a sticker rings once in a quarter of an hour (STICKER-RING-CAP-2830)


class Wall:
    """An elevator's sticker in an installation that is in its quiet hours."""

    def __init__(self, night: Night) -> None:  # noqa: F811
        self.n = night
        night.ok(night.c.patch(f"{API}/settings", json={"maintenance.enabled": "true"}))
        night.intake(stickers=True)
        night.ok(night.c.post(f"{API}/maintenance/stickers", json={"name": "מעלית 2", "place": "קומה 3", "kind": "elevator", "department_id": MAINT}), 201)
        self.code = night.rows("SELECT code FROM report_stickers")[0]["code"]

    def report(self, problem: str, details: str = "", minutes: int = 0, in_danger: str | None = None) -> str:
        """The draft the report is in."""
        rep = rs.Report(problem, "join", details, None, "he", str(uuid.uuid4()), **({"in_danger": in_danger} if in_danger else {}))
        with self.n.db.connection() as conn:
            rs.submit(conn, links.token_hash(self.code), rep, None, dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=minutes))
        self.n.send()
        return self.n.rows("SELECT draft_id FROM report_sticker_reports WHERE client_request_id = ?", rep.client_request_id)[0]["draft_id"]

    def joined(self, did: str) -> list[dict]:
        """The alerts of the reports that joined, the newest first."""
        return self.n.rows("SELECT * FROM notifications WHERE dedupe_key = ? ORDER BY rowid DESC", f"ticket-intake-danger:{did}")


@pytest.fixture()
def wall(night) -> Wall:  # noqa: F811
    return Wall(night)


def test_a_first_serious_report_without_words_rings_in_the_quiet_hours_after_a_yes(wall):
    row = wall.n.waiting(wall.report("between", in_danger="yes"))
    assert row["severity"] == "critical" and statuses(wall.n.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))


def test_an_ordinary_report_is_held(wall):
    row = wall.n.waiting(wall.report("noise"))
    assert row["severity"] == "info" and statuses(wall.n.log(row["id"])) == dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))


@pytest.mark.parametrize("problem, details, answer", [("between", "", "yes"), ("noise", "יש אדם לכוד", None)])
def test_a_serious_report_that_joins_an_open_draft_rings_in_the_quiet_hours(wall, problem, details, answer):
    did = wall.report(problem)
    before = wall.n.ringing()
    assert wall.report(problem, details, minutes=LATER, in_danger=answer) == did
    row = wall.joined(did)[0]
    assert row["severity"] == "critical" and statuses(wall.n.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))
    assert wall.n.ringing() == before + 1
    wall.report(problem, details, minutes=2 * LATER, in_danger=answer)
    assert wall.n.ringing() == before + 2 and len(wall.joined(did)) == 2


def test_a_danger_that_joins_rings_also_where_an_urgent_request_is_not_critical(wall):
    wall.n.tickets_settings(urgent_is_critical=False)
    did = wall.report("between", in_danger="yes")
    wall.report("between", minutes=LATER, in_danger="yes")
    row = wall.joined(did)[0]
    said = statuses(wall.n.log(row["id"]))
    assert row["severity"] == "critical" and said.pop("whatsapp") in (("retry", "rate_limited"), ("sent", None)), "the rule of INTAKE-URGENT-MANAGERS-2820"
    assert said == dict.fromkeys(("email", "webpush"), ("sent", None)), "nothing holds the phone and the e-mail"
    # two messages of one number are 5 to 6 seconds apart, a danger too (WA-DANGER-LIMIT-2820): the second one waits for that and for nothing else
    until = time.monotonic() + 15
    while statuses(wall.n.log(row["id"]))["whatsapp"][0] != "sent" and time.monotonic() < until:
        time.sleep(0.2)
    assert statuses(wall.n.log(row["id"]))["whatsapp"] == ("sent", None)


def test_an_approval_right_after_a_joined_report_does_not_ring_the_same_person_again(wall):
    n = wall.n
    n.joni_manages()
    n.policy({"rule": "ticket_managers"}, "ticket.new_unassigned")
    did = wall.report("noise")  # the draft itself did not ring: the joined report did
    wall.report("noise", "יש אדם לכוד")
    before = n.ringing()
    log = n.log(n.new_ticket(n.approve(did, priority_key="urgent"))["id"])
    assert log[("webpush", "joni")] == log[("whatsapp", "joni")] == ("skipped", "deduped")
    assert log[("webpush", "mona")] == ("sent", None) and n.ringing() == before + 1, "the manager was not told while it waited"
