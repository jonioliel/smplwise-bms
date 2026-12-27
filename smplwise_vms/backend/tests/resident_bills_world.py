"""RESIDENT-BILLS-2790 test world: the residents' gate (tests/tenants_gate_world.py) with three customers behind it, their electricity bills
from the billing API over a fake readings store (tests/energy_billing_world.py), one clock for all of it, and a PDF renderer that keeps what
it was given. The day is 10 December 2026, noon. Every name, number and address is invented.

    A-5: "פז אלון" until 30.9 (customer `before`), then דנה from 1.10 (customer `dana`) with her partner אורי, who is not marked
    A-9: אלי (customer `eli`), the neighbour
    meters: m1 of A-5 and m2 of A-9, both 1 kWh an hour since 1.7
    water (only after `turn_water_on`): a meter of A-5 and one of A-9, both 50 litres an hour since 1.10"""
from __future__ import annotations

import datetime as dt
import json
from dataclasses import dataclass, field
from typing import Any
from zoneinfo import ZoneInfo

from energy_billing_world import FakeReadings, utc
from tenants_gate_world import API, PHONE_A, PHONE_B, Gate, build_gate, crid, set_switch

NOW = utc(2026, 12, 10, 10)
PHONE_PARTNER = "050-000-0104"
PHONE_BEFORE = "050-000-0105"
PHONE_NEW = "050-000-0106"
DANA, ELI, PARTNER, BEFORE = "דנה לוי", "אלי מזרחי", "אורי לוי", "פז אלון"
PARKING = "חניה 17"
TAX_ID = "000000018"  # invented; must never leave the server towards a resident
WATER = "/infra/water"
SEP, OCT, NOV = ("2026-09-01", "2026-09-30"), ("2026-10-01", "2026-10-31"), ("2026-11-01", "2026-11-30")


@dataclass
class World:
    g: Gate
    readings: FakeReadings
    drawn: list[dict[str, Any]] = field(default_factory=list)  # the snapshots the renderer was given
    customers: dict[str, dict[str, Any]] = field(default_factory=dict)  # name -> the customer card
    accounts: dict[str, dict[str, Any]] = field(default_factory=dict)
    tariff: str = ""
    phones: dict[str, dict[str, Any]] = field(default_factory=dict)
    waters: dict[str, dict[str, Any]] = field(default_factory=dict)  # name -> the water account

    # ------------------------------------------------------------ the operator's side
    def api(self, method: str, path: str, body: dict | None = None, expect: int = 200, headers: dict | None = None) -> Any:
        r = self.g.c.request(method, API + path, json=body, headers=headers or {})
        assert r.status_code == expect, f"{method} {path}: {r.status_code} {r.text}"
        return r.json() if r.content else None

    def put_pay(self, fields: dict[str, Any], expect: int = 200, headers: dict | None = None) -> Any:
        """How to pay, saved as the screen does it: what the server asks to confirm is confirmed (PAY-DETAILS-CONFIRM-2800)."""
        path, body = "/energy/billing-settings", {"how_to_pay": fields}
        r = self.g.c.put(API + path, json=body, headers=headers or {})
        if r.status_code == 409 and r.json()["code"] == "pay_details_need_confirm":
            body["pay_confirmed"] = r.json()["details"]["confirm"]
        return self.api("PUT", path, body, expect, headers)

    def account(self, name: str, meter: str, first: str, energy_id: str) -> dict[str, Any]:
        self.accounts[name] = self.api("POST", "/energy/accounts", {
            "name": f"חשמל {name}", "customer_id": energy_id, "formula": {"text": f"[{meter}]"}, "tariff_id": self.tariff, "period_months": 1,
            "period_anchor_day": 1, "first_period_start": first, "auto_mode": "off"}, 201)
        return self.accounts[name]

    def customer(self, name: str, meter: str, first: str, holdings: list[dict[str, Any]], card: str | None = None) -> dict[str, Any]:
        """A billing customer with an account, and the customer card that joins it to its places and its people (nobody is marked yet). The
        billing customer is from before the customer card was turned on: with it on he comes with a card of his own."""
        set_switch(self.g.db, "customers.enabled", False)
        e = self.api("POST", "/energy/customers", {"name": name, "tax_id": TAX_ID, "notes": "הערה פנימית", "address": "רחוב הדוגמה 1"}, 201)
        self.account(name, meter, first, e["id"])
        set_switch(self.g.db, "customers.enabled", True)
        self.customers[name] = self.api("POST", "/customers", {"name": name, "energy_customer_id": e["id"], "holdings": holdings,
                                                               "contacts": [self.g.cards[card]["id"]] if card else []}, 201)
        return self.customers[name]

    def bill(self, name: str, period: tuple[str, str], *, issue: bool = True, over: list[str] | None = None) -> dict[str, Any]:
        """`over`: the issued bills that have the same meter and days. They are said before the issue, and it is confirmed (BILL-SAME-DAYS-WARN-2800)."""
        b = self.api("POST", f"/energy/accounts/{self.accounts[name]['id']}/bills",
                     {"client_request_id": crid(), "period": {"from": period[0], "to": period[1]}}, 201)
        if issue:
            b = self.issue(b, over=over or [])
        return b

    def issue(self, bill: dict[str, Any], base: str = "/energy", over: list[str] | None = None) -> dict[str, Any]:
        """What is said before the issue is seen. `over`: the bills that have to be said, None when it is not asked here."""
        said = self.api("GET", f"{base}/bills/{bill['id']}/before-issue")
        assert not said["reason_required"] and (over is None or [x["bill_id"] for x in said["billed"]] == over), said
        return self.api("POST", f"{base}/bills/{bill['id']}/issue", {"row_version": bill["row_version"], "client_request_id": crid(),
                                                                     **({"seen": said["revision"]} if said["revision"] else {})})

    def correct(self, bill: dict[str, Any], base: str = "/energy") -> dict[str, Any]:
        """The bill issued again, in place of this one."""
        b = self.api("POST", f"{base}/bills/{bill['id']}/correct", {"client_request_id": crid()}, 201)
        return self.issue(b, base)

    def paid(self, bill: dict[str, Any], base: str = "/energy") -> None:
        self.api("POST", f"{base}/bills/{bill['id']}/paid", {"at": "2026-12-09", "before_issue": True})

    def opened(self, name: str, at: str) -> None:
        """When the office opened the account: the automatic run never makes a bill of days that were over by then."""
        self.sql("UPDATE energy_accounts SET created_at = ? WHERE id = ?", at, self.accounts[name]["id"])

    def turn_water_on(self, monkeypatch) -> None:
        """The water module with a meter and an account of each of the two customers, over the real store (tests/test_water_billing_s3.py)."""
        from smplwise.services import energy_store as st
        from smplwise.services import ha_sync
        from smplwise.services import water_billing as wb
        from smplwise.services import water_meters as wm

        monkeypatch.setattr(wb, "now_utc", lambda: NOW)
        wb.set_now(NOW.timestamp())
        names = {DANA: "sensor.water_five", ELI: "sensor.water_nine"}
        with self.g.db.connection() as conn:
            for eid in names.values():
                ha_sync.upsert_state(conn, {"entity_id": eid, "state": "1000", "attributes": {
                    "friendly_name": f"מד מים {eid[-4:]}", "unit_of_measurement": "L", "device_class": "water", "state_class": "total_increasing"}})
        self.api("PUT", f"{WATER}/settings", {"water.enabled": True})
        tariff = self.api("POST", f"{WATER}/tariffs", {"name": "מים וביוב", "water_price": "10.20", "sewage_price": "5.10", "effective_from": "2026-01-01"}, 201)
        meters = {name: self.api("POST", f"{WATER}/meters", {"source_ref": ref, **({"kind": "sub"} if name == ELI else {})}, 201)["id"]
                  for name, ref in names.items()}
        start = utc(2026, 9, 30, 21)
        hours = int((NOW - start).total_seconds() // 3600)
        wm.store_for(self.g.settings).apply([st.Sample(mid, int(start.timestamp()) + h * 3600, 1_000_000 + h * 50_000, 20000.0)
                                             for h in range(hours + 1) for mid in meters.values()], ZoneInfo("Asia/Jerusalem"))
        for name, mid in meters.items():
            self.waters[name] = self.api("POST", f"{WATER}/accounts", {
                "name": f"מים {name}", "customer_id": self.customers[name]["billing"]["id"], "tariff_id": tariff["id"], "formula": {"ast": {"m": mid}},
                "first_period_start": "2026-10-01", "auto_mode": "off"}, 201)

    def water_bill(self, name: str, period: tuple[str, str], *, issue: bool = True) -> dict[str, Any]:
        b = self.api("POST", f"{WATER}/accounts/{self.waters[name]['id']}/bills",
                     {"client_request_id": crid(), "period": {"from": period[0], "to": period[1]}}, 201)
        if issue:
            b = self.api("POST", f"{WATER}/bills/{b['id']}/issue", {"row_version": b["row_version"], "client_request_id": crid()})
        return b

    def edit(self, account: dict[str, Any], base: str = "/energy", **fields: Any) -> None:
        """A billing account saved from its form."""
        now = self.api("GET", f"{base}/accounts/{account['id']}")
        self.api("PATCH", f"{base}/accounts/{account['id']}", {"base_revision": now["revision"], **fields})

    def hand(self, account: dict[str, Any], to: str, base: str = "/energy") -> None:
        """The account moves to another customer, as it may have while the customers were off: while they are on it is refused."""
        self.sql("UPDATE settings SET value = 'false' WHERE key = 'customers.enabled'")
        self.edit(account, base, customer_id=self.customers[to]["billing"]["id"])
        self.sql("UPDATE settings SET value = 'true' WHERE key = 'customers.enabled'")

    def mark(self, customer: str, card: str, sees: bool = True) -> None:
        self.api("POST", f"/customers/{self.customers[customer]['id']}/contacts", {"card_id": self.g.cards[card]["id"], "sees_bills": sees})

    def since(self, card: str, day: str | None) -> None:
        self.sql("UPDATE tenant_cards SET lives_from = ? WHERE id = ?", day, self.g.cards[card]["id"])

    def holding(self, customer: str, **patch: str | None) -> None:
        """The first holding of the customer, changed on the database: what the operator's screen writes, without its own rules."""
        for k, v in patch.items():
            self.sql(f"UPDATE customer_holdings SET {k} = ? WHERE id = ?", v, self.customers[customer]["holdings"][0]["id"])

    def stand(self, meter: str, unit: str | None, floor: str | None = None) -> None:
        """Where a meter stands, as the meters' screen writes it (the fake readings store has meters without a row)."""
        self.sql("INSERT OR IGNORE INTO energy_meters(id, source_ref, display_name, unit, unit_factor, created_at, updated_at) "
                 "VALUES (?, ?, ?, 'kWh', 1000, '2026-07-01T00:00:00Z', '2026-07-01T00:00:00Z')", meter, f"sensor.{meter}", meter)
        for table in ("energy_meters", "water_meters"):
            self.sql(f"UPDATE {table} SET unit_id = ?, floor_id = ? WHERE id = ?", unit, floor, meter)

    def parking(self, *, until: str | None = None) -> str:
        """A parking space of דנה beside A-5, on her card and at her customer, with a meter and an account of its own (`PARKING`). Both
        meters are told where they stand."""
        from smplwise.services.tenants import store
        from smplwise.services.tenants.activity import SYSTEM

        with self.g.db.connection() as conn:
            unit = store.create_unit(conn, floor_id=self.g.ids["floor2"], label="17", kind="parking", actor=SYSTEM)["id"]
        self.api("POST", f"/customers/{self.customers[DANA]['id']}/holdings", {"unit_id": unit, "starts_on": "2026-10-01"})
        self.sql("UPDATE customer_holdings SET ends_on = ? WHERE unit_id = ?", until, unit)
        self.sql("INSERT INTO tenant_card_units(id, card_id, unit_id, lives_from, created_at) VALUES ('p17', ?, ?, '2026-10-01', '2026-10-01T08:00:00Z')",
                 self.g.cards[DANA]["id"], unit)
        self.readings.add_meter("m3", "מונה 17")
        self.readings.linear("m3", utc(2026, 6, 30, 21), NOW, 1_000_000, 500, dt.timedelta(hours=6))
        self.account(PARKING, "מונה 17", "2026-10-01", self.customers[DANA]["billing"]["id"])
        self.stand("m1", self.g.ids["a5"])
        self.stand("m3", unit)
        return unit

    def sql(self, statement: str, *args: Any) -> None:
        with self.g.db.connection() as conn:
            conn.execute(statement, args)

    def switch(self, on: bool) -> None:
        self.g.put_settings(values={"bills.enabled": on})

    def after_leaving(self, days: int) -> None:
        """For how many days whoever left goes on seeing the bills of his stay (0: a new installation's)."""
        self.g.put_settings(values={"bills.days_after_leaving": days})

    def also_on_card(self, card: str, unit: str, since: str) -> None:
        """One more unit on this person's card."""
        self.sql("INSERT INTO tenant_card_units(id, card_id, unit_id, lives_from, created_at) VALUES (?, ?, ?, ?, ?)",
                 f"x{unit}"[:32], self.g.cards[card]["id"], unit, since, f"{since}T08:00:00Z")

    def holds(self, customer: str, unit: str, since: str, until: str | None = None) -> None:
        """One more unit of the customer."""
        self.api("POST", f"/customers/{self.customers[customer]['id']}/holdings", {"unit_id": unit, "starts_on": since, **({"ends_on": until} if until else {})})

    def counts(self, name: str, *meters: str) -> None:
        """The account adds these meters up."""
        args = [{"m": m} for m in meters]
        while len(args) > 2:  # a sum has two sides, as the product writes it
            args[:2] = [{"op": "+", "args": args[:2]}]
        self.sql("UPDATE energy_accounts SET formula_json = ? WHERE id = ?", json.dumps({"op": "+", "args": args}), self.accounts[name]["id"])
        for m in meters:
            self.sql("INSERT OR IGNORE INTO energy_account_meters(account_id, meter_id) VALUES (?, ?)", self.accounts[name]["id"], m)

    # ------------------------------------------------------------ the resident's side
    def sign_in(self, card: str, phone: str, building: str = "building") -> dict[str, Any]:
        p = self.phones[card] = self.g.pair(phone, client=self.g.public(f"2001:db8:{0x90 + len(self.phones):x}::7"), building=building)
        self.g.session(p)
        return p

    def get(self, card: str, path: str = "", expect: int = 200) -> Any:
        r = self.g.get(self.phones[card], f"/api/bills{path}")
        assert r.status_code == expect, f"{path}: {r.status_code} {r.content[:200]!r}"
        return r.json() if r.headers.get("content-type", "").startswith("application/json") else r

    def ids(self, card: str) -> list[str]:
        return [b["id"] for b in self.get(card)["items"]]

    def report(self, card: str, bill_id: str, kind: str = "electricity", *, means: str | None = "transfer", request: str | None = None):
        body = {"client_request_id": request or crid(), **({"means": means} if means else {})}
        return self.g.post(self.phones[card], f"/api/bills/{kind}/{bill_id}/report", body)


def build(settings, monkeypatch) -> World:
    from smplwise.services import energy_billing as eb
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services.energy_billing_provider import set_provider
    from smplwise.services.tenants import gate_payments

    readings = FakeReadings()
    for meter, name in (("m1", "מונה 5"), ("m2", "מונה 9")):
        readings.add_meter(meter, name)
        readings.linear(meter, utc(2026, 6, 30, 21), NOW, 1_000_000, 1000, dt.timedelta(hours=6))
    set_provider(readings)
    monkeypatch.setattr(eb, "now_utc", lambda: NOW)
    monkeypatch.setattr(gate_payments, "_now", NOW.timestamp)
    g = build_gate(settings, monkeypatch)
    w = World(g, readings)

    def draw(snapshot, *, logo=None, watermark=None, lang="he") -> bytes:
        w.drawn.append(snapshot)
        return b"%PDF-1.7 " + str(snapshot["bill"]["number"]).encode() + (b" en" if lang == "en" else b"") + b"\n%%EOF"

    pdfseam.set_renderer(draw)
    g.card("a5", PARTNER, PHONE_PARTNER)  # before the switch too: a new resident would come with a customer of his own
    w.api("POST", "/energy/vat-rates", {"effective_from": "2025-01-01", "rate_percent": "18"}, 201)
    w.tariff = w.api("POST", "/energy/tariffs", {"name": "כללי", "price": "0.5000", "price_mode": "ex_vat", "effective_from": "2026-01-01"}, 201)["id"]
    a5, a9 = g.ids["a5"], g.ids["a9"]
    w.customer(BEFORE, "מונה 5", "2026-07-01", [{"unit_id": a5, "starts_on": "2026-01-01", "ends_on": "2026-09-30"}])
    w.bill(BEFORE, SEP)
    w.customer(DANA, "מונה 5", "2026-10-01", [{"unit_id": a5, "starts_on": "2026-10-01"}], DANA)
    w.customer(ELI, "מונה 9", "2026-10-01", [{"unit_id": a9, "starts_on": "2026-10-01"}], ELI)
    w.mark(DANA, DANA)
    w.mark(ELI, ELI)
    for name in (DANA, ELI, PARTNER):
        w.since(name, "2026-10-01")
    w.api("POST", f"/customers/{w.customers[DANA]['id']}/contacts", {"card_id": g.cards[PARTNER]["id"]})
    w.switch(True)
    return w


def close() -> None:
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services import water_billing
    from smplwise.services.energy_billing_provider import set_provider

    set_provider(None)
    pdfseam.set_renderer(None)
    water_billing.reset()


__all__ = ["BEFORE", "DANA", "ELI", "NOV", "NOW", "OCT", "PARKING", "PARTNER", "PHONE_A", "PHONE_B", "PHONE_BEFORE", "PHONE_PARTNER", "SEP", "TAX_ID", "WATER", "World", "build",
           "close"]
