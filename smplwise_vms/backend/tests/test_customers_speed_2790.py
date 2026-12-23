"""CUSTOMERS-SPEED-2790: the customers, their form and the water meters are read in a few questions, however many there are, and every answer stays
what it was.

The first half asks a route twice, once with the reads of before (tests/customers_before_2790.py, copied as they were) and once with the
product's, for every kind of caller and over buildings full of people who share a name, a number or a flat: the two answers are the same bytes.
The second half counts: a longer list asks no more questions. Every name and number is invented; no device."""
from __future__ import annotations

import datetime as dt
import json
import random
import re
import time
from collections import Counter
from contextlib import contextmanager
from typing import Any
from zoneinfo import ZoneInfo

import pytest
from conftest import as_user
from customers_before_2790 import as_it_was
from tenants_gate_world import API, set_switch
from test_customer_doors_2780 import g, role  # noqa: F401 - `g` is the fixture

from smplwise.db import Database
from smplwise.services import customer_doors as doors
from smplwise.services import energy_billing as eb
from smplwise.services import energy_store as st
from smplwise.services import water_billing as wb
from smplwise.services import water_meters as wm

AT = "2026-01-01T08:00:00Z"
NAMES = ("דנה לוי", "אלי כהן", "בינה כץ", "ענבר דפוס בע״מ", "ענבר דפוס", "נועם חדש", "Ofek Ltd.", "ofek")
PHONES = ("", "050-000-0101", "0500000101", "+972500000102", "050 000 0103", "לא ידוע")
TAXES = ("", "510000142", "51-0000142", "000000067")
DAYS = (None, "2025-01-01", "2026-06-01", "2026-12-22", "2027-03-01")
CALLERS = ("joni", "alona", "bob", "vera", "reader", "clerk", "keeper", "tap", "guest")


def put(conn: Any, table: str, *rows: dict[str, Any], again: str = "") -> None:
    for r in rows:
        conn.execute(f"INSERT {again} INTO {table}({', '.join(r)}) VALUES ({', '.join('?' * len(r))})", tuple(r.values()))


def callers(g) -> None:  # noqa: F811
    """The system administrator, a manager of each building, a committee member, and one of each side of the bills."""
    g.bind("alona", "tenants_manager", "building", g.ids["building"])
    g.bind("bob", "tenants_manager", "building", g.ids["building_b"])
    g.bind("vera", "tenants_committee", "building", g.ids["building"])
    role(g, "reader", ["energy.view"], ["energy.bills"])
    role(g, "clerk", ["energy.view", "tenants.view"])
    role(g, "keeper", ["energy.view", "energy.manage"])
    role(g, "tap", ["water.view", "water.manage", "tenants.view", "tenants.manage"])


def crowd(g, seed: int, many: int = 26, plain: bool = False) -> None:  # noqa: F811
    """`many` customers of every kind, their places, their people, and as many billing customers and residents of nobody. `plain`: nobody is
    like anybody else and everybody lives in the first building."""
    r = random.Random(seed)
    units = [g.ids[u] for u in ("a5", "a6", "a7", "a8", "a9", "a10", "b1")]
    floors = [g.ids[f] for f in ("floor2", "floor3", "floor_b1")]
    def said(k: int) -> dict[str, str]:
        if plain:
            return {"name": f"לקוח {seed} {k}", "phone": "", "tax_id": ""}
        return {"name": r.choice(NAMES), "phone": r.choice(PHONES), "tax_id": r.choice(TAXES), "email": r.choice(("", "a@example.test")), "address": r.choice(("", "דירה 5", "קומה 2 דירה 9"))}
    with g.db.connection(durable=False) as conn:
        stamp = {"created_at": AT, "updated_at": AT}
        for k in range(many):
            cid, eid, billed = f"c{seed}-{k:03d}", f"e{seed}-{k:03d}", k % 3 != 0
            if billed:
                put(conn, "energy_customers", {"id": eid, "customer_number": f"{seed}{k:04d}", "deleted_at": AT if not plain and k % 11 == 0 else None, **said(k), **stamp})
            if k % 4 != 3 or plain:
                put(conn, "customers", {"id": cid, "kind": "company" if k % 5 == 0 else "person", "energy_customer_id": eid if billed else None, **({"name": ""} if billed else said(k)), **stamp})
                for n in range(1 if plain else r.randrange(4)):
                    days = sorted(r.sample(DAYS[1:], 2)) if not plain else ["2026-01-01", None]
                    floor = not plain and r.random() < 0.3
                    put(conn, "customer_holdings", {"id": f"h{cid}-{n}", "customer_id": cid, "unit_id": None if floor else (g.ids["a5"] if plain else r.choice([*units, "gone"])), "floor_id": r.choice(floors) if floor else None,
                                                    "starts_on": r.choice((None, days[0])) if not plain else days[0], "ends_on": r.choice((None, days[1])) if not plain else None, "together": 1, **stamp})
            card = {"id": f"k{seed}-{k:03d}", "unit_id": g.ids["a6"] if plain else r.choice(units), "role": r.choice(("tenant", "owner", "business")), "removed_at": AT if not plain and k % 9 == 8 else None,
                    "name": f"דייר {seed} {k}" if plain else r.choice(NAMES), "phone": "" if plain else r.choice(("", "972500000101", "972500000102", "972500000103")), **stamp}
            put(conn, "tenant_cards", card)
            if not plain and r.random() < 0.3:
                put(conn, "tenant_card_units", {"id": f"x{seed}-{k}", "card_id": card["id"], "unit_id": next(u for u in r.sample(units, 7) if u != card["unit_id"]), "created_at": AT})
        have = [x[0] for x in conn.execute("SELECT id FROM customers ORDER BY id").fetchall()]
        cards = [x[0] for x in conn.execute("SELECT id FROM tenant_cards WHERE purged_at IS NULL ORDER BY id").fetchall()]
        for card_id in (cards if plain else r.sample(cards, len(cards) * 2 // 3)):
            for cid in r.sample(have, 1 if plain else r.choice((1, 1, 2, 3))):
                put(conn, "customer_contacts", {"customer_id": cid, "card_id": card_id, "created_at": AT}, again="OR IGNORE")
        loose = [x[0] for x in conn.execute("SELECT id FROM energy_customers WHERE id NOT IN (SELECT energy_customer_id FROM customers WHERE energy_customer_id IS NOT NULL) ORDER BY id").fetchall()]
        for eid in loose[::3]:
            put(conn, "customer_not_same", {"energy_customer_id": eid, "unit_id": r.choice(units), "decided_at": AT}, again="OR IGNORE")


def meters_of(g, medium: str, places: list[tuple[str | None, str | None]]) -> list[str]:  # noqa: F811
    """A meter in each place (floor, unit), the last ones paused and retired."""
    unit = {"unit": "kWh", "unit_factor": 1000} if medium == "energy" else {"unit": "m3", "unit_factor": 1_000_000_000}
    ids = [f"{medium}-{n:02d}" for n in range(len(places))]
    with g.db.connection(durable=False) as conn:
        for n, (mid, (floor, home)) in enumerate(zip(ids, places, strict=True)):
            status = {len(ids) - 1: "retired", len(ids) - 2: "paused"}.get(n, "active") if len(ids) > 4 else "active"
            put(conn, f"{medium}_meters", {"id": mid, "source_ref": f"sensor.{mid.replace('-', '_')}", "display_name": f"מונה {len(ids) - n}", "status": status, **unit, "created_at": AT, "updated_at": AT,
                                           "floor_id": g.ids[floor] if floor else None, "unit_id": g.ids[home] if home else None})
            put(conn, f"{medium}_meter_epochs", {"id": f"ep-{mid}", "meter_id": mid, "started_at": AT, "reason": "first", "source_ref": "sensor.x", "created_at": AT})
    return ids


HOMES: list[tuple[str | None, str | None]] = [("floor2", "a6"), ("floor2", "a5"), ("floor2", None), ("floor3", "a9"), ("floor3", None), ("floor_b1", "b1"), (None, None), ("floor2", "a7"), ("floor2", "a8"), ("floor2", "a5")]


def bodies(g) -> list[dict[str, Any]]:  # noqa: F811
    """The form at both doors, as it is filled in: nobody yet, somebody who is there already, a flat, several, a floor, an answer."""
    typed = [{"name": ""}, {"name": NAMES[0]}, {"name": "חדש לגמרי", "phone": "050-0000101"}, {"name": NAMES[4], "phone": PHONES[3], "tax_id": "510000142"}]
    places = [None, {"unit_ids": [g.ids["a5"]]}, {"unit_ids": [g.ids[u] for u in ("a9", "a5", "a6", "b1")], "starts_on": "2026-12-22"}, {"floor_id": g.ids["floor2"], "starts_on": "2026-12-01", "together": True}]
    out: list[dict[str, Any]] = [{"door": door, **t, "customer": {"place": p} if p else {}} for door in ("electricity", "water") for t in typed for p in places]
    out += [{"door": "electricity", **typed[1], "customer": {"contacts": [f"k{g.seed}-001", f"k{g.seed}-002"], "not_same": [f"c{g.seed}-001"], "place": places[1]}},
            {"door": "water", **typed[1], "customer": {"same_as": f"c{g.seed}-001", "place": places[3]}}]
    return out + [{"door": "residents", **t, "unit_id": g.ids[u], "lives_from": "2026-12-22", "customer": {}} for t in typed for u in ("a5", "a6", "a10", "b1")]


# ---------------------------------------------------------------- the same bytes

@pytest.fixture(params=[7, 8])
def full(g, request):  # noqa: F811
    callers(g)
    crowd(g, request.param)
    g.seed = request.param
    meters_of(g, "energy", HOMES)
    meters_of(g, "water", HOMES)
    return g


def without_id(r: Any) -> bytes:
    """The answer without the number a refusal gets of its own."""
    return re.sub(rb'"correlation_id":"[0-9a-f]+"', b"", r.content)


def twice(g, user: str, method: str, path: str, body: Any = None) -> Any:  # noqa: F811
    def once() -> Any:
        return g.c.request(method, API + path, json=body, headers=as_user(user) if user != "joni" else {})

    with as_it_was():
        before = once()
    after = once()
    assert (after.status_code, without_id(after)) == (before.status_code, without_id(before)), f"{user} {method} {path} {json.dumps(body, ensure_ascii=False)}"
    return after


def test_the_customers_are_answered_as_before_to_every_caller(full):
    seen: Counter = Counter()
    for user in CALLERS:
        for path in ("/customers", "/customers?q=ענבר", "/customers/overview", "/customers/suggestions"):
            r = twice(full, user, "GET", path)
            seen[path] += len(r.json()["items"]) if r.status_code == 200 else 0
            seen.update(k for s in r.json()["items"] for k in ("adds", "differs") if s[k]) if "suggestions" in path and r.status_code == 200 else None
    assert min(n for path, n in seen.items() if path[0] == "/") > 5 and seen["adds"] and seen["differs"], f"the building is too empty to tell: {seen}"


def test_the_form_is_answered_as_before_to_every_caller(full):
    seen: Counter = Counter()
    for user in CALLERS:
        for body in bodies(full):
            r = twice(full, user, "POST", "/customers/preview", body)
            seen[r.status_code] += 1
            if r.status_code == 200:
                seen.update({k: len(r.json()[k]) for k in ("same", "people", "customers", "accounts")})
    assert seen[200] > 60 and min(seen[k] for k in ("same", "people", "customers", "accounts")) > 20, f"the forms are too empty to tell: {seen}"


def test_with_a_module_switched_off_too(full):
    for off in ("water.enabled", "tenants.enabled"):
        set_switch(full.db, off, False)
        for user in CALLERS:
            for path in ("/customers", "/customers/overview", "/customers/suggestions"):
                twice(full, user, "GET", path)
            for body in bodies(full)[::3]:
                twice(full, user, "POST", "/customers/preview", body)


def test_a_place_that_is_written_is_seen_right_after(g):  # noqa: F811
    """The one read of the places belongs to a list and ends with it: a customer who is saved after the question "is it the same one?" is
    answered with his own place to a manager who sees him by it alone."""
    callers(g)
    r = g.c.post(f"{API}/customers", json={"name": "ענבר דפוס", "holdings": [{"unit_id": g.ids["a6"], "starts_on": "2026-12-01"}]}, headers=as_user("alona"))
    assert r.status_code == 201 and [h["unit_id"] for h in r.json()["holdings"]] == [g.ids["a6"]], r.text
    assert [c["id"] for c in g.c.get(f"{API}/customers", headers=as_user("alona")).json()["items"]] == [r.json()["id"]]


# ---------------------------------------------------------------- the counters

NOW = int(dt.datetime(2026, 11, 2, 9, 41, 13, tzinfo=dt.timezone.utc).timestamp())
TZ = ZoneInfo("Asia/Jerusalem")


def z(ts: int) -> str:
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def midnight(y: int, m: int, d: int) -> int:
    return st.day_bounds(dt.date(y, m, d), TZ)[0]


def counted(g, medium: str, ids: list[str]) -> None:  # noqa: F811
    """Readings of 40 days that never fall on a quarter hour for long: with a reset, a silent week, a counter that never reported, and days
    that only a daily total is left of."""
    store = wm.store_for(g.settings) if medium == "water" else st.store_for(g.settings)
    r = random.Random(3)
    samples = []
    for n, mid in enumerate(ids):
        if n == 1:
            continue  # it never reported
        ts, value = NOW - 40 * 86400 + n * 311, 5_000_000
        while ts < NOW - 60:
            if not (n == 2 and NOW - 20 * 86400 < ts < NOW - 13 * 86400):
                samples.append(st.Sample(mid, ts, value, 20000.0))
            ts += 2820 + r.randrange(900)
            value = 1000 if n == 3 and value > 5_400_000 else value + r.randrange(3000)
    for k in range(0, len(samples), 500):
        store.apply(samples[k:k + 500], TZ)
    with store.db.connection(durable=False) as conn:
        mid = conn.execute("SELECT meter_id FROM meter_map WHERE ext_id = ?", (ids[4],)).fetchone()[0]
        a, b = midnight(2026, 10, 10), midnight(2026, 10, 14)
        assert conn.execute("DELETE FROM intervals WHERE meter_id = ? AND bucket >= ? AND bucket < ?", (mid, a, b)).rowcount > 100


def accounts_of(g, medium: str, meters: list[str], names: str) -> None:  # noqa: F811
    """An account over each of these meters, every third one over two of them, on two tariffs: one that changes its price, and one without a price."""
    price = {"price": "0.61"} if medium == "energy" else {"water_price": "8.1", "sewage_price": "3.2"}
    with g.db.connection(durable=False) as conn:
        stamp = {"created_at": AT, "updated_at": AT}
        put(conn, f"{medium}_tariffs", {"id": "t1", "name": "רגיל", **stamp}, {"id": "t2", "name": "בלי מחיר", **stamp}, again="OR IGNORE")
        put(conn, f"{medium}_tariff_versions", *({"id": f"v{medium}{n}", "tariff_id": "t1", "effective_from": day, "price_mode": mode, "created_at": AT, **price}
                                                 for n, (day, mode) in enumerate((("2020-01-01", "ex_vat"), ("2026-06-01", "inc_vat"), ("2027-01-01", "ex_vat")))), again="OR IGNORE")
        put(conn, "energy_vat_rates", {"id": "vat1", "effective_from": "2020-01-01", "rate_percent": "18", "created_at": AT}, again="OR IGNORE")
        for n, mid in enumerate(meters):
            aid, more = f"{names}{medium}{n:02d}", [mid, meters[n - 1]] if n % 3 == 2 else [mid]
            put(conn, "energy_customers", {"id": f"{aid}-c", "customer_number": f"{names}{medium[0]}{n}", "name": f"לקוח {n}", "address": f"דירה {n}", **stamp})
            formula = {"m": more[0]} if len(more) == 1 else {"op": "+", "args": [{"m": m} for m in more]}
            put(conn, f"{medium}_accounts", {"id": aid, "name": f"חשבון {n}", "customer_id": f"{aid}-c", "formula_json": json.dumps(formula), "tariff_id": "t2" if n % 4 == 3 else "t1", "period_months": 1 + n % 2,
                                             "period_anchor_day": 1, "period_anchor_month": 1, "first_period_start": "2026-09-01", "timezone": "Asia/Jerusalem", "status": "paused" if n % 5 == 4 else "active", **stamp})
            put(conn, f"{medium}_account_meters", *({"account_id": aid, "meter_id": m} for m in more))


RANGES = [(NOW - 86400, NOW), (midnight(2026, 11, 2), NOW), (midnight(2026, 11, 1), NOW), (midnight(2026, 10, 1), midnight(2026, 11, 1)), (midnight(2026, 10, 25), midnight(2026, 10, 26)), (NOW - 30 * 86400, NOW - 7),
          (midnight(2023, 1, 1), midnight(2023, 2, 1)), (midnight(2023, 1, 1) + 7, midnight(2023, 2, 1))]


@pytest.fixture()
def flowing(g, monkeypatch):  # noqa: F811
    monkeypatch.setattr(time, "time", lambda: float(NOW))
    callers(g)
    g.water, g.power = meters_of(g, "water", HOMES), meters_of(g, "energy", HOMES)
    counted(g, "water", g.water)
    counted(g, "energy", g.power)
    return g


def test_the_water_meters_are_answered_as_before(flowing):
    items = twice(flowing, "joni", "GET", "/infra/water/meters?include_retired=true").json()["items"]
    assert len(items) == len(HOMES) and sum(i["month"] is not None for i in items) > 5 and items[-1]["status"] is not None
    for user in ("joni", "tap", "reader"):
        twice(flowing, user, "GET", "/infra/water/meters")
    twice(flowing, "joni", "GET", f"/infra/water/meters/{flowing.water[3]}")
    twice(flowing, "joni", "GET", f"/infra/water/meters/{flowing.water[-1]}")


def test_the_water_of_a_period_is_answered_as_before(flowing):
    codes: Counter = Counter()
    for a, b in RANGES:
        for more in ("", "&bucket=1d", "&bucket=1h", f"&meter_ids={flowing.water[4]},{flowing.water[0]},{flowing.water[4]}", "&meter_ids=nobody"):
            codes[twice(flowing, "joni", "GET", f"/infra/water/consumption?from={z(a)}&to={z(b)}{more}").status_code] += 1
    assert codes[200] >= 28 and codes[422] >= 4 and codes[404] >= 7, codes


def test_the_electricity_of_a_period_is_answered_as_before(flowing):
    with flowing.db.connection() as conn:  # one meter was replaced in the middle: its events come from the main database
        conn.execute("UPDATE energy_meter_epochs SET ended_at = ? WHERE meter_id = ?", (z(NOW - 9 * 86400), flowing.power[0]))
        put(conn, "energy_meter_epochs", {"id": "ep-2", "meter_id": flowing.power[0], "started_at": z(NOW - 9 * 86400), "reason": "replaced", "source_ref": "sensor.y", "start_reading_wh": 5, "created_at": AT})
    kinds: Counter = Counter()
    for a, b in RANGES:
        for ids in (flowing.power, [flowing.power[3], flowing.power[0], flowing.power[3]], ["nobody"]):
            r = twice(flowing, "joni", "GET", f"/energy/consumption?from={z(a)}&to={z(b)}&meter_ids={','.join(ids)}")
            kinds[r.status_code] += 1
            kinds.update(e["kind"] for i in (r.json()["items"] if r.status_code == 200 else ()) for e in i["events"])
    assert kinds[200] == 14 and kinds[422] == 2 and kinds[404] == 8 and kinds["reset"] and kinds["replaced"], kinds


def test_the_accounts_are_answered_as_before_to_every_caller(flowing, monkeypatch):
    """With the meters of each formula by name (also a retired one), the price of today, and the water meters that do not report."""
    for module in (eb, wb):
        monkeypatch.setattr(module, "now_utc", lambda: dt.datetime.fromtimestamp(NOW, dt.timezone.utc))
    accounts_of(flowing, "energy", flowing.power, "a")
    accounts_of(flowing, "water", flowing.water, "a")
    for base, meter in (("/energy", flowing.power[0]), ("/infra/water", flowing.water[0])):
        a = {"period": {"from": "2026-10-01", "to": "2026-10-31"}, "client_request_id": "0123456789abcdef0123456789abcdef"}
        r = flowing.c.post(f"{API}{base}/accounts/a{'energy' if base == '/energy' else 'water'}00/bills", json=a)
        assert r.status_code == 201, r.text
    for user in CALLERS:
        for base in ("/energy", "/infra/water"):
            for more in ("", "?status=paused", "?q=חשבון 1", "?customer_id=nobody"):
                r = twice(flowing, user, "GET", f"{base}/accounts{more}")
                if user == "joni" and not more:
                    items = r.json()["items"]
                    assert len(items) == len(HOMES) and sum(i["last_bill"] is not None for i in items) == 1 and all("מונה" in i["formula"]["text"] for i in items), items
                    assert len({i["tariff"]["price" if base == "/energy" else "price_inc_vat"] for i in items}) == 2
                    assert base == "/energy" or 0 < sum(bool(i["stale_meters"]) for i in items) < len(items)
            twice(flowing, user, "GET", f"{base}/accounts/a{'energy' if base == '/energy' else 'water'}02")


# ---------------------------------------------------------------- a longer list asks no more questions

@contextmanager
def questions(monkeypatch) -> Any:
    """Every statement of every connection, and every opening of a counters file."""
    asked: Counter = Counter()
    real = Database.connection

    @contextmanager
    def listened(self: Database, *a: Any, **k: Any) -> Any:
        with real(self, *a, **k) as conn:
            asked["opened " + type(self).__name__] += 1
            conn.set_trace_callback(lambda s: asked.update([" ".join(s.split())[:60]]))
            try:
                yield conn
            finally:
                conn.set_trace_callback(None)

    with monkeypatch.context() as m:
        m.setattr(Database, "connection", listened)
        yield asked


def asked_by(g, monkeypatch, user: str, method: str, path: str, body: Any = None) -> Counter:  # noqa: F811
    def once() -> Any:
        r = g.c.request(method, API + path, json=body, headers=as_user(user) if user != "joni" else {})
        assert r.status_code == 200, r.text
        return r

    once()
    with questions(monkeypatch) as asked:
        once()
    return asked


def test_more_customers_do_not_mean_more_questions(g, monkeypatch):  # noqa: F811
    callers(g)
    form = {"door": "electricity", "name": "חדש לגמרי", "phone": "050-0000101", "customer": {"place": {"unit_ids": [g.ids["a10"]], "starts_on": "2026-12-22"}}}
    card = {"door": "residents", "name": "חדש לגמרי", "phone": "050-0000101", "unit_id": g.ids["a10"], "lives_from": "2026-12-22", "customer": {}}
    cases = [(u, "GET", p, None) for u in ("joni", "alona", "vera", "reader") for p in ("/customers", "/customers/overview")] + [("joni", "GET", "/customers/suggestions", None), ("joni", "POST", "/customers/preview", form)]
    cases += [("alona", "POST", "/customers/preview", card), ("tap", "POST", "/customers/preview", {**form, "door": "water"})]
    crowd(g, 1, 6, plain=True)
    few = [asked_by(g, monkeypatch, *c) for c in cases]
    crowd(g, 2, 24, plain=True)
    for case, a, b in zip(cases, few, [asked_by(g, monkeypatch, *c) for c in cases], strict=True):
        assert sum(b.values()) <= sum(a.values()) + 1, f"{case[:3]}: {(b - a).most_common(4)}"


def test_more_people_in_a_place_do_not_mean_more_questions(g, monkeypatch):  # noqa: F811
    """The residents of a unit, everybody who holds a floor, and everybody who has the typed name."""
    callers(g)
    said = {"starts_on": "2026-12-22", "together": True}
    cases = [("joni", {"door": "electricity", "name": "חדש לגמרי", "customer": {"place": {"unit_ids": [g.ids["a6"]], **said}}}),
             ("joni", {"door": "water", "name": "חדש לגמרי", "customer": {"place": {"floor_id": g.ids["floor2"], **said}}}),
             ("joni", {"door": "electricity", "name": "כהן", "customer": {}}), ("alona", {"door": "residents", "name": "כהן", "unit_id": g.ids["a10"], "customer": {}}),
             ("alona", {"door": "residents", "name": "חדש לגמרי", "unit_id": g.ids["a5"], "lives_from": "2026-12-22", "customer": {}})]
    counted, sizes = [], []
    for seed, many in ((1, 4), (2, 20)):
        crowd(g, seed, many, plain=True)
        with g.db.connection(durable=False) as conn:
            conn.execute("UPDATE customers SET name = 'כהן' WHERE energy_customer_id IS NULL")
            conn.execute("UPDATE energy_customers SET name = 'כהן' WHERE id LIKE 'e%'")
        counted.append([asked_by(g, monkeypatch, user, "POST", "/customers/preview", body) for user, body in cases])
        got = [g.c.post(f"{API}/customers/preview", json=body, headers=as_user(user) if user != "joni" else {}).json() for user, body in cases]
        sizes.append([len(a["people"]) + len(a["customers"]) + len(a["same"]) for a in got])
    assert all(b >= a + 5 for a, b in zip(*sizes, strict=True)), sizes
    for (user, body), a, b in zip(cases, *counted, strict=True):
        assert sum(b.values()) <= sum(a.values()) + 1, f"{user} {body['door']} {body['name']}: {(b - a).most_common(4)}"


def test_more_suggestions_do_not_mean_more_questions(g, monkeypatch):  # noqa: F811
    """Each is compared with the customer who waits in its unit."""
    callers(g)
    asked, sizes = [], []
    for seed, many in ((1, 3), (2, 15)):
        with g.db.connection(durable=False) as conn:
            for k in range(many):
                who = {"name": f"משפחת {seed} {k}", "created_at": AT, "updated_at": AT}
                put(conn, "tenant_units", {**dict(conn.execute("SELECT * FROM tenant_units WHERE id = ?", (g.ids["a5"],)).fetchone()), "id": f"u{seed}-{k}", "label": f"{seed}{k:02d}x"})
                put(conn, "tenant_cards", {"id": f"s{seed}-{k}", "unit_id": f"u{seed}-{k}", "role": "tenant", "phone": "", **who})
                put(conn, "customers", {"id": f"w{seed}-{k}", "kind": "person", "phone": "050-0000177", **who})
                put(conn, "customer_holdings", {"id": f"wh{seed}-{k}", "customer_id": f"w{seed}-{k}", "unit_id": f"u{seed}-{k}", "together": 0, "created_at": AT, "updated_at": AT})
                put(conn, "energy_customers", {"id": f"b{seed}-{k}", "customer_number": f"{seed}{k:03d}", **who})
        asked.append(asked_by(g, monkeypatch, "joni", "GET", "/customers/suggestions"))
        items = g.c.get(f"{API}/customers/suggestions").json()["items"]
        sizes.append(sum(s["adds"] == ["phone"] for s in items))
    assert sizes == [3, 18]
    assert sum(asked[1].values()) <= sum(asked[0].values()) + 1, (asked[1] - asked[0]).most_common(4)


def test_more_accounts_do_not_mean_more_readings_of_what_they_share(flowing, monkeypatch):
    """The names of all the meters, a tariff, the VAT and the last reports are read once for the list; an account keeps the questions about itself."""
    for medium, base in (("energy", "/energy"), ("water", "/infra/water")):
        seen = []
        for names, some in (("a", 2), ("b", 10)):
            accounts_of(flowing, medium, (flowing.power if medium == "energy" else flowing.water)[:some], names)
            asked = asked_by(flowing, monkeypatch, "joni", "GET", f"{base}/accounts")
            seen.append(Counter({k: n for k, n in asked.items() if k.startswith("opened") or any(w in k for w in ("_meters m", "source_ref", "tariff", "vat_rates", "stale_after"))}))
        assert sum(seen[1].values()) <= sum(seen[0].values()) + 2, (medium, (seen[1] - seen[0]).most_common(5))  # the second tariff


def test_the_places_of_the_meters_are_read_once_for_a_form(g, monkeypatch):  # noqa: F811
    callers(g)
    meters_of(g, "energy", HOMES)
    calls, real = [], doors.placed_meters
    monkeypatch.setattr(doors, "placed_meters", lambda *a, **k: calls.append(k) or real(*a, **k))
    r = g.c.post(f"{API}/customers/preview", json={"door": "electricity", "name": "חדש", "customer": {"place": {"unit_ids": [g.ids[u] for u in ("a5", "a6", "a7", "a9")]}}})
    assert r.status_code == 200 and len(r.json()["accounts"][0]["meters"]) >= 3 and len(calls) == 1, calls


def test_more_meters_do_not_mean_more_openings_of_the_counters(flowing, monkeypatch):
    span = f"from={z(midnight(2026, 11, 1))}&to={z(NOW)}"
    for base, ids in (("/infra/water", flowing.water), ("/energy", flowing.power)):
        for more in ("", "&bucket=1d", "&bucket=1h") if base != "/energy" else ("",):
            opened = [asked_by(flowing, monkeypatch, "joni", "GET", f"{base}/consumption?{span}{more}&meter_ids={','.join(some)}")["opened EnergyDatabase"] for some in (ids[:2], ids[:8])]
            assert opened[0] == opened[1] and opened[1] <= 3, (base, more, opened)
    assert asked_by(flowing, monkeypatch, "joni", "GET", "/infra/water/meters")["opened EnergyDatabase"] <= 3
