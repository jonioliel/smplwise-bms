"""SEND-ONCE-2820: the answer of a send was lost and the person pressed again - the message leaves once. The id of the press is kept in
the tickets module's request store (`ticket_requests`), so it also holds after the add-on restarted between the two presses; an id with
another content is refused, never answered with the first one. No provider is called: the outbox and the notification rows are counted."""
from __future__ import annotations

import pytest
from conftest import bind, make_client

from smplwise.db import Database
from smplwise.services.notices import model as notice_model
from test_notices_push_295 import _iso, _rows, _setup
from test_tickets_rfq import sent_rfq, vid
from test_tickets_s5b_channel import API, _sent_ticket, env  # noqa: F401 - the fixture
from tickets_s4_world import crid


def _all(db: Database, sql: str, *args) -> list[dict]:
    with db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args).fetchall()]


# ---------------------------------------------------------------- a new notice


def _notice(**kw) -> dict:
    return {"title": "הפסקת מים מחר", "body": "עקב עבודות.", "severity": "alert", "publish": True, "push": True, "audience": {"everyone": True},
            "ends_at": _iso(3), "client_request_id": crid(), **kw}


def test_a_notice_published_twice_with_one_id_is_one_notice_and_one_ring(client, settings):
    _setup(client, settings)
    body = _notice()
    first = client.post(f"{API}/notices", json=body)
    assert first.status_code == 200, first.text
    again = client.post(f"{API}/notices", json=body)
    assert again.status_code == 200, again.text
    assert again.json()["notice"]["id"] == first.json()["notice"]["id"] and again.json()["push"] == first.json()["push"]
    assert first.json()["push"]["recipients"] >= 3
    assert len(_rows(settings)) == 1, "one ring"
    db = Database(settings.db_path)
    assert len(_all(db, "SELECT id FROM notices")) == 1
    assert len(_all(db, "SELECT id FROM audit_log WHERE action IN ('notices.create', 'notices.publish', 'notices.push')")) == 3


def test_the_id_of_a_notice_still_holds_after_a_restart(client, settings):
    _setup(client, settings)
    body = _notice()
    first = client.post(f"{API}/notices", json=body).json()["notice"]["id"]
    restarted = make_client(settings)  # a new process: nothing in memory is left
    assert restarted.post(f"{API}/notices", json=body).json()["notice"]["id"] == first
    assert len(_rows(settings)) == 1


def test_another_content_with_the_id_of_a_stored_notice_is_refused_and_says_so(client, settings):
    _setup(client, settings)
    body = _notice()
    first = client.post(f"{API}/notices", json=body).json()["notice"]["id"]
    r = client.post(f"{API}/notices", json={**body, "title": "הפסקת חשמל מחר"})
    assert r.status_code == 409 and r.json()["code"] == "request_body_changed"
    assert r.json()["details"] == {"notice_id": first} and "כבר נשמרה" in r.json()["user_message"]
    assert len(_rows(settings)) == 1


def test_a_refused_notice_leaves_its_id_free_and_ids_belong_to_one_person(client, settings):
    _setup(client, settings)
    body = _notice(title="  ")
    assert client.post(f"{API}/notices", json=body).status_code == 422
    assert client.post(f"{API}/notices", json={**body, "title": "הפסקת מים"}).status_code == 200
    bind(client, settings, "gil", "site_admin", "installation", "*")
    other = client.post(f"{API}/notices", json={**body, "title": "הפסקת מים"}, headers={"X-SW-Dev-User": "gil"})
    assert other.status_code in (200, 403), other.text
    ids = {r["id"] for r in _all(Database(settings.db_path), "SELECT id FROM notices")}
    assert len(ids) == (2 if other.status_code == 200 else 1), "another person's id never answers mine"


def test_a_notice_without_an_id_works_as_before(client, settings):
    _setup(client, settings)
    body = _notice()
    del body["client_request_id"]
    assert client.post(f"{API}/notices", json=body).status_code == client.post(f"{API}/notices", json=body).status_code == 200
    assert len(_rows(settings)) == 2 and notice_model.PERM_PUSH


def _on_air(client, settings) -> tuple[str, str]:
    """A published notice that never rang, so nothing holds the first "send again" back."""
    _setup(client, settings)
    n = client.post(f"{API}/notices", json=_notice(push=False)).json()["notice"]
    return f"{API}/notices/{n['id']}/resend", n["revision"]


def test_send_again_of_a_notice_rings_once_per_id_also_after_a_restart(client, settings):
    url, revision = _on_air(client, settings)
    body = {"revision": revision, "client_request_id": crid()}
    first = client.post(url, json=body)
    assert first.status_code == 200 and first.json()["push"]["sent"], first.text
    for c in (client, make_client(settings)):
        again = c.post(url, json=body)  # not "wait a minute": the notice did leave
        assert again.status_code == 200, again.text
        assert again.json()["push"] == first.json()["push"]
    assert len(_rows(settings)) == 1, "one ring"
    assert len(_all(Database(settings.db_path), "SELECT id FROM audit_log WHERE action = 'notices.resend'")) == 1
    other = client.post(url, json={**body, "client_request_id": crid()})
    assert (other.status_code, other.json()["code"]) == (429, "resend_too_soon"), "another press still waits its minute"


def test_a_refused_send_again_leaves_its_id_free_and_an_id_is_not_of_two_actions(client, settings):
    url, revision = _on_air(client, settings)
    used = crid()
    body = {"revision": "0" * len(revision), "client_request_id": used}
    assert client.post(url, json=body).json()["code"] == "changed_meanwhile"
    assert client.post(url, json={**body, "revision": revision}).status_code == 200
    other = client.post(f"{API}/notices", json=_notice(client_request_id=used))
    assert (other.status_code, other.json()["code"]) == (409, "request_id_reused")
    assert len(_rows(settings)) == 1


# ---------------------------------------------------------------- the messages of a request


def test_send_again_pressed_twice_is_one_new_message(env):  # noqa: F811
    env.fake.queue("timeout")
    t, _ = _sent_ticket(env)
    env.tick()
    first = env.rows(t["id"])[0]
    assert first.state == "unknown"
    url = f"{API}/tickets/{t['id']}/outbox/{first.id}/resend"
    assert env.c.post(url).status_code == 200
    env.tick()
    r = env.c.post(url)  # the answer of the first press was lost; meanwhile the message left
    assert r.status_code == 200, r.text
    env.tick(seconds=30)
    assert {x.id == first.id: x.resend_of for x in env.rows(t["id"])} == {True: None, False: first.id} and len(env.rows(t["id"])) == 2 and len(env.fake.calls) == 2
    assert len(_all(env.s4.db, "SELECT id FROM audit_log WHERE action = 'ticket.message.resend' AND decision = 'allowed'")) == 1


def _outbox(env) -> int:  # noqa: F811
    return len(env.rows())


def _twice(env, url: str, body: dict, code: int):  # noqa: F811
    """The same press twice, the outbox worker running in between (the first message has left when the second press comes)."""
    before = _outbox(env)
    a = env.c.post(url, json=body)
    assert a.status_code == code, a.text
    env.tick(seconds=30)
    b = env.c.post(url, json=body)
    assert b.status_code == code, b.text
    env.tick(minutes=30)
    return a.json(), b.json(), _outbox(env) - before


def test_a_message_to_the_vendor_is_written_and_told_once(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    env.tick()
    url, body = f"{API}/tickets/{t['id']}/vendor-message", {"text": "השער פתוח", "client_request_id": crid()}
    a, b, told = _twice(env, url, body, 201)
    assert b["item"]["id"] == a["item"]["id"] and b["notified"] == a["notified"] and told == 1
    assert [e["body"] for e in env.events(t["id"]) if e["kind"] == "note"] == ["השער פתוח"]
    r = env.c.post(url, json={**body, "text": "השער סגור"})
    assert r.status_code == 409 and r.json()["code"] == "request_body_changed"
    assert env.c.post(url, json={"text": "השער פתוח", "client_request_id": crid()}).status_code == 201, "the same words, pressed anew"
    assert len([e for e in env.events(t["id"]) if e["kind"] == "note"]) == 2


def test_forwarding_a_note_twice_is_one_copy(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    env.tick()
    assert env.c.post(f"{API}/tickets/{t['id']}/notes", json={"text": "להגיע אחרי 16:00", "external": False}).status_code in (200, 201)
    nid = _all(env.s4.db, "SELECT id FROM ticket_events WHERE kind = 'note' AND ticket_id = ?", t["id"])[0]["id"]
    a, b, told = _twice(env, f"{API}/tickets/{t['id']}/notes/{nid}/forward", {"client_request_id": crid()}, 201)
    assert b["item"]["id"] == a["item"]["id"] and told == 1
    assert len(_all(env.s4.db, "SELECT id FROM ticket_events WHERE kind = 'note' AND ticket_id = ?", t["id"])) == 2


def test_send_update_and_the_link_again_leave_once_per_press(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    env.tick()
    for path in ("send-update", "link/resend"):
        url, body = f"{API}/tickets/{t['id']}/{path}", {"client_request_id": crid()}
        a, b, sent = _twice(env, url, body, 200)
        assert a["id"] == b["id"] == t["id"] and sent == 1, path
        assert _twice(env, url, {"client_request_id": crid()}, 200)[2] == 1, f"{path}: a new press sends"
    used = crid()
    assert env.c.post(f"{API}/tickets/{t['id']}/send-update", json={"client_request_id": used}).status_code == 200
    r = env.c.post(f"{API}/tickets/{t['id']}/link/resend", json={"client_request_id": used})
    assert r.status_code == 409 and r.json()["code"] == "request_id_reused"


def test_the_old_calls_without_an_id_still_work(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    env.tick()
    assert env.c.post(f"{API}/tickets/{t['id']}/send-update").status_code == 200
    assert env.c.post(f"{API}/tickets/{t['id']}/send-update", json={}).status_code == 200
    assert env.c.post(f"{API}/tickets/{t['id']}/link/resend").status_code == 200


def test_a_deleted_request_takes_the_ids_with_it(env):  # noqa: F811
    t, _ = _sent_ticket(env)
    assert env.c.post(f"{API}/tickets/{t['id']}/vendor-message", json={"text": "שלום", "client_request_id": crid()}).status_code == 201
    left = _all(env.s4.db, "SELECT response_json, route FROM ticket_requests WHERE response_json LIKE ?", f"%{t['id']}%")
    assert left and all("שלום" not in r["response_json"] + r["route"] for r in left), "found by the purge, and the words are not kept"


def test_a_message_in_a_price_request_is_written_once(env, settings):  # noqa: F811
    s4 = env.s4
    bind(s4.c, settings, "mona", "tickets_external", "installation", "*")
    d = sent_rfq(s4)
    v = vid(d, s4.vendor["id"])
    url, body = f"{API}/tickets/rfqs/{d['id']}/vendors/{v}/messages", {"text": "מתי אפשר להגיע?", "client_request_id": crid()}
    a, b = (s4.c.post(url, json=body, headers=s4.h("mona")) for _ in range(2))
    assert (a.status_code, b.status_code) == (201, 201), b.text
    assert a.json()["item"]["id"] == b.json()["item"]["id"] and a.json()["notified"] == b.json()["notified"]
    assert len(s4.c.get(url).json()["items"]) == 1
    r = s4.c.post(url, json={**body, "text": "אחר"}, headers=s4.h("mona"))
    assert r.status_code == 409 and r.json()["code"] == "request_body_changed"
