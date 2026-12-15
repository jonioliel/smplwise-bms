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
from fastapi.testclient import TestClient

from smplwise.db import Database
from tenants_gate_world import API, BASE, COOKIE, PHONE_A, PHONE_B, PREFIX, UNKNOWN, build_gate, crid, net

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
    assert set(body) == {"building", "organization", "kind", "lang"}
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
    g.clock.advance(21)  # inside the grace the replaced child is the retry's sibling (two tabs, security review L1)
    assert g.exchange(p, credential=child).status_code == 401, "after the grace the replaced child is an old value: reuse"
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
        "smplwise.services.secret_files", "smplwise.services.messaging_runtime",
        "smplwise.services.tickets.public_http", "smplwise.services.tickets.public_prefix", "smplwise.services.tickets.ratelimit",
    }
    tenants = "smplwise.services.tenants."
    allowed_tenants = {"activity", "model", "settings_doc", "store", "registry", "wa", "text", "backup_lists",
                       "app_release"}  # TENANTS-LINK-2690: gate_download checks the package (no operator identity in it)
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
                assert short in allowed_tenants or short.startswith("gate_"), (name, m)
                continue
            assert m in allowed, (name, m)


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
    for _ in range(5):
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
    assert f"path=/{PREFIX}/api/session" in low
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
    for i in range(4):
        g.clock.advance(1200)  # under the number's code caps (3 an hour)
        p = g.pair(PHONE_A, client=g.public(net(81 + i)))
        assert p["state"] == "pending_approval", (i, p["state"])
        r = g.exchange(p)
        assert r.status_code == 403 and r.json()["code"] == "pending_approval", r.text
        assert g.device_row(first["device_id"])["state"] == "active", "a pairing never releases the approved phone"
        newcomers.append(p)
    assert g.exchange(first).status_code == 200
    waiting = g.rows("SELECT id FROM tenant_devices WHERE state = 'pending_approval'")
    assert 1 <= len(waiting) <= limit, "older waiting phones are released, never the active one"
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
    empty; a map full of live windows refuses a new key instead of forgetting one."""
    from smplwise.services.tenants.gate_limits import GateLimiter

    t = [1000.0]
    lim = GateLimiter(lambda: t[0])
    for _ in range(300):
        assert lim.admit("pair_start", [("start_all", "*")]) is None
    for _ in range(60):
        assert lim.admit("pair_start", [("start_link", "L")]) is None
    assert lim.admit("pair_start", [("start_all", "*")]) is not None
    assert lim.admit("pair_start", [("start_link", "L")]) is not None
    for _ in range(5):
        assert lim.admit("pair_start", [("start_net", "victim")]) is None
    assert lim.admit("pair_start", [("start_net", "victim")]) is not None
    flood = [lim.admit("static", [("static_net", f"n{i}")]) for i in range(lim.limits.max_keys + 1)]
    assert lim.admit("pair_start", [("start_all", "*")]) is not None, "the installation's hour is never forgotten"
    assert lim.admit("pair_start", [("start_link", "L")]) is not None, "nor a building link's hour"
    assert lim.admit("pair_start", [("start_net", "victim")]) is not None, "a live per-network window is never forgotten"
    assert flood.count(None) == lim.limits.max_keys - 1 and flood[-1] is not None, "full of live windows: refuse, do not forget"
    assert lim.refused().get("limiter_full", 0) >= 1
    t[0] += 61  # every static window is empty now
    assert lim.admit("static", [("static_net", "late")]) is None, "empty windows make room"
    t[0] += 3600
    assert lim.admit("pair_start", [("start_all", "*")]) is None


def _body_scope(n: int) -> dict:
    path = f"/{PREFIX}/api/pair/start"
    return {"type": "http", "method": "POST", "path": path, "raw_path": path.encode(), "query_string": b"",
            "client": (net(n), 5000), "headers": [(b"content-type", b"application/json"), (b"content-length", b"100")]}


def test_slow_body_pays_its_budget(g, monkeypatch):
    """M3: a request pays its network's body budget before the first read; at most two bodies of one network are read at once; a
    408 counts (three in ten minutes and the network's next body is refused before any read) - stalled bodies cannot hold the gate."""
    from smplwise.services.tenants import gate_app

    monkeypatch.setattr(gate_app, "IDLE_S", 0.05)
    monkeypatch.setattr(gate_app, "DEADLINE_S", 0.1)
    fam = g.app.gate_family
    reads: list[int] = []

    async def one(n: int) -> int:
        sent: list[dict] = []

        async def receive():
            reads.append(n)
            await asyncio.sleep(1)
            return {"type": "http.request", "body": b"", "more_body": True}

        async def send(m):
            sent.append(m)

        await fam(_body_scope(n), receive, send)
        return sent[0]["status"]

    def burst(n: int, k: int) -> list[int]:
        async def run():
            return await asyncio.gather(*(one(n) for _ in range(k)))

        return list(asyncio.run(run()))

    statuses = burst(200, 12)
    assert statuses.count(408) == 2 and statuses.count(429) == 10, statuses
    assert len(reads) == 2, "the refused ones were never read"
    assert burst(200, 1) == [408]
    reads.clear()
    assert burst(200, 1) == [429] and not reads, "three timeouts: the network's next body is refused before any read"
    refused = fam.gate.refused()
    assert refused.get("body_timeout") == 3 and refused.get("body", 0) >= 1, refused
    assert burst(201, 1) == [408], "another network is still read"


def test_grace_sibling_does_not_end_device(g):
    """L1: two tabs exchange the same credential inside the grace; whichever answer the browser keeps works - no false reuse. Outside
    the grace the replaced value is a reuse again."""
    p = g.pair(PHONE_A)
    c1 = p["credential"]
    assert g.exchange(p).status_code == 200  # tab A: C1 -> C2
    c2 = p["credential"]
    assert g.exchange(p, credential=c1).status_code == 200  # tab B, inside the grace: C1 -> C3
    r = g.exchange(p, credential=c2)  # the cookie jar kept tab A's answer
    assert r.status_code == 200, r.text
    assert g.device_row(p["device_id"])["state"] == "active"
    q = g.pair(PHONE_B, client=g.public(net(150)))
    d1 = q["credential"]
    assert g.exchange(q).status_code == 200
    d2 = q["credential"]
    assert g.exchange(q, credential=d1).status_code == 200
    g.clock.advance(21)
    r = g.exchange(q, credential=d2)
    assert r.status_code == 401 and g.device_row(q["device_id"])["ended_reason"] == "reuse"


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
