"""TENANTS-GATE-2690: the attack tests of the residents' gate - one or more per threat of docs/security/TENANTS_RESIDENT_GATE.md
section 13 (the names are the ones that table gives). Negative first: enumeration, guessing, a code without its attempt, replay,
reuse, a stolen device, another apartment's data, a resident reaching operator routes, the module switched off. Fakes only: the
WhatsApp side is tests/tenants_wa_fake.py; no phone, no network."""
from __future__ import annotations

import ast
import asyncio
import contextlib
import json
import logging
import re
import threading
from pathlib import Path

import pytest
from fastapi import APIRouter, Request
from fastapi.testclient import TestClient

from smplwise.db import Database
from tenants_gate_world import API, BASE, COOKIE, PHONE_A, PHONE_B, PHONE_C, PREFIX, UNKNOWN, build_gate, crid, net

PKG = Path(__file__).resolve().parents[1] / "smplwise"


@pytest.fixture()
def g(settings, monkeypatch):
    return build_gate(settings, monkeypatch)


def _strip_attempt(body: bytes) -> bytes:
    return re.sub(rb'"attempt":"[A-Za-z0-9_-]{43}"', b'"attempt":"X"', body)


def _uniform_404(client: TestClient) -> tuple[int, bytes, list]:
    r = client.get("/no-such-family/at-all")
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k != "date")


def _shape(r) -> tuple[int, bytes, list]:
    return r.status_code, r.content, sorted((k, v) for k, v in r.headers.items() if k != "date")


def _wrong(code: str | None) -> str:
    return "000000" if code != "000000" else "999999"


def _kill_attempts(g, n: int, peers) -> None:
    """`n` attempts of PHONE_A, each ended by five wrong codes, an hour apart."""
    for _ in range(n):
        att = g.start(PHONE_A, g.public(next(peers))).json()["attempt"]
        wrong = _wrong(g.code_for(PHONE_A))
        for _ in range(5):
            g.verify(att, wrong, g.public(next(peers)))
        g.clock.advance(3601)


# ================================================================ T1 enumeration

def test_start_same_answer_known_and_unknown(g):
    a = g.start(PHONE_A)
    u = g.start(UNKNOWN)
    assert a.status_code == u.status_code == 200, (a.text, u.text)
    assert _strip_attempt(a.content) == _strip_attempt(u.content), "the body differs only in the random attempt value"
    ha = sorted((k, v) for k, v in a.headers.items() if k not in ("date", "content-length"))
    hu = sorted((k, v) for k, v in u.headers.items() if k not in ("date", "content-length"))
    assert ha == hu and a.headers["content-length"] == u.headers["content-length"]
    assert set(a.json()) == {"attempt", "expires_in", "resend_in"}


def test_start_same_database_work(g, monkeypatch):
    statements: dict[str, list[str]] = {"now": []}
    orig = Database.connection

    @contextlib.contextmanager
    def traced(self, mode="write", label=None, durable=True):
        with orig(self, mode, label, durable) as conn:
            if label and label.startswith("tenants.gate.pair.start"):
                conn.set_trace_callback(lambda s: statements["now"].append(re.sub(r"'[^']*'", "?", s)))
            try:
                yield conn
            finally:
                if label and label.startswith("tenants.gate.pair.start"):
                    conn.set_trace_callback(None)

    monkeypatch.setattr(Database, "connection", traced)
    g.start(PHONE_A, g.public(net(10)))
    known, statements["now"] = statements["now"], []
    g.start(UNKNOWN, g.public(net(20)))
    unknown = statements["now"]
    assert known and known == unknown, "the same statements for a number on a card and for any other number"


def test_start_never_waits_for_send(settings, monkeypatch):
    from smplwise.services.tenants import gate_pairing, wa
    from tenants_wa_fake import FakeTenantsWa

    g = build_gate(settings, monkeypatch)
    fake = FakeTenantsWa.install(monkeypatch, hold=True)
    g.wa = fake
    r = g.start(PHONE_A)
    assert r.status_code == 200
    gate_pairing.DISPATCH.drain()
    assert len(fake.codes) == 1 and fake.codes[0].handle.outcome() is None, "answered while the code is still queued"
    attempt = g.rows("SELECT state, sent_at FROM tenant_pair_attempts")[0]
    assert attempt["state"] == "open" and attempt["sent_at"] is None
    fake.settle(fake.codes[0].handle, wa.SENT)
    assert g.rows("SELECT sent_at FROM tenant_pair_attempts")[0]["sent_at"] is not None


def test_unknown_number_sends_nothing_and_writes_no_activity(g):
    from smplwise.services.tenants import gate_pairing

    g.start(UNKNOWN)
    gate_pairing.DISPATCH.drain()
    assert g.wa.codes == [], "a decoy sends nothing"
    assert g.rows("SELECT card_found FROM tenant_pair_attempts") == [{"card_found": 0}]
    assert not g.rows("SELECT id FROM tenant_activity WHERE action LIKE 'pair.%'")


def test_verify_decoy_behaves_as_wrong_code(g):
    known = g.start(PHONE_A, g.public(net(30))).json()["attempt"]
    decoy = g.start(UNKNOWN, g.public(net(40))).json()["attempt"]
    real = g.code_for(PHONE_A)
    wrong = _wrong(real)
    answers: dict[str, list] = {"known": [], "decoy": []}
    for i in range(6):
        for name, att in (("known", known), ("decoy", decoy)):
            r = g.verify(att, wrong, g.public(net(50 + i)))
            answers[name].append(_shape(r))
    assert answers["known"] == answers["decoy"], "the same answers, the same counting, the same end after five tries"
    assert [a[0] for a in answers["known"]] == [422, 422, 422, 422, 422, 409]


def test_no_route_lists_cards(g):
    table = g.app.gate_family.route_table()
    templates = {t for _m, t, _k in table}
    assert not any("card" in t or "unit" in t or "resident" in t or "search" in t for t in templates), templates
    assert all(t.startswith("/r/") for t in templates)


def test_first_screen_shows_only_public_names(g):
    r = g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link()})
    assert r.status_code == 200, r.text
    body = r.json()
    # TENANTS-ANSWERS-A-2690: the page's name, the first screen's switches and the request waits - settings, never a resident's data
    assert set(body) == {"building", "organization", "kind", "lang", "page_name", "show_site_name", "logos", "timeouts", "privacy_notice_url"}
    assert body["building"] == "מבנה א"
    text = r.text
    for card in g.cards.values():
        assert card["name"] not in text
    assert "050" not in text and "972" not in text


# ================================================================ T2 guessing the code

def test_code_five_wrong_ends_attempt(g):
    att = g.start(PHONE_A).json()["attempt"]
    real = g.code_for(PHONE_A)
    wrong = _wrong(real)
    lefts = [g.verify(att, wrong).json().get("attempts_left") for _ in range(5)]
    assert lefts == [4, 3, 2, 1, 0]
    r = g.verify(att, real)
    assert r.status_code == 409 and r.json() == {"code": "attempt_ended"}, "five wrong tries end the attempt for good, even for the right code"
    row = g.rows("SELECT state, tries FROM tenant_pair_attempts")[0]
    assert row == {"state": "dead", "tries": 5}


def test_parallel_guesses_get_no_extra_try(g):
    att = g.start(PHONE_A).json()["attempt"]
    real = g.code_for(PHONE_A)
    guesses = [f"{n:06d}" for n in range(100000, 100020) if f"{n:06d}" != real][:12]
    out: list[int] = []
    lock = threading.Lock()

    def guess(i: int, code: str) -> None:
        cl = TestClient(g.app, base_url=BASE, client=(net(100 + i), 50000))
        status = g.verify(att, code, cl).status_code
        with lock:
            out.append(status)

    threads = [threading.Thread(target=guess, args=(i, c)) for i, c in enumerate(guesses)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    row = g.rows("SELECT state, tries FROM tenant_pair_attempts")[0]
    assert row["tries"] == 5 and row["state"] == "dead", row
    assert out.count(422) == 5 and out.count(409) == len(guesses) - 5, out
    assert g.verify(att, real, g.public(net(99))).status_code == 409


def test_code_single_use(g):
    att = g.start(PHONE_A).json()["attempt"]
    code = g.code_for(PHONE_A)
    assert g.verify(att, code).status_code == 200
    r = g.verify(att, code, g.public(net(61)))
    assert r.status_code == 409 and r.json()["code"] == "attempt_ended"
    assert len(g.rows("SELECT id FROM tenant_devices")) == 1


def test_code_expires(g):
    att = g.start(PHONE_A).json()["attempt"]
    code = g.code_for(PHONE_A)
    g.clock.advance(5 * 60 + 1)
    r = g.verify(att, code)
    assert r.status_code == 409 and r.json()["code"] == "attempt_ended"
    assert g.rows("SELECT state FROM tenant_pair_attempts")[0]["state"] == "expired"


def test_send_caps_per_number_survive_restart(g):
    """1 a minute, 3 an hour, 6 a day per number - counted over the attempts in the database (decoys included), so a restart of the
    listener does not reset them."""
    peers = iter(net(300 + n) for n in range(1, 200))

    def start_and_count() -> int:
        g.start(PHONE_A, g.public(next(peers)))
        g.code_for(PHONE_A)
        return len(g.wa.codes)

    assert start_and_count() == 1
    assert start_and_count() == 1, "a second start inside the minute is a decoy"
    g.clock.advance(61)
    g.rebuild()  # a restart: new in-memory windows, the same attempts
    assert start_and_count() == 2
    g.clock.advance(61)
    g.rebuild()
    assert start_and_count() == 2, "the fourth attempt in the hour (one decoy counted): the hourly cap holds after the restart"
    g.clock.advance(3600)
    assert start_and_count() == 3
    g.clock.advance(61)
    assert start_and_count() == 4
    g.clock.advance(61)
    g.rebuild()
    assert start_and_count() == 4, "six attempts in the day: the daily cap"
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_pair_attempts")[0]["n"] == 7
    assert g.rows("SELECT COUNT(*) AS n FROM tenant_pair_attempts WHERE card_found = 1")[0]["n"] == 4


def test_three_dead_attempts_pause_number(g):
    peers = iter(net(300 + n) for n in range(1, 200))
    _kill_attempts(g, 3, peers)
    sent_before = len(g.wa.codes)
    assert sent_before == 3
    r = g.start(PHONE_A, g.public(next(peers)))
    assert r.status_code == 200 and set(r.json()) == {"attempt", "expires_in", "resend_in"}, "the same answer while paused"
    g.code_for(PHONE_A)
    assert len(g.wa.codes) == sent_before, "paused: no code for 24 hours"
    rows = [json.loads(a["details_json"]) for a in g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.pair.failed'")]
    assert any(d.get("reason") == "paused" for d in rows) and any(d.get("reason") == "dead" for d in rows)
    g.clock.advance(24 * 3600 + 1)
    g.start(PHONE_A, g.public(next(peers)))
    g.code_for(PHONE_A)
    assert len(g.wa.codes) == sent_before + 1


def test_compare_is_constant_time_call(g, monkeypatch):
    import hmac

    from smplwise.services.tenants import gate_crypto

    calls: list[int] = []
    real = hmac.compare_digest

    def spy(a, b):
        calls.append(1)
        return real(a, b)

    monkeypatch.setattr(gate_crypto.hmac, "compare_digest", spy)
    att = g.start(PHONE_A).json()["attempt"]
    g.verify(att, _wrong(g.code_for(PHONE_A)))
    assert calls, "the code is compared with hmac.compare_digest"


# ================================================================ T3 a code seen elsewhere

def test_code_without_attempt_value_refused(g):
    g.start(PHONE_A)
    code = g.code_for(PHONE_A)
    cl = g.public(net(70))
    r = cl.post(f"/{PREFIX}/api/pair/verify", json={"code": code, "device": {"kind": "browser"}})
    assert r.status_code == 422
    r = g.verify("A" * 43, code, cl)
    assert r.status_code == 409 and r.json()["code"] == "attempt_ended"
    assert not g.rows("SELECT id FROM tenant_devices")


def test_code_of_one_attempt_refused_on_another(g):
    first = g.start(PHONE_A, g.public(net(71))).json()["attempt"]
    code_a = g.code_for(PHONE_A)
    other = g.start(PHONE_B, g.public(net(72))).json()["attempt"]
    code_b = g.code_for(PHONE_B)
    if code_a == code_b:
        pytest.skip("the two random codes happened to be equal")
    r = g.verify(other, code_a)
    assert r.status_code == 422 and r.json()["code"] == "code_invalid"
    assert g.verify(first, code_a).status_code == 200


# ================================================================ T4 social engineering of the code

def test_new_pairing_visible_to_other_devices_and_card(g):
    first = g.pair(PHONE_A)
    g.session(first)
    g.clock.advance(120)
    second = g.pair(PHONE_A, client=g.public(net(80)))
    devices = g.get(first, "/api/devices").json()["devices"]
    assert {d["id"] for d in devices} == {first["device_id"], second["device_id"]}
    assert g.get(first, "/api/me").json()["new_devices"] == 1, "the first phone is told a new phone was paired"
    card = g.cards["דנה לוי"]
    listed = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["devices"]
    assert {d["id"] for d in listed} == {first["device_id"], second["device_id"]}
    assert g.card_now("דנה לוי")["app"] == {"state": "paired", "link_sent_at": None, "devices": 2}


def test_approval_mode_holds_new_device(g):
    g.put_settings(values={"pairing.approval": True})
    first = g.pair(PHONE_A)
    assert first["state"] == "active", "the first phone of a card needs no approval"
    second = g.pair(PHONE_A, client=g.public(net(81)))
    assert second["state"] == "pending_approval"
    r = g.exchange(second)
    assert r.status_code == 403 and r.json()["code"] == "pending_approval"
    card = g.cards["דנה לוי"]
    a = g.c.post(f"{API}/tenants/cards/{card['id']}/devices/approve", json={"device_id": second["device_id"], "approve": True})
    assert a.status_code == 200, a.text
    assert g.exchange(second).status_code == 200
    rows = [json.loads(r["detail_json"]) for r in g.rows("SELECT detail_json FROM tenant_activity WHERE action IN ('pair.completed', 'device.approved') ORDER BY id")]
    assert [d.get("result") for d in rows] == ["active", "pending_approval", "approved"]


def test_code_text_has_no_link(g):
    """The gate hands WhatsApp only the number's keyed hash and the code: no link, no building, no name (the words are the WhatsApp
    row's, tests/test_tenants_wa_2690.py)."""
    g.start(PHONE_A)
    g.code_for(PHONE_A)
    req = g.wa.codes[0]
    assert req.phone_key == g.phone_key(PHONE_A) and re.fullmatch(r"\d{6}", req.code)
    assert req.minutes == 5 and req.lang is None
    assert re.fullmatch(r"[0-9a-f]{16}", req.handle.ref), "the reference is the attempt id"
    link = g.link()
    assert link not in repr(req) and "מבנה" not in repr(req)


# ================================================================ T5 a number moved to another person

def test_number_change_ends_pairings(g):
    p = g.pair(PHONE_A)
    g.session(p)
    card = g.cards["דנה לוי"]
    r = g.c.patch(f"{API}/tenants/cards/{card['id']}", json={"revision": card["revision"], "phone": "050-000-0177"})
    assert r.status_code == 200, r.text
    assert g.device_row(p["device_id"])["state"] == "revoked" and g.device_row(p["device_id"])["ended_reason"] == "number_changed"
    assert g.get(p, "/api/me").status_code == 401, "the next request is refused"
    assert g.exchange(p).status_code == 401


def test_card_removed_ends_pairings(g):
    p = g.pair(PHONE_A)
    g.session(p)
    card = g.cards["דנה לוי"]
    r = g.c.delete(f"{API}/tenants/cards/{card['id']}?revision={card['revision']}")
    assert r.status_code == 200, r.text
    assert g.device_row(p["device_id"])["ended_reason"] == "card_removed"
    assert g.get(p, "/api/me").status_code == 401


def test_no_live_card_ends_device_at_exchange(g):
    p = g.pair(PHONE_A)
    with g.db.connection() as conn:  # the card leaves without the hooks (an older path, a restore): the exchange still ends it
        conn.execute("UPDATE tenant_cards SET removed_at = '2026-12-15T10:00:00Z' WHERE id = ?", (g.cards["דנה לוי"]["id"],))
    r = g.exchange(p)
    assert r.status_code == 401 and r.json()["code"] == "device_ended"
    assert g.device_row(p["device_id"])["ended_reason"] == "no_card"


def test_idle_device_expires(g):
    from smplwise.services.tenants import gate_devices

    p = g.pair(PHONE_A, kind="android")
    b = g.pair(PHONE_B, client=g.public(net(82)))
    g.clock.advance(31 * 86400)
    assert g.exchange(b).status_code == 401, "a browser pairing ends after 30 idle days"
    assert g.device_row(b["device_id"])["ended_reason"] == "idle"
    assert g.exchange(p).status_code == 200, "an app pairing is not idle yet"
    g.clock.advance(181 * 86400)
    with g.db.connection() as conn:
        n = gate_devices.expire_idle(conn, g.clock())
    assert n == 1 and g.device_row(p["device_id"])["ended_reason"] == "idle"


# ================================================================ T6 a stolen or lost phone

def test_management_revoke_ends_next_request(g):
    p = g.pair(PHONE_A)
    g.session(p)
    assert g.get(p, "/api/me").status_code == 200
    r = g.c.delete(f"{API}/tenants/devices/{p['device_id']}")
    assert r.status_code == 200, r.text
    assert g.get(p, "/api/me").status_code == 401, "no cached 'still valid'"
    rows = [json.loads(r["details_json"]) for r in g.rows("SELECT details_json FROM audit_log WHERE action = 'tenants.device.revoked'")]
    assert rows and rows[-1]["reason"] == "management" and rows[-1]["actor_kind"] == "user"


def test_resident_ends_own_other_device(g):
    lost = g.pair(PHONE_A)
    g.session(lost)
    mine = g.pair(PHONE_A, client=g.public(net(83)))
    g.session(mine)
    r = g.delete(mine, f"/api/devices/{lost['device_id']}", {"client_request_id": crid()})
    assert r.status_code == 200, r.text
    assert g.get(lost, "/api/me").status_code == 401
    assert g.get(mine, "/api/me").status_code == 200


def test_resident_cannot_end_foreign_device(g):
    foreign = g.pair(PHONE_B)
    g.session(foreign)
    mine = g.pair(PHONE_A, client=g.public(net(84)))
    g.session(mine)
    r = g.delete(mine, f"/api/devices/{foreign['device_id']}", {"client_request_id": crid()})
    nope = g.delete(mine, "/api/devices/0123456789abcdef", {"client_request_id": crid()})
    assert r.status_code == nope.status_code == 404 and r.content == nope.content
    assert g.get(foreign, "/api/me").status_code == 200


# ================================================================ T7 a copy of the device credential

def test_credential_rotates_each_exchange(g):
    p = g.pair(PHONE_A, kind="android")
    seen = {p["credential"]}
    for _ in range(3):
        r = g.exchange(p)
        assert r.status_code == 200, r.text
        assert p["credential"] not in seen
        seen.add(p["credential"])
    b = g.pair(PHONE_B, client=g.public(net(85)))
    before = b["credential"]
    assert g.exchange(b).status_code == 200 and b["credential"] != before, "the browser cookie rotates too"


def test_old_credential_reuse_ends_device(g):
    p = g.pair(PHONE_A, kind="android")
    stolen = p["credential"]
    assert g.exchange(p).status_code == 200
    g.clock.advance(21)
    assert g.exchange(p).status_code == 200  # the phone moved on twice
    r = g.exchange(p, credential=stolen)
    assert r.status_code == 401 and r.json()["code"] == "device_ended"
    assert g.device_row(p["device_id"])["ended_reason"] == "reuse"
    assert g.exchange(p).status_code == 401, "the legitimate phone pairs again by number and code"
    assert g.rows("SELECT action FROM audit_log WHERE action = 'tenants.device.revoked'")


def test_retry_grace_only_for_unused_child(g):
    p = g.pair(PHONE_A, kind="android")
    parent = p["credential"]
    assert g.exchange(p).status_code == 200  # the answer "was lost": the phone retries with the parent inside 20 s
    child = p["credential"]
    r = g.exchange(p, credential=parent)
    assert r.status_code == 200, "a retry inside the grace while the child was never used"
    retried = p["credential"]
    g.clock.advance(21)  # the replaced child is the retry's sibling until one of the two is used (two tabs, L1 / N3)
    assert g.exchange(p, credential=child).status_code == 200, "the sibling still works after the grace"
    assert g.exchange(p, credential=retried).status_code == 401, "the other value is then an old value: reuse"
    assert g.device_row(p["device_id"])["ended_reason"] == "reuse"
    q = g.pair(PHONE_B, kind="android", client=g.public(net(86)))
    parent = q["credential"]
    assert g.exchange(q).status_code == 200
    assert g.exchange(q).status_code == 200  # the child was used
    assert g.exchange(q, credential=parent).status_code == 401
    assert g.device_row(q["device_id"])["ended_reason"] == "reuse"


def test_android_exchange_needs_valid_signature(g):
    p = g.pair(PHONE_A, kind="android")
    r = g.exchange(p, bad_signature=True)
    assert r.status_code == 401 and r.json()["code"] == "signature_invalid"
    cl: TestClient = p["client"]
    r = cl.post(f"/{PREFIX}/api/session", json={"credential": p["credential"]})
    assert r.status_code in (401, 422)
    assert g.exchange(p).status_code == 200, "a refused signature neither rotates nor ends the device"


def test_garbage_credential_never_ends_a_device(g):
    p = g.pair(PHONE_A, kind="android")
    forged = "arxr1_" + "A" * 80
    r = p["client"].post(f"/{PREFIX}/api/session", json={"credential": forged, "ts": int(g.clock()), "signature": "AAAA"})
    assert r.status_code == 401
    assert g.device_row(p["device_id"])["state"] == "active"


# ================================================================ T8 replay

def test_write_replayed_once(g):
    p = g.pair(PHONE_A)
    g.session(p)
    rid = crid()
    a = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": rid})
    b = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": rid})
    assert a.status_code == b.status_code == 200 and a.json() == b.json()
    assert b.headers.get("x-idempotent-replay") == "1"
    assert len(g.rows("SELECT id FROM tenant_activity WHERE action = 'consent.changed' AND actor_kind = 'resident'")) == 1
    c = g.post(p, "/api/consent", {"answer": "no", "client_request_id": rid})
    assert c.status_code == 409


def test_stale_signed_exchange_refused(g):
    p = g.pair(PHONE_A, kind="android")
    r = g.exchange(p, ts=int(g.clock()) - 121)
    assert r.status_code == 401 and r.json()["code"] == "stale_request"
    r = g.exchange(p, ts=int(g.clock()) + 121)
    assert r.status_code == 401
    assert g.exchange(p).status_code == 200


def test_session_expires(g):
    p = g.pair(PHONE_A)
    g.session(p)
    g.clock.advance(15 * 60 - 5)
    assert g.get(p, "/api/me").status_code == 200
    g.clock.advance(10)
    r = g.get(p, "/api/me")
    assert r.status_code == 401 and r.json()["code"] == "session_required"


# ================================================================ T9 a resident reaches operator routes

def create_app_without_dev(settings):
    import dataclasses

    from smplwise.main import create_app

    return create_app(dataclasses.replace(settings, dev_user=None))


def test_gate_values_rejected_by_operator_routes(settings, monkeypatch):
    g = build_gate(settings, monkeypatch)
    p = g.pair(PHONE_A)
    g.session(p)
    anon = TestClient(create_app_without_dev(settings))
    plain = anon.get(f"{API}/me")
    assert plain.status_code == 401
    for headers in ({"x-gate-session": p["session"]}, {"authorization": f"Bearer {p['session']}"},
                    {"authorization": f"Bearer {p['credential']}"}, {"cookie": f"{COOKIE}={p['credential']}"},
                    {"x-gate-building": g.link()}):
        for path in ("/me", "/tenants/summary", f"/tenants/cards/{g.cards['דנה לוי']['id']}"):
            r = anon.get(f"{API}{path}", headers=headers)
            assert r.status_code == 401 and r.json()["code"] == plain.json()["code"], (headers.keys(), path, r.text)


def _operator_routes(app) -> list[tuple[str, str]]:
    """Every (method, full path template) of the operator application (FastAPI keeps an included router as one lazy entry; the same walk
    as tests/test_local_auth_inventory.py)."""
    from fastapi.routing import APIRoute

    try:
        from fastapi.routing import iter_route_contexts
    except ImportError:
        contexts = [(r, getattr(r, "path", None), getattr(r, "methods", None)) for r in app.router.routes]
    else:
        contexts = [(c.original_route, c.path, c.methods) for c in iter_route_contexts(app.router.routes)]
    return sorted({(m, path) for original, path, methods in contexts if isinstance(original, APIRoute) and path
                   for m in set(methods or ()) - {"HEAD"}})


def test_operator_inventory_not_found_on_gate(g):
    import dataclasses

    p = g.pair(PHONE_A)
    g.session(p)
    cl: TestClient = p["client"]
    uniform = _uniform_404(cl)
    fam = g.app.gate_family
    fam.gate.limits = dataclasses.replace(fam.gate.limits, static_net=((60.0, 1_000_000),))  # the sweep is one client
    routes = _operator_routes(g.c.app)
    assert len(routes) > 1000

    def no_close(shape):  # an unread body closes the connection - the tickets edge does the same for its unknown paths
        return shape[0], shape[1], [h for h in shape[2] if h[0] != "connection"]

    shared = []
    for method, path in routes:
        concrete = re.sub(r"\{[^}]+\}", "0123456789abcdef", path)
        if fam.match(method, "/r" + concrete) is not None:  # the gate's own page at its root, not an operator route reached
            shared.append((method, path))
            continue
        body = {} if method in ("POST", "PUT", "PATCH") else None
        r = cl.request(method, f"/{PREFIX}{concrete}", headers={"x-gate-session": p["session"]}, json=body)
        assert no_close(_shape(r)) == uniform, (method, path, r.status_code)
    assert set(shared) <= {("GET", "/")}, shared
    for path in ("/api/v1/me", "/api/v1/tenants/summary", f"/{PREFIX}/api/v1/me", f"/{PREFIX}/../api/v1/me", f"/{PREFIX}/r/api/me",
                 "/r/api/me", f"/{PREFIX}/t/api/ticket", f"/{PREFIX}/p/v1/whoami"):
        r = cl.get(path, headers={"x-gate-session": p["session"]})
        assert r.status_code == 404, path


def test_gate_modules_import_allow_list():
    allowed = {
        "smplwise.db", "smplwise.audit", "smplwise.test_reset",
        "smplwise.cookie_names",  # COOKIE-HOST-PREFIX-PUBLIC-2740: the cookie names only (a constants module that imports nothing)
        "smplwise.services.secret_files", "smplwise.services.messaging_runtime",
        "smplwise.services.tickets.public_http", "smplwise.services.tickets.public_prefix", "smplwise.services.tickets.ratelimit",
    }
    tenants = "smplwise.services.tenants."
    # vocabulary: the one reader of the site kind (TENANTS-BOARD-2690; it imports only settings_doc and model, both listed here)
    allowed_tenants = {"activity", "model", "settings_doc", "store", "registry", "wa", "text", "backup_lists", "vocabulary",
                       "app_release"}  # TENANTS-LINK-2690: gate_download checks the package (no operator identity in it)
    # a later row's module that needs more than the common list names it here, for that file alone (inquiries review L6); a name of
    # this table is never in the common list, so a merge that widened the common list fails here instead of passing quietly
    upload_pair = {"smplwise.services.tickets.image_intake", "smplwise.services.tickets.public_multipart"}
    # TENANTS-ANSWERS-A-2690 (owner Q35): the first screen's developer logo is the company logo's one reader (stamped, checked bytes)
    logo = {"smplwise.services.brand_assets"}
    # GATE-EDGE-VISIBILITY-2730: the gate's request line and its line budget are the tickets edge's (one reader of what may be written)
    request_line = {"smplwise.services.tickets.public_log"}
    # TENANTS-COMMITTEE-SCHEDULES-2740: the committee's schedule values read the seat (committee) and the item rules (committee_items) -
    # pure rules over the module's own tables, no schedule code; for that file alone
    committee_items = {"smplwise.services.tenants.committee", "smplwise.services.tenants.committee_items"}
    per_file: dict[str, set[str]] = {"gate_inquiries.py": upload_pair, "gate_inquiry_store.py": upload_pair, "gate_app.py": logo | request_line,
                                     "gate_links.py": logo, "gate_committee_items.py": committee_items,
                                     # RESIDENT-BILLS-2790: the bills as a resident may see them (no operator identity, no rbac in it)
                                     "gate_bills.py": {"smplwise.services.resident_bills"},
                                     # TENANT-DOCUMENTS-2820: the page pictures' folder, confined
                                     "gate_document_store.py": {"smplwise.services.safe_paths"}}
    # TENANTS-COMMITTEE-MODE-2740: committee mode reads the seat (committee) and sends a building message through the messages module's
    # own interface (audience, delivery, messages) - none of them imports the operator identity, a router or rbac; for these two files alone
    committee_mode = {"committee", "audience", "delivery", "messages"}
    per_file_tenants: dict[str, set[str]] = {"gate_committee.py": committee_mode, "gate_committee_store.py": {"committee"},
                                            # TENANT-DOCUMENTS-2820: who sees a document is the messages' own audience rule
                                            "gate_document_store.py": {"audience"}}
    assert not allowed_tenants & set().union(*per_file_tenants.values()), "a per-file allowance is never in the common list"
    assert not allowed & set().union(*per_file.values()), "a per-file allowance is never in the common list"
    found: dict[str, set[str]] = {}
    for path in sorted((PKG / "services" / "tenants").glob("gate_*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        mods: set[str] = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom):
                if node.level == 0:
                    mods.add(node.module or "")
                    continue
                base = {1: "smplwise.services.tenants", 2: "smplwise.services", 3: "smplwise"}[node.level]
                if node.module:
                    mods.add(f"{base}.{node.module}")
                else:
                    mods.update(f"{base}.{a.name}" for a in node.names)
            elif isinstance(node, ast.Import):
                mods.update(a.name for a in node.names)
        found[path.name] = {m for m in mods if m.startswith("smplwise")}
    assert found, "the gate modules exist"
    for name, mods in found.items():
        for m in mods:
            if m.startswith(tenants):
                short = m[len(tenants):]
                # RELEASE-2740-TRAIN: SCHEDULES names its allowance by module (`per_file`), MODE by short name (`per_file_tenants`) - both hold
                assert (short in allowed_tenants or short.startswith("gate_") or m in per_file.get(name, set())
                        or short in per_file_tenants.get(name, set())), (name, m)
                continue
            assert m in allowed or m in per_file.get(name, set()), (name, m)


# ================================================================ T10 another resident's data

def test_foreign_ids_not_found_everywhere(g):
    other = g.pair(PHONE_B)
    g.session(other)
    p = g.pair(PHONE_A, client=g.public(net(87)))
    g.session(p)
    nope = g.delete(p, "/api/devices/ffffffffffffffff", {"client_request_id": crid()})
    foreign = g.delete(p, f"/api/devices/{other['device_id']}", {"client_request_id": crid()})
    assert _shape(nope) == _shape(foreign) and nope.status_code == 404
    mine = {d["id"] for d in g.get(p, "/api/devices").json()["devices"]}
    assert other["device_id"] not in mine


def test_me_returns_only_own_cards(g):
    p = g.pair(PHONE_A)
    g.session(p)
    me = g.get(p, "/api/me").json()
    assert [c["name"] for c in me["cards"]] == ["דנה לוי"]
    assert "אלי מזרחי" not in json.dumps(me, ensure_ascii=False) and "phone" not in json.dumps(me)
    r = p["client"].get(f"/{PREFIX}/api/me?card_id={g.cards['אלי מזרחי']['id']}", headers={"x-gate-session": p["session"]})
    assert r.status_code in (200, 404) and "אלי מזרחי" not in r.text


# ================================================================ T13 flooding

def test_rate_gate_before_database(g, monkeypatch):
    cl = g.public(net(90))
    link = g.link()
    for _ in range(g.app.gate_family.gate.limits.start_net[0][1]):  # TENANTS-ANSWERS-A-2690 Q5: a setting (default 20)
        assert g.start(UNKNOWN, cl, link=link).status_code == 200
    opened: list[str] = []
    orig = Database.connection

    @contextlib.contextmanager
    def spy(self, mode="write", label=None, durable=True):
        opened.append(label or "")
        with orig(self, mode, label, durable) as conn:
            yield conn

    monkeypatch.setattr(Database, "connection", spy)
    r = g.start(UNKNOWN, cl, link=link)
    assert r.status_code == 429 and r.json()["code"] == "rate_limited" and "retry-after" in r.headers
    assert not [o for o in opened if o.startswith("tenants.gate")], opened
    for _ in range(25):
        cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": "B" * 32})
    opened.clear()
    r = cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": "C" * 32})
    assert r.status_code == 429 and not [o for o in opened if o.startswith("tenants.gate")]


def test_start_caps_network_link_installation(g):
    from smplwise.services.tenants import gate_limits

    fam = g.app.gate_family
    fam.gate.limits = gate_limits.GateLimits(start_link=((3600.0, 4),), start_all=((3600.0, 6),))
    link = g.link()
    codes = [g.start(UNKNOWN, g.public(net(600 + n + 1)), link=link).status_code for n in range(5)]
    assert codes == [200, 200, 200, 200, 429], "per building link"
    link_b = g.link("building_b")
    codes = [g.start(UNKNOWN, g.public(net(600 + n + 20)), link=link_b).status_code for n in range(3)]
    assert codes == [200, 200, 429], "the whole installation"


# ================================================================ T14 locking a resident out

def test_pause_keeps_existing_devices(g):
    p = g.pair(PHONE_A, kind="android")
    peers = iter(net(300 + n) for n in range(1, 200))
    _kill_attempts(g, 3, peers)
    assert g.exchange(p).status_code == 200, "the pause stops new pairings only"
    card = g.cards["דנה לוי"]
    pairing = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["pairing"]
    assert pairing["paused"] is True and pairing["paused_until"]


def test_management_lifts_pause(g):
    peers = iter(net(300 + n) for n in range(1, 200))
    _kill_attempts(g, 3, peers)
    sent = len(g.wa.codes)
    card = g.cards["דנה לוי"]
    r = g.c.post(f"{API}/tenants/cards/{card['id']}/pairing/resume")
    assert r.status_code == 200, r.text
    assert r.json()["pairing"]["paused"] is False
    g.start(PHONE_A, g.public(next(peers)))
    g.code_for(PHONE_A)
    assert len(g.wa.codes) == sent + 1
    assert g.rows("SELECT id FROM audit_log WHERE action = 'tenants.pair.resumed'")


# ================================================================ T15 a leaked building link

def test_link_replaced_dead_at_once(g):
    from smplwise.services.tenants import gate_links

    old = g.link()
    assert g.public().get(f"/{PREFIX}/api/building", headers={"x-gate-building": old}).status_code == 200
    new = gate_links.replace_link(g.db, g.settings.data_dir, g.ids["building"], actor_ref="test")
    assert new != old and g.link() == new
    cl = g.public(net(91))
    uniform = _uniform_404(cl)
    assert _shape(cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": old})) == uniform
    assert _shape(g.start(PHONE_A, cl, link=old)) == uniform
    assert g.start(PHONE_A, cl, link=new).status_code == 200
    assert g.rows("SELECT id FROM audit_log WHERE action = 'tenants.link.replaced'")


def test_link_never_in_path_or_query(g):
    link = g.link()
    cl = g.public()
    uniform = _uniform_404(cl)
    assert cl.get(f"/{PREFIX}/api/building?b={link}").status_code == 404
    assert _shape(cl.get(f"/{PREFIX}/api/building/{link}")) == uniform
    assert _shape(cl.get(f"/{PREFIX}/{link}")) == uniform
    for _m, template, _k in g.app.gate_family.route_table():
        assert "link" not in template and "{building" not in template


def test_unknown_link_uniform_not_found(g):
    cl = g.public()
    uniform = _uniform_404(cl)
    for headers in ({}, {"x-gate-building": "Z" * 32}, {"x-gate-building": "short"}, {"x-gate-building": g.link() + "x"}):
        assert _shape(cl.get(f"/{PREFIX}/api/building", headers=headers)) == uniform, headers
        r = cl.post(f"/{PREFIX}/api/pair/start", json={"phone": PHONE_A}, headers=headers)
        assert _shape(r) == uniform, headers


# ================================================================ T17 cross-site requests and script injection

def test_no_cors_headers(g):
    cl = g.public()
    for method, path in (("OPTIONS", "/api/pair/start"), ("GET", "/api/building"), ("POST", "/api/pair/start")):
        r = cl.request(method, f"/{PREFIX}{path}", headers={"origin": "https://evil.example", "access-control-request-method": "POST",
                                                            "x-gate-building": g.link()}, json={"phone": UNKNOWN} if method == "POST" else None)
        assert not [k for k in r.headers if k.lower().startswith("access-control-")], (method, path)
        assert "default-src 'none'" in r.headers["content-security-policy"]
    assert cl.options(f"/{PREFIX}/api/pair/start").status_code == 404


def test_write_needs_session_header(g):
    p = g.pair(PHONE_A)
    g.session(p)
    cl: TestClient = p["client"]
    r = cl.post(f"/{PREFIX}/api/consent", json={"answer": "yes", "client_request_id": crid()})
    assert r.status_code == 401 and r.json()["code"] == "session_required", "the credential cookie never stands in for the session"
    r = cl.post(f"/{PREFIX}/api/consent", content=b"answer=yes", headers={"x-gate-session": p["session"],
                                                                          "content-type": "application/x-www-form-urlencoded"})
    assert r.status_code == 415


def test_cookie_attributes_and_path(g):
    cl = g.public()
    r = g.start(PHONE_A, cl)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), cl)
    assert v.status_code == 200 and "credential" not in v.json(), "a browser never sees the credential in a body"
    cookie = v.headers["set-cookie"]
    parts = [p.strip() for p in cookie.split(";")]
    assert parts[0].startswith(f"{COOKIE}=")
    low = {p.lower() for p in parts[1:]}
    assert "httponly" in low and "secure" in low and "samesite=strict" in low
    assert "path=/" in low, "COOKIE-HOST-PREFIX-PUBLIC-2740: a `__Host-` cookie lives at the root"
    assert any(p.startswith("max-age=") for p in low)
    assert "domain" not in cookie.lower()
    other = cl.get(f"/{PREFIX}/api/building", headers={"x-gate-building": g.link(), "cookie": f"{COOKIE}=x; arx_session=y"})
    assert "set-cookie" not in other.headers


# ================================================================ T18 secrets and personal data in logs

def test_no_secret_in_logs_audit_activity(g, caplog):
    caplog.set_level(logging.DEBUG)
    p = g.pair(PHONE_A, kind="android")
    g.session(p)
    g.post(p, "/api/consent", {"answer": "yes", "client_request_id": crid()})
    att = g.start(PHONE_A, g.public(net(92))).json()["attempt"]
    code = g.code_for(PHONE_A)
    g.verify(att, _wrong(code), g.public(net(93)))
    secrets_ = {"digits": "972500000101", "local": "0500000101", "code": code, "link": g.link(), "credential": p["credential"],
                "session": p["session"], "attempt": att}
    sinks = {"log": caplog.text}
    with g.db.connection(mode="read") as conn:
        for table in ("audit_log", "tenant_activity", "tenant_pair_attempts", "tenant_devices", "tenant_device_tokens",
                      "tenant_gate_requests", "tenant_building_links"):
            sinks[table] = json.dumps([list(r) for r in conn.execute(f"SELECT * FROM {table}").fetchall()], ensure_ascii=False)
    for sink, text in sinks.items():
        for name, value in secrets_.items():
            if name == "code" and sink == "log":
                continue  # six digits occur by chance in timings; the code's absence is checked in every table
            assert value not in text, (name, sink)


# ================================================================ security review 2026-12-15 (H1, M1-M3, L1-L4): each test was red first

def _trace(monkeypatch, label_prefix: str) -> dict[str, list[str]]:
    """Every statement of the connections whose label starts with `label_prefix`, values blanked."""
    statements: dict[str, list[str]] = {"now": []}
    orig = Database.connection

    @contextlib.contextmanager
    def traced(self, mode="write", label=None, durable=True):
        with orig(self, mode, label, durable) as conn:
            on = bool(label and label.startswith(label_prefix))
            if on:
                conn.set_trace_callback(lambda s: statements["now"].append(re.sub(r"'[^']*'", "?", s)))
            try:
                yield conn
            finally:
                if on:
                    conn.set_trace_callback(None)

    monkeypatch.setattr(Database, "connection", traced)
    return statements


@pytest.mark.parametrize("limit", [1, 2])
def test_approval_mode_cannot_be_bypassed_by_the_device_limit(g, limit):
    """H1: with approval on, a newcomer never releases the approved phone and never becomes active by itself - however many times a
    number is paired; the limit over the active phones is applied when the management approves."""
    g.put_settings(values={"pairing.approval": True, "pairing.devices_per_phone": limit})
    first = g.pair(PHONE_A)
    assert first["state"] == "active"
    newcomers = []
    cap = max(limit, 3)  # the phones that may wait at once (delta review N5: a pairing releases no waiting phone either)
    for i in range(cap):
        g.clock.advance(1200)  # under the number's code caps (3 an hour)
        p = g.pair(PHONE_A, client=g.public(net(81 + i)))
        assert p["state"] == "pending_approval", (i, p["state"])
        r = g.exchange(p)
        assert r.status_code == 403 and r.json()["code"] == "pending_approval", r.text
        assert g.device_row(first["device_id"])["state"] == "active", "a pairing never releases the approved phone"
        newcomers.append(p)
    g.clock.advance(1261)
    cl = g.public(net(95))
    r = g.start(PHONE_A, cl)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), cl)
    assert v.status_code == 409 and v.json()["code"] == "device_limit", "past the waiting bound a pairing is refused"
    assert g.exchange(first).status_code == 200
    waiting = g.rows("SELECT id FROM tenant_devices WHERE state = 'pending_approval'")
    assert sorted(w["id"] for w in waiting) == sorted(p["device_id"] for p in newcomers), "nothing was released: every phone still waits"
    last = newcomers[-1]
    card = g.cards["דנה לוי"]
    a = g.c.post(f"{API}/tenants/cards/{card['id']}/devices/approve", json={"device_id": last["device_id"], "approve": True})
    assert a.status_code == 200, a.text
    assert g.exchange(last).status_code == 200
    row = g.device_row(first["device_id"])
    if limit == 1:
        assert (row["state"], row["ended_reason"]) == ("revoked", "limit"), "the limit is applied at the approval"
    else:
        assert row["state"] == "active"


def test_unattested_android_gets_browser_rules(g, monkeypatch):
    """M1: an `android` pairing whose key no Key Attestation vouches for gets the browser's rules: refused while browser pairing is
    off, the browser lifetimes, shown as a browser. An attested key (row ANDROID's verifier, faked here) keeps the app's rules."""
    g.put_settings(switches={"gate_browser": False})
    from tenants_gate_world import Android

    r = g.start(PHONE_A)
    v = g.verify(r.json()["attempt"], g.code_for(PHONE_A), kind="android", key=Android().public_b64)
    assert v.status_code == 403 and v.json()["code"] == "browser_off", v.text
    app = g.pair(PHONE_A, kind="android", client=g.public(net(140)))
    assert app["state"] == "active", "an attested app key pairs while browser pairing is off"
    g.put_settings(switches={"gate_browser": True})
    soft = g.pair(PHONE_B, kind="android", client=g.public(net(141)), attested=False)
    assert soft["state"] == "active"
    assert g.device_row(soft["device_id"])["attested"] == 0 and g.device_row(app["device_id"])["attested"] == 1
    card = g.cards["אלי מזרחי"]
    listed = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["devices"]
    assert [d["kind"] for d in listed] == ["browser"], "the management sees an unattested key as a browser"
    g.session(soft)
    assert g.get(soft, "/api/me").json()["device"]["kind"] == "browser"
    g.clock.advance(31 * 86400)
    r = g.exchange(soft)
    assert r.status_code == 401 and g.device_row(soft["device_id"])["ended_reason"] == "idle", "the browser's 30 idle days"
    assert g.exchange(app).status_code == 200, "the attested app keeps its own idle time"


def test_limiter_never_forgets_installation_windows():
    """M2: the installation-wide and per-link windows live outside the evictable map; a per-network window is evicted only when it is
    empty; a map full of live windows never forgets one - a new key shares the overflow series instead (delta review N4)."""
    from smplwise.services.tenants.gate_limits import GateLimiter

    t = [1000.0]
    lim = GateLimiter(lambda: t[0])
    for _ in range(300):
        assert lim.admit("pair_start", [("start_all", "*")]) is None
    for _ in range(60):
        assert lim.admit("pair_start", [("start_link", "L")]) is None
    assert lim.admit("pair_start", [("start_all", "*")]) is not None
    assert lim.admit("pair_start", [("start_link", "L")]) is not None
    for _ in range(lim.limits.start_net[0][1]):  # TENANTS-ANSWERS-A-2690 Q5: the per-network join window is a setting (default 20)
        assert lim.admit("pair_start", [("start_net", "victim")]) is None
    assert lim.admit("pair_start", [("start_net", "victim")]) is not None
    flood = [lim.admit("static", [("static_net", f"n{i}")]) for i in range(lim.limits.max_keys + 1)]
    assert lim.admit("pair_start", [("start_all", "*")]) is not None, "the installation's hour is never forgotten"
    assert lim.admit("pair_start", [("start_link", "L")]) is not None, "nor a building link's hour"
    assert lim.admit("pair_start", [("start_net", "victim")]) is not None, "a live per-network window is never forgotten"
    assert flood.count(None) == lim.limits.max_keys + 1, "full of live windows: the newest share the overflow, nothing is forgotten"
    assert lim.refused().get("limiter_full", 0) >= 1
    t[0] += 61  # every static window is empty now
    assert lim.admit("static", [("static_net", "late")]) is None, "empty windows make room"
    t[0] += 3600
    assert lim.admit("pair_start", [("start_all", "*")]) is None


def _body_scope(n: int, path: str = "/api/session", length: int = 100, extra: tuple = ()) -> dict:
    full = f"/{PREFIX}{path}"
    return {"type": "http", "method": "POST", "path": full, "raw_path": full.encode(), "query_string": b"",
            "client": (net(n), 5000), "headers": [(b"content-type", b"application/json"), (b"content-length", str(length).encode()), *extra]}


async def _call(fam, scope: dict, receive) -> tuple[int, dict]:
    sent: list[dict] = []

    async def send(m):
        sent.append(m)

    await fam(scope, receive, send)
    return sent[0]["status"], {k.decode(): v.decode() for k, v in sent[0]["headers"]}


def test_slow_body_pays_its_budget(g, monkeypatch):
    """M3 (with delta review N1/N2): a request pays its network's body budget and its route's window before the first read; at most
    two bodies of one network are read at once; a 408 counts for the audit row - and the network loses time, it is never locked."""
    from smplwise.services.tenants import gate_app, gate_limits

    monkeypatch.setattr(gate_app, "IDLE_S", 0.05)
    monkeypatch.setattr(gate_app, "DEADLINE_S", 0.1)
    fam = g.app.gate_family
    reads: list[int] = []

    async def one(n: int) -> int:
        async def receive():
            reads.append(n)
            await asyncio.sleep(1)
            return {"type": "http.request", "body": b"", "more_body": True}

        return (await _call(fam, _body_scope(n), receive))[0]

    def burst(n: int, k: int) -> list[int]:
        async def run():
            return await asyncio.gather(*(one(n) for _ in range(k)))

        return list(asyncio.run(run()))

    statuses = burst(200, 12)
    assert statuses.count(408) == 2 and statuses.count(429) == 10, statuses
    assert len(reads) == 2, "the refused ones were never read"
    assert burst(200, 1) == [408]
    assert burst(200, 1) == [408], "a network whose bodies timed out is still read (N2: no lock-out)"
    refused = fam.gate.refused()
    assert refused.get("body_timeout") == 4 and refused.get("body_busy") == 10, refused
    reads.clear()
    fam.gate.limits = gate_limits.GateLimits(exchange_net=((60.0, 1),))
    assert burst(201, 2) == [408, 429] and reads == [201], "the route's window is paid before the first read"
    fam.gate.limits = gate_limits.GateLimits(body_net=((60.0, 1),))
    assert burst(202, 2) == [408, 429] and reads == [201, 202], "and the body budget"


def test_slow_complete_bodies_cannot_hold_the_body_slots(g, monkeypatch):
    """Delta review N1: bodies that crawl in just inside the deadline cannot keep other networks out. A body has a short deadline, a
    network reads at most two bodies at once and one once the reading pool is half full, so a fifth network's body is read in every
    round; a body that took long counts as slow, and a network with many slow bodies gets a shorter deadline (it loses time)."""
    from smplwise.services.tenants import gate_app

    monkeypatch.setattr(gate_app, "IDLE_S", 0.9)
    monkeypatch.setattr(gate_app, "DEADLINE_S", 1.5)
    monkeypatch.setattr(gate_app, "BODY_READS_MAX", 8)  # the pool of the first fix: fairness alone keeps a slot free
    monkeypatch.setattr(gate_app, "SLOW_BODY_S", 0.3, raising=False)
    monkeypatch.setattr(gate_app, "PENALTY_DEADLINE_S", 0.8, raising=False)
    monkeypatch.setattr(gate_app, "PENALTY_IDLE_S", 0.7, raising=False)
    fam = g.app.gate_family

    async def crawl(n: int) -> int:
        parts = [{"type": "http.request", "body": b"{", "more_body": True}, {"type": "http.request", "body": b"}", "more_body": False}]

        async def receive():
            await asyncio.sleep(0.6)  # two parts: the body is complete after 1.2 s of a 1.5 s deadline
            return parts.pop(0)

        return (await _call(fam, _body_scope(n, length=2), receive))[0]

    async def honest(n: int) -> int:
        async def receive():
            return {"type": "http.request", "body": b"{}", "more_body": False}

        return (await _call(fam, _body_scope(n, length=2), receive))[0]

    async def round_(i: int):
        slow = [asyncio.create_task(crawl(210 + k // 2)) for k in range(8)]  # four networks, two bodies each
        await asyncio.sleep(0.1)
        victim = await honest(250 + i)
        return victim, list(await asyncio.gather(*slow))

    rounds = [asyncio.run(round_(i)) for i in range(6)]
    assert [v for v, _ in rounds] == [401] * 6, ("the fifth network's body is read and answered in every round", rounds)
    first = rounds[0][1]
    assert first.count(401) == 6 and first.count(429) == 2, ("two bodies per network, one once the pool is half full", first)
    last = rounds[-1][1]
    assert last[:4] == [408] * 4, ("after a few rounds the slow networks' bodies are cut at the short deadline", rounds)
    assert fam.gate.refused().get("body_timeout", 0) >= 4


def test_slow_body_penalty_never_refuses_an_honest_body(g, monkeypatch):
    """Delta review N2: stalled bodies cost their network time, never its routes: after more stalled bodies than the slow window holds,
    an honest body of the same network is read and answered at once (no ten-minute wait); the penalty only cuts that network's
    bodies at a shorter deadline."""
    import time

    from smplwise.services.tenants import gate_app

    monkeypatch.setattr(gate_app, "IDLE_S", 0.4)
    monkeypatch.setattr(gate_app, "DEADLINE_S", 0.5)
    monkeypatch.setattr(gate_app, "SLOW_BODY_S", 0.02, raising=False)
    monkeypatch.setattr(gate_app, "PENALTY_DEADLINE_S", 0.05, raising=False)
    monkeypatch.setattr(gate_app, "PENALTY_IDLE_S", 0.04, raising=False)
    fam = g.app.gate_family
    window = fam.gate.limits.slow_body_net[0][1]

    async def stalled(n: int) -> tuple[int, dict]:
        async def receive():
            await asyncio.sleep(2)
            return {"type": "http.request", "body": b"{}", "more_body": False}

        return await _call(fam, _body_scope(n, length=2), receive)

    async def honest(n: int, path: str, body: bytes, extra: tuple = ()) -> tuple[int, dict]:
        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        return await _call(fam, _body_scope(n, path, len(body), extra), receive)

    answers = [asyncio.run(stalled(220)) for _ in range(window + 2)]
    assert [s for s, _h in answers] == [408] * (window + 2), "every stalled body is read and cut - none is refused before the read"
    t0 = time.monotonic()
    assert asyncio.run(stalled(220))[0] == 408
    assert time.monotonic() - t0 < 0.4, "the penalty: a shorter deadline for that network"
    status, headers = asyncio.run(honest(220, "/api/session", b"{}"))
    assert status == 401 and "retry-after" not in headers, "an honest body of the same network is read and answered"
    body = json.dumps({"phone": UNKNOWN}).encode()
    status, headers = asyncio.run(honest(220, "/api/pair/start", body, ((b"x-gate-building", g.link().encode()),)))
    assert status == 200, (status, headers)
    assert not [h for _s, h in answers if h.get("retry-after")], "no answer asks the network to wait"


def test_grace_sibling_does_not_end_device(g):
    """L1 / delta review N3: two tabs exchange the same credential inside the grace; whichever answer the browser keeps works - also at
    the page's next exchange, a whole session later. The first of the two values to come back wins and the other is then an old value
    (two holders: the second one ends the device, as before). A sibling is made only inside the grace."""
    from smplwise.services.tenants.gate_session import SESSION_S

    p = g.pair(PHONE_A)
    c1 = p["credential"]
    assert g.exchange(p).status_code == 200  # tab A: C1 -> C2
    c2 = p["credential"]
    assert g.exchange(p, credential=c1).status_code == 200  # tab B, inside the grace: C1 -> C3
    c3 = p["credential"]
    g.clock.advance(SESSION_S)  # the page's next exchange, when its session ends
    r = g.exchange(p, credential=c2)  # the cookie jar kept tab A's answer
    assert r.status_code == 200, r.text
    assert g.device_row(p["device_id"])["state"] == "active", "no false theft signal"
    r = g.exchange(p, credential=c3)  # the other answer comes back too: a second holder
    assert r.status_code == 401 and g.device_row(p["device_id"])["ended_reason"] == "reuse"
    q = g.pair(PHONE_B, client=g.public(net(150)))
    d1 = q["credential"]
    assert g.exchange(q).status_code == 200
    d2 = q["credential"]
    assert g.exchange(q, credential=d1).status_code == 200  # the jar kept tab B's answer (the current one)
    g.clock.advance(SESSION_S)
    assert g.exchange(q).status_code == 200
    r = g.exchange(q, credential=d2)
    assert r.status_code == 401 and g.device_row(q["device_id"])["ended_reason"] == "reuse", "the replaced sibling died with the first"
    w = g.pair(PHONE_C, client=g.public(net(151)), building="building_b")
    e1 = w["credential"]
    assert g.exchange(w).status_code == 200
    g.clock.advance(21)  # outside the grace the parent makes no sibling: it is an old value
    r = g.exchange(w, credential=e1)
    assert r.status_code == 401 and g.device_row(w["device_id"])["ended_reason"] == "reuse"


def test_verify_fifth_try_same_database_work(g, monkeypatch):
    """L2: the try that ends an attempt does the same database work for a number on a card and for any other number (the activity
    rows are written after the answer)."""
    statements = _trace(monkeypatch, "tenants.gate.pair.verify")
    known_att = g.start(PHONE_A, g.public(net(10))).json()["attempt"]
    wrong = _wrong(g.code_for(PHONE_A))
    unknown_att = g.start(UNKNOWN, g.public(net(20))).json()["attempt"]
    g.code_for(UNKNOWN)
    for _ in range(4):
        g.verify(known_att, wrong, g.public(net(11)))
        g.verify(unknown_att, wrong, g.public(net(21)))
    statements["now"] = []
    assert g.verify(known_att, wrong, g.public(net(12))).json()["attempts_left"] == 0
    known, statements["now"] = statements["now"], []
    assert g.verify(unknown_att, wrong, g.public(net(22))).json()["attempts_left"] == 0
    unknown = statements["now"]
    assert known and known == unknown, "the same statements on both paths"
    g.code_for(PHONE_A)  # the dispatcher writes the rows after the answer
    rows = g.rows("SELECT detail_json FROM tenant_activity WHERE action = 'pair.failed'")
    assert [json.loads(r["detail_json"])["reason"] for r in rows] == ["dead"]


def test_label_is_from_a_closed_list(g):
    """L3: the device label is mapped to a closed list (platform and browser) on the server; anything else is "other"."""
    def pair_label(label, n: int) -> str:
        g.clock.advance(1201)
        cl = g.public(net(n))
        r = g.start(PHONE_A, cl)
        device = {"kind": "browser", **({"label": label} if label is not None else {})}
        v = cl.post(f"/{PREFIX}/api/pair/verify", json={"attempt": r.json()["attempt"], "code": g.code_for(PHONE_A), "device": device})
        assert v.status_code == 200, v.text
        return g.device_row(v.json()["device_id"])["label"]

    assert pair_label("approved by management 0500000101", 130) == "other"
    assert pair_label("Android · Chrome", 131) == "Android · Chrome"
    assert pair_label("iphone / safari", 132) == "iPhone · Safari"
    assert pair_label(None, 133) == "other"
    g.clock.advance(1201)
    cl = g.public(net(134))
    r = g.start(PHONE_A, cl)
    device = {"kind": "browser", "label": "Mac · Safari", "app_version": "0500000101"}
    v = cl.post(f"/{PREFIX}/api/pair/verify", json={"attempt": r.json()["attempt"], "code": g.code_for(PHONE_A), "device": device})
    assert v.status_code == 200 and g.device_row(v.json()["device_id"])["app_version"] == "", "a version, or nothing"


def test_gate_never_claims_a_reserved_prefix(g):
    """L4: one reserved list for the gate (the tickets listener's names and the gate's own, `healthz` included): a reserved prefix -
    or one equal to the tickets prefix - is never claimed by the gate. Refusing it when it is saved is CORE's (merge note)."""
    from smplwise.services.tenants import settings_doc as sd
    from smplwise.services.tickets.public_prefix import RESERVED

    fam = g.app.gate_family
    # merged with CORE c9e71a42d: the settings now refuse a reserved prefix when saved (what this row asked of CORE); a value stored
    # before that still never makes the gate claim it
    rev = g.c.get(f"{API}/tenants/settings").json()["revision"]
    r = g.c.put(f"{API}/tenants/settings", json={"revision": rev, "switches": {"gate_prefix": "healthz"}})
    assert r.status_code == 422 and r.json()["details"]["problems"] == [{"field": "switch.gate_prefix", "code": "reserved"}], r.text
    with g.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.gate.prefix', 'healthz') "
                     "ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    g.refresh()
    scope = {"type": "http", "method": "GET", "path": "/healthz/api/building"}
    assert fam.claims(scope) is False
    for name in sorted(RESERVED | sd.GATE_PREFIX_RESERVED):
        fam.switch.prefix = name
        assert fam.claims({"type": "http", "method": "GET", "path": f"/{name}/api/building"}) is False, name
    fam.switch.prefix = "home"
    assert fam.claims({"type": "http", "method": "GET", "path": "/home/api/building"}) is True
    fam.tickets_prefix = lambda: "home"
    assert fam.claims({"type": "http", "method": "GET", "path": "/home/api/building"}) is False


def test_full_limiter_still_serves_a_new_network_within_the_overflow_budget():
    """Delta review N4: a map full of live windows no longer refuses every new client for a minute. New clients share one overflow
    series per window (they lose rate, nobody is locked out), and no live window is forgotten."""
    from smplwise.services.tenants.gate_limits import GateLimiter, GateLimits

    t = [1000.0]
    lim = GateLimiter(lambda: t[0], GateLimits(max_keys=200))
    for _ in range(lim.limits.start_net[0][1]):  # Q5: the per-network join window (default 20)
        assert lim.admit("pair_start", [("start_net", "victim")]) is None
    for i in range(199):
        assert lim.admit("static", [("static_net", f"n{i}")]) is None
    assert lim.admit("exchange", [("exchange_net", "returning")]) is None, "a new client is served while the map is full"
    shared = [lim.admit("exchange", [("exchange_net", f"new{i}")]) for i in range(40)]
    assert shared.count(None) == 29 and shared[-1] is not None, "new clients share one network's budget: rate, not a lock"
    assert lim.refused().get("limiter_full", 0) >= 30
    assert lim.admit("pair_start", [("start_net", "victim")]) is not None, "a live window is never forgotten"
    t[0] += 61  # the static windows are empty now: room again
    assert lim.admit("exchange", [("exchange_net", "late")]) is None


def test_newcomer_never_replaces_a_waiting_phone(g):
    """Delta review N5: in approval mode a pairing releases nothing - not the active phone (H1) and not a phone that waits. The
    resident's own waiting phone stays beside a newcomer's, and the management sees both next to Approve."""
    g.put_settings(values={"pairing.approval": True, "pairing.devices_per_phone": 1})
    first = g.pair(PHONE_A)
    g.clock.advance(1200)
    mine = g.pair(PHONE_A, client=g.public(net(81)))
    g.clock.advance(1200)
    other = g.pair(PHONE_A, client=g.public(net(82)))
    assert other["state"] == "pending_approval"
    assert g.device_row(mine["device_id"])["state"] == "pending_approval", "the resident's waiting phone was not pushed out"
    assert g.device_row(first["device_id"])["state"] == "active"
    card = g.cards["דנה לוי"]
    listed = g.c.get(f"{API}/tenants/cards/{card['id']}/devices").json()["devices"]
    waiting = sorted(d["id"] for d in listed if d["state"] == "pending_approval")
    assert waiting == sorted([mine["device_id"], other["device_id"]]), "the management sees every waiting phone"


def test_approve_checks_the_phone_still_waits_first(g):
    """Delta review N6: approving first makes sure the new phone still waits; only then is the active phone released (device limit).
    A stale device row releases nothing."""
    from smplwise.services.tenants import activity, gate_devices

    g.put_settings(values={"pairing.approval": True, "pairing.devices_per_phone": 1})
    first = g.pair(PHONE_A)
    g.clock.advance(1200)
    p = g.pair(PHONE_A, client=g.public(net(81)))
    assert p["state"] == "pending_approval"
    with g.db.connection() as conn:
        stale = gate_devices.get(conn, p["device_id"])
        gate_devices.end(conn, stale["id"], reason="refused", actor=activity.Actor("system", "test"))
        assert gate_devices.approve(conn, stale, activity.Actor("system", "test")) is False
    assert g.device_row(first["device_id"])["state"] == "active", "nothing approved, nothing released"
    g.clock.advance(1200)
    q = g.pair(PHONE_A, client=g.public(net(82)))
    with g.db.connection() as conn:
        assert gate_devices.approve(conn, gate_devices.get(conn, q["device_id"]), activity.Actor("system", "test")) is True
    row = g.device_row(first["device_id"])
    assert (row["state"], row["ended_reason"]) == ("revoked", "limit") and g.device_row(q["device_id"])["state"] == "active"


def test_no_code_to_a_number_that_opted_out_through_the_real_sender(g, monkeypatch):
    """Row WA's review fixes (owner decision): no pairing code goes to a number whose live card answered "no" to WhatsApp. Through the
    gate and the REAL send path - wa.send_code, its worker, the account mapping and pacing, down to a faked WhatsApp transport (not the
    tests' stand-in sender, which does not know the rule): the asker gets the uniform answer, WhatsApp is never called for that number
    and the attempt ends undelivered. A number without a stored answer still gets its code (the path itself works)."""
    from fake_ha_whatsapp import FakeHaWhatsapp, PairedAccount

    from smplwise.db import now_iso
    from smplwise.services import messaging_accounts as ma
    from smplwise.services import messaging_runtime as mr
    from smplwise.services import notify_whatsapp as nwa
    from smplwise.services import wa_pacing
    from smplwise.services.tenants import gate_pairing, store, wa
    from smplwise.services.tenants.activity import SYSTEM

    with g.db.connection() as conn:
        opted = store.create_card(conn, unit_id=g.ids["a9"], fields={"name": "יעל ברק", "phone": "050-000-0111", "wa_consent": "no",
                                                                     "lang": "he"}, actor=SYSTEM)
    with g.db.connection(mode="read") as conn:
        if wa._code_target(conn, opted["phone_key"]) != "no_consent":
            pytest.skip("the opt-out rule for pairing codes arrives with row WA's review fixes (pilot/TENANTS-WAFIX-2690, 6dee9d528); "
                        "this test runs once that row is merged")
    entry = "01JFAKEENTRYT"
    account = f"entry:{entry}"
    fake = FakeHaWhatsapp([PairedAccount(entry, "15555550100")])
    monkeypatch.setattr(wa, "SENDER", None)  # the real sending side, not tests/tenants_wa_fake.py
    monkeypatch.setattr(nwa, "TRANSPORT", fake)
    monkeypatch.setattr(mr, "ws_connected", lambda: True)
    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))
    now = now_iso()
    with g.db.connection() as conn:
        for r in fake.mirror_rows():
            conn.execute("INSERT INTO ha_entities(entity_id, unique_id, platform, config_entry_id, domain, device_class, state, available, "
                         "disabled, name, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)",
                         (r.entity_id, r.unique_id, r.platform, r.config_entry_id, r.domain, r.device_class, r.state, int(r.available),
                          int(r.disabled), now, now))
        wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="off"))
        fast = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=100, per_day=600)
        mr.store_doc(conn, ma.MappingDoc(1, (ma.Account(account, "discovered", label="office", pacing=fast),), {"tickets.messages": account}))

    def settle() -> None:
        gate_pairing.DISPATCH.drain()
        assert wa.worker_for(g.db).drain(20.0), "the WhatsApp worker settled"
        gate_pairing.DISPATCH.drain()

    try:
        control = g.start(PHONE_A, g.public(net(160)))
        settle()
        assert len(fake.calls) == 1, "a number without a stored answer gets its code through the real path"
        r = g.start("050-000-0111", g.public(net(161)))
        settle()
        assert r.status_code == control.status_code == 200
        assert _strip_attempt(r.content) == _strip_attempt(control.content), "the asker's answer is the uniform one"
        assert len(fake.calls) == 1, "WhatsApp is never called for a number that opted out"
        rows = g.rows("SELECT state, sent_at FROM tenant_pair_attempts WHERE phone_key = ?", opted["phone_key"])
        assert [(x["state"], x["sent_at"]) for x in rows] == [("undelivered", None)], rows
    finally:
        wa._reset()


# ================================================================ a later row's upload (inquiries review M2 and L6, for row INBOX)

def test_upload_cap_is_the_route_own_and_only_after_the_session(settings, monkeypatch):
    """Inquiries review M2: a gate route may declare its own body cap, but only the explicit upload kind (`photo`) may go above the
    16 KiB of every other route, never above UPLOAD_MAX, and the gate reads such a body only once the session is known (no session: 401
    before the first byte). Large bodies have their own small reading pool, so uploads never take the JSON writes' slots. A router names
    its feature itself (`gate_feature`), so a row that merges before another is not shown under the other's name."""
    from smplwise.services.tenants import gate_app, registry

    router = APIRouter()  # the endpoints' `Request` is imported at module level: annotations are strings here

    @router.post("/api/upload")
    async def upload(request: Request) -> dict:
        return {"size": len(await request.body())}

    @router.post("/api/note")
    async def note(request: Request) -> dict:
        return {"size": len(await request.body())}

    router.gate_rules = {("POST", "/api/upload"): {"kind": "photo", "body": "multipart", "max_body": 1024 * 1024}}
    router.gate_feature = "inquiries"
    # the first name of the list, while that row is absent; the router's own name must still be a gate module's (delta review 2, R6)
    monkeypatch.setattr(registry, "GATE_ROUTER_MODULES", ("gate_messages", "gate_inquiries"))
    monkeypatch.setattr(registry, "gate_routers", lambda: [router])
    g = build_gate(settings, monkeypatch)
    fam = g.app.gate_family
    p = g.pair(PHONE_A)
    g.session(p)
    form = {"content-type": "multipart/form-data; boundary=x", "x-gate-session": p["session"]}
    big = b"x" * (900 * 1024)
    r = p["client"].post(f"/{PREFIX}/api/upload", content=big, headers=form)
    assert r.status_code == 200 and r.json() == {"size": len(big)}, ("the upload route's own cap, after the session", r.text[:200])
    assert p["client"].post(f"/{PREFIX}/api/upload", content=b"x" * (1024 * 1024 + 1), headers=form).status_code == 413
    note_body = b"{" + b" " * (20 * 1024) + b"}"
    r = p["client"].post(f"/{PREFIX}/api/note", content=note_body,
                         headers={"content-type": "application/json", "x-gate-session": p["session"]})
    assert r.status_code == 413, "every other route keeps 16 KiB"

    reads: list[int] = []

    async def receive():
        reads.append(1)
        return {"type": "http.request", "body": b"x" * 1024, "more_body": True}

    for session in (None, "A" * 43):
        scope = _body_scope(230, "/api/upload", 900 * 1024)
        scope["headers"] = [(b"content-type", b"multipart/form-data; boundary=x"), (b"content-length", str(900 * 1024).encode()),
                            *([(b"x-gate-session", session.encode())] if session else [])]
        status, headers = asyncio.run(_call(fam, scope, receive))
        assert (status, headers.get("connection")) == (401, "close") and reads == [], "no session: refused before the first byte"

    uploads = [f"d{i}" for i in range(gate_app.LARGE_READS_MAX)]
    assert all(fam._reading_enter(f"n-{d}", device=d, upload=True) for d in uploads)
    assert not fam._reading_enter("n9", device="d9", upload=True), "uploads: a small pool of their own"
    assert fam._reading_enter("n9"), "a JSON body still gets its slot"
    fam._reading_leave("n9")
    for d in uploads:
        fam._reading_leave(f"n-{d}", device=d, upload=True)
    assert fam._reading_enter("n4", device="d4", upload=True)
    fam._reading_leave("n4", device="d4", upload=True)

    def builds(spec: dict) -> bool:
        other = APIRouter()

        @other.post("/api/x")
        def x() -> dict:
            return {}

        other.gate_rules = {("POST", "/api/x"): spec}
        monkeypatch.setattr(registry, "gate_routers", lambda: [other])
        try:
            gate_app.build_inner(fam)
        except ValueError:
            return False
        return True

    assert builds({"kind": "photo", "body": "multipart", "max_body": 8 * 1024 * 1024 + 16 * 1024}), "row INBOX's photo route"
    assert builds({"kind": "write", "max_body": 2048})
    for spec in ({"kind": "write", "max_body": 16 * 1024 + 1}, {"kind": "write", "body": "multipart", "max_body": 1024},
                 {"kind": "download", "max_body": 1024 * 1024}, {"kind": "page", "body": "multipart", "max_body": 1024},
                 {"kind": "photo", "body": "multipart", "max_body": 9 * 1024 * 1024}, {"kind": "photo", "body": "xml", "max_body": 10}):
        assert not builds(spec), spec
    monkeypatch.setattr(registry, "gate_routers", lambda: [router])
    features = g.get(p, "/api/me").json()["features"]
    assert "inquiries" in features and "messages" not in features, features


# ================================================================ delta review 2 (round 3): the reviewer's probes, as tests

def _upload_gate(settings, monkeypatch, max_body: int = 1024 * 1024):
    """A gate with one upload route (kind `photo`, multipart) of a later row, as row INBOX's photo."""
    from smplwise.services.tenants import registry

    router = APIRouter()

    @router.post("/api/upload")
    async def upload(request: Request) -> dict:
        return {"size": len(await request.body())}

    router.gate_rules = {("POST", "/api/upload"): {"kind": "photo", "body": "multipart", "max_body": max_body}}
    monkeypatch.setattr(registry, "GATE_ROUTER_MODULES", ("gate_inquiries",))
    monkeypatch.setattr(registry, "gate_routers", lambda: [router])
    return build_gate(settings, monkeypatch)


def test_busy_answer_costs_no_window(settings, monkeypatch):
    """Delta review 2, R1 (probes P1, P3): an answer "busy, retry in a second" - the reading pool full (429) or every processing slot
    taken (503) - spends nothing of the caller's windows: not the network's pairing starts, not the device's writes, not its photos.
    Once the pool is free, the next request is served."""
    from smplwise.services.tenants import gate_app

    g = _upload_gate(settings, monkeypatch)
    fam = g.app.gate_family
    held = []
    while fam._reading_enter(f"attacker{len(held)}"):  # every reading slot for bodies without a session is taken
        held.append(f"attacker{len(held)}")
    cl = g.public(net(300))
    start = {"json": {"phone": UNKNOWN}, "headers": {"x-gate-building": g.link()}}
    busy = [cl.post(f"/{PREFIX}/api/pair/start", **start) for _ in range(8)]  # more than the network's 5 starts in ten minutes
    assert [(r.status_code, r.headers.get("retry-after")) for r in busy] == [(429, "1")] * 8
    for n in held:
        fam._reading_leave(n)
    assert cl.post(f"/{PREFIX}/api/pair/start", **start).status_code == 200, "no start was spent by the busy answers"
    fam._in_flight = gate_app.MAX_IN_FLIGHT  # every processing slot taken: 503 after the read
    assert [cl.post(f"/{PREFIX}/api/pair/start", **start).status_code for _ in range(6)] == [503] * 6
    fam._in_flight = 0
    assert cl.post(f"/{PREFIX}/api/pair/start", **start).status_code == 200, "nor by the 503 answers"

    p = g.pair(PHONE_A)
    g.session(p)
    assert fam._reading_enter("elsewhere", device=p["device_id"])  # this device's own reading slot is taken
    writes = [g.post(p, "/api/devices/seen", {"client_request_id": crid()}) for _ in range(25)]  # more than 20 writes an hour
    assert {r.status_code for r in writes} == {429}
    fam._reading_leave("elsewhere", device=p["device_id"])
    assert g.post(p, "/api/devices/seen", {"client_request_id": crid()}).status_code == 200, "no write was spent"
    others = [f"other-device-{i}" for i in range(gate_app.LARGE_READS_MAX)]
    for d in others:  # every upload slot taken by other devices
        assert fam._reading_enter(f"net-{d}", device=d, upload=True)
    form = {"content-type": "multipart/form-data; boundary=x", "x-gate-session": p["session"]}
    tries = [p["client"].post(f"/{PREFIX}/api/upload", content=b"x" * 4096, headers=form) for _ in range(12)]  # more than 10 an hour
    assert [(r.status_code, r.headers.get("retry-after")) for r in tries] == [(429, "1")] * 12
    for d in others:
        fam._reading_leave(f"net-{d}", device=d, upload=True)
    r = p["client"].post(f"/{PREFIX}/api/upload", content=b"x" * 4096, headers=form)
    assert r.status_code == 200 and r.json() == {"size": 4096}, "no photo was spent"


def test_slow_networks_never_hold_out_a_signed_in_resident(g, monkeypatch):
    """Delta review 2, R2 (probe P2): twenty networks each send a body that never completes. A signed-in resident's write (its own
    reading slot, one per device), the browser's session renewal (its cookie names the device) and a new network's pairing start (a
    pool of 128 for bodies without a session, IPv6 counted by /48 for the reading cap) are all still served."""
    from smplwise.services.tenants import gate_app

    monkeypatch.setattr(gate_app, "IDLE_S", 1.5)
    monkeypatch.setattr(gate_app, "DEADLINE_S", 2.0)
    fam = g.app.gate_family
    p = g.pair(PHONE_A, client=g.public(net(530)))
    g.session(p)
    link = g.link()

    def honest_scope(n: int, path: str, body: bytes, extra: tuple) -> dict:
        return _body_scope(n, path, len(body), extra)

    async def crawl(n: int) -> int:
        async def receive():
            await asyncio.sleep(5)
            return {"type": "http.request", "body": b"{}", "more_body": False}

        return (await _call(fam, _body_scope(n, "/api/session", 2), receive))[0]

    async def honest(n: int, path: str, body: bytes, extra: tuple) -> int:
        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        return (await _call(fam, honest_scope(n, path, body, extra), receive))[0]

    async def run():
        slow = [asyncio.create_task(crawl(400 + k)) for k in range(20)]
        await asyncio.sleep(0.1)
        assert fam._reading_all == 20, "the twenty slow bodies are being read"
        write = await honest(530, "/api/devices/seen", json.dumps({"client_request_id": crid()}).encode(),
                             ((b"x-gate-session", p["session"].encode()),))
        start = await honest(531, "/api/pair/start", json.dumps({"phone": UNKNOWN}).encode(), ((b"x-gate-building", link.encode()),))
        renew = await honest(530, "/api/session", b"{}", ((b"cookie", f"{COOKIE}={p['credential']}".encode()),))
        return write, start, renew, await asyncio.gather(*slow)

    write, start, renew, slow = asyncio.run(run())
    assert (write, start, renew) == (200, 200, 200), (write, start, renew)
    assert slow == [408] * 20


def test_an_unauthenticated_flood_never_drains_a_signed_in_resident(g):
    """Delta review 2, R4 (probe P4), with row LINK's hour-long download window (30 an hour per network): an hour-long window takes
    at most its share of the limiter's map, and with the map then full of live series and the shared overflow series drained by
    requests without a session, a signed-in resident is still served - a request with a valid session (or a browser exchange whose
    cookie names its device) pays its device windows, which live in a store of their own, and never the network's or an overflow
    series."""
    from smplwise.services.tenants import gate_limits

    fam = g.app.gate_family
    lim = fam.gate
    p = g.pair(PHONE_A, client=g.public(net(600)))
    g.session(p)
    assert g.get(p, "/api/me").status_code == 200
    g.clock.advance(120)  # the resident's one-minute windows are empty now (the session lives 15 minutes)
    lim.limits = gate_limits.GateLimits(max_keys=len(lim._hits) + 400, download_net=((3600.0, 30),))
    share = lim.limits.max_keys // gate_limits.LONG_SHARE
    for i in range(lim.limits.max_keys):  # one download from each of many new networks
        lim.admit("download", [("download_net", f"flood{i}")])
    assert sum(1 for name, _k in lim._hits if name == "download_net") == share, "an hour-long window takes its share, no more"
    assert len(lim._hits) < lim.limits.max_keys
    i = 0
    while len(lim._hits) < lim.limits.max_keys:  # live one-minute series of strangers fill the rest of the map
        lim.admit("session", [("session_net", f"stranger{i}")])
        i += 1
    for k in range(300):  # and drain the shared series of the windows a stranger can reach
        lim.admit("session", [("session_net", f"drain{k}")])
        lim.admit("exchange", [("exchange_net", f"drain{k}")])
        lim.admit("body", [("body_net", f"drain{k}")])
    assert g.public(net(700)).get(f"/{PREFIX}/api/me").status_code == 429, "a new client without a session shares the drained series"
    for _ in range(3):
        assert g.get(p, "/api/me").status_code == 200, "the resident is served"
    assert g.post(p, "/api/devices/seen", {"client_request_id": crid()}).status_code == 200
    assert g.exchange(p).status_code == 200, "and renews its session"

def test_uploads_one_per_device_four_in_all_and_a_minimum_rate(settings, monkeypatch):
    """Delta review 2, R3: one upload of a device at a time, four uploads in all, and an upload must keep a minimum rate after its
    first seconds (8 KiB/s after 5 s), so holding an upload slot costs real traffic."""
    from smplwise.services.tenants import gate_app

    g = _upload_gate(settings, monkeypatch)
    fam = g.app.gate_family
    assert gate_app.LARGE_READS_MAX == 4 and gate_app.UPLOAD_MIN_RATE == (5.0, 8 * 1024)
    assert fam._reading_enter("n1", device="d1", upload=True)
    assert not fam._reading_enter("n1", device="d1", upload=True), "one upload of a device at a time"
    assert fam._reading_enter("n1", device="d1"), "its JSON body has a slot of its own (a write while a photo goes up)"
    assert not fam._reading_enter("n1", device="d1"), "one JSON body of a device at a time"
    fam._reading_leave("n1", device="d1")
    for d in ("d2", "d3", "d4"):
        assert fam._reading_enter(f"n-{d}", device=d, upload=True)
    assert not fam._reading_enter("n5", device="d5", upload=True), "four uploads in all"
    assert fam._reading_enter("n5", device="d5"), "a device's JSON body still has its slot"
    for n, d in (("n1", "d1"), ("n-d2", "d2"), ("n-d3", "d3"), ("n-d4", "d4")):
        fam._reading_leave(n, device=d, upload=True)
    fam._reading_leave("n5", device="d5")

    monkeypatch.setattr(gate_app, "UPLOAD_MIN_RATE", (0.5, 8 * 1024))
    p = g.pair(PHONE_A)
    g.session(p)
    extra = ((b"x-gate-session", p["session"].encode()),)

    async def trickle():
        async def receive():
            await asyncio.sleep(0.2)
            return {"type": "http.request", "body": b"x" * 100, "more_body": True}

        scope = _body_scope(610, "/api/upload", 64 * 1024)
        scope["headers"] = [(b"content-type", b"multipart/form-data; boundary=x"), (b"content-length", b"65536"), *extra]
        loop = asyncio.get_running_loop()
        began = loop.time()
        status = (await _call(fam, scope, receive))[0]
        return status, loop.time() - began

    status, took = asyncio.run(trickle())
    assert status == 408 and took < 3, (status, took)
    form = {"content-type": "multipart/form-data; boundary=x", "x-gate-session": p["session"]}
    r = p["client"].post(f"/{PREFIX}/api/upload", content=b"x" * 64 * 1024, headers=form)
    assert r.status_code == 200, "a body that arrives at once is read"


def test_an_upload_route_with_a_small_cap_still_reads_as_an_upload(settings, monkeypatch):
    """Delta review 2, R5 (probe P6): one notion of an upload - the route's kind. A `photo` route with a cap of 16 KiB or less is read
    in the upload pool with the upload deadline, never in the pool of bodies without a session."""
    from smplwise.services.tenants import gate_app

    monkeypatch.setattr(gate_app, "DEADLINE_S", 0.2)
    monkeypatch.setattr(gate_app, "IDLE_S", 0.1)
    monkeypatch.setattr(gate_app, "MULTIPART_DEADLINE_S", 1.5)
    monkeypatch.setattr(gate_app, "MULTIPART_IDLE_S", 1.2)
    monkeypatch.setattr(gate_app, "UPLOAD_MIN_RATE", (5.0, 1), raising=False)
    g = _upload_gate(settings, monkeypatch, max_body=8 * 1024)
    fam = g.app.gate_family
    p = g.pair(PHONE_A)
    g.session(p)
    seen: dict = {}

    async def run():
        async def receive():
            await asyncio.sleep(1.0)  # past the JSON deadline, inside the upload's
            seen["large"], seen["all"] = fam._reading_large, fam._reading_all
            return {"type": "http.request", "body": b"x", "more_body": False}

        scope = _body_scope(601, "/api/upload", 1)
        scope["headers"] = [(b"content-type", b"multipart/form-data; boundary=x"), (b"content-length", b"1"),
                            (b"x-gate-session", p["session"].encode())]
        return await _call(fam, scope, receive)

    status, _h = asyncio.run(run())
    assert status == 200 and seen == {"large": 1, "all": 0}, (status, seen)


def test_feature_names_are_checked_against_the_gate_modules(g, monkeypatch):
    """Delta review 2, R6 (probe P7): a router's own feature name must be one of the gate modules' names (registry), and a name taken
    twice stops the route table from being built. The list `/api/me` gives is a display hint, never a permission."""
    from smplwise.services.tenants import gate_app, registry

    def router_named(name: str | None, path: str) -> APIRouter:
        r = APIRouter()

        @r.get(path)
        def endpoint() -> dict:
            return {}

        if name is not None:
            r.gate_feature = name
        return r

    monkeypatch.setattr(registry, "GATE_ROUTER_MODULES", ("gate_messages", "gate_inquiries", "gate_payments"))
    fam = g.app.gate_family
    for routers in ([router_named("payments", "/api/a"), router_named("payments", "/api/b")],
                    [router_named("anything", "/api/a")],
                    [router_named(None, "/api/a"), router_named("messages", "/api/b")]):
        monkeypatch.setattr(registry, "gate_routers", lambda rs=routers: rs)
        with pytest.raises(ValueError):
            gate_app.build_inner(fam)
    monkeypatch.setattr(registry, "gate_routers", lambda: [router_named("payments", "/api/a"), router_named(None, "/api/b")])
    assert gate_app.build_inner(fam)[2] == ["payments", "inquiries"]


def test_browser_exchange_meets_its_device_window(g):
    """Delta review 2, R8 (probe P5): a browser's exchange carries `{}` and its cookie; the device inside the cookie pays the per-device
    exchange window (12 an hour) - before the body is read, since the cookie is a header."""
    p = g.pair(PHONE_A)
    codes = [g.exchange(p).status_code for _ in range(14)]
    assert codes == [200] * 12 + [429] * 2, codes


# ================================================================ round-3 review (round 4): the limiter under pressure

def test_a_long_window_share_counts_live_series_only(g):
    """Round-3 review G1: the quarter of the limiter's map a long window may take counts LIVE series only. Five thousand networks
    started a pairing long ago (their day-long windows are empty now); after a janitor tick, which drops the map's empty series, a
    new network is counted on a window of its own - not on the shared series of every new network - and the share is free again."""
    from smplwise.services.tenants import gate_app, gate_limits

    fam = g.app.gate_family
    lim = fam.gate
    share = lim.limits.max_keys // gate_limits.LONG_SHARE
    assert share == 5000
    for i in range(share):
        assert lim.admit("pair_start", [("start_net", f"old{i}")]) is None
    assert lim._crowded("start_net"), "the share is taken"
    g.clock.advance(86400 + 1)  # every one of those windows is empty now
    gate_app.janitor(fam, g.db, full=False)
    assert lim.admit("pair_start", [("start_net", "newcomer")]) is None
    assert ("start_net", "newcomer") in lim._hits, "a window of its own, not the shared series"
    assert not lim._crowded("start_net") and lim._names["start_net"] == 1
    for _ in range(lim.limits.start_net[0][1] - 1):  # TENANTS-ANSWERS-A-2690 Q5: the ten-minute cap is a setting (default 20)
        assert lim.admit("pair_start", [("start_net", "newcomer")]) is None
    assert lim.admit("pair_start", [("start_net", "newcomer")]) is not None, "its own cap in ten minutes"


def test_a_new_network_is_always_measured_under_pressure():
    """Round-3 review G2 and G4, and row LINK's L3: a new network is always measured - on a series of its own, or under pressure (the
    map full of live series, or a long window holding its share) on the window's shared series, with the same cap - never on nothing.
    That holds for a window that is only read (`also_over`, as row LINK's download edge reads its window) as it does for a count, and
    the slow rule's `over` / `fail` place a key exactly as `admit` does (a map full of empty series makes room first)."""
    from smplwise.services.tenants import gate_limits
    from tenants_gate_world import Clock

    clock = Clock()
    # a long window that holds its share: counted and read alike on the shared series (3 an hour for all new networks)
    lim = gate_limits.GateLimiter(clock, gate_limits.GateLimits(max_keys=400, download_net=((3600.0, 3),)))
    for i in range(400 // gate_limits.LONG_SHARE):
        assert lim.admit("download", [("download_net", f"n{i}")]) is None
    assert lim._crowded("download_net")
    for i in range(3):
        assert lim.admit("download", [("download_net", f"new{i}")]) is None
    assert lim.admit("download", [("download_net", "late")]) is not None, "counted: the shared series is full"
    assert lim.admit("download", [], also_over=[("download_net", "late")]) is not None, "read only: the same shared series"
    # the map full of live series: a window only read for a new network reads the shared series too
    lim = gate_limits.GateLimiter(clock, gate_limits.GateLimits(max_keys=40))
    for i in range(40):
        assert lim.admit("static", [("static_net", f"s{i}")]) is None
    for i in range(20):
        lim.fail("unknown_link_net", f"bad{i}")  # new networks while the map is full: the shared series
    for i in range(6):
        lim.fail("slow_body_net", f"slow{i}")
    assert lim.admit("link_read", [("link_read_all", "*")], also_over=[("unknown_link_net", "fresh")]) is not None, \
        "a new network reads the shared failure series while the map is full"
    assert lim.over("slow_body_net", "fresh"), "the slow rule reads the same shared series"
    # the map full of EMPTY series: `over` makes room first, as `admit` and `fail` do - a network never slow is not slow
    clock.advance(61)
    assert not lim.over("slow_body_net", "never_slow")
    lim.fail("slow_body_net", "once")
    assert ("slow_body_net", "once") in lim._hits


def test_a_made_up_link_never_spends_the_installation_window(g):
    """Round-3 review G5: a pairing start with a made-up building link (any text of the right shape) never spends the installation's
    window or a link's: the edge only READS them (and refuses, before any database read, when they are full); the route counts them
    once the link resolved. The network's own window still pays at the edge."""
    from smplwise.services.tenants import gate_crypto, gate_limits

    fam = g.app.gate_family
    fam.gate.limits = gate_limits.GateLimits(start_all=((3600.0, 3),))
    made_up = "Z" * len(g.link())
    for k in range(6):
        r = g.public(net(800 + k)).post(f"/{PREFIX}/api/pair/start", json={"phone": UNKNOWN}, headers={"x-gate-building": made_up})
        assert r.status_code == 404, r.status_code
    assert not fam.gate._fixed.get(("start_link", gate_crypto.sha(made_up))), "no series is kept for a made-up link"
    codes = [g.start(UNKNOWN, g.public(net(820 + n))).status_code for n in range(4)]
    assert codes == [200, 200, 200, 429], codes
    r = g.start(UNKNOWN, g.public(net(830)))
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0 and r.json()["code"] == "rate_limited"
