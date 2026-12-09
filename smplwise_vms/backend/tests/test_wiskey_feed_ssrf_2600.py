"""FEED-SSRF-NAVFIT-2600: the WisKey updates source address passes the partner webhook's target check (services/partner/ssrf.py) when
it is saved, again on every hop of every fetch, and the real transport connects only to the address it has just checked (DNS-rebinding
pin; services/wiskey_feed._PinnedBackend).

SYNTHETIC ONLY: a mocked resolver (ssrf.RESOLVE), httpx.MockTransport or a fake socket layer (wiskey_feed.NETWORK). No real name is
resolved and no socket is opened. The addresses are loopback / the partner tests' synthetic private address / documentation ranges /
the public address the partner tests use - never a lab or site address."""
from __future__ import annotations

import dataclasses
import json
from typing import Any

import httpcore
import httpx
import pytest

from smplwise.services import wiskey_feed as wf
from smplwise.services.partner import ssrf
from test_wiskey_feed_2600 import API, FEED, LICENSE, OTHER, FakeFeed, audit_rows, env, key, offer, pkg, run, site, stored  # noqa: F401

PUBLIC_IP = "93.184.216.34"  # as tests/test_partner_api_113.py
PRIVATE_IP = "10.1.2.3"  # as tests/test_partner_api_113.py (synthetic)
DNS: dict[str, list[str]] = {}


@pytest.fixture(autouse=True)
def resolver(monkeypatch):
    DNS.clear()
    DNS.update({"feed.example.test": [PUBLIC_IP], "objects.example.test": [PUBLIC_IP], "public.example.test": [PUBLIC_IP],
                "inside.example.test": [PRIVATE_IP], "mapped.example.test": [f"::ffff:{PRIVATE_IP}"],
                "mixed.example.test": [PUBLIC_IP, PRIVATE_IP], "doc.example.test": ["198.51.100.7"]})
    monkeypatch.setattr(ssrf, "RESOLVE", lambda h: list(DNS.get(h, [])))
    monkeypatch.setattr(ssrf, "HOSTNAME", lambda: "arx-test-host")
    monkeypatch.setattr(ssrf, "LOCAL_ADDRESSES", lambda: set())
    return DNS


def put(env: dict[str, Any], url: str) -> httpx.Response:
    return env["client"].put(API, json={"url": url})


def stored_url(env: dict[str, Any]) -> str | None:
    with env["db"].connection(mode="read") as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (wf.URL_KEY,)).fetchone()
        return row[0] if row else None


# ================================================================ at save time

REFUSED = [
    "https://127.0.0.1/wiskey",  # loopback
    "https://10.1.2.3/wiskey",  # 10/8
    "https://192.168.0.1/wiskey",  # 192.168/16
    "https://169.254.169.254/wiskey",  # link-local / cloud metadata
    "https://[::1]/wiskey",  # IPv6 loopback
    "https://[fc00::5]/wiskey",  # fc00::/7 (ULA)
    "https://[fd12:3456::1]/wiskey",  # fc00::/7 (ULA)
    "https://[fe80::1]/wiskey",  # IPv6 link-local
    "https://[::ffff:127.0.0.1]/wiskey",  # IPv4-mapped IPv6 hiding loopback
    "https://[::ffff:10.1.2.3]/wiskey",  # IPv4-mapped IPv6 hiding 10/8
    "https://224.0.0.1/wiskey",  # multicast
    "https://240.0.0.1/wiskey",  # reserved
    "https://192.0.2.10/wiskey",  # documentation range
    "https://inside.example.test/wiskey",  # a name that resolves to a private address
    "https://mapped.example.test/wiskey",  # a name that resolves to an IPv4-mapped private address
    "https://mixed.example.test/wiskey",  # EVERY answer must be public
    "https://doc.example.test/wiskey",  # a name that resolves into a documentation range
    "https://localhost/wiskey",  # a refused name
    "https://feed.local/wiskey",  # a refused suffix
    "https://arx-test-host/wiskey",  # this machine (and a single-label name)
]


@pytest.mark.parametrize("url", REFUSED)
def test_a_private_loopback_link_local_or_reserved_address_is_refused_when_saved(env, url):
    r = put(env, url)
    assert r.status_code == 422 and r.json()["code"] == "feed_url_refused", (url, r.text)
    assert "פנימית" in r.json()["user_message"]
    assert stored_url(env) == FEED, "nothing is written"
    denied = [x for x in audit_rows(env, "settings.changed") if x["decision"] == "denied"]
    assert denied and denied[-1]["reason"] == "feed_url_refused" and url not in json.dumps(denied[-1]), "the address is never audited"


@pytest.mark.parametrize("url", ["https://2130706433/wiskey", "https://0177.0.0.1/wiskey", "https://127.1/wiskey"])
def test_a_shortened_or_numeric_ipv4_form_is_refused_as_an_invalid_address(env, url):
    r = put(env, url)
    assert r.status_code == 422 and r.json()["code"] in ("feed_url_invalid", "feed_url_refused"), (url, r.text)
    assert stored_url(env) == FEED


def test_a_name_that_does_not_resolve_is_refused_with_its_own_code(env):
    r = put(env, "https://nowhere.example.test/wiskey")
    assert r.status_code == 422 and r.json()["code"] == "feed_url_unresolved", r.text
    assert stored_url(env) == FEED


def test_a_public_address_is_accepted(env):
    for url in ("https://public.example.test/wiskey", f"https://{PUBLIC_IP}:8443/wiskey"):
        r = put(env, url)
        assert r.status_code == 200, (url, r.text)
        assert stored_url(env) == url


def test_the_home_systems_own_host_and_the_trusted_proxies_are_refused(env):
    url = "https://public.example.test/wiskey"
    assert wf.save_problem(url, wf.Guard.of(env["settings"])) is None
    assert wf.save_problem(url, wf.Guard.of(dataclasses.replace(env["settings"], ha_url="https://public.example.test:8123"))) == "feed_url_refused"
    assert wf.save_problem(url, wf.Guard(trusted=(PUBLIC_IP,))) == "feed_url_refused"


def test_both_refusals_have_a_hebrew_and_an_english_text():
    from smplwise.errors import ApiError
    from smplwise.routers import wiskey_package as router

    for code in ("feed_url_refused", "feed_url_unresolved"):
        err = ApiError(422, code, router._TEXT[code])
        assert err.translatable(), code
        en = err.message_in("en")
        assert isinstance(en, str) and en and en != router._TEXT[code] and en.isascii(), (code, en)


def test_an_unchanged_address_is_not_resolved_again_on_a_settings_change(env):
    DNS.pop("feed.example.test")
    r = env["client"].put(API, json={"url": FEED, "interval_h": 6})
    assert r.status_code == 200 and r.json()["interval_h"] == 6, r.text


# ================================================================ at fetch time (every hop)

def test_a_saved_address_that_now_resolves_to_a_private_address_is_never_fetched(env):
    """DNS rebinding between the save and the check: the run resolves again and refuses before any request."""
    feed = env["feed"]
    feed.publish("stable", [])
    DNS["feed.example.test"] = [PRIVATE_IP]
    out = run(env)
    assert out == {"code": "feed_url_refused", "http_status": None, "version": None}
    assert feed.requests == [], "no request was built"
    v = wf.view(env["db"], env["settings"])
    assert v["state"] == "error" and v["last_error"]["code"] == "feed_url_refused"
    rows = audit_rows(env)
    assert [(r["action"], r["decision"], r["reason"]) for r in rows] == [("wiskey.feed.checked", "denied", "feed_url_refused")]


def test_a_saved_address_whose_name_stopped_resolving_is_offline_not_refused(env):
    env["feed"].publish("stable", [])
    DNS.pop("feed.example.test")
    assert run(env)["code"] == "feed_offline" and env["feed"].requests == []


def test_a_redirect_to_a_private_host_is_refused_and_never_followed(env):
    feed = env["feed"]
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(302, headers={"location": "https://inside.example.test/i.json"})
    assert run(env)["code"] == "feed_url_refused"
    assert [r.url.host for r in feed.requests] == ["feed.example.test"]
    feed.forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(302, headers={"location": "https://[::1]/i.json"})
    assert run(env)["code"] == "feed_url_refused"
    assert all(r.url.host == "feed.example.test" for r in feed.requests)


def test_a_package_address_on_a_private_host_is_refused_and_not_remembered(env):
    feed = env["feed"]
    p = pkg(env)
    feed.publish("stable", [offer(feed, p, url=f"{OTHER}/bucket/{p.name}")])
    DNS["objects.example.test"] = [PRIVATE_IP]
    assert run(env)["code"] == "feed_url_refused"
    assert feed.requests_to(OTHER) == [] and stored(env) == {}
    rej = [r for r in audit_rows(env) if r["action"] == "wiskey.feed.rejected"]
    assert rej and rej[-1]["reason"] == "feed_url_refused"
    DNS["objects.example.test"] = [PUBLIC_IP]  # not remembered as refused: the next check downloads it
    assert run(env)["code"] == "downloaded" and stored(env) == {"2.0.1": "feed"}


# ================================================================ at connect time: the pin

class _Stream(httpcore.NetworkStream):
    def __init__(self, log: list[Any]) -> None:
        self.log = log

    def start_tls(self, ssl_context: Any, server_hostname: str | None = None, timeout: float | None = None) -> httpcore.NetworkStream:
        self.log.append(("tls", server_hostname))
        raise httpcore.ConnectError("synthetic: no TLS in a test")

    def close(self) -> None:
        pass


class _Sockets(httpcore.NetworkBackend):
    """The socket layer under the pinned transport: records what it was asked to connect to, never opens a socket."""

    def __init__(self) -> None:
        self.log: list[Any] = []

    def connect_tcp(self, host: str, port: int, timeout: float | None = None, local_address: str | None = None,
                    socket_options: Any = None) -> httpcore.NetworkStream:
        self.log.append(("connect", host, port))
        return _Stream(self.log)

    def connect_unix_socket(self, path: str, timeout: float | None = None, socket_options: Any = None) -> httpcore.NetworkStream:
        raise AssertionError("never a unix socket")

    def sleep(self, seconds: float) -> None:
        pass


@pytest.fixture()
def real(env, monkeypatch):
    """The real (pinned) transport over the fake socket layer."""
    sockets = _Sockets()
    monkeypatch.setattr(wf, "TRANSPORT", None)
    monkeypatch.setattr(wf, "NETWORK", sockets)
    monkeypatch.setattr(wf, "SLEEP", lambda s: None)
    return {**env, "sockets": sockets}


def test_the_connection_goes_to_the_checked_address_and_tls_stays_the_name(real):
    out = run(real)
    assert out["code"] == "feed_offline", out  # the fake TLS step fails: a network failure, retried
    assert real["sockets"].log[:2] == [("connect", PUBLIC_IP, 443), ("tls", "feed.example.test")], real["sockets"].log
    assert all(e[1] != "feed.example.test" for e in real["sockets"].log if e[0] == "connect"), "never a connect by name"


def test_dns_rebinding_between_the_check_and_the_connect_is_refused_at_connect_time(real, monkeypatch):
    """The hop check sees a public answer, the connect-time resolution a private one: no socket is opened."""
    answers = iter([[PUBLIC_IP], [PRIVATE_IP]])
    monkeypatch.setattr(ssrf, "RESOLVE", lambda h: next(answers, [PRIVATE_IP]) if h == "feed.example.test" else [])
    out = run(real)
    assert out == {"code": "feed_url_refused", "http_status": None, "version": None}
    assert real["sockets"].log == [], "no connect at all"


def test_the_pinned_backend_refuses_on_its_own(monkeypatch):
    sockets = _Sockets()
    b = wf._PinnedBackend(wf.Guard(), sockets)
    for host in ("inside.example.test", "mapped.example.test", "127.0.0.1", "::1", "fd00::1", "localhost"):
        with pytest.raises(wf._Fail) as exc:
            b.connect_tcp(host, 443)
        assert exc.value.code == "feed_url_refused", host
    with pytest.raises(httpcore.ConnectError):
        b.connect_tcp("nowhere.example.test", 443)
    with pytest.raises(wf._Fail):
        b.connect_unix_socket("/run/docker.sock")
    assert sockets.log == []
    b.connect_tcp("public.example.test", 8443)
    assert sockets.log == [("connect", PUBLIC_IP, 8443)]


def test_the_real_client_uses_the_pinned_pool_and_no_proxy_variables(monkeypatch):
    monkeypatch.setattr(wf, "TRANSPORT", None)
    monkeypatch.setenv("HTTPS_PROXY", "http://proxy.example.test:3128")
    with wf._client(wf.Guard()) as client:
        transport = client._transport
        assert isinstance(transport, wf._PinnedTransport)
        assert isinstance(transport._pool._network_backend, wf._PinnedBackend)
        assert client._mounts == {}, "no proxy mount from the environment"
