"""TENANTS-MSG-2690 (docs/changes/TENANTS-MSG-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.3, 6, 7, 8.1, 8.2, 9 and 13
"Messages"; docs/security/TENANTS_RESIDENT_GATE.md T10, T18): messages to residents - the audience (a ready rule or the building
picture), the preview "who gets it and how", the second press, the delivery to the residents' app, to the building's notice boards and
(measured) to WhatsApp, the read receipts, the reminder to those who did not read, the withdrawal, and the resident's side (the feed
and "read") through the residents' gate.

Negative first: module off = the uniform 404; a building-scoped holder can neither preview nor send to another building nor see its
audience; an id of another building answers 404; the preview carries no phone number; a send without the preview's token, with a stale
token or without the second press is refused and sends nothing; WhatsApp only where the setting and the consent allow; a resident sees
only messages sent to his own cards; a withdrawn message leaves the app. Fakes only: the WhatsApp side is tests/tenants_wa_fake.py (no
real send anywhere), the residents' gate runs as an ASGI test client (tests/tenants_gate_world.py). Every name and number is invented."""
from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from tenants_gate_world import API, PHONE_A, PHONE_B, build_gate, crid

from smplwise.rbac import Principal
from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr

ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
MSG = f"{API}/tenants/messages"
PHONE_D = "050-000-0104"
PHONE_E = "050-000-0105"
KEY = "entry:01JFAKEENTRYM"
FAST = ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=100, per_day=600)


# ---------------------------------------------------------------- the world

@pytest.fixture()
def g(settings, monkeypatch):
    """The gate world (tests/tenants_gate_world.py) plus: Noam (A-5, no phone, owner), Ruth (A-9, consent yes, not paired), Eli's
    consent yes; one WhatsApp account mapped to the tickets use (the residents' uses fall back to it)."""
    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))
    world = build_gate(settings, monkeypatch)
    world.card("a5", "נועם לוי", None, role="owner")
    world.card("a9", "רות אבן", PHONE_D, wa_consent="yes")
    eli = world.card_now("אלי מזרחי")
    r = world.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"], "wa_consent": "yes"})
    assert r.status_code == 200, r.text
    map_whatsapp(world)
    return world


def map_whatsapp(g, pacing: ma.Pacing = FAST, uses: dict[str, str] | None = None) -> None:
    with g.db.connection() as conn:
        rev = mr.load_doc(conn).revision + 1
        mr.store_doc(conn, ma.MappingDoc(rev, (ma.Account(KEY, "discovered", label="משרד", pacing=pacing),), uses if uses is not None else {"tickets.messages": KEY}))


def cid(g, name: str) -> str:
    return g.cards[name]["id"]


def body(g, building: str = "building", **over) -> dict:
    out = {"building_id": g.ids[building], "audience": {"rule": "all"}, "title": "הפסקת מים מחר", "body": "בין 09:00 ל-12:00 לא יהיו מים.",
           "urgent": False, "board": False, "whatsapp": True}
    out.update(over)
    return out


def preview(g, headers: dict | None = None, expect: int = 200, **over) -> dict:
    r = g.c.post(f"{MSG}/preview", json=body(g, **over), headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def send(g, headers: dict | None = None, expect: int = 201, **over) -> dict:
    p = preview(g, headers=headers, **over)
    r = g.c.post(MSG, json={**body(g, **over), "token": p["token"], "confirm": True}, headers=headers or {})
    assert r.status_code == expect, r.text
    return r.json()


def recipients(g, message_id: str) -> dict[str, dict]:
    rows = g.rows("SELECT * FROM tenant_message_recipients WHERE message_id = ?", message_id)
    return {r["card_id"]: r for r in rows}


def feed(g, paired: dict) -> list[dict]:
    r = g.get(paired, "/api/messages")
    assert r.status_code == 200, r.text
    return r.json()["messages"]


def turn_notices_on(g) -> dict[str, str]:
    """The notice-board module on, three boards: one of building A, one of building B, one of the whole site (no building)."""
    from smplwise.services.notices import model as nmodel
    from smplwise.services.notices import store as nstore

    boards = {}
    with g.db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('notices.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
        for name, slug, building in (("לובי א", "lobby-a", g.ids["building"]), ("לובי ב", "lobby-b", g.ids["building_b"]), ("כללי", "site", None)):
            b, _token = nstore.create_board(conn, "test", name, slug, nmodel.default_display())
            conn.execute("UPDATE notice_boards SET building_id = ? WHERE id = ?", (building, b["id"]))
            boards[slug] = b["id"]
    return boards


# ---------------------------------------------------------------- the migration and the module switch

def test_migration_0252_tables_and_columns(g):
    sql = (PKG / "migrations" / "0252_tenants_messages.sql").read_text(encoding="utf-8")
    assert "CREATE TABLE IF NOT EXISTS tenant_messages" in sql and "CREATE TABLE IF NOT EXISTS tenant_message_recipients" in sql
    assert "CREATE TABLE IF NOT EXISTS tenant_message_templates" in sql
    with g.db.connection(mode="read") as conn:
        cols = {r[1] for r in conn.execute("PRAGMA table_info(tenant_message_recipients)")}
    assert {"message_id", "card_id", "unit_id", "building_id", "reach", "reason", "app_seen_at", "read_at", "wa_state", "reminders"} <= cols
    assert not ({"phone", "phone_key", "text", "body", "number"} & cols)  # a recipient row never holds a number or a text


def test_module_off_is_the_uniform_404(g):
    p = preview(g)
    with g.db.connection() as conn:
        conn.execute("UPDATE settings SET value = 'false' WHERE key = 'tenants.enabled'")
    for method, path, payload in (("POST", f"{MSG}/preview", body(g)), ("POST", MSG, {**body(g), "token": p["token"], "confirm": True}),
                                  ("GET", MSG, None), ("GET", f"{MSG}/compose?building_id={g.ids['building']}", None),
                                  ("GET", f"{MSG}/templates", None)):
        r = g.c.request(method, path, json=payload)
        assert r.status_code == 404, (path, r.text)
        assert r.json()["code"] == "not_found"


# ---------------------------------------------------------------- the audience and the preview

def test_preview_counts_channels_and_who_will_not_get_it(g):
    g.pair(PHONE_A)  # Dana has the app
    p = preview(g)
    assert p["people"] == 4 and p["units"] == 2  # Dana, Noam (A-5), Eli, Ruth (A-9) - never Bina of building B
    assert p["in_app"] == 1  # Dana
    assert p["by_whatsapp"] == 2  # Eli and Ruth: no app, consent yes
    assert p["on_board"] == 0
    reasons = {r["reason"]: r for r in p["not_reached"]}
    assert set(reasons) == {"no_phone"} and reasons["no_phone"]["n"] == 1
    assert [x["name"] for x in reasons["no_phone"]["people"]] == ["נועם לוי"]
    assert p["whatsapp"]["count"] == 2 and p["whatsapp"]["mapped"] is True and isinstance(p["whatsapp"]["minutes"], int)
    assert p["confirm_needed"] is True and p["token"]


def phone_traces(phone: str) -> list[str]:
    """What a number could leave behind in an answer: its international digits, its local digits, its masked form's tail."""
    local = re.sub(r"\D", "", phone)
    return ["972" + local[1:], local, local[-7:], "•" * 6]


def keys_of(obj) -> set[str]:
    if isinstance(obj, dict):
        return set(obj) | {k for v in obj.values() for k in keys_of(v)}
    if isinstance(obj, list):
        return {k for v in obj for k in keys_of(v)}
    return set()


def test_preview_has_no_phone_number(g):
    g.pair(PHONE_A)
    p = preview(g)
    text = json.dumps(p, ensure_ascii=False)
    for phone in (PHONE_A, PHONE_B, PHONE_D):
        assert not any(t in text for t in phone_traces(phone)), phone
    assert not [k for k in keys_of(p) if "phone" in k or "number" in k]  # no number field at all, masked or not


def test_ready_rules_and_the_building_picture(g):
    owners = preview(g, audience={"rule": "owners"})
    assert owners["people"] == 1  # Noam is the only owner
    floor3 = preview(g, audience={"rule": "all", "floors": [g.ids["floor3"]]})
    assert floor3["people"] == 2 and floor3["units"] == 1  # Eli and Ruth
    unit5 = preview(g, audience={"rule": "all", "units": [g.ids["a5"]]})
    assert unit5["people"] == 2  # Dana and Noam
    g.pair(PHONE_A)
    without_app = preview(g, audience={"rule": "without_app"})
    assert without_app["people"] == 3 and without_app["in_app"] == 0
    roles = preview(g, audience={"rule": "all", "roles": ["owner", "tenant"]})
    assert roles["people"] == 4
    r = g.c.post(f"{MSG}/preview", json=body(g, audience={"rule": "nobody-knows"}))
    assert r.status_code == 422


def test_an_id_of_another_building_is_not_found(g):
    assert preview(g, audience={"rule": "all", "units": [g.ids["a5"]]})["people"] == 2  # the route answers for its own building
    for audience in ({"rule": "all", "units": [g.ids["b1"]]}, {"rule": "all", "floors": [g.ids["floor_b1"]]}):
        r = g.c.post(f"{MSG}/preview", json=body(g, audience=audience))
        assert r.status_code == 404, r.text


# ---------------------------------------------------------------- permissions and scope

def test_a_building_scoped_holder_cannot_send_to_or_see_another_building(g):
    h = g.bind("moshe", "tenants_manager", "building", g.ids["building_b"])
    assert g.c.post(f"{MSG}/preview", json=body(g), headers=h).status_code == 404  # building A: not even its audience
    sent = send(g)  # joni sends to building A
    assert g.c.get(f"{MSG}/{sent['message']['id']}", headers=h).status_code == 404
    assert [m["id"] for m in g.c.get(MSG, headers=h).json()["messages"]] == []
    own = preview(g, headers=h, building="building_b")
    assert own["people"] == 1  # Bina


def test_send_needs_the_permission_and_urgent_its_own(g):
    h = g.bind("dov", "viewer", "building", g.ids["building"])
    r = g.c.post(f"{MSG}/preview", json=body(g), headers=h)
    assert r.status_code == 404  # no tenants.* at all: the building is not his to see
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    assert preview(g, headers=h)["people"] == 4  # the committee may send while `committee.messages` is on
    r = g.c.post(f"{MSG}/preview", json=body(g, urgent=True), headers=h)
    assert r.status_code == 403  # urgent: the management only (setting `messages.urgent_by`)
    g.put_settings(values={"messages.urgent_by": "management_and_committee"})
    assert preview(g, headers=h, urgent=True)["people"] == 4
    g.put_settings(buildings={g.ids["building"]: {"committee.messages": False}})
    assert g.c.post(f"{MSG}/preview", json=body(g), headers=h).status_code == 404  # taken away from the committee


# ---------------------------------------------------------------- the send: preview equals what is sent, the second press

def test_the_send_equals_the_preview_and_recipients_are_fixed(g):
    g.pair(PHONE_A)
    out = send(g)
    m = out["message"]
    rows = recipients(g, m["id"])
    assert set(rows) == {cid(g, n) for n in ("דנה לוי", "נועם לוי", "אלי מזרחי", "רות אבן")}
    assert (m["people"], m["in_app"], m["by_whatsapp"]) == (out["preview"]["people"], out["preview"]["in_app"], out["preview"]["by_whatsapp"])
    assert rows[cid(g, "דנה לוי")]["reach"] == "app"
    assert rows[cid(g, "אלי מזרחי")]["reach"] == "whatsapp"
    assert rows[cid(g, "נועם לוי")]["reach"] == "none" and rows[cid(g, "נועם לוי")]["reason"] == "no_phone"
    # a card added after the send is not a recipient; a card moved away keeps what it received
    g.card("a5", "חדשה בבניין", PHONE_E)
    dana = g.card_now("דנה לוי")
    assert g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["b1"]}).status_code == 200
    assert set(recipients(g, m["id"])) == set(rows)
    detail = g.c.get(f"{MSG}/{m['id']}").json()["message"]
    assert detail["people"] == 4


def test_a_stale_preview_or_a_missing_second_press_sends_nothing(g):
    p = preview(g)
    g.card("a9", "מאוחר יותר", PHONE_E)  # the audience changed after the preview
    r = g.c.post(MSG, json={**body(g), "token": p["token"], "confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "tenants_preview_changed"
    assert r.json()["details"]["preview"]["people"] == 5
    fresh = preview(g)
    r = g.c.post(MSG, json={**body(g), "token": fresh["token"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_confirm_needed"
    r = g.c.post(MSG, json={**body(g), "title": "כותרת אחרת", "token": fresh["token"], "confirm": True})
    assert r.status_code == 409 and r.json()["code"] == "tenants_preview_changed"  # the token is for that exact text
    assert g.rows("SELECT id FROM tenant_messages") == [] and g.wa.messages == []


def test_confirm_setting_lets_a_small_audience_go_at_the_first_press(g):
    g.put_settings(values={"messages.confirm_over": 3})
    p = preview(g, audience={"rule": "all", "units": [g.ids["a5"]]})
    assert p["people"] == 2 and p["confirm_needed"] is False
    r = g.c.post(MSG, json={**body(g, audience={"rule": "all", "units": [g.ids["a5"]]}), "token": p["token"]})
    assert r.status_code == 201, r.text


# ---------------------------------------------------------------- delivery to the app (the residents' gate)

def test_the_message_reaches_the_app_of_its_audience_and_nobody_else(g):
    dana = g.pair(PHONE_A)
    eli = g.pair(PHONE_B)
    bina = g.pair("050-000-0103", building="building_b")
    for p in (dana, eli, bina):
        g.session(p)
    m = send(g, audience={"rule": "all", "floors": [g.ids["floor2"]]})["message"]  # floor 2 of building A: Dana and Noam
    assert [x["id"] for x in feed(g, dana)] == [m["id"]]
    assert feed(g, eli) == [] and feed(g, bina) == []
    item = feed(g, dana)[0]
    assert item["title"] == "הפסקת מים מחר" and item["read"] is False and item["urgent"] is False
    assert recipients(g, m["id"])[cid(g, "דנה לוי")]["app_seen_at"]  # delivered on the first fetch
    r = g.post(eli, f"/api/messages/{m['id']}/read", {"client_request_id": crid()})
    assert r.status_code == 404  # not his: the same answer as an id that does not exist
    r = g.post(bina, "/api/messages/0123456789abcdef/read", {"client_request_id": crid()})
    assert r.status_code == 404


def test_read_mark_is_idempotent_and_writes_a_content_free_activity_row(g):
    dana = g.pair(PHONE_A)
    g.session(dana)
    m = send(g)["message"]
    rid = crid()
    r1 = g.post(dana, f"/api/messages/{m['id']}/read", {"client_request_id": rid})
    assert r1.status_code == 200, r1.text
    r2 = g.post(dana, f"/api/messages/{m['id']}/read", {"client_request_id": rid})
    assert r2.status_code == 200 and r2.headers.get("x-idempotent-replay") == "1"
    assert feed(g, dana)[0]["read"] is True
    assert recipients(g, m["id"])[cid(g, "דנה לוי")]["read_at"]
    rows = g.rows("SELECT action, detail_json, actor_kind FROM tenant_activity WHERE card_id = ? AND action LIKE 'message.%'", cid(g, "דנה לוי"))
    assert {r["action"] for r in rows} >= {"message.delivered", "message.read"}
    for r in rows:
        assert "הפסקת" not in r["detail_json"] and not any(t in r["detail_json"] for t in phone_traces(PHONE_A))


def test_gate_routes_are_in_the_closed_table(g):
    table = g.app.gate_family.route_table()
    assert ("GET", "/r/api/messages", "read") in table
    assert ("POST", "/r/api/messages/{message_id}/read", "write") in table
    assert "messages" in g.app.gate_family.features


# ---------------------------------------------------------------- WhatsApp: setting, consent, share

def test_whatsapp_only_where_setting_and_consent_allow(g):
    g.pair(PHONE_A)  # Dana: app; consent unknown
    m = send(g)["message"]
    to = {x.card_id for x in g.wa.messages}
    assert to == {cid(g, "אלי מזרחי"), cid(g, "רות אבן")}  # no app + consent yes
    assert all(x.urgent is False for x in g.wa.messages)
    rows = recipients(g, m["id"])
    assert rows[cid(g, "אלי מזרחי")]["wa_state"] == "sent"  # the outcome reached the recipient row
    assert {x.handle.ref for x in g.wa.messages} == {rows[cid(g, "אלי מזרחי")]["id"], rows[cid(g, "רות אבן")]["id"]}


def test_whatsapp_setting_never_always_and_the_message_switch(g):
    g.pair(PHONE_D)  # Ruth has the app now (consent yes)
    g.put_settings(values={"messages.whatsapp": "never"})
    p = preview(g)
    assert p["by_whatsapp"] == 0 and {r["reason"] for r in p["not_reached"]} >= {"whatsapp_off"}
    g.put_settings(values={"messages.whatsapp": "always"})
    assert preview(g)["by_whatsapp"] == 2  # Eli and Ruth (with the app too)
    assert preview(g, whatsapp=False)["by_whatsapp"] == 0
    g.put_settings(values={"messages.whatsapp": "unpaired_or_urgent"})
    assert preview(g)["by_whatsapp"] == 1  # Eli only
    send(g, urgent=True)
    assert {x.card_id for x in g.wa.messages} == {cid(g, "אלי מזרחי"), cid(g, "רות אבן")}  # urgent: everybody with consent
    assert all(x.urgent for x in g.wa.messages)


def test_no_consent_and_no_mapped_number_are_named(g):
    eli = g.card_now("אלי מזרחי")
    g.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"], "wa_consent": "no"})
    reasons = {r["reason"]: r["n"] for r in preview(g)["not_reached"]}
    assert reasons.get("no_consent") == 2  # Dana (unknown) and Eli (no)
    map_whatsapp(g, uses={})
    p = preview(g)
    assert p["by_whatsapp"] == 0 and p["whatsapp"]["mapped"] is False
    assert {r["reason"]: r["n"] for r in p["not_reached"]}.get("whatsapp_unavailable") == 1  # Ruth would have had it


def test_the_estimate_follows_the_share(g):
    map_whatsapp(g, pacing=ma.Pacing(min_gap_s=0, jitter_s=0, per_hour=4, per_day=600))  # share 50 %: 2 an hour
    g.put_settings(values={"pairing.phones_per_unit": 20})
    for i in range(4):
        g.card("a9", f"דייר {i}", f"050-000-02{i:02d}", wa_consent="yes")
    p = preview(g)
    assert p["whatsapp"]["count"] == 6 and p["whatsapp"]["share_pct"] == 50
    assert p["whatsapp"]["minutes"] >= 120  # 6 messages at 2 an hour
    assert preview(g, urgent=True)["whatsapp"]["minutes"] < p["whatsapp"]["minutes"]  # urgent: outside the share


# ---------------------------------------------------------------- the notice board

def test_board_item_on_that_buildings_boards_only(g):
    boards = turn_notices_on(g)
    p = preview(g, board=True)
    assert p["on_board"] == 1 and [b["id"] for b in p["boards"]] == [boards["lobby-a"]]
    m = send(g, board=True)["message"]
    row = g.rows("SELECT notice_id FROM tenant_messages WHERE id = ?", m["id"])[0]
    on = g.rows("SELECT board_id FROM notice_board_items WHERE notice_id = ?", row["notice_id"])
    assert [r["board_id"] for r in on] == [boards["lobby-a"]]
    notice = g.rows("SELECT status, audience_json FROM notices WHERE id = ?", row["notice_id"])[0]
    assert notice["status"] == "published" and json.loads(notice["audience_json"]) == {}  # the boards only, nobody's notice list


def test_board_off_when_the_notice_board_module_is_off(g):
    p = preview(g, board=True)
    assert p["on_board"] == 0 and p["boards"] == []


# ---------------------------------------------------------------- withdraw, receipts, reminder

def test_a_withdrawn_message_leaves_the_app_and_the_board(g, monkeypatch):
    boards = turn_notices_on(g)
    dana = g.pair(PHONE_A)
    g.session(dana)
    g.wa.hold = True
    m = send(g, board=True)["message"]
    assert [x["id"] for x in feed(g, dana)] == [m["id"]]
    r = g.c.post(f"{MSG}/{m['id']}/withdraw", json={"revision": m["revision"]})
    assert r.status_code == 200, r.text
    assert r.json()["message"]["state"] == "withdrawn"
    assert feed(g, dana) == []
    assert g.post(dana, f"/api/messages/{m['id']}/read", {"client_request_id": crid()}).status_code == 404
    notice_id = g.rows("SELECT notice_id FROM tenant_messages WHERE id = ?", m["id"])[0]["notice_id"]
    assert g.rows("SELECT status FROM notices WHERE id = ?", notice_id)[0]["status"] == "archived"
    assert all(x.handle.cancelled for x in g.wa.messages)  # queued WhatsApp messages are withdrawn
    assert boards  # the boards existed
    r = g.c.post(f"{MSG}/{m['id']}/withdraw", json={"revision": m["revision"]})
    assert r.status_code == 409


def test_read_receipts_follow_the_setting(g):
    dana = g.pair(PHONE_A)
    g.session(dana)
    m = send(g)["message"]
    g.post(dana, f"/api/messages/{m['id']}/read", {"client_request_id": crid()})
    full = g.c.get(f"{MSG}/{m['id']}").json()
    assert full["receipts"] == "names" and full["message"]["read"] == 1
    assert {r["name"]: bool(r["read_at"]) for r in full["recipients"]}["דנה לוי"] is True
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    com = g.c.get(f"{MSG}/{m['id']}", headers=h).json()
    assert com["receipts"] == "counts" and com["message"]["read"] == 1 and com["recipients"] == []
    g.put_settings(values={"messages.receipts": "counts_all"})
    assert g.c.get(f"{MSG}/{m['id']}").json()["recipients"] == []
    g.put_settings(values={"messages.receipts": "none"})
    none = g.c.get(f"{MSG}/{m['id']}").json()
    assert none["receipts"] == "none" and none["message"]["read"] is None
    r = g.c.post(f"{MSG}/{m['id']}/remind/preview", json={})
    assert r.status_code == 409 and r.json()["code"] == "tenants_receipts_off"


def test_a_reminder_goes_to_those_who_did_not_read(g):
    dana = g.pair(PHONE_A)
    ruth = g.pair(PHONE_D)  # Ruth has the app (consent yes): app only under the default setting
    for p in (dana, ruth):
        g.session(p)
    m = send(g)["message"]
    assert {x.card_id for x in g.wa.messages} == {cid(g, "אלי מזרחי")}
    g.post(dana, f"/api/messages/{m['id']}/read", {"client_request_id": crid()})
    rp = g.c.post(f"{MSG}/{m['id']}/remind/preview", json={})
    assert rp.status_code == 200, rp.text
    rp = rp.json()
    assert rp["unread"] == 3 and rp["in_app"] == 1 and rp["by_whatsapp"] == 1  # Noam, Eli, Ruth; Ruth in the app, Eli by WhatsApp
    before = len(g.wa.messages)
    r = g.c.post(f"{MSG}/{m['id']}/remind", json={"revision": m["revision"], "token": rp["token"]})
    assert r.status_code == 200, r.text
    new = g.wa.messages[before:]
    assert [x.card_id for x in new] == [cid(g, "אלי מזרחי")] and new[0].text.startswith("תזכורת")
    assert next(x for x in feed(g, ruth) if x["id"] == m["id"])["reminded_at"]
    assert next(x for x in feed(g, dana) if x["id"] == m["id"])["reminded_at"] is None  # Dana read it
    r = g.c.post(f"{MSG}/{m['id']}/remind", json={"revision": r.json()["message"]["revision"], "token": rp["token"]})
    assert r.status_code == 409  # a reminder token is for one reminder: the count of reminders is part of it


# ---------------------------------------------------------------- list, templates, the resident file part, audit

def test_list_and_audit_are_content_free(g):
    send(g)
    lst = g.c.get(MSG).json()
    assert lst["total"] == 1 and lst["messages"][0]["title"] == "הפסקת מים מחר"
    rows = g.rows("SELECT action, details_json FROM audit_log WHERE action LIKE 'tenants.message%'")
    assert rows and all("הפסקת" not in (r["details_json"] or "") for r in rows)


def test_templates_list_and_create(g):
    r = g.c.post(f"{MSG}/templates", json={"label": "הפסקת מים", "title": "הפסקת מים", "body": "פרטים בהמשך", "urgent": False})
    assert r.status_code == 201, r.text
    assert [t["label"] for t in g.c.get(f"{MSG}/templates").json()["templates"]] == ["הפסקת מים"]
    h = g.bind("rina", "tenants_committee", "building", g.ids["building"])
    assert g.c.post(f"{MSG}/templates", json={"label": "x", "title": "x", "body": "", "urgent": False}, headers=h).status_code == 403


def test_the_resident_file_part_is_registered(g):
    from smplwise.services.tenants import access, registry

    send(g)
    g.bind("moshe", "tenants_manager", "building", g.ids["building_b"])
    part = next(p for p in registry.file_parts() if p.id == "messages")
    with g.db.connection(mode="read") as conn:
        v = access.Viewer(conn, Principal("dev-joni", "joni", "joni", "dev"))
        assert part.count(conn, v, cid(g, "דנה לוי")) == 1
        rows, nxt = part.page(conn, v, cid(g, "דנה לוי"), None, 10)
        assert len(rows) == 1 and nxt is None and rows[0]["title"] == "הפסקת מים מחר"
        other = access.Viewer(conn, Principal("dev-moshe", "moshe", "moshe", "dev"))
        assert part.count(conn, other, cid(g, "דנה לוי")) == 0  # a card of another building: nothing
