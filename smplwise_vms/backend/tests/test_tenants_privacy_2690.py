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
from tenants_gate_world import API, PHONE_A, PHONE_B, UNKNOWN, build_gate, crid, set_switch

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
    # RELEASE-2690-TRAIN: on the train rows ANSWERS-A (0250) and ANSWERS-B (0251) follow it, so 0249 is found by its number
    assert names[nums.index(249)] == "0249_tenants_privacy.sql"
    text = (PKG / "migrations" / "0249_tenants_privacy.sql").read_text(encoding="utf-8")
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
        # never a hash, a key, a credential or the management's internal note (RELEASE-2690-TRAIN: but a table's own text, OWN_TEXT)
        assert not [c for c in cols if pd.never(t, c)], t
    assert pd.OWN_TEXT == {"tenant_payment_reports": frozenset({"note"})}, "the one exception: the resident's note of \"I paid\""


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


def _second_manager(g) -> dict:
    """Another manager of building A: a request the default user recorded in the management is carried out by someone else."""
    if "noa" not in g.__dict__.setdefault("_bound", set()):
        g.bind("noa", "tenants_manager", "building", g.ids["building"])
        g._bound.add("noa")
    return as_user("noa")


def _recorded(g, who: str, kind: str, headers: dict | None = None) -> dict:
    """The management records a resident's request (the default user unless `headers` say otherwise). TENANTS-PRIVACY-ON-BEHALF: with
    the manager's word and the channel (required), and - for an erasure - without the resident's wait (the owner's M1 decision, pinned
    in test_tenants_privacy_on_behalf_2710.py; here the erasure itself is the subject)."""
    if kind == "erase" and "no_wait" not in g.__dict__.setdefault("_bound", set()):
        g.put_settings(values={"privacy.behalf_erase_wait_days": 0})
        g._bound.add("no_wait")
    r = g.c.post(f"{API}/tenants/privacy/requests", json={"card_id": g.cards[who]["id"], "kind": kind, "attested": True, "channel": "in_person"},
                 headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["request"]


def _custom_role(g, role_id: str, permissions: list[str]) -> None:
    from smplwise.db import bump_permission_revision, now_iso

    with g.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                     (role_id, role_id, json.dumps(permissions), now_iso(), now_iso()))
        bump_permission_revision(conn)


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
    req = _recorded(g, DANA, "copy")
    g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]}, headers=_second_manager(g))
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert r.status_code == 500 and DANA not in r.text and "פנימי" not in r.text


def test_the_managements_copy_is_logged_before_it_leaves_and_reads_on_the_read_connection(g, monkeypatch):
    _seed_person_data(g)
    req = _recorded(g, DANA, "copy")
    g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]}, headers=_second_manager(g))
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert r.status_code == 200 and DANA in r.text and "הערה פנימית" not in r.text
    acts = rows(g, "SELECT action, class, actor_kind FROM tenant_activity WHERE card_id = ? AND action LIKE 'privacy.%' ORDER BY id",
                g.cards[DANA]["id"])
    # TENANTS-PRIVACY-ON-BEHALF (owner M1): a request recorded in the management also logs how the resident was told (`privacy.notice`)
    assert [a["action"] for a in acts] == ["privacy.requested", "privacy.notice", "privacy.ready", "privacy.export"]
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
    req = _recorded(g, DANA, "erase")  # recorded at the office; another manager carries it out
    noa = _second_manager(g)
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"], "confirm": "wrong"}, headers=noa)
    assert r.status_code == 422
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"], "confirm": "ERASE"}, headers=noa)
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


def test_p8_a_past_lives_until_only_removes_the_card_and_the_purge_waits_the_period(g):
    """Review P8: a mistyped year in "lives until" removes the card at the next pass (it left), but the purge counts its period from
    that removal, like a removal by hand - never removed and purged in the same pass."""
    from smplwise.services.tenants import retention

    dana = g.card_now(DANA)
    typo = (NOW - dt.timedelta(days=400)).date().isoformat()
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "lives_until": typo}).status_code == 200
    eli = g.card_now(ELI)
    assert g.c.patch(f"{API}/tenants/cards/{eli['id']}", json={"revision": eli["revision"],
                                                                 "lives_until": (NOW + dt.timedelta(days=1)).date().isoformat()}).status_code == 200
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, NOW)
    c = card_row(g, DANA)
    assert c["removed_at"] == iso(NOW) and c["purged_at"] is None and c["name"] == DANA
    assert card_row(g, ELI)["removed_at"] is None, "lives until tomorrow: still a resident"
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, NOW + dt.timedelta(days=30) - dt.timedelta(seconds=1))
    assert card_row(g, DANA)["purged_at"] is None
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, NOW + dt.timedelta(days=30, seconds=1))
    assert card_row(g, DANA)["purged_at"] and card_row(g, DANA)["name"] == ""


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
                         ("POST", "/tenants/privacy/requests/r-1/fulfil"), ("POST", "/tenants/privacy/requests/r-1/copy")):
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


# ================================================================ review round 2 (security review 16.12; the change note's "Round 2")

def _fulfil(g, req: dict, headers: dict | None = None, confirm: str | None = None):
    body = {"revision": req["revision"], **({"confirm": confirm} if confirm else {})}
    return g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json=body, headers=headers)


def _listed(g, headers: dict | None = None) -> list[dict]:
    r = g.c.get(f"{API}/tenants/privacy/requests", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["requests"]


def _asked_in_app(g, phone: str, kind: str) -> dict:
    p = signed_in(g, phone)
    assert g.post(p, "/api/privacy", {"kind": kind, "client_request_id": crid()}).status_code == 200
    card = {PHONE_A: DANA, PHONE_B: ELI}[phone]
    return [x for x in _listed(g) if x["card"]["id"] == g.cards[card]["id"] and x["kind"] == kind and x["state"] == "open"][0]


def test_p1_a_request_recorded_in_the_management_is_carried_out_by_another_manager(g):
    """Review P1: no single person can produce a copy (or an erasure) without the resident: a request recorded in the management is made
    ready / carried out by another manager. The direct "erase now" route (record and carry out in one step) is gone."""
    noa = _second_manager(g)
    req = _recorded(g, DANA, "copy")
    assert req["second_needed"] is True
    r = _fulfil(g, req)
    assert r.status_code == 409 and r.json()["code"] == "tenants_privacy_second_manager", r.text
    assert "מנהל המערכת" in r.json()["user_message"], "the refusal says who can carry it out (re-review N2: a single manager)"
    mine = [x for x in _listed(g, noa) if x["id"] == req["id"]]
    assert mine and mine[0]["second_needed"] is False
    assert _fulfil(g, req, noa).status_code == 200
    erase = _recorded(g, ELI, "erase")
    assert _fulfil(g, erase, confirm="ERASE").status_code == 409 and card_row(g, ELI)["purged_at"] is None
    assert _fulfil(g, erase, noa, confirm="ERASE").status_code == 200 and card_row(g, ELI)["purged_at"]
    bina = g.card_now(BINA)
    assert g.c.post(f"{API}/tenants/cards/{bina['id']}/erase", json={"revision": bina["revision"], "confirm": "ERASE"}).status_code in (404, 405)
    assert card_row(g, BINA)["purged_at"] is None


def test_p1_the_managements_copy_leaves_out_what_the_caller_may_not_see_and_says_so(g):
    """Review P1: the hand-over carries a part only when the caller may see it on the card's building (phones, each inbox, payments,
    read marks); a part left out is named in the file and in the export's log row. A full number in the file is a number shown."""
    _seed_person_data(g)
    dana = g.cards[DANA]
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_inquiries(id, card_id, unit_id, building_id, addressed_to, subject, created_at, updated_at, "
                     "last_resident_at) VALUES ('q-com', ?, ?, ?, 'committee', 'תלונה לוועד', ?, ?, ?)",
                     (dana["id"], dana["unit_id"], g.ids["building"], iso(NOW), iso(NOW), iso(NOW)))
    _custom_role(g, "privacy_clerk", ["tenants.view", "tenants.manage", "tenants.file.export"])
    g.bind("tali", "privacy_clerk", "building", g.ids["building"])
    clerk = as_user("tali")
    req = _recorded(g, DANA, "copy")
    assert _fulfil(g, req, _second_manager(g)).status_code == 200
    number = card_row(g, DANA)["phone"]
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy", headers=clerk)
    assert r.status_code == 200, r.text
    copy = r.json()
    assert copy["omitted"] == ["inquiries_committee", "inquiries_management", "messages", "payments", "phone"]
    assert number not in r.text and DIGITS_A not in r.text and "תלונה לוועד" not in r.text
    assert copy["sections"]["cards"][0]["name"] == DANA and all("phone" not in c for c in copy["sections"]["cards"])
    for s in ("inquiries", "messages", "payments", "payment_reports"):
        assert copy["sections"][s] == [], s
    logged = rows(g, "SELECT action, detail_json FROM tenant_activity WHERE card_id = ? AND action IN ('privacy.export', 'reveal.phone') "
                     "ORDER BY id", dana["id"])
    assert [a["action"] for a in logged] == ["privacy.export"]
    assert json.loads(logged[0]["detail_json"])["omitted"] == copy["omitted"]
    full = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/copy")
    assert full.status_code == 200 and full.json()["omitted"] == [] and full.json()["sections"]["cards"][0]["phone"] == number
    assert {q["addressed_to"] for q in full.json()["sections"]["inquiries"]} == {"management", "committee"}
    logged = rows(g, "SELECT action FROM tenant_activity WHERE card_id = ? AND action IN ('privacy.export', 'reveal.phone') ORDER BY id", dana["id"])
    assert [a["action"] for a in logged] == ["privacy.export", "privacy.export", "reveal.phone"]
    assert rows(g, "SELECT 1 FROM audit_log WHERE action = 'tenants.reveal.phone'")


def test_p2_the_copys_payments_start_at_the_move_in_month_and_never_carry_the_treasurers_means(g):
    """Review P2: the apartment's rows of the people who lived there before never reach the copy; the treasurer's means, reference and
    decision time never do (the resident's own report keeps its means). No "lives from": the card's creation month."""
    from smplwise.services.tenants import gate_privacy_data as pd

    dana, eli = g.cards[DANA], g.cards[ELI]
    now = iso(NOW)
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = '2027-02-01' WHERE id = ?", (dana["id"],))
        conn.execute("UPDATE tenant_cards SET lives_from = NULL, created_at = '2026-12-01T08:00:00Z' WHERE id = ?", (eli["id"],))
        cid = new_id()
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                     "VALUES (?, ?, 'ועד בית', 25000, '2026-11-10', 'monthly', ?, ?)", (cid, g.ids["building"], now, now))
        for unit, period, state, means, ref in ((dana["unit_id"], "2027-01", "paid", "cheque", "שיק של משה"),
                                                (dana["unit_id"], "2027-02", "paid", "transfer", "העברה של דנה"),
                                                (dana["unit_id"], "2027-03", "unpaid", None, ""),
                                                (eli["unit_id"], "2026-11", "paid", "cash", "מזומן של רות"),
                                                (eli["unit_id"], "2026-12", "unpaid", None, "")):
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, paid_via, means, reference, decided_at, "
                         "created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                         (new_id(), cid, unit, period, f"{period}-10", state, "approval" if means else None, means, ref,
                          now if means else None, now, now))
    with g.db.connection(mode="read") as conn:
        mine = pd.build_copy(conn, [{"id": dana["id"]}])
        his = pd.build_copy(conn, [{"id": eli["id"]}])
    assert [p["period"] for p in mine["sections"]["payments"]] == ["2027-02", "2027-03"]
    assert [p["period"] for p in his["sections"]["payments"]] == ["2026-12"]
    text = json.dumps([mine, his], ensure_ascii=False)
    for word in ("משה", "רות", "העברה של דנה", "cheque", "cash"):
        assert word not in text, word
    for p in mine["sections"]["payments"] + his["sections"]["payments"]:
        assert not {"means", "reference", "paid_via", "decided_at", "reported_at"} & set(p), p


def test_p3_erasure_leaves_no_name_number_or_date_in_the_activity_log(g):
    """Review P3: a rename writes "the name changed" without the names; an erasure rewrites the card's older rows that still hold values
    (an earlier version wrote names, the number's last digits and dates) to "changed", keeping the row."""
    from smplwise.services.tenants import activity

    dana = g.card_now(DANA)
    r = g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "name": "דנה לוי-שחר", "lives_from": "2026-03-01"})
    assert r.status_code == 200, r.text
    last = rows(g, "SELECT detail_json FROM tenant_activity WHERE card_id = ? AND action = 'card.updated' ORDER BY id DESC LIMIT 1", dana["id"])
    assert json.loads(last[0]["detail_json"])["name"] == {"changed": True}
    with g.db.connection() as conn:
        activity.record(conn, action="card.updated", actor=activity.SYSTEM, card_id=dana["id"], building_id=g.ids["building"],
                        detail={"name": {"from": "דני לוי", "to": DANA}, "phone": {"from": "··01", "to": "··09"}})
    before = len(rows(g, "SELECT id FROM tenant_activity WHERE card_id = ? AND action = 'card.updated'", dana["id"]))
    req = _recorded(g, DANA, "erase")
    assert _fulfil(g, req, _second_manager(g), confirm="ERASE").status_code == 200
    kept = rows(g, "SELECT detail_json FROM tenant_activity WHERE card_id = ? AND action = 'card.updated' ORDER BY id", dana["id"])
    assert len(kept) == before, "the rows stay: they say what changed"
    dump = json.dumps(rows(g, "SELECT * FROM tenant_activity WHERE card_id = ?", dana["id"]), ensure_ascii=False)
    for value in ("דני לוי", DANA, "דנה לוי-שחר", "··01", "··09", "2026-03-01"):
        assert value not in dump, value
    assert {"name": {"changed": True}, "phone": {"changed": True}} in [json.loads(k["detail_json"]) for k in kept]


def test_p3_the_pass_clears_the_values_left_in_the_log_of_a_card_purged_before(g):
    """Review P3 (3): a card purged by an earlier version kept its log rows with values; the next pass rewrites them once."""
    from smplwise.services.tenants import activity, retention

    eli = g.cards[ELI]
    with g.db.connection() as conn:
        activity.record(conn, action="card.updated", actor=activity.SYSTEM, card_id=eli["id"], building_id=g.ids["building"],
                        detail={"name": {"from": "אלי מ.", "to": ELI}})
        conn.execute("UPDATE tenant_cards SET removed_at = ?, purged_at = ?, name = '', phone = '', phone_key = '' WHERE id = ?",
                     (iso(NOW - dt.timedelta(days=40)), iso(NOW - dt.timedelta(days=10)), eli["id"]))
        retention.run(conn, g.settings.data_dir, NOW)
    dump = json.dumps(rows(g, "SELECT * FROM tenant_activity WHERE card_id = ?", eli["id"]), ensure_ascii=False)
    assert ELI not in dump and "אלי מ." not in dump
    assert rows(g, "SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = 'card.updated' AND detail_json = ?", eli["id"],
                '{"name":{"changed":true}}')


def test_p4_a_card_on_a_deleted_floor_does_not_stop_the_pass(g):
    """Review P4 (at run time): the catalogue deletes a floor without asking about its residents. A card there whose "lives until"
    passed used to stop the whole pass (every clock of the installation) at each hour."""
    from smplwise.services.tenants import retention

    dana = g.card_now(DANA)
    left = (NOW - dt.timedelta(days=40)).date().isoformat()
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "lives_until": left}).status_code == 200
    r = g.c.delete(f"{API}/floors/{g.ids['floor2']}")
    assert r.status_code == 204, r.text
    old = iso(retention.months_ago(NOW, 13))
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES ('m-old', ?, 't', ?, ?, ?)",
                     (g.ids["building"], old, old, old))
        out = retention.run(conn, g.settings.data_dir, NOW)
    assert rows(g, "SELECT * FROM tenant_messages WHERE id = 'm-old'") == [], "the other clocks ran"
    c = card_row(g, DANA)
    assert c["removed_at"] and c["purged_at"] and c["name"] == "", "the floor was deleted more than the period ago"
    assert not out.get("failed")


def test_p4_a_resident_on_a_deleted_floor_can_be_erased(g):
    """Review P4 (at run time): the erasure of such a resident answered 500."""
    req = _asked_in_app(g, PHONE_B, "erase")
    assert g.c.delete(f"{API}/floors/{g.ids['floor3']}").status_code == 204
    r = _fulfil(g, req, confirm="ERASE")
    assert r.status_code == 200, r.text
    c = card_row(g, ELI)
    assert c["removed_at"] and c["purged_at"] and c["name"] == ""


def test_p4_the_cards_of_a_deleted_floor_are_purged_a_period_after_the_deletion(g):
    """Review P4: a live card of a deleted floor (or building) used to be kept for ever; it counts as removed at the deletion."""
    from smplwise.services.tenants import retention

    assert g.c.delete(f"{API}/floors/{g.ids['floor_b1']}").status_code == 204
    deleted = rows(g, "SELECT deleted_at FROM floors WHERE id = ?", g.ids["floor_b1"])[0]["deleted_at"]
    t0 = dt.datetime.strptime(deleted[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=UTC)
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, t0 + dt.timedelta(days=30) - dt.timedelta(minutes=1))
    assert card_row(g, BINA)["removed_at"] is None and card_row(g, BINA)["purged_at"] is None
    with g.db.connection() as conn:
        retention.run(conn, g.settings.data_dir, t0 + dt.timedelta(days=30, minutes=1))
    c = card_row(g, BINA)
    assert c["removed_at"] and c["purged_at"] and c["name"] == ""


def test_p4_one_failing_card_does_not_stop_the_others_or_the_other_clocks(g, monkeypatch):
    """Review P4: each card of the purge in a savepoint of its own; a failure is counted and the pass goes on."""
    from smplwise.services.tenants import privacy, retention

    for who in (DANA, ELI):
        c = g.card_now(who)
        assert g.c.delete(f"{API}/tenants/cards/{c['id']}?revision={c['revision']}").status_code == 200
    real = privacy.purge_card

    def flaky(conn, card_id, **kw):
        if card_id == g.cards[DANA]["id"]:
            conn.execute("UPDATE tenant_cards SET name = 'half done' WHERE id = ?", (card_id,))
            raise sqlite3.OperationalError("disk I/O error")
        return real(conn, card_id, **kw)

    monkeypatch.setattr(privacy, "purge_card", flaky)
    later = dt.datetime.now(UTC) + dt.timedelta(days=31)
    old = iso(retention.months_ago(later, 13))
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES ('m-old', ?, 't', ?, ?, ?)",
                     (g.ids["building"], old, old, old))
        out = retention.run(conn, g.settings.data_dir, later)
    assert card_row(g, ELI)["purged_at"] and card_row(g, DANA)["purged_at"] is None
    assert card_row(g, DANA)["name"] == DANA, "the failed card's own changes were rolled back"
    assert rows(g, "SELECT * FROM tenant_messages WHERE id = 'm-old'") == []
    assert out["failed"] == 1


def test_p5_a_restore_erases_again_whoever_was_erased_after_the_archive(g):
    """Review P5: the archive was made before the erasure; the log (merged, never replaced, by a restore) says who was erased, and the
    restore erases them again - with an audit row that counts them."""
    ids = _seed_person_data(g)
    rel = "tenants/inquiries/ph5/0123456789abcdef.jpg"  # BACKUP-NOT-INCLUDED-2820: the archive carries the photo too
    photo = Path(g.settings.data_dir) / rel
    photo.parent.mkdir(parents=True)
    photo.write_bytes(b"\xff\xd8\xff\xe0 jpeg")
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_inquiry_files(id, inquiry_id, path, sha256, bytes, width, height, created_at) VALUES ('ph5', ?, ?, ?, 9, 10, 10, ?)",
                     (ids[DANA]["inquiry"], rel, "0" * 64, iso(NOW)))
    e = g.c.post(f"{API}/backups", json={"note": "before"}).json()
    req = _asked_in_app(g, PHONE_A, "erase")
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    assert not photo.exists()
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    c = card_row(g, DANA)
    assert c["purged_at"] and c["removed_at"] and (c["name"], c["phone"], c["phone_key"]) == ("", "", "")
    assert rows(g, "SELECT * FROM tenant_inquiries WHERE id = ?", ids[DANA]["inquiry"]) == []
    assert rows(g, "SELECT * FROM tenant_message_recipients WHERE card_id = ?", c["id"]) == []
    trace = rows(g, "SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after'")
    assert trace and json.loads(trace[-1]["details_json"])["erased"] == 1
    assert card_row(g, ELI)["name"] == ELI
    gone = "SELECT * FROM tenant_inquiry_files WHERE id = 'ph5'"
    assert not photo.exists() and rows(g, gone) == [], "a replacement"
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "merge", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    assert not photo.exists() and rows(g, gone) == [], "a merge"
    assert rows(g, "SELECT * FROM tenant_inquiries WHERE id = ?", ids[DANA]["inquiry"]) == []


def test_p6_a_request_is_handled_by_the_manager_of_the_cards_building_now(g):
    """Review P6: the card moved to another building after the request: its new building's manager handles it, the old one's no more."""
    req = _asked_in_app(g, PHONE_A, "copy")
    dana = g.card_now(DANA)
    moved = g.c.post(f"{API}/tenants/cards/{dana['id']}/move", json={"revision": dana["revision"], "unit_id": g.ids["b1"]})
    assert moved.status_code == 200, moved.text
    g.bind("ana", "tenants_manager", "building", g.ids["building"])
    g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    ana, mara = as_user("ana"), as_user("mara")
    assert [x for x in _listed(g, ana) if x["id"] == req["id"]] == []
    assert _fulfil(g, req, ana).status_code == 404
    assert [x["id"] for x in _listed(g, mara)] == [req["id"]]
    assert _fulfil(g, req, mara).status_code == 200


def test_p7_a_new_number_on_the_card_withdraws_its_open_and_ready_requests(g):
    """Review P7: a card given to the next tenant by editing the number: a ready copy of the previous person never reaches the new number."""
    copy = _asked_in_app(g, PHONE_A, "copy")
    _asked_in_app(g, PHONE_A, "erase")
    assert _fulfil(g, copy).status_code == 200
    dana = g.card_now(DANA)
    assert g.c.patch(f"{API}/tenants/cards/{dana['id']}", json={"revision": dana["revision"], "phone": "050-000-0199"}).status_code == 200
    states = rows(g, "SELECT kind, state FROM tenant_privacy_requests WHERE card_id = ? ORDER BY kind", dana["id"])
    assert states == [{"kind": "copy", "state": "withdrawn"}, {"kind": "erase", "state": "withdrawn"}]
    assert len(rows(g, "SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = 'privacy.withdrawn'", dana["id"])) == 2
    q = signed_in(g, "050-000-0199")
    assert g.get(q, "/api/privacy/copy").status_code == 404


def test_p7_an_erased_card_is_never_used_again(g):
    """Review P7 (decision): an erased card cannot be edited, moved or given a number again; the next tenant gets a new card."""
    req = _asked_in_app(g, PHONE_A, "erase")
    assert _fulfil(g, req, confirm="ERASE").status_code == 200
    c = card_row(g, DANA)
    assert g.c.patch(f"{API}/tenants/cards/{c['id']}", json={"revision": c["revision"], "name": "דייר חדש", "phone": "050-000-0198"}).status_code in (404, 409)
    assert g.c.post(f"{API}/tenants/cards/{c['id']}/move", json={"revision": c["revision"], "unit_id": g.ids["a9"]}).status_code in (404, 409)
    assert card_row(g, DANA)["name"] == ""


def test_p9_a_failed_opt_out_is_tried_again_and_every_outcome_is_counted(g, monkeypatch):
    """Review P9: a job that failed once (a locked database) is tried again after a delay instead of being dropped; the module counts
    what was received, applied, matched nothing, retried, given up and dropped - numbers only, in the management's retention view."""
    from smplwise.services.tenants import privacy, wa

    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET wa_consent = 'yes' WHERE id = ?", (g.cards[DANA]["id"],))
    monkeypatch.setattr(privacy, "OPT_OUT_RETRY_S", (0.0, 0.0, 0.0))
    real, calls = wa.inbound_opt_out, []

    def flaky(conn, **kw):
        calls.append(1)
        if len(calls) == 1:
            raise sqlite3.OperationalError("database is locked")
        return real(conn, **kw)

    monkeypatch.setattr(wa, "inbound_opt_out", flaky)
    assert privacy.on_ha_event(g.db, ha_text(DIGITS_A, "הסר")) is True
    assert privacy.INBOUND.drain()
    assert privacy.on_ha_event(g.db, ha_text("972500000998", "הסר")) is True
    assert privacy.INBOUND.drain()
    assert card_row(g, DANA)["wa_consent"] == "no"
    counts = privacy.opt_out_counts()
    assert counts == {"received": 2, "applied": 1, "unchanged": 1, "retried": 1, "failed": 0, "dropped": 0}
    assert g.c.get(f"{API}/tenants/privacy/retention").json()["opt_out"] == counts


def test_p9_the_opt_out_queue_is_capped_and_a_full_queue_is_counted(g, monkeypatch):
    from smplwise.services.tenants import privacy

    monkeypatch.setattr(privacy, "OPT_OUT_QUEUE_MAX", 3)
    w = privacy.OptOutWorker(g.db)
    w.stop()  # nothing is taken off the queue
    assert [w.submit(DIGITS_A, "הסר") for _ in range(4)] == [True, True, True, False]
    assert privacy.opt_out_counts()["dropped"] == 1


def test_p10_the_apps_copy_has_a_window_of_its_own(g):
    """Review P10: a ready copy is read at most five times an hour by the app (each read builds it and writes a sensitive row)."""
    req = _asked_in_app(g, PHONE_A, "copy")
    assert _fulfil(g, req).status_code == 200
    p = signed_in(g, PHONE_A)
    codes = [g.get(p, "/api/privacy/copy").status_code for _ in range(6)]
    assert codes == [200, 200, 200, 200, 200, 429]
    assert len(rows(g, "SELECT 1 FROM tenant_activity WHERE card_id = ? AND action = 'privacy.export'", g.cards[DANA]["id"])) == 5


def test_p11_the_pass_never_goes_below_the_system_floor_when_the_stored_set_reads_as_the_defaults(g):
    """Review P11: a stored set that breaks a rule over several keys reads as the defaults while the stored floor stays (18 months over
    the default 12): the pass applies the larger of the two."""
    from smplwise.services.tenants import retention
    from smplwise.services.tenants import settings_doc as sd

    at = iso(retention.months_ago(NOW, 13))
    with g.db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)",
                     (sd.SETTING_KEY, json.dumps({"revision": 9, "values": {"retention.floor_months": 18, "retention.messages_months": 12}})))
        assert sd.effective(conn, "retention.messages_months") == 12 and sd.effective(conn, "retention.floor_months") == 18
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES ('m13', ?, 't', ?, ?, ?)",
                     (g.ids["building"], at, at, at))
        retention.run(conn, g.settings.data_dir, NOW)
    assert [r["id"] for r in rows(g, "SELECT id FROM tenant_messages")] == ["m13"]


def test_p12_requests_close_with_the_card_and_the_hand_over_respects_the_window_and_the_purge(g):
    """Review P12: an erasure withdraws the card's other open requests; a hand-over after the window, or of a purged card, is refused."""
    copy = _asked_in_app(g, PHONE_A, "copy")
    assert _fulfil(g, copy).status_code == 200
    with g.db.connection() as conn:  # the window ended a minute ago; the hourly pass has not closed it yet
        past = iso(dt.datetime.now(UTC) - dt.timedelta(minutes=1))
        conn.execute("UPDATE tenant_privacy_requests SET ready_until = ? WHERE id = ?", (past, copy["id"]))
    r = g.c.post(f"{API}/tenants/privacy/requests/{copy['id']}/copy")
    assert r.status_code == 409 and DANA not in r.text
    other = _asked_in_app(g, PHONE_B, "copy")
    erase = _asked_in_app(g, PHONE_B, "erase")
    assert _fulfil(g, erase, confirm="ERASE").status_code == 200
    states = {x["kind"]: x["state"] for x in rows(g, "SELECT kind, state FROM tenant_privacy_requests WHERE card_id = ?", g.cards[ELI]["id"])}
    assert states == {"copy": "withdrawn", "erase": "done"}
    assert g.c.post(f"{API}/tenants/privacy/requests/{other['id']}/copy").status_code == 409


def test_p12_two_asks_at_once_answer_the_open_request_not_an_error(g, monkeypatch):
    """Review P12: the second of two simultaneous asks meets the unique index; it answers the open request (it used to answer 500)."""
    from smplwise.services.tenants import gate_privacy_data as pd

    p = signed_in(g, PHONE_B)
    assert g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()}).status_code == 200
    real, calls = pd.open_request, []

    def blind_once(conn, card_id, kind):
        calls.append(1)
        return None if len(calls) == 1 else real(conn, card_id, kind)  # the first look ran before the other ask committed

    monkeypatch.setattr(pd, "open_request", blind_once)
    r = g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()})
    assert r.status_code == 200, r.text
    assert [x["kind"] for x in r.json()["requests"]] == ["copy"]
    assert len(rows(g, "SELECT 1 FROM tenant_privacy_requests WHERE card_id = ?", g.cards[ELI]["id"])) == 1


def test_p16_the_retention_view_counts_only_the_callers_buildings(g):
    from smplwise.services.tenants import retention

    old = iso(retention.months_ago(dt.datetime.now(UTC), 13))
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_messages(id, building_id, title, created_at, sent_at, updated_at) VALUES ('m-b', ?, 't', ?, ?, ?)",
                     (g.ids["building_b"], old, old, old))
    g.bind("ana", "tenants_manager", "building", g.ids["building"])
    assert g.c.get(f"{API}/tenants/privacy/retention", headers=as_user("ana")).json()["due"]["messages"] == 0
    assert g.c.get(f"{API}/tenants/privacy/retention").json()["due"]["messages"] == 1


def test_i1_the_copy_has_no_file_section_and_no_place_kept_for_one():
    """Merge decision (lead, 16.12, option a): the copy is complete without the resident file's lines; a later row adds them through a
    function of its own. Nothing here waits for them."""
    from smplwise.services.tenants import gate_privacy_data as pd

    assert "file" not in pd._PARTS and not hasattr(pd, "DERIVED_TABLES")


# ---------------------------------------------------------------- review round 3 (the re-review of 16.12)

def test_r3_a_re_erasure_that_fails_in_a_restore_is_reported_and_the_next_pass_finishes_it(g, monkeypatch):
    """Re-review N1: erasing a resident again during a restore failed (a file, any error): the restore's answer says so (not only the
    audit row), and the hourly pass runs the same reconciliation - whoever the log says was erased and still holds data is erased."""
    from smplwise.services.tenants import privacy, retention

    ids = _seed_person_data(g)
    e = g.c.post(f"{API}/backups", json={"note": "before"}).json()
    req = _asked_in_app(g, PHONE_A, "erase")
    assert _fulfil(g, req, confirm="ERASE").status_code == 200

    def broken(*_a, **_k):
        raise OSError("a photo file is busy")

    monkeypatch.setattr(privacy, "erase_card", broken)
    r = g.c.post(f"{API}/backups/{e['name']}/restore", json={"mode": "replace", "confirm": "RESTORE"})
    assert r.status_code == 200, r.text
    again = r.json()["tenants"]
    assert (again["erased"], again["purged"], again["failed"]) == (0, 0, 1), again
    trace = rows(g, "SELECT details_json FROM audit_log WHERE action = 'tenants.restore.after'")
    assert json.loads(trace[-1]["details_json"])["failed"] == 1
    assert card_row(g, DANA)["name"] == DANA and card_row(g, DANA)["purged_at"] is None  # back, for now
    monkeypatch.undo()
    with g.db.connection() as conn:
        out = retention.run(conn, g.settings.data_dir, dt.datetime.now(UTC))
    c = card_row(g, DANA)
    assert out["erased_again"] == 1 and out["failed"] == 0, out
    assert c["purged_at"] and (c["name"], c["phone"], c["phone_key"]) == ("", "", "")
    assert rows(g, "SELECT * FROM tenant_inquiries WHERE id = ?", ids[DANA]["inquiry"]) == []
    with g.db.connection() as conn:
        assert retention.run(conn, g.settings.data_dir, dt.datetime.now(UTC))["erased_again"] == 0  # nothing left to do
    assert card_row(g, ELI)["name"] == ELI and card_row(g, ELI)["purged_at"] is None


def test_r3_a_card_id_with_a_dash_is_purged_like_any_other(g):
    """Re-review N3: a restored archive may carry ids of the path-safe charset ('-'); the savepoint's name never comes from the id, so
    such a card is purged and the pass counts no failure."""
    from smplwise.services.tenants import retention

    odd = "ab-cd_0123456789"
    src = g.cards[ELI]["id"]
    left = iso(NOW - dt.timedelta(days=400))
    with g.db.connection() as conn:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(tenant_cards)")]
        rest = [c for c in cols if c != "id"]
        pick = {"removed_at": "?", "phone": "''", "phone_key": "''"}
        conn.execute(f"INSERT INTO tenant_cards(id, {', '.join(rest)}) SELECT ?, {', '.join(pick.get(c, c) for c in rest)} "
                     f"FROM tenant_cards WHERE id = ?", (odd, left, src))
        out = retention.run(conn, g.settings.data_dir, NOW)
    c = rows(g, "SELECT * FROM tenant_cards WHERE id = ?", odd)[0]
    assert out["failed"] == 0, out
    assert c["purged_at"] and c["name"] == ""


# ================================================================ the train's joins (RELEASE-2690-TRAIN)

def _erase_dana(g) -> None:
    """The management records Dana's erasure; another manager carries it out."""
    req = _recorded(g, DANA, "erase")
    r = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"], "confirm": "ERASE"},
                 headers=_second_manager(g))
    assert r.status_code == 200, r.text


def test_a_purged_residents_join_codes_go_with_her_card(g):
    """ANSWERS-A x PRIVACY: the administrator's one-time join codes (row ANSWERS-A, 0250) are the gate's credentials - never in a copy,
    kept by the gate's own clock, and deleted with the card (and with the number once no live card holds it)."""
    from smplwise.services.tenants import gate_privacy_data as pd
    from smplwise.services.tenants import retention

    _seed_person_data(g)
    dana = card_row(g, DANA)
    with g.db.connection() as conn:
        conn.execute("INSERT INTO tenant_join_codes(id, phone_key, card_id, code_hash, key_id, created_by, created_at, expires_at) "
                     "VALUES (?, ?, ?, ?, 'k1', 'u-1', ?, ?)",
                     (new_id(), dana["phone_key"], dana["id"], "0" * 64, iso(NOW), iso(NOW + dt.timedelta(minutes=30))))
    _erase_dana(g)
    assert rows(g, "SELECT id FROM tenant_join_codes WHERE card_id = ? OR phone_key = ?", dana["id"], dana["phone_key"]) == []
    assert "tenant_join_codes" in pd.NOT_ABOUT_A_PERSON and retention.RULES["tenant_join_codes"].kind == "gate"


# ---------------------------------------------------------------- the note of "I paid" (ANSWERS-B Q14; lead decision 16.12)
# The note is kept like the payment report and deleted with the card: it is the resident's own text in "my data", it goes at the
# card's erasure / purge, and it follows the payment reports' retention rule.

NOTE_DANA, NOTE_ELI = "שילמתי בהעברה ביום ראשון", "העברתי דרך הבנק של אלי"


def _notes(g) -> None:
    with g.db.connection() as conn:
        for who, note in ((DANA, NOTE_DANA), (ELI, NOTE_ELI)):
            conn.execute("UPDATE tenant_payment_reports SET note = ? WHERE card_id = ?", (note, g.cards[who]["id"]))


def test_the_note_of_i_paid_is_in_the_residents_copy_and_only_hers(g):
    _seed_person_data(g)
    _notes(g)
    p = signed_in(g)
    assert g.post(p, "/api/privacy", {"kind": "copy", "client_request_id": crid()}).status_code == 200
    req = g.c.get(f"{API}/tenants/privacy/requests").json()["requests"][0]
    f = g.c.post(f"{API}/tenants/privacy/requests/{req['id']}/fulfil", json={"revision": req["revision"]})
    assert f.status_code == 200, f.text
    data = g.get(p, "/api/privacy/copy").json()
    assert [r.get("note") for r in data["sections"]["payment_reports"]] == [NOTE_DANA], "her own note, with her report"
    text = json.dumps(data, ensure_ascii=False)
    assert NOTE_ELI not in text, "never another resident's note"
    assert "הערה פנימית" not in text, "the management's internal note on the card stays out"


def test_the_note_of_i_paid_goes_with_the_card_at_the_erasure(g):
    _seed_person_data(g)
    _notes(g)
    _erase_dana(g)
    assert [r["note"] for r in rows(g, "SELECT note FROM tenant_payment_reports")] == [NOTE_ELI], "hers is gone, Eli's stays"


def test_the_note_of_i_paid_follows_the_payment_reports_retention(g):
    from smplwise.services.tenants import retention

    due_at = retention.months_ago(NOW, 24) - dt.timedelta(seconds=1)
    kept_at = retention.months_ago(NOW, 24) + dt.timedelta(seconds=1)
    with g.db.connection() as conn:
        for at, note in ((due_at, "הערה של דרישה שנסגרה מזמן"), (kept_at, "הערה בתוך התקופה")):
            cid, cu = new_id(), new_id()
            conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, state, created_at, updated_at, "
                         "closed_at) VALUES (?, ?, 't', 100, '2025-01-01', 'once', 'closed', ?, ?, ?)", (cid, g.ids["building"], iso(at), iso(at), iso(at)))
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, created_at, updated_at) "
                         "VALUES (?, ?, ?, '2025-01', '2025-01-01', ?, ?)", (cu, cid, g.ids["a5"], iso(at), iso(at)))
            conn.execute("INSERT INTO tenant_payment_reports(id, charge_unit_id, card_id, reported_at, note) VALUES (?, ?, ?, ?, ?)",
                         (new_id(), cu, g.cards[DANA]["id"], iso(at), note))
        retention.run(conn, g.settings.data_dir, NOW)
    assert [r["note"] for r in rows(g, "SELECT note FROM tenant_payment_reports")] == ["הערה בתוך התקופה"]
    assert "note" in retention.RULES["tenant_payment_reports"].why, "the rule names the note it carries"
