"""TENANTS-DEMO-2730: Tenant Relations in demo mode (CR-READY96 demo, services/demo_mode.py + services/tenants/demo_seed.py).

The module is filled with generated data only (buildings, units, residents, inquiries, payment requests, messages) on the separate demo
file; every phone number is in the fictional test range (model.TEST_PHONE_PREFIX); nothing goes out while a demo runs (wa.send_message /
wa.send_code end `not_sent` at once, before any sender); the demo data leaves with the demo file; texts in Hebrew and English."""
from __future__ import annotations

import datetime as dt
from pathlib import Path

import pytest
from conftest import bind
from fastapi.testclient import TestClient
from tenants_wa_fake import FakeTenantsWa

from smplwise import rbac
from smplwise.db import Database
from smplwise.services import demo_mode
from smplwise.services.tenants import model, wa

API = "/api/v1"
NOW = dt.datetime(2026, 12, 18, 10, 0, tzinfo=dt.timezone.utc)
TENANT_TABLES = ("tenant_units", "tenant_cards", "tenant_inquiries", "tenant_inquiry_messages", "tenant_charges", "tenant_charge_units",
                 "tenant_messages", "tenant_message_recipients", "tenant_activity", "tenant_card_units")
REAL_NUMBER = "052-123-4567"


def _seeded(tmp_path: Path, dataset: str = "residential", scenario: str = "normal") -> Database:
    db = Database(tmp_path / "demo" / f"demo-{dataset}-{scenario}.sqlite")
    (tmp_path / "demo").mkdir(parents=True, exist_ok=True)
    db.migrate()
    with db.connection(label="test.demo.seed") as conn:
        demo_mode._seed(conn, dataset, scenario, NOW)
    return db


def _count(db: Database, table: str) -> int:
    with db.connection(mode="read") as conn:
        return conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


@pytest.fixture()
def runner(client: TestClient, settings, monkeypatch) -> TestClient:
    client.get(f"{API}/me")
    monkeypatch.setitem(rbac.ROLES, "demo_tenants", ["demo.run", "system.configure", "tenants.view", "tenants.manage", "tenants.structure",
                                                     "tenants.phones", "tenants.messages.send", "tenants.payments.view", "tenants.inbox"])
    bind(client, settings, "joni", "demo_tenants", "installation", "*")
    return client


# ---------------------------------------------------------------- the dataset

def test_the_test_range_is_one_fictional_block():
    assert model.is_test_phone(model.normalise_phone(f"+{model.TEST_PHONE_PREFIX}0123"))
    assert not model.is_test_phone(model.normalise_phone(REAL_NUMBER))
    assert not model.is_test_phone("")


@pytest.mark.parametrize("dataset", demo_mode.DATASETS)
def test_every_dataset_seeds_the_whole_module_with_test_numbers_only(tmp_path, dataset):
    db = _seeded(tmp_path, dataset)
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT value FROM settings WHERE key = 'tenants.enabled'").fetchone()[0] == "true"
        buildings = {r[0] for r in conn.execute("SELECT building_id FROM floors f JOIN tenant_units u ON u.floor_id = f.id").fetchall()}
        assert len(buildings) >= 2
        for table in ("tenant_units", "tenant_cards", "tenant_inquiries", "tenant_charges", "tenant_charge_units", "tenant_messages"):
            assert conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] > 0, table
        phones = [r[0] for r in conn.execute("SELECT phone FROM tenant_cards WHERE phone != ''").fetchall()]
        assert phones and all(model.is_test_phone(p) for p in phones), phones
        assert {r[0] for r in conn.execute("SELECT lang FROM tenant_cards")} == {"he", "en"}
        # no link, number or address of a real payee; no recipient reached anywhere but the app
        assert conn.execute("SELECT COUNT(*) FROM tenant_charges WHERE pay_link != ''").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM tenant_message_recipients WHERE reach IN ('whatsapp', 'app_whatsapp') "
                            "OR wa_state != 'none'").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM tenant_messages WHERE by_whatsapp != 0").fetchone()[0] == 0


def test_the_inquiries_and_requests_are_in_both_languages(tmp_path):
    db = _seeded(tmp_path)
    with db.connection(mode="read") as conn:
        subjects = [r[0] for r in conn.execute("SELECT subject FROM tenant_inquiries")]
        titles = [r[0] for r in conn.execute("SELECT title FROM tenant_charges")]
    for texts in (subjects, titles):
        assert any(any("א" <= ch <= "ת" for ch in s) for s in texts)
        assert any(s.isascii() for s in texts)


def test_a_new_installation_has_the_module_on_and_nothing_in_it(tmp_path):
    db = _seeded(tmp_path, scenario="new_installation")
    with db.connection(mode="read") as conn:
        assert conn.execute("SELECT value FROM settings WHERE key = 'tenants.enabled'").fetchone()[0] == "true"
    assert all(_count(db, t) == 0 for t in TENANT_TABLES)


def test_seeding_twice_changes_nothing_more(tmp_path):
    db = _seeded(tmp_path)
    before = {t: _count(db, t) for t in TENANT_TABLES}
    from smplwise.services.tenants import demo_seed

    with db.connection(label="test.demo.seed.again") as conn:
        demo_seed.seed(conn, "residential", NOW)
    assert {t: _count(db, t) for t in TENANT_TABLES} == before


# ---------------------------------------------------------------- through the product: start, use, stop

def test_the_module_works_in_the_demo_and_the_real_database_never_gets_a_row(runner: TestClient, settings):
    real = Database(settings.db_path)
    assert runner.post(f"{API}/demo/start", json={"dataset": "residential", "hours": 1}).status_code == 200
    try:
        s = runner.get(f"{API}/tenants/summary").json()
        assert len(s["buildings"]) >= 2 and all(b["cards"] > 0 for b in s["buildings"])
        st = runner.get(f"{API}/tenants/buildings/{s['buildings'][0]['id']}/structure").json()
        assert st["floors"]
        unit = next(u for f in st["floors"] for u in f["units"] if u.get("id"))
        # a new resident with a number of the test range goes in; a real-looking number is refused with the reason
        ok = runner.post(f"{API}/tenants/cards", json={"unit_id": unit["id"], "name": "Test Person", "phone": f"+{model.TEST_PHONE_PREFIX}0199"})
        assert ok.status_code == 201, ok.text
        bad = runner.post(f"{API}/tenants/cards", json={"unit_id": unit["id"], "name": "Real Person", "phone": REAL_NUMBER})
        assert bad.status_code == 422, bad.text
        assert "demo_range" in bad.text
    finally:
        assert runner.post(f"{API}/demo/stop").status_code == 200
    with real.connection(mode="read") as conn:
        assert all(conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] == 0 for t in TENANT_TABLES)
        assert (conn.execute("SELECT value FROM settings WHERE key = 'tenants.enabled'").fetchone() or ["false"])[0] != "true"
    # the demo file is deleted on stop (best effort: an open reader may still hold it on Windows) and for certain on the next start-up
    demo_mode.clear_on_boot(settings)
    assert not demo_mode.demo_dir(settings).exists()  # the demo data left with the demo file


def test_the_number_guard_is_the_demos_own(tmp_path):
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    db = _seeded(tmp_path)
    with db.connection(label="test.guard") as conn:
        unit_id = conn.execute("SELECT id FROM tenant_units WHERE kind = 'apartment' LIMIT 1").fetchone()[0]
        db.demo = True
        with pytest.raises(model.FieldInvalid) as e:
            store.create_card(conn, unit_id=unit_id, fields={"name": "Real Person", "phone": REAL_NUMBER}, actor=SYSTEM)
        assert (e.value.field, e.value.code) == ("phone", "demo_range")
        db.demo = False  # the same call outside a demo takes any valid number
        assert store.create_card(conn, unit_id=unit_id, fields={"name": "Real Person", "phone": REAL_NUMBER}, actor=SYSTEM)["phone"]


# ---------------------------------------------------------------- nothing goes out

def test_no_message_and_no_code_leaves_while_a_demo_runs(tmp_path, monkeypatch):
    db = _seeded(tmp_path)
    db.demo = True  # what demo_mode.start does to the handle
    fake = FakeTenantsWa.install(monkeypatch)
    with db.connection(mode="read") as conn:
        card_id = conn.execute("SELECT id FROM tenant_cards WHERE phone != '' LIMIT 1").fetchone()[0]
    h = wa.send_message(db, card_id=card_id, text="hello", ref="r1")
    c = wa.send_code(db, phone_key="k" * 8, code="123456", minutes=5, ref="a1")
    for handle in (h, c):
        out = handle.wait(1)
        assert out is not None and out.state == wa.NOT_SENT and out.reason == "channel_unavailable"
    assert fake.messages == [] and fake.codes == []  # not even the (faked) sending side was reached
    db.demo = False
    wa.send_message(db, card_id=card_id, text="hello", ref="r2")
    assert len(fake.messages) == 1  # outside a demo the path is unchanged


def test_the_import_preview_refuses_a_real_number_in_a_demo(tmp_path):
    """The file import reads a number through the same guard: a number outside the test block is `phone_invalid` while a demo runs."""
    import inspect

    from smplwise.services.tenants import importer, store

    assert "store.demo_phone_guard(conn, digits)" in inspect.getsource(importer._preview)
    db = _seeded(tmp_path)
    with db.connection(mode="read") as conn:
        store.demo_phone_guard(conn, model.normalise_phone("+" + model.TEST_PHONE_PREFIX + "0105"))  # the test block passes
        db.demo = True
        with pytest.raises(model.FieldInvalid):
            store.demo_phone_guard(conn, model.normalise_phone(REAL_NUMBER))
        db.demo = False
