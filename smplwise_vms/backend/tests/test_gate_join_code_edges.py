"""GATE-JOIN-CODE-EDGES: the system administrator's one-time join code at its two edges (docs/changes/GATE-JOIN-CODE-EDGES.md).

* A refusal after the code matched never spends it. GATE-PUBLIC-HARDEN-2730 moved the code's `use` after the refusals for an attempt
  that went the usual way (tests/test_gate_public_harden_2730.py); here the same holds for an attempt that went through the number's
  hold (TENANTS-GATE-PAIR-RESUME-2730): the code stays live, the matched try spends none of its tries through the hold, and the
  resident's next attempt goes through and completes.
* The administrator is told when the number is on hold. Since TENANTS-GATE-PAIR-RESUME-2730 the route makes a code while the number's
  pairing is held (the pause, or a per-number cap that lasts), so the answer says until when (`held_until`, UTC; the same time as the
  card's `pairing_blocked_until`) - the card shows it beside the code, with what the resident does: start again and type the code.
  Nothing held (or only the one-a-minute cap right after the resident's own try) - `held_until` is null.

Every number, name and address is invented."""
from __future__ import annotations

from typing import Any

import pytest
from tenants_gate_world import API, PHONE_A, build_gate, net
from test_tenants_answers_a_2690 import _drain, _no_whatsapp, _refuse_whatsapp, join_code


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


def _live_codes(g) -> list[dict[str, Any]]:
    return g.rows("SELECT id, used_at FROM tenant_join_codes WHERE used_at IS NULL AND replaced_at IS NULL")


THROUGH = 2  # tenant_pair_attempts.card_found of an attempt through the hold


# ================================================================ edge 1: a refusal after the match keeps the code - through the hold too

def test_a_refusal_after_the_match_through_the_hold_keeps_the_join_code_browser_off(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 600)
    code = join_code(g, card["id"]).json()["code"]
    g.put_settings(switches={"gate_browser": False})
    cl = g.public(net(601))
    s = g.start(PHONE_A, cl)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH, "the number is held: the attempt goes through the hold with the live code"
    v = g.verify(s.json()["attempt"], code, cl)
    assert v.status_code == 403 and v.json()["code"] == "browser_off", v.text
    assert len(_live_codes(g)) == 1, "refused after the match: the code is not spent"
    assert _last_attempt(g)["tries"] == 0, "the matched try is not a wrong try: none of the code's tries through the hold is spent"
    g.put_settings(switches={"gate_browser": True})
    g.clock.advance(61)
    s = g.start(PHONE_A, cl)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH, "the next attempt still goes through the hold"
    v = g.verify(s.json()["attempt"], code, cl)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text
    assert _live_codes(g) == [], "now the code is used"


def test_a_refusal_after_the_match_through_the_hold_keeps_the_join_code_device_limit(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    g.put_settings({"pairing.devices_per_phone": 1, "pairing.at_limit": "refuse"})
    first = join_code(g, card["id"]).json()["code"]
    cl = g.public(net(610))
    s = g.start(PHONE_A, cl)
    _drain()
    v = g.verify(s.json()["attempt"], first, cl)
    assert v.status_code == 200, v.text
    device = v.json()["device_id"]
    _pause(g, PHONE_A, 611)
    second = join_code(g, card["id"]).json()["code"]
    other = g.public(net(612))
    s = g.start(PHONE_A, other)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH
    v = g.verify(s.json()["attempt"], second, other)
    assert v.status_code == 409 and v.json()["code"] == "device_limit", v.text
    assert len(_live_codes(g)) == 1, "refused at the device limit through the hold: the code is kept"
    assert g.c.delete(f"{API}/tenants/devices/{device}").status_code == 200
    g.clock.advance(61)
    s = g.start(PHONE_A, other)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH
    v = g.verify(s.json()["attempt"], second, other)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text
    assert _live_codes(g) == []


# ================================================================ edge 2: the administrator is told when the number is on hold

def test_the_join_code_answer_tells_the_administrator_until_when_the_number_is_paused(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 620)
    held = g.card_now("דנה לוי")["pairing_blocked_until"]
    assert held, "the number is paused"
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["held_until"] == held, "the answer names the end of the hold, as the card does"
    assert set(body) == {"code", "minutes", "expires_at", "held_until"}
    # the answer only tells: the code is the same code and lets the resident's new attempt through the hold
    cl = g.public(net(621))
    g.clock.advance(61)
    s = g.start(PHONE_A, cl)
    _drain()
    assert g.verify(s.json()["attempt"], body["code"], cl).status_code == 200


def test_the_join_code_answer_tells_of_a_per_number_cap_that_lasts(g):
    from smplwise.services.tenants.gate_devices import iso

    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    cl = g.public(net(630))
    g.clock.advance(61)
    first = g.clock.t
    for i in range(3):  # the resident's own tries: three starts in an hour, no code leaves (the number refused WhatsApp)
        if i:
            g.clock.advance(61)
        g.start(PHONE_A, cl)
        _drain()
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    assert r.json()["held_until"] == iso(first + 3600) == g.card_now("דנה לוי")["pairing_blocked_until"], "capped until the first leaves the hour"


def test_the_join_code_answer_says_nothing_is_held_for_a_free_number(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    assert "held_until" in r.json() and r.json()["held_until"] is None, "no attempt at all: nothing held"
    g.clock.advance(61)
    g.start(PHONE_A, g.public(net(640)))
    _drain()
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    assert r.json()["held_until"] is None, "the one-a-minute cap right after the resident's own try is over before anyone acts on it"


def test_after_resume_pairing_a_new_join_code_says_nothing_is_held(g):
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 650)
    assert join_code(g, card["id"]).json()["held_until"]
    assert g.c.post(f"{API}/tenants/cards/{card['id']}/pairing/resume", json={}).status_code == 200
    g.clock.advance(61)
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    assert r.json()["held_until"] is None, "lifted: the new code's answer names no hold"


def test_the_hold_in_the_answer_is_neither_logged_nor_kept(g):
    """The answer reads the hold; the code's row and its activity row stay as before (minutes and the row id, never the code)."""
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, 660)
    assert join_code(g, card["id"]).json()["held_until"]
    row = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'pair.join_code' ORDER BY id DESC LIMIT 1")[0]
    assert "held" not in row["detail_json"] and "until" not in row["detail_json"]


def test_the_wire_model_of_the_join_code_names_the_hold():
    from smplwise.wire import tenants_devices as W

    field = W.TenantJoinCode.model_fields["held_until"]
    assert field.default is None and not field.is_required()
