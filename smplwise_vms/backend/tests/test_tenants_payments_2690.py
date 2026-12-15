"""TENANTS-PAY-2690 (docs/changes/TENANTS-PAY-2690.md; design docs/changes/CR-TENANTS-2690.md sections 5.5, 6, 7, 8, 13 "Payments" and
docs/security/TENANTS_RESIDENT_GATE.md T10): payment tracking of Tenant Relations - demands, the state of every apartment, the resident's
"I paid", the treasurer's approval, the reminders, the export.

Negative first: no card, bank or standing-order field exists (in the schema and in the API); money is an integer of minor units; the
module or the payments tab switched off answer the uniform 404; a resident sees only their own apartment and never which co-resident
reported; a foreign id is the uniform 404; the committee sees per the setting; a building-scoped holder never reaches another building.
Then the flow: a demand creates one row per unit of its audience, the five states on the building picture, "I paid" -> reported, only
an approval with a means and a reference -> paid (per the setting), the monthly periods, the reminders, the export equal to the screen,
the activity rows and the resident-file part. Fakes only: no device, phone, network or site."""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import re
import sqlite3
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from tenants_gate_world import API, PHONE_A, PREFIX, build_gate, crid, net, set_switch

ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
PHONE_D = "050-000-0104"  # a co-resident of Dana in A-5 (invented)
ZONE = ZoneInfo("Asia/Jerusalem")
FORBIDDEN_COLUMN_WORDS = ("bank", "account", "iban", "standing", "debit", "credit", "cvv", "swift", "branch", "card_number", "pan",
                          "expiry", "routing")


# ---------------------------------------------------------------- the world

def set_today(monkeypatch, day: str) -> None:
    """The site's calendar day for both sides (operator and gate): noon of `day` in the site's zone."""
    from smplwise.services.tenants import gate_payments

    noon = dt.datetime.fromisoformat(day).replace(hour=12, tzinfo=ZONE).timestamp()
    monkeypatch.setattr(gate_payments, "_now", lambda: noon)


@pytest.fixture()
def g(settings, monkeypatch):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    with world.db.connection() as conn:
        world.ids["a6"] = store.create_unit(conn, floor_id=world.ids["floor2"], label="6", actor=SYSTEM)["id"]
        world.ids["s1"] = store.create_unit(conn, floor_id=world.ids["floor3"], label="מחסן 1", kind="storage", actor=SYSTEM)["id"]
        world.ids["v1"] = store.create_unit(conn, floor_id=world.ids["floor3"], label="10", kind="vacant", actor=SYSTEM)["id"]
    set_today(monkeypatch, "2027-03-01")
    return world


def charge_body(g, **over) -> dict:
    body = {"building_id": g.ids["building"], "title": "ועד בית מרץ", "amount_minor": 25000, "currency": "ILS", "due_date": "2027-03-10",
            "recurrence": "once", "payee": "גזבר הוועד, דירה 9"}
    body.update(over)
    return body


def create(g, user: str | None = None, expect: int = 201, **over) -> dict:
    from conftest import as_user

    r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, **over), headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def detail(g, charge_id: str, period: str | None = None, user: str | None = None, expect: int = 200) -> dict:
    from conftest import as_user

    q = f"?period={period}" if period else ""
    r = g.c.get(f"{API}/tenants/charges/{charge_id}{q}", headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def row_of(d: dict, unit_id: str) -> dict:
    found = [r for r in d["rows"] if r["unit_id"] == unit_id]
    assert len(found) == 1, (unit_id, d["rows"])
    return found[0]


def mark(g, charge_id: str, unit_id: str, action: str, *, period: str | None = None, revision: int | None = None, user: str | None = None,
         expect: int = 200, **extra) -> dict:
    from conftest import as_user

    d = detail(g, charge_id, period)
    row = row_of(d, unit_id)
    body = {"period": period or d["period"], "action": action, "revision": row["revision"] if revision is None else revision, **extra}
    r = g.c.post(f"{API}/tenants/charges/{charge_id}/units/{unit_id}/mark", json=body, headers=as_user(user) if user else {})
    assert r.status_code == expect, r.text
    return r.json()


def resident(g, phone: str = PHONE_A, peer: int = 41) -> dict:
    p = g.pair(phone, client=g.public(net(peer)))
    g.session(p)
    return p


def my_charges(g, p) -> dict:
    r = g.get(p, "/api/charges")
    assert r.status_code == 200, r.text
    return r.json()


def report(g, p, row_id: str, **extra):
    return g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": crid(), **extra})


def acts(g, action: str) -> list[dict]:
    return g.rows("SELECT * FROM tenant_activity WHERE action = ? ORDER BY id", action)


def audits(g, action: str) -> list[dict]:
    return g.rows("SELECT actor_user_id, decision, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", action)


def uniform_404(g) -> tuple[int, bytes]:
    r = g.public().get("/zz-no-family/x")
    return r.status_code, r.content


# ================================================================ no card, bank or standing order - anywhere

def test_migration_0254_is_additive_and_has_no_card_bank_or_standing_order_column(g):
    sql = (PKG / "migrations" / "0254_tenants_payments.sql").read_text(encoding="utf-8")
    statements = [s for s in re.split(r";\s*\n", re.sub(r"--[^\n]*", "", sql)) if s.strip()]
    assert statements and all(s.strip().upper().startswith(("CREATE TABLE IF NOT EXISTS", "CREATE INDEX IF NOT EXISTS",
                                                            "CREATE UNIQUE INDEX IF NOT EXISTS")) for s in statements), "additive only"
    with g.db.connection(mode="read") as conn:
        for table in ("tenant_charges", "tenant_charge_units", "tenant_payment_reports"):
            cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})")]
            assert cols, table
            bad = [c for c in cols if any(w in c.lower() for w in FORBIDDEN_COLUMN_WORDS)]
            assert not bad, (table, bad)


def test_the_api_refuses_card_bank_and_standing_order_fields(g):
    for extra in ({"card_number": "4111111111111111"}, {"bank_account": "12-345-678901"}, {"standing_order": True}, {"iban": "IL000"}):
        r = g.c.post(f"{API}/tenants/charges", json={**charge_body(g), **extra})
        assert r.status_code == 422, (extra, r.text)
    assert g.rows("SELECT id FROM tenant_charges") == []
    c = create(g)["charge"]
    r = g.c.post(f"{API}/tenants/charges/{c['id']}/units/{g.ids['a5']}/mark",
                 json={"period": "2027-03", "action": "paid", "means": "cash", "reference": "קבלה 12", "revision": 1, "card_number": "4111"})
    assert r.status_code == 422, r.text


def test_a_reference_that_looks_like_a_card_number_is_refused(g):
    c = create(g)["charge"]
    for ref in ("4111 1111 1111 1111", "4111-1111-1111-1111", "קבלה 4111111111111111"):
        out = mark(g, c["id"], g.ids["a5"], "paid", means="transfer", reference=ref, expect=422)
        assert "reference" in json.dumps(out), out
    ok = mark(g, c["id"], g.ids["a5"], "paid", means="transfer", reference="אסמכתה 88231")["row"]
    assert ok["state"] == "paid" and ok["reference"] == "אסמכתה 88231"


def test_the_payment_link_is_one_https_address(g):
    """The link is shown to residents as a link: only an https address is kept (added with the screen, after the first red run)."""
    for bad in ("javascript:alert(1)", "http://pay.example.test/x", "https://pay.example.test/a b", "www.example.test"):
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, pay_link=bad))
        assert r.status_code == 422 and "pay_link" in r.text, (bad, r.text)
    c = create(g, pay_link="https://pay.example.test/building-7")["charge"]
    assert c["pay_link"] == "https://pay.example.test/building-7"


# ================================================================ money is an integer of minor units

def test_the_amount_is_an_integer_of_minor_units(g):
    for bad in (250.5, "25000", 0, -100, True, 10**12, None):
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, amount_minor=bad))
        assert r.status_code == 422, (bad, r.text)
    for bad in ({"currency": "BTC"}, {"recurrence": "weekly"}, {"due_date": "10/03/2027"}, {"title": ""}, {"title": "x" * 81}):
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, **bad))
        assert r.status_code == 422, (bad, r.text)
    c = create(g, amount_minor=25050)["charge"]
    assert c["amount_minor"] == 25050 and c["currency"] == "ILS"
    with g.db.connection(mode="read") as conn:
        assert conn.execute("SELECT typeof(amount_minor) FROM tenant_charges WHERE id = ?", (c["id"],)).fetchone()[0] == "integer"
    with pytest.raises(sqlite3.IntegrityError):
        with g.db.connection() as conn:
            conn.execute("UPDATE tenant_charges SET amount_minor = 250.5 WHERE id = ?", (c["id"],))


# ================================================================ module and tab switches

def test_module_off_is_the_uniform_404_on_every_payments_route(g):
    c = create(g)["charge"]
    set_switch(g.db, "tenants.enabled", False)
    for method, path, body in (("GET", "/tenants/charges", None), ("POST", "/tenants/charges", charge_body(g)), ("GET", f"/tenants/charges/{c['id']}", None),
                               ("POST", f"/tenants/charges/{c['id']}/units/{g.ids['a5']}/mark", {"period": "2027-03", "action": "exempt", "revision": 1}),
                               ("POST", f"/tenants/charges/{c['id']}/close", {"revision": 1}), ("GET", f"/tenants/charges/{c['id']}/export", None),
                               ("DELETE", f"/tenants/charges/{c['id']}?revision=1", None)):
        r = g.c.request(method, f"{API}{path}", json=body)
        assert r.status_code == 404, (method, path, r.text)
    assert len(g.rows("SELECT id FROM tenant_charges")) == 1


def test_the_payments_tab_switched_off_for_a_building_hides_it_everywhere(g):
    p = resident(g)
    c = create(g)["charge"]
    g.put_settings(buildings={g.ids["building"]: {"payments.enabled": False}})
    listing = g.c.get(f"{API}/tenants/charges").json()
    assert listing["charges"] == [] and g.ids["building"] not in {b["id"] for b in listing["buildings"]}
    assert g.c.get(f"{API}/tenants/charges/{c['id']}").status_code == 404
    assert g.c.post(f"{API}/tenants/charges", json=charge_body(g)).status_code == 404
    r = g.get(p, "/api/charges")
    assert (r.status_code, r.content) == uniform_404(g), "the resident's tab does not exist while the building switched it off"
    g.put_settings(buildings={g.ids["building"]: {"payments.enabled": None}})
    assert len(my_charges(g, p)["charges"]) == 1


# ================================================================ a demand: one row per unit of its audience

def test_a_demand_creates_one_row_per_unit_of_its_audience(g):
    whole = create(g)["charge"]
    rows = {r["unit_id"] for r in detail(g, whole["id"])["rows"]}
    assert rows == {g.ids["a5"], g.ids["a6"], g.ids["a9"]}, "apartments, shops and offices by default; no storeroom, no vacant unit"
    floor = create(g, audience={"floors": [g.ids["floor2"]]})["charge"]
    assert {r["unit_id"] for r in detail(g, floor["id"])["rows"]} == {g.ids["a5"], g.ids["a6"]}
    chosen = create(g, audience={"units": [g.ids["a9"], g.ids["s1"]]})["charge"]
    assert {r["unit_id"] for r in detail(g, chosen["id"])["rows"]} == {g.ids["a9"], g.ids["s1"]}, "chosen units are taken as chosen"
    kinds = create(g, audience={"kinds": ["storage"]})["charge"]
    assert {r["unit_id"] for r in detail(g, kinds["id"])["rows"]} == {g.ids["s1"]}
    for bad in ({"units": [g.ids["b1"]]}, {"floors": [g.ids["floor_b1"]]}, {"roles": ["owner"]}, {"kinds": ["castle"]}):
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, audience=bad))
        assert r.status_code == 422, (bad, r.text)
    with g.db.connection(mode="read") as conn:
        dup = conn.execute("SELECT charge_id, unit_id, period, COUNT(*) n FROM tenant_charge_units GROUP BY 1, 2, 3 HAVING n > 1").fetchall()
    assert dup == []
    assert audits(g, "tenants.payments.create") and acts(g, "charge.created")


def test_a_unit_added_later_does_not_join_a_demand_already_made(g):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    c = create(g)["charge"]
    with g.db.connection() as conn:
        store.create_unit(conn, floor_id=g.ids["floor2"], label="7", actor=SYSTEM)
    assert len(detail(g, c["id"])["rows"]) == 3


# ================================================================ the five states on the building picture

def test_the_five_states_on_the_building_picture(g, monkeypatch):
    p = resident(g)
    c = create(g)["charge"]
    d = detail(g, c["id"])
    assert {r["state"] for r in d["rows"]} == {"unpaid"} and d["counts"]["unpaid"] == 3 and d["counts"]["total"] == 3
    mine = my_charges(g, p)["charges"]
    assert [m["state"] for m in mine] == ["unpaid"]
    assert report(g, p, mine[0]["id"]).status_code == 200
    mark(g, c["id"], g.ids["a6"], "exempt")
    mark(g, c["id"], g.ids["a9"], "paid", means="cash", reference="קבלה 7")
    set_today(monkeypatch, "2027-03-11")
    d = detail(g, c["id"])
    assert {r["unit_id"]: r["state"] for r in d["rows"]} == {g.ids["a5"]: "reported", g.ids["a6"]: "exempt", g.ids["a9"]: "paid"}
    mark(g, c["id"], g.ids["a5"], "unpaid")
    d = detail(g, c["id"])
    assert row_of(d, g.ids["a5"])["state"] == "late", "late is derived from the due date"
    cells = {u["id"]: u for f in d["floors"] for u in f["units"]}
    assert cells[g.ids["a5"]]["state"] == "late" and cells[g.ids["a6"]]["state"] == "exempt" and cells[g.ids["a9"]]["state"] == "paid"
    assert cells[g.ids["s1"]]["state"] == "none" and cells[g.ids["v1"]]["state"] == "none", "a unit outside the audience"
    assert [f["level"] for f in d["floors"]] == sorted((f["level"] for f in d["floors"]), reverse=True), "from the roof down"
    assert d["counts"] == {"unpaid": 0, "late": 1, "reported": 0, "paid": 1, "exempt": 1, "total": 3, "expected_minor": 50000,
                           "collected_minor": 25000}


# ================================================================ "I paid" -> reported; only an approval -> paid

def test_i_paid_moves_to_reported_and_only_an_approval_with_means_and_reference_moves_to_paid(g):
    p = resident(g)
    c = create(g)["charge"]
    mine = my_charges(g, p)
    assert mine["can_report"] is True and mine["charges"][0]["can_report"] is True
    r = report(g, p, mine["charges"][0]["id"], means="app")
    assert r.status_code == 200 and r.json()["charge"]["state"] == "reported", r.text
    assert row_of(detail(g, c["id"]), g.ids["a5"])["state"] == "reported"
    out = json.dumps(mark(g, c["id"], g.ids["a5"], "paid", expect=422))
    assert "means" in out and "reference" in out, out
    mark(g, c["id"], g.ids["a5"], "paid", means="cash", expect=422)
    mark(g, c["id"], g.ids["a5"], "paid", means="bitcoin", reference="x1", expect=422)
    row = mark(g, c["id"], g.ids["a5"], "paid", means="cheque", reference="צ'ק 1043")["row"]
    assert row["state"] == "paid" and row["means"] == "cheque" and row["paid_via"] == "approval" and row["decided_at"]
    assert my_charges(g, p)["charges"][0]["state"] == "paid"
    stale = mark(g, c["id"], g.ids["a5"], "exempt", revision=1, expect=409)
    assert stale["code"] == "tenants_charge_moved"


def test_the_paid_mark_setting_treasurer_only_and_report_enough(g):
    p = resident(g)
    create(g)
    g.put_settings(values={"payments.paid_mark": "treasurer_only"})
    mine = my_charges(g, p)
    assert mine["can_report"] is False and mine["charges"][0]["can_report"] is False
    r = report(g, p, mine["charges"][0]["id"])
    assert r.status_code == 409 and r.json()["code"] == "report_off"
    g.put_settings(values={"payments.paid_mark": "report_enough"})
    r = report(g, p, my_charges(g, p)["charges"][0]["id"])
    assert r.status_code == 200 and r.json()["charge"]["state"] == "paid", r.text
    assert g.rows("SELECT paid_via FROM tenant_charge_units WHERE unit_id = ?", g.ids["a5"])[0]["paid_via"] == "report"


def test_a_report_is_written_once_per_request_id(g):
    p = resident(g)
    create(g)
    row_id = my_charges(g, p)["charges"][0]["id"]
    rid = crid()
    first = g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": rid})
    again = g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": rid})
    assert first.status_code == again.status_code == 200 and again.headers.get("x-idempotent-replay") == "1"
    other = g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": rid, "means": "cash"})
    assert other.status_code == 409 and other.json()["code"] == "request_reused"
    assert len(g.rows("SELECT id FROM tenant_payment_reports")) == 1
    assert g.post(p, f"/api/charges/{row_id}/report", {}).status_code == 422
    assert g.post(p, f"/api/charges/{row_id}/report", {"client_request_id": crid(), "means": "visa"}).status_code == 422


# ================================================================ T10: a resident's own apartment only, never who reported

def test_a_resident_sees_only_their_own_apartment_and_a_foreign_id_is_not_found(g):
    dana = resident(g)
    eli = resident(g, "050-000-0102", peer=42)
    create(g)
    create(g, building_id=g.ids["building_b"], title="ועד בניין ב")
    mine = my_charges(g, dana)["charges"]
    assert [(m["unit"], m["building"]) for m in mine] == [("5", "מבנה א")]
    eli_row = my_charges(g, eli)["charges"][0]["id"]
    foreign = report(g, dana, eli_row)
    unknown = report(g, dana, "0123456789abcdef")
    assert (foreign.status_code, foreign.content) == (unknown.status_code, unknown.content) == uniform_404(g)
    assert g.rows("SELECT state FROM tenant_charge_units WHERE id = ?", eli_row)[0]["state"] == "unpaid"


def test_payment_row_hides_reporter(g):
    """T10 (docs/security/TENANTS_RESIDENT_GATE.md section 13): co-residents of one apartment see its state, never who reported."""
    co = g.card("a5", "רון שושן", PHONE_D)
    dana = resident(g)
    ron = resident(g, PHONE_D, peer=43)
    create(g)
    row_id = my_charges(g, ron)["charges"][0]["id"]
    assert report(g, ron, row_id).status_code == 200
    seen = g.get(dana, "/api/charges")
    assert seen.json()["charges"][0]["state"] == "reported"
    text = seen.content.decode("utf-8")
    assert "רון" not in text and co["id"] not in text and ron["device_id"] not in text
    keys = set(seen.json()["charges"][0])
    assert not keys & {"reporter", "reported_by", "card_id", "device_id", "reports", "reported_by_me"}, keys


# ================================================================ who sees what: the committee setting and the building scope

def test_the_committee_sees_per_the_setting(g):
    bid = g.ids["building"]
    kobi = g.bind("kobi", "tenants_committee", "building", bid)
    tali = g.bind("tali", "tenants_treasurer", "building", bid)
    c = create(g)["charge"]

    def sees(h) -> bool:
        listed = g.c.get(f"{API}/tenants/charges", headers=h).json()["charges"]
        one = g.c.get(f"{API}/tenants/charges/{c['id']}", headers=h)
        assert (one.status_code == 200) == bool(listed), (listed, one.status_code)
        return bool(listed)

    assert (sees(kobi), sees(tali)) == (False, True), "default: chairperson and treasurer"
    g.put_settings(buildings={bid: {"committee.payments": "committee"}})
    assert (sees(kobi), sees(tali)) == (True, True)
    r = g.c.post(f"{API}/tenants/charges/{c['id']}/units/{g.ids['a5']}/mark", json={"period": "2027-03", "action": "exempt", "revision": 1}, headers=kobi)
    assert r.status_code == 403, "the committee sees, the treasurer approves"
    assert audits(g, "tenants.payments.manage")[-1]["decision"] == "denied", "the refusal is audited"
    g.put_settings(buildings={bid: {"committee.payments": "nobody"}})
    assert (sees(kobi), sees(tali)) == (False, False), "taken away from every committee holder at once"
    r = g.c.post(f"{API}/tenants/charges", json=charge_body(g), headers=tali)
    assert r.status_code == 404


def test_a_building_scoped_holder_never_reaches_another_building(g):
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    c = create(g)["charge"]
    assert g.c.get(f"{API}/tenants/charges", headers=mara).json()["charges"] == []
    assert g.c.get(f"{API}/tenants/charges/{c['id']}", headers=mara).status_code == 404
    assert g.c.get(f"{API}/tenants/charges/{c['id']}/export", headers=mara).status_code == 404
    r = g.c.post(f"{API}/tenants/charges/{c['id']}/units/{g.ids['a5']}/mark", json={"period": "2027-03", "action": "exempt", "revision": 1}, headers=mara)
    assert r.status_code == 404
    assert g.c.post(f"{API}/tenants/charges", json=charge_body(g), headers=mara).status_code == 404
    own = create(g, user="mara", building_id=g.ids["building_b"])["charge"]
    assert {r["unit_id"] for r in detail(g, own["id"], user="mara")["rows"]} == {g.ids["b1"]}
    olga = g.bind("olga", "operator", "installation", "*")
    assert g.c.get(f"{API}/tenants/charges", headers=olga).json()["charges"] == [], "no existing role sees payments"


# ================================================================ close, monthly periods, reminders

def test_close_takes_the_demand_off_the_residents_page(g):
    p = resident(g)
    c = create(g)["charge"]
    out = g.c.post(f"{API}/tenants/charges/{c['id']}/close", json={"revision": c["revision"]})
    assert out.status_code == 200 and out.json()["charge"]["state"] == "closed", out.text
    assert g.c.post(f"{API}/tenants/charges/{c['id']}/close", json={"revision": c["revision"]}).status_code == 409
    assert my_charges(g, p)["charges"] == []
    assert g.c.get(f"{API}/tenants/charges").json()["charges"] == []
    assert [x["id"] for x in g.c.get(f"{API}/tenants/charges?state=closed").json()["charges"]] == [c["id"]]
    assert acts(g, "charge.closed") and audits(g, "tenants.payments.close")


def test_a_monthly_demand_opens_its_next_period(g, monkeypatch):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    p = resident(g)
    set_today(monkeypatch, "2027-01-20")
    c = create(g, recurrence="monthly", due_date="2027-01-31", title="ועד בית חודשי")["charge"]
    set_today(monkeypatch, "2027-01-31")
    assert detail(g, c["id"])["periods"] == ["2027-01"]
    with g.db.connection() as conn:
        late_unit = store.create_unit(conn, floor_id=g.ids["floor2"], label="8", actor=SYSTEM)["id"]
    set_today(monkeypatch, "2027-02-14")
    d = detail(g, c["id"])
    assert d["periods"] == ["2027-02", "2027-01"] and d["period"] == "2027-02", "the next period opens two weeks before its due date"
    assert row_of(d, late_unit)["due_date"] == "2027-02-28", "the due day is kept inside a shorter month"
    assert late_unit not in {r["unit_id"] for r in detail(g, c["id"], "2027-01")["rows"]}, "a new unit joins from the next period"
    assert sorted(m["period"] for m in my_charges(g, p)["charges"]) == ["2027-01", "2027-02"]
    set_today(monkeypatch, "2027-06-20")
    assert detail(g, c["id"])["periods"] == ["2027-05", "2027-04", "2027-03", "2027-02", "2027-01"], "missed months open, three per pass"
    assert detail(g, c["id"])["periods"] == ["2027-06", "2027-05", "2027-04", "2027-03", "2027-02", "2027-01"], "the next pass opens the rest"
    g.c.post(f"{API}/tenants/charges/{c['id']}/close", json={"revision": g.c.get(f"{API}/tenants/charges/{c['id']}").json()["charge"]["revision"]})
    set_today(monkeypatch, "2027-09-20")
    assert detail(g, c["id"])["periods"][0] == "2027-06", "a closed demand opens no new period"


def test_reminders_before_on_and_after_the_due_date(g, monkeypatch):
    from smplwise.services.tenants import gate_payments as gp
    from smplwise.services.tenants import payments

    cfg = {"before": 3, "on_day": True, "weekly_after": True}
    due = "2027-03-10"
    assert [gp.reminder_kind(d, due, cfg) for d in ("2027-03-06", "2027-03-07", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-17",
                                                     "2027-03-24", "2027-03-25")] == [None, "before", None, "due_today", None, "overdue",
                                                                                      "overdue", None]
    assert gp.reminder_kind("2027-03-07", due, {"before": 0, "on_day": False, "weekly_after": False}) is None
    assert gp.reminder_kind("2027-03-10", due, {"before": 0, "on_day": False, "weekly_after": False}) is None
    p = resident(g)
    c = create(g)["charge"]
    set_today(monkeypatch, "2027-03-08")
    assert my_charges(g, p)["charges"][0]["notice"] == "before"
    set_today(monkeypatch, "2027-03-10")
    assert my_charges(g, p)["charges"][0]["notice"] == "due_today"
    set_today(monkeypatch, "2027-03-12")
    assert my_charges(g, p)["charges"][0]["notice"] == "late"
    set_today(monkeypatch, "2027-03-17")
    with g.db.connection(mode="read") as conn:
        due_now = payments.due_reminders(conn, gp.today(conn))
    assert {(r["unit_id"], r["kind"]) for r in due_now} == {(g.ids["a5"], "overdue"), (g.ids["a6"], "overdue"), (g.ids["a9"], "overdue")}
    assert [r["card_ids"] for r in due_now if r["unit_id"] == g.ids["a5"]] == [[g.cards["דנה לוי"]["id"]]]
    mark(g, c["id"], g.ids["a6"], "exempt")
    g.put_settings(values={"payments.remind_weekly_after": False})
    with g.db.connection(mode="read") as conn:
        assert payments.due_reminders(conn, gp.today(conn)) == []
    assert my_charges(g, p)["charges"][0]["notice"] == "late", "the app still says late; only the reminder days changed"


# ================================================================ the export matches the screen

def test_the_export_matches_the_screen(g):
    c = create(g)["charge"]
    mark(g, c["id"], g.ids["a9"], "paid", means="transfer", reference="=HYPERLINK(1)")
    mark(g, c["id"], g.ids["a6"], "exempt")
    d = detail(g, c["id"])
    for lang, paid, exempt, unpaid in (("he", "שולם", "פטור", "לא שולם"), ("en", "Paid", "Exempt", "Unpaid")):
        r = g.c.get(f"{API}/tenants/charges/{c['id']}/export?lang={lang}")
        assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv"), r.text
        assert "no-store" in r.headers.get("cache-control", "")
        lines = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
        header, body = lines[0], lines[1:]
        assert len(body) == len(d["rows"]) == 3
        assert [b[header.index("unit" if lang == "en" else "יחידה")] for b in body] == [x["unit_label"] for x in d["rows"]], "same order"
        words = {"paid": paid, "exempt": exempt, "unpaid": unpaid}
        state_col = header.index("state" if lang == "en" else "מצב")
        assert [b[state_col] for b in body] == [words[x["state"]] for x in d["rows"]]
        ref_col = header.index("reference" if lang == "en" else "אסמכתה")
        assert "'=HYPERLINK(1)" in [b[ref_col] for b in body], "a formula-like cell is defused"
    assert len(audits(g, "tenants.payments.export")) == 2


# ================================================================ activity rows and the resident file

def test_activity_rows_and_the_resident_file_part(g):
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access, registry

    p = resident(g)
    c = create(g)["charge"]
    row_id = my_charges(g, p)["charges"][0]["id"]
    report(g, p, row_id, means="app")
    mark(g, c["id"], g.ids["a5"], "paid", means="app", reference="ביט 5521")
    mark(g, c["id"], g.ids["a6"], "exempt")
    reported = acts(g, "payment.reported")
    assert len(reported) == 1 and reported[0]["actor_kind"] == "resident" and reported[0]["actor_ref"] == p["device_id"]
    assert reported[0]["card_id"] == g.cards["דנה לוי"]["id"] and reported[0]["unit_id"] == g.ids["a5"]
    approved = acts(g, "payment.approved")
    assert len(approved) == 1 and approved[0]["actor_kind"] == "user" and "5521" not in approved[0]["detail_json"], "no reference text"
    assert acts(g, "payment.exempt")
    parts = {part.id: part for part in registry.file_parts()}
    assert "payments" in parts
    dana = g.cards["דנה לוי"]["id"]
    tali = g.bind("tali", "tenants_treasurer", "building", g.ids["building"])
    kobi = g.bind("kobi", "tenants_committee", "building", g.ids["building"])
    assert tali and kobi
    with g.db.connection(mode="read") as conn:
        v = access.Viewer(conn, Principal("dev-joni", "joni", "joni", "dev"))
        assert parts["payments"].count(conn, v, dana) == 1
        rows, nxt = parts["payments"].page(conn, v, dana, None, 10)
        assert nxt is None and rows[0]["state"] == "paid" and rows[0]["reported_by_card"] is True
        k = access.Viewer(conn, Principal("dev-kobi", "kobi", "kobi", "dev"))
        assert parts["payments"].count(conn, k, dana) == 0 and parts["payments"].page(conn, k, dana, None, 10) == ([], None)


# ================================================================ the gate's route table

def test_the_gate_route_table_carries_the_payments_routes(g):
    rules = {(r.method, r.template): r for r in g.app.gate_family.rules}
    assert rules[("GET", "/r/api/charges")].kind == "read"
    report_rule = rules[("POST", "/r/api/charges/{row_id}/report")]
    assert report_rule.kind == "write" and report_rule.body == "json" and report_rule.max_body <= 1024
    anon = g.public(net(77))
    r = anon.get(f"/{PREFIX}/api/charges")
    assert r.status_code == 401 and r.json()["code"] == "session_required"


@pytest.mark.xfail(strict=False, reason="GATE: gate_app.build_inner zips GATE_ROUTER_MODULES with the routers that exist, so with only "
                                        "gate_payments present the feature is named 'messages'. Fixed on pilot/TENANTS-LINK-2690 (feature "
                                        "names by module, with a test for a payments-only gate); this mark goes when that fix is merged")
def test_me_names_the_payments_feature(g):
    p = resident(g)
    assert "payments" in g.get(p, "/api/me").json()["features"]


# ================================================================ the security review of 2026-12-15 (red first, then the fixes)

VECTORS = json.loads((ROOT / "contracts" / "fixtures" / "tenants_payments_card_vectors.json").read_text(encoding="utf-8"))


def test_card_and_iban_vectors_of_the_review():
    """Every vector of the shared table (the client's unit spec reads the same file): a card number is refused in every text field
    however it is written (a neighbouring number, a digit before, any separator, other digit scripts); an IBAN is refused in the title
    and the reference and allowed in the payee (the committee's own account - owner decision); ordinary references, phone numbers and
    a bank / branch / account text are never refused."""
    from smplwise.services.tenants import payments

    for v in VECTORS["card"]:
        for field in ("title", "reference", "payee"):
            assert payments.refused_text(field, v["text"]), (field, v["case"])
    for v in VECTORS["card_all_only"]:
        assert payments.refused_text("reference", v["text"]) and payments.refused_text("title", v["text"]), v["case"]
        assert not payments.refused_text("payee", v["text"]), v["case"]
    for v in VECTORS["iban"]:
        assert payments.refused_text("reference", v["text"]) and payments.refused_text("title", v["text"]), v["case"]
        assert not payments.refused_text("payee", v["text"]), ("the committee's own account is allowed in the payee", v["case"])
    for v in VECTORS["clean"]:
        for field in ("title", "reference", "payee"):
            assert not payments.refused_text(field, v["text"]), (field, v["case"])
    for v in VECTORS["clean_payee"]:
        assert not payments.refused_text("payee", v["text"]), v["case"]
    assert len(VECTORS["card"]) + len(VECTORS["card_all_only"]) + len(VECTORS["iban"]) >= 34


def test_the_text_fields_refuse_card_numbers_through_the_api(g):
    for v in VECTORS["card"]:
        for field in ("title", "payee"):
            r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, **{field: v["text"]}))
            assert r.status_code == 422 and "card_like" in r.text, (field, v["case"], r.text)
            assert v["text"] not in r.text, "a refusal never echoes the refused text"
    for v in VECTORS["iban"]:
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, title=v["text"]))
        assert r.status_code == 422 and "card_like" in r.text, (v["case"], r.text)
        create(g, payee=v["text"])
    for v in VECTORS["clean"]:
        create(g, title=v["text"])
    for v in VECTORS["clean_payee"]:
        create(g, payee=v["text"])
    c = create(g)["charge"]
    for v in (VECTORS["card"][7], VECTORS["card"][12], VECTORS["iban"][4], VECTORS["card_all_only"][0]):
        out = mark(g, c["id"], g.ids["a5"], "paid", means="transfer", reference=v["text"][:40], expect=422)
        assert "reference" in json.dumps(out) and "card_like" in json.dumps(out), (v["case"], out)
    assert g.rows("SELECT state FROM tenant_charge_units WHERE charge_id = ? AND unit_id = ?", c["id"], g.ids["a5"])[0]["state"] == "unpaid"


def test_the_payment_link_rules_of_the_review(g):
    """One https address of a named host: no user-info before the host (a look-alike), no backslash, an ASCII host with a dot
    (punycode as is), lower-case scheme like the form; a card number in the address is refused like in any text."""
    for link in VECTORS["link_ok"]:
        assert create(g, pay_link=link)["charge"]["pay_link"] == link
    for link in VECTORS["link_bad"]:
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, pay_link=link))
        assert r.status_code == 422 and "pay_link" in r.text, (link, r.text)
    for link in VECTORS["link_card"]:
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, pay_link=link))
        assert r.status_code == 422 and "card_like" in r.text, (link, r.text)


def test_the_due_date_window_of_a_new_demand(g):
    """A monthly demand: not more than one month back and not more than one year ahead (a typo such as 2016 for 2026 would open
    years of periods and a burst of overdue reminders); a one-off demand: a year either way. The calendar's end is a 422, never a 500."""
    for over in ({"recurrence": "monthly", "due_date": "2027-01-31"}, {"recurrence": "monthly", "due_date": "2016-03-10"},
                 {"recurrence": "monthly", "due_date": "2028-03-02"}, {"recurrence": "monthly", "due_date": "9999-12-31"},
                 {"recurrence": "monthly", "due_date": "0001-01-01"}, {"recurrence": "once", "due_date": "2026-02-28"},
                 {"recurrence": "once", "due_date": "2028-03-02"}, {"recurrence": "once", "due_date": "9999-12-31"}):
        r = g.c.post(f"{API}/tenants/charges", json=charge_body(g, **over))
        assert r.status_code == 422 and "due_date" in r.text and "date_window" in r.text, (over, r.status_code, r.text)
    assert g.rows("SELECT id FROM tenant_charges") == []
    monthly = create(g, recurrence="monthly", due_date="2027-02-01")["charge"]
    assert detail(g, monthly["id"])["periods"] == ["2027-03", "2027-02"]
    create(g, recurrence="monthly", due_date="2028-03-01")
    create(g, recurrence="once", due_date="2026-03-01")


def test_periods_open_a_few_at_a_time(g):
    """A demand whose first due date is far back (an old restored archive) opens at most three periods per pass - never years at once."""
    from smplwise.services.tenants import gate_payments as gp

    c = create(g, recurrence="monthly", due_date="2027-03-10")["charge"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_charges SET due_date = '2016-01-10' WHERE id = ?", (c["id"],))
    assert len(detail(g, c["id"])["periods"]) == 1 + gp.PERIODS_PER_PASS == 4
    assert len(detail(g, c["id"])["periods"]) == 7


def test_no_reminder_for_a_period_opened_after_its_due_date(g, monkeypatch):
    """Months opened late (nobody read the site, or the tab was off) are shown as late, but no delivery reminder goes out for them; a
    period opened in time keeps its reminders."""
    from smplwise.services.tenants import gate_payments as gp
    from smplwise.services.tenants import payments

    c = create(g, recurrence="monthly", due_date="2027-03-10")["charge"]
    set_today(monkeypatch, "2027-05-28")
    assert detail(g, c["id"])["periods"] == ["2027-06", "2027-05", "2027-04", "2027-03"]
    late = g.rows("SELECT period, opened_late FROM tenant_charge_units WHERE charge_id = ? AND unit_id = ? ORDER BY period", c["id"], g.ids["a5"])
    assert [(r["period"], r["opened_late"]) for r in late] == [("2027-03", 0), ("2027-04", 1), ("2027-05", 1), ("2027-06", 0)]

    def due_on(day: str) -> set[str]:
        set_today(monkeypatch, day)
        with g.db.connection(mode="read") as conn:
            return {r["period"] for r in payments.due_reminders(conn, gp.today(conn))}

    assert due_on("2027-05-29") == set(), "the April row is 49 days late, but it was opened late"
    assert due_on("2027-06-02") == {"2027-03"}, "the March row was opened in time: its weekly reminder stays"
    assert due_on("2027-06-10") == {"2027-06"}
    assert len(acts(g, "charge.created")) == 1


def test_a_demand_without_payments_or_reports_can_be_deleted(g):
    bid = g.ids["building"]
    kobi = g.bind("kobi", "tenants_committee", "building", bid)
    mara = g.bind("mara", "tenants_manager", "building", g.ids["building_b"])
    g.put_settings(buildings={bid: {"committee.payments": "committee"}})
    c = create(g)["charge"]
    assert detail(g, c["id"])["can_delete"] is True
    assert detail(g, c["id"], user="kobi")["can_delete"] is False, "only a holder who manages the building's payments"
    assert g.c.delete(f"{API}/tenants/charges/{c['id']}?revision={c['revision']}", headers=kobi).status_code == 403
    assert g.c.delete(f"{API}/tenants/charges/{c['id']}?revision={c['revision']}", headers=mara).status_code == 404
    stale = g.c.delete(f"{API}/tenants/charges/{c['id']}?revision={c['revision'] + 5}")
    assert stale.status_code == 409 and stale.json()["code"] == "tenants_charge_moved"
    r = g.c.delete(f"{API}/tenants/charges/{c['id']}?revision={c['revision']}")
    assert r.status_code == 200 and r.json() == {"ok": True, "id": c["id"]}, r.text
    assert g.rows("SELECT id FROM tenant_charges WHERE id = ?", c["id"]) == []
    assert g.rows("SELECT id FROM tenant_charge_units WHERE charge_id = ?", c["id"]) == []
    assert g.c.get(f"{API}/tenants/charges/{c['id']}").status_code == 404
    deleted = acts(g, "charge.deleted")
    assert len(deleted) == 1 and deleted[0]["building_id"] == bid and json.loads(deleted[0]["detail_json"])["charge"] == c["id"]
    assert len(audits(g, "tenants.payments.delete")) == 1


def test_a_demand_with_a_payment_or_a_report_cannot_be_deleted(g):
    p = resident(g)
    reported = create(g)["charge"]
    assert report(g, p, my_charges(g, p)["charges"][0]["id"]).status_code == 200
    mark(g, reported["id"], g.ids["a5"], "unpaid")
    assert detail(g, reported["id"])["can_delete"] is False, "a report stays a record even after it was sent back"
    exempt = create(g, title="ועד בית אפריל")["charge"]
    mark(g, exempt["id"], g.ids["a6"], "exempt")
    paid = create(g, title="ועד בית מאי")["charge"]
    mark(g, paid["id"], g.ids["a9"], "paid", means="cash", reference="קבלה 3")
    for c in (reported, exempt, paid):
        rev = detail(g, c["id"])["charge"]["revision"]
        r = g.c.delete(f"{API}/tenants/charges/{c['id']}?revision={rev}")
        assert r.status_code == 409 and r.json()["code"] == "tenants_charge_has_payments", r.text
    assert len(g.rows("SELECT id FROM tenant_charges")) == 3 and acts(g, "charge.deleted") == []


def test_the_file_part_hides_the_reporter_from_a_view_only_holder(g):
    """The resident file shows a committee holder who only sees payments the apartment's state, never which card reported - the same
    as the payments screen; a holder who manages payments sees it."""
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access, registry

    bid = g.ids["building"]
    g.bind("kobi", "tenants_committee", "building", bid)
    g.bind("tali", "tenants_treasurer", "building", bid)
    g.put_settings(buildings={bid: {"committee.payments": "committee"}})
    p = resident(g)
    create(g)
    report(g, p, my_charges(g, p)["charges"][0]["id"])
    part = {x.id: x for x in registry.file_parts()}["payments"]
    dana = g.cards["דנה לוי"]["id"]
    with g.db.connection(mode="read") as conn:
        kobi, _ = part.page(conn, access.Viewer(conn, Principal("dev-kobi", "kobi", "kobi", "dev")), dana, None, 10)
        tali, _ = part.page(conn, access.Viewer(conn, Principal("dev-tali", "tali", "tali", "dev")), dana, None, 10)
    assert len(kobi) == 1 and kobi[0]["state"] == "reported" and "reported_by_card" not in kobi[0], kobi
    assert len(tali) == 1 and tali[0]["reported_by_card"] is True


def test_i_paid_is_written_to_the_audit_log(g):
    """The resident's "I paid" leaves an audit row (content-free: the demand, the period, the new state, the device) - also when the
    setting "a report is enough" turns it into paid."""
    p = resident(g)
    first = create(g)["charge"]
    assert report(g, p, my_charges(g, p)["charges"][0]["id"], means="app").status_code == 200
    g.put_settings(values={"payments.paid_mark": "report_enough"})
    second = create(g, title="ועד בית אפריל")["charge"]
    row = [m for m in my_charges(g, p)["charges"] if m["title"] == "ועד בית אפריל"][0]
    assert report(g, p, row["id"]).status_code == 200
    rows = audits(g, "tenants.payments.report")
    assert [r["resource_id"] for r in rows] == [first["id"], second["id"]] and all(r["decision"] == "allowed" for r in rows)
    details = [json.loads(r["details_json"]) for r in rows]
    assert [d["to"] for d in details] == ["reported", "paid"] and all(d["device"] == p["device_id"] and d["period"] == "2027-03" for d in details)
    assert all(r["actor_user_id"] in (None, "") for r in rows), "a resident is not a user"
    assert "app" in rows[0]["details_json"] and "דנה" not in json.dumps(details)


def test_no_period_opens_while_the_building_tab_is_off(g, monkeypatch):
    p = resident(g)
    c = create(g, recurrence="monthly", due_date="2027-03-10")["charge"]
    g.put_settings(buildings={g.ids["building"]: {"payments.enabled": False}})
    set_today(monkeypatch, "2027-05-20")
    g.c.get(f"{API}/tenants/charges")
    assert g.get(p, "/api/charges").status_code == 404
    create(g, building_id=g.ids["building_b"], title="ועד בניין ב", recurrence="monthly", due_date="2027-05-01")
    g.c.get(f"{API}/tenants/charges")
    assert {r["period"] for r in g.rows("SELECT period FROM tenant_charge_units WHERE charge_id = ?", c["id"])} == {"2027-03"}


def test_old_debts_never_drop_off_the_residents_list(g, monkeypatch):
    """Every open row (unpaid, late, reported) is served, the oldest first; only the settled rows (paid, exempt) are cut to the newest."""
    from smplwise.services.tenants import gate_payments as gp

    monkeypatch.setattr(gp, "RESIDENT_ROWS_MAX", 2)
    p = resident(g)
    create(g, title="חוב ישן", due_date="2027-03-02")
    for i, day in enumerate(("2027-03-10", "2027-03-11", "2027-03-12")):
        c = create(g, title=f"שולם {i}", due_date=day)["charge"]
        mark(g, c["id"], g.ids["a5"], "exempt")
    create(g, title="חדש", due_date="2027-03-20")
    titles = [m["title"] for m in my_charges(g, p)["charges"]]
    assert titles[:2] == ["חוב ישן", "חדש"], titles
    assert titles[2:] == ["שולם 2", "שולם 1"], "settled rows: the newest, up to the cut"


def test_a_new_resident_sees_only_periods_from_the_move_in_month(g, monkeypatch):
    """Owner decision: a resident who moved in sees (and may report) only the periods from the month written as "lives from" on the
    card; the previous occupant's periods stay with the management. A card without a date sees every open period of the apartment."""
    from smplwise.rbac import Principal
    from smplwise.services.tenants import access, registry

    set_today(monkeypatch, "2027-01-20")
    dana = resident(g)
    ron_card = g.card("a5", "רון שושן", PHONE_D)
    ron = resident(g, PHONE_D, peer=43)
    c = create(g, recurrence="monthly", due_date="2027-01-31")["charge"]
    set_today(monkeypatch, "2027-02-20")
    assert detail(g, c["id"])["periods"] == ["2027-02", "2027-01"]
    with g.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = '2027-02-03' WHERE id = ?", (ron_card["id"],))
    assert sorted(m["period"] for m in my_charges(g, ron)["charges"]) == ["2027-02"]
    assert sorted(m["period"] for m in my_charges(g, dana)["charges"]) == ["2027-01", "2027-02"]
    january = g.rows("SELECT id FROM tenant_charge_units WHERE charge_id = ? AND unit_id = ? AND period = '2027-01'", c["id"], g.ids["a5"])[0]["id"]
    r = report(g, ron, january)
    assert (r.status_code, r.content) == uniform_404(g), "a period before the move-in is not his"
    part = {x.id: x for x in registry.file_parts()}["payments"]
    with g.db.connection(mode="read") as conn:
        v = access.Viewer(conn, Principal("dev-joni", "joni", "joni", "dev"))
        assert part.count(conn, v, ron_card["id"]) == 1
        assert [x["period"] for x in part.page(conn, v, ron_card["id"], None, 10)[0]] == ["2027-02"]
        assert part.count(conn, v, g.cards["דנה לוי"]["id"]) == 2
