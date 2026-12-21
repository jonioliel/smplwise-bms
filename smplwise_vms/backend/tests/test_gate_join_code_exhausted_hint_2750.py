"""GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the resident card tells the system administrator when the tries of the number's join code are
spent (docs/changes/GATE-JOIN-CODE-EXHAUSTED-HINT-2750.md; the independent review of GATE-JOIN-CODE-EDGES, finding L2-2, owner answer 3a).

While the number's pairing is held, a live join code lets the number's next attempt through the hold only while the attempts that went
through since the code was made spent fewer than five tries (gate_join_codes.passes). A stranger who knows the number and holds the
building's link (now on a lobby poster) can spend those tries with wrong codes; from then on the resident who types the right code is
answered "wrong code" - the public answer stays as it is (T1) - and the card used to show only its general join-code row.

Now the devices view of the card (`GET /tenants/cards/{id}/devices`, the answer of approve and resume as well) carries a closed reason in
the number's pairing state: `join_code = "spent"` while the number is held and its live code's tries through the hold are spent, else
null. The system administrator's only (the join code's own permission, `system.configure`); nothing of it reaches the public answers,
and reading it writes nothing. A new code clears it; so does the end of the hold (the usual attempt takes the code again).

Every number, name and address is invented."""
from __future__ import annotations

import typing
from typing import Any

import pytest
from tenants_gate_world import API, PHONE_A, UNKNOWN, build_gate, net
from test_tenants_answers_a_2690 import _drain, _no_whatsapp, _refuse_whatsapp, join_code

THROUGH = 2  # tenant_pair_attempts.card_found of an attempt through the hold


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


def _wrong(code: str) -> str:
    return "000000" if code != "000000" else "111111"


def _last_attempt(g) -> dict[str, Any]:
    return g.rows("SELECT card_found, state, tries FROM tenant_pair_attempts ORDER BY created_at DESC, rowid DESC LIMIT 1")[0]


def _pairing(g, card_id: str, headers: dict | None = None) -> dict[str, Any]:
    r = g.c.get(f"{API}/tenants/cards/{card_id}/devices", headers=headers or {})
    assert r.status_code == 200, r.text
    return r.json()["pairing"]


def _stranger_tries(g, code: str, base: int, tries: int) -> None:
    """A stranger with the building's link and the resident's number starts an attempt (through the hold) and types wrong codes."""
    bad = g.public(net(base))
    g.clock.advance(61)
    s = g.start(PHONE_A, bad)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH, "the number is held and its code is live: the attempt goes through the hold"
    for _ in range(tries):
        v = g.verify(s.json()["attempt"], _wrong(code), bad)
        assert v.status_code == 422 and v.json()["code"] == "code_invalid", v.text
    _drain()


def _held_with_code(g, base: int) -> tuple[dict[str, Any], str]:
    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    _pause(g, PHONE_A, base)
    assert g.card_now("דנה לוי")["pairing_blocked_until"], "the number is held"
    r = join_code(g, card["id"])
    assert r.status_code == 200, r.text
    return card, r.json()["code"]


# ================================================================ the card is told

def test_a_stranger_who_spends_the_codes_tries_through_the_hold_shows_on_the_card(g):
    card, code = _held_with_code(g, 700)
    assert _pairing(g, card["id"])["join_code"] is None, "a fresh code: nothing to tell"
    _stranger_tries(g, code, 701, 5)
    assert _pairing(g, card["id"])["join_code"] == "spent", "the code's tries through the hold are spent: the card says so"
    # what the card tells is true: the resident who types the right code now is answered "wrong code" (L2-2), and the code is still live
    own = g.public(net(702))
    g.clock.advance(61)
    s = g.start(PHONE_A, own)
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "no attempt of the number goes through the hold any more"
    v = g.verify(s.json()["attempt"], code, own)
    assert v.status_code == 422 and v.json()["code"] == "code_invalid", v.text
    assert len(g.rows("SELECT id FROM tenant_join_codes WHERE used_at IS NULL AND replaced_at IS NULL")) == 1
    assert _pairing(g, card["id"])["join_code"] == "spent"


def test_the_reason_agrees_with_the_start_in_the_same_second(g):
    """A code made in the same second as the stranger's spent attempt: the start counts that attempt against the code, so the card's
    reason does too - what the card says is what the resident meets."""
    card, code = _held_with_code(g, 790)
    _stranger_tries(g, code, 791, 5)
    fresh = join_code(g, card["id"])  # no clock step: the same second as the stranger's attempt
    assert fresh.status_code == 200, fresh.text
    assert _pairing(g, card["id"])["join_code"] == "spent"
    own = g.public(net(792))
    g.clock.advance(61)
    g.start(PHONE_A, own)
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "the start, too, counts the attempt of that second: no attempt through the hold"


def test_the_tries_of_two_attempts_through_the_hold_add_up(g):
    card, code = _held_with_code(g, 710)
    _stranger_tries(g, code, 711, 4)
    assert _pairing(g, card["id"])["join_code"] is None, "four tries spent: the next attempt still goes through the hold"
    _stranger_tries(g, code, 712, 1)
    assert _pairing(g, card["id"])["join_code"] == "spent", "four and one: five tries through the hold"


def test_a_new_code_clears_it_and_the_resident_gets_through(g):
    card, code = _held_with_code(g, 720)
    _stranger_tries(g, code, 721, 5)
    assert _pairing(g, card["id"])["join_code"] == "spent"
    # the administrator acts a minute later: an attempt in the same second as a code counts against it (gate_join_codes.passes reads
    # `created_at >= ` the code's second), and the reason reads exactly what the start reads
    g.clock.advance(61)
    fresh = join_code(g, card["id"])
    assert fresh.status_code == 200, fresh.text
    assert _pairing(g, card["id"])["join_code"] is None, "the new code has its own tries"
    own = g.public(net(722))
    g.clock.advance(61)
    s = g.start(PHONE_A, own)
    _drain()
    assert _last_attempt(g)["card_found"] == THROUGH
    v = g.verify(s.json()["attempt"], fresh.json()["code"], own)
    assert v.status_code == 200 and v.json()["state"] == "active", v.text
    assert _pairing(g, card["id"])["join_code"] is None, "used: no live code"


def test_the_reason_ends_with_the_hold(g):
    """Resume pairing lifts the hold: the usual attempt takes the live code again, so the card no longer says it is spent."""
    card, code = _held_with_code(g, 730)
    _stranger_tries(g, code, 731, 5)
    assert _pairing(g, card["id"])["join_code"] == "spent"
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/pairing/resume", json={})
    assert r.status_code == 200, r.text
    assert r.json()["pairing"]["join_code"] is None, "the resume's answer: the hold is over"
    assert _pairing(g, card["id"])["join_code"] is None
    own = g.public(net(732))
    g.clock.advance(61)
    s = g.start(PHONE_A, own)
    _drain()
    assert _last_attempt(g)["card_found"] == 1, "not held: the usual attempt"
    v = g.verify(s.json()["attempt"], code, own)
    assert v.status_code == 200 and v.json()["state"] == "active", "the same code completes it: it was not spent for the usual attempt"


def test_a_code_under_another_module_key_is_not_called_spent(g):
    """A code made under an earlier module key never matches (gate_join_codes.match); its tries are not the reason, so none is named."""
    card, code = _held_with_code(g, 740)
    _stranger_tries(g, code, 741, 5)
    assert _pairing(g, card["id"])["join_code"] == "spent"
    with g.db.connection(label="test.join.key") as conn:
        conn.execute("UPDATE tenant_join_codes SET key_id = 'earlier0'")
    assert _pairing(g, card["id"])["join_code"] is None


def test_an_expired_code_names_no_reason(g):
    card, code = _held_with_code(g, 750)
    _stranger_tries(g, code, 751, 5)
    assert _pairing(g, card["id"])["join_code"] == "spent"
    g.clock.advance(31 * 60)
    assert _pairing(g, card["id"])["join_code"] is None, "past its 30 minutes there is no live code"


# ================================================================ who is told, and what is not

def test_only_the_system_administrator_is_told(g):
    card, code = _held_with_code(g, 760)
    _stranger_tries(g, code, 761, 5)
    mgr = g.bind("omer", "tenants_manager")
    p = _pairing(g, card["id"], mgr)
    assert "join_code" in p and p["join_code"] is None, "a manager without the join code's permission is not told"
    assert p["paused"] is True, "the rest of the pairing state is as before"
    assert _pairing(g, card["id"])["join_code"] == "spent"


def test_the_public_answers_do_not_change(g):
    """The resident's wrong-code answer with a spent code is the answer of a number on no card (T1): nothing tells a stranger."""
    card, code = _held_with_code(g, 770)
    _stranger_tries(g, code, 771, 5)
    own = g.public(net(772))
    g.clock.advance(61)
    s = g.start(PHONE_A, own)
    _drain()
    other = g.public(net(773))
    x = g.start(UNKNOWN, other)
    _drain()
    assert set(s.json()) == set(x.json()) == {"attempt", "expires_in", "resend_in"}
    a = g.verify(s.json()["attempt"], code, own)
    b = g.verify(x.json()["attempt"], code, other)
    assert (a.status_code, a.json()["code"], a.json().get("attempts_left")) == (b.status_code, b.json()["code"], b.json().get("attempts_left"))
    assert "spent" not in a.text and "join" not in a.text


def test_the_reason_lasts_to_the_end_of_the_hold_even_in_its_last_two_minutes(g):
    """Security review J-1: the card's hold row hides a hold that ends within two minutes (gate_devices.HOLD_GRACE_S), but the start
    holds the number to its very end (`capped or paused_until`, no grace) - so the reason must too: 90 seconds before the end the
    resident who types the right code is still answered "wrong code", and the card still says why."""
    from smplwise.services.tenants import gate_devices

    card = _refuse_whatsapp(g)
    _no_whatsapp(g)
    own = g.public(net(810))
    for _ in range(3):  # three attempts of the resident in the hour: the hour cap holds the number (no pause)
        g.clock.advance(61)
        g.start(PHONE_A, own)
        _drain()
    g.clock.advance(2800)  # the cap still has about ten minutes; the code lives 30
    made = join_code(g, card["id"])
    assert made.status_code == 200 and made.json()["held_until"], made.text
    _stranger_tries(g, made.json()["code"], 811, 5)
    pk = g.phone_key(PHONE_A)
    with g.db.connection(mode="read") as conn:
        st = gate_devices.number_state(conn, pk, g.clock.t)
    assert st["capped"] and st["paused_until"] is None, "a cap, not the day-long pause: it ends while the code lives"
    g.clock.advance(gate_devices.parse_iso(st["capped_until"]) - g.clock.t - 90)
    with g.db.connection(mode="read") as conn:
        assert gate_devices.held_until(conn, pk, g.clock.t) is None, "the card's hold row: within the grace, no hold shown"
        assert gate_devices.number_state(conn, pk, g.clock.t)["capped"], "the start: still held"
    assert _pairing(g, card["id"])["join_code"] == "spent", "90 seconds left: the reason stays to the end of the hold"
    g.start(PHONE_A, g.public(net(812)))
    _drain()
    assert _last_attempt(g)["card_found"] == 0, "and it is true: the resident's attempt is still a decoy"


def test_without_a_module_key_the_reason_is_null_and_no_key_is_made(g, monkeypatch):
    """Security review J-2: the devices view reads the module key and never makes it - with no key file, the system administrator's read
    answers 200 with no reason, and the file is still not there."""
    from smplwise.services.tenants import gate_crypto

    card = _refuse_whatsapp(g)
    path = gate_crypto.key_path(g.settings.data_dir)
    if path.exists():
        path.unlink()
    monkeypatch.setattr(gate_crypto, "_CACHE", {})
    assert _pairing(g, card["id"])["join_code"] is None
    assert not path.exists(), "the read made no key"


def test_reading_the_reason_writes_nothing(g):
    card, code = _held_with_code(g, 780)
    _stranger_tries(g, code, 781, 5)
    before = (g.rows("SELECT COUNT(*) AS n FROM tenant_activity")[0]["n"], g.rows("SELECT COUNT(*) AS n FROM audit_log")[0]["n"],
              g.rows("SELECT COUNT(*) AS n FROM tenant_pair_attempts")[0]["n"])
    p = _pairing(g, card["id"])
    assert p["join_code"] == "spent"
    assert set(p) == {"paused", "paused_until", "attempts_today", "last_attempt_at", "join_code"}
    after = (g.rows("SELECT COUNT(*) AS n FROM tenant_activity")[0]["n"], g.rows("SELECT COUNT(*) AS n FROM audit_log")[0]["n"],
             g.rows("SELECT COUNT(*) AS n FROM tenant_pair_attempts")[0]["n"])
    assert after == before


def test_the_wire_model_names_a_closed_reason():
    from smplwise.wire import tenants_devices as W

    field = W.TenantPairingState.model_fields["join_code"]
    assert field.default is None and not field.is_required()
    literals = [a for a in typing.get_args(field.annotation) if typing.get_origin(a) is typing.Literal]
    assert [typing.get_args(a) for a in literals] == [("spent",)], "a closed list of reasons: only 'spent' today"
