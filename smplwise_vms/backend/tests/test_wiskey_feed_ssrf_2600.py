"""FEED-SSRF-NAVFIT-2600: the WisKey updates source address passes the partner webhook's target check (services/partner/ssrf.py) when
it is saved, again on every hop of every fetch, and the real transport connects only to the address it has just checked (DNS-rebinding
pin; services/wiskey_feed._PinnedBackend).
FEED-SSRF-FIX-2600: the save resolves outside the write lock, the pin falls back across every checked address, a redirect refused on
its syntax / port says so, one lookup of this machine's addresses per run, TLS verification asserted, a redirect through the pin.

SYNTHETIC ONLY: a mocked resolver (ssrf.RESOLVE), httpx.MockTransport or a fake socket layer (wiskey_feed.NETWORK). No real name is
resolved and no socket is opened. The addresses are loopback / the partner tests' synthetic private address / documentation ranges /
the public address the partner tests use - never a lab or site address."""
from __future__ import annotations

import dataclasses
import json
import ssl
import threading
import time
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
    def __init__(self, log: list[Any], tls: list[Any] | None = None) -> None:
        self.log = log
        self.tls = tls if tls is not None else []

    def start_tls(self, ssl_context: Any, server_hostname: str | None = None, timeout: float | None = None) -> httpcore.NetworkStream:
        self.log.append(("tls", server_hostname))
        self.tls.append((ssl_context.verify_mode, ssl_context.check_hostname))
        raise httpcore.ConnectError("synthetic: no TLS in a test")

    def close(self) -> None:
        pass


class _Sockets(httpcore.NetworkBackend):
    """The socket layer under the pinned transport: records what it was asked to connect to, never opens a socket."""

    def __init__(self, down: tuple[str, ...] = ()) -> None:
        self.log: list[Any] = []
        self.tls: list[Any] = []  # (verify_mode, check_hostname) of every TLS context the transport used
        self.timeouts: list[float | None] = []
        self.down = down  # addresses whose connect fails (an unreachable route)

    def connect_tcp(self, host: str, port: int, timeout: float | None = None, local_address: str | None = None,
                    socket_options: Any = None) -> httpcore.NetworkStream:
        self.log.append(("connect", host, port))
        self.timeouts.append(timeout)
        if host in self.down:
            raise httpcore.ConnectError("synthetic: no route")
        return _Stream(self.log, self.tls)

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
    # FEED-SSRF-FIX-2600 (L4): the certificate is verified, against the name
    assert real["sockets"].tls and all(t == (ssl.CERT_REQUIRED, True) for t in real["sockets"].tls), real["sockets"].tls


def test_one_lookup_per_connection_and_an_answer_that_turns_private_is_refused_at_connect_time(real, monkeypatch):
    """DNS rebinding: the first connection resolves a public answer and goes to it; the retry's lookup answers a private address and
    no socket is opened. The hop check does no lookup of its own on the real transport (the connect-time check decides), and this
    machine's own name is looked up once per run."""
    answers = iter([[PUBLIC_IP], [PRIVATE_IP]])
    calls: list[str] = []

    def resolve(h: str) -> list[str]:
        calls.append(h)
        if h == "feed.example.test":
            return next(answers, [PRIVATE_IP])
        return []

    monkeypatch.setattr(ssrf, "RESOLVE", resolve)
    out = run(real)
    assert out == {"code": "feed_url_refused", "http_status": None, "version": None}
    assert real["sockets"].log == [("connect", PUBLIC_IP, 443), ("tls", "feed.example.test")], "only the checked public answer"
    assert calls.count("feed.example.test") == 2, "one lookup per connection, none in the hop check"
    assert calls.count("arx-test-host") == 1, "this machine's own addresses once per run"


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


# ================================================================ FEED-SSRF-FIX-2600

class _HttpStream(httpcore.NetworkStream):
    """A connection that answers one scripted HTTP/1.1 response; TLS 'succeeds' (the context is recorded)."""

    def __init__(self, owner: "_HttpSockets", answer: bytes) -> None:
        self.owner, self.answer, self.sent = owner, answer, b""
        owner.streams.append(self)

    def start_tls(self, ssl_context: Any, server_hostname: str | None = None, timeout: float | None = None) -> httpcore.NetworkStream:
        self.owner.log.append(("tls", server_hostname))
        self.owner.tls.append((ssl_context.verify_mode, ssl_context.check_hostname))
        return self

    def write(self, buffer: bytes, timeout: float | None = None) -> None:
        self.sent += buffer

    def read(self, max_bytes: int, timeout: float | None = None) -> bytes:
        out, self.answer = self.answer[:max_bytes], self.answer[max_bytes:]
        return out

    def close(self) -> None:
        pass

    def get_extra_info(self, info: str) -> Any:
        return None


class _HttpSockets(_Sockets):
    """The socket layer under the pinned transport: each new connection answers the next scripted response."""

    def __init__(self, answers: list[bytes]) -> None:
        super().__init__()
        self.answers = list(answers)
        self.streams: list[_HttpStream] = []

    @property
    def requests(self) -> list[bytes]:
        """What was sent on each connection, in order."""
        return [st.sent for st in self.streams]

    def connect_tcp(self, host: str, port: int, timeout: float | None = None, local_address: str | None = None,
                    socket_options: Any = None) -> httpcore.NetworkStream:
        self.log.append(("connect", host, port))
        return _HttpStream(self, self.answers.pop(0) if self.answers else b"")


def _redirect(location: str) -> bytes:
    return f"HTTP/1.1 302 Found\r\nLocation: {location}\r\nContent-Length: 0\r\n\r\n".encode("ascii")


NOT_FOUND = b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n"


def test_a_redirect_through_the_real_pinned_transport_is_checked_again_at_connect_time(env, monkeypatch):
    """L4: the real transport follows a redirect from the public source to a name that resolves to a private address: the hop check
    passes it (no lookup there), the connect-time check refuses it, and no second socket is opened."""
    sockets = _HttpSockets([_redirect("https://inside.example.test/i.json")])
    monkeypatch.setattr(wf, "TRANSPORT", None)
    monkeypatch.setattr(wf, "NETWORK", sockets)
    monkeypatch.setattr(wf, "SLEEP", lambda s: None)
    out = run(env)
    assert out == {"code": "feed_url_refused", "http_status": None, "version": None}
    assert [e for e in sockets.log if e[0] == "connect"] == [("connect", PUBLIC_IP, 443)], sockets.log
    assert sockets.tls == [(ssl.CERT_REQUIRED, True)]
    assert sockets.requests and b"host: feed.example.test" in sockets.requests[0].lower()


def test_a_redirect_to_a_public_host_is_followed_through_the_pin_without_its_fragment(env, monkeypatch):
    sockets = _HttpSockets([_redirect("https://objects.example.test/i.json#part"), NOT_FOUND])
    monkeypatch.setattr(wf, "TRANSPORT", None)
    monkeypatch.setattr(wf, "NETWORK", sockets)
    monkeypatch.setattr(wf, "SLEEP", lambda s: None)
    out = run(env)
    assert out["code"] == "channel_not_found", out
    assert [e for e in sockets.log if e[0] == "connect"] == [("connect", PUBLIC_IP, 443), ("connect", PUBLIC_IP, 443)]
    second = sockets.requests[1]
    assert second.startswith(b"GET /i.json HTTP/1.1") and b"host: objects.example.test" in second.lower(), second
    assert b"#" not in second and b"authorization" not in second.lower(), "no fragment; the license stays with the source"


def test_the_pin_falls_back_to_the_next_checked_address(monkeypatch):
    """M2: the first answer (an IPv6 address behind a broken route) does not connect: the next checked answer does, within the
    connect timeout (an equal share each, at least CONNECT_TRY_MIN_S)."""
    v6 = "2606:4700:4700::1111"
    DNS["dual.example.test"] = [v6, PUBLIC_IP]
    sockets = _Sockets(down=(v6,))
    b = wf._PinnedBackend(wf.Guard(), sockets)
    b.connect_tcp("dual.example.test", 443, timeout=10.0)
    assert sockets.log == [("connect", v6, 443), ("connect", PUBLIC_IP, 443)]
    assert sockets.timeouts[0] == pytest.approx(5.0, abs=0.5), "an equal share of the connect timeout for the first of two"
    assert sockets.timeouts[1] == pytest.approx(10.0, abs=0.5), "the last one gets what is left"
    # every answer down: the last network failure (feed_offline), never a connect by name
    sockets = _Sockets(down=(v6, PUBLIC_IP))
    with pytest.raises(httpcore.ConnectError):
        wf._PinnedBackend(wf.Guard(), sockets).connect_tcp("dual.example.test", 443, timeout=10.0)
    assert [e[1] for e in sockets.log] == [v6, PUBLIC_IP]
    # one private answer among them still refuses the whole name, before any connect
    DNS["dual.example.test"] = [v6, PUBLIC_IP, PRIVATE_IP]
    sockets = _Sockets(down=(v6,))
    with pytest.raises(wf._Fail) as exc:
        wf._PinnedBackend(wf.Guard(), sockets).connect_tcp("dual.example.test", 443, timeout=10.0)
    assert exc.value.code == "feed_url_refused" and sockets.log == []


def test_the_partner_check_still_returns_the_first_address_and_check_all_returns_every_one(monkeypatch):
    DNS["dual.example.test"] = ["2606:4700:4700::1111", PUBLIC_IP, PUBLIC_IP]
    t = ssrf.parse("https://dual.example.test:9443/x")
    assert ssrf.check(t) == "2606:4700:4700::1111"
    assert ssrf.check_all(t) == ["2606:4700:4700::1111", PUBLIC_IP], "in order, without duplicates"


@pytest.mark.parametrize(("location", "code"), [
    ("https://feed.example.test:0/i.json", "redirect_refused"),  # a port outside 1-65535
    ("https://my_bucket.example.test/i.json", "redirect_refused"),  # not a host name the guard accepts
    ("https://inside.example.test/i.json", "feed_url_refused"),  # an internal address: that is what feed_url_refused says
])
def test_a_redirect_refused_on_its_syntax_says_so_and_only_an_internal_address_is_feed_url_refused(env, location, code):
    """L1: the redirect's code tells the administrator the truth."""
    env["feed"].forced[f"{FEED}/v1/stable/index.json"] = lambda req: httpx.Response(302, headers={"location": location})
    assert run(env)["code"] == code
    assert all(r.url.host == "feed.example.test" for r in env["feed"].requests)


def test_a_long_pre_signed_redirect_target_and_a_fragment_are_followed(env):
    """L1: an object-storage address with a long token (past the 2048 characters of a saved or listed address) is followed; a
    `#fragment` in the Location is dropped, not refused."""
    feed = env["feed"]
    p = pkg(env)
    target = f"{OTHER}/bucket/{p.name}?X-Amz-Security-Token={'a' * 3000}"
    feed.files[target] = p.read_bytes()
    feed.publish("stable", [offer(feed, p)])
    feed.forced[f"{FEED}/v1/stable/{p.name}"] = lambda req: httpx.Response(302, headers={"location": target + "#section"})
    assert run(env)["code"] == "downloaded"
    assert len(feed.requests_to(OTHER)) == 1 and "#" not in str(feed.requests_to(OTHER)[0].url)


def test_a_package_address_refused_on_its_syntax_is_entry_url_invalid(env):
    feed = env["feed"]
    p = pkg(env)
    feed.publish("stable", [offer(feed, p, url=f"https://my_bucket.example.test/{p.name}")])
    assert run(env)["code"] == "entry_url_invalid"
    assert feed.requests_to("my_bucket") == []


def test_saving_an_address_resolves_it_outside_the_write_lock(env, monkeypatch):
    """M1: while the lookup of a new address waits, another writer is not held up behind the database's write lock."""
    entered, release = threading.Event(), threading.Event()

    def slow(h: str) -> list[str]:
        if h == "slow.example.test":
            entered.set()
            release.wait(15)
            return [PUBLIC_IP]
        return list(DNS.get(h, []))

    monkeypatch.setattr(ssrf, "RESOLVE", slow)
    result: dict[str, Any] = {}
    t = threading.Thread(target=lambda: result.setdefault("r", put(env, "https://slow.example.test/wiskey")))
    t.start()
    try:
        assert entered.wait(10), "the lookup started"
        started = time.monotonic()
        with env["db"].connection(label="test.other-writer") as conn:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('test.feed-ssrf-fix', 'x')")
        took = time.monotonic() - started
    finally:
        release.set()
        t.join(30)
    assert took < 5.0, f"another writer waited {took:.1f} s behind the lookup"
    assert result["r"].status_code == 200, result["r"].text
    assert stored_url(env) == "https://slow.example.test/wiskey"


def test_a_lookup_that_does_not_answer_in_time_is_unresolved(env, monkeypatch):
    """L2: every lookup is bounded (a worker thread); no answer in time is no answer."""
    release = threading.Event()

    def hang(h: str) -> list[str]:
        if h == "hang.example.test":
            release.wait(15)
            return [PUBLIC_IP]
        return list(DNS.get(h, []))

    monkeypatch.setattr(ssrf, "RESOLVE", hang)
    monkeypatch.setattr(wf, "RESOLVE_TIMEOUT_S", 0.2)
    try:
        started = time.monotonic()
        assert wf.save_problem("https://hang.example.test/wiskey", wf.Guard()) == "feed_url_unresolved"
        assert time.monotonic() - started < 5
    finally:
        release.set()


def test_this_machines_own_addresses_are_listed_once_per_guard(monkeypatch):
    """L2: one lookup of this machine's name per run (a Guard), not one per hop."""
    calls: list[str] = []
    monkeypatch.setattr(ssrf, "RESOLVE", lambda h: calls.append(h) or list(DNS.get(h, [])))
    g = wf.Guard()
    for _ in range(3):
        g.address("https://public.example.test/x")
        g.screen("https://objects.example.test/x")
        g.screen(f"https://{PUBLIC_IP}/x")
    assert calls.count("arx-test-host") == 1 and calls.count("public.example.test") == 3 and "objects.example.test" not in calls


def test_the_installations_own_interface_addresses_are_refused(monkeypatch):
    """L3: ssrf.LOCAL_ADDRESSES defaults to the connection probe's list of this machine's interface addresses."""
    from pathlib import Path

    from smplwise.services import connection_probe

    assert "LOCAL_ADDRESSES: Callable[[], set[str]] = _interface_addresses\n" in Path(ssrf.__file__).read_text(encoding="utf-8")
    monkeypatch.setattr(ssrf, "LOCAL_ADDRESSES", ssrf._interface_addresses)  # the module default (the autouse fixture empties it)
    monkeypatch.setattr(connection_probe, "LOCAL_ADDRESSES", lambda: {PUBLIC_IP})
    assert wf.save_problem("https://public.example.test/x", wf.Guard()) == "feed_url_refused"
    assert wf.save_problem(f"https://{PUBLIC_IP}/x", wf.Guard()) == "feed_url_refused"


def test_any_port_is_not_a_set_of_every_port():
    """L5: a range answers `in` without holding 65535 integers."""
    assert isinstance(wf.ANY_PORT, range) and 1 in wf.ANY_PORT and 65535 in wf.ANY_PORT and 0 not in wf.ANY_PORT
