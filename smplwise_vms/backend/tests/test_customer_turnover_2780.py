"""CUSTOMER-TURNOVER-2780 (docs/changes/CUSTOMER-TURNOVER-2780.md): one customer leaves a unit and the next one enters, in one action.

Negative first: the switch, the permissions of both sides, a preview that writes nothing, a save that is whole or not at all, two people
at once. Then the money by hand (one electricity bill, one water bill), several meters, a floor, empty days, what is missing, the undo,
and that neither customer reads anything of the other. Every name, number and reading is invented; the clock is 17 September 2026."""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import threading
import uuid
from decimal import Decimal
from pathlib import Path

import pytest
from conftest import as_user
from energy_billing_world import Clock, FakeReadings, fake_pdf, utc
from tenants_gate_world import API, PHONE_A, build_gate, net, set_switch

URL = f"{API}/customers"
WATER = f"{API}/infra/water"
OLD, NEW = "דנה לוי", "נועם חדש"
PHONE_D = "050-000-0104"
OLD_TAX, NEW_TAX = "000000067", "000000075"
AUG1, NOW = utc(2026, 7, 31, 21), utc(2026, 9, 17, 9)  # local midnight of 1 August; the clock of the tests
SEP15 = utc(2026, 9, 14, 21)  # local midnight of 15 September
AUGUST = {"from": "2026-08-01", "to": "2026-08-31"}


def a_month_later() -> dt.datetime:
    """When a draft that nobody touched since now is old enough to be cleaned away (30 days). The rows are written by the real clock, not by
    the clock of the tests: a fixed day of January 2027 was less than a month away from 26.12.2026 on."""
    return dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=31)


class World:
    """Dana holds A-5 with one electricity account; Noam's card is there already. The meters count 1 kWh an hour since 1 August."""

    def __init__(self, g, readings: FakeReadings, clock: Clock) -> None:
        self.g, self.r, self.clock, self.c, self.db, self.ids = g, readings, clock, g.c, g.db, g.ids

    # ---------------------------------------------------------------- the building blocks

    def ask(self, method: str, url: str, body: dict | None = None, user: str | None = None, expect: int | None = 200):
        r = self.c.request(method, url, json=body, headers=as_user(user) if user else {})
        assert expect is None or r.status_code == expect, f"{method} {url}: {r.status_code} {r.text}"
        return r.json() if r.content else None

    def meter(self, mid: str, name: str, wh_per_hour: int = 1000, start=AUG1, until=NOW) -> None:
        self.r.add_meter(mid, name)
        self.r.linear(mid, start, until, 1_000_000, wh_per_hour)

    def customer(self, name: str, *, billing: bool = True, **body) -> dict:
        made = self.ask("POST", URL, {"name": name, **body}, expect=201)
        return self.ask("POST", f"{URL}/{made['id']}/billing", {"revision": made["revision"]}) if billing else made

    def account(self, customer: dict, meter: str, name: str = "חשמל 5", first: str = "2026-08-01", **more) -> dict:
        return self.ask("POST", f"{API}/energy/accounts", {"name": name, "customer_id": customer["billing"]["id"], "formula": {"text": meter},
                                                           "tariff_id": self.tariff, "period_months": 1, "period_anchor_day": 1,
                                                           "first_period_start": first, **more}, expect=201)

    def draft(self, account: str, days: dict, base: str = f"{API}/energy") -> dict:
        return self.ask("POST", f"{base}/accounts/{account}/bills", {"period": days, "client_request_id": uuid.uuid4().hex}, expect=201)

    def issue(self, bill: dict, base: str = f"{API}/energy", **more) -> dict:
        return self.ask("POST", f"{base}/bills/{bill['id']}/issue", {"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex, **more})

    def stay_ends(self, holding: str, day: str | None) -> None:
        """A last day without a turnover, as older data has it: by hand it is refused in a place with a meter (CUSTOMER-FIXUPS-2790)."""
        with self.db.connection() as conn:
            conn.execute("UPDATE customer_holdings SET ends_on = ? WHERE id = ?", (day, holding))
            conn.execute("UPDATE customers SET revision = revision + 1 WHERE id = (SELECT customer_id FROM customer_holdings WHERE id = ?)", (holding,))

    # ---------------------------------------------------------------- the action

    def url(self, tail: str = "", customer: dict | None = None) -> str:
        return f"{URL}/{(customer or self.old)['id']}/turnovers{tail}"

    def body(self, **change) -> dict:
        out = {"holding_id": self.old["holdings"][0]["id"], "starts_on": "2026-09-15",
               "next": {"name": NEW, "kind": "person", "phone": PHONE_D, "tax_id": NEW_TAX, "contacts": [self.g.cards[NEW]["id"]]}}
        out.update(change)
        return {k: v for k, v in out.items() if v is not None or k == "next"}

    def preview(self, user: str | None = None, expect: int = 200, **change) -> dict:
        return self.ask("POST", self.url("/preview"), self.body(**change), user=user, expect=expect)

    def save(self, user: str | None = None, expect: int = 201, accept: bool = False, plan: str | None = None, rid: str | None = None, **change) -> dict:
        plan = plan or self.preview(**change)["plan"]
        return self.ask("POST", self.url(), {**self.body(**change), "plan": plan, "accept_missing": accept, "client_request_id": rid or uuid.uuid4().hex},
                        user=user, expect=expect)

    def undo(self, turnover: dict, user: str | None = None, expect: int = 200) -> dict:
        return self.ask("POST", self.url(f"/{turnover['id']}/undo"), user=user, expect=expect)

    # ---------------------------------------------------------------- reading back

    def next_card(self, name: str = NEW) -> dict:
        found = [c for c in self.ask("GET", URL)["items"] if c["name"] == name]
        assert len(found) == 1, found
        return self.ask("GET", f"{URL}/{found[0]['id']}")

    def accounts(self, customer: dict, base: str = f"{API}/energy") -> list[dict]:
        return self.ask("GET", f"{base}/accounts?customer_id={customer['billing']['id']}")["items"]

    def bills(self, customer: dict, base: str = f"{API}/energy") -> list[dict]:
        return self.ask("GET", f"{base}/bills?customer_id={customer['billing']['id']}")["items"]

    def dump(self) -> dict[str, list]:
        """Every row the action may touch."""
        with self.db.connection(mode="read") as conn:
            names = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").fetchall()]
            return {t: sorted(str(tuple(r)) for r in conn.execute(f"SELECT * FROM {t}").fetchall()) for t in names
                    if t == "settings" or t.startswith(("customer", "energy_", "water_", "tenant_"))}

    def state(self) -> dict[str, list]:
        """What an undo gives back: without the clocks, the counters and the log, and without what was closed."""
        skip = {"updated_at", "revision", "row_version", "id", "created_at", "snapshot_json", "create_request_id", "created_by"}
        out: dict[str, list] = {}
        with self.db.connection(mode="read") as conn:
            for t in ("customers", "customer_holdings", "customer_contacts", "energy_accounts", "energy_account_meters", "energy_bills", "energy_auto_runs",
                      "water_accounts", "water_bills", "tenant_cards", "tenant_card_units"):
                rows = [dict(r) for r in conn.execute(f"SELECT * FROM {t}").fetchall()]
                out[t] = sorted(str({k: v for k, v in r.items() if k not in skip}) for r in rows if not r.get("deleted_at"))
            out["settings"] = sorted(r[0] for r in conn.execute("SELECT key FROM settings WHERE key LIKE 'customers.%'").fetchall())
        return out


@pytest.fixture()
def w(settings, monkeypatch):
    from smplwise.services import energy_billing as eb
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services.energy_billing_provider import set_provider

    readings, clock = FakeReadings(), Clock(NOW)
    set_provider(readings)
    pdfseam.set_renderer(fake_pdf)
    monkeypatch.setattr(eb, "now_utc", clock)
    g = build_gate(settings, monkeypatch)
    g.card("a5", NEW, PHONE_D)  # registered before the customers were turned on: a card of no customer
    set_switch(g.db, "customers.enabled", True)
    world = World(g, readings, clock)
    world.meter("m5", "מונה 5")
    world.tariff = world.ask("POST", f"{API}/energy/tariffs", {"name": "תעריף לדוגמה", "price": "0.5000", "price_mode": "ex_vat",
                                                               "effective_from": "2026-01-01"}, expect=201)["id"]
    world.ask("POST", f"{API}/energy/vat-rates", {"effective_from": "2025-01-01", "rate_percent": "18"}, expect=201)
    world.old = world.customer(OLD, phone=PHONE_A, tax_id=OLD_TAX, holdings=[{"unit_id": g.ids["a5"], "starts_on": "2026-01-01"}],
                               contacts=[g.cards[OLD]["id"]])
    world.acc = world.account(world.old, "[מונה 5]")
    world.august = world.issue(world.draft(world.acc["id"], AUGUST))
    yield world
    set_provider(None)
    pdfseam.set_renderer(None)


def codes(issues: list[dict]) -> list[str]:
    return sorted({i["code"] for i in issues})


def manager_of(w, building: str = "building", name: str = "alona") -> str:
    w.g.bind(name, "tenants_manager", "building", w.ids[building])
    return name


def with_permissions(w, name: str, permissions: list[str], sensitive: list[str] = ()) -> str:
    r = w.ask("POST", f"{API}/access/roles", {"name": f"role {name}", "permissions": permissions, "sensitive": list(sensitive)}, expect=201)
    w.g.bind(name, r["id"])
    return name


# ================================================================ who may, and what a refusal says

def test_while_the_switch_is_off_there_is_nothing_here(w):
    body = {**w.body(), "plan": "x" * 64, "client_request_id": "x" * 32}
    set_switch(w.db, "customers.enabled", False)
    before = w.dump()
    for method, tail, sent in (("POST", "/preview", w.body()), ("POST", "/preview", {"bad": 1}), ("POST", "", body), ("GET", "", None), ("POST", "/t-1/undo", None)):
        assert w.ask(method, w.url(tail), sent, expect=404)["code"] == "not_found"
    assert w.dump() == before


def everything_of(w) -> list[str]:
    """What a refusal must not carry: names, numbers, amounts and ids of either side."""
    return [OLD, NEW, PHONE_A, PHONE_D, OLD_TAX, NEW_TAX, "336.00", "198.24", w.acc["id"], w.august["id"],
            w.g.cards[OLD]["id"], w.g.cards[NEW]["id"]]


@pytest.mark.parametrize("who", ["tenants_only", "bills_only", "no_amounts", "reader"])
def test_one_side_alone_never_turns_a_unit_over_and_learns_nothing(w, who):
    """The tenants' manager of the building without the bills, whoever keeps the bills without the residents, an editor of accounts who
    may not see amounts, and a reader: 403 on the preview, the save and the undo, with nothing of either side in the answer."""
    user = {"tenants_only": lambda: manager_of(w),
            "bills_only": lambda: with_permissions(w, "bilha", ["energy.view", "energy.manage"], ["energy.bills"]),
            "no_amounts": lambda: with_permissions(w, "nira", ["energy.view", "energy.manage", "tenants.view", "tenants.manage"]),
            "reader": lambda: with_permissions(w, "rina", ["energy.view", "tenants.view"], ["energy.bills"])}[who]()
    def refused(tail: str, body: dict | None) -> None:
        before = w.dump()
        r = w.c.post(w.url(tail), json=body, headers=as_user(user))
        assert r.status_code == 403, r.text
        assert [x for x in everything_of(w) if x in r.text] == [] and w.dump() == before

    refused("/preview", w.body())
    refused("", {**w.body(), "plan": w.preview()["plan"], "client_request_id": uuid.uuid4().hex})
    refused(f"/{w.save()['id']}/undo", None)
    denied = w.g.rows("SELECT action FROM audit_log WHERE decision = 'denied' AND actor_username = ?", user)
    assert len(denied) >= 3, "every refusal is in the log"


def test_a_manager_of_another_building_finds_nobody(w):
    user = manager_of(w, "building_b", "bob")
    for method, tail, body in (("POST", "/preview", w.body()), ("GET", "", None), ("POST", "/t-1/undo", None)):
        assert w.ask(method, w.url(tail), body, user=user, expect=404)["code"] == "not_found"


def test_water_asks_for_the_water_permissions_too(w, water):
    user = with_permissions(w, "wanda", ["energy.view", "energy.manage", "tenants.view", "tenants.manage", "water.view"], ["energy.bills"])
    r = w.c.post(w.url("/preview"), json=w.body(), headers=as_user(user))
    assert r.status_code == 403 and "118.95" not in r.text
    only = [{"medium": "energy", "id": w.acc["id"]}]
    assert w.ask("POST", w.url("/preview"), w.body(accounts=only), user=user)["accounts"][0]["medium"] == "energy", "without the water account he may"


def test_the_list_shows_each_reader_his_own_part(w):
    w.save()
    tenants = w.ask("GET", w.url(), user=manager_of(w))["items"][0]
    assert tenants["place"]["label"] == "5" and tenants["finals"] == [] and tenants["undo"]["possible"] is False
    assert codes(tenants["undo"]["why"]) == ["not_allowed"]
    bills = w.ask("GET", w.url(), user=with_permissions(w, "bilha", ["energy.view"], ["energy.bills"]))["items"][0]
    assert bills["finals"][0]["total"] == "198.24" and w.g.cards[OLD]["id"] not in json.dumps(bills)
    plain = w.ask("GET", w.url(), user=with_permissions(w, "vered", ["energy.view"]))["items"][0]
    assert "total" not in plain["finals"][0] and "198.24" not in json.dumps(plain)


def test_an_identity_number_is_never_in_an_answer_of_a_turnover(w):
    """The rule of the customer card (a private number is for whoever may edit him): here it is in no answer at all, also when it is the
    fact that two customers share."""
    twin = w.customer("נועה ברקת", billing=False, tax_id=NEW_TAX)
    p = w.preview()
    assert codes(p["blockers"]) == ["customer_same"] and p["same"] == [{"id": twin["id"], "energy_customer_id": None, "name": "נועה ברקת", "reasons": ["tax"]}]
    body = w.body()
    refused = w.ask("POST", w.url(), {**body, "plan": p["plan"], "client_request_id": uuid.uuid4().hex}, expect=409)
    assert refused["code"] == "customer_same" and refused["details"]["same"] == p["same"]
    body["next"]["not_same"] = [twin["id"]]
    done = w.save(next=body["next"])
    for answer in (p, refused, done, w.ask("GET", w.url())):
        assert OLD_TAX not in json.dumps(answer) and NEW_TAX not in json.dumps(answer)


# ================================================================ whole, or not at all

def test_a_preview_writes_nothing(w):
    before = w.dump()
    p = w.preview()
    assert p["ready"] is True and p["blockers"] == p["missing"] == [] and re.fullmatch(r"[0-9a-f]{64}", p["plan"])
    assert w.preview()["plan"] == p["plan"], "the same question has the same answer"
    assert w.dump() == before


@pytest.mark.parametrize("step", ["smplwise.services.energy_billing.create_account", "smplwise.services.customers.create",
                                  "smplwise.services.tenants.store.remove_card", "smplwise.services.bill_ledger.insert_draft"])
@pytest.mark.parametrize("error", ["refused", "broken"])
def test_a_step_that_fails_leaves_nothing_behind(w, monkeypatch, step, error):
    from smplwise.errors import conflict

    plan, before = w.preview()["plan"], w.dump()

    def fail(*_a, **_k):
        raise conflict("test_refused", "נכשל") if error == "refused" else RuntimeError("test")

    monkeypatch.setattr(step, fail)
    r = None
    try:
        r = w.c.post(w.url(), json={**w.body(), "plan": plan, "client_request_id": uuid.uuid4().hex})
    except RuntimeError:
        assert error == "broken"
    assert r is None or r.status_code in (409, 500)
    assert w.dump() == before


def test_a_card_that_cannot_be_updated_stops_all_of_it(w, monkeypatch):
    """The residents' cards have rules of their own: a refusal there is told as one, and nothing is half saved."""
    from smplwise.services.tenants import store

    def refuse(*_a, **_k):
        raise store.TenantsError("tenants_card_moved")

    plan = w.preview()["plan"]
    before = w.dump()
    monkeypatch.setattr(store, "update_card", refuse)
    assert w.save(plan=plan, expect=409)["code"] == "tenants_card_moved" and w.dump() == before


def test_what_changed_since_the_preview_is_shown_again_first(w):
    plan = w.preview()["plan"]
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "name": "שם אחר"})
    before = w.dump()
    assert w.save(plan=plan, expect=409)["code"] == "turnover_changed"
    assert w.dump() == before


def test_two_people_at_once_only_one_turns_the_unit_over(w):
    """The same unit, the same minute, two different people entering: one is saved, the other is told to look again."""
    other = {"name": "רות אלמוג", "kind": "person", "phone": "050-000-0105", "contacts": [w.g.cards[NEW]["id"]]}
    sends = [{**w.body(), "plan": w.preview()["plan"], "client_request_id": uuid.uuid4().hex},
             {**w.body(next=other), "plan": w.preview(next=other)["plan"], "client_request_id": uuid.uuid4().hex}]
    start, answers = threading.Barrier(2), []

    def go(body: dict) -> None:
        start.wait()
        answers.append(w.c.post(w.url(), json=body))

    threads = [threading.Thread(target=go, args=(b,)) for b in sends]
    [t.start() for t in threads]
    [t.join(60) for t in threads]
    assert sorted(r.status_code for r in answers) == [201, 409], [r.text for r in answers]
    assert next(r for r in answers if r.status_code == 409).json()["code"] in ("turnover_changed", "turnover_blocked")
    here = w.g.rows("SELECT customer_id FROM customer_holdings WHERE unit_id = ? AND ends_on IS NULL", w.ids["a5"])
    assert len(here) == 1 and len(w.ask("GET", w.url())["items"]) == 1
    assert len([b for b in w.bills(w.old) if b["state"] == "draft"]) == 1


@pytest.mark.parametrize("together", [False, True])
def test_the_same_request_twice_is_done_once(w, together):
    """A double press, or a retry after the answer was lost: the same turnover comes back."""
    body = {**w.body(), "plan": w.preview()["plan"], "client_request_id": uuid.uuid4().hex}
    answers = []
    threads = [threading.Thread(target=lambda: answers.append(w.c.post(w.url(), json=body))) for _ in range(2)]
    for t in threads:
        t.start()
        if not together:
            t.join(60)
    [t.join(60) for t in threads]
    assert [r.status_code for r in answers] == [201, 201], [r.text for r in answers]
    assert answers[0].json() == answers[1].json()
    assert len(w.ask("GET", w.url())["items"]) == 1 and len(w.accounts(w.next_card())) == 1


def test_a_request_id_of_another_customer_is_refused(w):
    rid = uuid.uuid4().hex
    w.save(rid=rid)
    other = w.customer("אלי מזרחי", billing=False, holdings=[{"unit_id": w.ids["a9"], "starts_on": "2026-01-01"}])
    body = {"holding_id": other["holdings"][0]["id"], "ends_on": "2026-09-14", "plan": "x" * 64, "client_request_id": rid}
    assert w.ask("POST", w.url("", other), body, expect=409)["code"] == "request_reused"


@pytest.mark.parametrize("change", [
    {"starts_on": "2026-13-01"}, {"ends_on": "2026-09-15"}, {"ends_on": "2026-09-20"}, {"starts_on": None}, {"next": None}, {"holding_id": None},
    {"next": {"name": NEW, "customer_id": "c"}}, {"next": {}}, {"next": {"customer_id": "c", "phone": "1"}}, {"accounts": [{"medium": "gas", "id": "x"}]}, {"zzz": 1},
])
def test_a_bad_body_is_refused(w, change):
    w.preview(expect=422, **change)


def test_a_place_that_is_not_his_is_not_found(w):
    other = w.customer("אלי מזרחי", billing=False, holdings=[{"unit_id": w.ids["a9"], "starts_on": "2026-01-01"}])
    w.preview(expect=404, holding_id=other["holdings"][0]["id"])
    w.preview(expect=404, next={"customer_id": "nope"})
    assert "ends_on" in json.dumps(w.preview(expect=422, starts_on="2025-12-31")), "he cannot leave before he came"


# ================================================================ the money, by hand

def test_the_electricity_of_who_leaves_by_hand(w):
    """1 kWh an hour. 1-14 September: 14 days x 24 h = 336.00 kWh x 0.5000 = 168.00, VAT 18% = 30.24, total 198.24."""
    before = w.g.rows("SELECT * FROM energy_bills WHERE id = ?", w.august["id"])
    a = w.preview()["accounts"][0]
    assert a["final"] == {"period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14}, "quantity": "336.00", "unit": "kWh", "total": "198.24", "bill_id": None}
    reading = {"at": "2026-09-14T21:00:00Z", "value": "2080.000", "kind": "reading"}  # 1000 + 31 x 24 + 14 x 24
    assert a["meters"] == [{"meter_id": "m5", "name": "מונה 5", "closing": reading, "opening": reading, "manual": None}]
    assert a["opens"] == {"name": "חשמל 5", "first_period_start": "2026-09-15", "tariff_name": "תעריף לדוגמה", "auto_mode": "draft"}
    done = w.save()
    final = w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}")
    assert (final["state"], final["number"], final["snapshot"]["totals"]["total"]) == ("draft", None, "198.24"), "a person issues it, never the action"
    assert done["finals"][0]["total"] == "198.24" and done["ends_on"] == "2026-09-14" and done["starts_on"] == "2026-09-15"
    assert w.g.rows("SELECT * FROM energy_bills WHERE id = ?", w.august["id"]) == before, "an issued bill never changes"
    assert w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}")["status"] == "paused"
    old = w.ask("GET", f"{URL}/{w.old['id']}")
    assert [(h["starts_on"], h["ends_on"]) for h in old["holdings"]] == [("2026-01-01", "2026-09-14")]
    new = w.next_card()
    assert [(h["unit_id"], h["starts_on"], h["ends_on"]) for h in new["holdings"]] == [(w.ids["a5"], "2026-09-15", None)] and new["billing"]["customer_number"]
    acc = w.accounts(new)
    assert [(x["name"], x["first_period_start"], x["formula"]["meter_ids"], x["tariff"]["id"], x["status"]) for x in acc] == \
        [("חשמל 5", "2026-09-15", ["m5"], w.tariff, "active")]


def test_the_two_customers_together_pay_for_the_whole_month_once(w):
    """September has 720 hours: 336 kWh of who left and 384 kWh of who entered (16 days x 24)."""
    w.save()
    w.r.linear("m5", utc(2026, 9, 17, 10), utc(2026, 10, 2, 9), 1_000_000 + 1000 * int((utc(2026, 9, 17, 10) - AUG1).total_seconds() // 3600), 1000)
    w.clock.at = utc(2026, 10, 2, 9)
    new = w.next_card()
    first = w.draft(w.accounts(new)[0]["id"], {"from": "2026-09-15", "to": "2026-09-30"})
    assert first["snapshot"]["totals"]["kwh"] == "384.00" and first["snapshot"]["customer"]["name"] == NEW
    final = next(b for b in w.bills(w.old) if b["state"] == "draft")
    issued = w.issue(final)
    assert issued["state"] == "issued" and issued["snapshot"]["totals"]["kwh"] == "336.00", "the draft of a closed account can still be issued"


@pytest.fixture()
def water(w, settings, monkeypatch):
    """A water account of Dana's: 20 litres an hour; 10.00 a cubic metre of water and 5.00 of sewage, before VAT."""
    from test_water_billing_s3 import SENSORS, feed_hourly, meter

    from smplwise.services import energy_formula as fx
    from smplwise.services import ha_sync, water_sampler
    from smplwise.services import water_billing as wb
    from smplwise.services import water_runtime as wr

    water_sampler.SAMPLER.shutdown()
    wr.reset()
    wb.reset()
    monkeypatch.setattr(wb, "now_utc", w.clock)
    wb.set_now(NOW.timestamp())
    with w.db.connection(durable=False) as conn:
        for eid, (name, state, attrs) in SENSORS.items():
            ha_sync.upsert_state(conn, {"entity_id": eid, "state": state, "attributes": {"friendly_name": name, **attrs}})
    w.ask("PUT", f"{WATER}/settings", {"water.enabled": True})
    mid = meter(w.c, "sensor.water_apt")
    feed_hourly(settings, {mid: 20}, int(AUG1.timestamp()), int(NOW.timestamp()))
    tariff = w.ask("POST", f"{WATER}/tariffs", {"name": "מים וביוב לדוגמה", "water_price": "10.00", "sewage_price": "5.00", "price_mode": "ex_vat",
                                                "effective_from": "2026-01-01"}, expect=201)
    w.water = w.ask("POST", f"{WATER}/accounts", {"name": "מים 5", "customer_id": w.old["billing"]["id"], "tariff_id": tariff["id"], "auto_mode": "off",
                                                  "formula": {"ast": fx.parse_text("[x]", {mid: "x"})}, "first_period_start": "2026-09-01"}, expect=201)
    w.water_meter = mid
    yield w.water
    water_sampler.SAMPLER.shutdown()
    wr.reset()
    wb.reset()


def test_the_water_of_who_leaves_by_hand(w, water):
    """20 l an hour x 336 h = 6.720 m3. Water 67.20 + VAT 12.10, sewage 33.60 + VAT 6.05: 118.95."""
    p = w.preview()
    a = next(x for x in p["accounts"] if x["medium"] == "water")
    assert a["final"] == {"period": {"from": "2026-09-01", "to": "2026-09-14", "days": 14}, "quantity": "6.720", "unit": "m3", "total": "118.95", "bill_id": None}
    assert (a["meters"][0]["closing"]["kind"], a["meters"][0]["closing"]) == ("reading", a["meters"][0]["opening"])
    done = w.save()
    assert sorted((f["medium"], f["total"], f["state"]) for f in done["finals"]) == [("energy", "198.24", "draft"), ("water", "118.95", "draft")]
    new = w.next_card()
    assert [(x["name"], x["first_period_start"], x["status"]) for x in w.accounts(new, WATER)] == [("מים 5", "2026-09-15", "active")]
    assert w.ask("GET", f"{WATER}/accounts/{water['id']}")["status"] == "paused"
    w.undo(done)
    assert w.ask("GET", f"{WATER}/accounts/{water['id']}")["status"] == "active" and w.bills(w.old, WATER) == []


def test_several_meters_in_one_account(w):
    """Two meters, 1 and 0.5 kWh an hour: 336 + 168 = 504.00 kWh x 0.5 = 252.00, VAT 45.36, total 297.36."""
    w.meter("m6", "מונה מזגן", 500)
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "formula": {"text": "[מונה 5] + [מונה מזגן]"}})
    a = w.preview()["accounts"][0]
    assert (a["final"]["quantity"], a["final"]["total"], [m["meter_id"] for m in a["meters"]]) == ("504.00", "297.36", ["m5", "m6"])
    w.save()
    assert w.accounts(w.next_card())[0]["formula"]["meter_ids"] == ["m5", "m6"]


def test_a_whole_floor(w):
    firm = w.customer("ענבר דפוס", kind="company", holdings=[{"floor_id": w.ids["floor3"], "starts_on": "2026-01-01"}], contacts=[w.g.cards["אלי מזרחי"]["id"]])
    w.meter("m9", "מונה קומה 3", 2000)
    acc = w.account(firm, "[מונה קומה 3]", name="ענבר דפוס - קומה 3", first="2026-09-01")
    w.old = firm
    change = {"next": {"name": "אגוז תכנון", "kind": "company"}}
    p = w.preview(**change)
    assert p["place"]["unit_id"] is None and p["place"]["floor_id"] == w.ids["floor3"] and [x["id"] for x in p["accounts"]] == [acc["id"]]
    assert [(x["name"], x["action"]) for x in p["people"]] == [("אלי מזרחי", "disconnect")], "the people of every unit on the floor"
    assert p["accounts"][0]["final"]["quantity"] == "672.00" and "ענבר" not in p["accounts"][0]["opens"]["name"], "his name does not pass on"
    w.save(**change)
    new = w.next_card("אגוז תכנון")
    assert [(h["floor_id"], h["starts_on"]) for h in new["holdings"]] == [(w.ids["floor3"], "2026-09-15")]
    assert "ענבר" not in json.dumps(w.accounts(new), ensure_ascii=False)


# ================================================================ empty days

def test_the_empty_days_are_on_nobodys_bill(w):
    """Out on the 10th, in on the 15th: 11-14 September (4 days, 96 kWh) belong to neither."""
    days = {"ends_on": "2026-09-10"}
    p = w.preview(**days)
    assert p["empty"] == {"from": "2026-09-11", "to": "2026-09-14", "days": 4}
    a = p["accounts"][0]
    assert a["empty"] == {"period": p["empty"], "quantity": "96.00", "unit": "kWh"} and a["final"]["quantity"] == "240.00"
    assert a["meters"][0]["closing"]["value"] == "1984.000" and a["meters"][0]["opening"]["value"] == "2080.000"
    w.save(**days)
    new = w.next_card()
    w.draft(w.accounts(new)[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"})
    kwh = [b["kwh"] for b in w.bills(w.old) + w.bills(new)]
    assert sorted(kwh) == ["240.00", "48.00", "744.00"], "August, 1-10 and 15-16 September; the 96 kWh between them are on no bill"


def test_a_turnover_that_is_written_days_later_has_the_readings_of_its_own_days(w, water):
    """Today is the 17th. Dana left on the 11th, Noam came on the 13th, and nobody wrote it until now. Electricity, 1 kWh an hour from
    1,000: 2,008 when she left, 2,032 when he came, 2,140 now. Her bill: 264 kWh x 0.5 = 132.00, VAT 23.76, 155.76. Water, 20 l an hour:
    5.280 m3, 52.80 + 9.50 + 26.40 + 4.75 = 93.45. The 12th is on no bill."""
    days = {"ends_on": "2026-09-11", "starts_on": "2026-09-13"}
    p = w.preview(**days)
    assert p["ready"] is True and p["blockers"] == p["missing"] == []
    empty = {"from": "2026-09-12", "to": "2026-09-12", "days": 1}
    assert p["empty"] == empty
    by = {a["medium"]: a for a in p["accounts"]}
    power, tap = by["energy"], by["water"]
    assert (power["empty"], tap["empty"]) == ({"period": empty, "quantity": "24.00", "unit": "kWh"}, {"period": empty, "quantity": "0.480", "unit": "m3"})
    [m], [t] = power["meters"], tap["meters"]
    assert (m["closing"]["value"], m["opening"]["value"]) == ("2008.000", "2032.000"), "of those days, and not 2140 of today"
    assert (m["closing"]["at"], m["opening"]["at"]) == ("2026-09-11T21:00:00Z", "2026-09-12T21:00:00Z"), "midnight here"
    assert (t["closing"]["at"], t["opening"]["at"]) == (m["closing"]["at"], m["opening"]["at"])
    assert Decimal(t["opening"]["value"]) - Decimal(t["closing"]["value"]) == Decimal("0.480")
    assert {a["medium"]: (a["final"]["period"]["to"], a["final"]["quantity"], a["final"]["total"]) for a in p["accounts"]} == {
        "energy": ("2026-09-11", "264.00", "155.76"), "water": ("2026-09-11", "5.280", "93.45")}

    w.save(**days)
    new = w.next_card()
    assert w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] == "2026-09-11" and new["holdings"][0]["starts_on"] == "2026-09-13"
    for base, kept, left, before, after in ((f"{API}/energy", "kwh", w.acc["id"], ["264.00", "744.00"], "96.00"), (WATER, "m3", water["id"], ["5.280"], "1.920")):
        [last] = [b for b in w.bills(w.old, base) if b["state"] == "draft"]
        assert w.issue(last, base=base)["state"] == "issued"
        assert sorted(b[kept] for b in w.bills(w.old, base)) == before
        [account] = w.accounts(new, base)
        assert account["first_period_start"] == "2026-09-13"
        first = w.issue(w.draft(account["id"], {"from": "2026-09-13", "to": "2026-09-16"}, base=base), base=base)
        assert first[kept] == after, "from the day he came"
        for whose, status, code in ((left, 409, "account_passed_on"), (account["id"], 422, "period_invalid")):
            r = w.ask("POST", f"{base}/accounts/{whose}/bills", {"period": {"from": "2026-09-12", "to": "2026-09-12"}, "client_request_id": uuid.uuid4().hex}, expect=status)
            assert r["code"] == code, "the empty day belongs to neither"


def test_leaving_first_and_entering_later(w):
    first = w.save(next=None, starts_on=None, ends_on="2026-09-05", accept=True)  # Noam's card is there already, and is nobody's yet
    assert first["starts_on"] is None and w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] == "2026-09-05"
    assert codes(w.preview(next=None, starts_on=None, ends_on="2026-09-06")["blockers"]) == ["already_left"]
    p = w.preview()
    assert (p["ends_on"], p["empty"]["from"], p["empty"]["to"]) == ("2026-09-05", "2026-09-06", "2026-09-14")
    assert p["accounts"][0]["final"]["bill_id"] == first["finals"][0]["bill_id"], "his last bill is there already"
    second = w.save()
    assert second["finals"] == [] and len([b for b in w.bills(w.old) if b["state"] == "draft"]) == 1
    assert w.accounts(w.next_card())[0]["first_period_start"] == "2026-09-15"
    assert codes(w.ask("GET", w.url())["items"][1]["undo"]["why"]) == ["changed_since"], "the later one is undone first"
    w.undo(second)
    w.undo(first)
    assert w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] is None


# ================================================================ what is missing, and what stands in the way

def silent_since(w, at) -> None:
    w.r.m["m5"].readings = [x for x in w.r.m["m5"].readings if x[0] <= at]


def test_a_missing_reading_is_said_and_a_manual_one_is_offered(w):
    silent_since(w, utc(2026, 9, 12, 9))
    p = w.preview()
    assert p["ready"] is False and codes(p["missing"]) == ["no_opening_reading", "not_reported"] and p["blockers"] == []
    m = p["accounts"][0]["meters"][0]
    assert m["closing"] == {"at": "2026-09-12T09:00:00Z", "value": "2020.000", "kind": "last_report"} and m["opening"]["kind"] == "none"
    assert m["manual"] == {"path": "/energy/meters/m5/manual-readings", "read_at": "2026-09-14T21:00:00Z", "unit": "kWh"}
    before = w.dump()
    refused = w.save(plan=p["plan"], expect=409)
    assert refused["code"] == "turnover_missing" and codes(refused["details"]["missing"]) == codes(p["missing"]) and w.dump() == before
    w.r.read("m5", SEP15, 2_081_000)  # somebody read the meter by hand
    again = w.preview()
    assert again["ready"] is True and again["accounts"][0]["final"]["quantity"] == "337.00" and again["plan"] != p["plan"]
    assert w.save(plan=p["plan"], accept=True, expect=409)["code"] == "turnover_changed"
    w.save()


def test_a_missing_reading_can_be_accepted(w):
    silent_since(w, utc(2026, 9, 12, 9))
    done = w.save(accept=True)
    final = w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}")
    assert final["snapshot"]["totals"]["kwh"] == "276.00", "until the last report: 11.5 days"


def test_a_meter_that_never_reported_is_missing_both_readings(w):
    w.r.add_meter("m7", "מונה חדש")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "formula": {"text": "[מונה חדש]"}})
    assert codes(w.preview()["missing"]) == ["no_closing_reading", "no_opening_reading"]


def test_what_stands_in_the_way(w):
    assert codes(w.preview(starts_on="2026-09-18")["blockers"]) == ["day_not_over"], "today is the 17th"
    assert codes(w.preview(starts_on="2026-08-20")["blockers"]) == ["billed_after"]
    blocked = w.save(starts_on="2026-08-20", expect=409)
    assert blocked["code"] == "turnover_blocked" and blocked["details"]["blockers"][0]["bill_id"] == w.august["id"]
    other = w.customer("רות אלמוג", billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-12-01", "together": True}])
    w.stay_ends(w.old["holdings"][0]["id"], "2026-11-30")
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_holdings SET together = 0 WHERE customer_id = ?", (other["id"],))
    assert codes(w.preview()["blockers"]) == ["place_held"]


def test_a_stay_that_was_to_end_later_ends_on_the_day(w):
    w.stay_ends(w.old["holdings"][0]["id"], "2026-12-31")
    done = w.save()
    assert w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] == "2026-09-14"
    w.undo(done)
    assert w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] == "2026-12-31"


def test_whoever_holds_more_places_says_which_accounts(w):
    w.ask("POST", f"{URL}/{w.old['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-01-01"})
    w.meter("m9", "מונה 9")
    second = w.account(w.old, "[מונה 9]", name="חשמל 9")
    p = w.preview()
    assert codes(p["blockers"]) == ["choose_accounts"] and [a["chosen"] for a in p["accounts"]] == [False, False] and p["accounts"][0]["final"] is None
    pick = {"accounts": [{"medium": "energy", "id": w.acc["id"]}]}
    assert [(a["id"], a["chosen"]) for a in w.preview(**pick)["accounts"]] == [(w.acc["id"], True), (second["id"], False)]
    w.save(**pick)
    assert {a["id"]: a["status"] for a in w.accounts(w.old)} == {w.acc["id"]: "paused", second["id"]: "active"}
    rest = w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["id"]
    assert codes(w.preview(accounts=[{"medium": "energy", "id": "nope"}], holding_id=rest, next={"name": "רות אלמוג"})["blockers"]) == ["account_taken"]


def test_a_bill_that_cannot_be_computed_stands_in_the_way(w):
    w.ask("POST", f"{API}/energy/tariffs", {"name": "עתידי", "price": "1", "price_mode": "ex_vat", "effective_from": "2026-09-10"}, expect=201)
    later = next(t for t in w.ask("GET", f"{API}/energy/tariffs")["items"] if t["name"] == "עתידי")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "tariff_id": later["id"]})
    p = w.preview()
    assert codes(p["blockers"]) == ["bill_failed"] and "01.09.2026" in p["blockers"][0]["text"] and p["accounts"][0]["final"] is None


def test_a_draft_of_exactly_these_days_is_replaced_and_comes_back_with_the_undo(w):
    """A draft a person made is cleaned away after a month, and nobody would bill these days again. One that goes on after the last day
    stands in the way (test_turnover_seal_2790.py)."""
    to, total = "2026-09-14", "198.24"
    draft = w.draft(w.acc["id"], {"from": "2026-09-01", "to": to})
    before = w.state()
    a = w.preview(leaving=[])["accounts"][0]
    assert [(d["bill_id"], d["period"]["to"], d["total"]) for d in a["replaces"]] == [(draft["id"], to, total)]
    assert (a["final"]["bill_id"], a["final"]["total"]) == (None, "198.24")
    done = w.save(leaving=[])
    assert [(b["period"]["to"], b["origin"]) for b in w.bills(w.old) if b["state"] == "draft"] == [("2026-09-14", "auto")]
    assert codes(w.undo(done)["not_restored"]) == ["customer_number"]
    assert [(b["period"]["to"], b["origin"]) for b in w.bills(w.old) if b["state"] == "draft"] == [(to, "manual")]
    assert w.state()["energy_bills"] == before["energy_bills"]


def test_a_customer_without_an_account_just_passes_the_unit_on(w):
    w.old = w.customer("אלי מזרחי", billing=False, holdings=[{"unit_id": w.ids["a9"], "starts_on": None}], contacts=[w.g.cards["אלי מזרחי"]["id"]])
    p = w.preview(next={"name": "רות אלמוג"})
    assert p["ready"] is True and p["accounts"] == [] and p["next"] == {"id": None, "name": "רות אלמוג", "opens_billing": False}
    w.save(next={"name": "רות אלמוג"})
    assert w.next_card("רות אלמוג")["billing"] is None, "a customer number comes with the first account"


def test_a_customer_that_exists_enters(w):
    known = w.customer("רות אלמוג", billing=False, contacts=[w.g.cards[NEW]["id"]])
    p = w.preview(next={"customer_id": known["id"]})
    assert p["next"] == {"id": known["id"], "name": "רות אלמוג", "opens_billing": True}
    w.save(next={"customer_id": known["id"]})
    after = w.ask("GET", f"{URL}/{known['id']}")
    assert after["billing"]["customer_number"] and after["holdings"][0]["starts_on"] == "2026-09-15" and len(w.accounts(after)) == 1


# ================================================================ whoever enters has an account already, and accounts that rest

def ruth(w, first: str | None = "2026-09-15", meter: str = "[מונה 5]", **more) -> tuple[dict, dict | None]:
    """A customer who exists, with an account on the meter of the unit before the turnover is told; and the body that lets her in."""
    known = w.customer("רות אלמוג", contacts=[w.g.cards[NEW]["id"]])
    return {"customer_id": known["id"], "contacts": []}, w.account(known, meter, "חשמל רות", first=first, **more) if first else None


def live(w, name: str = "רות אלמוג") -> list[dict]:
    return w.accounts(w.next_card(name))


def set_account(w, aid: str, expect: int = 200, base: str = f"{API}/energy", **change) -> dict:
    return w.ask("PATCH", f"{base}/accounts/{aid}", {"base_revision": w.ask("GET", f"{base}/accounts/{aid}")["revision"], **change}, expect=expect)


def twin(w, aid: str, name: str) -> None:
    """A second account on the same meters, from before the rule that refuses one."""
    with w.db.connection() as conn:
        row = {**dict(conn.execute("SELECT * FROM energy_accounts WHERE id = ?", (aid,)).fetchone()), "id": "twin", "name": name}
        conn.execute(f"INSERT INTO energy_accounts({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))
        conn.execute("INSERT INTO energy_account_meters SELECT 'twin', meter_id FROM energy_account_meters WHERE account_id = ?", (aid,))


def next_month(w) -> list[tuple]:
    """October came and the automatic run passed: the bills of who entered."""
    from smplwise.services import energy_billing as eb

    with w.db.connection() as conn:  # the rows were written by the real clock
        conn.execute("UPDATE energy_accounts SET created_at = '2026-09-17T09:00:00Z'")
    w.r.linear("m5", utc(2026, 9, 17, 10), utc(2026, 10, 6, 9), 2_141_000, 1000)
    w.clock.at = utc(2026, 10, 6, 9)
    eb.auto_generate(w.db)
    return [(b["period"]["from"], b["period"]["to"], b["total"]) for b in w.bills(w.next_card("רות אלמוג"))]


def test_an_account_the_next_customer_has_already_goes_on_and_no_second_one_is_opened(w):
    nxt, acc = ruth(w)
    p = w.preview(next=nxt)
    assert p["ready"] is False and p["blockers"] == [] and codes(p["missing"]) == ["account_continues"], "asked, never decided in silence"
    said = p["missing"][0]
    assert "חשמל רות" in said["text"] and "15.09.2026" in said["text"] and (said["medium"], said["account_id"]) == ("energy", acc["id"])
    assert p["accounts"][0]["opens"] is None
    assert p["accounts"][0]["continues"] == {"account_id": acc["id"], "name": "חשמל רות", "first_period_start": "2026-09-15", "auto_mode": "draft"}
    before = w.dump()
    assert codes(w.save(next=nxt, expect=409)["details"]["missing"]) == ["account_continues"] and w.dump() == before, "stopped, unless a person says so"
    done = w.save(next=nxt, accept=True)
    assert [a["id"] for a in live(w)] == [acc["id"]]
    mine = w.ask("GET", w.url(customer=w.next_card("רות אלמוג")))["items"][0]["opened"]
    assert [(o["account_id"], o["existing"]) for o in mine] == [(acc["id"], True)]
    assert next_month(w) == [("2026-09-15", "2026-09-30", "226.56")], "16 x 24 x 0.5000 and VAT, once"
    assert done["finals"][0]["total"] == "198.24"


@pytest.mark.parametrize("first", ["2026-09-01", "2026-09-20"])
def test_an_account_without_bills_begins_on_the_day_its_customer_enters(w, first):
    nxt, acc = ruth(w, first)
    before = w.state()
    assert w.preview(next=nxt)["accounts"][0]["continues"]["first_period_start"] == "2026-09-15"
    done = w.save(next=nxt, accept=True, leaving=[])
    assert live(w)[0]["first_period_start"] == "2026-09-15"
    r = w.c.post(f"{API}/energy/accounts/{acc['id']}/bills", json={"period": {"from": "2026-09-01", "to": "2026-09-16"}, "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (422, "period_invalid") and "לפני היום הראשון של קבוצת המונים" in r.json()["user_message"], "the days before are of who left"
    assert w.bills(w.next_card("רות אלמוג")) == []
    w.undo(done)
    assert live(w)[0]["first_period_start"] == first and w.state() == before


@pytest.mark.parametrize("case", ["billed", "part_of_the_meters", "two_of_them"])
def test_an_account_that_cannot_go_on_stands_in_the_way_until_it_rests(w, case):
    if case == "part_of_the_meters":
        w.meter("m9", "מונה 9")
        set_account(w, w.acc["id"], formula={"text": "[מונה 5] + [מונה 9]"})
    nxt, acc = ruth(w, "2026-09-01")
    if case == "billed":
        w.issue(w.draft(acc["id"], {"from": "2026-09-01", "to": "2026-09-10"}))
    if case == "two_of_them":
        twin(w, acc["id"], "חשמל רות ב")
    p = w.preview(next=nxt)
    assert codes(p["blockers"]) == ["account_in_the_way"] and "חשמל רות" in p["blockers"][0]["text"] and p["accounts"][0]["opens"] is None
    for i in {b["account_id"] for b in p["blockers"]}:
        set_account(w, i, status="paused")
    p = w.preview(next=nxt)
    assert p["blockers"] == [] and p["accounts"][0]["opens"]["first_period_start"] == "2026-09-15"
    w.save(next=nxt, accept=True)
    assert [a["first_period_start"] for a in live(w) if a["status"] == "active"] == ["2026-09-15"]


def test_a_bill_of_the_account_that_went_on_keeps_the_turnover(w):
    nxt, acc = ruth(w)
    done = w.save(next=nxt, accept=True)
    assert done["undo"]["possible"] is True
    w.issue(w.draft(acc["id"], {"from": "2026-09-15", "to": "2026-09-16"}))
    assert codes(w.undo(done, expect=409)["details"]["why"]) == ["bill_issued"]


def test_two_accounts_of_who_leaves_on_one_meter_never_become_two_of_the_next(w):
    twin(w, w.acc["id"], "חשמל 5 ב")
    p = w.preview()
    assert codes(p["blockers"]) == ["counted_twice"] and "חשמל 5" in p["blockers"][0]["text"] and "חשמל 5 ב" in p["blockers"][0]["text"]
    left = w.save(next=None, starts_on=None, ends_on="2026-09-14", accept=True)
    w.undo(left)
    assert {a["id"]: a["status"] for a in w.accounts(w.old)} == {w.acc["id"]: "active", "twin": "active"}, "the undo gives back what was there"
    set_account(w, "twin", status="paused")
    w.save(accept=True)
    assert len(live(w, NEW)) == 1


@pytest.mark.parametrize("base", [f"{API}/energy", WATER])
def test_a_customer_has_one_active_account_on_a_meter(w, water, base):
    mine = {f"{API}/energy": w.acc, WATER: w.water}[base]
    old = w.ask("GET", f"{base}/accounts/{mine['id']}")
    body = {"name": "עוד אחד", "customer_id": w.old["billing"]["id"], "formula": {"ast": old["formula"]["ast"]}, "tariff_id": old["tariff"]["id"], "period_months": 1,
            "period_anchor_day": 1, "first_period_start": "2026-09-01"}
    refused = w.ask("POST", f"{base}/accounts", body, expect=409)
    assert refused["code"] == "account_exists" and refused["details"]["account_id"] == mine["id"] and mine["name"] in refused["user_message"]
    set_account(w, mine["id"], base=base, status="paused")
    second = w.ask("POST", f"{base}/accounts", body, expect=201)
    assert set_account(w, mine["id"], base=base, status="active", expect=409)["code"] == "account_exists", "nor by waking the one that rested"
    other = w.customer("רות אלמוג")
    third = w.ask("POST", f"{base}/accounts", {**body, "customer_id": other["billing"]["id"]}, expect=201)
    assert set_account(w, third["id"], base=base, customer_id=w.old["billing"]["id"], expect=409)["code"] == "account_exists", "nor by moving one"
    set_account(w, second["id"], base=base, name="שם אחר")
    set_switch(w.db, "customers.enabled", False)
    w.ask("POST", f"{base}/accounts", body, expect=201)


def test_a_meter_that_is_shared_or_taken_off_is_not_counted_twice(w):
    """A main meter less the unit's own, beside the unit's own: each kWh is charged once. The same for two halves."""
    w.meter("m1", "מונה ראשי")
    w.account(w.old, "[מונה ראשי] - [מונה 5]", name="שאר הקומה")
    other = w.customer("רות אלמוג")
    w.account(other, "[מונה 5] * 0.5", name="חצי")
    w.account(other, "[מונה 5] * 0.5", name="חצי שני")
    r = w.c.post(f"{API}/energy/accounts", json={"name": "עוד", "customer_id": other["billing"]["id"], "formula": {"text": "[מונה 5] * 0.5"}, "tariff_id": w.tariff,
                                                 "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01"})
    assert (r.status_code, r.json()["code"]) == (409, "account_exists")
    p = w.preview()
    assert p["blockers"] == [] and [a["opens"]["name"] for a in p["accounts"]] == ["חשמל 5", "שאר הקומה"]


def test_an_account_that_rests_is_said_and_is_closed_with_the_others(w):
    set_account(w, w.acc["id"], status="paused")
    before = w.state()
    p = w.preview()
    a = p["accounts"][0]
    assert (a["id"], a["paused"], a["chosen"], a["final"], a["opens"]) == (w.acc["id"], True, True, None, None)
    assert [(i["code"], i["account_id"]) for i in p["missing"]] == [("account_paused", w.acc["id"])] and p["next"]["opens_billing"] is False
    assert "חשמל 5" in p["missing"][0]["text"] and "14.09.2026" in p["missing"][0]["text"]
    done = w.save(accept=True, leaving=[])
    assert done["finals"] == [] and w.next_card()["billing"] is None
    assert set_account(w, w.acc["id"], status="active", expect=409)["code"] == "account_passed_on"
    r = w.c.post(f"{API}/energy/accounts/{w.acc['id']}/bills", json={"period": {"from": "2026-09-15", "to": "2026-09-16"}, "client_request_id": uuid.uuid4().hex})
    assert (r.status_code, r.json()["code"]) == (409, "account_passed_on"), "never the days of the next customer"
    w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"})  # his own days can still be billed by hand
    draft = next(b for b in w.bills(w.old) if b["state"] == "draft")
    w.ask("DELETE", f"{API}/energy/bills/{draft['id']}?row_version={draft['row_version']}", expect=204)
    w.undo(done)
    assert w.state() == before
    set_account(w, w.acc["id"], status="active")
    assert w.preview()["ready"] is True


def test_an_account_that_rests_beside_the_one_that_is_billed_is_closed_too(w):
    set_account(w, w.acc["id"], status="paused")
    now = w.account(w.old, "[מונה 5]", name="חשמל 5 חדש", first="2026-09-01")
    p = w.preview()
    assert {a["id"]: (a["paused"], bool(a["final"]), bool(a["opens"])) for a in p["accounts"]} == {w.acc["id"]: (True, False, False), now["id"]: (False, True, True)}
    assert p["missing"] == [] and p["ready"] is True, "the meter is billed by the other one"
    w.save()
    assert set_account(w, w.acc["id"], status="active", expect=409)["code"] == "account_passed_on" and len(live(w, NEW)) == 1


def test_an_account_that_rests_passes_on_with_the_meter_when_only_the_other_was_chosen(w):
    w.ask("POST", f"{URL}/{w.old['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-01-01"})
    set_account(w, w.acc["id"], status="paused")
    now = w.account(w.old, "[מונה 5]", name="חשמל 5 חדש", first="2026-09-01")
    pick = {"accounts": [{"medium": "energy", "id": now["id"]}]}
    assert {a["id"]: a["chosen"] for a in w.preview(**pick)["accounts"]} == {w.acc["id"]: True, now["id"]: True}


def test_an_account_that_rested_opens_none_for_who_enters_later(w):
    set_account(w, w.acc["id"], status="paused")
    now = w.account(w.old, "[מונה 5]", name="חשמל 5 חדש", first="2026-09-01")
    w.save(next=None, starts_on=None, ends_on="2026-09-10", accept=True)  # Noam's card is there already, and is nobody's yet
    p = w.preview()
    assert p["ready"] is True and {a["id"]: bool(a["opens"]) for a in p["accounts"] if a["chosen"]} == {now["id"]: True}
    w.save()
    assert len(live(w, NEW)) == 1


@pytest.mark.parametrize("alone", [True, False])
def test_the_mark_together_is_of_two_who_are_there_and_not_of_the_place(w, alone):
    """Ruth shared the unit with Dana. Whoever enters instead of her shares it only while Dana is still there."""
    unit = w.ids["a5"]
    second = w.customer("רות אלמוג", billing=False, holdings=[{"unit_id": unit, "starts_on": "2026-02-01", "together": True}])
    if alone:
        w.save(next=None, starts_on=None, ends_on="2026-09-10", accept=True)
    body = {"holding_id": second["holdings"][0]["id"], "starts_on": "2026-09-15", "next": {"name": "גיא שקד", "contacts": []}}
    p = w.ask("POST", w.url("/preview", second), body)
    w.ask("POST", w.url("", second), {**body, "plan": p["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, expect=201)
    assert w.next_card("גיא שקד")["holdings"][0]["together"] is (not alone)


def test_whoever_enters_while_the_other_stays_shares_the_unit(w):
    w.customer("רות אלמוג", billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-02-01", "together": True}])
    w.save()
    assert w.next_card()["holdings"][0]["together"] is True


def test_a_customer_who_joined_since_is_not_written_over_by_the_undo(w):
    done = w.save()
    w.customer("רות אלמוג", billing=False, holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-09-16", "together": True}])
    state = w.ask("GET", w.url())["items"][0]["undo"]
    assert (state["possible"], codes(state["why"])) == (False, ["changed_since"]) and w.undo(done, expect=409)["code"] == "turnover_kept"


def test_a_contact_of_another_unit_can_enter(w):
    eli = w.g.cards["אלי מזרחי"]
    p = w.preview(next={"name": "חברה לדוגמה", "kind": "company", "contacts": [eli["id"]]})
    assert [(x["name"], x["unit_label"], x["action"]) for x in p["people"] if x["side"] == "entering"] == [("אלי מזרחי", "9", "stay")]


@pytest.mark.parametrize("turned", [False, True])
def test_a_draft_a_person_made_is_still_billed_after_the_turnover(w, turned):
    """An older draft by hand is removed after a month, but not while it is the only one that bills the days of a cancelled bill: the account
    has the same draft before a turnover (BILL-DRAFT-CLEANUP-2800) and after it."""
    from smplwise.services import energy_billing as eb

    with w.db.connection() as conn:
        conn.execute("UPDATE energy_accounts SET created_at = '2026-07-20T09:00:00Z'")
    w.ask("POST", f"{API}/energy/bills/{w.august['id']}/void", {"row_version": w.august["row_version"], "reason": "טעות"})
    hand = w.draft(w.acc["id"], AUGUST)
    if turned:
        p = w.preview()
        assert [(i["code"], i["bill_id"], i["days"]["to"]) for i in p["missing"]] == [("draft_waits", hand["id"], "2026-08-31")]
        assert "חשמל 5" in p["missing"][0]["text"] and "01.08.2026" in p["missing"][0]["text"]
        w.save(accept=True)
    w.clock.at = utc(2026, 10, 6, 9)
    eb.auto_generate(w.db)
    w.clock.at = utc(2027, 1, 25, 9)
    eb.retention(w.db, None, now=a_month_later())
    eb.auto_generate(w.db)
    august = [b for b in w.bills(w.old) if b["state"] == "draft" and b["period"]["from"] == "2026-08-01"]
    assert [(b["period"]["to"], b["id"] == hand["id"]) for b in august] == [("2026-08-31", True)]


def test_a_correction_that_was_left_is_cleaned_away_also_after_a_turnover(w):
    """Its days are on the bill it was to correct."""
    from smplwise.services import energy_billing as eb

    fix = w.ask("POST", f"{API}/energy/bills/{w.august['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=None)
    assert fix.get("state") == "draft", fix
    w.save(accept=True)
    eb.retention(w.db, None, now=a_month_later())
    assert [b["state"] for b in w.bills(w.old) if b["period"]["from"] == "2026-08-01"] == ["issued"]


# ================================================================ the undo

def test_the_undo_gives_everything_back(w):
    before = w.state()
    done = w.save(leaving=[])
    assert done["undo"]["possible"] is True and w.state() != before
    assert w.undo(done)["id"] == done["id"]
    assert w.state() == before and w.ask("GET", w.url())["items"] == []
    w.undo(done, expect=404)
    w.save()


def test_after_a_bill_was_issued_there_is_no_way_back(w):
    done = w.save()
    w.issue(w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}"))
    state = w.ask("GET", w.url())["items"][0]
    assert state["finals"][0]["state"] == "issued" and state["undo"]["possible"] is False and codes(state["undo"]["why"]) == ["bill_issued"]
    before = w.dump()
    refused = w.undo(done, expect=409)
    assert refused["code"] == "turnover_kept" and codes(refused["details"]["why"]) == ["bill_issued"] and w.dump() == before


def test_a_bill_issued_to_who_entered_keeps_the_turnover_too(w):
    done = w.save()
    mine = w.ask("GET", w.url(customer=w.next_card()))["items"][0]["undo"]
    assert (mine["possible"], codes(mine["why"]), mine["permanent"]) == (False, ["other_card"], []), "his card says nothing of who left"
    w.issue(w.draft(w.accounts(w.next_card())[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"}))
    assert codes(w.undo(done, expect=409)["details"]["why"]) == ["bill_issued"]


@pytest.mark.parametrize("whose", ["leaving", "entering"])
def test_a_bill_that_was_cancelled_does_not_hold_the_turnover(w, whose):
    """A cancelled bill asks nobody for money. It stays on the list with its number, and the undo gives everything else back."""
    first = w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"})
    done = w.save(leaving=[])
    if whose == "leaving":
        bill = w.issue(w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}"))
    else:
        bill = w.issue(w.draft(w.accounts(w.next_card())[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"}))
    assert codes(w.undo(done, expect=409)["details"]["why"]) == ["bill_issued"]
    w.ask("POST", f"{API}/energy/bills/{bill['id']}/void", {"row_version": bill["row_version"], "reason": "ההחלפה נרשמה בטעות"})
    now = w.ask("GET", w.url())["items"][0]["undo"]
    assert (now["possible"], now["why"]) == (True, [])
    w.undo(done)
    kept = w.ask("GET", f"{API}/energy/bills/{bill['id']}")
    assert (kept["state"], kept["number"], kept["snapshot"]) == ("void", bill["number"], bill["snapshot"])
    assert [a["status"] for a in w.accounts(w.old)] == ["active"] and w.ask("GET", f"{URL}/{w.old['id']}")["holdings"][0]["ends_on"] is None
    [back] = [b for b in w.bills(w.old) if b["state"] == "draft"]
    assert back["period"] == first["period"] and NEW not in [c["name"] for c in w.ask("GET", URL)["items"]]


def test_what_was_changed_by_hand_since_is_not_overwritten(w):
    done = w.save()
    new = w.next_card()
    w.stay_ends(new["holdings"][0]["id"], "2026-12-31")
    assert codes(w.undo(done, expect=409)["details"]["why"]) == ["changed_since"]


def test_a_new_account_that_was_given_to_somebody_else_since_is_not_deleted(w):
    done = w.save()
    new = w.accounts(w.next_card())[0]
    other = w.customer("אלי מזרחי")
    with w.db.connection() as conn:  # by hand it is refused (test_account_customer_change_2790.py)
        conn.execute("UPDATE energy_accounts SET customer_id = ?, revision = revision + 1 WHERE id = ?", (other["billing"]["id"], new["id"]))
    assert codes(w.undo(done, expect=409)["details"]["why"]) == ["changed_since"]


def test_the_undo_keeps_a_customer_who_got_more_since(w):
    done = w.save()
    new = w.next_card()
    w.ask("POST", f"{URL}/{new['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-09-15"})
    w.undo(done)
    assert [h["unit_id"] for h in w.next_card()["holdings"]] == [w.ids["a9"]]


# ================================================================ neither reads anything of the other

def of_the_card(w, customer: dict) -> dict[str, str]:
    """What the customer card, the strip of a unit and the list of customers show of him. The strip says on purpose who held the unit
    before, as a line of its own: a name and the days, which is taken out here after it was checked."""
    out = {"parts": w.ask("GET", f"{URL}/{customer['id']}/parts"), "overview": [c for c in w.ask("GET", f"{URL}/overview")["items"] if c["id"] == customer["id"]]}
    assert len(out["overview"]) == 1
    for unit_id in {h["unit_id"] for h in customer["holdings"] if h["unit_id"] and h["running"]}:
        strip = w.ask("GET", f"{URL}/units/{unit_id}")
        assert strip["customer"]["id"] == customer["id"] and strip["others"] == 0
        assert strip["before"] is None or set(strip["before"]) == {"id", "name", "starts_on", "ends_on"}
        out[f"unit {unit_id}"] = {k: v for k, v in strip.items() if k != "before"}
    return {k: json.dumps(v, ensure_ascii=False) for k, v in out.items()}


def reads(w, customer: dict, card: str | None) -> dict[str, str]:
    """Every answer that serves one customer's data, as text."""
    urls = [f"{URL}/{customer['id']}", f"{URL}/{customer['id']}/turnovers", *([f"{API}/tenants/cards/{card}"] if card else [])]
    for base, on in ((f"{API}/energy", True), (WATER, hasattr(w, "water"))):
        if not on:
            continue
        eid = customer["billing"]["id"]
        urls += [f"{base}/customers/{eid}", f"{base}/accounts?customer_id={eid}", f"{base}/bills?customer_id={eid}"]
        for a in w.accounts(customer, base):
            urls += [f"{base}/accounts/{a['id']}{tail}" for tail in ("", "/history?past=24", "/status", "/bills")]
        for b in w.bills(customer, base):
            urls += [f"{base}/bills/{b['id']}", f"{base}/bills/{b['id']}/events"]
    return {**of_the_card(w, customer), **{u: json.dumps(w.ask("GET", u), ensure_ascii=False) for u in urls}}


def test_neither_customer_reads_anything_of_the_other(w, water):
    done = w.save()
    old, new = w.ask("GET", f"{URL}/{w.old['id']}"), w.next_card()
    for base in (f"{API}/energy", WATER):
        w.draft(w.accounts(new, base)[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"}, base)

    def marks(customer: dict, name: str, phone: str, tax: str) -> list[str]:
        own = [customer["id"], customer["billing"]["id"], name, phone, tax, w.g.cards[name]["id"]]
        for base in (f"{API}/energy", WATER):
            own += [x["id"] for x in w.accounts(customer, base) + w.bills(customer, base)]
        return own

    of_old, of_new = marks(old, OLD, PHONE_A, OLD_TAX), marks(new, NEW, PHONE_D, NEW_TAX)
    for customer, card, foreign in ((new, w.g.cards[NEW]["id"], of_old), (old, None, of_new)):  # the card of who left was removed
        for url, text in reads(w, customer, card).items():
            assert [x for x in foreign if x in text] == [], url
    assert done["next"] is None and done["opened"] == [], "her side of the turnover does not name who came"


def test_the_list_and_the_log_of_one_customer_say_nothing_of_the_other(w, water):
    """The list of turnovers for whoever keeps the residents only (no bills), and the audit log: closed to him, and no row of it ties one
    customer to the other or carries a name or an amount."""
    everything = f"{API}/audit?prefix=&limit=500"
    before = {r["id"] for r in w.ask("GET", everything)["rows"]}
    w.save()
    old, new = w.ask("GET", f"{URL}/{w.old['id']}"), w.next_card()

    def marks(customer: dict, name: str, phone: str, tax: str) -> list[str]:
        return [customer["id"], customer["billing"]["id"], customer["holdings"][0]["id"], name, phone, tax, w.g.cards[name]["id"],
                *(x["id"] for base in (f"{API}/energy", WATER) for x in w.accounts(customer, base) + w.bills(customer, base))]

    of_old, of_new, money = marks(old, OLD, PHONE_A, OLD_TAX), marks(new, NEW, PHONE_D, NEW_TAX), ["198.24", "118.95", "336.00", "6.720"]
    tenants = manager_of(w)
    assert w.ask("GET", everything, user=tenants, expect=403)["code"], "the audit log is the system administrators'"
    for customer, own, foreign in ((new, of_new, of_old), (old, of_old, of_new)):
        listed = json.dumps(w.ask("GET", w.url(customer=customer), user=tenants), ensure_ascii=False)
        assert customer["id"] in listed and [x for x in foreign + money if x in listed] == []
        assert [x for x in own if x in listed and x not in (customer["id"], customer["name"], customer["holdings"][0]["id"])] == [], "no account and no bill either"
        rows = w.ask("GET", f"{API}/audit?prefix=customers.turnover&resource_id={customer['id']}")["rows"]
        logged = json.dumps(rows, ensure_ascii=False)
        assert len(rows) == 1 and [x for x in foreign + money + [customer["name"]] if x in logged] == []
    made = json.dumps([r for r in w.ask("GET", everything)["rows"] if r["id"] not in before], ensure_ascii=False)
    assert "customers.turnover" in made and [x for x in [OLD, NEW, PHONE_A, PHONE_D, OLD_TAX, NEW_TAX, *money] if x in made] == [], "ids and codes only"


def test_consumption_of_the_other_is_not_in_the_history_nor_on_the_paper(w, water):
    """The history of an account and the chart of a bill reach back to earlier periods of the same meter: they stop at the turnover."""
    w.save()
    new = w.next_card()
    for base, kept in ((f"{API}/energy", w.acc["id"]), (WATER, water["id"])):
        aid = w.accounts(new, base)[0]["id"]
        w.clock.at = utc(2026, 10, 3, 9)
        mine = w.ask("GET", f"{base}/accounts/{aid}/history?past=24")
        assert mine["periods"] and min(p["from"] for p in mine["periods"]) == "2026-09-15"
        theirs = w.ask("GET", f"{base}/accounts/{kept}/history?past=24")
        assert theirs["periods"] and max(p["to"] for p in theirs["periods"]) == "2026-09-14", "the month of the turnover ends with her last day"
        assert w.ask("GET", f"{base}/accounts/{kept}/status")["period"] is None, "a closed account has no open period"
    w.clock.at = NOW
    paper = w.draft(w.accounts(new)[0]["id"], {"from": "2026-09-15", "to": "2026-09-16"})["snapshot"]
    assert paper["history"]["previous"] == [] and paper["history"]["same_period_last_year"] is None


# ================================================================ the days of a meter on the customer card

def on_card(w, customer: dict) -> list[tuple]:
    return [(m["utility"], m["name"], m["starts_on"], m["ends_on"]) for m in w.ask("GET", f"{URL}/{customer['id']}/parts")["meters"]]


def known_meter(w, mid: str = "m5", name: str = "מונה 5") -> None:
    """The fake readings have no row for a meter, and the card names the meters by theirs."""
    at = "2026-01-01T08:00:00Z"
    with w.db.connection() as conn:
        conn.execute("INSERT OR IGNORE INTO energy_meters(id, source_ref, display_name, unit, unit_factor, status, created_at, updated_at) VALUES (?, ?, ?, 'kWh', 1000, 'active', ?, ?)",
                     (mid, f"sensor.{mid}", name, at, at))


def test_a_meter_has_the_days_it_counted_for_the_customer(w, water):
    """The meter goes on counting for the next customer. Hers ends on her last day, his begins on his first, and the strip of the unit has
    only what counts for the customer of today."""
    known_meter(w)
    name = w.ask("GET", f"{WATER}/meters/{w.water_meter}")["display_name"]
    assert sorted(on_card(w, w.old)) == sorted([("power", "מונה 5", "2026-01-01", None), ("water", name, "2026-01-01", None)]), "since she holds the unit"
    done = w.save()
    new = w.next_card()
    assert sorted(on_card(w, w.old)) == sorted([("power", "מונה 5", "2026-01-01", "2026-09-14"), ("water", name, "2026-01-01", "2026-09-14")])
    his = sorted([("power", "מונה 5", "2026-09-15", None), ("water", name, "2026-09-15", None)])
    assert sorted(on_card(w, new)) == his
    strip = w.ask("GET", f"{URL}/units/{w.ids['a5']}")
    assert strip["customer"]["id"] == new["id"] and sorted((m["utility"], m["name"], m["starts_on"], m["ends_on"]) for m in strip["meters"]) == his
    w.undo(done)
    assert {m[3] for m in on_card(w, w.old)} == {None}, "after an undo it counts for her again"


def test_a_meter_that_counted_twice_for_him_is_there_twice(w):
    """She leaves on 14 September, he leaves on 16 September, and she is back."""
    known_meter(w)
    w.save()
    new = w.next_card()
    w.ask("POST", w.url(customer=new), {**(body := {"holding_id": new["holdings"][0]["id"], "starts_on": "2026-09-17", "next": {"customer_id": w.old["id"]}}),
                                        "plan": w.ask("POST", w.url("/preview", new), body)["plan"], "accept_missing": True, "client_request_id": uuid.uuid4().hex}, expect=201)
    assert on_card(w, w.old) == [("power", "מונה 5", "2026-01-01", "2026-09-14"), ("power", "מונה 5", "2026-09-17", None)]
    assert on_card(w, new) == [("power", "מונה 5", "2026-09-15", "2026-09-16")]


def test_a_customer_who_left_without_a_turnover(w):
    """The account was not closed. While nobody else has the meter it is still billed to her; once it counts for somebody else, or her
    account rests, her days end with her stay - and not while she holds another place."""
    known_meter(w)
    hold = w.old["holdings"][0]["id"]

    def card() -> dict:
        return w.ask("GET", f"{URL}/{w.old['id']}")

    w.stay_ends(hold, "2026-09-10")
    assert on_card(w, w.old) == [("power", "מונה 5", "2026-01-01", None)], "nobody took the meter: it is still billed to her"
    other = w.customer("רות אלמוג", holdings=[{"unit_id": w.ids["a5"], "starts_on": "2026-09-11"}])
    w.account(other, "[מונה 5]", "חשמל רות", first="2026-09-11")
    assert on_card(w, w.old) == [("power", "מונה 5", "2026-01-01", "2026-09-10")] and on_card(w, other) == [("power", "מונה 5", "2026-09-11", None)]
    w.ask("POST", f"{URL}/{w.old['id']}/holdings", {"unit_id": w.ids["a9"], "starts_on": "2026-09-11"})
    assert on_card(w, w.old)[0][3] is None, "she holds another place, and nobody knows which place a meter is in"


def test_an_account_that_rests_ends_with_the_stay(w):
    known_meter(w)
    card = w.ask("GET", f"{URL}/{w.old['id']}")
    w.stay_ends(card["holdings"][0]["id"], "2026-09-10")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}")["revision"], "status": "paused"})
    assert on_card(w, w.old) == [("power", "מונה 5", "2026-01-01", "2026-09-10")]


def moved_in(w, base: str, first: str | None = "2026-09-11") -> dict:
    """Ruth is in the unit from `first`, after Dana left on 10 September; nobody used the turnover. Her account counts the same meter."""
    hold = w.old["holdings"][0]["id"]
    w.stay_ends(hold, "2026-09-10")
    other = w.customer("רות אלמוג", holdings=[{"unit_id": w.ids["a5"], "starts_on": first}] if first else [])
    if base == WATER:
        old = w.ask("GET", f"{WATER}/accounts/{w.water['id']}")
        return w.ask("POST", f"{WATER}/accounts", {"name": "מים רות", "customer_id": other["billing"]["id"], "tariff_id": old["tariff"]["id"], "auto_mode": "off",
                                                   "formula": {"text": old["formula"]["text"]}, "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-11"}, expect=201)
    return w.account(other, "[מונה 5]", "חשמל רות", first="2026-09-11")


@pytest.mark.parametrize("known_day", [True, False])
@pytest.mark.parametrize("base", [f"{API}/energy", WATER])
def test_the_history_of_an_account_begins_when_its_customer_entered(w, water, base, known_day):
    """An account that was opened without a turnover, on a meter that counted for whoever was there before: the days before are not in its
    history, in the comparison, nor in the chart on the paper. The same when nobody wrote down when she entered."""
    account = moved_in(w, base, "2026-09-11" if known_day else None)
    month_is_over(w)
    got = w.ask("GET", f"{base}/accounts/{account['id']}/history")
    assert [p["from"] for p in got["periods"]][:1] == ["2026-09-11"], [p["from"] for p in got["periods"]]
    if base != WATER:
        assert got["comparison"]["previous"] == [] and got["comparison"]["same_period_last_year"] is None
    bill = w.draft(account["id"], {"from": "2026-09-11", "to": "2026-09-30"}, base)
    assert (bill["snapshot"].get("history") or {"previous": []})["previous"] == []


def test_the_first_day_that_was_typed_late_can_still_be_corrected(w):
    """Only what is shown is cut: nothing is written, so an innocent correction is not refused."""
    account = moved_in(w, f"{API}/energy")
    fixed = w.ask("PATCH", f"{API}/energy/accounts/{account['id']}", {"base_revision": account["revision"], "first_period_start": "2026-09-05"})
    assert fixed["first_period_start"] == "2026-09-05"


def test_an_account_nobody_was_before_keeps_its_whole_history(w):
    """She holds the unit since January and the account was opened in September: August is hers."""
    w.r.add_meter("m8", "מונה מחסן")
    w.r.linear("m8", AUG1, NOW, 0, 1000)
    account = w.account(w.old, "[מונה מחסן]", "מחסן", first="2026-09-01")
    month_is_over(w)
    assert w.ask("GET", f"{API}/energy/accounts/{account['id']}/history")["periods"][0]["from"] == "2026-08-01"
    set_switch(w.db, "customers.enabled", False)
    assert w.ask("GET", f"{API}/energy/accounts/{account['id']}/history")["periods"][0]["from"] == "2026-08-01"


@pytest.mark.parametrize("url", ["energy/meters/m5/series", "energy/meters/m5/readings", "energy/consumption?meter_ids=m5&from=2026-09-01T00:00:00Z&to=2026-09-10T00:00:00Z",
                                 "infra/water/meters/{water}/series", "infra/water/meters/{water}/readings",
                                 "infra/water/consumption?meter_ids={water}&from=2026-09-01T00:00:00Z&to=2026-09-10T00:00:00Z"])
def test_the_readings_of_a_meter_know_no_customer_and_are_for_the_staff_only(w, water, url):
    """They are read for the whole site, with its own permission: neither a manager of the residents nor a resident gets them."""
    known_meter(w)
    path = f"{API}/{url.format(water=w.water_meter)}"
    assert w.c.get(path).status_code == 200
    assert w.c.get(path, headers=as_user(manager_of(w))).status_code == 403
    noam = w.g.pair(PHONE_D)
    w.g.session(noam)
    r = w.g.get(noam, path)
    assert r.status_code in (401, 403, 404) and "kwh" not in r.text and "m3" not in r.text


# ================================================================ the paper of a final bill

GOLDEN = Path(__file__).parent / "fixtures" / "regular_bill_2780_golden.json"
FINAL_TITLE = {f"{API}/energy": "חשבון סופי לצריכת חשמל ודרישת תשלום", WATER: "חשבון סופי לצריכת מים ודרישת תשלום"}
NEXT_BILL = ("בחשבון הבא", "next bill")


def month_is_over(w) -> None:
    """3 October; the meters reported until 17 September, 12:00 here."""
    w.clock.at = utc(2026, 10, 3, 9)


def finals(w, done: dict) -> dict[str, dict]:
    base = {"energy": f"{API}/energy", "water": WATER}
    return {base[f["medium"]]: w.ask("GET", f"{base[f['medium']]}/bills/{f['bill_id']}") for f in done["finals"]}


def notes(bill: dict, key: str = "text_he") -> dict[str, str]:
    return {n["code"]: n[key] for n in bill["notes"]}


def printed(bill: dict) -> str:
    """The text of the file of an electricity bill (the PDF is made of this page; a water bill has no file yet)."""
    from smplwise.services.bill_pdf_html import build_html
    from smplwise.services.bill_pdf_model import BillSnapshot

    return re.sub(r"<[^>]+>", "", build_html(BillSnapshot.from_billing_snapshot(bill["snapshot"]), False))


def test_the_last_bill_says_that_it_is_the_last(w, water):
    done = w.save()
    for base, bill in finals(w, done).items():
        assert bill["snapshot"]["doc"]["title_he"] == FINAL_TITLE[base]
        assert notes(bill)["final_bill"] == "חשבון סופי: הצריכה מחויבת עד 14.09.2026, ואחרי היום הזה החשבון סגור."
        assert "meter_not_reporting" not in notes(bill)
        if base != WATER:
            assert "חשבון סופי לצריכת חשמל" in printed(bill) and "14.09.2026, ואחרי היום הזה" in printed(bill)
        issued = w.issue(bill, base)
        assert (issued["snapshot"]["doc"], notes(issued)) == (bill["snapshot"]["doc"], notes(bill)), "the bill that is sent says it too"
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    for bill in finals(w, done).values():
        assert notes(bill, "text")["final_bill"] == "Final bill: the usage is charged until 14.09.2026, and the account is closed after that day."


def test_the_last_bill_never_promises_another_one(w, water):
    """Both meters were silent from 17 September; the unit passed on 1 October."""
    month_is_over(w)
    done = w.save(accept=True, starts_on="2026-10-01")
    for base, bill in finals(w, done).items():
        said = notes(bill)["meter_not_reporting"]
        assert "החשבון נסגר לפי הקריאה האחרונה שהתקבלה, ב-17.09.2026 12:00." in said
        assert [x for x in NEXT_BILL if x in json.dumps(bill, ensure_ascii=False)] == [], base
        if base != WATER:
            assert "17.09.2026 12:00" in printed(bill) and [x for x in NEXT_BILL if x in printed(bill)] == []
        again = w.ask("POST", f"{base}/bills/{bill['id']}/recalculate", {"row_version": bill["row_version"]})
        assert (again["snapshot"]["doc"], notes(again)) == (bill["snapshot"]["doc"], notes(bill)), "computed again it stays a final bill"
        issued = w.issue(again, base)
        fixed = w.ask("POST", f"{base}/bills/{issued['id']}/correct", {"client_request_id": uuid.uuid4().hex}, expect=201)
        assert fixed["snapshot"]["doc"] == bill["snapshot"]["doc"] and notes(fixed)["meter_not_reporting"] == said
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    for bill in finals(w, done).values():
        said = notes(bill, "text")["meter_not_reporting"]
        assert "The account is closed by the last reading that was received, on 17.09.2026 12:00." in said and "next bill" not in said


def test_a_meter_that_never_reported_is_not_promised_either(w):
    w.r.add_meter("m7", "מונה חדש")
    w.ask("PATCH", f"{API}/energy/accounts/{w.acc['id']}", {"base_revision": w.acc["revision"], "formula": {"text": "[מונה 5] + [מונה חדש]"}})
    bill = finals(w, w.save(accept=True))[f"{API}/energy"]
    assert notes(bill)["meter_not_reporting"] == "לא התקבלה אף קריאה מהמונה מונה חדש, ולכן אין בחשבון הסופי צריכה שלו."
    assert [x for x in NEXT_BILL if x in printed(bill)] == []


def test_a_final_bill_that_was_issued_before_stays_as_it_was(w):
    """An issued bill is a sealed document: the words it was issued with are the words it is shown with."""
    done = w.save()
    bill = w.issue(finals(w, done)[f"{API}/energy"])
    old = {**bill["snapshot"], "doc": {**bill["snapshot"]["doc"], "title_he": "חשבון צריכת חשמל ודרישת תשלום"}, "notes": []}
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET snapshot_json = ? WHERE id = ?", (json.dumps(old, ensure_ascii=False), bill["id"]))
    shown = w.ask("GET", f"{API}/energy/bills/{bill['id']}")
    assert shown["snapshot"]["doc"]["title_he"] == "חשבון צריכת חשמל ודרישת תשלום" and shown["notes"] == []


def test_a_draft_that_comes_back_with_the_undo_is_a_regular_one(w):
    first = w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-14"})
    done = w.save()
    w.undo(done)
    [back] = [b for b in w.bills(w.old) if b["state"] == "draft"]
    again = w.ask("GET", f"{API}/energy/bills/{back['id']}")
    assert again["snapshot"]["doc"] == first["snapshot"]["doc"] and again["notes"] == first["notes"]


def test_a_regular_bill_is_the_same_to_the_letter(w, water):
    """Recorded from the code before a final bill had words of its own (SW_REGULAR_BILL_GOLDEN_WRITE=1 writes it again, on purpose):
    electricity and water, with meters that reported and with meters that went silent. Only the ids and the version differ."""
    got = {}
    for base, account in ((f"{API}/energy", w.acc), (WATER, water)):
        w.clock.at = NOW
        full = w.draft(account["id"], {"from": "2026-09-01", "to": "2026-09-14"}, base)
        month_is_over(w)
        silent = w.draft(account["id"], {"from": "2026-09-15", "to": "2026-09-30"}, base)
        assert "meter_not_reporting" in notes(silent) and "meter_not_reporting" not in notes(full)
        for name, bill in (("full", full), ("silent", silent)):
            snap = {k: v for k, v in bill["snapshot"].items() if k != "meta"}
            ids: dict[str, str] = {}  # the random ids, by the order they appear in
            text = re.sub(r"\b[0-9a-f]{16}\b", lambda m: ids.setdefault(m.group(), f"id-{len(ids)}"), json.dumps(snap, ensure_ascii=False, indent=1))
            got[f"{'water' if base == WATER else 'energy'} {name}"] = text.split("\n")
    if os.environ.get("SW_REGULAR_BILL_GOLDEN_WRITE") == "1":
        GOLDEN.write_text(json.dumps(got, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        pytest.skip("golden written")
    assert got == json.loads(GOLDEN.read_text(encoding="utf-8"))


def test_the_closed_accounts_stay_apart(w):
    """By hand too: she is not billed for his days, and he is not billed for hers."""
    w.save()
    new = w.accounts(w.next_card())[0]
    old = w.ask("GET", f"{API}/energy/accounts/{w.acc['id']}")
    url = f"{API}/energy/accounts"
    assert w.ask("PATCH", f"{url}/{old['id']}", {"base_revision": old["revision"], "status": "active"}, expect=409)["code"] == "account_passed_on"
    assert w.ask("PATCH", f"{url}/{new['id']}", {"base_revision": new["revision"], "first_period_start": "2026-09-01"}, expect=409)["code"] == "account_passed_on"
    assert w.ask("PATCH", f"{url}/{old['id']}", {"base_revision": old["revision"], "customer_id": new["customer"]["id"]}, expect=409)["code"] == "account_passed_on"
    for aid, days in ((old["id"], {"from": "2026-09-15", "to": "2026-09-16"}), (new["id"], {"from": "2026-09-10", "to": "2026-09-16"})):
        r = w.c.post(f"{url}/{aid}/bills", json={"period": days, "client_request_id": uuid.uuid4().hex})
        assert r.status_code in (409, 422), r.text
    w.ask("PATCH", f"{url}/{old['id']}", {"base_revision": old["revision"], "name": "שם אחר"})


def test_the_automatic_run_never_bills_who_left_again(w):
    from smplwise.services import energy_billing as eb

    w.save()
    with w.db.connection() as conn:  # the row was written by the real clock, and the pass skips what ended before an account was there
        conn.execute("UPDATE energy_accounts SET created_at = '2026-09-17T09:00:00Z'")
    w.r.linear("m5", utc(2026, 9, 17, 10), utc(2026, 10, 6, 9), 2_141_000, 1000)
    w.clock.at = utc(2026, 10, 6, 9)
    eb.auto_generate(w.db)
    made = {b["period"]["from"]: b["account_id"] for b in w.bills(w.next_card()) + w.bills(w.old) if b["state"] == "draft"}
    assert made == {"2026-09-01": w.acc["id"], "2026-09-15": w.accounts(w.next_card())[0]["id"]}


def test_a_turnover_told_late_says_which_bill_the_automatic_run_will_not_make(w):
    """In on 15 September and told on 6 October: the automatic run never makes a period that ended before the account was there."""
    w.r.linear("m5", utc(2026, 9, 17, 10), utc(2026, 10, 6, 9), 2_141_000, 1000)
    w.clock.at = utc(2026, 10, 6, 9)
    p = w.preview()
    assert [(i["code"], i["days"]) for i in p["missing"]] == [("first_bill_by_hand", {"from": "2026-09-15", "to": "2026-09-30", "days": 16})]
    assert w.save(expect=409)["code"] == "turnover_missing"
    assert "15.09.2026" in p["missing"][0]["text"] and "30.09.2026" in p["missing"][0]["text"], "from which day to which"
    w.save(accept=True)
    new = w.next_card()
    waits = w.ask("GET", w.url(customer=new))["items"][0]["opened"][0]
    assert waits["by_hand"] == p["missing"][0]["days"], "his card goes on saying it, with the account and the days of the new bill"
    days = {k: waits["by_hand"][k] for k in ("from", "to")}
    assert w.draft(waits["account_id"], days)["snapshot"]["totals"]["kwh"] == "384.00", "16 x 24"
    assert w.ask("GET", w.url(customer=new))["items"][0]["opened"][0]["by_hand"] is None, "until the bill is there"


def test_who_left_never_pays_for_the_days_after(w):
    """Told on 6 October, when his whole September was billed already. The bill is cancelled first, and the final one ends on his last
    day; a bill that was paid cannot be cancelled, so the place passes only after it."""
    w.r.linear("m5", utc(2026, 9, 17, 10), utc(2026, 10, 6, 9), 2_141_000, 1000)
    w.clock.at = utc(2026, 10, 6, 9)
    bill = w.issue(w.draft(w.acc["id"], {"from": "2026-09-01", "to": "2026-09-30"}))
    blocked = w.preview()["blockers"]
    assert [(b["code"], b["bill_id"], b["days"]["to"]) for b in blocked] == [("billed_after", bill["id"], "2026-09-30")]
    assert bill["number"] in blocked[0]["text"] and "14.09.2026" in blocked[0]["text"]
    assert w.save(accept=True, expect=409)["code"] == "turnover_blocked"
    paid = w.ask("POST", f"{API}/energy/bills/{bill['id']}/paid", {"row_version": bill["row_version"]})
    stop = w.preview()["blockers"]
    assert codes(stop) == ["paid_after"]
    assert "01.10.2026" in stop[0]["text"] and "מחוץ למערכת" in stop[0]["text"], "what can be done now: from which day, and where the difference is settled"
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    english = w.preview()["blockers"][0]["text"]
    assert "from 01.10.2026" in english and "outside the system" in english
    assert w.preview(starts_on="2026-10-01")["blockers"] == [], "the day the sentence names"
    with w.db.connection() as conn:
        conn.execute("UPDATE energy_bills SET state = 'issued', paid_at = NULL WHERE id = ?", (bill["id"],))
    w.ask("POST", f"{API}/energy/bills/{bill['id']}/void", {"row_version": paid["row_version"], "reason": "עזיבה באמצע החודש"})
    final = w.save(accept=True)["finals"][0]
    assert (final["period"]["to"], final["total"]) == ("2026-09-14", "198.24")


def test_the_last_bill_is_not_cleaned_away_while_it_waits(w):
    """A draft somebody left is removed after a month. The last bill of who left is not such a draft: nobody else would bill those days."""
    from smplwise.services import energy_billing as eb

    done = w.save()
    eb.retention(w.db, None, now=a_month_later())
    assert w.ask("GET", f"{API}/energy/bills/{done['finals'][0]['bill_id']}")["state"] == "draft"


# ================================================================ the residents' app

def charges(w, unit: str, periods: tuple[str, ...]) -> None:
    from smplwise.db import new_id

    now = "2026-01-01T08:00:00Z"
    with w.db.connection() as conn:
        cid = new_id()
        conn.execute("INSERT INTO tenant_charges(id, building_id, title, amount_minor, due_date, recurrence, created_at, updated_at) "
                     "VALUES (?, ?, 'ועד בית', 25000, '2026-01-10', 'once', ?, ?)", (cid, w.ids["building"], now, now))
        for period in periods:
            conn.execute("INSERT INTO tenant_charge_units(id, charge_id, unit_id, period, due_date, state, created_at, updated_at) "
                         "VALUES (?, ?, ?, ?, ?, 'unpaid', ?, ?)", (new_id(), cid, w.ids[unit], period, f"{period}-10", now, now))


def test_in_the_residents_app_each_has_his_own(w):
    from tenants_gate_world import crid

    g = w.g
    charges(w, "a5", ("2026-07", "2026-08", "2026-10"))
    dana, noam = g.pair(PHONE_A, client=g.public(net(41))), g.pair(PHONE_D, client=g.public(net(42)))
    g.session(dana)
    g.session(noam)
    r = g.post(dana, "/api/inquiries", {"client_request_id": crid(), "to": "committee", "subject": "נזילה של דנה", "text": "מים"})
    assert r.status_code == 201, r.text
    p = w.preview()
    assert [(x["name"], x["side"], x["action"]) for x in p["people"]] == [(OLD, "leaving", "disconnect"), (NEW, "entering", "start")]
    assert "phones_disconnected" in codes(p["permanent"])
    done = w.save()
    assert g.exchange(dana).status_code == 401 and g.get(dana, "/api/charges").status_code in (401, 404), "she is signed out"
    g.session(noam)
    assert sorted(c["period"] for c in g.get(noam, "/api/charges").json()["charges"]) == ["2026-10"], "from his month on"
    assert "נזילה של דנה" not in json.dumps(g.get(noam, "/api/inquiries").json(), ensure_ascii=False)
    assert codes(w.undo(done)["not_restored"]) == ["customer_number", "phones_disconnected"]
    assert g.exchange(dana).status_code == 401 and g.rows("SELECT lives_from FROM tenant_cards WHERE name = ?", NEW)[0]["lives_from"] is None


def test_whoever_lived_there_before_keeps_his_first_day(w):
    """A partner who takes the contract over has lived there for years: his own earlier day stays."""
    with w.db.connection() as conn:
        conn.execute("UPDATE tenant_cards SET lives_from = '2024-03-01' WHERE id = ?", (w.g.cards[NEW]["id"],))
    assert [(x["name"], x["action"]) for x in w.preview()["people"]] == [(OLD, "disconnect"), (NEW, "stay")]
    w.save()
    assert w.g.rows("SELECT lives_from FROM tenant_cards WHERE id = ?", w.g.cards[NEW]["id"])[0]["lives_from"] == "2024-03-01"


def test_whoever_stays_is_not_disconnected(w):
    """Dana is on both sides (the bills pass to a company, she stays), or somebody said that she stays."""
    p = w.preview(next={"name": "ענבר דפוס", "kind": "company", "contacts": [w.g.cards[OLD]["id"]]})
    assert [(x["name"], x["side"], x["action"]) for x in p["people"]] == [(OLD, "entering", "stay")] and codes(p["permanent"]) == ["customer_number"]
    assert [(x["name"], x["action"]) for x in w.preview(leaving=[])["people"]] == [(OLD, "stay"), (NEW, "start")]
    w.save(leaving=[])
    assert w.g.rows("SELECT removed_at FROM tenant_cards WHERE id = ?", w.g.cards[OLD]["id"])[0]["removed_at"] is None


def test_a_resident_who_came_before_the_turnover_goes_with_the_next_customer(w):
    """With the customers on, a card made in a held unit joins the unit's customer (CUSTOMER-TWO-DOORS-2780). When it enters with the next
    one it is not on the card of who left any more, unless somebody gave it his bills; the undo puts it back."""
    ruth = "רות אלמוג"
    card = w.g.card("a5", ruth, "050-000-0105")
    now = w.ask("GET", f"{URL}/{w.old['id']}")
    assert ruth in [p["name"] for p in now["contacts"]]
    before, change = w.state(), {"next": {"name": ruth, "phone": "050-000-0105", "contacts": [card["id"]]}, "leaving": [], "accept": True}
    asked = {k: v for k, v in change.items() if k != "accept"}

    def said() -> list[tuple]:
        """BILL-PAPER-2790: the plan says it before the save, in the reader's language, and it stands in nobody's way."""
        p = w.preview(**asked)
        assert [x["passes"] for x in p["people"] if x["card_id"] != card["id"]] == [None] * (len(p["people"]) - 1)
        assert all(ruth in i["text"] and OLD in i["text"] and i["card_id"] == card["id"] for i in p["notes"]) and not set(codes(p["notes"])) & set(codes(p["missing"] + p["blockers"]))
        return [(i["code"], next(x["passes"] for x in p["people"] if x["card_id"] == card["id"])) for i in p["notes"]]

    assert said() == [("contact_moves", "moves")] and w.preview()["notes"] == []
    done = w.save(**change)
    for url in (f"{URL}/{w.old['id']}", f"{URL}/{w.old['id']}/parts"):
        assert ruth not in json.dumps(w.ask("GET", url), ensure_ascii=False), url
    entered = next(c["id"] for c in w.ask("GET", URL)["items"] if c["name"] == ruth)
    assert [p["card_id"] for p in w.ask("GET", f"{URL}/{entered}")["contacts"]] == [card["id"]]
    assert codes(w.undo(done)["not_restored"]) == ["customer_number"] and w.state() == before
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_contacts SET sees_bills = 1 WHERE card_id = ?", (card["id"],))
    assert said() == [("bills_until", "both")]
    w.save(**change)
    assert ruth in [p["name"] for p in w.ask("GET", f"{URL}/{w.old['id']}")["contacts"]], "she was given these bills by somebody"


def marked(w, card: dict, on: bool | None = True) -> dict:
    """A person marks on the customer card who receives the bills."""
    return w.ask("POST", f"{URL}/{w.old['id']}/contacts", {"card_id": card["id"], **({} if on is None else {"sees_bills": on})})


def mark_of(w, card: dict) -> tuple:
    return next((p["sees_bills"], p["bills_until"]) for p in w.ask("GET", f"{URL}/{w.old['id']}")["contacts"] if p["card_id"] == card["id"])


@pytest.mark.parametrize("enters", [True, False])
def test_the_bills_of_who_left_stay_open_only_up_to_the_last_day(w, enters):
    """Somebody gave Ruth the bills of Dana. Dana leaves and Ruth does not go with her - she is the next customer, or she stays in the unit
    with another one: she keeps the bills of the stay and gets none of the ones after it. The undo gives back the day and nothing else."""
    ruth = "רות אלמוג"
    card = w.g.card("a5", ruth, "050-000-0105")
    marked(w, card)
    assert mark_of(w, card) == (True, None)
    change = {"next": {"name": ruth, "phone": "050-000-0105", "contacts": [card["id"]]}} if enters else {}
    before, plan = w.state(), w.preview(leaving=[], **change)
    note = next(i for i in plan["notes"] if i["code"] == "bills_until")
    assert note["card_id"] == card["id"] and all(x in note["text"] for x in (ruth, OLD, ".".join(reversed(plan["ends_on"].split("-")))))
    done = w.save(leaving=[], accept=True, **change)
    assert mark_of(w, card) == (True, plan["ends_on"])
    marked(w, card, None)
    assert mark_of(w, card) == (True, plan["ends_on"]), "saved again without a word about the bills"
    w.undo(done)
    assert w.state() == before and mark_of(w, card) == (True, None)


def test_the_undo_leaves_what_a_person_said_since(w):
    card = w.g.card("a5", "רות אלמוג", "050-000-0105")
    for said, left in ((True, (True, None)), (False, (False, None))):
        marked(w, card)
        done = w.save(leaving=[], accept=True)
        marked(w, card, said)
        w.undo(done)
        assert mark_of(w, card) == left


@pytest.mark.parametrize("undone", [False, True], ids=["kept", "undone"])
def test_the_last_day_and_its_undo_hold_through_two_restores(w, undone):
    """CUSTOMER-RESTORE-ACCESS-2800: a backup without the mark, and then one with it from before the turnover."""
    from test_customer_restore_2790 import restore
    from test_customer_restore_access_review_2800 import archive

    card = w.g.card("a5", "רות אלמוג", "050-000-0105")
    marked(w, card, False)
    older = archive(w.g)
    restore(w.g, older)  # after a restore only the log says what the office did, and not the rows
    marked(w, card)
    newer = archive(w.g)
    done = w.save(leaving=[], accept=True)
    last = mark_of(w, card)[1]
    assert last
    if undone:
        w.undo(done)
    restore(w.g, older)
    assert mark_of(w, card)[0] is False
    restore(w.g, newer)
    assert mark_of(w, card) == (True, None if undone else last)


def test_an_earlier_last_day_stays(w):
    card = w.g.card("a5", "רות אלמוג", "050-000-0105")
    marked(w, card)
    with w.db.connection() as conn:
        conn.execute("UPDATE customer_contacts SET bills_until = '2026-08-31' WHERE card_id = ?", (card["id"],))
    assert "bills_until" not in codes(w.preview(leaving=[])["notes"])
    w.save(leaving=[], accept=True)
    assert mark_of(w, card) == (True, "2026-08-31")


def test_whoever_goes_with_the_customer_keeps_the_bills(w):
    """Eli lives elsewhere and only this unit is taken from his card: he goes with Dana."""
    eli = w.g.card_now("אלי מזרחי")
    w.ask("POST", f"{API}/tenants/cards/{eli['id']}/units", {"revision": eli["revision"], "unit_id": w.ids["a5"]})
    marked(w, eli)
    assert w.preview()["notes"] == []
    w.save()
    assert mark_of(w, eli) == (True, None)


def test_a_resident_who_is_nobodys_is_said_before_the_save(w):
    """A card in the unit that was never linked to a customer stays signed in: whoever turns the unit over hears it first."""
    change = {"next": {"name": "רות אלמוג", "phone": "050-000-0105"}}
    p = w.preview(**change)
    assert [(i["code"], i["card_id"]) for i in p["missing"]] == [("resident_unlinked", w.g.cards[NEW]["id"])] and NEW in p["missing"][0]["text"]
    assert w.save(expect=409, **change)["code"] == "turnover_missing"
    w.save(accept=True, **change)
    assert w.g.rows("SELECT removed_at FROM tenant_cards WHERE id = ?", w.g.cards[NEW]["id"])[0]["removed_at"] is None


def test_the_undo_leaves_a_billing_customer_that_was_there_before(w):
    """Who entered had a customer number and no card here: the undo takes back the card, and the number stays as it was."""
    set_switch(w.db, "customers.enabled", False)  # with the customers on, a customer number comes with a customer
    known = w.ask("POST", f"{API}/energy/customers", {"name": "רות אלמוג"}, expect=201)
    set_switch(w.db, "customers.enabled", True)
    before = w.state()
    done = w.save(leaving=[], accept=True, next={"name": "רות אלמוג", "energy_customer_id": known["id"]})
    assert done["undo"]["permanent"] == []
    assert w.undo(done)["not_restored"] == [] and w.state() == before
    assert w.ask("GET", f"{API}/energy/customers/{known['id']}")["name"] == "רות אלמוג"


def test_a_second_unit_is_taken_from_a_card_whose_home_is_elsewhere(w):
    eli = w.g.card_now("אלי מזרחי")
    w.ask("POST", f"{API}/tenants/cards/{eli['id']}/units", {"revision": eli["revision"], "unit_id": w.ids["a5"]})
    w.ask("POST", f"{URL}/{w.old['id']}/contacts", {"card_id": eli["id"]})
    assert ("אלי מזרחי", "leave_unit") in [(x["name"], x["action"]) for x in w.preview()["people"]]
    w.save()
    assert w.g.rows("SELECT removed_at FROM tenant_cards WHERE id = ?", eli["id"])[0]["removed_at"] is None
    assert w.g.rows("SELECT * FROM tenant_card_units WHERE card_id = ?", eli["id"]) == []


# ================================================================ the log, the words, the document

def test_the_log_says_what_was_done_without_a_name(w):
    done = w.save()
    w.undo(done)
    rows = w.g.rows("SELECT action, details_json FROM audit_log WHERE action LIKE 'customers.turnover%' ORDER BY rowid")
    assert [r["action"] for r in rows] == ["customers.turnover"] * 2 + ["customers.turnover.undo"] * 2, "one row for each customer"
    assert [x for x in (OLD, NEW, PHONE_A, PHONE_D, "198.24") if x in json.dumps(rows, ensure_ascii=False)] == []
    with w.db.connection(mode="read") as conn:
        kept = json.dumps([tuple(r) for r in conn.execute("SELECT key, value FROM settings WHERE key LIKE 'customers.%'").fetchall()], ensure_ascii=False)
    assert [x for x in (OLD, NEW, PHONE_A, PHONE_D) if x in kept] == []


def test_every_sentence_has_an_english_text_and_assumes_no_gender(w):
    from smplwise import i18n
    from smplwise.services import customer_turnover  # noqa: F401 - registers its texts

    texts = {k: v for k, v in i18n.CATALOGUE.items() if k.startswith(("customer_turnover.", "account_span."))}
    assert len(texts) >= 15
    for key, t in texts.items():
        assert re.search(r"[A-Za-z]{3}", t["en"]) and not re.search(r"[\u0590-\u05ff]", t["en"]), key
        assert not re.search(r"\b(he|she|his|her|him)\b", t["en"], re.I) and not re.search(r"(הדייר עזב|הדיירת|\bבחר |\bלחץ )", t["he"]), key


def test_a_reader_in_english_gets_english(w):
    w.ask("PUT", f"{API}/me/prefs", {"ui.lang": "en"})
    for p in (w.preview(starts_on="2026-09-18"), w.preview()):
        texts = " ".join(i["text"] for i in p["blockers"] + p["missing"] + p["permanent"])
        for name in (OLD, NEW, "מונה 5", "חשמל 5"):  # what people typed stays as they typed it
            texts = texts.replace(name, "")
        assert texts and not re.search(r"[\u0590-\u05ff]", texts)


def test_the_examples_of_the_document_are_answers_of_the_models():
    from smplwise.wire import customer_turnover as W

    doc = (Path(__file__).resolve().parents[3] / "docs/changes/CUSTOMER-TURNOVER-2780.md").read_text(encoding="utf-8")
    found = re.findall(r"```json answer:(\w+)\n(.*?)```", doc, re.S)
    assert {name for name, _ in found} == {"TurnoverPreview", "Turnover", "TurnoverUndone"}
    for name, body in found:
        assert json.loads(getattr(W, name).model_validate(json.loads(body)).model_dump_json(by_alias=True, exclude_unset=True)) == json.loads(body), name
