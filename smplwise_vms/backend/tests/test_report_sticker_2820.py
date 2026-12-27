"""REPORT-STICKER-2820 (docs/changes/REPORT-STICKER-2820.md): the public fault-report sticker over the REAL store, the real manager API and
the real public listener app (ASGI, no socket). A NEW ANONYMOUS WRITE PATH, so the refusals come first: everything ships off; a dead, a
turned-off, a replaced, a removed and a guessed code are byte-identical on every route, whatever the body; no route or mode opens a
request; hostile text and pictures; the limits; a flood of stickers never closes the queue to known people. Every name, number and
address is invented; no WhatsApp, device or network is contacted."""
from __future__ import annotations

import dataclasses
import datetime as dt
import io
import json
import secrets
import uuid

import pytest
from PIL import Image
from tickets_s4_world import API, BASE_URL, Clock, build_s4
from tickets_world import MAINT

from smplwise.services.tickets import intake, links, messaging, report_stickers as rs
from smplwise.services.tickets.public_http import UNIFORM_404
from smplwise.services.tickets.public_runtime import RUNTIME

ST = f"{API}/maintenance/stickers"
GPS_WORD = b"SECRET-CAMERA-SERIAL-77"
PHONE = "050-000-0041"
T0 = dt.datetime.now(dt.timezone.utc).timestamp()


@pytest.fixture()
def s4(settings, monkeypatch):
    s = build_s4(settings, monkeypatch)
    assert s.c.patch(f"{API}/settings", json={"maintenance.enabled": "true"}).status_code == 200
    return s


def turn(s4, **values) -> None:
    rev = s4.c.get(f"{API}/tickets/settings").json()["revision"]
    r = s4.c.put(f"{API}/tickets/settings", json={"revision": rev, "intake": values})
    assert r.status_code == 200, r.text


def on(s4, **extra) -> None:
    turn(s4, enabled=True, stickers=True, default_department=MAINT, **extra)


def make(s4, name: str = "מעלית 2", place: str = "בניין א׳, קומה 3", kind: str = "elevator", user: str = "joni", **extra):
    return s4.c.post(ST, json={"name": name, "place": place, "kind": kind, "department_id": MAINT, **extra}, headers=s4.h(user))


def code_of(item: dict) -> str:
    return item["url"].split("#s.", 1)[1]


def world(s4, clock: Clock | None = None, peer: str = "198.51.100.7"):
    on(s4)
    r = make(s4)
    assert r.status_code == 201, r.text
    c, _app = s4.public(clock=clock, peer=peer)
    return r.json(), code_of(r.json()), c


def jpeg(w: int = 640, h: int = 480, exif: bool = False) -> bytes:
    im = Image.new("RGB", (w, h), (120, 40, 40))
    buf = io.BytesIO()
    if exif:
        e = Image.Exif()
        e[0x010F] = GPS_WORD.decode()
        e.get_ifd(0x8825).update({1: "N", 2: (32.0, 5.0, 1.0), 3: "E", 4: (34.0, 47.0, 2.0)})
        im.save(buf, "JPEG", exif=e)
    else:
        im.save(buf, "JPEG")
    return buf.getvalue()


def report(c, code: str, problem: str = "between", *, mode: str = "join", photo: bytes | None = None, crid: str | None = None, ua: str = "Phone A", **fields):
    form = {"problem": problem, "mode": mode, "lang": "he", "client_request_id": crid or str(uuid.uuid4()), **fields}
    parts: dict = {k: (None, v) for k, v in form.items()}
    if photo is not None:
        parts["file"] = ("x.jpg", photo, "image/jpeg")
    return c.post("/t/api/sticker/report", files=parts, headers={"X-Ticket-Token": code, "User-Agent": ua})


def card(c, code: str):
    return c.get("/t/api/sticker", headers={"X-Ticket-Token": code})


def check(c, code: str, problem: str = "between"):
    return c.post("/t/api/sticker/check", json={"problem": problem}, headers={"X-Ticket-Token": code})


def drafts(s4, user: str = "joni", state: str = "open") -> list[dict]:
    r = s4.c.get(f"{API}/tickets/intake/drafts?state={state}", headers=s4.h(user))
    assert r.status_code == 200, r.text
    return r.json()["drafts"]


def one(s4, draft_id: str, user: str = "joni"):
    return s4.c.get(f"{API}/tickets/intake/drafts/{draft_id}", headers=s4.h(user))


def rows(s4, sql: str, *args) -> list[dict]:
    with s4.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args)]


def quarter(s4) -> int:
    """The quarter of an hour of the ring limit is over, and the worker's minute comes: how many rings that waited went out."""
    with s4.db.connection() as conn:
        conn.execute("UPDATE report_sticker_rings SET at = strftime('%Y-%m-%dT%H:%M:%SZ', at, '-16 minutes')")
        return rs.ring_waiting(conn, dt.datetime.now(dt.timezone.utc))


def tickets(s4) -> int:
    return rows(s4, "SELECT COUNT(*) AS n FROM tickets")[0]["n"]


def files(s4) -> list[str]:
    root = s4.w.settings.data_dir / "tickets"
    return sorted(str(p.relative_to(root)).replace("\\", "/") for p in root.rglob("*.jpg"))


# ---------------------------------------------------------------- off by default, and what each switch does

def test_everything_ships_off(s4):
    doc = s4.c.get(f"{API}/tickets/settings").json()["intake"]
    assert doc["stickers"] is False and doc["sticker_emergency_phone"] == "" and doc["sticker_reply_to"] == "first3"
    state = s4.c.get(ST).json()
    assert state["available"] is False and "stickers_off" in state["missing"]
    r = make(s4)
    assert r.status_code == 409 and r.json()["code"] == "stickers_off"
    assert rows(s4, "SELECT COUNT(*) AS n FROM report_stickers")[0]["n"] == 0


@pytest.mark.parametrize("switch", ["stickers", "intake", "maintenance", "tickets", "department"])
def test_each_switch_makes_every_code_dead_and_it_returns_with_the_switch(s4, switch):
    _item, code, c = world(s4)
    assert card(c, code).status_code == 200

    def flip(value: bool) -> None:
        if switch in ("stickers", "intake"):
            turn(s4, **{"stickers" if switch == "stickers" else "enabled": value})
        elif switch == "department":
            with s4.db.connection() as conn:
                conn.execute("UPDATE ticket_departments SET active = ? WHERE id = ?", (int(value), MAINT))
        else:
            assert s4.c.patch(f"{API}/settings", json={f"{switch}.enabled": "true" if value else "false"}).status_code == 200

    flip(False)
    for r in (card(c, code), check(c, code), report(c, code)):
        assert (r.status_code, r.content) == (404, UNIFORM_404), switch
    assert rows(s4, "SELECT COUNT(*) AS n FROM ticket_intake_drafts")[0]["n"] == 0
    flip(True)
    assert card(c, code).status_code == 200


# ---------------------------------------------------------------- dead and guessed codes

@pytest.mark.parametrize("how", ["off", "replaced", "removed"])
def test_a_dead_code_is_byte_identical_to_a_guess_on_every_route(s4, how):
    item, code, c = world(s4)
    assert card(c, code).status_code == 200 and report(c, code).status_code == 200  # a code that was used, not only made
    if how == "off":
        r = s4.c.post(f"{ST}/{item['id']}/state", json={"on": False})
    elif how == "replaced":
        r = s4.c.post(f"{ST}/{item['id']}/replace")
    else:
        r = s4.c.delete(f"{ST}/{item['id']}")
    assert r.status_code == 200, r.text
    guess = secrets.token_urlsafe(24)
    hd = lambda k, **x: {"X-Ticket-Token": k, **x}  # noqa: E731
    calls = [
        lambda k: card(c, k), lambda k: check(c, k), lambda k: check(c, k, "no-such-problem"), lambda k: report(c, k),
        lambda k: report(c, k, "no-such-problem", photo=b"not a picture"),
        lambda k: c.post("/t/api/sticker/check", content=b"{broken", headers=hd(k, **{"Content-Type": "application/json"})),
        lambda k: c.post("/t/api/sticker/report", content=b"broken", headers=hd(k, **{"Content-Type": "multipart/form-data; boundary=x"})),
        lambda k: c.post("/t/api/sticker/report", content=b"x", headers=hd(k, **{"Content-Type": "text/plain"})),
    ]
    for i, call in enumerate(calls):
        dead, never = call(code), call(guess)
        assert (dead.status_code, dead.content, sorted(dead.headers.items())) == (never.status_code, never.content, sorted(never.headers.items())), i
        if i < 7:
            assert (dead.status_code, dead.content) == (404, UNIFORM_404), i


def test_a_used_up_dead_code_does_not_answer_429(s4):
    """The limits are judged after the lookup: a code that ran out and was then replaced must not say "too many"."""
    item, code, c = world(s4)
    for i in range(rs.PHONE_PER_HOUR + 1):
        last = report(c, code, "noise", crid=str(uuid.uuid4()))
    assert last.status_code == 429
    s4.c.post(f"{ST}/{item['id']}/replace")
    assert (report(c, code).status_code, report(c, code).content) == (404, UNIFORM_404)


def test_other_links_and_team_tags_are_not_stickers_and_the_reverse(s4):
    _item, code, c = world(s4)
    _t, handler = s4.sent()
    assert card(c, handler).status_code == 404
    assert c.get("/t/api/ticket", headers={"X-Ticket-Token": code}).status_code == 404
    task = s4.c.post(f"{API}/maintenance/tags", json={"target_kind": "task", "target_id": "nope"})
    assert task.status_code == 422
    assert s4.c.get(f"{API}/maintenance/scan/{code}").status_code == 404


def test_turning_back_on_revives_the_printed_code_and_a_replaced_one_stays_dead(s4):
    item, code, c = world(s4)
    s4.c.post(f"{ST}/{item['id']}/state", json={"on": False})
    s4.c.post(f"{ST}/{item['id']}/state", json={"on": True})
    assert card(c, code).status_code == 200
    new = code_of(s4.c.post(f"{ST}/{item['id']}/replace").json())
    assert new != code and links.parse_token(new) and card(c, new).status_code == 200 and card(c, code).status_code == 404


# ---------------------------------------------------------------- what the page learns

def test_the_card_says_exactly_this(s4):
    _item, code, c = world(s4)
    turn(s4, sticker_emergency_phone="*1234")
    report(c, code, details="המעלית נתקעה", phone=PHONE)
    body = card(c, code).json()
    assert set(body) == {"organization", "logo", "theme", "name", "place", "kind", "problems", "emergency_phone", "ask_danger"}
    assert body["organization"] == "מגדלי הדר" and body["name"] == "מעלית 2" and body["place"] == "בניין א׳, קומה 3"
    assert body["problems"] == ["no_come", "between", "door", "noise", "light", "other"] and body["emergency_phone"] == "*1234"
    text = json.dumps(body, ensure_ascii=False)
    for secret in ("נתקעה", "0041", MAINT, "אחזקה", _item["id"]):
        assert secret not in text


def test_check_gives_a_time_only(s4):
    _item, code, c = world(s4)
    assert check(c, code).json() == {"first_at": None}
    assert report(c, code).json() == {"state": "received"}
    got = check(c, code).json()
    assert set(got) == {"first_at"} and got["first_at"].endswith("Z")
    assert check(c, code, "door").json() == {"first_at": None}
    r = check(c, code, "leak")
    assert r.status_code == 422 and "leak" not in r.text


# ---------------------------------------------------------------- no request without a person

def test_no_route_or_mode_opens_a_request_and_approval_does(s4):
    _item, code, c = world(s4)
    before = tickets(s4)
    for mode in ("join", "separate"):
        assert report(c, code, "between", mode=mode, ua=mode).status_code == 200
    assert report(c, code, "other", details="סתם", ua="third").status_code == 200
    assert tickets(s4) == before
    d = next(x for x in drafts(s4) if x["sticker"]["problem"] == "between")
    assert d["urgency"] == "urgent" and d["channel"] == "sticker" and d["requester"] is None and d["department_id"] == MAINT
    full = one(s4, d["id"]).json()
    assert full["suggestion"]["title"] == "מעלית 2: נעצרת בין קומות" and full["suggestion"]["place"]["text"] == "מעלית 2, בניין א׳, קומה 3"
    denied = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]}, headers=s4.h("tom"))
    assert denied.status_code == 403 and tickets(s4) == before
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]}, headers=s4.h("mona"))
    assert r.status_code == 200, r.text
    assert tickets(s4) == before + 1
    t = s4.w.detail(r.json()["ticket_id"])
    assert t["title"] == "מעלית 2: נעצרת בין קומות" and "מעלית 2, בניין א׳, קומה 3" in json.dumps(t, ensure_ascii=False)


def test_a_manager_of_another_department_sees_neither_the_draft_nor_its_photo(s4):
    _item, code, c = world(s4)
    assert report(c, code, photo=jpeg()).status_code == 200
    d = drafts(s4)[0]
    rid = one(s4, d["id"]).json()["reports"][0]["id"]
    url = f"{API}/tickets/intake/drafts/{d['id']}/photos/{rid}"
    ok = s4.c.get(url, headers=s4.h("mona"))
    assert ok.status_code == 200 and ok.headers["content-type"] == "image/jpeg" and ok.headers["x-content-type-options"] == "nosniff"
    assert "no-store" in ok.headers["cache-control"]
    assert one(s4, d["id"], "cleo").status_code == 404 and s4.c.get(url, headers=s4.h("cleo")).status_code == 404
    assert s4.c.get(url, headers=s4.h("tom")).status_code == 403
    assert c.get(f"/t/api/photo/{rid}", headers={"X-Ticket-Token": code}).status_code == 404, "no public route serves it"


# ---------------------------------------------------------------- hostile input

def test_hostile_text_is_kept_plain_and_never_echoed(s4):
    _item, code, c = world(s4)
    evil = "<img src=x onerror=alert(1)>\u202egnp.exe\x00 https://evil.example.test"
    assert report(c, code, "other", details=evil).json() == {"state": "received"}
    text = one(s4, drafts(s4)[0]["id"]).json()["text"]
    assert "\u202e" not in text and "\x00" not in text and "<img src=x" in text, "plain text, shown escaped"
    for bad in ({"details": "x" * 301}, {"phone": "not a phone"}, {"lang": "xx"}, {"mode": "approve"}, {"client_request_id": "1"},
                {"department_id": "dept-maintenance"}, {"ticket_id": "x"}):
        fields = {"crid" if k == "client_request_id" else k: v for k, v in bad.items()}
        r = report(c, code, "door", ua=str(bad), **fields)
        assert r.status_code == 422 and str(next(iter(bad.values()))) not in r.text, bad
    log = json.dumps(rows(s4, "SELECT * FROM audit_log"), ensure_ascii=False)
    assert "onerror" not in log and code not in log


@pytest.mark.parametrize("name,data,status", [
    ("html", b"<html><script>alert(1)</script></html>", 415), ("svg", b"<svg xmlns='http://www.w3.org/2000/svg' onload='x'/>", 415),
    ("webp", b"RIFF\x10\x00\x00\x00WEBPVP8 ", 415), ("cut", jpeg()[:300], 422), ("empty", b"", 415)])
def test_a_hostile_picture_is_refused_and_leaves_nothing(s4, name, data, status):
    _item, code, c = world(s4)
    r = report(c, code, photo=data)
    assert r.status_code == status, r.text
    assert files(s4) == [] and drafts(s4) == [] and tickets(s4) == 0


def test_location_camera_and_appended_bytes_are_gone(s4):
    _item, code, c = world(s4)
    raw = jpeg(exif=True) + b"PK\x03\x04" + b"APPENDED-PAYLOAD"
    assert GPS_WORD in raw
    assert report(c, code, photo=raw).status_code == 200
    (rel,) = files(s4)
    stored = (s4.w.settings.data_dir / "tickets" / rel).read_bytes()
    assert GPS_WORD not in stored and b"APPENDED" not in stored and not dict(Image.open(io.BytesIO(stored)).getexif())


def test_the_trap_field_gets_the_ordinary_answer_and_nothing_is_kept(s4):
    _item, code, c = world(s4)
    assert report(c, code, website="https://spam.example.test").json() == {"state": "received"}
    assert drafts(s4) == [] and rows(s4, "SELECT COUNT(*) AS n FROM report_sticker_reports")[0]["n"] == 0


# ---------------------------------------------------------------- joining

def test_the_same_fault_joins_a_different_one_does_not(s4):
    _item, code, c = world(s4)
    report(c, code, "between", details="בפעם הראשונה", ua="a")
    d0 = drafts(s4)[0]
    report(c, code, "between", details="גם אצלי", ua="b", photo=jpeg())
    report(c, code, "door", ua="c")
    report(c, code, "other", details="א", ua="d")
    report(c, code, "other", details="ב", ua="e")
    by = sorted((d["sticker"]["problem"], d["report_count"]) for d in drafts(s4))
    assert by == [("between", 2), ("door", 1), ("other", 1), ("other", 1)]
    d = one(s4, d0["id"]).json()
    assert d["revision"] == d0["revision"], "a flood of joins never invalidates the form a handler has open"
    assert [r["details"] for r in d["reports"]] == ["בפעם הראשונה", "גם אצלי"] and d["reports"][1]["has_photo"] is True


def test_joined_words_and_photos_reach_the_request_after_approval(s4):
    _item, code, c = world(s4)
    report(c, code, details="ראשון", ua="a", photo=jpeg())
    report(c, code, details="מישהו נלכד בפנים", ua="b", photo=jpeg(320, 240))
    d = drafts(s4)[0]
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]})
    assert r.status_code == 200, r.text
    tid = r.json()["ticket_id"]
    assert rows(s4, "SELECT COUNT(*) AS n FROM ticket_attachments WHERE ticket_id = ? AND visible_external = 0", tid)[0]["n"] == 2
    events = json.dumps(rows(s4, "SELECT body, visible_external FROM ticket_events WHERE ticket_id = ?", tid), ensure_ascii=False)
    assert "מישהו נלכד בפנים" in events


def test_after_approval_a_new_report_waits_for_a_person_and_names_the_request(s4):
    _item, code, c = world(s4)
    report(c, code, ua="a")
    d = drafts(s4)[0]
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]}).json()
    n = tickets(s4)
    assert check(c, code).json()["first_at"], "the team already knows"
    report(c, code, ua="b", details="עדיין")
    assert tickets(s4) == n
    d2 = one(s4, drafts(s4)[0]["id"]).json()
    assert d2["duplicates"]["ticket_numbers"][0] == r["number"]
    report(c, code, ua="c")
    assert len(drafts(s4)) == 1


def test_a_repeated_request_id_is_stored_once(s4):
    _item, code, c = world(s4)
    k = str(uuid.uuid4())
    for _ in range(3):
        assert report(c, code, crid=k, photo=jpeg(), ua=str(_)).json() == {"state": "received"}
    assert drafts(s4)[0]["report_count"] == 1 and len(files(s4)) == 1


# ---------------------------------------------------------------- limits

def test_the_same_phone_is_limited_per_sticker_and_others_are_not(s4):
    clock = Clock(T0)
    _item, code, c = world(s4, clock)
    other = code_of(make(s4, "שער החניון", "כניסה", "gate").json())
    for _ in range(rs.PHONE_PER_HOUR):
        assert report(c, code, "noise").status_code == 200
    r = report(c, code, "noise")
    assert r.status_code == 429 and r.json()["code"] == "rate_limited" and 0 < r.json()["retry_after_s"] <= 3600
    assert r.headers["retry-after"] == str(r.json()["retry_after_s"])
    assert report(c, code, "noise", ua="Phone B").status_code == 200 and report(c, other, "slow").status_code == 200
    clock.advance(3601)
    assert report(c, code, "noise").status_code == 200


def test_a_network_is_limited_over_all_its_phones(s4):
    clock = Clock(T0)
    _item, code, c = world(s4, clock)
    got = [report(c, code, "noise", ua=f"phone {i}").status_code for i in range(31)]
    assert got == [200] * 30 + [429]


def test_a_sticker_takes_five_open_drafts_and_then_the_reports_join_them(s4):
    clock = Clock(T0)
    _item, code, c = world(s4, clock)
    got = [report(c, code, "other", details=str(i), ua=f"p{i}").status_code for i in range(7)]
    assert got == [200] * 7 and len(drafts(s4)) == rs.OPEN_PER_STICKER
    assert report(c, code, "other", mode="separate", ua="z").status_code == 200 and len(drafts(s4)) == rs.OPEN_PER_STICKER


def test_a_flood_of_stickers_never_closes_the_queue_to_known_people(s4, monkeypatch):
    monkeypatch.setattr(rs, "INSTALLATION_PER_HOUR", 3)
    clock = Clock(T0)
    _item, code, c = world(s4, clock)
    turn(s4, open_max=50, installation_per_hour=10)
    got = [report(c, code, p, ua=p).status_code for p in ("no_come", "light", "door", "noise")]
    assert got == [200] * 4 and len(drafts(s4)) == 3, "the fourth joins an open one"
    with s4.db.connection() as conn:
        conn.executemany("INSERT INTO ticket_intake_drafts(id, channel, state, received_at, last_message_at) VALUES (?, 'sticker', 'open', ?, ?)",
                         [(f"flood{i}", intake._iso(dt.datetime.now(dt.timezone.utc)), "x") for i in range(60)])
        assert intake._over_cap(conn, intake.cfg(conn), "someone", dt.datetime.now(dt.timezone.utc)) is False


def test_the_refusals_are_counted_for_the_manager(s4):
    item, code, c = world(s4)
    assert card(c, code).status_code == 200
    for _ in range(rs.PHONE_PER_HOUR + 2):
        report(c, code, "noise")
    mine = next(x for x in s4.c.get(ST).json()["items"] if x["id"] == item["id"])
    assert mine["refused"] == 2 and mine["reports_month"] == rs.PHONE_PER_HOUR and mine["last_scan_at"]


# ---------------------------------------------------------------- the phone number

class Outbox:
    def __init__(self) -> None:
        self.sent: list[dict] = []

    def enqueue(self, _conn, **kw) -> None:
        if kw["idempotency_key"] not in {x["idempotency_key"] for x in self.sent}:
            self.sent.append(kw)


def test_the_number_serves_one_message_after_approval_and_is_erased(s4, monkeypatch):
    out = Outbox()
    monkeypatch.setattr(messaging.RUNTIME, "enqueue", out.enqueue)
    _item, code, c = world(s4)
    report(c, code, phone=PHONE, ua="a")
    report(c, code, phone=PHONE, ua="b", lang="ru")
    report(c, code, "door", phone=PHONE, ua="c")
    assert out.sent == [], "nothing leaves before a person approved"
    d = next(x for x in drafts(s4) if x["sticker"]["problem"] == "between")
    seen = json.dumps(one(s4, d["id"]).json(), ensure_ascii=False)
    assert "0041" in seen and "500000041" not in seen and "050-000" not in seen
    for x in drafts(s4):
        assert s4.c.post(f"{API}/tickets/intake/drafts/{x['id']}/approve", json={"revision": x["revision"]}).status_code == 200
    assert len(out.sent) == 1, "one message a day to one number, whoever typed it"
    assert out.sent[0]["purpose"] == "intake_reply" and out.sent[0]["test_target"] == "972500000041"
    assert rows(s4, "SELECT COUNT(*) AS n FROM report_sticker_reports WHERE phone IS NOT NULL")[0]["n"] == 0
    blob = json.dumps([rows(s4, f"SELECT * FROM {t}") for t in ("tickets", "ticket_events", "audit_log", "ticket_contacts", "ticket_intake_known")],
                      ensure_ascii=False)
    assert "500000041" not in blob


def test_a_rejection_sends_nothing_erases_the_number_and_never_blocks_whatsapp(s4, monkeypatch):
    out = Outbox()
    monkeypatch.setattr(messaging.RUNTIME, "enqueue", out.enqueue)
    _item, code, c = world(s4)
    report(c, code, phone=PHONE)
    d = drafts(s4)[0]
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/reject", json={"revision": d["revision"], "reason": "spam", "block": True})
    assert r.status_code == 200 and r.json()["blocked"] is False, "the number may belong to somebody else"
    assert out.sent == [] and rows(s4, "SELECT COUNT(*) AS n FROM ticket_intake_blocks")[0]["n"] == 0
    assert rows(s4, "SELECT phone FROM report_sticker_reports") == [{"phone": None}]


def test_retention_removes_words_digits_photo_and_the_abandoned_number(s4):
    _item, code, c = world(s4)
    report(c, code, phone=PHONE, details="פרטים", photo=jpeg())
    d = drafts(s4)[0]
    now = dt.datetime.now(dt.timezone.utc)
    root = s4.w.settings.data_dir

    def tick(days: float) -> None:
        with s4.db.connection() as conn:
            intake.janitor(conn, now + dt.timedelta(days=days))
            rs.janitor(conn, now + dt.timedelta(days=days), root)

    tick(13)
    assert rows(s4, "SELECT phone FROM report_sticker_reports")[0]["phone"] and len(files(s4)) == 1
    tick(15)
    assert rows(s4, "SELECT state FROM ticket_intake_drafts WHERE id = ?", d["id"])[0]["state"] == "expired"
    assert rows(s4, "SELECT phone FROM report_sticker_reports")[0]["phone"] is None
    tick(23)
    left = rows(s4, "SELECT details, last4, photo_path FROM report_sticker_reports")[0]
    assert left == {"details": None, "last4": None, "photo_path": None} and files(s4) == []
    tick(120)
    assert rows(s4, "SELECT COUNT(*) AS n FROM report_sticker_reports")[0]["n"] == 0


def test_the_file_sweep_keeps_a_waiting_photo(s4):
    from smplwise.services.tickets import store

    _item, code, c = world(s4)
    report(c, code, photo=jpeg())
    (rel,) = files(s4)
    with s4.db.connection(mode="read") as conn:
        assert store.folder_in_use(conn, rel.split("/")[0]) and rel in store.stored_paths(conn, rel.split("/")[0])


# ---------------------------------------------------------------- the manager's side

def test_who_may_manage_stickers(s4):
    on(s4)
    for user in ("tom", "vic", "nora"):
        assert make(s4, user=user).status_code == 403, user
        assert s4.c.get(ST, headers=s4.h(user)).status_code == 403, user
    item = make(s4).json()
    assert s4.c.post(f"{ST}/{item['id']}/replace", headers=s4.h("tom")).status_code == 403
    assert s4.c.post(f"{ST}/none/replace").status_code == 404
    assert item["url"].startswith(BASE_URL) and "/#s." in item["url"]


def test_bad_stickers_are_refused(s4):
    on(s4)
    assert make(s4, name=" ").status_code == 422 and make(s4, kind="rocket").status_code == 422
    assert make(s4, department_id="nope").status_code == 422 and make(s4, entity_id="light.nowhere").status_code == 422
    assert make(s4, code="mine").status_code == 422, "nobody chooses the code"


def test_the_codes_are_random_and_never_audited(s4):
    on(s4)
    codes = {code_of(make(s4, name=f"שער {i}", kind="gate").json()) for i in range(20)}
    assert len(codes) == 20 and all(links.parse_token(x) for x in codes)
    log = json.dumps(rows(s4, "SELECT * FROM audit_log"), ensure_ascii=False)
    assert "maintenance.sticker.create" in log and not any(x in log for x in codes)


def test_stickers_travel_in_the_backup_and_reports_do_not():
    from smplwise.services import backup, backup_left_out

    assert "report_stickers" in backup.PROJECT_TABLES
    assert "report_sticker_reports" not in backup.PROJECT_TABLES and "ticket_intake_drafts" not in backup.PROJECT_TABLES
    assert {"report_sticker_reports", "ticket_intake_drafts"} <= set(backup_left_out.LOST["tickets"]), "and somebody looks for them after a restore"


def test_a_new_computer_has_the_stickers_and_not_what_was_reported(s4, settings, tmp_path, monkeypatch):
    """The printed code works again once the modules and the switch are on; the reports are gone, and the backup said so. A department somebody made is not
    carried, so its sticker is dead there until a new one is printed, and the manager's list shows it."""
    from smplwise.services import backup

    item, code, c = world(s4)
    assert report(c, code).status_code == 200
    r = s4.c.post(f"{API}/tickets/admin/departments", json={"key": "yard", "name": "חצר"})
    assert r.status_code == 201, r.text
    made = make(s4, "שער", "כניסה", "gate", department_id=r.json()["id"]).json()
    assert card(c, code_of(made)).status_code == 200
    kept = s4.c.post(f"{API}/backups", json={}).json()
    assert "tickets" in kept["not_included"]
    archive = (backup.backups_dir(settings) / kept["name"]).read_bytes()

    new = build_s4(dataclasses.replace(settings, data_dir=tmp_path / "new"), monkeypatch)
    up = new.c.post(f"{API}/backups/upload", files={"file": ("copy.zip", archive, "application/zip")}).json()["name"]
    r = new.c.post(f"{API}/backups/{up}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert r.status_code == 200 and "tickets" in r.json()["not_included"], r.text
    c2, _app = new.public()
    assert card(c2, code).status_code == 404, "the switches are of the installation"
    assert new.c.patch(f"{API}/settings", json={"maintenance.enabled": "true"}).status_code == 200
    on(new)
    assert card(c2, code).status_code == 200
    assert card(c2, code_of(made)).status_code == 404
    listed = {x["id"]: x for x in new.c.get(ST).json()["items"]}
    assert (listed[item["id"]]["department_active"], listed[made["id"]]["department_active"]) == (True, False)
    assert listed[item["id"]]["reports_month"] == 0
    assert rows(new, "SELECT id FROM report_sticker_reports") == [] and rows(new, "SELECT id FROM ticket_intake_drafts") == []


def test_the_listener_restarts_with_the_routes(s4):
    _item, code, _c = world(s4)
    from fastapi.testclient import TestClient

    assert card(TestClient(RUNTIME.build_app(s4.db), client=("203.0.113.9", 5)), code).status_code == 200


def test_two_reports_at_once_make_one_draft(s4):
    """Both pages asked `check` before either sent: the server joins inside the write transaction."""
    from concurrent.futures import ThreadPoolExecutor

    on(s4)
    code = code_of(make(s4).json())
    digest = links.token_hash(code)
    now = dt.datetime.now(dt.timezone.utc)

    def send(i: int) -> None:
        with s4.db.connection() as conn:
            conn.execute("BEGIN IMMEDIATE") if not conn.in_transaction else None
            rs.submit(conn, digest, rs.Report("between", "join", str(i), None, "he", str(uuid.uuid4())), None, now)

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(send, range(4)))
    assert [d["report_count"] for d in drafts(s4)] == [4]


def test_the_migration_keeps_the_waiting_drafts(settings, tmp_path, monkeypatch):
    import shutil
    from dataclasses import replace

    from smplwise import db as dbmod

    real, older = dbmod.MIGRATIONS_DIR, tmp_path / "older"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 276:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(replace(settings, data_dir=tmp_path / "old").db_path)
    database.migrate()
    with database.connection() as conn:
        conn.execute("INSERT INTO ticket_intake_drafts(id, received_at, last_message_at, message_count, text, sender_key, flags, urgency_key) "
                     "VALUES ('d1', '2026-12-01T00:00:00Z', '2026-12-01T00:01:00Z', 2, 'שלום', 'k', '[\"safety\"]', 'urgent')")
        cols = ", ".join(r[1] for r in conn.execute("PRAGMA table_info(ticket_intake_drafts)"))
        before = [tuple(r) for r in conn.execute(f"SELECT {cols} FROM ticket_intake_drafts")]
    assert "sticker_id" not in cols
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    assert database.migrate()[:3] == [276, 277, 278]
    with database.connection(mode="read") as conn:
        assert [tuple(r) for r in conn.execute(f"SELECT {cols} FROM ticket_intake_drafts")] == before
        assert [tuple(r) for r in conn.execute("SELECT channel, report_count, sticker_id FROM ticket_intake_drafts")] == [("whatsapp", 1, None)]
        names = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'ticket_intake_drafts'")}
    assert {"idx_intake_open", "idx_intake_sender", "idx_intake_sticker"} <= names


# ---------------------------------------------------------------- the independent review (24.12): four findings

def alerts(s4) -> list[dict]:
    return rows(s4, "SELECT title, dedupe_key, state FROM notifications WHERE source = 'ticket.intake_new' ORDER BY rowid")


def fill(s4, code: str, n: int, problem: str = "noise", details: str = "", mode: str = "join") -> None:
    """`n` reports straight into the store: the windows of the public routes are not what these tests are about."""
    now = dt.datetime.now(dt.timezone.utc)
    for _ in range(n):
        with s4.db.connection() as conn:
            rs.submit(conn, links.token_hash(code), rs.Report(problem, mode, details, None, "he", str(uuid.uuid4())), None, now)


DANGER = ["יש אדם לכוד", "מישהו נלכד בפנים", "ילד תקוע במעלית", "someone is trapped inside", "Person STUCK in the lift", "there is smoke",
          "человек застрял", "в шахте дым", "شخص محاصر في المصعد", "يوجد حريق"]


@pytest.mark.parametrize("words", DANGER)
def test_words_of_danger_are_kept_and_alert_after_the_cap_in_every_language(s4, words):
    _item, code, c = world(s4)
    fill(s4, code, rs.REPORTS_WITH_TEXT, details="רועש")
    before = len(alerts(s4))
    fill(s4, code, 1, details="סתם מילים")
    assert len(alerts(s4)) == before
    assert report(c, code, "noise", details=words).status_code == 200
    d = one(s4, drafts(s4)[0]["id"]).json()
    texts = [r["details"] for r in d["reports"]]
    assert words in texts and "סתם מילים" not in texts, "only danger passes the cap on kept words"
    assert next(r for r in d["reports"] if r["details"] == words)["danger"] is True
    assert d["urgency"] == "urgent" and "safety" in d["flags"]
    new = alerts(s4)[before:]
    assert len(new) == 1 and "דחופה" in new[0]["title"] and words not in json.dumps(new, ensure_ascii=False)


def test_danger_alerts_again_on_a_draft_that_was_already_urgent_and_with_the_classifier_off(s4):
    on(s4, classifier="off")
    code = code_of(make(s4).json())
    fill(s4, code, 1, details="יש עשן")
    d = drafts(s4)[0]
    assert d["urgency"] == "urgent"
    n = len(alerts(s4))
    fill(s4, code, 6, details="יש אדם לכוד")
    assert len(alerts(s4)) == n, "the same phone: once in a quarter of an hour, not one per report"
    assert quarter(s4) == 1 and len(alerts(s4)) == n + 1, "and then it rings by itself"
    assert quarter(s4) == 0 and len(alerts(s4)) == n + 1
    fill(s4, code, 2, details="יש אדם לכוד")
    assert len(alerts(s4)) == n + 2, "a false danger does not silence a true one for good"
    assert sum(a["state"] != "resolved" for a in alerts(s4)) == 2, "the new draft and the last danger"
    d = one(s4, d["id"]).json()
    assert s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/reject", json={"revision": d["revision"], "reason": "spam"}).status_code == 200
    assert {a["state"] for a in alerts(s4)} == {"resolved"}


def test_which_words_are_danger_is_decided_in_one_place(s4):
    """The words themselves: tests/test_danger_words_2820.py. Here: the sticker's kind reaches them, and the installation's own words count too."""
    with s4.db.connection() as conn:
        assert rs._danger(conn, "elevator", "תקוע") and not rs._danger(conn, "gate", "השער תקוע")
        assert rs._danger(conn, "elevator", "המעלית לא עובדת, אש בפיר") and not rs._danger(conn, "elevator", "אסור לעשן")
        assert not rs._danger(conn, "gate", "fire door does not close") and not rs._danger(conn, "elevator", "")


def test_words_of_danger_come_first_in_the_note_of_the_request(s4):
    _item, code, _c = world(s4)
    fill(s4, code, rs.REPORTS_WITH_TEXT, details="מ" * rs.DETAILS_MAX)
    fill(s4, code, 1, details="יש אדם לכוד")
    d = drafts(s4)[0]
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]})
    assert r.status_code == 200, r.text
    notes = [x["body"] or "" for x in rows(s4, "SELECT body FROM ticket_events WHERE ticket_id = ? AND kind = 'note'", r.json()["ticket_id"])]
    assert any(n.startswith("יש אדם לכוד") for n in notes)


def test_open_drafts_of_anybody_never_block_a_new_danger(s4):
    _item, code, c = world(s4)
    fill(s4, code, rs.OPEN_PER_STICKER, "other", mode="separate")
    assert report(c, code, "door", ua="a").status_code == 200 and len(drafts(s4)) == rs.OPEN_PER_STICKER, "an ordinary report joins an open one"
    assert report(c, code, "between", ua="b").status_code == 200
    assert report(c, code, "door", details="יש אדם לכוד", ua="c").status_code == 200
    # the reserve is used up: a danger joins the draft of its problem instead of being refused, even as "separate"
    n = len(drafts(s4))
    assert report(c, code, "between", mode="separate", details="אדם לכוד", ua="d").status_code == 200
    assert len(drafts(s4)) == n == rs.OPEN_PER_STICKER + rs.DANGER_OPEN
    assert report(c, code, "no_come", ua="e").status_code == 200 and len(drafts(s4)) == n


def test_a_serious_problem_joins_any_draft_when_everything_is_full(s4):
    _item, code, c = world(s4)
    fill(s4, code, rs.OPEN_PER_STICKER, "other", mode="separate")
    fill(s4, code, rs.DANGER_OPEN, "other", details="יש אדם לכוד", mode="separate")
    n, before = len(drafts(s4)), len(alerts(s4))
    assert report(c, code, "between", ua="b", in_danger="yes").status_code == 200
    assert report(c, code, "other", details="אדם לכוד בפנים", ua="c").status_code == 200
    assert len(drafts(s4)) == n and len(alerts(s4)) == before + 1, "somebody else rings at once, also where he can only join"
    assert quarter(s4) == 1 and len(alerts(s4)) == before + 2, "and his next one rings when the quarter of an hour is over"
    d = next(one(s4, x["id"]).json() for x in drafts(s4) if x["report_count"] == 3)
    assert d["urgency"] == "urgent" and "safety" in d["flags"]
    assert [(r["problem"], r["details"], r["danger"]) for r in d["reports"][1:]] == [("between", "", True), ("other", "אדם לכוד בפנים", True)]
    r = s4.c.post(f"{API}/tickets/intake/drafts/{d['id']}/approve", json={"revision": d["revision"]})
    assert r.status_code == 200, r.text
    notes = json.dumps(rows(s4, "SELECT body FROM ticket_events WHERE ticket_id = ? AND kind = 'note'", r.json()["ticket_id"]), ensure_ascii=False)
    assert rs.WORDS_HE["between"] in notes and "אדם לכוד בפנים" in notes


def test_the_kept_words_of_danger_have_their_own_cap(s4, monkeypatch):
    monkeypatch.setattr(rs, "DANGER_TEXTS", 2)
    _item, code, _c = world(s4)
    fill(s4, code, rs.REPORTS_WITH_TEXT + 5, details="יש אדם לכוד")
    d = one(s4, drafts(s4)[0]["id"]).json()
    assert len(d["reports"]) == rs.REPORTS_WITH_TEXT + 2 and d["report_count"] == rs.REPORTS_WITH_TEXT + 5
    assert d["danger_more"] == 3, "the handler is told that words are missing"


def test_a_danger_rings_again_after_the_team_read_the_first_one(s4):
    _item, code, _c = world(s4)
    fill(s4, code, 1)
    fill(s4, code, 1, details="יש אדם לכוד")
    n = len(alerts(s4))
    for x in rows(s4, "SELECT id FROM notifications WHERE dedupe_key LIKE '%ticket-intake-danger:%'"):
        assert s4.c.post(f"{API}/notifications/{x['id']}/ack").status_code == 200
    with s4.db.connection() as conn:
        conn.execute("UPDATE report_sticker_reports SET at = ?", ("2026-01-01T00:00:00Z",))
    fill(s4, code, 1, details="יש אדם לכוד")
    assert len(alerts(s4)) == n, "the same phone waits for the quarter of an hour"
    assert quarter(s4) == 1
    assert len(alerts(s4)) == n + 1 and alerts(s4)[-1]["state"] == "open"


def test_the_joins_of_a_day_leave_room_for_danger(s4, monkeypatch):
    monkeypatch.setattr(rs, "JOINS_PER_STICKER_DAY", 3)
    _item, code, c = world(s4)
    fill(s4, code, 4)
    n = len(rows(s4, "SELECT id FROM report_sticker_reports"))
    assert report(c, code, "noise", details="רועש", ua="a").status_code == 200, "counted only"
    assert len(rows(s4, "SELECT id FROM report_sticker_reports")) == n and drafts(s4)[0]["report_count"] == n + 1
    assert report(c, code, "noise", details="יש אדם לכוד", ua="b").status_code == 200
    assert len(rows(s4, "SELECT id FROM report_sticker_reports")) == n + 1


def approve_all(s4) -> None:
    for x in drafts(s4):
        assert s4.c.post(f"{API}/tickets/intake/drafts/{x['id']}/approve", json={"revision": x["revision"]}).status_code == 200


def with_phones(s4, code: str, problem: str, first: int, n: int) -> None:
    for i in range(n):
        with s4.db.connection() as conn:
            rs.submit(conn, links.token_hash(code), rs.Report(problem, "join", "", f"97250000{first + i:04d}", "he", str(uuid.uuid4())), None,
                      dt.datetime.now(dt.timezone.utc))


def test_one_approval_writes_to_three_numbers_at_most(s4, monkeypatch):
    out = Outbox()
    monkeypatch.setattr(messaging.RUNTIME, "enqueue", out.enqueue)
    _item, code, _c = world(s4)
    with_phones(s4, code, "between", 100, 10)
    approve_all(s4)
    assert [x["test_target"] for x in out.sent] == [f"97250000{100 + i:04d}" for i in range(rs.REPLIES_PER_DRAFT)] and rs.REPLIES_PER_DRAFT == 3


def test_a_day_of_approvals_writes_to_a_limited_number_of_people(s4, monkeypatch):
    monkeypatch.setattr(rs, "REPLIES_PER_DAY", 4)
    _item, code, _c = world(s4)
    with_phones(s4, code, "between", 100, 3)
    with_phones(s4, code, "door", 200, 3)
    approve_all(s4)
    got = rows(s4, "SELECT idempotency_key FROM ticket_outbox WHERE purpose = 'intake_reply'")
    assert len(got) == 4 and all(x["idempotency_key"].startswith("sticker-approved:") for x in got)


def test_the_owner_may_write_to_every_reporter_at_any_hour_and_the_daily_cap_stays(s4, monkeypatch):
    assert s4.c.get(f"{API}/tickets/settings").json()["intake"]["sticker_reply_to"] == "first3"
    monkeypatch.setattr(rs, "REPLIES_PER_DAY", 30)
    _item, code, _c = world(s4)
    turn(s4, sticker_reply_to="all")
    log = rows(s4, "SELECT details_json FROM audit_log WHERE action = 'tickets.settings.update' ORDER BY rowid DESC LIMIT 1")[0]["details_json"]
    assert "intake.sticker_reply_to" in log and '"all"' in log
    with_phones(s4, code, "between", 100, rs.REPORTS_WITH_TEXT + 5)
    approve_all(s4)
    sql = "SELECT idempotency_key FROM ticket_outbox WHERE purpose = 'intake_reply'"
    got = rows(s4, sql)
    assert len(got) == rs.REPORTS_WITH_TEXT + 5 and not any(x["idempotency_key"].startswith(rs.hours.STICKER_REPLY) for x in got), "not held"
    turn(s4, sticker_reply_to="first3")
    with_phones(s4, code, "noise", 100, 2)
    approve_all(s4)
    assert rows(s4, sql) == got, "one message a day to a number, whatever the setting was"
    turn(s4, sticker_reply_to="all")
    with_phones(s4, code, "door", 200, 9)
    approve_all(s4)
    assert len(rows(s4, sql)) == 30


def test_only_who_configures_the_system_changes_who_is_written_to(s4):
    on(s4)
    rev = s4.c.get(f"{API}/tickets/settings").json()["revision"]
    body = {"revision": rev, "intake": {"sticker_reply_to": "all"}}
    assert s4.c.put(f"{API}/tickets/settings", json=body, headers=s4.h("tom")).status_code == 403
    assert s4.c.put(f"{API}/tickets/settings", json={"revision": rev, "intake": {"sticker_reply_to": "everybody"}}).status_code == 422
    assert s4.c.get(f"{API}/tickets/settings").json()["intake"]["sticker_reply_to"] == "first3"


def test_the_message_to_a_reporter_waits_for_the_send_hours():
    from tickets_msg_fakes import T0 as DAYTIME, make_env

    env = make_env()
    env.clock.t = DAYTIME + dt.timedelta(hours=12)  # 23:00 on the site
    late = {"channel": "whatsapp", "test_target": "15555550102", "template_id": "starter:intake_approved:he", "params": {"number": "7"}}
    mine = env.outbox.enqueue(purpose="intake_reply", now=env.clock.now(), idempotency_key="sticker-approved:d:k", **late)
    other = env.outbox.enqueue(purpose="intake_reply", now=env.clock.now(), idempotency_key="intake-approved:x", **late)
    env.drain(limit=5)
    assert (env.row(mine.id).state, env.row(mine.id).held_reason) == ("held", "send_hours")
    assert env.row(other.id).held_reason != "send_hours", "a person who wrote to us on WhatsApp is still answered at once"
    env.clock.t = DAYTIME + dt.timedelta(hours=21)  # 08:00
    env.drain()
    assert env.row(mine.id).state == "sent"


@pytest.mark.parametrize("how", ["replace", "off", "remove"])
def test_an_old_backup_never_revives_a_code_that_was_taken_out(s4, how):
    item, code, c = world(s4)
    second = make(s4, "שער", "כניסה", "gate").json()
    name = s4.c.post(f"{API}/backups", json={}).json()["name"]
    if how == "remove":
        assert s4.c.delete(f"{ST}/{item['id']}").status_code == 200
    else:
        r = s4.c.post(f"{ST}/{item['id']}/replace") if how == "replace" else s4.c.post(f"{ST}/{item['id']}/state", json={"on": False})
        assert r.status_code == 200, r.text
    now = rows(s4, "SELECT * FROM report_stickers WHERE id = ?", item["id"])
    r = s4.c.post(f"{API}/backups/{name}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert rows(s4, "SELECT * FROM report_stickers WHERE id = ?", item["id"]) == now
    assert card(c, code).status_code == 404
    if how == "replace":
        fresh = next(x for x in s4.c.get(ST).json()["items"] if x["id"] == item["id"])
        assert code_of(fresh) != code
    assert rows(s4, "SELECT COUNT(*) AS n FROM report_stickers WHERE id = ?", second["id"])[0]["n"] == 1


def test_a_sticker_made_after_the_backup_stays_and_a_lost_one_returns(s4):
    item, _code, _c = world(s4)
    name = s4.c.post(f"{API}/backups", json={}).json()["name"]
    later = make(s4, "שער", "כניסה", "gate").json()
    with s4.db.connection() as conn:
        conn.execute("DELETE FROM report_stickers WHERE id = ?", (item["id"],))
    r = s4.c.post(f"{API}/backups/{name}/restore", json={"mode": "replace", "scope": "project", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert {x["id"] for x in rows(s4, "SELECT id FROM report_stickers")} == {item["id"], later["id"]}
