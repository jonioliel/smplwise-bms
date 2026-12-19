"""TENANTS-GATE-PAIR-RESUME-2730: lifting a held pairing from the resident card, and the administrator's join code through the hold
(docs/changes/TENANTS-GATE-PAIR-RESUME-2730.md; the internal review of 2.73's public surface, M-3; GATE-PUBLIC-HARDEN-2730 open
point 2, option a).

* The card of a number whose new pairings are held - the pause after three failed attempts, or a per-number cap that lasts past two
  minutes - tells the management until when (`pairing_blocked_until`, the management's only); the existing `pairing/resume` route
  (`tenants.manage`) lifts it, and the card shows nothing once it is lifted.
* A live join code of the system administrator lets the number's next attempt through the hold: nothing goes out by WhatsApp, only the
  join code completes that attempt, and the code keeps its thirty minutes and its tries - an attempt through the hold is admitted only
  while the attempts since the code spent fewer than five tries, and one at a time. An attempt without a live code is held as before.
* The start does the same database work for a held number with a live code as for any other number (T1).

Every number, name and address is invented."""
from __future__ import annotations

from typing import Any

import pytest
from tenants_gate_world import API, PHONE_A, UNKNOWN, build_gate, net
from test_tenants_answers_a_2690 import _drain, _no_whatsapp, _refuse_whatsapp, join_code
from test_tenants_gate_attacks_2690 import _trace


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _pause(g, phone: str, base: int) -> None:
    """Three attempts of the number end with five wrong tries each (the number's pause), from a network of their own."""
    bad = g.public(net(base))
    for _ in range(3):
        g.clock.advance(61)
        r = g.start(phone, bad)
        _drain()
        for _ in range(5):
            g.verify(r.json()["attempt"], "000000", bad)
    _drain()


def _last_attempt(g) -> dict[str, Any]:
    return g.rows("SELECT card_found, state, tries FROM tenant_pair_attempts ORDER BY created_at DESC, rowid DESC LIMIT 1")[0]


def _other(code: str) -> str:
    """A six-digit code that is not `code`."""
    return f"{(int(code) + 1) % 1_000_000:06d}"


def _resume(g, card_id: str, headers: dict | None = None):
    return g.c.post(f"{API}/tenants/cards/{card_id}/pairing/resume", json={}, headers=headers or {})


# ================================================================ the join code through the hold

def test_a_join_code_made_while_the_number_is_paused_lets_its_next_attempt_through(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 500)
    assert g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["pairing"]["paused"] is True
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    code = r.json()["code"]
    sent = len(g.wa.codes)
    cl = g.public(net(501))
    s = g.start(PHONE_A, cl)
    assert s.status_code == 200 and set(s.json()) == {"attempt", "expires_in", "resend_in"}, "the uniform answer"
    _drain()
    assert len(g.wa.codes) == sent, "nothing goes to the number while its pairing is held"
    v = g.verify(s.json()["attempt"], code, cl)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text
    assert g.rows("SELECT used_at FROM tenant_join_codes")[0]["used_at"], "the code is used"
    done = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'pair.completed' ORDER BY id DESC LIMIT 1")
    assert done and '"join_code"' in done[0]["detail_json"], "the pairing is logged as made with the join code"
    assert g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["pairing"]["paused"] is True, "the pause stays for anything else"


def test_an_attempt_without_a_live_join_code_is_still_held(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 510)
    cl = g.public(net(511))
    s = g.start(PHONE_A, cl)  # no code yet: held, as before
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "a decoy"
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    code = r.json()["code"]
    v = g.verify(s.json()["attempt"], code, cl)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid", "an attempt that began before the code stays held"
    # the attempt after the code: only the join code can complete it - no WhatsApp code exists for it
    sent = len(g.wa.codes)
    g.clock.advance(61)
    cl2 = g.public(net(512))
    s2 = g.start(PHONE_A, cl2)
    _drain()
    assert len(g.wa.codes) == sent, "no WhatsApp code is made or sent for it"
    v = g.verify(s2.json()["attempt"], _other(code), cl2)
    assert v.status_code == 422 and v.json() == {**v.json(), "code": "code_invalid", "attempts_left": 4}, "the same count as any attempt"
    assert g.verify(s2.json()["attempt"], code, cl2).status_code == 200


def test_the_join_code_keeps_its_thirty_minutes_through_the_hold(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 520)
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    made = g.rows("SELECT created_at, expires_at FROM tenant_join_codes")[0]
    g.clock.advance(30 * 60 + 1)
    cl = g.public(net(521))
    s = g.start(PHONE_A, cl)
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "an expired code lets nothing through"
    v = g.verify(s.json()["attempt"], r.json()["code"], cl)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid"
    assert g.rows("SELECT created_at, expires_at FROM tenant_join_codes")[0] == made, "the code's time is never stretched"


def test_the_join_code_keeps_its_tries_through_the_hold(g):
    """Through the hold the code gets the attempt's five tries; a second attempt is admitted only while the first left tries, and it
    ends the first (one at a time); once five tries are spent the hold applies again - a new code starts again."""
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 530)
    code = join_code(g, card["id"]).json()["code"]
    bad = _other(code)
    cl = g.public(net(531))
    a = g.start(PHONE_A, cl)
    _drain()
    assert [g.verify(a.json()["attempt"], bad, cl).json()["attempts_left"] for _ in range(4)] == [4, 3, 2, 1]
    g.clock.advance(61)
    cl2 = g.public(net(532))
    b = g.start(PHONE_A, cl2)
    _drain()
    ended = g.verify(a.json()["attempt"], code, cl)
    assert ended.status_code == 409 and ended.json()["code"] == "attempt_ended", "the newer attempt ended the older one"
    left = [g.verify(b.json()["attempt"], bad, cl2).json().get("attempts_left") for _ in range(5)]
    assert left == [4, 3, 2, 1, 0], "the second attempt has the attempt's own five tries"
    _drain()
    g.clock.advance(61)
    cl3 = g.public(net(533))
    c = g.start(PHONE_A, cl3)
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "the code's tries through the hold are spent: held again"
    v = g.verify(c.json()["attempt"], code, cl3)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid"
    assert g.rows("SELECT used_at FROM tenant_join_codes")[0]["used_at"] is None
    g.clock.advance(61)
    again = join_code(g, card["id"])
    assert again.status_code == 200, again.text
    cl4 = g.public(net(534))
    d = g.start(PHONE_A, cl4)
    _drain()
    assert g.verify(d.json()["attempt"], again.json()["code"], cl4).status_code == 200, "a new code of the administrator works"


def test_a_join_code_also_passes_the_numbers_cap(g):
    """Three starts in an hour (the resident's own tries: the number refused WhatsApp, no code left) cap the number for an hour; the
    administrator's code is made and lets the next attempt through."""
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    cl = g.public(net(540))
    for _ in range(3):
        g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    assert g.card_now("דנה לוי")["pairing_blocked_until"], "capped for the hour"
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    s = g.start(PHONE_A, cl)
    _drain()
    assert g.verify(s.json()["attempt"], r.json()["code"], cl).status_code == 200


def test_the_start_of_a_held_number_with_a_live_code_does_the_same_database_work(g, monkeypatch):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 550)
    assert join_code(g, card["id"]).status_code == 200
    statements = _trace(monkeypatch, "tenants.gate.pair.start")
    g.start(PHONE_A, g.public(net(551)))
    known, statements["now"] = statements["now"], []
    g.start(UNKNOWN, g.public(net(552)))
    unknown = statements["now"]
    assert known and known == unknown, "the same statements for a held number with a live code and for any other number"
    _drain()


# ================================================================ the card: until when, and "resume pairing"

def test_the_card_tells_the_management_until_when_pairing_is_held_and_resume_lifts_it(g):
    card = g.cards["דנה לוי"]
    assert g.card_now("דנה לוי")["pairing_blocked_until"] is None, "nothing held: no time (and no key in the card)"
    _pause(g, PHONE_A, 560)
    pairing = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["pairing"]
    held = g.card_now("דנה לוי")["pairing_blocked_until"]
    assert held and held == pairing["paused_until"], "the card names the end of the pause"
    bid = g.ids["building"]
    kobi = g.bind("kobi", "tenants_committee", "building", bid)
    det = g.c.get(f"{API}/tenants/cards/{card['id']}", headers=kobi).json()["card"]
    assert det.get("pairing_blocked_until") is None, "the management's only"
    assert _resume(g, card["id"], kobi).status_code == 403, "the key's route keeps its permission (tenants.manage)"
    omer = g.bind("omer", "tenants_manager", "building", bid)
    r = _resume(g, card["id"], omer)
    assert r.status_code == 200 and r.json()["pairing"]["paused"] is False, r.text
    assert g.card_now("דנה לוי")["pairing_blocked_until"] is None, "lifted: the card shows nothing"
    assert g.rows("SELECT id FROM audit_log WHERE action = 'tenants.pair.resumed'"), "audited"


def test_a_cap_that_lasts_shows_on_the_card_and_a_one_minute_cap_does_not(g):
    from smplwise.services.tenants.gate_devices import iso

    cl = g.public(net(570))
    first = g.clock.t
    g.start(PHONE_A, cl)
    _drain()
    assert g.card_now("דנה לוי")["pairing_blocked_until"] is None, "one start: the one-a-minute cap only, over before anyone acts"
    for _ in range(2):
        g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    assert g.card_now("דנה לוי")["pairing_blocked_until"] == iso(first + 3600), "three in an hour: held until the first leaves the hour"
    assert _resume(g, g.cards["דנה לוי"]["id"]).status_code == 200
    assert g.card_now("דנה לוי")["pairing_blocked_until"] is None
