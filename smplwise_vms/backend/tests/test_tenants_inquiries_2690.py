"""TENANTS-INBOX-2690 (docs/changes/TENANTS-INBOX-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.4, 7, 8, 13 "Inquiries";
docs/security/TENANTS_RESIDENT_GATE.md T8, T10, T17, T18, T20): residents' inquiries end to end.

The resident writes through the gate (a paired phone, the session header) to the committee or to the management of the card's building,
with a subject and at most one photo (the existing image intake: decoded, metadata stripped, re-encoded); the inquiry is listed only for
those it was addressed to (`tenants.inbox` = the management, `tenants.inbox.committee` = the committee, both on the building) and is
"new" until one of them opens it; free and canned replies reach the resident's app; "open a service ticket" goes through the tickets
module's single creation path, needs `tickets.create`, is absent while the tickets module is off and creates exactly one ticket; the
resident sees "in handling" with the ticket's number and then the close; an inquiry retried after being offline is stored once.
Negative first. Fakes only: no phone, device, network or site."""
from __future__ import annotations

import io
import json

import pytest
from PIL import Image

from tenants_gate_world import API, PHONE_A, PHONE_B, PREFIX, build_gate, crid, net, set_switch

IN = f"{API}/tenants/inquiries"
CANNED = f"{API}/tenants/inquiry-replies"


# ---------------------------------------------------------------- the world

@pytest.fixture()
def g(settings, monkeypatch):
    g = build_gate(settings, monkeypatch)
    # olga: the management of the whole installation (tenants_manager); kobi: a committee member of building A; bina: a committee
    # member of building B; vera: an operator with no Tenant Relations permission (but tickets.create)
    g.bind("olga", "tenants_manager")
    g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    g.bind("bina", "tenants_committee", "building", g.ids["building_b"])
    g.bind("vera", "operator")
    return g


def h(g, user: str | None) -> dict[str, str]:
    from conftest import as_user

    return as_user(user) if user else {}


def resident(g, phone: str = PHONE_A, peer: int = 41) -> dict:
    p = g.pair(phone, client=g.public(net(peer)))
    g.session(p)
    return p


def ask(g, p: dict, *, to: str = "committee", subject: str = "נזילה בחדר המדרגות", text: str = "מים בקומה 2", expect: int = 201, **extra) -> dict:
    body = {"client_request_id": crid(), "to": to, "subject": subject, "text": text, **extra}
    r = g.post(p, "/api/inquiries", body)
    assert r.status_code == expect, r.text
    return r.json()


def inbox(g, user: str | None = None, **params) -> dict:
    r = g.c.get(IN, headers=h(g, user), params=params)
    assert r.status_code == 200, r.text
    return r.json()


def detail(g, inquiry_id: str, user: str | None = None, expect: int = 200) -> dict:
    r = g.c.get(f"{IN}/{inquiry_id}", headers=h(g, user))
    assert r.status_code == expect, r.text
    return r.json()


def reply(g, inquiry_id: str, text: str, user: str | None = None, expect: int = 200, **extra) -> dict:
    rev = detail(g, inquiry_id)["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inquiry_id}/reply", json={"revision": rev, "text": text, **extra}, headers=h(g, user))
    assert r.status_code == expect, r.text
    return r.json()


def mine(g, p: dict, inquiry_id: str, expect: int = 200):
    r = g.get(p, f"/api/inquiries/{inquiry_id}")
    assert r.status_code == expect, r.text
    return r.json() if expect == 200 else r


def tickets_on(g, on: bool = True) -> None:
    assert g.c.patch(f"{API}/settings", json={"tickets.enabled": "true" if on else "false"}).status_code == 200


def jpeg_with_exif(w: int = 320, h: int = 240) -> bytes:
    exif = Image.Exif()
    exif[0x010E] = "GPS 32.0853N 34.7818E secret-location"
    exif[0x013B] = "Secret Artist"
    buf = io.BytesIO()
    Image.new("RGB", (w, h), (90, 140, 200)).save(buf, "JPEG", quality=85, exif=exif.tobytes())
    return buf.getvalue()


def webp() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 30), (1, 2, 3)).save(buf, "WEBP")
    return buf.getvalue()


def upload(g, p: dict, data: bytes, name: str = "a.jpg", request_id: str | None = None):
    return p["client"].post(f"/{PREFIX}/api/inquiries/photo", files={"file": (name, data, "image/jpeg")},
                            data={"client_request_id": request_id or crid()}, headers={"x-gate-session": p["session"]})


def rows(g, sql: str, *args) -> list[dict]:
    return g.rows(sql, *args)


# ================================================================ negative first: switches, scope, foreign ids

def test_module_off_every_operator_route_is_the_uniform_404(g):
    p = resident(g)
    inq = ask(g, p)["inquiry"]
    set_switch(g.db, "tenants.enabled", False)
    for method, path, body in (("get", IN, None), ("get", f"{IN}/{inq['id']}", None), ("post", f"{IN}/{inq['id']}/reply", {"revision": 1, "text": "x"}),
                               ("post", f"{IN}/{inq['id']}/close", {"revision": 1}), ("get", CANNED, None),
                               ("post", f"{IN}/{inq['id']}/ticket", {"revision": 1, "department_id": "dept-maintenance", "title": "x"})):
        r = getattr(g.c, method)(path, **({"json": body} if body is not None else {}))
        assert r.status_code == 404 and r.json()["code"] == "not_found", (method, path, r.text)


def test_gate_routes_exist_only_while_the_gate_is_on(g):
    p = resident(g)
    table = {(m, t) for m, t, _k in g.app.gate_family.route_table()}
    assert {("GET", "/r/api/inquiries"), ("POST", "/r/api/inquiries"), ("GET", "/r/api/inquiries/{inquiry_id}"),
            ("POST", "/r/api/inquiries/{inquiry_id}/reply"), ("POST", "/r/api/inquiries/photo"),
            ("GET", "/r/api/inquiries/{inquiry_id}/photos/{photo_id}")} <= table
    kinds = {(m, t): k for m, t, k in g.app.gate_family.route_table()}
    assert kinds[("POST", "/r/api/inquiries/photo")] == "photo" and kinds[("POST", "/r/api/inquiries")] == "write"
    assert "inquiries" in g.get(p, "/api/me").json()["features"]
    g.put_settings(switches={"gate_enabled": False})
    r = p["client"].get(f"/{PREFIX}/api/inquiries", headers={"x-gate-session": p["session"]})
    assert r.status_code == 404


def test_no_session_no_inquiry(g):
    cl = g.public(net(43))
    r = cl.get(f"/{PREFIX}/api/inquiries")
    assert r.status_code == 401 and r.json()["code"] == "session_required"
    r = cl.post(f"/{PREFIX}/api/inquiries", json={"client_request_id": crid(), "to": "committee", "subject": "x"})
    assert r.status_code == 401


def test_foreign_ids_not_found_everywhere(g):
    """T10: another resident's inquiry, photo or conversation answers exactly like an id that does not exist."""
    a = resident(g, PHONE_A, 44)
    b = resident(g, PHONE_B, 45)
    up = upload(g, a, jpeg_with_exif())
    assert up.status_code == 201, up.text
    theirs = ask(g, a, photo_id=up.json()["photo"]["id"])["inquiry"]
    photo_id = mine(g, a, theirs["id"])["messages"][0]["photo"]["id"]
    nope = mine(g, b, "ffffffffffffffff", expect=404)
    for path in (f"/api/inquiries/{theirs['id']}", f"/api/inquiries/{theirs['id']}/photos/{photo_id}"):
        r = g.get(b, path)
        assert (r.status_code, r.content) == (nope.status_code, nope.content), path
    r = g.post(b, f"/api/inquiries/{theirs['id']}/reply", {"client_request_id": crid(), "text": "שלי"})
    assert (r.status_code, r.content) == (nope.status_code, nope.content)
    assert theirs["id"] not in json.dumps(g.get(b, "/api/inquiries").json())
    # a photo uploaded by A cannot be attached by B
    up2 = upload(g, a, jpeg_with_exif())
    r = g.post(b, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "x", "photo_id": up2.json()["photo"]["id"]})
    assert r.status_code == 422 and r.json()["fields"] == ["photo_id"]


def test_a_card_id_only_picks_among_the_session_cards(g):
    a = resident(g, PHONE_A, 46)
    foreign_card = g.cards["אלי מזרחי"]["id"]
    r = g.post(a, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "x", "card_id": foreign_card})
    assert r.status_code == 422 and r.json()["fields"] == ["card_id"]
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiries")[0]["n"] == 0


def test_addressed_only_to_its_addressees(g):
    """An inquiry to the committee: the committee of its building (and the management, which holds both inbox permissions) - never a
    committee of another building, never a user without an inbox permission; an inquiry to the management: never the committee."""
    p = resident(g)
    to_committee = ask(g, p, to="committee", subject="לוועד")["inquiry"]
    to_management = ask(g, p, to="management", subject="לניהול")["inquiry"]
    kobi = {i["id"] for i in inbox(g, "kobi")["inquiries"]}
    assert kobi == {to_committee["id"]}
    assert inbox(g, "bina")["inquiries"] == [], "the committee of building B sees nothing of building A"
    olga = {i["id"] for i in inbox(g, "olga")["inquiries"]}
    assert olga == {to_committee["id"], to_management["id"]}
    detail(g, to_management["id"], "kobi", expect=404)
    detail(g, to_committee["id"], "bina", expect=404)
    r = g.c.get(IN, headers=h(g, "vera"))
    assert r.status_code == 403, "no inbox permission anywhere"
    detail(g, to_committee["id"], "vera", expect=404)
    # a reply by someone who may not see it is the same "not found"
    r = g.c.post(f"{IN}/{to_management['id']}/reply", json={"revision": 1, "text": "x"}, headers=h(g, "kobi"))
    assert r.status_code == 404


def test_new_only_for_those_it_was_addressed_to(g):
    p = resident(g)
    inq = ask(g, p, to="committee")["inquiry"]
    row = next(i for i in inbox(g, "kobi")["inquiries"] if i["id"] == inq["id"])
    assert row["state"] == "new" and row["new"] is True
    assert inbox(g, "kobi")["counts"]["new"] == 1
    assert inbox(g, "bina")["counts"]["new"] == 0
    detail(g, inq["id"], "kobi")  # an addressee opens it
    row = next(i for i in inbox(g, "olga")["inquiries"] if i["id"] == inq["id"])
    assert row["state"] == "open" and row["new"] is False
    assert inbox(g, "kobi")["counts"]["new"] == 0
    assert mine(g, p, inq["id"])["inquiry"]["state"] == "seen"


def test_the_address_setting_limits_what_a_resident_may_choose(g):
    p = resident(g)
    g.put_settings(buildings={g.ids["building"]: {"inquiries.address": "management"}})
    opts = g.get(p, "/api/inquiries").json()["options"]
    assert [o["to"] for o in opts] == [["management"]]
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "x"})
    assert r.status_code == 422 and r.json()["fields"] == ["to"]
    ask(g, p, to="management")


def test_fields_are_checked(g):
    p = resident(g)
    for body, field in (({"to": "committee", "subject": ""}, "subject"), ({"to": "committee", "subject": "x" * 121}, "subject"),
                        ({"to": "nobody", "subject": "x"}, "to"), ({"to": "committee", "subject": "x", "text": "y" * 2001}, "text"),
                        ({"to": "committee", "subject": "x", "extra": 1}, "extra")):
        r = g.post(p, "/api/inquiries", {"client_request_id": crid(), **body})
        assert r.status_code == 422 and field in r.json().get("fields", []), (body, r.text)
    r = g.post(p, "/api/inquiries", {"to": "committee", "subject": "x"})
    assert r.status_code == 422 and r.json()["fields"] == ["client_request_id"]


# ================================================================ the photo (T20)

def test_photo_through_intake(g):
    """T20: the photo passes the existing image intake - decoded, metadata stripped, re-encoded to a fresh JPEG; WebP, HEIC-like and
    non-images are refused; the stored file is what both sides read."""
    p = resident(g)
    raw = jpeg_with_exif()
    assert b"Secret Artist" in raw
    up = upload(g, p, raw)
    assert up.status_code == 201, up.text
    photo = up.json()["photo"]
    assert set(photo) == {"id", "width", "height"}
    inq = ask(g, p, photo_id=photo["id"])["inquiry"]
    stored = rows(g, "SELECT * FROM tenant_inquiry_files WHERE id = ?", photo["id"])[0]
    assert stored["inquiry_id"] == inq["id"] and stored["message_id"]
    path = g.settings.data_dir / stored["path"]
    data = path.read_bytes()
    assert data[:3] == b"\xff\xd8\xff" and b"Secret Artist" not in data and b"secret-location" not in data
    with Image.open(io.BytesIO(data)) as im:
        assert not im.getexif()
    msg = mine(g, p, inq["id"])["messages"][0]
    r = g.get(p, f"/api/inquiries/{inq['id']}/photos/{msg['photo']['id']}")
    assert r.status_code == 200 and r.headers["content-type"].startswith("image/jpeg") and r.content == data
    op = detail(g, inq["id"], "olga")
    pid = op["messages"][0]["photo"]["id"]
    r = g.c.get(f"{IN}/{inq['id']}/photos/{pid}", headers=h(g, "olga"))
    assert r.status_code == 200 and r.content == data and r.headers.get("x-content-type-options") == "nosniff"
    assert g.c.get(f"{IN}/{inq['id']}/photos/{pid}", headers=h(g, "bina")).status_code == 404
    bad = upload(g, p, webp())
    assert bad.status_code == 415 and bad.json()["code"] == "webp_refused"
    bad = upload(g, p, b"not an image at all")
    assert bad.status_code == 415 and bad.json()["code"] == "unsupported_format"


def test_one_photo_per_message_and_a_photo_is_used_once(g):
    p = resident(g)
    photo = upload(g, p, jpeg_with_exif()).json()["photo"]
    ask(g, p, photo_id=photo["id"])
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "שוב", "photo_id": photo["id"]})
    assert r.status_code == 422 and r.json()["fields"] == ["photo_id"]


def test_photo_setting_off_hides_the_photo_route(g):
    p = resident(g)
    g.put_settings(values={"inquiries.photo": False})
    assert g.get(p, "/api/inquiries").json()["photo"] is False
    r = upload(g, p, jpeg_with_exif())
    assert r.status_code == 404


def test_photo_setting_off_refuses_before_the_form_is_parsed(g, monkeypatch):
    """The gate's review (recommendation): with photos switched off the route answers 404 before the multipart body is parsed - a
    broken form gets the same 404, and the parser is never called."""
    from smplwise.services.tenants import gate_inquiries as gi

    p = resident(g)
    g.put_settings(values={"inquiries.photo": False})
    calls: list[int] = []
    real = gi.parse_form
    monkeypatch.setattr(gi, "parse_form", lambda *a, **k: calls.append(1) or real(*a, **k))
    r = p["client"].post(f"/{PREFIX}/api/inquiries/photo", content=b"--x\r\nnot a form",
                         headers={"x-gate-session": p["session"], "content-type": "multipart/form-data; boundary=x"})
    whole = upload(g, p, jpeg_with_exif())
    assert r.status_code == whole.status_code == 404 and r.json() == whole.json(), r.text  # the gate's one 404, form or no form
    assert calls == []


def test_photo_upload_is_stored_once_per_request_id(g):
    p = resident(g)
    rid = crid()
    first = upload(g, p, jpeg_with_exif(), request_id=rid)
    again = upload(g, p, jpeg_with_exif(), request_id=rid)
    assert first.status_code == 201 and again.status_code == 201
    assert first.json()["photo"]["id"] == again.json()["photo"]["id"]
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiry_files")[0]["n"] == 1


# ================================================================ replies (free and canned) reach the app

def test_free_reply_reaches_the_app_and_marks_unread(g):
    p = resident(g)
    inq = ask(g, p, to="committee")["inquiry"]
    out = reply(g, inq["id"], "נשלח שרברב מחר", "kobi")
    assert out["inquiry"]["state"] == "answered"
    lst = g.get(p, "/api/inquiries").json()
    assert lst["unread"] == 1
    row = next(i for i in lst["inquiries"] if i["id"] == inq["id"])
    assert row["state"] == "answered" and row["unread"] is True
    conv = mine(g, p, inq["id"])
    assert [(m["author"], m["text"]) for m in conv["messages"]] == [("resident", "מים בקומה 2"), ("committee", "נשלח שרברב מחר")]
    assert "kobi" not in json.dumps(conv) and "dev-kobi" not in json.dumps(conv), "the resident never sees the operator's identity"
    assert g.get(p, "/api/inquiries").json()["unread"] == 0, "reading the conversation clears the mark"
    # the resident answers again: the inquiry is open again for its addressees
    r = g.post(p, f"/api/inquiries/{inq['id']}/reply", {"client_request_id": crid(), "text": "תודה, באיזו שעה?"})
    assert r.status_code == 200, r.text
    assert detail(g, inq["id"], "kobi")["inquiry"]["state"] == "open"


def test_management_reply_is_signed_as_the_management(g):
    p = resident(g)
    inq = ask(g, p, to="management")["inquiry"]
    reply(g, inq["id"], "קיבלנו", "olga")
    assert mine(g, p, inq["id"])["messages"][-1]["author"] == "management"


def test_canned_replies(g):
    r = g.c.post(CANNED, json={"title": "קיבלנו", "body": "פנייתך התקבלה ותטופל בהקדם.", "lang": "he"}, headers=h(g, "olga"))
    assert r.status_code == 201, r.text
    canned = r.json()["reply"]
    assert g.c.post(CANNED, json={"title": "x", "body": "y"}, headers=h(g, "kobi")).status_code == 403, "the committee does not edit them"
    lst = g.c.get(CANNED, headers=h(g, "kobi")).json()
    assert [c["title"] for c in lst["replies"]] == ["קיבלנו"] and lst["can_edit"] is False
    assert g.c.get(CANNED, headers=h(g, "vera")).status_code == 403
    p = resident(g)
    inq = ask(g, p, to="committee")["inquiry"]
    out = reply(g, inq["id"], canned["body"], "kobi", canned_id=canned["id"])
    assert out["messages"][-1]["canned"] is True
    assert mine(g, p, inq["id"])["messages"][-1]["text"] == "פנייתך התקבלה ותטופל בהקדם."
    r = g.c.post(f"{IN}/{inq['id']}/reply", json={"revision": out["inquiry"]["revision"], "text": "x", "canned_id": "nope"}, headers=h(g, "kobi"))
    assert r.status_code == 422
    r = g.c.patch(f"{CANNED}/{canned['id']}", json={"revision": canned["revision"], "title": "התקבל"}, headers=h(g, "olga"))
    assert r.status_code == 200 and r.json()["reply"]["title"] == "התקבל"
    r = g.c.patch(f"{CANNED}/{canned['id']}", json={"revision": canned["revision"], "title": "ישן"}, headers=h(g, "olga"))
    assert r.status_code == 409
    r = g.c.delete(f"{CANNED}/{canned['id']}", params={"revision": canned["revision"] + 1}, headers=h(g, "olga"))
    assert r.status_code == 200
    assert g.c.get(CANNED, headers=h(g, "olga")).json()["replies"] == []


def test_reply_needs_the_current_revision_and_text(g):
    p = resident(g)
    inq = ask(g, p)["inquiry"]
    r = g.c.post(f"{IN}/{inq['id']}/reply", json={"revision": 99, "text": "x"}, headers=h(g, "kobi"))
    assert r.status_code == 409 and r.json()["code"] == "tenants_inquiry_moved"
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inq['id']}/reply", json={"revision": rev, "text": "  "}, headers=h(g, "kobi"))
    assert r.status_code == 422


# ================================================================ close

def test_close_reaches_the_resident_and_stops_replies(g):
    p = resident(g)
    inq = ask(g, p)["inquiry"]
    rev = detail(g, inq["id"], "kobi")["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inq['id']}/close", json={"revision": rev}, headers=h(g, "kobi"))
    assert r.status_code == 200 and r.json()["inquiry"]["state"] == "closed"
    assert mine(g, p, inq["id"])["inquiry"]["state"] == "closed"
    r = g.post(p, f"/api/inquiries/{inq['id']}/reply", {"client_request_id": crid(), "text": "עוד משהו"})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_closed"
    r = g.c.post(f"{IN}/{inq['id']}/reply", json={"revision": rev + 1, "text": "x"}, headers=h(g, "kobi"))
    assert r.status_code == 409 and r.json()["code"] == "tenants_inquiry_closed"


# ================================================================ "open a service ticket"

def test_ticket_action_is_absent_while_the_tickets_module_is_off(g):
    p = resident(g)
    inq = ask(g, p, to="management")["inquiry"]
    tickets_on(g, False)
    assert detail(g, inq["id"])["actions"]["ticket"] is False
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "נזילה"})
    assert r.status_code == 404
    assert rows(g, "SELECT COUNT(*) AS n FROM tickets")[0]["n"] == 0


def test_ticket_needs_tickets_create_and_the_inbox_permission(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="committee")["inquiry"]
    assert detail(g, inq["id"], "olga")["actions"]["ticket"] is False, "olga holds no tickets.create"
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "נזילה"}, headers=h(g, "olga"))
    assert r.status_code == 403
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "נזילה"}, headers=h(g, "vera"))
    assert r.status_code == 404, "vera may open tickets but may not see the inquiry"
    assert rows(g, "SELECT COUNT(*) AS n FROM tickets")[0]["n"] == 0
    g.bind("olga", "operator")  # now tickets.create as well
    assert detail(g, inq["id"], "olga")["actions"]["ticket"] is True
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "נזילה"}, headers=h(g, "olga"))
    assert r.status_code == 200, r.text


def test_ticket_is_created_once_through_the_single_path(g, monkeypatch):
    from smplwise.services.tickets import create as tickets_create

    calls: list[str] = []
    real = tickets_create.create_ticket

    def spy(conn, spec, viewer, *, rid=None):
        calls.append(spec.title)
        return real(conn, spec, viewer, rid=rid)

    monkeypatch.setattr(tickets_create, "create_ticket", spy)
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management", subject="מעלית תקועה", text="בין קומה 2 ל-3")["inquiry"]
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    body = {"revision": rev, "department_id": "dept-maintenance", "title": "מעלית תקועה", "description": "דווח דרך פנייה של דייר"}
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json=body)
    assert r.status_code == 200, r.text
    out = r.json()
    ticket = out["inquiry"]["ticket"]
    assert ticket["number"] >= 1 and ticket["final"] is False and out["actions"]["ticket"] is False
    assert calls == ["מעלית תקועה"]
    again = g.c.post(f"{IN}/{inq['id']}/ticket", json={**body, "revision": out["inquiry"]["revision"]})
    assert again.status_code == 409 and again.json()["code"] == "tenants_inquiry_has_ticket"
    stale = g.c.post(f"{IN}/{inq['id']}/ticket", json=body)
    assert stale.status_code == 409
    assert calls == ["מעלית תקועה"], "exactly one call of the creation path"
    t = rows(g, "SELECT id, number, title, description, origin, status FROM tickets")
    assert len(t) == 1 and t[0]["number"] == ticket["number"] and t[0]["title"] == "מעלית תקועה"
    assert t[0]["description"] == "דווח דרך פנייה של דייר", "the text the management chose to carry over"
    # the resident sees "in handling" with the ticket's number, then the close
    seen = mine(g, p, inq["id"])["inquiry"]
    assert seen["state"] == "in_handling" and seen["ticket"] == {"number": ticket["number"]}
    tid = t[0]["id"]
    tk = g.c.get(f"{API}/tickets/{tid}").json()
    r = g.c.post(f"{API}/tickets/{tid}/status", json={"to": "closed", "revision": tk["revision"], "note": "טופל"})
    assert r.status_code == 200, r.text
    assert mine(g, p, inq["id"])["inquiry"]["state"] == "closed"
    assert detail(g, inq["id"])["inquiry"]["ticket"]["final"] is True


def test_ticket_body_is_checked_by_the_tickets_module(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management")["inquiry"]
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    r = g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "nope-nope", "title": "x"})
    assert r.status_code == 422
    assert rows(g, "SELECT ticket_id FROM tenant_inquiries WHERE id = ?", inq["id"])[0]["ticket_id"] is None


# ================================================================ offline: sent once (T8)

def test_an_offline_inquiry_is_stored_once(g):
    p = resident(g)
    body = {"client_request_id": crid(), "to": "committee", "subject": "נכתב במצב לא מקוון", "text": "x"}
    first = g.post(p, "/api/inquiries", body)
    again = g.post(p, "/api/inquiries", body)
    assert first.status_code == again.status_code == 201
    assert first.json()["inquiry"]["id"] == again.json()["inquiry"]["id"]
    assert again.headers.get("x-idempotent-replay") == "1"
    # long after the replay store forgot it (24 hours), the same request id is still the same inquiry
    with g.db.connection() as conn:
        conn.execute("DELETE FROM tenant_gate_requests")
    late = g.post(p, "/api/inquiries", body)
    assert late.status_code == 201 and late.json()["inquiry"]["id"] == first.json()["inquiry"]["id"]
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiries")[0]["n"] == 1
    other = g.post(p, "/api/inquiries", {**body, "subject": "אחר"})
    assert other.status_code == 409 and other.json()["code"] == "request_reused"


def test_a_resident_reply_is_stored_once(g):
    p = resident(g)
    inq = ask(g, p)["inquiry"]
    body = {"client_request_id": crid(), "text": "עוד פרט"}
    assert g.post(p, f"/api/inquiries/{inq['id']}/reply", body).status_code == 200
    with g.db.connection() as conn:
        conn.execute("DELETE FROM tenant_gate_requests")
    assert g.post(p, f"/api/inquiries/{inq['id']}/reply", body).status_code == 200
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiry_messages WHERE inquiry_id = ?", inq["id"])[0]["n"] == 2


# ================================================================ cards in two apartments, building scope of the operator

def test_a_number_with_cards_in_two_buildings_chooses_the_card(g):
    g.card("b1", "דנה לוי (ב)", PHONE_A)
    p = resident(g)
    opts = g.get(p, "/api/inquiries").json()["options"]
    assert len(opts) == 2
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "x"})
    assert r.status_code == 422 and r.json()["fields"] == ["card_id"], "two cards: the resident says which apartment"
    card_b = next(o["card_id"] for o in opts if o["building"] == "מגדל הדקל")
    inq = ask(g, p, card_id=card_b)["inquiry"]
    assert {i["id"] for i in inbox(g, "bina")["inquiries"]} == {inq["id"]}
    assert inbox(g, "kobi")["inquiries"] == []


def test_inbox_filters_and_pages(g):
    p = resident(g)
    for n in range(5):
        ask(g, p, to="committee", subject=f"פנייה {n}")
    first = inbox(g, "kobi", limit=2)
    assert len(first["inquiries"]) == 2 and first["next"]
    second = inbox(g, "kobi", limit=2, cursor=first["next"])
    assert len(second["inquiries"]) == 2
    assert not {i["id"] for i in first["inquiries"]} & {i["id"] for i in second["inquiries"]}
    assert inbox(g, "kobi", state="closed")["inquiries"] == []
    assert len(inbox(g, "olga", to="committee")["inquiries"]) == 5
    assert inbox(g, "olga", to="management")["inquiries"] == []


# ================================================================ activity log, resident file part, no content in logs (T18)

def test_activity_rows_are_content_free(g):
    p = resident(g)
    tickets_on(g)
    inq = ask(g, p, to="management", subject="סוד הדיירים", text="טקסט פרטי מאוד")["inquiry"]
    reply(g, inq["id"], "תשובה פרטית", "olga")
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    assert g.c.post(f"{IN}/{inq['id']}/ticket", json={"revision": rev, "department_id": "dept-maintenance", "title": "x"}).status_code == 200
    rev = detail(g, inq["id"])["inquiry"]["revision"]
    assert g.c.post(f"{IN}/{inq['id']}/close", json={"revision": rev}).status_code == 200
    acts = rows(g, "SELECT action, actor_kind, card_id, building_id, detail_json FROM tenant_activity WHERE action LIKE 'inquiry.%' ORDER BY id")
    assert [a["action"] for a in acts] == ["inquiry.opened", "inquiry.replied", "inquiry.to_ticket", "inquiry.closed"]
    assert acts[0]["actor_kind"] == "resident" and acts[1]["actor_kind"] == "user"
    assert all(a["card_id"] == g.cards["דנה לוי"]["id"] and a["building_id"] == g.ids["building"] for a in acts)
    blob = json.dumps(acts, ensure_ascii=False) + json.dumps(rows(g, "SELECT * FROM audit_log"), ensure_ascii=False)
    for secret in ("סוד הדיירים", "טקסט פרטי מאוד", "תשובה פרטית", "0500000101", "972500000101"):
        assert secret not in blob, secret


def test_resident_file_part(g):
    from smplwise.services.tenants import registry
    from smplwise.services.tenants.access import Viewer

    p = resident(g)
    ask(g, p, to="committee", subject="לוועד")
    ask(g, p, to="management", subject="לניהול")
    parts = {part.id: part for part in registry.file_parts()}
    assert "inquiries" in parts
    card_id = g.cards["דנה לוי"]["id"]
    with g.db.connection(mode="read") as conn:
        for user, want in (("olga", {"לוועד", "לניהול"}), ("kobi", {"לוועד"}), ("bina", set())):
            v = Viewer(conn, _principal(conn, user))
            part = parts["inquiries"]
            assert part.count(conn, v, card_id) == len(want), user
            got, nxt = part.page(conn, v, card_id, None, 10)
            assert {r["subject"] for r in got} == want and nxt is None, user


def _principal(conn, user: str):
    from smplwise.rbac import Principal

    return Principal(f"dev-{user}", user, user, "dev")


# ================================================================ security review 2026-12-16: photo quotas, the operator's storage view and purge,
# pending photos swept, the privacy delete reports what it could not remove, and the lows chosen in this row

PHOTOS = f"{API}/tenants/inquiry-photos"


def st_mod():
    from smplwise.services.tenants import gate_inquiry_store as st

    return st


def new_inquiry_with_photo(g, p: dict, subject: str = "נזילה", to: str = "committee") -> tuple[dict, dict]:
    photo = upload(g, p, jpeg_with_exif()).json()["photo"]
    inq = ask(g, p, to=to, subject=subject, photo_id=photo["id"])["inquiry"]
    return inq, photo


def photo_reply(g, p: dict, inquiry_id: str, expect: int = 200):
    up = upload(g, p, jpeg_with_exif())
    assert up.status_code == 201, up.text
    r = g.post(p, f"/api/inquiries/{inquiry_id}/reply", {"client_request_id": crid(), "text": "עוד תמונה", "photo_id": up.json()["photo"]["id"]})
    assert r.status_code == expect, r.text
    return r


def file_paths(g, where: str = "1 = 1", *args) -> list:
    return [g.settings.data_dir / r["path"] for r in rows(g, f"SELECT path FROM tenant_inquiry_files WHERE {where}", *args)]


def test_photo_quota_per_inquiry_and_per_card_in_count(g, monkeypatch):
    """M3: counted in the database, not in memory - at most INQUIRY_PHOTOS_MAX photos in one inquiry and CARD_PHOTOS_MAX photos of one
    card in PHOTO_WINDOW_DAYS; beyond them a clear refusal (409 photo_limit_inquiry / photo_limit_card), nothing stored."""
    st = st_mod()
    monkeypatch.setattr(st, "INQUIRY_PHOTOS_MAX", 2)
    monkeypatch.setattr(st, "CARD_PHOTOS_MAX", 3)
    p = resident(g)
    a, _ = new_inquiry_with_photo(g, p)
    photo_reply(g, p, a["id"])
    r = photo_reply(g, p, a["id"], expect=409)
    assert r.json()["code"] == "photo_limit_inquiry"
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiry_messages WHERE inquiry_id = ?", a["id"])[0]["n"] == 2, "the refused reply wrote nothing"
    pending = rows(g, "SELECT id FROM tenant_inquiry_files WHERE inquiry_id IS NULL")
    assert len(pending) == 1  # the refused reply's photo is still the device's, for another inquiry
    ask(g, p, subject="אחרת", photo_id=pending[0]["id"])  # the card's third photo
    up = upload(g, p, jpeg_with_exif())
    assert up.status_code == 409 and up.json()["code"] == "photo_limit_card", up.text
    # the window: photos older than PHOTO_WINDOW_DAYS no longer count
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiry_files SET created_at = '2020-01-01T00:00:00Z'")
    assert upload(g, p, jpeg_with_exif()).status_code == 201


def test_photo_quota_per_inquiry_and_per_card_in_bytes(g, monkeypatch):
    st = st_mod()
    p = resident(g)
    a, photo = new_inquiry_with_photo(g, p)
    size = rows(g, "SELECT bytes FROM tenant_inquiry_files WHERE id = ?", photo["id"])[0]["bytes"]
    assert size > 0
    monkeypatch.setattr(st, "INQUIRY_BYTES_MAX", size + 1)
    r = photo_reply(g, p, a["id"], expect=409)
    assert r.json()["code"] == "photo_limit_inquiry"
    monkeypatch.setattr(st, "CARD_BYTES_MAX", size * 2 - 1)  # the photo already pending plus one more do not fit
    up = upload(g, p, jpeg_with_exif())
    assert up.status_code == 409 and up.json()["code"] == "photo_limit_card", up.text


def test_site_storage_cap_is_counted_in_the_database_and_the_operator_sees_the_warning(g, monkeypatch):
    """M3: the installation cap (409 storage_full - the gate answers every 5xx as a bare server error) is the sum of the stored
    photos; the operator's storage view says how full it is (near at 80 %), how many photos were refused this week, and what a purge
    would free."""
    st = st_mod()
    p = resident(g)
    new_inquiry_with_photo(g, p)
    used = rows(g, "SELECT SUM(bytes) AS n FROM tenant_inquiry_files")[0]["n"]
    view = g.c.get(PHOTOS, headers=h(g, "olga"))
    assert view.status_code == 200, view.text
    v = view.json()
    assert v["used"] == used and v["cap"] == st.STORAGE_CAP and v["level"] == "ok" and v["photos"] == 1 and v["refused_7d"] == 0
    assert v["can_purge"] is True and [x["days"] for x in v["purgeable"]] == list(st.PURGE_DAYS)
    monkeypatch.setattr(st, "STORAGE_CAP", int(used / 0.85))
    assert g.c.get(PHOTOS, headers=h(g, "olga")).json()["level"] == "near"
    monkeypatch.setattr(st, "STORAGE_CAP", used + 10)
    full = upload(g, p, jpeg_with_exif())
    assert full.status_code == 409 and full.json()["code"] == "storage_full", full.text
    v = g.c.get(PHOTOS, headers=h(g, "kobi")).json()  # a committee member sees the warning too, and may not purge
    assert v["level"] == "full" and v["refused_7d"] == 1 and v["can_purge"] is False
    assert g.c.get(PHOTOS, headers=h(g, "vera")).status_code == 403
    set_switch(g.db, "tenants.enabled", False)
    assert g.c.get(PHOTOS).status_code == 404


def test_the_operator_purges_photos_of_old_closed_inquiries(g):
    """M3: the management frees space - the photos of inquiries closed more than N days ago go (files, folders, rows); the
    conversation stays; open and recently closed inquiries keep theirs; audited; a committee member may not."""
    p = resident(g)
    old, old_photo = new_inquiry_with_photo(g, p, subject="ישנה")
    recent, _ = new_inquiry_with_photo(g, p, subject="חדשה יחסית")
    live, _ = new_inquiry_with_photo(g, p, subject="פתוחה")
    for q in (old, recent):
        rev = detail(g, q["id"])["inquiry"]["revision"]
        assert g.c.post(f"{IN}/{q['id']}/close", json={"revision": rev}).status_code == 200
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiries SET closed_at = '2026-01-01T00:00:00Z' WHERE id = ?", (old["id"],))
    gone = file_paths(g, "inquiry_id = ?", old["id"])
    kept = file_paths(g, "inquiry_id IN (?, ?)", recent["id"], live["id"])
    assert len(gone) == 1 and all(x.is_file() for x in gone + kept)
    v = g.c.get(PHOTOS, headers=h(g, "olga")).json()
    assert next(x for x in v["purgeable"] if x["days"] == 90)["photos"] == 1
    for user, code in (("kobi", 403), ("vera", 403)):
        assert g.c.post(f"{PHOTOS}/purge", json={"closed_days": 90}, headers=h(g, user)).status_code == code
    assert g.c.post(f"{PHOTOS}/purge", json={"closed_days": 7}, headers=h(g, "olga")).status_code == 422
    assert g.c.post(f"{PHOTOS}/purge", json={"closed_days": "90"}, headers=h(g, "olga")).status_code == 422
    r = g.c.post(f"{PHOTOS}/purge", json={"closed_days": 90}, headers=h(g, "olga"))
    assert r.status_code == 200, r.text
    assert r.json()["photos"] == 1 and r.json()["bytes"] > 0 and r.json()["failed"] == 0
    assert not any(x.exists() or x.parent.exists() for x in gone)
    assert all(x.is_file() for x in kept)
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiry_files WHERE id = ?", old_photo["id"])[0]["n"] == 0
    conv = detail(g, old["id"], "olga")
    assert conv["messages"][0]["photo"] is None and conv["inquiry"]["photos"] == 0  # the conversation stays, its photo is gone
    audits = rows(g, "SELECT decision, details_json FROM audit_log WHERE action = 'tenants.inquiry_photos.purged'")
    assert [a["decision"] for a in audits] == ["allowed"] and json.loads(audits[0]["details_json"])["photos"] == 1


def test_pending_photos_are_swept_after_a_day_and_when_the_device_ends(g):
    """M4: a photo uploaded and never attached goes by itself - the janitor step removes it after PENDING_HOURS, and at once when its
    device is no longer live (signed out, revoked, expired); an attached photo is never touched."""
    from smplwise.services import janitors
    from smplwise.services.tenants import activity, gate_devices, inquiries

    step = next(s for s in janitors.STEPS if s.name == "tenants inquiry photos")
    assert step.target == "services.tenants.inquiries:janitor" and step.needs == ("db", "data_dir") and step.failure
    p = resident(g)
    new_inquiry_with_photo(g, p)
    attached = file_paths(g, "inquiry_id IS NOT NULL")
    old = upload(g, p, jpeg_with_exif()).json()["photo"]
    fresh = upload(g, p, jpeg_with_exif()).json()["photo"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiry_files SET created_at = '2026-01-01T00:00:00Z' WHERE id = ?", (old["id"],))
    old_path, fresh_path = file_paths(g, "id = ?", old["id"])[0], file_paths(g, "id = ?", fresh["id"])[0]
    assert inquiries.janitor(g.db, g.settings.data_dir) == 1
    assert not old_path.exists() and not old_path.parent.exists() and fresh_path.is_file()
    assert inquiries.janitor(g.db, g.settings.data_dir) == 0  # a quiet pass changes nothing
    with g.db.connection() as conn:
        assert gate_devices.end(conn, p["device_id"], reason="signout", actor=activity.SYSTEM)
    assert inquiries.janitor(g.db, g.settings.data_dir) == 1
    assert not fresh_path.exists() and not fresh_path.parent.exists()
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiry_files WHERE inquiry_id IS NULL")[0]["n"] == 0
    assert all(x.is_file() for x in attached)


def test_the_privacy_delete_reaches_the_pending_photos_of_a_device(g):
    st = st_mod()
    p = resident(g)
    q = resident(g, PHONE_B, peer=42)
    mine_up = [upload(g, p, jpeg_with_exif()).json()["photo"] for _ in range(2)]
    other = upload(g, q, jpeg_with_exif()).json()["photo"]
    paths = [file_paths(g, "id = ?", x["id"])[0] for x in mine_up]
    with g.db.connection() as conn:
        out = st.delete_device_photos(conn, g.settings.data_dir, p["device_id"])
    assert out.ok and out.files == 2 and out.rows == 2 and out.failed == ()
    assert not any(x.exists() or x.parent.exists() for x in paths)
    assert file_paths(g, "id = ?", other["id"])[0].is_file()
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_gate_requests WHERE device_id = ? AND route = 'inquiries.photo'", p["device_id"])[0]["n"] == 0


def test_delete_inquiry_removes_rows_files_folders_and_the_replay_rows(g):
    """M4: the privacy delete of an inquiry - its conversation, its photos with their folders, and the gate's replay rows of its writes
    (their stored answers carry the subject and the texts) - and says so; an unknown id is `found` False."""
    st = st_mod()
    p = resident(g)
    inq, _ = new_inquiry_with_photo(g, p, subject="פרטי מאוד")
    photo_reply(g, p, inq["id"])
    paths = file_paths(g, "inquiry_id = ?", inq["id"])
    assert len(paths) == 2 and all(x.is_file() for x in paths)
    before = rows(g, "SELECT route FROM tenant_gate_requests WHERE device_id = ?", p["device_id"])
    assert {"inquiries.create", "inquiries.photo", f"inquiries.reply:{inq['id']}"} <= {r["route"] for r in before}
    with g.db.connection() as conn:
        out = st.delete_inquiry(conn, g.settings.data_dir, inq["id"])
    assert out.found and out.ok and out.files == 2 and out.failed == ()
    assert not any(x.exists() or x.parent.exists() for x in paths)
    for table, col in (("tenant_inquiries", "id"), ("tenant_inquiry_messages", "inquiry_id"), ("tenant_inquiry_files", "inquiry_id")):
        assert rows(g, f"SELECT COUNT(*) AS n FROM {table} WHERE {col} = ?", inq["id"])[0]["n"] == 0, table
    left = rows(g, "SELECT route, answer FROM tenant_gate_requests WHERE device_id = ?", p["device_id"])
    assert not [r for r in left if r["route"].startswith("inquiries.")], left
    assert "פרטי מאוד" not in json.dumps(rows(g, "SELECT * FROM tenant_gate_requests"), ensure_ascii=False)
    mine(g, p, inq["id"], expect=404)
    with g.db.connection() as conn:
        again = st.delete_inquiry(conn, g.settings.data_dir, inq["id"])
    assert again.found is False and again.ok


def test_delete_inquiry_reports_a_file_it_could_not_remove_and_keeps_the_inquiry_for_a_retry(g, monkeypatch, tmp_path):
    """M4: a photo that could not be removed is reported (its id), the inquiry stays so the retry finds it; a stored path that is not
    under the photo folder is reported and never followed."""
    import pathlib

    st = st_mod()
    p = resident(g)
    inq, photo = new_inquiry_with_photo(g, p)
    path = file_paths(g, "id = ?", photo["id"])[0]
    real = pathlib.Path.unlink

    def held(self, *a, **k):
        if self.suffix == ".jpg" and "inquiries" in self.parts:
            raise PermissionError("held open")
        return real(self, *a, **k)

    monkeypatch.setattr(pathlib.Path, "unlink", held)
    with g.db.connection() as conn:
        out = st.delete_inquiry(conn, g.settings.data_dir, inq["id"])
    assert out.found and not out.ok and out.failed == (photo["id"],)
    assert path.is_file() and rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiries WHERE id = ?", inq["id"])[0]["n"] == 1
    monkeypatch.setattr(pathlib.Path, "unlink", real)
    with g.db.connection() as conn:
        out = st.delete_inquiry(conn, g.settings.data_dir, inq["id"])
    assert out.ok and out.files == 1 and not path.exists()
    # a stored path outside the photo folder: reported, the outside file untouched
    other, other_photo = new_inquiry_with_photo(g, p, subject="שנייה")
    outside = g.settings.data_dir / "outside.jpg"
    outside.write_bytes(b"keep me")
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiry_files SET path = 'tenants/inquiries/../../outside.jpg' WHERE id = ?", (other_photo["id"],))
        out = st.delete_inquiry(conn, g.settings.data_dir, other["id"])
    assert not out.ok and out.failed == (other_photo["id"],) and outside.read_bytes() == b"keep me"


# ---------------------------------------------------------------- the lows (L1, L3, L4, L7, L8)

def test_the_gate_decodes_residents_photos_in_its_own_slot(g, monkeypatch):
    """L1: the residents' photos never wait for the public tickets listener's single decode slot (and the reverse)."""
    from smplwise.services.tenants import gate_inquiries as gi

    st = st_mod()
    seen: list = []
    real = gi.image_intake.reencode

    def spy(data, **kw):
        seen.append(kw.get("semaphore"))
        return real(data, **kw)

    monkeypatch.setattr(gi.image_intake, "reencode", spy)
    p = resident(g)
    assert upload(g, p, jpeg_with_exif()).status_code == 201
    assert seen == [st.DECODE_SLOT] and st.DECODE_SLOT is not gi.image_intake._DECODE


def test_new_inquiries_of_a_card_are_capped_in_the_database(g, monkeypatch):
    """L3: at most NEW_UNOPENED_MAX inquiries of a card wait unopened, and at most NEW_PER_DAY are written in a day (409 inquiry_limit)."""
    st = st_mod()
    monkeypatch.setattr(st, "NEW_UNOPENED_MAX", 2)
    p = resident(g)
    first = ask(g, p, subject="1")["inquiry"]
    ask(g, p, subject="2")
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "3"})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_limit", r.text
    detail(g, first["id"], "kobi")  # opened by the committee: no longer waiting
    ask(g, p, subject="3")
    monkeypatch.setattr(st, "NEW_UNOPENED_MAX", 100)
    monkeypatch.setattr(st, "NEW_PER_DAY", 3)
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "4"})
    assert r.status_code == 409 and r.json()["code"] == "inquiry_limit", r.text


def test_a_request_id_of_an_inquiry_that_is_no_longer_mine_is_request_reused_not_a_server_error(g):
    """L4: the same request id after the inquiry moved to another card (the card was removed, the replay store forgot it) is 409
    request_reused - never a 500 that the page would retry for ever."""
    p = resident(g)
    body = {"client_request_id": crid(), "to": "committee", "subject": "x"}
    first = g.post(p, "/api/inquiries", body)
    assert first.status_code == 201
    other = rows(g, "SELECT id FROM tenant_cards WHERE id != ? LIMIT 1", g.cards["דנה לוי"]["id"])[0]["id"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_inquiries SET card_id = ? WHERE id = ?", (other, first.json()["inquiry"]["id"]))
        conn.execute("DELETE FROM tenant_gate_requests")
    again = g.post(p, "/api/inquiries", body)
    assert again.status_code == 409 and again.json()["code"] == "request_reused", again.text


def test_hostile_photos_at_the_gate(g):
    """L7: through the gate's own wiring (rule, body cap, error mapping): a body above the cap (413), a file that is not an image even
    when named .jpg (415), a PNG named .jpg is re-encoded to a JPEG, a huge side or too many pixels (422), a pending photo of another
    device (422 photo_id), the hourly photo window (429)."""
    from smplwise.services.tenants import gate_inquiries as gi

    p = resident(g)
    big = upload(g, p, b"\xff\xd8\xff" + b"0" * gi.PHOTO_BODY_MAX)
    assert big.status_code == 413 and big.json()["code"] == "too_large", big.text
    pdf = upload(g, p, b"%PDF-1.4\n" + b"x" * 400, name="a.jpg")
    assert pdf.status_code == 415 and pdf.json()["code"] == "unsupported_format"
    buf = io.BytesIO()
    Image.new("RGB", (64, 48), (10, 200, 30)).save(buf, "PNG")
    png = upload(g, p, buf.getvalue(), name="renamed.jpg")
    assert png.status_code == 201, png.text
    assert file_paths(g, "id = ?", png.json()["photo"]["id"])[0].read_bytes()[:3] == b"\xff\xd8\xff"
    buf = io.BytesIO()
    Image.new("L", (10_001, 2), 0).save(buf, "JPEG")
    side = upload(g, p, buf.getvalue())
    assert side.status_code == 422 and side.json()["code"] == "too_many_pixels"
    buf = io.BytesIO()
    Image.new("L", (5_000, 4_000), 0).save(buf, "PNG")  # 20 million pixels in a few kilobytes
    bomb = upload(g, p, buf.getvalue())
    assert bomb.status_code == 422 and bomb.json()["code"] == "too_many_pixels"
    q = resident(g, PHONE_B, peer=42)
    foreign = upload(g, q, jpeg_with_exif()).json()["photo"]
    r = g.post(p, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "x", "photo_id": foreign["id"]})
    assert r.status_code == 422 and r.json()["fields"] == ["photo_id"]
    codes = [upload(g, p, jpeg_with_exif()).status_code for _ in range(10)]
    assert codes[-1] == 429 and 201 in codes  # the device's photo window (10 an hour) counts every upload, refused ones too


def test_message_text_keeps_its_line_breaks_and_the_subject_stays_one_line(g):
    """L8: a resident's and an operator's multi-line text arrives as written; the subject is one line."""
    p = resident(g)
    inq = ask(g, p, subject="שורה\nאחת", text="שורה ראשונה\nשורה שנייה")["inquiry"]
    assert inq["subject"] == "שורה אחת"
    assert mine(g, p, inq["id"])["messages"][0]["text"] == "שורה ראשונה\nשורה שנייה"
    out = reply(g, inq["id"], "תודה\nנטפל מחר", "kobi")
    assert out["messages"][-1]["body"] == "תודה\nנטפל מחר"
