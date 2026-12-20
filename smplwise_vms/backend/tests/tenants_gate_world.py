"""TENANTS-GATE-2690 test world: the operator app with Tenant Relations and the residents' gate switched on, two buildings with
units and resident cards, the public listener's app built by public_runtime (no socket: an ASGI test client), the WhatsApp side
replaced by tests/tenants_wa_fake.py and one clock for the gate.

Every phone number, name and address here is invented (the 050-000-0xxx block and example.test hosts)."""
from __future__ import annotations

import base64
import hashlib
import uuid
from dataclasses import dataclass, field
from typing import Any

from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
BASE = "https://arx.example.test"
PREFIX = "home"
PHONE_A = "050-000-0101"
PHONE_B = "050-000-0102"
PHONE_C = "050-000-0103"
UNKNOWN = "050-000-0999"
COOKIE = "__Host-arx_res"  # COOKIE-HOST-PREFIX-PUBLIC-2740 (was `__Secure-arx_res` at /<prefix>/api/session)


def net(n: int) -> str:
    """A client address of its own network. The listener keys IPv4 clients by their /24 and IPv6 clients by their /64, so every test
    address is an IPv6 documentation address in a /64 of its own (`net(30)` and `net(31)` are two networks, as two homes would be)."""
    return f"2001:db8:{n:x}::7"


class Clock:
    def __init__(self, t: float = 1_900_000_000.0) -> None:
        self.t = t

    def __call__(self) -> float:
        return self.t

    def advance(self, s: float) -> None:
        self.t += s


def crid() -> str:
    return str(uuid.uuid4())


def set_switch(db: Database, key: str, on: bool | str) -> None:
    value = on if isinstance(on, str) else ("true" if on else "false")
    with db.connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))


@dataclass
class Gate:
    """One world: `c` the operator client (joni = system_admin), `db`, `ids`, the cards by name, the fake WhatsApp, the clock."""

    c: TestClient
    db: Database
    settings: Any
    ids: dict[str, str]
    wa: Any
    clock: Clock
    cards: dict[str, dict[str, Any]] = field(default_factory=dict)
    attested: set[str] = field(default_factory=set)  # the app keys the faked Key Attestation vouches for (row ANDROID's verifier)
    _app: Any = None

    # ---------------------------------------------------------------- the public side

    @property
    def app(self):
        if self._app is None:
            self._app = self.build()
        return self._app

    def build(self):
        from smplwise.services.tickets.public_runtime import RUNTIME

        app = RUNTIME.build_app(self.db, clock=self.clock)
        if app.gate_family is not None:
            app.gate_family.switch.refresh()
        return app

    def rebuild(self):
        """A restart of the listener: a new app, new in-memory counters and sessions; the database stays."""
        self._app = self.build()
        return self._app

    def public(self, peer: str = net(1), app: Any = None) -> TestClient:
        return TestClient(app or self.app, base_url=BASE, client=(peer, 50000))

    def refresh(self) -> None:
        if self._app is not None and self._app.gate_family is not None:
            self._app.gate_family.switch.refresh()

    def link(self, building: str = "building") -> str:
        from smplwise.services.tenants import gate_links

        return gate_links.building_link(self.db, self.settings.data_dir, self.ids[building])

    def phone_key(self, phone: str) -> str:
        from smplwise.services.tenants import store
        from smplwise.services.tenants.model import normalise_phone

        with self.db.connection(mode="read") as conn:
            return store.phone_key(conn, normalise_phone(phone))

    def start(self, phone: str, client: TestClient | None = None, building: str = "building", link: str | None = None):
        cl = client or self.public()
        return cl.post(f"/{PREFIX}/api/pair/start", json={"phone": phone}, headers={"x-gate-building": link or self.link(building)})

    def code_for(self, phone: str) -> str | None:
        from smplwise.services.tenants import gate_pairing

        gate_pairing.DISPATCH.drain()
        return self.wa.last_code(self.phone_key(phone))

    def verify(self, attempt: str, code: str, client: TestClient | None = None, kind: str = "browser", key: str | None = None):
        cl = client or self.public()
        device: dict[str, Any] = {"kind": kind}
        if key is not None:
            device["key"] = key
        return cl.post(f"/{PREFIX}/api/pair/verify", json={"attempt": attempt, "code": code, "device": device})

    def pair(self, phone: str, *, kind: str = "browser", client: TestClient | None = None, building: str = "building",
             attested: bool = True) -> dict[str, Any]:
        """A full pairing; returns {"client", "device_id", "credential" (android) or the cookie (browser), "android" (the key)}. The
        clock moves on 61 s first: a number gets at most one code a minute (a second start inside the minute is a decoy). An android
        pairing models the residents' app, whose key the (faked) Key Attestation vouches for unless `attested=False`."""
        cl = client or self.public()
        self.clock.advance(61)
        r = self.start(phone, cl, building)
        assert r.status_code == 200, r.text
        code = self.code_for(phone)
        assert code is not None, "a code was sent"
        out: dict[str, Any] = {"client": cl}
        key = None
        if kind == "android":
            out["android"] = Android()
            key = out["android"].public_b64
            if attested:
                self.attested.add(key)
        v = self.verify(r.json()["attempt"], code, cl, kind=kind, key=key)
        assert v.status_code == 200, v.text
        body = v.json()
        out["device_id"] = body["device_id"]
        out["state"] = body["state"]
        out["credential"] = body.get("credential") or cl.cookies.get(COOKIE)
        return out

    def exchange(self, paired: dict[str, Any], *, ts: int | None = None, credential: str | None = None, bad_signature: bool = False):
        cl: TestClient = paired["client"]
        if "android" in paired:
            cred = credential or paired["credential"]
            when = int(self.clock()) if ts is None else ts
            sig = paired["android"].sign(paired["device_id"], when, cred, bad=bad_signature)
            r = cl.post(f"/{PREFIX}/api/session", json={"credential": cred, "ts": when, "signature": sig})
            if r.status_code == 200 and r.json().get("credential"):
                paired["credential"] = r.json()["credential"]
            return r
        if credential is not None:
            cl.cookies.set(COOKIE, credential, domain="arx.example.test", path="/")
        r = cl.post(f"/{PREFIX}/api/session", json={})
        if r.status_code == 200:
            paired["credential"] = cl.cookies.get(COOKIE)
        return r

    def session(self, paired: dict[str, Any]) -> str:
        r = self.exchange(paired)
        assert r.status_code == 200, r.text
        paired["session"] = r.json()["session"]
        return paired["session"]

    def get(self, paired: dict[str, Any], path: str, session: str | None = None):
        return paired["client"].get(f"/{PREFIX}{path}", headers={"x-gate-session": session or paired["session"]})

    def post(self, paired: dict[str, Any], path: str, body: dict[str, Any], session: str | None = None):
        return paired["client"].post(f"/{PREFIX}{path}", json=body, headers={"x-gate-session": session or paired["session"]})

    def delete(self, paired: dict[str, Any], path: str, body: dict[str, Any], session: str | None = None):
        return paired["client"].request("DELETE", f"/{PREFIX}{path}", json=body, headers={"x-gate-session": session or paired["session"]})

    # ---------------------------------------------------------------- the operator side

    def card(self, unit: str, name: str, phone: str | None, **extra: Any) -> dict[str, Any]:
        body = {"unit_id": self.ids[unit], "name": name, "role": "tenant", **({"phone": phone} if phone else {}), **extra}
        r = self.c.post(f"{API}/tenants/cards", json=body)
        assert r.status_code == 201, r.text
        card = r.json()["card"]
        self.cards[name] = card
        return card

    def card_now(self, name: str) -> dict[str, Any]:
        r = self.c.get(f"{API}/tenants/cards/{self.cards[name]['id']}")
        assert r.status_code == 200, r.text
        self.cards[name] = r.json()["card"]
        return self.cards[name]

    def put_settings(self, values: dict[str, Any] | None = None, switches: dict[str, Any] | None = None, buildings: dict | None = None) -> dict:
        rev = self.c.get(f"{API}/tenants/settings").json()["revision"]
        body: dict[str, Any] = {"revision": rev}
        if values:
            body["values"] = values
        if switches:
            body["switches"] = switches
        if buildings:
            body["buildings"] = buildings
        r = self.c.put(f"{API}/tenants/settings", json=body)
        assert r.status_code == 200, r.text
        self.refresh()
        return r.json()

    def device_row(self, device_id: str) -> dict[str, Any]:
        with self.db.connection(mode="read") as conn:
            return dict(conn.execute("SELECT * FROM tenant_devices WHERE id = ?", (device_id,)).fetchone())

    def rows(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute(sql, args).fetchall()]

    def bind(self, user: str, role: str, scope_type: str = "installation", scope_id: str = "*") -> dict[str, str]:
        bind(self.c, self.settings, user, role, scope_type, scope_id)
        return as_user(user)


class Android:
    """A device key like the one the residents' app keeps in the phone's secure hardware (here: in memory, P-256)."""

    def __init__(self) -> None:
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import ec

        self.private = ec.generate_private_key(ec.SECP256R1())
        spki = self.private.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
        self.public_b64 = base64.urlsafe_b64encode(spki).decode("ascii").rstrip("=")

    def sign(self, device_id: str, ts: int, credential: str, *, bad: bool = False) -> str:
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec

        message = f"arx-gate-exchange-v1\n{device_id}\n{ts}\n{hashlib.sha256(credential.encode('ascii')).hexdigest()}".encode("ascii")
        if bad:
            message += b"x"
        sig = self.private.sign(message, ec.ECDSA(hashes.SHA256()))
        return base64.urlsafe_b64encode(sig).decode("ascii").rstrip("=")


def build_gate(settings, monkeypatch, *, gate_on: bool = True, tickets_option: bool = False) -> Gate:
    """The world: module and gate on (unless told otherwise), building A with units A-5 (floor 2) and A-9 (floor 3), building B with
    unit B-1; cards: Dana (A-5, PHONE_A), Eli (A-9, PHONE_B), Bina (B-1, PHONE_C). The fake WhatsApp ends every code `sent`."""
    from smplwise.services.tenants import gate_pairing
    from smplwise.services.tickets.public_runtime import RUNTIME
    from tenants_wa_fake import FakeTenantsWa

    c = TestClient(create_app(settings))
    c.get(f"{API}/me")
    ids = seed_tree(c)
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מגדל הדקל"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"])
    db = Database(settings.db_path)
    set_switch(db, "tenants.enabled", True)
    if gate_on:
        set_switch(db, "tenants.gate.enabled", True)
    monkeypatch.setattr(RUNTIME, "option_on", tickets_option)
    monkeypatch.setattr(RUNTIME, "listening", True)
    monkeypatch.setattr(RUNTIME, "app", None)
    monkeypatch.setattr(RUNTIME, "switch", None)
    monkeypatch.setattr(RUNTIME, "settings", None)  # the janitor never starts a real listener in a test
    fake = FakeTenantsWa.install(monkeypatch)
    gate_pairing.DISPATCH.reset()
    g = Gate(c=c, db=db, settings=settings, ids=ids, wa=fake, clock=Clock())
    # row ANDROID verifies Android Key Attestation; here a fake vouches for the keys of `g.attested` only
    monkeypatch.setattr(gate_pairing, "key_attested", lambda spec: spec.public_key in g.attested, raising=False)
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with db.connection() as conn:
        ids["a5"] = store.create_unit(conn, floor_id=ids["floor2"], label="5", actor=SYSTEM)["id"]
        ids["a9"] = store.create_unit(conn, floor_id=ids["floor3"], label="9", actor=SYSTEM)["id"]
        ids["b1"] = store.create_unit(conn, floor_id=ids["floor_b1"], label="1", actor=SYSTEM)["id"]
    g.card("a5", "דנה לוי", PHONE_A)
    g.card("a9", "אלי מזרחי", PHONE_B)
    g.card("b1", "בינה כץ", PHONE_C)
    return g
