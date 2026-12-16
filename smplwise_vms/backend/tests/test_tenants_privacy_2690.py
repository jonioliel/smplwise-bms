"""TENANTS-PRIVACY-2690 (docs/changes/TENANTS-PRIVACY-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9 and 9,
docs/security/TENANTS_RESIDENT_GATE.md sections 10, 11 and T19): the WhatsApp consent question, the opt-out, the retention pass, the
purge of a resident who left, "everything about me" and erasure, and what a backup carries.

Attacks first: one resident asks for another's data; an opt-out word from another number; consent through an inbound message (refused);
an export that would carry a column outside the allow-list; a restore that would revive a pairing. Then the rules: every table of the
module has a retention rule and every column an export decision (a new table or column without one is red); the pass deletes exactly
what is due under a fake clock; a former resident is purged after the period and old rows read "former resident".

Every name, number and address here is invented (the 050-000-0xxx block and example.test hosts)."""
from __future__ import annotations

import datetime as dt
import json
import re
import sqlite3
from pathlib import Path

import pytest
from conftest import as_user
from tenants_gate_world import API, PHONE_A, PHONE_B, PHONE_C, UNKNOWN, build_gate, crid, set_switch

from smplwise.db import new_id

PKG = Path(__file__).resolve().parents[1] / "smplwise"
UTC = dt.timezone.utc
NOW = dt.datetime(2027, 6, 15, 12, 0, 0, tzinfo=UTC)


def iso(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


@pytest.fixture()
def g(settings, monkeypatch):
    from smplwise.services.tenants import privacy, retention

    world = build_gate(settings, monkeypatch)
    yield world
    privacy.INBOUND.reset()
    retention.EVERY.reset()


def rows(g, sql: str, *args) -> list[dict]:
    return g.rows(sql, *args)


def card_row(g, name: str) -> dict:
    return rows(g, "SELECT * FROM tenant_cards WHERE id = ?", g.cards[name]["id"])[0]


def signed_in(g, phone: str = PHONE_A, kind: str = "browser") -> dict:
    p = g.pair(phone, kind=kind)
    g.session(p)
    return p


def ha_text(phone_digits: str, text: str, *, group: bool = False) -> dict:
    sender = f"{phone_digits}@g.us" if group else phone_digits
    return {"type": "event", "event": {"event_type": "whatsapp_message_received",
                                       "data": {"sender_number": sender, "content": text, "type": "chat",
                                                "timestamp": int(dt.datetime.now(UTC).timestamp())}}}


DANA, ELI, BINA = "דנה לוי", "אלי מזרחי", "בינה כץ"
DIGITS_A, DIGITS_B, DIGITS_C = "972500000101", "972500000102", "972500000103"


# ================================================================ the migration and the module's tables

def test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous():
    names = sorted(p.name for p in (PKG / "migrations").glob("*.sql"))
    nums = [int(n[:4]) for n in names]
    assert nums == list(range(nums[0], nums[0] + len(nums))), "the migrations are numbered without a gap"
    assert names[-1] == "0249_tenants_privacy.sql"
    text = (PKG / "migrations" / names[-1]).read_text(encoding="utf-8")
    statements = [s.strip() for s in re.sub(r"--[^\n]*", "", text).split(";") if s.strip()]
    assert statements and all(re.match(r"CREATE (UNIQUE )?(TABLE|INDEX) IF NOT EXISTS", s) for s in statements), "additive only"


def test_every_table_of_the_module_has_a_retention_rule(g):
    """A new table without a rule is red: the pass would never delete what it holds."""
    from smplwise.services.tenants import retention

    tables = {r["name"] for r in rows(g, "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tenant\\_%' ESCAPE '\\'")}
    assert "tenant_privacy_requests" in tables
    assert tables - set(retention.RULES) == set(), "a table of the module without a retention rule"
    assert set(retention.RULES) - tables == set(), "a retention rule for a table that does not exist"
    for table, rule in retention.RULES.items():
        assert rule.kind in retention.RULE_KINDS, table
        assert rule.why and len(rule.why) > 10, table


def test_every_column_of_every_table_has_an_export_decision(g):
    """A new column (or table) without a decision is red: it is either on the copy's allow-list or excluded with its reason."""
    from smplwise.services.tenants import gate_privacy_data as pd

    with g.db.connection(mode="read") as conn:
        tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tenant\\_%' ESCAPE '\\'")]
        for t in tables:
            cols = {r[1] for r in conn.execute(f"PRAGMA table_info({t})")}
            if t in pd.NOT_ABOUT_A_PERSON:
                assert t not in pd.EXPORT_COLUMNS, t
                continue
            assert t in pd.EXPORT_COLUMNS, f"{t}: no export decision"
            shown, hidden = set(pd.EXPORT_COLUMNS[t]), set(pd.EXCLUDED_COLUMNS.get(t, ()))
            assert not shown & hidden, t
            assert cols == shown | hidden, f"{t}: undecided {sorted(cols - shown - hidden)}, stale {sorted((shown | hidden) - cols)}"
    for t, cols in pd.EXPORT_COLUMNS.items():
        assert not set(cols) & pd.NEVER_IN_A_COPY, t  # never a hash, a key, a credential or the management's internal note


def test_every_table_of_the_module_has_a_backup_decision(g):
    from smplwise.services.tenants import backup_lists

    tables = {r["name"] for r in rows(g, "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'tenant\\_%' ESCAPE '\\'")}
    decided = set(backup_lists.PROJECT) | set(backup_lists.NEVER) | {"tenant_activity_retention"}
    assert tables - decided == set()
    assert "tenant_privacy_requests" in backup_lists.PROJECT


# ================================================================ consent

def test_the_consent_question_is_asked_once_and_stored_with_its_time_way_and_notice(g):
    from smplwise.services.tenants import gate_privacy_data as pd

    p = signed_in(g)
    me = g.get(p, "/api/me").json()
    assert me["consent"] == {"asked": True, "answer": None} and me["consent_editable"] is True
    r = g.post(p, "/api/consent", {"answer": "yes", "client_request_id": crid()})
    assert r.status_code == 200, r.text
    c = card_row(g, DANA)
    assert (c["wa_consent"], c["wa_consent_via"], c["wa_consent_notice"]) == ("yes", "app", pd.NOTICE_VERSION)
    assert c["wa_consent_at"] and re.match(r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$", c["wa_consent_at"])
    assert g.get(p, "/api/me").json()["consent"] == {"asked": False, "answer": "yes"}
    # a second phone of the same number is not asked again
    q = signed_in(g)
    assert g.get(q, "/api/me").json()["consent"]["asked"] is False
    acts = rows(g, "SELECT detail_json FROM tenant_activity WHERE card_id = ? AND action = 'consent.changed'", c["id"])
    assert [json.loads(a["detail_json"]) for a in acts] == [{"from": "unknown", "to": "yes", "via": "app", "notice": pd.NOTICE_VERSION}]
    # withdrawn from the app: the notice the person saw stays recorded with the answer
    assert g.post(p, "/api/consent", {"answer": "no", "client_request_id": crid()}).status_code == 200
    c = card_row(g, DANA)
    assert (c["wa_consent"], c["wa_consent_via"], c["wa_consent_notice"]) == ("no", "app", pd.NOTICE_VERSION)


def test_an_inbound_message_can_only_withdraw_and_only_for_its_own_number(g):
    """Attacks: consent through an inbound message is refused; an opt-out word from another number changes nothing of this one."""
    from smplwise.services.tenants import privacy

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id IN (?, ?)", (g.cards[DANA]["id"], g.cards[BINA]["id"]))
    for text in ("כן", "מאשר", "START", "yes", "הסר בבקשה מחר"):
        assert privacy.on_ha_event(g.db, ha_text(DIGITS_B, text)) is False  # not the opt-out word: never queued
    assert privacy.on_ha_event(g.db, ha_text("972500000999", "הסר")) is True  # an unknown number: queued, changes nothing
    assert privacy.on_ha_event(g.db, ha_text(DIGITS_C, "הסר", group=True)) is False  # a group: no sender number
    assert privacy.on_ha_event(g.db, ha_text(DIGITS_A, "  STOP. ")) is True
    privacy.INBOUND.drain()
    got = {r["name"]: (r["wa_consent"], r["wa_consent_via"]) for r in rows(g, "SELECT name, wa_consent, wa_consent_via FROM tenant_cards")}
    assert got == {DANA: ("no", "inbound"), ELI: ("unknown", None), BINA: ("yes", None)}
    # the inbound path has no way to say yes, in the hook or in the worker
    src = (PKG / "services" / "tenants" / "privacy.py").read_text(encoding="utf-8")
    assert "'yes'" not in src.split("# ---------------------------------------------------------------- inbound opt-out")[1].split("# ----")[0]
    # nothing was logged or audited with the number or the text
    audit = json.dumps(rows(g, "SELECT * FROM audit_log WHERE action LIKE 'tenants.%'"), ensure_ascii=False)
    assert DIGITS_A not in audit and "STOP" not in audit


def test_the_inbound_hook_is_silent_while_the_module_is_off(g):
    from smplwise.services.tenants import privacy

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (g.cards[DANA]["id"],))
    set_switch(g.db, "tenants.enabled", False)
    privacy.on_ha_event(g.db, ha_text(DIGITS_A, "הסר"))
    privacy.INBOUND.drain()
    assert card_row(g, DANA)["wa_consent"] == "yes"


def test_home_assistant_subscribes_the_whatsapp_events_while_the_module_is_on(g):
    """The events reach the hook while Tenant Relations is on, also with the tickets module off; ha_sync hands them over."""
    from smplwise.services import ha_sync

    assert ha_sync.inbound_wanted(g.db) is True
    set_switch(g.db, "tenants.enabled", False)
    assert ha_sync.inbound_wanted(g.db) is False
    src = (PKG / "services" / "ha_sync.py").read_text(encoding="utf-8")
    assert "tenants_privacy.on_ha_event(db, msg)" in src


# ================================================================ "everything about me" (a copy)

def _seed_person_data(g) -> dict:
    """Messages, an inquiry with a reply, a payment row and a report, a link send - for Dana (A-5) and Eli (A-9)."""
    ids = {}
    with g.db.connection() as conn:
        now = iso(dt.datetime.now(UTC))
        for who in (DANA, ELI):
            c = g.cards[who]
            mid, rid, qid = new_id(), new_id(), new_id()
            conn.execute("INSERT INTO tenant_messages(id, building_id, title, body, created_at, sent_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                         (mid, g.ids["building"], f"הודעה ל{who}", f"גוף ההודעה של {who}", now, now, now))
            conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach, read_at) "
                         "VALUES (?, ?, ?, ?, ?, 'app', ?)", (rid, mid, c["id"], c["unit_id"], g.ids["building"], now))
            conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, created_at, updated_at, "
                         "last_resident_at) VALUES (?, ?, ?, ?, 'management', ?, ?, ?, ?)",
                         (qid, c["id"], c["unit_id"], g.ids["building"], f"נזילה אצל {who}", now, now, now))
            conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, author_ref, author_name, body, created_at) "
                         "VALUES (?, ?, 'resident', 'dev', '', ?, ?)", (new_id(), qid, f"טקסט הפנייה של {who}", now))
            conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, author_ref, author_name, body, created_at) "
                         "VALUES (?, ?, 'user', 'u-1', 'מנהלת הבניין', 'נטפל מחר', ?)", (new_id(), qid, now))
            conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                         "VALUES (?, 'b1', ?, ?, 'whatsapp', 'sent', 'u-1', ?)", (new_id(), c["id"], g.ids["building"], now))
            ids[who] = {"message": mid, "inquiry": qid}
        cid = new_id()
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                     "VALUES (?, ?, 'ועד בית', 25000, '2027-01-10', 'once', ?, ?)", (cid, g.ids["building"], now, now))
        for who in (DANA, ELI):
            cu = new_id()
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, reported_at, created_at, updated_at) "
                         "VALUES (?, ?, ?, '2027-01', '2027-01-10', 'reported', ?, ?, ?)", (cu, cid, g.cards[who]["unit_id"], now, now, now))
            conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, means, reported_at) VALUES (?, ?, ?, 'transfer', ?)",
                         (new_id(), cu, g.cards[who]["id"], now))
            ids[who]["charge_unit"] = cu
        ids["charge"] = cid
        conn.execute("UPDATE tenant_cards SET note = 'הערה פנימית של ההנהלה' WHERE id = ?", (g.cards[DANA]["id"],))
    return ids


def _walk(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield path, k, v
            yield from _walk(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for v in obj:
            yield from _walk(v, path)


def test_a_copy_holds_only_that_persons_data_and_only_allow_listed_columns(g):
    from smplwise.services.tenants import gate_privacy_data as pd

    _seed_person_data(g)
    p = signed_in(g)
    r = g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    assert r.status_code == 200, r.text
    assert [x["state"] for x in r.json()["requests"]] == ["open"]
    assert g.get(p, "/api/privacy/copy").status_code == 404  # not ready until the management handles it
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"]
    assert [(x["kind"], x["state"], x["card"]["name"]) for x in req] == [("copy", "open", DANA)]
    f = g.c.post(f"{API}/tenants/privacy/requests/{req[0]['id']}/fulfil", json={"revision": req[0]["revision"]})
    assert f.status_code == 200, f.text and f.json()["request"]["state"] == "ready"
    copy = g.get(p, "/api/privacy/copy")
    assert copy.status_code == 200, copy.text
    assert copy.headers["cache-control"] == "no-store"  # the gate's own header policy decides the rest (no attachment header there)
    data = copy.json()
    text = json.dumps(data, ensure_ascii=False)
    assert DANA in text and "טקסט הפנייה של דנה לוי" in text and "הודעה לדנה לוי" in text and DIGITS_A in text
    for foreign in (ELI, BINA, DIGITS_B, DIGITS_C, "טקסט הפנייה של אלי", "הודעה לאלי", "מנהלת הבניין", "הערה פנימית"):
        assert foreign not in text, foreign
    assert not re.search(r"\b[0-9a-f]{64}\b", text), "no hash, key or credential"
    for section, rows_ in data["sections"].items():
        table = pd.SECTION_TABLES[section]
        for row in rows_:
            assert set(row) <= set(pd.allowed_keys(table)), (section, set(row) - set(pd.allowed_keys(table)))
    assert data["notice_version"] == pd.NOTICE_VERSION and data["sections"]["consent_history"] is not None


def test_one_resident_cannot_reach_anothers_request_or_copy(g):
    """Attack: Eli (another apartment) tries to read Dana's copy - by id, by a field naming her card, by the operator route."""
    _seed_person_data(g)
    a, b = signed_in(g, PHONE_A), signed_in(g, PHONE_B)
    g.post(a, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"][0]
    g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]})
    assert g.get(b, "/api/privacy/copy").status_code == 404
    assert g.get(b, f"/api/privacy/{req['id']}").status_code == 404
    r = g.post(b, "/api/privacy", {"kind": "copy", "card_id": g.cards[DANA]["id"], "client_request_id": crid()})
    assert r.status_code == 422
    mine = g.get(b, "/api/privacy").json()["requests"]
    assert mine == []
    # a manager of building B only: Dana's request is "not found", and her copy too
    h = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    assert g.c.get(f"{API}/tenants/privacy/requests", headers=h).json()["requests"] == []
    assert g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy", headers=h).status_code == 404
    assert g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": 1}, headers=h).status_code == 404
    # a committee member of building A does not handle privacy requests
    k = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    assert g.c.get(f"{API}/tenants/privacy/requests", headers=k).status_code in (403, 404)


def test_an_export_never_carries_a_column_outside_the_allow_list(g, monkeypatch):
    """Attack: a part (or a later row's part) that adds a column - the copy is refused, nothing leaves."""
    from smplwise.services.tenants import gate_privacy_data as pd

    with pytest.raises(ValueError):
        pd.register_part(pd.CopyPart("file_log", "tenant_cards", ("name", "phone_key"), lambda conn, cards: []))
    with pytest.raises(ValueError):
        pd.register_part(pd.CopyPart("file_log", "tenant_nothing", ("at",), lambda conn, cards: []))
    _seed_person_data(g)
    leak = pd.CopyPart("leak", "tenant_cards", ("name",), lambda conn, cards: [{"name": "x", "note": "פנימי"}])
    monkeypatch.setitem(pd._PARTS, "leak", leak)
    monkeypatch.setitem(pd.SECTION_TABLES, "leak", "tenant_cards")
    with g.db.connection(mode="read") as conn:
        with pytest.raises(pd.ExportLeak):
            pd.build_copy(conn, [card_row(g, DANA)])
    # through the management's route: 500 with nothing of the person in the answer
    g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": g.cards[DANA]["id"], "kind": "copy"})
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"][0]
    g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]})
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert r.status_code == 500 and DANA not in r.text and "פנימי" not in r.text


def test_the_resident_files_export_lines_join_the_copy_through_their_own_allow_list(g, monkeypatch):
    """The resident file (row FILE) hands its export table to the copy as lines that are not a database table: their keys are the
    table's header, nothing else; a line with any other key (a staff member's name, a value) stops the copy."""
    from smplwise.services.tenants import gate_privacy_data as pd

    assert pd.DERIVED_TABLES["file_lines"] == ("part", "when", "item", "state", "who", "details")
    assert "file_lines" not in pd.EXPORT_COLUMNS  # not a table of the database: the schema walks never see it
    with pytest.raises(ValueError):
        pd.register_part(pd.CopyPart("file", "file_lines", ("part", "when", "staff_name"), lambda conn, cards: []))
    seen: list[list[str]] = []

    def lines(conn, cards):
        seen.append([c["id"] for c in cards])
        return [{"part": "גישה", "when": "15.12.2026 10:00", "item": "הצגת מספר הטלפון", "state": "", "who": "הנהלה", "details": ""}]

    part = pd.CopyPart("file", "file_lines", pd.DERIVED_TABLES["file_lines"], lines)
    monkeypatch.setitem(pd._PARTS, "file", part)
    monkeypatch.setitem(pd.SECTION_TABLES, "file", "file_lines")
    pd._check_part(part)
    _seed_person_data(g)
    with g.db.connection(mode="read") as conn:
        copy = pd.build_copy(conn, [card_row(g, DANA)])
    assert copy["sections"]["file"][0]["item"] == "הצגת מספר הטלפון" and seen == [[g.cards[DANA]["id"]]]
    leak = pd.CopyPart("file", "file_lines", pd.DERIVED_TABLES["file_lines"],
                       lambda conn, cards: [{"part": "גישה", "when": "", "item": "", "state": "", "who": "הנהלה", "details": "", "actor_name": "x"}])
    monkeypatch.setitem(pd._PARTS, "file", leak)
    with g.db.connection(mode="read") as conn:
        with pytest.raises(pd.ExportLeak):
            pd.build_copy(conn, [card_row(g, DANA)])


def test_the_managements_copy_is_logged_before_it_leaves_and_reads_on_the_read_connection(g, monkeypatch):
    _seed_person_data(g)
    g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": g.cards[DANA]["id"], "kind": "copy"})
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"][0]
    g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]})
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert r.status_code == 200 and DANA in r.text and "הערה פנימית" not in r.text
    acts = rows(g, "SELECT action, class, actor_kind FROM tenant_activity WHERE card_id = ? AND action LIKE 'privacy.%' ORDER BY id",
                g.cards[DANA]["id"])
    assert [a["action"] for a in acts] == ["privacy.requested", "privacy.ready", "privacy.export"]
    assert acts[-1]["class"] == "sensitive"
    assert rows(g, "SELECT 1 FROM audit_log WHERE action = 'tenants.privacy.export'")
    # the resident's reads are on the read connection; the copy's log row is a separate short write after it was built
    p = signed_in(g)
    seen: list[tuple[str, str]] = []
    real = g.app.gate_family.db.connection

    def spy(*a, **kw):
        seen.append((kw.get("label") or "", kw.get("mode", "write")))
        return real(*a, **kw)

    monkeypatch.setattr(g.app.gate_family.db, "connection", spy)
    assert g.get(p, "/api/privacy").status_code == 200
    assert g.get(p, "/api/privacy/copy").status_code == 200
    mine = [(lbl, m) for lbl, m in seen if lbl.startswith("tenants.gate.privacy")]
    assert mine == [("tenants.gate.privacy", "read"), ("tenants.gate.privacy.copy", "read"), ("tenants.gate.privacy.copy_log", "write")]


# ================================================================ erasure

def test_erasure_keeps_the_buildings_records_without_the_persons_details(g):
    ids = _seed_person_data(g)
    p = signed_in(g)
    photo = Path(g.settings.data_dir) / "tenants" / "inquiries" / "ph1" / "photo.jpg"
    photo.parent.mkdir(parents=True)
    photo.write_bytes(b"\xff\xd8 jpeg")
    tid = new_id()
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_inquiry_files(id, inquiry_id, path, sha256, bytes, width, height, created_at) "
                     "VALUES (?, ?, 'tenants/inquiries/ph1/photo.jpg', ?, 8, 10, 10, ?)", (new_id(), ids[DANA]["inquiry"], "0" * 64, iso(NOW)))
        conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, ticket_id, ticket_number, "
                     "created_at, updated_at, last_resident_at) VALUES (?, ?, ?, ?, 'management', 'מעלית תקועה', 'tk-1', 7, ?, ?, ?)",
                     (tid, g.cards[DANA]["id"], g.cards[DANA]["unit_id"], g.ids["building"], iso(NOW), iso(NOW), iso(NOW)))
        conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, body, created_at) VALUES (?, ?, 'resident', 'תקוע בקומה 3', ?)",
                     (new_id(), tid, iso(NOW)))
    dana = g.card_now(DANA)
    r = g.c.post(f"{API}/tenants/cards/{dana['id']}/erase", json={"revision": dana["revision"], "confirm": "wrong"})
    assert r.status_code == 422
    r = g.c.post(f"{API}/tenants/cards/{dana['id']}/erase", json={"revision": dana["revision"], "confirm": "ERASE"})
    assert r.status_code == 200, r.text
    c = card_row(g, DANA)
    assert c["purged_at"] and c["removed_at"]
    assert (c["name"], c["phone"], c["phone_key"], c["note"], c["lives_from"], c["wa_consent_notice"]) == ("", "", "", "", None, None)
    # the building's records stay without her: the apartment's payment row, the inquiry that became a ticket (no conversation)
    assert rows(g, "SELECT state FROM tenant_charge_units WHERE id = ?", ids[DANA]["charge_unit"])[0]["state"] == "reported"
    assert rows(g, "SELECT * FROM tenant_payment_reports WHERE card_id = ?", c["id"]) == []
    kept = rows(g, "SELECT subject, ticket_id FROM tenant_inquiries WHERE card_id = ?", c["id"])
    assert kept == [{"subject": "", "ticket_id": "tk-1"}]
    assert rows(g, "SELECT * FROM tenant_inquiry_messages WHERE inquiry_id IN (?, ?)", tid, ids[DANA]["inquiry"]) == []
    assert not photo.exists()
    assert rows(g, "SELECT * FROM tenant_message_recipients WHERE card_id = ?", c["id"]) == []
    assert rows(g, "SELECT * FROM tenant_link_sends WHERE card_id = ?", c["id"]) == []
    assert rows(g, "SELECT * FROM tenant_devices WHERE id = ?", p["device_id"]) == []
    assert g.get(p, "/api/me").status_code in (401, 404)  # the phone is gone with her
    # Eli's data is untouched; the activity log keeps its content-free rows and reads "former resident"
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_inquiries WHERE card_id = ?", g.cards[ELI]["id"])[0]["n"] == 1
    assert rows(g, "SELECT COUNT(*) AS n FROM tenant_activity WHERE card_id = ?", c["id"])[0]["n"] > 3
    dump = json.dumps(rows(g, "SELECT * FROM tenant_activity") + rows(g, "SELECT * FROM audit_log WHERE action LIKE 'tenants.%'"), ensure_ascii=False)
    assert DANA not in dump and DIGITS_A not in dump
    req = rows(g, "SELECT kind, state, via FROM tenant_privacy_requests WHERE card_id = ?", c["id"])
    assert req == [{"kind": "erase", "state": "done", "via": "management"}]
    inbox = g.c.get(f"{API}/tenants/inquiries").json()
    mine = [q for q in inbox["inquiries"] if q["id"] == tid]
    assert mine and mine[0]["card_name"] == "" and mine[0]["card_removed"] is True  # the screen words it "former resident"


def test_an_erasure_asked_in_the_app_waits_for_the_management(g):
    p = signed_in(g)
    r = g.post(p, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    assert r.status_code == 200, r.text
    again = g.post(p, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    assert [x["kind"] for x in again.json()["requests"]] == ["erase"], "one open request per kind"
    assert card_row(g, DANA)["purged_at"] is None and g.get(p, "/api/me").status_code == 200
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"][0]
    assert (req["kind"], req["via"], req["state"]) == ("erase", "app", "open")
    d = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/decline", json={"revision": req["revision"], "reason": "not_verified"})
    assert d.status_code == 200 and d.json()["request"]["state"] == "declined"
    assert card_row(g, DANA)["purged_at"] is None
    g.post(p, "/api/privacy", {"kind": "erase", "client_request_id": crid()})
    req = [x for x in g.c.get(f"{API}/tenants/privacy/requests").json()["requests"] if x["state"] == "open"][0]
    f = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"], "confirm": "ERASE"})
    assert f.status_code == 200, f.text
    assert card_row(g, DANA)["purged_at"] and g.get(p, "/api/me").status_code in (401, 404)


# ================================================================ retention

def _activity(conn, at: str, klass: str, card: str | None = None) -> int:
    action = "reveal.phone" if klass == "sensitive" else "card.updated"
    return conn.execute("INSERT INTO tenant_activity(at, card_id, actor_kind, action, class) VALUES (?, ?, 'system', ?, ?)",
                        (at, card, action, klass)).lastrowid


def test_the_retention_pass_deletes_exactly_what_is_due(g):
    """Fake clock: for every clock one row a second past the period (due) and one a second inside it (kept)."""
    from smplwise.services.tenants import retention

    def months(n: int) -> dt.datetime:
        return retention.months_ago(NOW, n)

    due, kept = {}, {}
    with g.db.connection() as conn:
        b = g.ids["building"]
        for label, at in (("due", months(12) - dt.timedelta(seconds=1)), ("kept", months(12) + dt.timedelta(seconds=1))):
            mid = new_id()
            conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES (?, ?, 't', ?, ?, ?)",
                         (mid, b, iso(at), iso(at), iso(at)))
            conn.execute("INSERT INTO tenant_message_recipients(id, message_id, card_id, unit_id, building_id, reach) VALUES (?, ?, 'c', 'u', ?, 'app')",
                         (new_id(), mid, b))
            (due if label == "due" else kept)["message"] = mid
            lid = new_id()
            conn.execute("INSERT INTO tenant_link_sends(id, batch_id, card_id, building_id, channel, state, actor_ref, created_at) "
                         "VALUES (?, 'x', 'c', ?, 'whatsapp', 'sent', 'u', ?)", (lid, b, iso(at)))
            (due if label == "due" else kept)["link"] = lid
        for label, at in (("due", months(24) - dt.timedelta(seconds=1)), ("kept", months(24) + dt.timedelta(seconds=1))):
            qid, cid = new_id(), new_id()
            conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, created_at, updated_at, "
                         "last_resident_at, closed_at) VALUES (?, 'c', 'u', ?, 'management', 's', 'closed', ?, ?, ?, ?)",
                         (qid, b, iso(at), iso(at), iso(at), iso(at)))
            conn.execute("INSERT INTO tenant_inquiry_messages(id, inquiry_id, author_kind, body, created_at) VALUES (?, ?, 'resident', 'x', ?)",
                         (new_id(), qid, iso(at)))
            conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, state, created_at, updated_at, closed_at) "
                         "VALUES (?, ?, 't', 100, '2025-01-01', 'once', 'closed', ?, ?, ?)", (cid, b, iso(at), iso(at), iso(at)))
            cu = new_id()
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, created_at, updated_at) "
                         "VALUES (?, ?, ?, '2025-01', '2025-01-01', ?, ?)", (cu, cid, g.ids["a5"], iso(at), iso(at)))
            conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, reported_at) VALUES (?, ?, ?, ?)",
                         (new_id(), cu, g.cards[DANA]["id"], iso(at)))
            (due if label == "due" else kept).update(inquiry=qid, charge=cid)
            due_or_kept = due if label == "due" else kept
            due_or_kept["activity"] = _activity(conn, iso(at), "normal")
            pr = new_id()
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, created_at, handled_at) "
                         "VALUES (?, 'c', ?, 'copy', 'done', 'app', ?, ?)", (pr, b, iso(at), iso(at)))
            due_or_kept["request"] = pr
        for label, at in (("due", months(36) - dt.timedelta(seconds=1)), ("kept", months(36) + dt.timedelta(seconds=1))):
            (due if label == "due" else kept)["sensitive"] = _activity(conn, iso(at), "sensitive")
        # an open inquiry and an open demand older than anything: their clocks have not started
        old = iso(months(100))
        conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, state, created_at, updated_at, "
                     "last_resident_at) VALUES ('open-q', 'c', 'u', ?, 'management', 's', 'open', ?, ?, ?)", (b, old, old, old))
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, state, created_at, updated_at) "
                     "VALUES ('open-c', ?, 't', 100, '2019-01-01', 'monthly', 'open', ?, ?)", (b, old, old))
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, created_at) "
                     "VALUES ('open-r', 'c', ?, 'erase', 'open', 'app', ?)", (b, old))
        # a ready copy past its window is closed (not deleted)
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, state, via, created_at, handled_at, ready_until) "
                     "VALUES ('ready-r', 'c2', ?, 'copy', 'ready', 'app', ?, ?, ?)", (b, iso(NOW - dt.timedelta(days=8)), iso(NOW - dt.timedelta(days=8)),
                                                                                        iso(NOW - dt.timedelta(seconds=1))))
        before = {t: conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("tenant_message_recipients", "tenant_inquiry_messages",
                                                                                        "tenant_charge_units", "tenant_payment_reports")}
        out = retention.run(conn, g.settings.data_dir, NOW)
    q = lambda sql, *a: rows(g, sql, *a)  # noqa: E731
    assert [r["id"] for r in q("SELECT id FROM tenant_messages ORDER BY id")] == [kept["message"]]
    assert [r["id"] for r in q("SELECT id FROM tenant_link_sends")] == [kept["link"]]
    assert sorted(r["id"] for r in q("SELECT id FROM tenant_inquiries")) == sorted([kept["inquiry"], "open-q"])
    assert sorted(r["id"] for r in q("SELECT id FROM tenant_charges")) == sorted([kept["charge"], "open-c"])
    acts = {r["id"] for r in q("SELECT id FROM tenant_activity")}
    assert due["activity"] not in acts and due["sensitive"] not in acts and kept["activity"] in acts and kept["sensitive"] in acts
    assert {r["id"] for r in q("SELECT id FROM tenant_privacy_requests")} == {kept["request"], "open-r", "ready-r"}
    assert q("SELECT state FROM tenant_privacy_requests WHERE id = 'ready-r'")[0]["state"] == "done"
    after = {t: q(f"SELECT COUNT(*) AS n FROM {t}")[0]["n"] for t in before}
    assert after == {t: n - 1 for t, n in before.items()}, "children go with their parent, exactly one each"
    assert out["tenant_messages"] == 1 and out["tenant_inquiries"] == 1 and out["tenant_charges"] == 1 and out["tenant_activity"] == 2
    assert q("SELECT COUNT(*) AS n FROM tenant_activity_retention")[0]["n"] == 0, "the delete window closed again"
    audit = q("SELECT details_json FROM audit_log WHERE action = 'tenants.retention.pass'")
    assert len(audit) == 1 and "tenant_messages" in audit[0]["details_json"]


def test_the_retention_pass_follows_the_settings(g):
    from smplwise.services.tenants import retention

    g.put_settings({"retention.messages_months": 7})  # the system administrator's floor is 6 months
    with g.db.connection() as conn:
        for n, mid in ((6, "m6"), (8, "m8")):
            at = iso(retention.months_ago(NOW, n))
            conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES (?, ?, 't', ?, ?, ?)",
                         (mid, g.ids["building"], at, at, at))
        retention.run(conn, g.settings.data_dir, NOW)
    assert [r["id"] for r in rows(g, "SELECT id FROM tenant_messages")] == ["m6"]


def test_the_gate_tables_and_the_rows_that_follow_a_device(g):
    from smplwise.services.tenants import retention

    p = signed_in(g)
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_inquiry_photo_refusals(day, reason, n) VALUES (?, 'card', 1), (?, 'card', 2)",
                     ((NOW - dt.timedelta(days=91)).date().isoformat(), (NOW - dt.timedelta(days=89)).date().isoformat()))
        conn.execute("INSERT INTO tenant_message_templates(id, label, title, created_at, updated_at, deleted_at) VALUES "
                     "('t-old', 'a', 'a', ?, ?, ?), ('t-new', 'b', 'b', ?, ?, ?)",
                     (iso(NOW), iso(NOW), iso(NOW - dt.timedelta(days=31)), iso(NOW), iso(NOW), iso(NOW - dt.timedelta(days=29))))
        conn.execute("UPDATE tenant_devices SET state = 'revoked', ended_at = ? WHERE id = ?", (iso(NOW - dt.timedelta(days=31)), p["device_id"]))
        conn.execute("UPDATE tenant_pair_attempts SET created_at = ?", (iso(NOW - dt.timedelta(days=2)),))  # the gate world's clock is ahead
        retention.run(conn, g.settings.data_dir, NOW)
    assert [r["n"] for r in rows(g, "SELECT n FROM tenant_inquiry_photo_refusals")] == [2]
    assert [r["id"] for r in rows(g, "SELECT id FROM tenant_message_templates")] == ["t-new"]
    assert rows(g, "SELECT * FROM tenant_devices WHERE id = ?", p["device_id"]) == []
    assert rows(g, "SELECT * FROM tenant_device_tokens WHERE device_id = ?", p["device_id"]) == []
    assert rows(g, "SELECT * FROM tenant_pair_attempts") == [], "attempts older than a day"


def test_a_resident_who_left_is_purged_after_the_period_and_old_rows_read_former_resident(g):
    from smplwise.services.tenants import retention

    ids = _seed_person_data(g)
    p = signed_in(g, PHONE_B)  # Eli's phone
    eli = g.card_now(ELI)
    assert g.c.delete(f"{API}/tenants/cards/{eli['id']}?revision={eli['revision']}").status_code == 200
    removed_at = card_row(g, ELI)["removed_at"]
    t0 = dt.datetime.strptime(removed_at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, t0 + dt.timedelta(days=30) - dt.timedelta(seconds=1))
    assert card_row(g, ELI)["name"] == ELI and card_row(g, ELI)["purged_at"] is None
    with g.db.connection() as conn:
        out = retention.run(conn, g.settings.data_dir, t0 + dt.timedelta(days=30, seconds=1))
    c = card_row(g, ELI)
    assert out["purged"] == 1 and c["purged_at"] and (c["name"], c["phone"], c["phone_key"]) == ("", "", "")
    assert rows(g, "SELECT * FROM tenant_devices WHERE id = ?", p["device_id"]) == []
    assert rows(g, "SELECT * FROM tenant_payment_reports WHERE card_id = ?", c["id"]) == []
    # the building's rows stay and resolve to "former resident": the inquiry, the payment row, the activity rows
    inbox = [q for q in g.c.get(f"{API}/tenants/inquiries").json()["inquiries"] if q["id"] == ids[ELI]["inquiry"]]
    assert inbox and inbox[0]["card_name"] == "" and inbox[0]["card_removed"] is True
    assert rows(g, "SELECT state FROM tenant_charge_units WHERE id = ?", ids[ELI]["charge_unit"])[0]["state"] == "reported"
    assert rows(g, "SELECT action FROM tenant_activity WHERE card_id = ? AND action = 'card.purged'", c["id"])
    # Dana, current, is untouched
    assert card_row(g, DANA)["name"] == DANA


def test_lives_until_starts_the_purge_clock(g):
    from smplwise.services.tenants import retention

    dana = g.card_now(DANA)
    left = (NOW - dt.timedelta(days=31)).date().isoformat()
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "lives_until": left}).status_code == 200
    eli = g.card_now(ELI)
    assert g.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"],
                                                                 "lives_until": (NOW - dt.timedelta(days=29)).date().isoformat()}).status_code == 200
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, NOW)
    assert card_row(g, DANA)["purged_at"] and card_row(g, DANA)["removed_at"]
    assert card_row(g, ELI)["purged_at"] is None and card_row(g, ELI)["removed_at"] is None


def test_the_pass_is_registered_in_the_janitor_and_runs_hourly(g, monkeypatch):
    from smplwise.services import janitors
    from smplwise.services.tenants import retention

    steps = [s for s in janitors.STEPS if s.target == "services.tenants.retention:janitor"]
    assert len(steps) == 1 and steps[0].needs == ("db", "data_dir") and steps[0].failure
    calls = []
    monkeypatch.setattr(retention, "run", lambda conn, data_dir, now: calls.append(now) or {})
    retention.EVERY.reset()
    retention.janitor(g.db, g.settings.data_dir)
    retention.janitor(g.db, g.settings.data_dir)
    assert len(calls) == 1


# ================================================================ backup and restore

def test_a_backup_carries_the_lists_never_a_pairing_and_a_restore_leaves_every_phone_to_pair_again(g):
    from smplwise.services import backup

    p = signed_in(g)
    g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    with g.db.connection(mode="read") as conn:
        snap = backup.snapshot(conn)
    assert snap["tenant_privacy_requests"] and snap["tenant_cards"]
    for t in ("tenant_devices", "tenant_device_tokens", "tenant_pair_attempts", "tenant_gate_requests", "tenant_building_links", "tenant_app_seen"):
        assert not snap.get(t), t
    e = g.c.post(f"{API}/backups", json={"note": "privacy"}).json()
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert rows(g, "SELECT * FROM tenant_devices WHERE state IN ('active', 'pending_approval')") == []
    assert g.get(p, "/api/me").status_code in (401, 404)
    assert g.exchange(p).status_code in (401, 404)
    assert len(rows(g, "SELECT * FROM tenant_privacy_requests")) == 1
    # the same phone pairs again by number and code
    q = signed_in(g)
    assert g.get(q, "/api/me").status_code == 200


# ================================================================ the module switch and the operator's routes

def test_the_privacy_routes_answer_the_uniform_not_found_while_the_module_is_off(g):
    set_switch(g.db, "tenants.enabled", False)
    for method, path in (("GET", "/tenants/privacy/requests"), ("POST", "/tenants/privacy/requests"), ("GET", "/tenants/privacy/retention"),
                         ("POST", f"/tenants/cards/{g.cards[DANA]['id']}/erase")):
        r = g.c.request(method, f"{API}{path}", json={"x": 1} if method == "POST" else None)
        assert r.status_code == 404, (method, path, r.status_code)


def test_the_retention_view_shows_the_values_and_what_is_due_now(g):
    r = g.c.get(f"{API}/tenants/privacy/retention")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["values"]["messages_months"] == 12 and body["values"]["former_resident_days"] == 30
    assert set(body["due"]) >= {"messages", "inquiries", "payments", "activity", "former_residents"}


def test_the_privacy_requests_hold_no_personal_data():
    text = (PKG / "migrations" / "0249_tenants_privacy.sql").read_text(encoding="utf-8")
    body = re.sub(r"--[^\n]*", "", text)
    for word in ("name", "phone", "text", "body", "note", "copy_json"):
        assert not re.search(rf"\b{word}\b\s+TEXT", body), word


def test_the_unknown_number_and_a_known_number_get_the_same_inbound_answer(g):
    """The hook answers the same for a number on a card and any other (nothing about membership leaves through it)."""
    from smplwise.services.tenants import privacy

    assert privacy.on_ha_event(g.db, ha_text(DIGITS_A, "הסר")) == privacy.on_ha_event(g.db, ha_text("972500000998", "הסר"))
    privacy.INBOUND.drain()
    assert UNKNOWN  # the gate world's unknown number stays unused here


def test_sqlite_refuses_a_second_open_request_of_a_kind(g):
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, created_at) VALUES ('r1', 'c', 'b', 'copy', 'app', 'x')")
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute("INSERT INTO tenant_privacy_requests(id, card_id, building_id, kind, via, created_at) VALUES ('r2', 'c', 'b', 'copy', 'app', 'x')")


def test_the_operator_sees_the_request_list_on_the_read_connection(g):
    h = as_user("joni")
    assert g.c.get(f"{API}/tenants/privacy/requests", headers=h).status_code == 200


# ================================================================ an opt-out stops a message that already waits in the queue

def test_an_opt_out_by_the_management_or_by_word_stops_a_queued_whatsapp_message(settings, monkeypatch):
    """The real residents' sender thread with the fake transport: two messages wait for the number's gap; the management withdraws one
    card's consent and the other card's number answers the opt-out word; when the gap opens neither leaves."""
    from conftest import seed_tree
    from fake_ha_whatsapp import FakeHaWhatsapp, PairedAccount
    from fastapi.testclient import TestClient

    from smplwise.db import now_iso
    from smplwise.main import create_app
    from smplwise.services import messaging_accounts as ma
    from smplwise.services import messaging_runtime as mr
    from smplwise.services import notify_whatsapp as nwa
    from smplwise.services import wa_pacing
    from smplwise.services.tenants import privacy, store, wa
    from smplwise.services.tenants import settings_doc as sd
    from smplwise.services.tenants.activity import SYSTEM

    entry = "01JFAKEENTRYP"
    key = f"entry:{entry}"
    monkeypatch.setattr(mr, "ws_connected", lambda: True)
    monkeypatch.setitem(ma.PACING_RANGES, "min_gap_s", (0, 600))
    app = create_app(settings)
    c = TestClient(app)
    assert c.get(f"{API}/me").status_code == 200
    ids = seed_tree(c)
    db = app.state.db
    fake = FakeHaWhatsapp([PairedAccount(entry, "15555550100")])
    monkeypatch.setattr(nwa, "TRANSPORT", fake)
    try:
        with db.connection() as conn:
            now = now_iso()
            for r in fake.mirror_rows():
                conn.execute("INSERT INTO ha_entities(entity_id, unique_id, platform, config_entry_id, domain, device_class, state, available, disabled, "
                             "name, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)",
                             (r.entity_id, r.unique_id, r.platform, r.config_entry_id, r.domain, r.device_class, r.state, int(r.available),
                              int(r.disabled), now, now))
            wa_pacing.store_config(conn, wa_pacing.PacerConfig(mode="off"))
            conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', 'true')")
            mr.store_doc(conn, ma.MappingDoc(1, (ma.Account(key, "discovered", label="משרד", pacing=ma.Pacing(min_gap_s=60, jitter_s=0)),),
                                             {"tickets.messages": key}))
            unit = store.create_unit(conn, floor_id=ids["floor2"], label="5", actor=SYSTEM)["id"]
            a = store.create_card(conn, unit_id=unit, fields={"name": "דנה", "phone": "050-000-0201", "wa_consent": "yes"}, actor=SYSTEM)
            b = store.create_card(conn, unit_id=unit, fields={"name": "אלי", "phone": "050-000-0202", "wa_consent": "yes"}, actor=SYSTEM)
            doc, _ch, sw = sd.plan(conn, values={})
            ma.SqliteSendLedger(conn).record(account_key=key, use_key="tickets.messages", recipient_key="x" * 64, kind="message",
                                             at=dt.datetime.now(UTC))
        ha = wa.send_message(db, card_id=a["id"], text="מחר אין מים")
        hb = wa.send_message(db, card_id=b["id"], text="מחר אין מים")
        assert wa.worker_for(db).drain(20)
        assert not ha.done() and not hb.done(), "both wait for the number's gap"
        with db.connection() as conn:
            store.update_card(conn, a["id"], a["revision"], {"wa_consent": "no"}, actor=SYSTEM)
        assert privacy.on_ha_event(db, ha_text("972500000202", "הסר")) is True
        privacy.INBOUND.drain()
        with db.connection() as conn:  # the gap passed
            for rid, at in conn.execute("SELECT id, at FROM messaging_send_ledger").fetchall():
                t = dt.datetime.fromisoformat(at.replace("Z", "+00:00")) - dt.timedelta(hours=1, minutes=1)
                conn.execute("UPDATE messaging_send_ledger SET at = ? WHERE id = ?", (t.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z", rid))
        wa.worker_for(db).make_due()
        assert wa.worker_for(db).drain(20)
        assert (ha.outcome().state, ha.outcome().reason) == (wa.NOT_SENT, "no_consent")
        assert (hb.outcome().state, hb.outcome().reason) == (wa.NOT_SENT, "no_consent")
        assert fake.calls == []
    finally:
        privacy.INBOUND.reset()
        wa._reset()
