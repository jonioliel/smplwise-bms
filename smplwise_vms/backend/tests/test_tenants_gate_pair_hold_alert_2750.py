"""TENANTS-GATE-PAIR-HOLD-ALERT-2750: repeated pairing holds of one resident card raise an orange health warning for the management
(docs/changes/TENANTS-GATE-PAIR-HOLD-ALERT-2750.md; what was left of M-3 of the internal review of 2.73's public surface:
TENANTS-GATE-PAIR-RESUME-2730 open point 4, option a).

* Every time the number of a card ENTERS the pairing hold - the pause after three failed attempts, or a per-number cap that lasts past
  two minutes (the hold the card shows, `pairing_blocked_until`) - the dispatcher writes one `pair.held` row on each live card of the
  number, after the answer. A hold that grows (the hour's cap becomes the day's cap, the pause comes on top of a cap) is one hold.
* The health report shows an orange line (`tenants_pair_holds`, never the banner) naming the building and the unit of every card
  whose number entered the hold at least `pairing.hold_alert_times` times (3) in the last `pairing.hold_alert_hours` hours (24), unless
  the management resumed the pairing after the latest of them. Never the phone number; nothing is sent to the resident.
* The start keeps doing the same database work for every number (T1).

Every number, name and address is invented."""
from __future__ import annotations

import json
import time
from typing import Any

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, UNKNOWN, build_gate, net, set_switch
from test_tenants_answers_a_2690 import _drain
from test_tenants_gate_attacks_2690 import _trace

DANA = "דנה לוי"
BUILDING_A = "מבנה א"
BUILDING_B = "מגדל הדקל"
DAY_S = 86400


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _cap(g, phone: str, base: int) -> None:
    """Three starts of the number a minute apart (the hour's cap: the card shows the hold for about an hour), from a network of
    their own."""
    cl = g.public(net(base))
    for _ in range(3):
        g.clock.advance(61)
        assert g.start(phone, cl).status_code == 200
        _drain()


def _pause(g, phone: str, base: int) -> None:
    """Three attempts an hour apart (no cap) that each end with five wrong tries: the third dead attempt pauses the number."""
    cl = g.public(net(base))
    for _ in range(3):
        g.clock.advance(3601)
        r = g.start(phone, cl)
        _drain()
        for _ in range(5):
            g.verify(r.json()["attempt"], "000000", cl)
        _drain()


def _resume(g, name: str = DANA, headers: dict | None = None) -> None:
    r = g.c.post(f"{API}/tenants/cards/{g.cards[name]['id']}/pairing/resume", json={}, headers=headers or {})
    assert r.status_code == 200, r.text


def _check(g, now: float | None = None) -> dict[str, Any] | None:
    from smplwise.services import health_report

    with g.db.connection(mode="read") as conn:
        return health_report.tenants_pair_holds_check(conn, now=now)


def _held(g, name: str = DANA) -> list[dict[str, Any]]:
    rows = g.rows("SELECT detail_json, actor_kind, building_id, unit_id FROM tenant_activity WHERE action = 'pair.held' AND card_id = ? "
                  "ORDER BY id", g.cards[name]["id"])
    return [{**r, "detail": json.loads(r["detail_json"])} for r in rows]


def _texts(check: dict[str, Any]) -> tuple[str, str]:
    from smplwise.i18n import localize

    he, en = (json.dumps(localize(check, lang), ensure_ascii=False) for lang in ("he", "en"))
    return he, en


def _three_holds(g, base: int) -> None:
    """Three holds of Dana's number with a resume after the first two (someone keeps pausing it again)."""
    for i in range(3):
        _cap(g, PHONE_A, base + i)
        assert g.card_now(DANA)["pairing_blocked_until"], "held"
        if i < 2:
            assert _check(g) is None, f"{i + 1} holds: not yet"
            _resume(g)


# ================================================================ the warning

def test_three_holds_in_a_day_raise_an_orange_warning_with_the_building_and_the_unit(g):
    from smplwise.services import health_report

    _three_holds(g, 600)
    check = _check(g)
    assert check is not None and check["id"] == "tenants_pair_holds" and check["status"] == "warn", check
    assert check["meta"]["cards"] == 1 and check["meta"]["times"] == 3 and check["meta"]["hours"] == 24, check["meta"]
    assert [i["card_id"] for i in check["meta"]["items"]] == [g.cards[DANA]["id"]] and check["meta"]["items"][0]["holds"] == 3
    he, en = _texts(check)
    assert BUILDING_A in he and "יחידה 5" in he and "3 פעמים" in he, he
    assert BUILDING_A in en and "unit 5" in en and "3 times" in en, en
    for text in (he, en):
        for secret in ("050-000-0101", "0500000101", "500000101", g.phone_key(PHONE_A), DANA):
            assert secret not in text, f"never the number (or the name): {secret}"
    with g.db.connection() as conn:
        report = health_report.build(g.settings, conn, probe=False)
        summary = health_report.summary(g.settings, conn)
    line = [c for c in report["checks"] if c["id"] == "tenants_pair_holds"]
    assert len(line) == 1 and line[0]["level"] == "warning", line
    assert "צימוד" not in json.dumps(summary, ensure_ascii=False), "no banner: a report line, never a top-bar item"


def test_nothing_is_sent_to_the_resident(g):
    _three_holds(g, 610)
    assert _check(g) is not None
    assert g.wa.messages == [] and g.wa.previous == [] and g.wa.left == [], "no message to the resident"
    assert len(g.wa.codes) == 9, "only the codes the three times three starts asked for"


def test_resuming_clears_the_warning_and_the_next_hold_brings_it_back(g):
    _three_holds(g, 620)
    assert _check(g) is not None
    _resume(g)
    assert _check(g) is None, "resumed after the latest hold: cleared"
    _cap(g, PHONE_A, 625)
    check = _check(g)
    assert check is not None and check["meta"]["items"][0]["holds"] == 4, "held again: the holds of the window count, the warning is back"


def test_the_warning_clears_when_the_window_passes(g):
    _three_holds(g, 630)
    assert _check(g, now=time.time() + 23 * 3600) is not None, "still inside the 24 hours"
    assert _check(g, now=time.time() + 25 * 3600) is None, "the window passed"


def test_how_many_holds_and_the_window_are_system_settings(g):
    from smplwise.services.tenants import settings_doc as sd

    for key, default, lo, hi in (("pairing.hold_alert_times", 3, 2, 20), ("pairing.hold_alert_hours", 24, 1, 168)):
        spec = sd.SCHEMA[key]
        assert (spec.default, spec.lo, spec.hi, spec.who, spec.per_building) == (default, lo, hi, "sys", False), key
    _cap(g, PHONE_A, 640)
    _resume(g)
    _cap(g, PHONE_A, 641)
    assert _check(g) is None, "two holds: under the default of three"
    g.put_settings(values={"pairing.hold_alert_times": 2, "pairing.hold_alert_hours": 2})
    check = _check(g)
    assert check is not None and check["meta"]["times"] == 2 and check["meta"]["hours"] == 2, check
    assert _check(g, now=time.time() + 3 * 3600) is None, "a two-hour window passed"
    bid = g.ids["building"]
    omer = g.bind("omer", "tenants_manager", "building", bid)
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "values": {"pairing.hold_alert_times": 20}}, headers=omer)
    assert r.status_code == 403, "a system key: the management cannot quiet its own warning"


# ================================================================ what counts as one hold

def test_a_hold_that_grows_is_one_hold(g):
    """The hour's cap, then more starts while it holds (decoys) up to the day's cap: the card is held all along - one `pair.held`."""
    _cap(g, PHONE_A, 650)
    cl = g.public(net(651))
    for _ in range(5):
        g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    g.clock.advance(3600)
    assert g.card_now(DANA)["pairing_blocked_until"], "the day's cap holds on after the hour"
    g.start(PHONE_A, cl)
    _drain()
    held = _held(g)
    assert len(held) == 1, held
    assert held[0]["detail"]["kind"] == "cap" and set(held[0]["detail"]) == {"kind", "since", "until"}, held[0]
    assert held[0]["actor_kind"] == "system" and held[0]["building_id"] == g.ids["building"] and held[0]["unit_id"] == g.ids["a5"]


def test_the_pause_after_three_failed_attempts_is_a_hold(g):
    _pause(g, PHONE_A, 660)
    assert g.card_now(DANA)["pairing_blocked_until"], "paused"
    held = _held(g)
    assert [h["detail"]["kind"] for h in held] == ["pause"], held
    assert held[0]["detail"]["until"] == g.card_now(DANA)["pairing_blocked_until"], "until when, as the card shows it"


def test_a_one_minute_cap_is_not_a_hold(g):
    cl = g.public(net(670))
    g.clock.advance(61)
    g.start(PHONE_A, cl)
    g.start(PHONE_A, cl)  # inside the minute: a decoy, the one-a-minute cap only - over before anyone acts on it
    _drain()
    assert g.card_now(DANA)["pairing_blocked_until"] is None
    assert _held(g) == []


def test_a_hold_after_the_previous_one_ended_by_itself_is_a_new_hold(g):
    _cap(g, PHONE_A, 680)
    g.clock.advance(3600)
    assert g.card_now(DANA)["pairing_blocked_until"] is None, "the hour passed: the cap ended by itself"
    cl = g.public(net(681))
    for _ in range(3):
        g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    assert g.card_now(DANA)["pairing_blocked_until"], "the day's cap (six starts in a day)"
    assert [h["detail"]["kind"] for h in _held(g)] == ["cap", "cap"]


def test_the_same_event_read_twice_is_written_once(g):
    """The dispatcher may read two events of one hold out of order (or one event twice): the card keeps one row for one hold."""
    from smplwise.services.tenants import gate_pairing

    _cap(g, PHONE_A, 690)
    assert len(_held(g)) == 1
    last = g.rows("SELECT id FROM tenant_pair_attempts ORDER BY created_at DESC, rowid DESC LIMIT 1")[0]["id"]
    gate_pairing._record_hold(g.db, last, "start")
    assert len(_held(g)) == 1


# ================================================================ whose cards

def test_a_number_on_two_cards_warns_on_both_and_one_resume_clears_both(g):
    g.card("b1", "דנה בבניין ב", PHONE_A)
    _three_holds(g, 700)
    check = _check(g)
    assert check is not None and check["meta"]["cards"] == 2, check
    he, _en = _texts(check)
    assert BUILDING_A in he and BUILDING_B in he, he
    _resume(g, "דנה בבניין ב")
    assert _check(g) is None, "the resume lifts the number: both cards"


def test_a_number_on_no_card_writes_nothing_and_another_card_is_not_named(g):
    for i in range(3):
        _cap(g, UNKNOWN, 710 + i)
    assert g.rows("SELECT id FROM tenant_activity WHERE action = 'pair.held'") == []
    _three_holds(g, 720)
    he, _en = _texts(_check(g))
    assert "יחידה 9" not in he, "Eli's card was never held"
    assert _held(g, "אלי מזרחי") == []


def test_a_removed_card_is_not_named_and_the_module_off_says_nothing(g):
    _three_holds(g, 730)
    assert _check(g) is not None
    set_switch(g.db, "tenants.enabled", False)
    assert _check(g) is None, "the module is off: nothing to say"
    set_switch(g.db, "tenants.enabled", True)
    r = g.c.delete(f"{API}/tenants/cards/{g.cards[DANA]['id']}?revision={g.card_now(DANA)['revision']}")
    assert r.status_code == 200, r.text
    assert _check(g) is None, "a removed card is not named"


def test_the_row_is_audited_and_content_free(g):
    _cap(g, PHONE_A, 740)
    audit = g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.pair.held'")
    assert len(audit) == 1, "audited (the `pair.` rows are)"
    text = audit[0]["details_json"] + json.dumps(_held(g), ensure_ascii=False)
    for secret in ("0500000101", "500000101", g.phone_key(PHONE_A)):
        assert secret not in text


# ================================================================ T1

def test_the_start_that_enters_the_hold_does_the_same_database_work_as_any_other(g, monkeypatch):
    """The hold is found after the answer (the dispatcher); the start of a card's number that this start puts on hold runs the same
    statements as the start of a number on no card."""
    for phone, base in ((PHONE_B, 750), (UNKNOWN, 751)):
        cl = g.public(net(base))
        for _ in range(2):
            g.clock.advance(61)
            g.start(phone, cl)
            _drain()
    g.clock.advance(61)
    statements = _trace(monkeypatch, "tenants.gate.pair.start")
    g.start(PHONE_B, g.public(net(752)))
    known, statements["now"] = statements["now"], []
    g.start(UNKNOWN, g.public(net(753)))
    unknown = statements["now"]
    assert known and known == unknown, "the same statements"
    _drain()
    assert len(_held(g, "אלי מזרחי")) == 1, "found after the answer"
