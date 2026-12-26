"""METER-CONTROL-SERVER-2780: the small building the meter control tests share. The meters stand behind a gateway that says when each was
read (the fake of tests/test_meters_easy_connect_2780.py): fake states only, no infrastructure, device or network.

One clock, `world.at`: the states carry it as their reading time, and `step` moves it and lets the server look, as its thread does."""
from __future__ import annotations

import datetime as dt
import zlib
from typing import Any

from conftest import as_user
from test_meters_easy_connect_2780 import API, ENERGY, connect, modbus, pick, rows, unit

from smplwise.services import energy_sampler, ha_sync, meter_history, meter_watch

UTC = dt.timezone.utc
CONTROL = f"{ENERGY}/control"
TREE = f"{ENERGY}/meter-tree"
NOON = dt.datetime(2026, 12, 22, 12, 45, tzinfo=UTC)  # a quarter hour begins here
KINDS = ("silent", "voltage", "spread", "pf", "gap", "never")


def iso(at: dt.datetime) -> str:
    return at.strftime("%Y-%m-%dT%H:%M:%SZ")


class World:
    """`put` says what a meter shows, `step` what happens every five minutes."""

    def __init__(self, w: dict[str, Any], monkeypatch) -> None:
        self.w, self.c, self.db, self.settings, self.ids = w, w["c"], w["db"], w["settings"], w["ids"]
        self.at = NOON
        self.shown: dict[int, dict[str, Any]] = {}
        self.meter: dict[int, str] = {}
        monkeypatch.setattr("time.time", lambda: self.at.timestamp())
        ha_sync.STATE.connected = True

    def put(self, n: int, name: str | None = None, *, main: bool = False, place: dict[str, str] | None = None, **show: Any) -> str:
        """Meter `n` shows these numbers from now on; the first time it is connected. `read=False` = the gateway stops reading it."""
        known = self.shown.setdefault(n, {"name": name or f"Meter {n}", "energy": "1500.0"})
        known.update(show)
        self._write(n)
        if n not in self.meter:
            ref = self._write(n)
            made = connect(self.w, [pick(ref, known["name"], main=main, accept_no_reading=True, **(place or {}))])["items"][0]
            assert made["status"] == "created", made
            self.meter[n] = made["meter_id"]
        return self.meter[n]

    def _write(self, n: int) -> str:
        k = dict(self.shown[n])
        if k.pop("read", True):
            k["seen"] = self.shown[n]["seen"] = self.at
        seen = k.pop("seen", self.at)
        return modbus(self.w, n, k.pop("name"), power_read=seen.isoformat(), detail_read=seen.isoformat(), **k)

    def look(self) -> dict[str, Any]:
        """What the server's thread does every five minutes."""
        energy_sampler.tick(self.db, self.settings, self.at.timestamp())
        return meter_watch.run(self.db, self.settings, self.at.timestamp())

    def step(self, times: int = 1, minutes: int = 5) -> None:
        for _ in range(times):
            self.at += dt.timedelta(minutes=minutes)
            for n in self.shown:
                self._write(n)
            self.look()

    def store(self) -> Any:
        return meter_history.store_for(self.settings)

    def get(self, path: str, user: str | None = None, expect: int = 200, **params: Any) -> dict[str, Any]:
        r = self.c.get(path, params=params, headers=as_user(user) if user else {})
        assert r.status_code == expect, r.text
        return r.json()

    def control(self, user: str | None = None, **params: Any) -> dict[str, Any]:
        return self.get(CONTROL, user, **params)

    def of(self, n: int, user: str | None = None) -> dict[str, Any]:
        return next(m for m in self.control(user)["meters"] if m["meter_id"] == self.meter[n])

    def tree(self, feeds: dict[int, int | None], expect: int = 200) -> dict[str, Any]:
        """Save who feeds whom, by the numbers of the meters."""
        items = [{"meter_id": self.meter[n], "parent_id": self.meter[p] if p else None} for n, p in feeds.items()]
        r = self.c.put(TREE, json={"revision": self.get(TREE)["revision"], "items": items})
        assert r.status_code == expect, r.text
        return r.json()

    def alerts(self, **params: Any) -> list[dict[str, Any]]:
        return self.get(f"{CONTROL}/alerts", **params)["items"]

    def patch(self, **values: Any) -> dict[str, Any]:
        r = self.c.patch(f"{ENERGY}/settings", json={f"energy.{k}": v for k, v in values.items()})
        assert r.status_code == 200, r.text
        return r.json()

    @staticmethod
    def customer_id(name: str) -> str:
        """As in the product, an id does not say the name: an answer that hides the name is searched for it."""
        return f"c-{zlib.crc32(name.encode()):08x}"

    def customer(self, n: int, account: str, customer: str) -> None:
        """An account of a customer whose formula holds the meter."""
        with self.db.connection() as conn:
            conn.execute("INSERT OR IGNORE INTO energy_customers(id, customer_number, name, created_at, updated_at) VALUES (?,?,?,'x','x')", (self.customer_id(customer), f"{len(customer):04d}{n}", customer))
            conn.execute("INSERT OR IGNORE INTO energy_tariffs(id, name, created_at, updated_at) VALUES ('t1', 'T', 'x', 'x')")
            conn.execute("""INSERT OR IGNORE INTO energy_accounts(id, name, customer_id, formula_json, tariff_id, period_months, period_anchor_day, first_period_start, timezone,
                            created_at, updated_at) VALUES (?, ?, ?, '{}', 't1', 1, 1, '2026-12-01', 'Asia/Jerusalem', 'x', 'x')""", (f"a-{account}", account, self.customer_id(customer)))
            conn.execute("INSERT INTO energy_account_meters(account_id, meter_id) VALUES (?, ?)", (f"a-{account}", self.meter[n]))


__all__ = ["API", "CONTROL", "ENERGY", "KINDS", "NOON", "TREE", "UTC", "World", "iso", "rows", "unit"]
