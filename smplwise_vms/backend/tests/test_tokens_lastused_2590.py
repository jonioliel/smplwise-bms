"""TOKENS-LASTUSED-2590 (docs/changes/TOKENS-LASTUSED-2590.md; owner plan 2026-12-07 item 4, answer 4a: addresses stay MASKED).

"Last used" + a masked address for every kind of key Arx issues, like the Home Assistant tokens and the sign-in sessions already have:
the phone key (auth_device_keys), the passkey (auth_webauthn_credentials), the phone app's saved sign-in (app_refresh_families) and
the partner token (partner_tokens, which stored the FULL address before). Every test checks both halves of the rule: the masked network
is recorded and answered, and the full address is never stored in the key's row nor returned by the list.

Addresses are documentation ranges only (RFC 5737 / RFC 3849). The client address reaches the server as `CF-Connecting-IP` (an
in-process test client has no TCP address, so its forwarded headers stand - ha_user_auth._believes_forwarded_headers)."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from smplwise.services import access_tokens
from smplwise.services import app_refresh as ar
from smplwise.services import device_keys as dk
from smplwise.services import local_passkeys as lpk
from smplwise.services import redact
from smplwise.services.partner import core as partner_core

# fixtures and helpers of the modules that own each key kind
from test_app_refresh_295 import ARX, INSTALL, register as register_device, rx  # noqa: F401 - `rx` is a fixture
from test_app_refresh_295 import on as app_refresh_on
from test_local_passkeys import PL, PL_OPTS, _with_passkey, px  # noqa: F401 - `px` is a fixture
from test_mfa_devicekey_2490 import KEYS, Phone, key_row, register as register_key, sign_in_answer, step_up_challenge, VERIFY
from test_partner_api_113 import API as PARTNER_API, _client, _from, _h, _token, world  # noqa: F401 - `world` is a fixture
from test_second_factor import HEADER, arx, enrol, fresh_login  # noqa: F401 - `arx` is the fixture

V4 = "203.0.113.77"
V4_NET = "203.0.113.0/24"
V4_B = "198.51.100.23"
V4_B_NET = "198.51.100.0/24"
V6 = "2001:db8:1234:5678::9"
V6_NET = "2001:db8:1234::/48"
MIGRATION = Path(__file__).resolve().parents[1] / "smplwise" / "migrations" / "0230_key_last_used_addr.sql"


def _row_text(row) -> str:
    return json.dumps([str(v) for v in tuple(row)], ensure_ascii=False)


# ---------------------------------------------------------------- the masking rule of a stored value

@pytest.mark.parametrize("value,expected", [
    (V4, V4_NET),                      # a full address (an older version's row) is cut
    (V4_NET, V4_NET),                  # a masked network is kept
    ("203.0.113.5/24", V4_NET),        # host bits are cleared
    ("203.0.113.77/32", V4_NET),       # a narrower network is a full address in disguise: cut
    ("203.0.0.0/16", "203.0.0.0/16"),  # a wider network is kept
    (V6, V6_NET),
    (V6_NET, V6_NET),
    ("2001:db8:1234:5678::/64", V6_NET),
    ("", ""), (None, ""), ("testclient", ""), ("not/an-address", ""),
])
def test_a_stored_value_leaves_as_a_masked_network_only(value, expected):
    assert redact.stored_network(value) == expected


# ---------------------------------------------------------------- migration 0230

def test_migration_adds_the_columns_and_cuts_the_partner_tokens_full_addresses():
    conn = sqlite3.connect(":memory:")
    conn.executescript("""
        CREATE TABLE auth_device_keys (id TEXT PRIMARY KEY, last_used_at TEXT);
        CREATE TABLE auth_webauthn_credentials (id TEXT PRIMARY KEY, last_used_at TEXT);
        CREATE TABLE app_refresh_families (family_id TEXT PRIMARY KEY, last_used_at TEXT);
        CREATE TABLE partner_tokens (id TEXT PRIMARY KEY, last_used_at TEXT, last_used_addr TEXT);
        INSERT INTO partner_tokens VALUES ('v4', 't', '203.0.113.77'), ('v6', 't', '2001:db8:1234:5678::9'), ('none', NULL, NULL),
                                          ('odd', 't', 'garbage'), ('empty', 't', '');
    """)
    conn.executescript(MIGRATION.read_text(encoding="utf-8"))
    for table in ("auth_device_keys", "auth_webauthn_credentials", "app_refresh_families"):
        assert "last_used_addr" in {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}, table
    got = dict(conn.execute("SELECT id, last_used_addr FROM partner_tokens").fetchall())
    assert got == {"v4": V4_NET, "v6": None, "none": None, "odd": None, "empty": None}
    assert all(v is None or "/" in v for v in got.values())


# ---------------------------------------------------------------- the phone key

def test_a_phone_key_step_up_records_and_lists_the_masked_address_only(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register_key(arx, phone).status_code == 200
    assert arx.client.get(KEYS).json()["keys"][0]["last_used_addr"] is None  # never used yet
    c = step_up_challenge(arx, phone)
    r = arx.client.post(VERIFY, json={"method": "device_key", "challenge_id": c["challenge_id"], "key_id": phone.key_id,
                                      "signature": phone.sign(c["payload"]), "action": "system.configure"},
                        headers={"CF-Connecting-IP": V4})
    assert r.status_code == 200, r.text
    row = key_row(arx, phone.key_id)
    assert row["last_used_addr"] == V4_NET and row["last_used_at"] and row["sign_count"] == 1
    assert V4 not in _row_text(row.values())
    listed = arx.client.get(KEYS)
    assert listed.json()["keys"][0]["last_used_addr"] == V4_NET and listed.json()["keys"][0]["last_used_at"] == row["last_used_at"]
    assert V4 not in listed.text


def test_a_phone_key_sign_in_records_the_masked_address(arx):
    enrol(arx, arx.viewer)
    phone = Phone()
    assert register_key(arx, phone).status_code == 200
    arx.client.cookies.clear()
    ok = arx.login(arx.viewer, **{HEADER: sign_in_answer(arx, phone), "CF-Connecting-IP": V6})
    assert ok.status_code == 200, ok.text
    row = key_row(arx, phone.key_id)
    assert row["last_used_addr"] == V6_NET and V6 not in _row_text(row.values())


def test_a_use_without_an_address_keeps_the_last_known_one_and_a_full_address_is_cut_on_the_way_in(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register_key(arx, phone).status_code == 200
    with arx.db.connection() as conn:
        cid, text, _ = dk.issue(dk.PURPOSE_SIGN_IN, "http://testserver", key_id=phone.key_id)
        dk.check(conn, "u-owner", cid, phone.sign(text), purpose=dk.PURPOSE_SIGN_IN, origin="http://testserver", address=V4)  # a FULL one
        assert conn.execute("SELECT last_used_addr FROM auth_device_keys WHERE id = ?", (phone.key_id,)).fetchone()[0] == V4_NET
        cid, text, _ = dk.issue(dk.PURPOSE_SIGN_IN, "http://testserver", key_id=phone.key_id)
        dk.check(conn, "u-owner", cid, phone.sign(text), purpose=dk.PURPOSE_SIGN_IN, origin="http://testserver", address=None)
        assert tuple(conn.execute("SELECT last_used_addr, sign_count FROM auth_device_keys WHERE id = ?", (phone.key_id,)).fetchone()) == (V4_NET, 2)


def test_a_full_address_an_older_version_stored_is_never_answered(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register_key(arx, phone).status_code == 200
    with arx.db.connection() as conn:
        conn.execute("UPDATE auth_device_keys SET last_used_at = '2026-12-01T10:00:00Z', last_used_addr = ? WHERE id = ?", (V4, phone.key_id))
    r = arx.client.get(KEYS)
    assert r.json()["keys"][0]["last_used_addr"] == V4_NET and V4 not in r.text


# ---------------------------------------------------------------- the passkey

def test_a_passkey_sign_in_records_and_lists_the_masked_address_only(px):
    px.configure(first=True)
    uid, c, auth = _with_passkey(px)
    assert c.put("/arx/api/v1/auth/passkeys/first", json={"on": True}).status_code == 200
    assert c.get("/arx/api/v1/auth/passkeys").json()["credentials"][0]["last_used_addr"] is None
    c2 = px.remote(**{"CF-Connecting-IP": V4_B})
    r = c2.post(PL, json={"credential": auth.get(c2.post(PL_OPTS).json())})
    assert r.status_code == 200, r.text
    with px.db.connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM auth_webauthn_credentials WHERE user_id = ?", (uid,)).fetchone()
    assert row["last_used_addr"] == V4_B_NET and row["last_used_at"] and V4_B not in _row_text(row)
    listed = c2.get("/arx/api/v1/auth/passkeys")
    assert listed.status_code == 200 and listed.json()["credentials"][0]["last_used_addr"] == V4_B_NET and V4_B not in listed.text


def test_a_passkey_row_with_a_full_address_is_answered_masked():
    row = {"id": "pk_x", "label": "a", "created_at": "t", "last_used_at": "t", "last_used_addr": V6, "backup_eligible": 0, "backup_state": 0,
           "transports": "", "rp_id": "arx.example.com", "uv_registered": 1}
    out = lpk.view(row, "arx.example.com")
    assert out["last_used_addr"] == V6_NET and V6 not in json.dumps(out)
    assert lpk.view({**row, "last_used_addr": None}, "arx.example.com")["last_used_addr"] is None


# ---------------------------------------------------------------- the phone app's saved sign-in

def test_a_saved_sign_in_records_the_masked_address_at_issue_and_at_every_refresh(rx):
    app_refresh_on(rx)
    dev = register_device(rx)
    r = rx.user("dana").post(f"{ARX}/auth/app/refresh-tokens", json={"device_id": dev["device_id"], "install_id": INSTALL},
                             headers={"CF-Connecting-IP": V4})
    assert r.status_code == 201, r.text
    out = r.json()
    with rx.db.connection(mode="read") as conn:
        fam = conn.execute("SELECT * FROM app_refresh_families WHERE family_id = ?", (out["family_id"],)).fetchone()
    assert fam["last_used_addr"] == V4_NET
    rx.clock.advance(60)
    r = rx.c.post(f"{ARX}/auth/app/refresh", json={"refresh_token": out["refresh_token"], "device_id": dev["device_id"], "install_id": INSTALL},
                  headers={"CF-Connecting-IP": V6})
    assert r.status_code == 200, r.text
    with rx.db.connection(mode="read") as conn:
        fam = conn.execute("SELECT * FROM app_refresh_families WHERE family_id = ?", (out["family_id"],)).fetchone()
    assert fam["last_used_addr"] == V6_NET and V4 not in _row_text(fam) and V6 not in _row_text(fam)
    listed = rx.user("dana").get(f"{ARX}/auth/tokens")
    assert listed.status_code == 200, listed.text
    apps = [t for t in listed.json()["tokens"] if t["kind"] == "app"]
    assert [(t["id"], t["last_used_addr"]) for t in apps] == [(out["family_id"], V6_NET)]
    assert V6 not in listed.text and V4 not in listed.text


def test_the_token_list_masks_a_family_row_with_a_full_address():
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("CREATE TABLE t (family_id, device_id, platform, channel, created_at, last_used_at, last_used_addr, idle_expires_at, "
                 "absolute_expires_at, admin_capped, device_key_fp)")
    conn.execute("INSERT INTO t VALUES ('f', 'd', 'android', 'remote', 'a', 'b', ?, 'c', 'd', 0, NULL)", (V4,))
    assert ar._family_out(conn.execute("SELECT * FROM t").fetchone())["last_used_addr"] == V4_NET


def test_home_assistant_rows_carry_no_last_used_address_of_their_own():
    """HA's own listing carries a full `last_used_ip`: it is never read - the HA rows keep `arx_address` (masked) only."""
    rows = access_tokens.ha_rows([{"id": "r1", "type": "long_lived_access_token", "client_name": "x", "created_at": None, "last_used_at": None,
                                   "last_used_ip": V4}], {}, "")
    assert rows[0]["last_used_addr"] is None and V4 not in json.dumps(rows)


# ---------------------------------------------------------------- the partner token

def test_a_partner_token_records_and_lists_the_masked_address_and_writes_at_most_once_per_window(world):
    cid = _client(world)
    t = _token(world, cid, scopes=["elevators.read"])
    p = _from(world["papp"], V4)
    assert p.get("/p/v1/elevators", headers=_h(t["token"])).status_code == 200
    with world["db"].connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM partner_tokens WHERE id = ?", (t["id"],)).fetchone()
    assert row["last_used_addr"] == V4_NET and row["request_count"] == 1 and V4 not in _row_text(row)
    # a second use inside the window is counted in memory only: no write
    assert p.get("/p/v1/elevators", headers=_h(t["token"])).status_code == 200
    with world["db"].connection(mode="read") as conn:
        assert conn.execute("SELECT request_count FROM partner_tokens WHERE id = ?", (t["id"],)).fetchone()[0] == 1
    listed = world["c"].get(f"{PARTNER_API}/tokens")
    assert listed.status_code == 200, listed.text
    mine = [x for x in listed.json()["items"] if x["id"] == t["id"]]
    assert mine[0]["last_used_addr"] == V4_NET and V4 not in listed.text


def test_the_partner_usage_meter_never_holds_a_full_address_and_a_legacy_row_is_answered_masked(world):
    cid = _client(world)
    t = _token(world, cid, scopes=["elevators.read"])
    meter = partner_core.UsageMeter()
    assert meter.note(t["id"], V6, "2026-12-08T10:00:00Z", 1000.0) is True
    assert V6 not in json.dumps(meter._pending) and meter._pending[t["id"]][2] == V6_NET
    with world["db"].connection() as conn:
        meter.flush(conn, 1000.0, force=True)
        assert conn.execute("SELECT last_used_addr FROM partner_tokens WHERE id = ?", (t["id"],)).fetchone()[0] == V6_NET
        meter.note(t["id"], "", "2026-12-08T10:05:00Z", 2000.0)  # no address: the last known network stays
        meter.flush(conn, 2000.0, force=True)
        assert conn.execute("SELECT last_used_addr FROM partner_tokens WHERE id = ?", (t["id"],)).fetchone()[0] == V6_NET
        conn.execute("UPDATE partner_tokens SET last_used_addr = ? WHERE id = ?", (V4, t["id"]))  # what 2.58 and older stored
    listed = world["c"].get(f"{PARTNER_API}/tokens")
    assert [x["last_used_addr"] for x in listed.json()["items"] if x["id"] == t["id"]] == [V4_NET] and V4 not in listed.text


# ---------------------------------------------------------------- no extra write per request

def test_the_address_rides_on_writes_the_use_already_makes():
    """The phone key and the passkey write once per proof (their counters), the saved sign-in once per refresh rotation and the partner
    token at most once per UsageMeter.FLUSH_S - no key kind gains a write per request."""
    assert partner_core.UsageMeter.FLUSH_S >= 30
    assert access_tokens.PERSIST_EVERY_S >= 60  # the Home Assistant tokens (unchanged)
