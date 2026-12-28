"""STICKER-RING-CAP-2830 (docs/changes/STICKER-RING-CAP-2830.md): how often the reports of stickers ring. A first danger always rings; the reports past
the limit wait in the queue as urgent as before, and the staff is told once. FAKES ONLY, invented data."""
from __future__ import annotations

import datetime as dt
import uuid

import pytest
from test_intake_urgent_rings_2811 import API, CHANNELS, MAINT, Night, night, statuses, world  # noqa: F401 - `world` and `night` are fixtures
from test_notify_whatsapp import KEY

from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import notify, notify_whatsapp as wa
from smplwise.services.tickets import links, public_sticker, report_stickers as rs

NEW = "ticket.intake_new"
TRAPPED = "יש אדם לכוד"
START = dt.datetime.now(dt.timezone.utc)


class House:
    """Stickers of elevators in an installation that is in its quiet hours. Time is minutes from the start of the test."""

    def __init__(self, night: Night) -> None:  # noqa: F811
        self.n = night
        night.ok(night.c.patch(f"{API}/settings", json={"maintenance.enabled": "true"}))
        night.intake(stickers=True)
        self.a = self.sticker("מעלית 1")

    def sticker(self, name: str, kind: str = "elevator") -> str:
        return self.n.ok(self.n.c.post(f"{API}/maintenance/stickers", json={"name": name, "place": "", "kind": kind, "department_id": MAINT}), 201)["id"]

    def report(self, sticker: str, at: float = 0, problem: str = "between", *, mode: str = "join", words: str = "", answer: str | None = "yes", phone: str | None = None,
               net: str | None = None) -> bool:
        """Whether it rang."""
        code, = self.n.rows("SELECT code_hash FROM report_stickers WHERE id = ?", sticker)
        before = len(self.rings())
        with self.n.db.connection() as conn:
            rs.submit(conn, code["code_hash"], rs.Report(problem, mode, words, None, "he", str(uuid.uuid4()), answer), None, START + dt.timedelta(minutes=at), who=(phone, net))
        return len(self.rings()) > before

    def rings(self) -> list[dict]:
        return self.n.rows("SELECT * FROM notifications WHERE source = ? AND severity = 'critical' AND dedupe_key NOT LIKE 'ticket-intake-stickers%' ORDER BY rowid", NEW)

    def notes(self, sticker: str | None = None) -> list[dict]:
        """What the staff was told of the limit: of one sticker, or of all of them together."""
        return self.n.rows("SELECT * FROM notifications WHERE source = ? AND dedupe_key = ? ORDER BY rowid", NEW, f"ticket-intake-stickers{f':{sticker}' if sticker else '-all'}")

    def open(self) -> list[dict]:
        return self.n.rows("SELECT * FROM ticket_intake_drafts WHERE state = 'open' ORDER BY rowid")

    def decide(self, what: str) -> None:
        for d in self.open():
            url = f"{API}/tickets/intake/drafts/{d['id']}"
            body = {"revision": d["revision"], **({"reason": "spam"} if what == "reject" else {})}
            self.n.ok(self.n.c.post(f"{url}/{what}", json=body))

    def minute(self, at: float) -> bool:
        """The worker's minute: whether something that waited rang."""
        with self.n.db.connection() as conn:
            return bool(rs.ring_waiting(conn, START + dt.timedelta(minutes=at)))

    def step(self, at: float) -> None:
        with self.n.db.connection() as conn:
            rs.janitor(conn, START + dt.timedelta(minutes=at), None)


@pytest.fixture()
def h(night) -> House:  # noqa: F811
    return House(night)


# ---------------------------------------------------------------- the first one


@pytest.mark.parametrize("mode, problem, words, answer", [
    ("ask", "between", "", "yes"), ("ask", "between", TRAPPED, None), ("ask", "between", TRAPPED, "no"), ("ask", "noise", TRAPPED, None), ("ask", "other", TRAPPED, None),
    ("always", "between", "", None), ("always", "noise", TRAPPED, None), ("never", "between", TRAPPED, None), ("never", "noise", TRAPPED, None)])
def test_the_first_danger_rings_at_once_on_every_channel(h, mode, problem, words, answer):
    h.n.intake(stickers=True, sticker_night_ring=mode)
    assert h.report(h.a, 0, problem, words=words, answer=answer)
    h.n.send()
    assert statuses(h.n.log(h.rings()[0]["id"])) == dict.fromkeys(CHANNELS, ("sent", None))


def test_the_first_danger_rings_after_any_number_of_ordinary_reports(h):
    for i in range(40):
        assert not h.report(h.a, i, "noise", answer=None, phone="p")
    assert h.report(h.a, 41, "noise", words=TRAPPED, phone="p") and h.notes(h.a) == []


@pytest.mark.parametrize("mode, problem", [("never", "between"), ("ask", "noise"), ("always", "noise")])
def test_an_answer_where_nothing_was_asked_changes_nothing(h, mode, problem):
    h.n.intake(stickers=True, sticker_night_ring=mode)
    assert not h.report(h.a, 0, problem) and not h.report(h.a, 1, problem)
    assert h.n.rows("SELECT * FROM report_sticker_rings") == [] and "safety" not in h.open()[0]["flags"]
    assert h.report(h.a, 2, problem, words=TRAPPED), "and takes no ring of a danger that comes later"


# ---------------------------------------------------------------- between two rings


@pytest.mark.parametrize("mode", ["join", "separate"])
def test_the_quarter_of_an_hour_is_of_the_sticker_and_not_of_the_problem(h, mode):
    assert h.report(h.a, 0, mode=mode)
    assert not any(h.report(h.a, 1 + i, p, mode=mode, words=TRAPPED) for i, p in enumerate(("between", "noise", "door", "light", "other", "no_come")))
    assert {d["urgency_key"] for d in h.open()} == {"urgent"} and all("safety" in d["flags"] for d in h.open()), "in the queue nothing changes"
    assert h.notes(h.a) == [], "somebody was rung a moment ago"
    assert h.report(h.a, rs.RING_AGAIN_MIN + 1, "noise", mode=mode, words=TRAPPED)


@pytest.mark.parametrize("what", ["reject", "approve"])
def test_a_decision_does_not_start_the_count_again(h, what):
    assert h.report(h.a, 0)
    for i in range(1, 8):
        h.decide(what)
        assert not h.report(h.a, i)
    h.decide(what)
    assert h.report(h.a, rs.RING_AGAIN_MIN + 1)
    for i in range(2, 12):
        h.decide(what)
        h.report(h.a, i * (rs.RING_AGAIN_MIN + 1))
    assert len(h.rings()) == rs.RINGS_PER_STICKER and len(h.notes(h.a)) == 1


@pytest.mark.parametrize("what", ["reject", "approve", None])
def test_somebody_else_rings_at_once_a_moment_after_a_ring(h, what):
    assert h.report(h.a, 0, phone="p", net="n")
    if what:
        h.decide(what)
    assert h.report(h.a, 5, words=TRAPPED, phone="q", net="m")
    h.n.send()
    assert statuses(h.n.log(h.rings()[-1]["id"]))["webpush"] == ("sent", None)


@pytest.mark.parametrize("what", ["reject", "approve"])
def test_the_same_phone_after_a_decision_rings_once_when_the_quarter_is_over(h, what):
    assert h.report(h.a, 0, phone="p", net="n")
    h.decide(what)
    assert not h.report(h.a, 5, words=TRAPPED, phone="p", net="n") and not h.report(h.a, 6, "noise", words=TRAPPED, phone="p", net="n")
    assert not h.minute(14)
    assert h.minute(rs.RING_AGAIN_MIN + 1) and not h.minute(rs.RING_AGAIN_MIN + 2) and not h.minute(3 * rs.RING_AGAIN_MIN), "one ring for all that waited"
    h.n.send()
    assert len(h.rings()) == 2 and statuses(h.n.log(h.rings()[-1]["id"]))["webpush"] == ("sent", None)


def test_when_the_rings_for_others_are_used_somebody_else_waits_for_the_quarter(h):
    assert [h.report(h.a, i, phone=f"p{i}", net=f"n{i}") for i in range(4)] == [True, True, True, False]
    assert not h.minute(10) and h.minute(18), "also in a draft that rang: he is not one of those who rang"


def test_what_was_decided_before_its_ring_does_not_ring(h):
    assert h.report(h.a, 0) and not h.report(h.a, 1)
    h.decide("reject")
    assert not h.minute(20) and h.n.rows("SELECT * FROM report_sticker_rings WHERE kind = 'wait'") == []


@pytest.mark.parametrize("who", [("p", "n"), ("q", "m")])
def test_a_danger_that_joined_a_moment_ago_is_seen_before_the_draft_is_decided(h, who):
    assert h.report(h.a, 0, phone="p", net="n")
    seen, = h.open()
    h.report(h.a, 1, words=TRAPPED, phone=who[0], net=who[1])
    url = f"{API}/tickets/intake/drafts/{seen['id']}/reject"
    r = h.n.c.post(url, json={"revision": seen["revision"], "reason": "spam"})
    assert r.status_code == 409 and r.json()["code"] == "draft_changed"
    again, = h.open()
    for i in range(20):
        h.report(h.a, 2 + i / 10, words=TRAPPED, phone=f"x{i}", net=who[1])
    assert h.open()[0]["revision"] <= again["revision"] + 1, "and a flood does not hold the decision back"
    now, = h.open()
    assert h.n.c.post(url, json={"revision": now["revision"], "reason": "spam"}).status_code == 200
    assert not h.minute(20)


@pytest.mark.parametrize("how", ["off", "removed", "stickers", "module"])
def test_what_is_turned_off_does_not_ring_later(h, how):
    assert h.report(h.a, 0) and not h.report(h.a, 5, "noise", words=TRAPPED)
    if how == "off":
        h.n.ok(h.n.c.post(f"{API}/maintenance/stickers/{h.a}/state", json={"on": False}))
    elif how == "removed":
        h.n.ok(h.n.c.delete(f"{API}/maintenance/stickers/{h.a}"))
    elif how == "stickers":
        h.n.intake(stickers=False)
    else:
        h.n.ok(h.n.c.patch(f"{API}/settings", json={"maintenance.enabled": "false"}))
    assert not h.minute(20) and h.n.rows("SELECT * FROM report_sticker_rings WHERE kind = 'wait'") == []


def test_who_waits_again_after_a_ring_for_somebody_else_still_rings(h):
    assert h.report(h.a, 0, phone="p", net="n") and not h.report(h.a, 1, phone="p", net="n")
    assert h.report(h.a, 2, phone="q", net="m") and not h.report(h.a, 3, phone="p", net="n")
    assert not h.minute(16) and h.minute(18) and not h.minute(40)


def test_what_waits_is_under_the_same_limits(h):
    for i in range(40):
        h.report(h.a, i * 4, mode="separate", words=TRAPPED)
        h.minute(i * 4 + 1)
    assert len(h.rings()) == rs.RINGS_PER_STICKER and len(h.notes(h.a)) == 1


def test_the_worker_rings_what_waits_every_minute(h, monkeypatch):
    from smplwise.services.tickets import messaging

    assert h.report(h.a, -20) and not h.report(h.a, -10, "noise", words=TRAPPED)
    before = len(h.rings())
    monkeypatch.setattr(messaging.RUNTIME, "db", h.n.db)
    monkeypatch.setattr(messaging.RUNTIME, "_last_watch", 0.0)
    assert messaging.RUNTIME.outbox is not None
    messaging.RUNTIME.run_once(START)
    assert len(h.rings()) == before + 1


# ---------------------------------------------------------------- a night


def test_somebody_else_rings_at_a_sticker_that_is_over_its_limit_and_then_the_staff_is_told_again(h):
    for i in range(10):
        h.report(h.a, i * 16, phone=f"p{i}", net="n")
    assert len(h.rings()) == 4 and len(h.notes(h.a)) == 1
    assert h.report(h.a, 200, phone="q", net="m") and h.report(h.a, 201, phone="r", net="k"), "at once"
    assert len(h.rings()) == rs.RINGS_PER_STICKER + rs.RINGS_FOR_OTHERS == 6
    seen = []
    for at, net in ((230, "j"), (240, "i"), (260, "j"), (295, "i"), (300, "j"), (400, "j"), (470, "n"), (480, "n")):
        assert not h.report(h.a, at, phone=net, net=net)
        seen.append(len(h.notes(h.a)))
    assert seen == [2, 2, 2, 3, 3, 3, 3, 4], "not silence, and not more than once an hour, or in three hours for the same network"


def used_up(h) -> None:
    """The 4 rings, what the staff was told at the 64th minute, and the 2 rings for others."""
    for i in range(5):
        h.report(h.a, i * 16, phone="p", net="n")
    assert h.report(h.a, 70, phone="q", net="m") and h.report(h.a, 71, phone="r", net="k") and len(h.notes(h.a)) == 1


def test_somebody_new_just_after_the_staff_was_told_is_told_of_too_without_another_report(h):
    used_up(h)
    assert not h.report(h.a, 90, "noise", words=TRAPPED, phone="s", net="j")
    assert not h.minute(120) and len(h.notes(h.a)) == 1
    h.minute(126)
    assert len(h.notes(h.a)) == 2 and len(h.rings()) == 6
    for m in range(127, 400, 7):
        h.minute(m)
    assert len(h.notes(h.a)) == 2, "once for him"


def test_a_request_that_was_decided_before_the_staff_was_told_is_not_told_of(h):
    used_up(h)
    assert not h.report(h.a, 90, "noise", words=TRAPPED, phone="s", net="j")
    h.decide("reject")
    h.minute(126)
    assert len(h.notes(h.a)) == 1 and h.n.rows("SELECT * FROM report_sticker_rings WHERE kind = 'wait'") == []


def test_a_new_sticker_while_all_of_them_are_over_the_limit_waits_for_the_next_alert(h):
    lifts = [h.a, *(h.sticker(f"מעלית {i}") for i in range(2, rs.RINGS_IN_ALL[1] + 4))]
    assert sum(h.report(s, i, phone=f"p{i}", net=f"n{i}") for i, s in enumerate(lifts)) == rs.RINGS_IN_ALL[1]
    assert len(h.notes()) == 1 and len(h.n.rows("SELECT * FROM report_sticker_rings WHERE kind = 'wait'")) == 2
    h.minute(60)
    assert len(h.notes()) == 1
    h.minute(90)
    h.minute(91)
    assert len(h.notes()) == 2, "one for all that waited"
    assert h.n.rows("SELECT * FROM report_sticker_rings WHERE kind = 'wait'") == []


def test_what_waits_is_not_forgotten_by_the_hourly_step(h):
    used_up(h)
    assert not h.report(h.a, 90, "noise", words=TRAPPED, phone="s", net="j")
    h.step(90 + 13 * 60)
    assert h.minute(90 + 13 * 60), "the server slept all night: he rings now"


def test_changing_the_network_has_an_end(h):
    for i in range(700):
        h.report(h.a, i, phone=f"p{i}", net=f"n{i}")
        h.minute(i + 0.5)
    assert len(h.rings()) <= rs.RINGS_PER_STICKER + rs.RINGS_FOR_OTHERS and len(h.notes(h.a)) <= 12


def test_a_second_alert_of_a_sticker_is_not_closed_by_the_end_of_the_first(h):
    for i in range(5):
        h.report(h.a, i * 16)
    for i in range(6):
        h.report(h.a, 725 + i * 16)
    assert [x["state"] for x in h.notes(h.a)] == ["resolved", "open"]
    h.step(725 + 6 * 16)
    assert [x["state"] for x in h.notes(h.a)] == ["resolved", "open"]


def test_a_night_of_one_sticker_has_an_end_and_the_staff_is_told(h):
    kinds = ("between", "noise", "door", "light")
    for i in range(47):  # every quarter of an hour, twelve hours
        h.report(h.a, i * 15.2, kinds[i % 4], words=TRAPPED, phone=f"p{i}")
    assert len(h.rings()) == rs.RINGS_PER_STICKER == 4
    note = h.notes(h.a)[-1]
    assert len(h.notes(h.a)) <= 4, "and again only after three hours"
    assert note["severity"] == "critical" and "מעלית 1" in note["title"] and note["link"] == rs.STICKERS_LINK and "לכבות" in note["body"] and h.notes() == []
    assert sum(d["report_count"] for d in h.open()) == 47 and all(d["urgency_key"] == "urgent" for d in h.open()), "every report is in the queue"
    assert h.report(h.a, 47 * 15.2 + 60), "and the next night rings"


def test_what_the_staff_is_told_rings_and_reaches_the_manager_of_the_department(h):
    h.n.managers_too(True)
    h.n.joni_manages()
    for i in range(rs.RINGS_PER_STICKER + 1):
        h.report(h.a, i * 16, mode="separate")
    h.n.send()
    note, = h.notes(h.a)
    assert h.n.log(note["id"])[("webpush", "joni")] == ("sent", None)
    also, = h.n.rows("SELECT * FROM notifications WHERE dedupe_key = ?", f"ticket-intake-stickers:{h.a}:managers")
    assert h.n.told(also["id"]) == {"mona"} and h.n.log(also["id"])[("webpush", "mona")] == ("sent", None) and also["link"] != note["link"]


def test_the_count_is_in_the_database(h):
    for i in range(rs.RINGS_PER_STICKER):
        assert h.report(h.a, i * 16)
    with h.n.db.connection() as conn:  # the drafts and their reports are gone, as after their retention
        conn.execute("DELETE FROM report_sticker_reports")
        conn.execute("DELETE FROM ticket_intake_drafts")
    assert not h.report(h.a, 100)
    h.step(rs.NIGHT.total_seconds() / 60 + 200)
    assert h.n.rows("SELECT * FROM report_sticker_rings") == [] and h.notes(h.a)[0]["state"] == "resolved"


# ---------------------------------------------------------------- other stickers


def test_another_sticker_rings_whatever_the_first_one_used(h):
    others = [h.sticker(f"מעלית {i}") for i in range(2, 9)]
    for i in range(40):
        h.report(h.a, i * 15.2, phone="p")
    for i, s in enumerate(others[:-1]):
        assert h.report(s, 610 + i, phone=f"q{i}")
    assert h.report(others[-1], 620, phone="p"), "also from the same phone"


def test_a_sticker_that_did_not_ring_has_a_place_when_the_others_used_theirs(h, monkeypatch):
    monkeypatch.setattr(rs, "RINGS_IN_ALL", (4, 6))
    b, c, d = (h.sticker(f"מעלית {i}") for i in (2, 3, 4))
    assert [h.report(s, t) for t in (0, 16) for s in (h.a, b)] == [True] * 4
    assert not h.report(h.a, 32) and len(h.notes()) == 1, "a sticker that rang waits for the place kept to the others"
    assert not h.report(b, 33) and len(h.notes()) == 1
    assert h.report(c, 34) and h.report(d, 35)


def test_over_the_limit_of_all_a_sticker_that_did_not_ring_is_told_of_once_an_hour(h, monkeypatch):
    monkeypatch.setattr(rs, "RINGS_IN_ALL", (1, 2))
    b, c, d = (h.sticker(f"מעלית {i}") for i in (2, 3, 4))
    assert h.report(h.a, 0) and h.report(b, 1)
    assert [len(h.notes()) for s, t in ((c, 2), (d, 3), (c, 50), (d, 63), (c, 64)) if not h.report(s, t)] == [1, 1, 1, 2, 2]
    h.n.send()
    assert [(n["state"], n["severity"]) for n in h.notes()] == [("resolved", "critical"), ("open", "critical")]
    assert len(h.open()) == 4 and {x["urgency_key"] for x in h.open()} == {"urgent"}


def test_a_first_danger_over_the_limit_of_all_reaches_the_staff_and_the_reporter_is_told_only_that_it_came(h, s4, monkeypatch):
    from test_report_sticker_2820 import code_of, make, on, report, rows

    monkeypatch.setattr(rs, "RINGS_IN_ALL", (0, 0))
    assert not h.report(h.a, 0)
    h.n.send()
    note, = h.notes()
    assert statuses(h.n.log(note["id"])) == dict.fromkeys(CHANNELS, ("sent", None)) and "לבדוק את התור עכשיו" in note["body"]
    waits = h.n.waiting(h.open()[0]["id"])
    assert (waits["title"], waits["severity"]) == ("פנייה דחופה ממתינה לאישור", "info") and statuses(h.n.log(waits["id"])) == dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))
    on(s4)
    c, code = s4.public()[0], code_of(make(s4).json())
    said = report(c, code, "between", in_danger="yes")
    assert said.status_code == 200 and said.json() == {"state": "received"}, "the same words as every report: nothing about an alert"
    assert rows(s4, "SELECT kind FROM report_sticker_rings") == [{"kind": "full"}]


def test_what_is_told_of_a_sticker_goes_out_once_and_not_for_every_report(h):
    for i in range(rs.RINGS_PER_STICKER):
        assert h.report(h.a, i * 16)
    for i in range(30):
        at = 80 + i * 5.5
        assert not h.report(h.a, at, ("between", "noise", "door")[i % 3], words=TRAPPED, mode=("join", "separate")[i % 2])
        assert len(h.notes(h.a)) == 1
    assert not h.report(h.a, 262) and len(h.notes(h.a)) == 2, "three hours later: another person on the same network looks the same"
    assert not h.report(h.a, 300) and len(h.notes(h.a)) == 2
    h.n.send()
    assert h.notes(h.a)[-1]["count"] == 1 and h.n.log(h.notes(h.a)[-1]["id"])[("webpush", "joni")] == ("sent", None)


def test_a_new_start_of_the_server_does_not_start_the_count_again(settings):
    from fastapi.testclient import TestClient
    from smplwise.main import create_app

    def rows_of(app) -> list[tuple]:
        with app.state.db.connection(mode="read") as conn:
            return [tuple(r) for r in conn.execute("SELECT sticker_id, kind, at FROM report_sticker_rings ORDER BY id")]

    def verdicts(app, *minutes: int) -> list[str]:
        with app.state.db.connection() as conn:
            return [rs._ring_verdict(conn, {"id": "s1"}, "d1", ("p", "n"), START + dt.timedelta(minutes=m)) for m in minutes]

    with TestClient(create_app(settings)) as c:
        assert verdicts(c.app, 0, 16, 32) == ["ring"] * 3
        kept = rows_of(c.app)
    with TestClient(create_app(settings)) as c:
        assert rows_of(c.app) == kept and len(kept) == 3
        assert verdicts(c.app, 40, 48, 64, 80) == ["wait", "ring", "many", "wait"]
    with TestClient(create_app(settings)) as c:
        assert verdicts(c.app, 96) == ["waiting"]
        with c.app.state.db.connection() as conn:
            row, = conn.execute("SELECT id FROM report_sticker_rings WHERE kind = 'wait' AND at > ?", (rs.iso_s(START + dt.timedelta(minutes=64)),)).fetchall()
            again = [rs._ring_verdict(conn, {"id": "s1"}, "d1", ("p", "n"), START + dt.timedelta(minutes=m), row["id"]) for m in (243, 245, 246)]
        assert again == ["waiting", "many", "told"], "three hours after the first alert, which the run before counted"


def test_one_phone_has_a_limit_over_all_the_stickers(h):
    lifts = [h.a, *(h.sticker(f"מעלית {i}") for i in range(2, 13))]
    assert [h.report(s, i, phone="p") for i, s in enumerate(lifts)] == [True] * rs.RINGS_PER_PHONE[1] + [False] * (12 - rs.RINGS_PER_PHONE[1])
    assert len(h.notes()) == 1
    assert h.report(lifts[-1], 20, phone="q"), "another phone rings there"
    assert not h.report(lifts[0], 21, phone="p") and h.report(lifts[0], 22, phone="q")


def test_one_network_leaves_room_for_the_others(h):
    lifts = [h.a, *(h.sticker(f"מעלית {i}") for i in range(2, 16))]
    assert sum(h.report(s, i, phone=f"p{i}", net="n") for i, s in enumerate(lifts)) == rs.RINGS_PER_NETWORK[1] == rs.RINGS_IN_ALL[1] // 2
    assert h.report(lifts[-1], 20, phone="q", net="m")


def test_the_most_a_night_can_ring(h):
    lifts = [h.a, *(h.sticker(f"מעלית {i}") for i in range(2, 41))]
    for t in range(0, 700, 16):
        for i, s in enumerate(lifts):
            h.report(s, t + i / 60, phone=f"p{t}-{i}")
    told = h.n.rows("SELECT COUNT(*) AS n FROM report_sticker_rings WHERE kind IN ('many', 'full')")[0]["n"]
    assert len(h.rings()) <= rs.RINGS_IN_ALL[1] and told <= rs.TOLD_FREE + 12


# ---------------------------------------------------------------- what the manager does


def test_turning_a_sticker_off_closes_what_was_told_and_a_new_code_rings_again(h):
    b = h.sticker("מעלית 2")
    for s in (h.a, b):
        for i in range(rs.RINGS_PER_STICKER + 1):
            h.report(s, i * 16)
    h.n.ok(h.n.c.post(f"{API}/maintenance/stickers/{h.a}/state", json={"on": False}))
    h.n.ok(h.n.c.post(f"{API}/maintenance/stickers/{b}/replace"))
    assert h.notes(h.a)[0]["state"] == h.notes(b)[0]["state"] == "resolved"
    h.n.ok(h.n.c.post(f"{API}/maintenance/stickers/{h.a}/state", json={"on": True}))
    assert not h.report(h.a, 90) and h.report(b, 90)


# ---------------------------------------------------------------- WhatsApp


def test_alerts_of_stickers_do_not_use_up_the_whatsapp_allowance_of_the_others(h):
    n = h.n
    with n.db.connection() as conn:
        mr.store_doc(conn, ma.MappingDoc(2, (ma.Account(KEY, "discovered", label="משרד", pacing=ma.Pacing(per_recipient_danger_hour=4)),), {wa.USE_KEY: KEY}))
    assert h.report(h.a, 0)
    n.send()
    row, = n.rows("SELECT * FROM messaging_send_ledger")
    assert row["use_key"] == wa.STICKER_KEY
    cols = [k for k in row if k != "id"]
    with n.db.connection() as conn:
        for i in range(1, 21):  # twenty more in the last hour, and none in the last seconds
            at = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=2 * i)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
            conn.execute(f"INSERT INTO messaging_send_ledger({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", [at if k == "at" else row[k] for k in cols])
        conn.execute("DELETE FROM messaging_send_ledger WHERE id = ?", (row["id"],))
        other = notify.emit(conn, notify.Signal(source=NEW, subject_kind="system", subject_id=None, dedupe_key="another", severity="critical", params={"title": "אחר", "body": "אחר"}))
    n.send()
    assert statuses(n.log(other)) == dict.fromkeys(CHANNELS, ("sent", None))


def test_the_gate_counts_the_alerts_of_stickers_apart():
    gate, p = ma.PacingGate(ma.MemorySendLedger()), ma.Pacing(min_gap_s=5, jitter_s=0, per_recipient_danger_hour=4)

    def take(minute: int, use: str) -> str | None:
        at = dt.datetime(2026, 12, 26, 1, minute, tzinfo=dt.timezone.utc)
        return gate.reserve(account_key="a", pacing=p, use_key=use, recipient_key="one", kind="message", now=at)[0].reason

    most = ma.STICKER_RECIPIENT_HOUR
    assert [take(m, wa.STICKER_KEY) for m in range(most + 1)] == [None] * most + ["recipient_sticker"]
    assert [take(m, wa.DANGER_KEY) for m in range(20, 25)] == [None] * 4 + ["recipient_danger"]
    assert [take(m, wa.USE_KEY) for m in range(30, 35)] == [None] * 4 + ["recipient"]


# ---------------------------------------------------------------- what is kept


def test_a_phone_is_kept_only_as_a_keyed_hash_and_is_the_same_at_every_sticker(monkeypatch, s4):
    from test_report_sticker_2820 import code_of, make, on, report, rows

    on(s4)
    c = s4.public(peer="198.51.100.7")[0]
    for name in ("א", "ב"):
        assert report(c, code_of(make(s4, name=name).json()), "between", in_danger="yes", ua="Phone Z").status_code == 200
    first, second = rows(s4, "SELECT * FROM report_sticker_rings")
    assert (first["phone_key"], first["net_key"]) == (second["phone_key"], second["net_key"]) and first["phone_key"] != first["net_key"]
    assert all(len(first[k]) == 16 and int(first[k], 16) >= 0 for k in ("phone_key", "net_key"))
    assert first["phone_key"] != links.client_key(public_sticker._PROCESS_KEY, "198.51.100.0/24", "ring|Phone Z") and "198.51" not in str(first) and "Phone" not in str(first)


from test_report_sticker_2820 import s4  # noqa: E402, F401 - a fixture


# ---------------------------------------------------------------- a new start (last: another installation takes the place of the one above)


def test_what_waits_still_rings_after_a_new_start_of_the_server(settings):
    from fastapi.testclient import TestClient
    from smplwise.main import create_app

    def put(app, at: float, problem: str, net: str = "n") -> None:
        with app.state.db.connection() as conn:
            rs.submit(conn, "h1", rs.Report(problem, "join", TRAPPED, None, "he", str(uuid.uuid4())), None, START + dt.timedelta(minutes=at), who=(net, net))

    def told(conn) -> int:
        """The alerts about many reports that the staff really got."""
        return conn.execute("SELECT COUNT(*) FROM notifications WHERE dedupe_key = 'ticket-intake-stickers:s1'").fetchone()[0]

    with TestClient(create_app(settings)) as c:
        c.patch(f"{API}/settings", json={"maintenance.enabled": "true"})
        with c.app.state.db.connection() as conn:
            conn.execute("INSERT INTO report_stickers(id, code, code_hash, name, place, kind, department_id, created_by, created_at) VALUES ('s1','c','h1','מעלית','','elevator',?,'t',?)", (MAINT, "2026-01-01T00:00:00Z"))
            conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('tickets.enabled', 'true')")
        rev = c.get(f"{API}/tickets/settings").json()["revision"]
        assert c.put(f"{API}/tickets/settings", json={"revision": rev, "intake": {"enabled": True, "stickers": True, "default_department": MAINT}}).status_code == 200
        put(c.app, 0, "between")
        put(c.app, 5, "noise")
    with TestClient(create_app(settings)) as c:
        with c.app.state.db.connection() as conn:
            assert rs.ring_waiting(conn, START + dt.timedelta(minutes=10)) == 0
            assert rs.ring_waiting(conn, START + dt.timedelta(minutes=16)) == 1
        for at, net in ((32, "n"), (48, "n"), (64, "n"), (65, "m"), (66, "k"), (90, "j")):
            put(c.app, at, "door", net)
    with TestClient(create_app(settings)) as c, c.app.state.db.connection() as conn:
        assert told(conn) == 1 and rs.ring_waiting(conn, START + dt.timedelta(minutes=123)) == 0 and told(conn) == 1
        assert rs.ring_waiting(conn, START + dt.timedelta(minutes=125)) == 0 and told(conn) == 2, "the request that waited brings the next alert, an hour after the first"
        assert conn.execute("SELECT 1 FROM report_sticker_rings WHERE kind = 'wait'").fetchone() is None
