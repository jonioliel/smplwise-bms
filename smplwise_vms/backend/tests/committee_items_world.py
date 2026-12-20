"""TENANTS-COMMITTEE-SCHEDULES-2740 test world: the residents' gate world (tests/tenants_gate_world.py) joined with the FAKE scheduler
component and bridge of the schedules tests (tests/fake_scheduler.py, the twelve anonymised patterns). Nothing here reaches a network,
Home Assistant or a device: every schedule change lands in the fake.

The committee: Dana (building A, PHONE_A) is the chair, her Android phone approved for committee mode; committee mode is on for building A
and `committee.schedules` = `immediate`. The executor runs inline after the gate's transaction (`committee_schedules.SYNC`), in an empty
context (no request), exactly as the background thread would.

Every name and number is invented (the 050-000-0xxx block)."""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field, replace
from typing import Any

import fake_scheduler
from fake_scheduler import SHABBAT, FakeScheduler, FakeTransport
from tenants_gate_world import API, PHONE_A, Gate, build_gate, crid

DANA, ELI, BINA = "דנה לוי", "אלי מזרחי", "בינה כץ"

# the patterns of fake_scheduler.seed_live_like used here
OFFICE = "4"   # "Office light on weekdays": slot 0 08:00-18:00 light on, slot 1 18:00 point light off
SHUTTER = "5"  # "Gym shutter": slot 0 07:00-19:00 position 10, slot 1 19:00-00:00 close
ALARM = "6"    # "Arm the home panel": an alarm class - never exposed
UNKNOWN = "7"  # a script the system does not know: not understood - never exposed
SUNSET = "8"   # "Yard light in season": a sun-relative start
GATE = "12"    # "Gate": a gate cover - the door class, sensitive


@dataclass
class World:
    g: Gate
    fake: FakeScheduler
    tr: FakeTransport
    sids: dict[str, str]
    dana: dict[str, Any] = field(default_factory=dict)
    member: dict[str, Any] = field(default_factory=dict)

    # ---------------------------------------------------------------- operator side

    @property
    def c(self):
        return self.g.c

    @property
    def building(self) -> str:
        return self.g.ids["building"]

    def schedule(self, pattern: str) -> dict[str, Any]:
        r = self.c.get(f"{API}/schedules/{self.sids[pattern]}")
        assert r.status_code == 200, r.text
        return r.json()["schedule"] if "schedule" in r.json() else r.json()

    def revision(self, pattern: str) -> str:
        with self.g.db.connection(mode="read") as conn:
            return conn.execute("SELECT revision FROM schedule_cache WHERE schedule_id = ?", (self.sids[pattern],)).fetchone()[0]

    def body(self, pattern: str = OFFICE, slot: int = 0, fld: str = "start", lo: int = 420, hi: int = 540, step: int = 15, **extra: Any) -> dict[str, Any]:
        return {"building_id": self.building, "schedule_id": self.sids[pattern], "slot_index": slot, "field": fld, "min": lo, "max": hi, "step": step, **extra}

    def preview(self, headers: dict | None = None, expect: int = 200, **kw: Any) -> dict[str, Any]:
        r = self.c.post(f"{API}/tenants/committee/items/preview", json=self.body(**kw), headers=headers)
        assert r.status_code == expect, r.text
        return r.json()

    def expose(self, pattern: str = OFFICE, headers: dict | None = None, expect: int = 201, name: str = "תאורת הלובי", **kw: Any) -> dict[str, Any]:
        body = self.body(pattern, **kw)
        body.setdefault("name_he", name)
        body.setdefault("name_en", "Lobby lights")
        body.setdefault("base_revision", self.revision(pattern))
        r = self.c.post(f"{API}/tenants/committee/items", json=body, headers=headers)
        assert r.status_code == expect, r.text
        return r.json()

    def items(self, headers: dict | None = None) -> list[dict[str, Any]]:
        r = self.c.get(f"{API}/tenants/committee/items", params={"building_id": self.building}, headers=headers)
        assert r.status_code == 200, r.text
        return r.json()["items"]

    def item(self, item_id: str) -> dict[str, Any]:
        return next(i for i in self.items() if i["id"] == item_id)

    def changes(self, headers: dict | None = None) -> list[dict[str, Any]]:
        r = self.c.get(f"{API}/tenants/committee/changes", params={"building_id": self.building}, headers=headers)
        assert r.status_code == 200, r.text
        return r.json()["changes"]

    def decide(self, change_id: str, verb: str, body: dict | None = None, headers: dict | None = None, expect: int = 200) -> dict[str, Any]:
        r = self.c.post(f"{API}/tenants/committee/changes/{change_id}/{verb}", json=body or {}, headers=headers)
        assert r.status_code == expect, r.text
        return r.json()

    def settings(self, **building_values: Any) -> None:
        self.g.put_settings(buildings={self.building: building_values})

    # ---------------------------------------------------------------- the phone (committee mode in the gate)

    def gate_items(self, paired: dict | None = None, expect: int = 200) -> dict[str, Any]:
        r = self.g.get(paired or self.dana, "/api/c/items")
        assert r.status_code == expect, r.text
        return r.json() if expect == 200 else {}

    def ask(self, item_id: str, frm: int, to: int, paired: dict | None = None, expect: int = 202, rid: str | None = None) -> dict[str, Any]:
        r = self.g.post(paired or self.dana, f"/api/c/items/{item_id}/value", {"client_request_id": rid or crid(), "from": frm, "to": to})
        assert r.status_code == expect, r.text
        return r.json() if r.content else {}

    def undo(self, item_id: str, paired: dict | None = None, expect: int = 202) -> dict[str, Any]:
        r = self.g.post(paired or self.dana, f"/api/c/items/{item_id}/undo", {"client_request_id": crid()})
        assert r.status_code == expect, r.text
        return r.json() if r.content else {}

    def withdraw(self, item_id: str, paired: dict | None = None, expect: int = 200) -> dict[str, Any]:
        r = self.g.post(paired or self.dana, f"/api/c/items/{item_id}/withdraw", {"client_request_id": crid()})
        assert r.status_code == expect, r.text
        return r.json() if r.content else {}

    # ---------------------------------------------------------------- the fake component

    def slot(self, pattern: str, index: int) -> dict[str, Any]:
        return self.fake.items[self.sids[pattern]]["timeslots"][index]

    def edits(self) -> list[dict[str, Any]]:
        return [c for c in self.fake.bridge_calls if c.get("op") == "edit"]

    def change_row(self, change_id: str) -> dict[str, Any]:
        return self.g.rows("SELECT * FROM tenant_committee_changes WHERE id = ?", change_id)[0]

    def item_row(self, item_id: str) -> dict[str, Any]:
        return self.g.rows("SELECT * FROM tenant_committee_items WHERE id = ?", item_id)[0]

    def run(self) -> int:
        from smplwise.services import committee_schedules

        return committee_schedules.run_due(self.g.db)


def build_world(settings, monkeypatch, *, sync: bool = True) -> World:
    from smplwise.services import alarm_codes as codes
    from smplwise.services import committee_schedules, ha_bridge, schedule_ops, schedules
    from smplwise.services.tenants import committee_items

    s = replace(settings, ha_url="http://ha.local:8123", ha_token="secret-token-value")
    g = build_gate(s, monkeypatch)
    fake = FakeScheduler()
    sids = fake_scheduler.seed_live_like(fake)
    fake_scheduler.seed_mirror(g.db, fake)
    secret = g.c.get(f"{API}/ha/bridge/pairing").json()["pairing_code"]
    assert g.c.post(f"{API}/ha/bridge/ping", json=ha_bridge.sign(secret, {"version": "0.3.0"})).status_code == 200
    tr = FakeTransport(fake, secret)
    schedules.set_transport(tr)
    schedules.MIRROR.reset()
    schedules.MIRROR.debounce_s = 0
    schedules.MIRROR.clock = lambda: fake.now()
    schedules.MIRROR.bind(g.db, s)
    schedule_ops.reset_limits()
    codes.LOCKOUT.reset()
    r = g.c.patch(f"{API}/settings", json={"schedules.enabled": "true", "schedules.shabbat_sensor": SHABBAT, "schedules.shabbat_sensor_force": True})
    assert r.status_code == 200, r.text
    schedules.MIRROR.pull(None, "test")  # the cache fills on the first read (as a GET of the schedules would); exposing reads its revision
    with g.db.connection(mode="read") as conn:
        assert conn.execute("SELECT COUNT(*) FROM schedule_cache").fetchone()[0] >= len(sids), "the fake's schedules are not in the cache"
    monkeypatch.setattr(committee_schedules, "SYNC", sync)
    monkeypatch.setattr(committee_schedules, "BACKGROUND", False)  # never a thread in tests: inline (sync) or only when the test runs it
    start = dt.datetime(2026, 12, 19, 9, 0, tzinfo=dt.timezone.utc)
    clock = {"t": start}
    monkeypatch.setattr(committee_items, "CLOCK", lambda: clock["t"])
    w = World(g=g, fake=fake, tr=tr, sids=sids)
    w.clock = clock  # type: ignore[attr-defined]
    w.dana = g.pair(PHONE_A, kind="android")
    g.session(w.dana)
    m = g.c.post(f"{API}/tenants/committee/members", json={"building_id": g.ids["building"], "card_id": g.cards[DANA]["id"], "capacity": "chair"})
    assert m.status_code == 201, m.text
    w.member = m.json()["member"]
    r = g.c.post(f"{API}/tenants/committee/devices/{w.dana['device_id']}/approve", json={"member_id": w.member["id"]})
    assert r.status_code == 200, r.text
    w.settings(**{"committee.app": True, "committee.schedules": "immediate"})
    return w


def teardown_world() -> None:
    from smplwise.services import alarm_codes as codes
    from smplwise.services import schedules

    schedules.set_transport(None)
    schedules.MIRROR.debounce_s = schedules.FETCH_DEBOUNCE_S
    schedules.MIRROR.clock = lambda: dt.datetime.now(dt.timezone.utc)
    schedules.MIRROR.reset()
    codes.LOCKOUT.reset()
