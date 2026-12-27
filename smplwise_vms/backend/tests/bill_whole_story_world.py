"""BILL-WHOLE-STORY-2800 test world: three months of a small building, with nothing between the numbers on the meters and the bills but the product.

Every hour the state mirror gets the number each meter shows, and the samplers of the electricity and the water read it from there into the real
stores. The billing, the turnover, the customer role and the residents' gate read those stores. One clock (`Time`) is the server's for all of it.

    A-5: דנה, and after her נועם.  "חשמל 5": 1 kWh an hour behind a 50 transformer that was typed as 40. "מים 5": 20 litres an hour
    A-9: אלי, all three months.     "חשמל 9": 2 kWh an hour. "מים 9": 50 litres an hour

`Meter` is the meter on the wall: what it shows and how fast it runs. `Story.books()` is the reckoning: what became of every hour of it. Every name, number and address is invented."""
from __future__ import annotations

import datetime as dt
import re
import time
import uuid
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from conftest import as_user
from tenants_gate_world import API, PHONE_A, PHONE_B, Gate, build_gate, set_switch

TZ, UTC = ZoneInfo("Asia/Jerusalem"), dt.timezone.utc
REAL = dt.datetime
HOUR = dt.timedelta(hours=1)
DANA, ELI, NOAM = "דנה לוי", "אלי מזרחי", "נועם בדוי"
PHONE_NOAM = "050-000-0104"
E, WATER = "/energy", "/infra/water"
BASE = {"energy": E, "water": WATER}
WORDS = {"draft": "טיוטה", "paid": "שולם"}


def at(month: int, day: int, hour: int = 0, minute: int = 0) -> dt.datetime:
    """A moment of 2026 by the clock on the wall."""
    return REAL(2026, month, day, hour, minute, tzinfo=TZ).astimezone(UTC)


def iso(moment: dt.datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def moment(text: str) -> dt.datetime:
    return REAL.fromisoformat(text.replace("Z", "+00:00"))


def local_day(day: str, more: int = 0) -> dt.datetime:
    """The midnight this day begins, or `more` days later."""
    d = dt.date.fromisoformat(day) + dt.timedelta(days=more)
    return REAL(d.year, d.month, d.day, tzinfo=TZ).astimezone(UTC)


def first_name(name: str) -> str:
    return name.split()[0]


def hours(a: dt.datetime, b: dt.datetime) -> Decimal:
    return Decimal(int((b - a).total_seconds())) / 3600


class Time:
    """One clock for the whole server: `time.time()` and `datetime.now()` are the hour of the story."""

    def __init__(self, now: dt.datetime) -> None:
        self.now = now

    def install(self, monkeypatch) -> None:
        clock = self

        class Kind(type):
            def __instancecheck__(cls, x: object) -> bool:
                return isinstance(x, REAL)

            def __subclasscheck__(cls, c: type) -> bool:
                return issubclass(c, REAL)

        class Now(REAL, metaclass=Kind):
            @classmethod
            def now(cls, tz=None):
                return REAL.fromtimestamp(clock.now.timestamp(), tz)

            @classmethod
            def utcnow(cls):
                return clock.now.replace(tzinfo=None)

        monkeypatch.setattr(dt, "datetime", Now)
        monkeypatch.setattr(time, "time", lambda: clock.now.timestamp())


@dataclass
class Meter:
    """The meter on the wall. `rate`: what goes through in an hour, kWh or litres. `ratio`: of the transformer that is really there."""
    name: str
    medium: str
    entity: str
    unit: str
    rate: Decimal
    ratio: int = 1
    typed: int = 0  # the ratio somebody typed when it was connected; 0: the real one
    id: str = ""
    began: dt.datetime = field(default_factory=lambda: at(8, 31, 12))
    first: Decimal = Decimal(1000)  # what it showed then
    jumps: list[tuple[dt.datetime, Decimal]] = field(default_factory=list)  # a false rise of the number, from this moment on

    def shows(self, moment: dt.datetime) -> Decimal:
        return self.first + self.rate * hours(self.began, moment) / self.ratio + sum((up for t, up in self.jumps if t <= moment), Decimal(0))

    def swap(self, moment: dt.datetime, *, shows: str, ratio: int) -> Decimal:
        """Another meter in its place. What the old one showed at the end."""
        last = self.shows(moment)
        self.began, self.first, self.ratio, self.jumps = moment, Decimal(shows), ratio, []
        return last


class Story:
    def __init__(self, g: Gate, settings: Any, clock: Time) -> None:
        self.g, self.settings, self.clock = g, settings, clock
        self.meters: dict[str, Meter] = {}
        self.customers: dict[str, dict[str, Any]] = {}
        self.accounts: dict[tuple[str, str], dict[str, Any]] = {}  # (medium, whose) -> the account
        self.tariffs: dict[str, str] = {}
        self.phones: dict[str, dict[str, Any]] = {}
        self.empties: dict[str, list[tuple[dt.datetime, dt.datetime, Decimal]]] = {}  # meter -> the hours between two customers, as the turnover said them
        self.hours: dict[str, tuple[dt.datetime | None, dt.datetime | None]] = {}  # account -> when its customer entered and left, if inside a day
        self.twice: set[str] = set()
        self.rounding = Decimal(0)  # the stories measure in whole hundredths, so there a bill is exactly what was measured
        self.holes = False  # a meter was replaced and nobody read the old one: the time since its last reading is measured by nothing
        self.automatic = False  # every morning at seven the bills that are due are made, and old drafts are deleted
        self.papers: dict[str, str] = {}  # the number of a bill -> the words on its paper

    # ---------------------------------------------------------------- time and the meters

    @property
    def now(self) -> dt.datetime:
        return self.clock.now

    def go(self, until: dt.datetime) -> None:
        """The hours pass: at every full hour the mirror has what the meters show, and the samplers read it."""
        from smplwise.services import energy_billing, energy_sampler, water_billing, water_sampler

        step = self.now.replace(minute=0, second=0, microsecond=0) + HOUR
        while step <= until:
            self.clock.now = step
            self.mirror()
            for sampler in (energy_sampler, water_sampler):
                assert "skipped" not in (done := sampler.tick(self.g.db, self.settings, require_connection=False)) and not done.get("paused"), done
            if self.automatic and step.astimezone(TZ).hour == 7:
                energy_billing.auto_generate(self.g.db, settings=self.settings)
                water_billing.auto_generate(self.g.db, self.settings)
                energy_billing.retention(self.g.db, self.settings.data_dir)
                water_billing.retention(self.g.db)
            step += HOUR
        self.clock.now = until
        self.g.clock.t = max(self.g.clock.t, until.timestamp())

    def mirror(self) -> None:
        from smplwise.services import ha_sync

        with self.g.db.connection(durable=False) as conn:
            for m in self.meters.values():
                shown = m.shows(self.now)
                unit, kind = ("kWh", "energy") if m.medium == "energy" else ("L", "water")
                ha_sync.upsert_state(conn, {"entity_id": m.entity, "state": f"{shown:.6f}", "attributes": {
                    "friendly_name": m.name, "unit_of_measurement": unit, "device_class": kind, "state_class": "total_increasing"}}, seen=iso(self.now))
                if not m.id:  # each of them is a device of its own
                    conn.execute("INSERT OR REPLACE INTO ha_devices(device_id, name, updated_at) VALUES (?, ?, ?)", (f"d-{m.entity}", m.name, iso(self.now)))
                    conn.execute("UPDATE ha_entities SET device_id = ?, original_name = ? WHERE entity_id = ?", (f"d-{m.entity}", m.name, m.entity))

    def connect(self, *meters: Meter) -> None:
        for m in meters:
            self.meters[m.name] = m
        self.mirror()
        done = self.api("POST", "/energy/connect", {"items": [
            {"ref": m.entity, "medium": "electricity" if m.medium == "energy" else "water", "name": m.name, "unit_id": self.g.ids[m.unit],
             **({"ratio": m.typed or m.ratio} if m.medium == "energy" else {})} for m in meters]})
        for m, item in zip(meters, done["items"], strict=True):
            m.id = item["meter_id"]
            assert m.id, item

    def correct_ratio(self, meter: str, ratio: int, day: str, expect: int = 200) -> dict[str, Any]:
        path = f"{E}/meters/{self.meters[meter].id}"
        return self.api("POST", f"{path}/ratio", {"revision": self.api("GET", path)["revision"], "effective_date": day, "ratio": ratio}, expect)

    def replace(self, meter: str, when: dt.datetime, *, shows: int, ratio: int) -> None:
        """Another meter on the wall, and ten minutes later somebody writes down what the two of them show."""
        self.go(when)
        last, path = self.meters[meter].swap(when, shows=str(shows), ratio=ratio), f"{E}/meters/{self.meters[meter].id}"
        self.go(when + dt.timedelta(minutes=10))
        self.api("POST", f"{path}/replace", {"revision": self.api("GET", path)["revision"], "at": iso(when), "old_final_reading_kwh": float(last),
                                             "new_start_reading_kwh": shows, "ratio": ratio, "confirm": True})

    # ---------------------------------------------------------------- the office

    def api(self, method: str, path: str, body: dict | None = None, expect: int = 200, user: str | None = None) -> Any:
        r = self.g.c.request(method, API + path, json=body, headers=as_user(user) if user else {})
        assert r.status_code == expect, f"{method} {path}: {r.status_code} {r.text}"
        return r.json() if r.content else None

    def account(self, whose: str, medium: str, meter: str, first: str, **more: Any) -> dict[str, Any]:
        self.accounts[medium, whose] = self.api("POST", f"{BASE[medium]}/accounts", {
            "name": f"{meter} {whose}", "customer_id": self.customers[whose]["billing"]["id"], "formula": {"ast": {"m": self.meters[meter].id}},
            "tariff_id": self.tariffs[medium], "period_months": 1, "period_anchor_day": 1, "first_period_start": first, "auto_mode": "off", **more}, 201)
        return self.accounts[medium, whose]

    def draft(self, medium: str, whose: str, first: str, last: str, user: str | None = None) -> dict[str, Any]:
        return self.api("POST", f"{BASE[medium]}/accounts/{self.accounts[medium, whose]['id']}/bills",
                        {"period": {"from": first, "to": last}, "client_request_id": uuid.uuid4().hex}, 201, user)

    def said(self, medium: str, bill: dict[str, Any], user: str | None = None) -> dict[str, Any]:
        return self.api("GET", f"{BASE[medium]}/bills/{bill['id']}/before-issue", user=user)

    def issue(self, medium: str, bill: dict[str, Any], user: str | None = None, **more: Any) -> dict[str, Any]:
        """Issued with nothing said before it, unless `more` answers what is said."""
        if not more:
            said = self.said(medium, bill, user)
            assert (said["billed"], said["readings"], said["revision"]) == ([], [], None), said
        return self.api("POST", f"{BASE[medium]}/bills/{bill['id']}/issue", {"row_version": bill["row_version"], "client_request_id": uuid.uuid4().hex, **more}, user=user)

    def bill(self, medium: str, whose: str, first: str, last: str, user: str | None = None) -> dict[str, Any]:
        return self.issue(medium, self.draft(medium, whose, first, last, user), user)

    def bills(self, medium: str) -> list[dict[str, Any]]:
        """Every bill there is of this kind, whole."""
        rows = self.api("GET", f"{BASE[medium]}/bills?limit=500")["items"]
        return [self.api("GET", f"{BASE[medium]}/bills/{r['id']}") for r in rows]

    def turn(self, leaves: dt.datetime, enters: dt.datetime, user: str | None = None, *, who: str = DANA, name: str = NOAM, phone: str = PHONE_NOAM,
             blocked: tuple[str, ...] = (), missing: tuple[str, ...] = ()) -> dict[str, Any]:
        """`who` leaves the unit and `name` enters it, each at his hour. The preview first, and then exactly what it said. `blocked`: it says that it
        cannot be. `missing`: what it says besides, and is accepted."""
        url, a, b = f"/customers/{self.customers[who]['id']}/turnovers", leaves.astimezone(TZ), enters.astimezone(TZ)
        [holding] = self.api("GET", f"/customers/{self.customers[who]['id']}")["holdings"]
        body = {"holding_id": holding["id"], "ends_on": f"{a:%Y-%m-%d}", "ends_time": f"{a:%H:%M}", "starts_on": f"{b:%Y-%m-%d}", "starts_time": f"{b:%H:%M}",
                "leaving": [], "next": {"name": name, "kind": "person", "phone": phone, "resident": {"make": True}}}
        self.plan = plan = self.api("POST", f"{url}/preview", body, user=user)
        said = tuple(tuple(sorted(x["code"] for x in plan[part])) for part in ("blockers", "missing"))
        assert said == (blocked, missing), plan
        if blocked:
            return plan
        done = self.api("POST", url, {**body, "plan": plan["plan"], "accept_missing": bool(missing), "client_request_id": uuid.uuid4().hex}, 201, user)
        self.before = (dict(self.accounts), dict(self.hours), {k: list(v) for k, v in self.empties.items()})
        [new] = [c for c in self.api("GET", "/customers")["items"] if c["name"] == name]
        self.customers[name] = self.api("GET", f"/customers/{new['id']}")
        for medium in BASE:
            [self.accounts[medium, name]] = self.api("GET", f"{BASE[medium]}/accounts?customer_id={self.customers[name]['billing']['id']}")["items"]
            old = self.accounts[medium, who]["id"]
            self.hours[self.accounts[medium, name]["id"]], self.hours[old] = (enters, None), (self.hours.get(old, (None, None))[0], leaves)
        for gone in (x for x in plan["accounts"] if x["empty"]):
            self.empties.setdefault(gone["meters"][0]["name"], []).append((leaves, enters, Decimal(gone["empty"]["quantity"])))
        return done

    def undo(self, turnover: dict[str, Any], user: str | None = None, who: str = DANA) -> None:
        self.api("POST", f"/customers/{self.customers[who]['id']}/turnovers/{turnover['id']}/undo", user=user)
        self.accounts, self.hours, self.empties = self.before

    def second(self, whose: str, meter: str) -> str:
        """One more account, over a meter that has one."""
        self.account(whose, "energy", meter, "2026-10-01")
        return whose

    def card_of(self, name: str) -> str:
        [card] = self.g.rows("SELECT id FROM tenant_cards WHERE name = ? AND removed_at IS NULL", name)
        return card["id"]

    def put_pay(self, **fields: str) -> None:
        body: dict[str, Any] = {"how_to_pay": fields}
        body["pay_confirmed"] = self.api("PUT", "/energy/billing-settings", body, 409)["details"]["confirm"]
        self.api("PUT", "/energy/billing-settings", body)

    # ---------------------------------------------------------------- the reckoning

    def measured(self, meter: str, a: dt.datetime, b: dt.datetime) -> Decimal:
        """What the meters' own screen says of this time, kWh or cubic metres."""
        m = self.meters[meter]
        [item] = self.api("GET", f"{E if m.medium == 'energy' else WATER}/consumption?meter_ids={m.id}&from={iso(a)}&to={iso(b)}")["items"]
        assert item["coverage"] == "full" or self.holes, (meter, a, b, item)
        return Decimal(str(item["kwh"])) if m.medium == "energy" else Decimal(str(item["litres"])) / 1000

    def books(self, meter: str, until: dt.datetime) -> list[str]:
        """Every hour of a meter from 1 September until `until`, by what becomes of it: a line for each issued bill and each draft, for the hours
        between two customers, for days without a bill and for what nobody billed yet. The lines follow each other without a hole and without two
        bills over one hour. Each of them, with the false jumps that were taken off it, is what was measured in its hours, and so is their sum.
        `twice`: the bills somebody issued although he was told that their hours are billed."""
        m = self.meters[meter]
        used, unit = ("consumption_kwh", "kwh") if m.medium == "energy" else ("consumption_m3", "m3")
        rows: list[tuple[dt.datetime, dt.datetime, str, Decimal, Decimal]] = [(a, b, "ריק", q, Decimal(0)) for a, b, q in self.empties.get(meter, [])]
        for b in self.bills(m.medium):
            days, lines = b["snapshot"]["period"], [x for x in b["snapshot"]["meters"] if x["meter_id"] == m.id]
            if b["state"] == "void" or b["id"] in self.twice or not lines:
                continue
            [line] = lines
            assert (line["coefficient"], Decimal(line[used])) == ("1", Decimal(b[unit])) == ("1", sum(Decimal(x[unit]) for x in b["snapshot"]["lines"] if x.get("component") != "sewage"))
            off = sum((Decimal(r[unit]) for r in line.get("removed", [])), Decimal(0))
            rows.append((moment(days["start_utc"]), moment(days["end_utc"]), f"{WORDS.get(b['state'], 'חשבון')} {first_name(b['snapshot']['customer']['name'])}", Decimal(b[unit]), off))
        for (medium, whose), account in self.accounts.items():
            if medium == m.medium and account["formula"]["ast"] == {"m": m.id}:
                status = self.api("GET", f"{BASE[medium]}/accounts/{account['id']}/status")
                enters, leaves = self.hours.get(account["id"], (None, None))
                by_hand = [o["by_hand"] for x in self.api("GET", f"/customers/{self.customers[whose]['id']}/turnovers")["items"] for o in x["opened"]
                           if o["account_id"] == account["id"] and o["by_hand"]]
                # BILL-DAYS-NOT-BILLED-2820: the page says the days the turnover left to a person, too. They are the same days
                told = [g for g in status["billing_gaps"] if g.get("why") != "before" or not any(h["from"] <= g["from"] and g["to"] <= h["to"] for h in by_hand)]
                for word, gaps in (("חסר חשבון", told), ("בלי חשבון", status["days_given_up"]), ("מחכה לחשבון", by_hand)):
                    for gap in gaps:
                        a, b = local_day(gap["from"]), local_day(gap["to"], 1)
                        a, b = max(a, enters or a), min(b, leaves or b)
                        rows.append((a, b, f"{word} {first_name(whose)}", self.measured(meter, a, b), Decimal(0)))
        rows.sort(key=lambda r: r[:2])
        reached = max([at(9, 1), *(r[1] for r in rows)])
        if reached < until:
            rows.append((reached, until, "פתוח", self.measured(meter, reached, until), Decimal(0)))
        out, reached = [], at(9, 1)
        for a, b, word, quantity, off in rows:
            assert a == reached, f"{meter}: {'two bills over' if a < reached else 'nobody has'} {a.astimezone(TZ)} - {reached.astimezone(TZ)}: {rows}"
            assert abs(quantity + off - self.measured(meter, a, b)) <= self.rounding, (meter, word, a, b, quantity, off, self.measured(meter, a, b))
            out.append(f"{a.astimezone(TZ):%d.%m %H:%M} - {b.astimezone(TZ):%d.%m %H:%M} {word} {quantity.normalize():f}" + (f" (הוסר {off.normalize():f})" if off else ""))
            reached = b
        assert abs(sum((q + off for _a, _b, _w, q, off in rows), Decimal(0)) - self.measured(meter, at(9, 1), reached)) <= self.rounding * len(rows), meter
        return out

    # ---------------------------------------------------------------- the residents

    def resident(self, card: str, path: str = "", expect: int = 200) -> Any:
        """What this person's phone gets from the residents' gate."""
        p = self.phones[card]
        self.g.session(p)
        r = self.g.get(p, f"/api/bills{path}")
        assert r.status_code == expect, f"{path}: {r.status_code} {r.content[:300]!r}"
        return r.json() if r.headers.get("content-type", "").startswith("application/json") else r

    def says_paid(self, card: str, bill: dict[str, Any]) -> int:
        """ "I paid", from this person's phone."""
        self.g.session(self.phones[card])
        return self.g.post(self.phones[card], f"/api/bills/electricity/{bill['id']}/report", {"client_request_id": uuid.uuid4().hex, "means": "transfer"}).status_code

    def sees(self, card: str, *mine: dict[str, Any]) -> None:
        """These bills and nothing else: every other bill there is, a draft and a cancelled one too, is the same answer as one that does not exist."""
        nothing = self.resident(card, "/electricity/there-is-no-such-bill", 404)
        listed = self.g.get(self.phones[card], "/api/bills")
        assert listed.status_code == 200 or (not mine and listed.json() == nothing), listed.content[:300]
        assert {b["id"] for b in listed.json().get("items", [])} == {b["id"] for b in mine}, card
        for medium, kind in (("energy", "electricity"), ("water", "water")):
            for b in self.bills(medium):
                got = self.g.get(self.phones[card], f"/api/bills/{kind}/{b['id']}")
                if b["id"] in {m["id"] for m in mine}:
                    assert (got.status_code, got.json()["bill"]["total"], got.json()["bill"]["quantity"]) == (200, b["total"], b.get("kwh") or b.get("m3")), card
                else:
                    assert (got.status_code, got.json()) == (404, nothing), (card, b["snapshot"]["customer"]["name"], b["state"])

    def paper(self, card: str, medium: str, bill: dict[str, Any]) -> str:
        """The words on the paper of this bill, as this person's phone gets it."""
        got = self.resident(card, f"/{'electricity' if medium == 'energy' else 'water'}/{bill['id']}/file")
        assert got.content.startswith(b"%PDF"), got.content[:100]
        return self.papers[bill["number"]]

    def month(self, card: str, month: str) -> dict[str, tuple[str, str, str]]:
        """What the usage page says of a month: the first day, the last one and how much, by kind."""
        return {i["kind"]: (m["period"]["start"], m["period"]["end"], m["quantity"]) for i in self.resident(card, "/usage")["items"] for m in i["months"] if m["month"] == month}

    def sign_in(self, card: str, phone: str) -> None:
        self.phones[card] = self.g.pair(phone, client=self.g.public(f"2001:db8:{0x90 + len(self.phones):x}::7"))


def build(settings: Any, monkeypatch: Any) -> Story:
    """31 August 2026, noon: the building, the meters, the prices and two customers. Nothing was billed yet."""
    from smplwise import db
    from smplwise.services import bill_pdf_html, water_billing, water_runtime, water_sampler
    from smplwise.services import energy_billing as eb
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services.bill_pdf_model import BillSnapshot
    from smplwise.services.energy_billing_provider import set_provider

    monkeypatch.setattr(db, "POOL_EVERY_HANDLE", True)  # as in the running system: thousands of hours, and the files are not opened again in each
    set_provider(None)
    water_sampler.SAMPLER.shutdown()
    water_runtime.reset()
    water_billing.reset()
    monkeypatch.setattr(eb, "AUTO_EVERY_S", 10**9)
    clock = Time(at(8, 31, 12))
    g = build_gate(settings, monkeypatch)
    _ = g.app  # everything is imported before the clock is turned back
    clock.install(monkeypatch)
    g.clock.t = clock.now.timestamp()
    s = Story(g, settings, clock)

    def draw(snapshot: dict[str, Any], *, logo=None, watermark=None) -> bytes:
        page = bill_pdf_html.build_html(BillSnapshot.from_billing_snapshot(snapshot), False)
        s.papers[snapshot["bill"]["number"]] = re.sub(r"\s+", " ", re.sub("<style.*?</style>|<[^>]+>", " ", page, flags=re.S))
        return b"%PDF-1.7 " + str(snapshot["bill"]["number"]).encode() + b"\n%%EOF"

    pdfseam.set_renderer(draw)
    s.api("PUT", f"{WATER}/settings", {"water.enabled": True})
    water_sampler.SAMPLER.shutdown()
    s.connect(Meter("חשמל 5", "energy", "sensor.five_energy", "a5", Decimal(1), 50, 40), Meter("חשמל 9", "energy", "sensor.nine_energy", "a9", Decimal(2)),
              Meter("מים 5", "water", "sensor.five_water", "a5", Decimal(20)), Meter("מים 9", "water", "sensor.nine_water", "a9", Decimal(50)))
    s.api("POST", f"{E}/vat-rates", {"effective_from": "2025-01-01", "rate_percent": "18"}, 201)
    s.tariffs["energy"] = s.api("POST", f"{E}/tariffs", {"name": "חשמל", "price": "0.5000", "price_mode": "ex_vat", "effective_from": "2026-01-01"}, 201)["id"]
    s.tariffs["water"] = s.api("POST", f"{WATER}/tariffs", {"name": "מים וביוב", "water_price": "10.00", "sewage_price": "5.00", "price_mode": "ex_vat",
                                                            "effective_from": "2026-01-01"}, 201)["id"]
    set_switch(g.db, "customers.enabled", True)
    for name, unit, phone, n in ((DANA, "a5", PHONE_A, 5), (ELI, "a9", PHONE_B, 9)):
        s.api("PATCH", f"/tenants/cards/{g.cards[name]['id']}", {"revision": g.card_now(name)["revision"], "lives_from": "2026-08-31"})
        made = s.api("POST", "/customers", {"name": name, "phone": phone, "holdings": [{"unit_id": g.ids[unit], "starts_on": "2026-09-01"}],
                                            "contacts": [g.cards[name]["id"]]}, 201)
        s.customers[name] = s.api("POST", f"/customers/{made['id']}/billing", {"revision": made["revision"]})
        s.api("POST", f"/customers/{made['id']}/contacts", {"card_id": g.cards[name]["id"], "sees_bills": True})
        s.account(name, "energy", f"חשמל {n}", "2026-09-01")
        s.account(name, "water", f"מים {n}", "2026-09-01")
    g.put_settings(values={"bills.enabled": True, "bills.days_after_leaving": 90, "pairing.browser_idle_days": 90, "pairing.browser_max_days": 365})
    s.sign_in(DANA, PHONE_A)
    s.sign_in(ELI, PHONE_B)
    return s


def close(s: Story) -> None:
    from smplwise.services import energy_billing_pdf as pdfseam
    from smplwise.services import energy_store, water_billing, water_meters, water_runtime, water_sampler

    pdfseam.set_renderer(None)
    water_sampler.SAMPLER.shutdown()
    water_runtime.reset()
    water_billing.reset()
    for file in (s.g.db, energy_store.store_for(s.settings).db, water_meters.store_for(s.settings).db):
        file.close_pool()
