"""STICKER-DANGER-ASK-2830 (docs/changes/STICKER-DANGER-ASK-2830.md): a serious problem on a sticker, reported without words of danger, rings in the
quiet hours only when the reporter answered yes to "is a person in danger now?". The owner, 26.12.2026. An answer that was not given is an ordinary
alert, and the handler sees that it is missing. FAKES ONLY, invented data."""
from __future__ import annotations

import pytest
from test_intake_urgent_rings_2811 import API, CHANNELS, night, statuses, world  # noqa: F401 - `world` and `night` are fixtures
from test_report_sticker_2820 import alerts, card, code_of, drafts, make, on, one, report, rows, s4, turn  # noqa: F401 - s4 is a fixture
from test_sticker_flood_2820 import SERIOUS, switch
from test_sticker_rings_2820 import Wall

URGENT, NEW = "פנייה דחופה ממתינה לאישור", "פנייה חדשה ממתינה לאישור"
SENT, HELD = dict.fromkeys(CHANNELS, ("sent", None)), dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))


def place(s4, kind: str = "elevator", **settings):  # noqa: F811
    on(s4, **settings)
    r = make(s4, kind=kind)
    assert r.status_code == 201, r.text
    return code_of(r.json()), s4.public()[0]


def opened(s4) -> dict:  # noqa: F811
    d, = drafts(s4)
    full = one(s4, d["id"]).json()
    assert full["sticker"] == d["sticker"], "the list and the open request say the same"
    return full


# ---------------------------------------------------------------- the quiet hours


@pytest.fixture()
def wall(night) -> Wall:  # noqa: F811
    return Wall(night)


def test_without_an_answer_it_is_held_in_the_quiet_hours(wall):
    row = wall.n.waiting(wall.report("between"))
    assert row["severity"] == "info" and statuses(wall.n.log(row["id"])) == HELD


@pytest.mark.parametrize("answer, severity, told", [("yes", "critical", SENT), ("no", "info", HELD)])
def test_yes_rings_in_the_quiet_hours_and_no_does_not(wall, answer, severity, told):
    row = wall.n.waiting(wall.report("between", in_danger=answer))
    assert row["severity"] == severity and statuses(wall.n.log(row["id"])) == told


@pytest.mark.parametrize("first", [None, "no"])
def test_a_yes_that_joins_rings_although_the_draft_was_told_of_quietly(wall, first):
    did = wall.report("between", in_danger=first)
    before = wall.n.ringing()
    assert wall.report("between") == did and wall.joined(did) == [] and wall.n.ringing() == before
    assert wall.report("between", in_danger="yes") == did
    row, = wall.joined(did)
    assert row["severity"] == "critical" and statuses(wall.n.log(row["id"])) == SENT and wall.n.ringing() == before + 1
    wall.report("between", in_danger="yes")
    assert wall.n.ringing() == before + 1, "once in a quarter of an hour"


@pytest.mark.parametrize("mode, answer", [("ask", None), ("ask", "no"), ("never", None)])
def test_words_of_danger_ring_whatever_the_answer_and_the_setting(wall, mode, answer):
    wall.n.intake(stickers=True, sticker_night_ring=mode)
    row = wall.n.waiting(wall.report("between", "יש אדם לכוד", in_danger=answer))
    assert row["severity"] == "critical" and statuses(wall.n.log(row["id"])) == SENT


@pytest.mark.parametrize("mode, severity", [("always", "critical"), ("never", "info")])
def test_the_setting_rings_always_or_never_without_asking(wall, mode, severity):
    wall.n.intake(stickers=True, sticker_night_ring=mode)
    row = wall.n.waiting(wall.report("between"))
    assert row["severity"] == severity and statuses(wall.n.log(row["id"])) == (SENT if severity == "critical" else HELD)


# ---------------------------------------------------------------- what the page asks


@pytest.mark.parametrize("kind, problem, kinds", SERIOUS)
def test_the_card_names_the_problems_to_ask_about(s4, kind, problem, kinds):  # noqa: F811
    code, c = place(s4, kind)
    assert card(c, code).json()["ask_danger"] == [problem]
    for mode in ("always", "never"):
        turn(s4, sticker_night_ring=mode)
        assert card(c, code).json()["ask_danger"] == []
    turn(s4, sticker_night_ring="ask")
    for i, k in enumerate(kinds, 1):
        switch(s4, k, False)
        assert card(c, code).json()["ask_danger"] == ([] if i == len(kinds) else [problem]), "asked about while one of its kinds is on"


def test_equipment_without_a_serious_problem_asks_nothing(s4):  # noqa: F811
    code, c = place(s4, "gate")
    assert card(c, code).json()["ask_danger"] == []


@pytest.mark.parametrize("answer", ["", "maybe", "YES", "true"])
def test_another_answer_is_refused_and_keeps_nothing(s4, answer):  # noqa: F811
    code, c = place(s4)
    r = report(c, code, "between", in_danger=answer)
    assert r.status_code == 422 and r.json()["fields"][0]["field"] == "in_danger" and drafts(s4) == []


# ---------------------------------------------------------------- what the handler sees


@pytest.mark.parametrize("classifier", ["rules", "off"])
@pytest.mark.parametrize("kind, problem, _kinds", SERIOUS)
@pytest.mark.parametrize("answer, seen, urgency, danger", [(None, "unanswered", "urgent", False), ("no", "no", "high", False), ("yes", "yes", "urgent", True)])
def test_the_handler_sees_the_answer_or_that_it_is_missing(s4, classifier, kind, problem, _kinds, answer, seen, urgency, danger):  # noqa: F811
    code, c = place(s4, kind, classifier=classifier)
    n = len(alerts(s4))
    assert report(c, code, problem, details="ליד הכניסה", **({"in_danger": answer} if answer else {})).status_code == 200
    d = opened(s4)
    assert (d["sticker"]["in_danger"], d["urgency"], "safety" in d["flags"]) == (seen, urgency, danger)
    assert [(r["in_danger"], r["danger"]) for r in d["reports"]] == [(seen, danger)]
    assert d["danger_answers"] == {"yes": 0, "no": 0, "unanswered": 0, seen: 1} and d["danger_more"] == 0
    assert [a["title"] for a in alerts(s4)[n:]] == [URGENT if danger else NEW]


def test_yes_is_stronger_than_a_missing_answer_and_that_is_stronger_than_no(s4):  # noqa: F811
    code, c = place(s4)
    for i, (answer, seen) in enumerate([("no", "no"), (None, "unanswered"), ("no", "unanswered"), ("yes", "yes"), ("no", "yes")]):
        assert report(c, code, "between", ua=f"p{i}", **({"in_danger": answer} if answer else {})).status_code == 200
        assert opened(s4)["sticker"]["in_danger"] == seen
    d = opened(s4)
    assert d["danger_answers"] == {"yes": 1, "no": 3, "unanswered": 1} and d["report_count"] == 5
    assert d["danger_more"] == 0, "a yes is counted among the answers only"
    assert d["urgency"] == "urgent" and "safety" in d["flags"]


@pytest.mark.parametrize("chosen, priority", [(None, "urgent"), ("low", "low")])
def test_a_yes_that_joins_makes_the_approved_request_urgent_unless_a_handler_chose(s4, chosen, priority):  # noqa: F811
    code, c = place(s4)
    report(c, code, "between", in_danger="no", ua="a")
    d = opened(s4)
    url, rev = f"{API}/tickets/intake/drafts/{d['id']}", d["revision"]
    if chosen:
        assert s4.c.put(url, json={"revision": rev, "values": {"priority_key": chosen}}).status_code == 200
        rev += 1
    report(c, code, "between", in_danger="yes", ua="b")
    r = s4.c.post(f"{url}/approve", json={"revision": rev})
    assert r.status_code == 409 and r.json()["code"] == "draft_changed", "the danger joined after the handler read it"
    assert rows(s4, "SELECT COUNT(*) AS n FROM tickets") == [{"n": 0}]
    now = opened(s4)
    assert now["revision"] == rev + 1 and now["danger_answers"]["yes"] == 1
    r = s4.c.post(f"{url}/approve", json={"revision": now["revision"]})
    assert r.status_code == 200, r.text
    assert rows(s4, "SELECT p.key FROM tickets t JOIN ticket_priorities p ON p.id = t.priority_id WHERE t.id = ?", r.json()["ticket_id"]) == [{"key": priority}]


@pytest.mark.parametrize("mode, problem", [("always", "between"), ("never", "between"), ("ask", "noise")])
def test_what_was_not_asked_is_not_missing(s4, mode, problem):  # noqa: F811
    code, c = place(s4, sticker_night_ring=mode)
    assert report(c, code, problem).status_code == 200
    d = opened(s4)
    assert d["sticker"]["in_danger"] is None and d["danger_answers"] == {"yes": 0, "no": 0, "unanswered": 0}


@pytest.mark.parametrize("mode", ["always", "never"])
def test_never_keeps_the_place_in_the_queue_and_changes_the_alert_only(s4, mode):  # noqa: F811
    code, c = place(s4, sticker_night_ring=mode)
    n = len(alerts(s4))
    report(c, code, "between")
    d = opened(s4)
    assert d["urgency"] == "urgent" and ("safety" in d["flags"]) is (mode == "always")
    assert [a["title"] for a in alerts(s4)[n:]] == [URGENT if mode == "always" else NEW]


# ---------------------------------------------------------------- the setting moved while the page was open


@pytest.mark.parametrize("mode, problem, urgent, title", [("never", "between", True, NEW), ("always", "between", True, URGENT), ("ask", "noise", False, NEW)])
def test_a_yes_that_was_not_asked_for_is_kept_and_decides_nothing(s4, mode, problem, urgent, title):  # noqa: F811
    code, c = place(s4, sticker_night_ring=mode)
    n = len(alerts(s4))
    assert report(c, code, problem, in_danger="yes").status_code == 200
    d = opened(s4)
    assert d["sticker"]["in_danger"] == "yes" and (d["urgency"] == "urgent") is urgent and [a["title"] for a in alerts(s4)[n:]] == [title]


@pytest.mark.parametrize("classifier", ["rules", "off"])
@pytest.mark.parametrize("kind, problem, kinds", SERIOUS)
def test_a_yes_about_a_kind_that_is_off_is_shown_and_does_not_ring(s4, kind, problem, kinds, classifier):  # noqa: F811
    """Off = every kind it belongs to is off."""
    code, c = place(s4, kind, classifier=classifier)
    for k in kinds:
        switch(s4, k, False)
    n = len(alerts(s4))
    assert report(c, code, problem, in_danger="yes").status_code == 200
    d = opened(s4)
    assert d["sticker"]["in_danger"] == "yes" and d["urgency"] == "high" and "safety" not in d["flags"]
    assert [a["title"] for a in alerts(s4)[n:]] == [NEW]


@pytest.mark.parametrize("classifier", ["rules", "off"])
@pytest.mark.parametrize("kind_off", ["U-electric", "U-fire"])
@pytest.mark.parametrize("answer, urgency, title", [(None, "urgent", NEW), ("no", "high", NEW), ("yes", "urgent", URGENT)])
def test_sparks_are_asked_about_and_a_yes_rings_while_one_of_the_two_kinds_is_on(s4, classifier, kind_off, answer, urgency, title):  # noqa: F811
    code, c = place(s4, "power", classifier=classifier)
    switch(s4, kind_off, False)
    n = len(alerts(s4))
    assert card(c, code).json()["ask_danger"] == ["sparks"]
    assert report(c, code, "sparks", **({"in_danger": answer} if answer else {})).status_code == 200
    d = opened(s4)
    assert (d["sticker"]["in_danger"], d["urgency"], "safety" in d["flags"]) == (answer or "unanswered", urgency, answer == "yes")
    assert [a["title"] for a in alerts(s4)[n:]] == [title]


def test_words_of_danger_and_a_serious_problem_pass_the_limits_of_a_phone_and_an_answer_does_not(s4):  # noqa: F811
    from smplwise.services.tickets import report_stickers as rs

    code, c = place(s4)
    assert [report(c, code, "noise").status_code for _ in range(rs.PHONE_PER_HOUR + 1)] == [200] * rs.PHONE_PER_HOUR + [429]
    assert [report(c, code, "noise", in_danger=x).status_code for x in ("no", "yes")] == [429, 429]
    assert report(c, code, "noise", details="יש אדם לכוד").status_code == report(c, code, "between", in_danger="yes").status_code == 200


# ---------------------------------------------------------------- the setting


def test_the_setting_asks_by_default_and_its_change_is_written(s4):  # noqa: F811
    assert s4.c.get(f"{API}/tickets/settings").json()["intake"]["sticker_night_ring"] == "ask"
    turn(s4, sticker_night_ring="never")
    log = rows(s4, "SELECT details_json FROM audit_log WHERE action = 'tickets.settings.update' ORDER BY rowid DESC LIMIT 1")[0]["details_json"]
    assert "intake.sticker_night_ring" in log and '"never"' in log
    rev = s4.c.get(f"{API}/tickets/settings").json()["revision"]

    def put(value, **more):
        return s4.c.put(f"{API}/tickets/settings", json={"revision": rev, "intake": {"sticker_night_ring": value}}, **more).status_code

    assert put("ask", headers=s4.h("tom")) == 403 and put("sometimes") == 422
    assert s4.c.get(f"{API}/tickets/settings").json()["intake"]["sticker_night_ring"] == "never"


def test_the_answer_of_a_report_from_before_the_question_is_not_missing(s4):  # noqa: F811
    code, c = place(s4)
    report(c, code, "between", details="ישן")
    with s4.db.connection() as conn:
        conn.execute("UPDATE report_sticker_reports SET in_danger = NULL")
    assert opened(s4)["sticker"]["in_danger"] is None
