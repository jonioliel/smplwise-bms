"""PROVISION-TEST-CLARITY-2590: the connection test names WHY it failed (`reason` beside the unchanged `code`).

Live finding (NMC site, Arx 2.56.0, a Provision-ISR NVR8-16400AN(1U)-V2, 08.12): HTTPS chosen while the NVR's HTTPS was off answered a
bare `source_unavailable`; over HTTP the NVR challenged with the vendor's `AuthVersion="1.1"` Digest and refused our standard Digest
answer, and the screen said "wrong username or password" with only an easy-to-miss info line beside it.

Everything here is a fake: httpx.MockTransport handlers, a stubbed PEER_CERTIFICATE, a stubbed resolver, and two localhost sockets
(a closed port and a plain-TCP listener) for the real bare-handshake function. No device, no network beyond 127.0.0.1."""
from __future__ import annotations

import dataclasses
import errno
import socket
import sys
import threading
from pathlib import Path

import httpx
import pytest

from smplwise.services import connection_probe, source_policy
from smplwise.services.recorders import provision_isr as pisr

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import HOST, settings_for  # noqa: E402

VENDOR_CHALLENGE = 'Digest realm="Web Service", qop="auth", nonce="0123456789abcdef0123456789abcdef", stale="TRUE", AuthVersion="1.1"'
PLAIN_DIGEST = 'Digest realm="fake", nonce="abc123", qop="auth", algorithm=MD5'


class Device:
    """A Provision-ISR stand-in that refuses every login with the given challenge, or fails at connect with `connect_error`."""

    def __init__(self, challenge: str = VENDOR_CHALLENGE, connect_error: BaseException | None = None, status: int = 401, body: str = "") -> None:
        self.challenge, self.connect_error, self.status, self.body = challenge, connect_error, status, body
        self.requests: list[bool] = []  # per request: did it carry credentials (recorded on arrival - httpx's DigestAuth re-sends
        # the SAME request object with the header added, so keeping the objects would count the first one twice)

    def handle(self, request: httpx.Request) -> httpx.Response:
        if self.connect_error is not None:
            raise httpx.ConnectError("connect failed", request=request) from self.connect_error
        self.requests.append("authorization" in request.headers)
        if self.status == 401 or "authorization" not in request.headers:
            return httpx.Response(401, headers={"WWW-Authenticate": self.challenge}, request=request)
        return httpx.Response(self.status, content=self.body.encode(), headers={"Content-Type": "application/xml"}, request=request)

    @property
    def logins(self) -> int:
        """Requests that carried credentials (each one counts toward the device's lockout)."""
        return sum(self.requests)


@pytest.fixture(autouse=True)
def _clean():
    pisr.clear_auth_cache()
    yield
    pisr.clear_auth_cache()


def _probe(settings, monkeypatch, device: Device, **extra):
    monkeypatch.setattr(connection_probe, "TRANSPORT", httpx.MockTransport(device.handle))
    return connection_probe._probe_vendor(settings_for(settings, **extra), 5.0, [])


def _cert_raises(monkeypatch, exc: BaseException):
    def fake(host, port, timeout, **kw):  # also the compatibility handshake (`compat=True`): refused the same way
        raise exc
    monkeypatch.setattr(pisr, "PEER_CERTIFICATE", fake)


# ---------------------------------------------------------------- HTTPS: the bare handshake

def test_https_port_closed_is_named(settings, monkeypatch):
    """The NMC case: HTTPS chosen, port 443 (empty field), HTTPS off on the NVR - the TCP connection is refused."""
    _cert_raises(monkeypatch, ConnectionRefusedError(errno.ECONNREFUSED, "refused"))
    device = Device()
    out = _probe(settings, monkeypatch, device, scheme="https", tls_mode="pin")
    assert out["ok"] is False and out["code"] == "source_unavailable", "the code keeps its meaning for existing clients"
    assert out["reason"] == "https_port_closed"
    assert device.requests == [], "nothing is sent after a failed handshake"


def test_tls_handshake_refused_on_an_open_port(settings, monkeypatch):
    _cert_raises(monkeypatch, pisr.TlsHandshakeFailed("the TLS handshake failed"))
    out = _probe(settings, monkeypatch, Device(), scheme="https", tls_mode="pin")
    assert (out["code"], out["reason"]) == ("source_unavailable", "tls_handshake_failed")


@pytest.mark.parametrize(("exc", "reason"), [
    (OSError(errno.EHOSTUNREACH, "no route"), "host_unreachable"),
    (OSError(errno.ENETUNREACH, "network unreachable"), "host_unreachable"),
    (TimeoutError("timed out"), "connect_timeout"),
    (socket.gaierror(socket.EAI_NONAME, "unknown"), "name_not_resolved"),
])
def test_https_connect_failures_are_told_apart(settings, monkeypatch, exc, reason):
    _cert_raises(monkeypatch, exc)
    out = _probe(settings, monkeypatch, Device(), scheme="https", tls_mode="pin")
    assert (out["code"], out["reason"]) == ("source_unavailable", reason)


def test_an_unknown_os_error_keeps_the_bare_answer(settings, monkeypatch):
    _cert_raises(monkeypatch, OSError("something else"))
    out = _probe(settings, monkeypatch, Device(), scheme="https", tls_mode="pin")
    assert out["code"] == "source_unavailable" and "reason" not in out


def test_real_bare_handshake_on_a_closed_port_raises_connection_refused():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()  # nothing listens there now
    with pytest.raises(OSError) as e:
        pisr.peer_certificate("127.0.0.1", port, 8.0)  # Windows retries a refused localhost connect for ~2 s before it says so
    assert connection_probe.connect_reason(e.value, tls=True) == "https_port_closed"


def test_real_bare_handshake_on_a_plain_tcp_port_is_a_tls_failure():
    """A port that accepts TCP and answers plain text (an HTTP-only service on the HTTPS port) is a TLS failure, not a closed port."""
    srv = socket.socket()
    srv.bind(("127.0.0.1", 0))
    srv.listen(1)
    port = srv.getsockname()[1]

    def serve():
        try:
            conn, _ = srv.accept()
            with conn:
                conn.recv(1024)
                conn.sendall(b"HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
        except OSError:
            pass

    t = threading.Thread(target=serve, daemon=True)
    t.start()
    try:
        with pytest.raises(pisr.TlsHandshakeFailed) as e:
            pisr.peer_certificate("127.0.0.1", port, 3.0)
        assert isinstance(e.value, OSError), "existing `except OSError` callers keep their behaviour"
        assert connection_probe.connect_reason(e.value, tls=True) == "tls_handshake_failed"
    finally:
        srv.close()
        t.join(2)


# ---------------------------------------------------------------- an old device TLS stack (coordinator addendum 08.12)
# The NMC NVR serves its web client over HTTPS 443 to a browser, yet the bare handshake failed: a TLS our OpenSSL 3 defaults refuse.

# RFC 2409 Second Oakley Group (a well-known 1024-bit MODP prime, generator 2) as PKCS#3 PEM: "a small DH key" without generating
# one in the test (and without cryptography's deprecated finite-field DH API)
OAKLEY_2_PEM = b"""-----BEGIN DH PARAMETERS-----
MIGHAoGBAP//////////yQ/aoiFowjTExmKLgNwc0SkCTgiKZ8x0Agu+pjsTmyJR
Sgh5jjQE3e+VGbPNOkMbMCsKbfJfFDdP4TVtbVHCReSFtXZiXn7G9ExC6aY37WsL
/1y29Aa37e44a/taiZ+lrp8kEXxLH+ZJKGZR7OZTgf//////////AgEC
-----END DH PARAMETERS-----
"""


def _old_tls_server(tmp_path):
    """A TLS 1.2 server that offers only DHE with a 1024-bit group (OpenSSL 3's default client refuses: DH_KEY_TOO_SMALL) and a
    throwaway self-signed RSA certificate. Answers any request with a 200 empty disk list."""
    import datetime as dt
    import hashlib
    import ssl

    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "old-nvr-fake")])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(7)
            .not_valid_before(now - dt.timedelta(days=1)).not_valid_after(now + dt.timedelta(days=1)).sign(key, hashes.SHA256()))
    cp, kp, dp = tmp_path / "c.pem", tmp_path / "k.pem", tmp_path / "dh.pem"
    cp.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    kp.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    dp.write_bytes(OAKLEY_2_PEM)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.maximum_version = ssl.TLSVersion.TLSv1_2
    try:
        ctx.set_ciphers("DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384:@SECLEVEL=0")
        ctx.load_dh_params(str(dp))
    except ssl.SSLError as exc:  # pragma: no cover - an OpenSSL build without these
        pytest.skip(f"this OpenSSL cannot serve a 1024-bit DHE suite: {exc}")
    ctx.load_cert_chain(cp, kp)
    srv = socket.socket()
    srv.bind(("127.0.0.1", 0))
    srv.listen(8)
    received: list[bytes] = []
    stop = threading.Event()

    def serve():
        srv.settimeout(0.2)
        while not stop.is_set():
            try:
                conn, _ = srv.accept()
            except OSError:
                continue
            try:
                with ctx.wrap_socket(conn, server_side=True) as tls:
                    tls.settimeout(2)
                    data = b""
                    try:
                        while b"\r\n\r\n" not in data:
                            chunk = tls.recv(4096)
                            if not chunk:
                                break
                            data += chunk
                    except OSError:
                        pass
                    received.append(data)
                    if data:
                        body = b'<?xml version="1.0"?><config xmlns="http://www.ipc.com/ver10"><diskInfo type="list" count="0"></diskInfo></config>'
                        tls.sendall(b"HTTP/1.0 200 OK\r\nContent-Type: application/xml\r\nContent-Length: " + str(len(body)).encode() + b"\r\n\r\n" + body)
            except (ssl.SSLError, OSError):
                received.append(b"")

    t = threading.Thread(target=serve, daemon=True)
    t.start()
    sha = hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest()
    return srv, stop, srv.getsockname()[1], sha, received


@pytest.fixture()
def old_tls(tmp_path):
    srv, stop, port, sha, received = _old_tls_server(tmp_path)
    yield port, sha, received
    stop.set()
    srv.close()


def test_old_tls_is_named_with_the_openssl_token_and_compat_is_offered(settings, monkeypatch, old_tls):
    port, sha, received = old_tls
    with pytest.raises(pisr.TlsHandshakeFailed) as e:
        pisr.peer_certificate("127.0.0.1", port, 5.0)
    assert e.value.token == "DH_KEY_TOO_SMALL" and e.value.category == "tls_weak_crypto"
    assert pisr.peer_certificate("127.0.0.1", port, 5.0, compat=True)["sha256"] == sha, "the compatibility level connects"
    cand = dataclasses.replace(settings_for(settings, scheme="https", https_port=port, tls_mode="trust", auth="basic"), nvr_host="127.0.0.1")
    out = connection_probe._probe_vendor(cand, 10.0, [])
    assert out["code"] == "source_unavailable" and out["reason"] == "tls_weak_crypto" and out["tls_error"] == "DH_KEY_TOO_SMALL"
    assert out["tls_compat_available"] is True and out["certificate"]["sha256"] == sha
    assert all(b"Authorization" not in r and b"POST" not in r for r in received), "no request, no credential on a refused TLS"


def test_compat_is_only_ever_used_with_a_pin(settings, old_tls):
    port, sha, received = old_tls

    def adapter(**extra):
        s = dataclasses.replace(settings, nvr_host="127.0.0.1", nvr_http_port=80, nvr_user="u", nvr_password="secret-p", nvr_vendor="provision_isr",
                                nvr_extra={"scheme": "https", "https_port": port, "auth": "basic", **extra})
        return pisr.ProvisionIsrAdapter("nvr-2", s)

    from smplwise.errors import ApiError

    pisr.clear_auth_cache()
    with pytest.raises(ApiError) as e:  # pinned, compatibility off: refused exactly like the bare handshake
        adapter(tls_mode="pin", tls_pin=sha).storage()
    assert e.value.code == "source_unavailable" and connection_probe.connect_reason(e.value, tls=True) == "tls_weak_crypto"
    pisr.clear_auth_cache()
    with pytest.raises(ApiError):  # "trust any certificate" + tls_legacy: the switch is ignored outside pin mode
        adapter(tls_mode="trust", tls_legacy=True).storage()
    assert adapter(tls_mode="trust", tls_legacy=True).tls_legacy() is False
    pisr.clear_auth_cache()
    assert adapter(tls_mode="pin", tls_pin=sha, tls_legacy=True).storage() == [], "pinned + compatibility: the request goes through"
    assert any(b"Authorization: Basic" in r for r in received)
    pisr.clear_auth_cache()
    with pytest.raises(ApiError) as e:  # the compatibility level never relaxes the pin
        adapter(tls_mode="pin", tls_pin="0" * 64, tls_legacy=True).storage()
    assert e.value.code == "tls_pin_mismatch"


def test_compat_context_never_goes_below_tls_1_2():
    import ssl

    ctx = pisr.tls_compat(ssl.create_default_context())
    assert ctx.minimum_version == ssl.TLSVersion.TLSv1_2
    assert ctx.options & getattr(ssl, "OP_LEGACY_SERVER_CONNECT", 0x4)
    assert pisr.pinned_context("a" * 64, compat=True).minimum_version == ssl.TLSVersion.TLSv1_2


@pytest.mark.parametrize(("token", "reason"), [
    ("UNSUPPORTED_PROTOCOL", "tls_protocol_too_old"),
    ("TLSV1_ALERT_PROTOCOL_VERSION", "tls_protocol_too_old"),
    ("UNSAFE_LEGACY_RENEGOTIATION_DISABLED", "tls_legacy_renegotiation"),
    ("DH_KEY_TOO_SMALL", "tls_weak_crypto"),
    ("SSLV3_ALERT_HANDSHAKE_FAILURE", "tls_weak_crypto"),
    ("WRONG_VERSION_NUMBER", "tls_handshake_failed"),
    (None, "tls_handshake_failed"),
])
def test_tls_tokens_map_to_reasons(settings, monkeypatch, token, reason):
    import ssl

    err = ssl.SSLError(1, "handshake")
    err.reason = token
    wrapped = pisr.TlsHandshakeFailed("the TLS handshake failed", pisr.tls_token(err))
    assert connection_probe.connect_reason(err, tls=True) == reason
    assert connection_probe.connect_reason(wrapped, tls=True) == reason
    _cert_raises(monkeypatch, wrapped)
    out = _probe(settings, monkeypatch, Device(), scheme="https", tls_mode="pin")
    assert out["reason"] == reason and out.get("tls_error") == token
    assert "tls_compat_available" not in out, "the stub refuses the compatibility handshake too"


def test_tls_token_is_never_free_text():
    import ssl

    err = ssl.SSLError(1, "x")
    err.reason = "certificate for 192.0.2.3 refused"
    assert pisr.tls_token(err) is None


# ---------------------------------------------------------------- HTTP: connect failures through httpx

def test_http_port_closed(settings, monkeypatch):
    device = Device(connect_error=ConnectionRefusedError(errno.ECONNREFUSED, "refused"))
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_unavailable", "port_closed")


def test_http_host_unreachable(settings, monkeypatch):
    device = Device(connect_error=OSError(errno.EHOSTUNREACH, "no route"))
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_unavailable", "host_unreachable")


# ---------------------------------------------------------------- 401: the vendor digest vs plain wrong credentials

def test_401_with_the_vendor_auth_version_is_vendor_auth_unsupported(settings, monkeypatch):
    """The NMC case over HTTP: the device challenges with AuthVersion="1.1" and refuses the standard Digest answer."""
    device = Device(challenge=VENDOR_CHALLENGE)
    out = _probe(settings, monkeypatch, device)
    assert out["ok"] is False and out["code"] == "source_forbidden", "the code keeps its meaning for existing clients"
    assert out["reason"] == "vendor_auth_unsupported"
    assert "vendor_auth_version" in out["warnings"], "the existing warning code is still sent"
    assert out["transport"]["scheme"] == "http"
    assert device.logins == 1, "lockout-safe: exactly ONE answer with credentials, never a 401 retry loop"


def test_plain_401_is_credentials_refused(settings, monkeypatch):
    device = Device(challenge=PLAIN_DIGEST)
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_forbidden", "credentials_refused")
    assert "vendor_auth_version" not in out["warnings"]
    assert device.logins == 1


def test_basic_401_is_credentials_refused(settings, monkeypatch):
    device = Device(challenge='Basic realm="fake"')
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_forbidden", "credentials_refused")
    assert device.logins == 1


def test_vendor_auth_version_with_basic_forced_is_plain_credentials(settings, monkeypatch):
    """Basic chosen explicitly: the challenge is not read, a refusal is the credentials (the device's own setting is Basic)."""
    device = Device(challenge='Basic realm="fake"')
    out = _probe(settings, monkeypatch, device, auth="basic")
    assert (out["code"], out["reason"]) == ("source_forbidden", "credentials_refused")


def test_locked_account_is_named(settings, monkeypatch):
    locked = '<?xml version="1.0" encoding="utf-8"?><config status="failed" errorCode="10"/>'
    device = Device(challenge='Basic realm="fake"', status=400, body=locked)
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_forbidden", "account_locked")


def test_permission_denied_is_named(settings, monkeypatch):
    denied = '<?xml version="1.0" encoding="utf-8"?><config status="failed" errorCode="4"/>'
    device = Device(challenge='Basic realm="fake"', status=400, body=denied)
    out = _probe(settings, monkeypatch, device)
    assert (out["code"], out["reason"]) == ("source_forbidden", "permission_denied")


def test_a_second_test_right_after_sends_one_login_again_not_a_loop(settings, monkeypatch):
    device = Device(challenge=VENDOR_CHALLENGE)
    _probe(settings, monkeypatch, device)
    _probe(settings, monkeypatch, device)
    assert device.logins == 2, "one credentialed attempt per test (the rate limit of 5 tests a minute bounds the rest)"


# ---------------------------------------------------------------- the name and the Hikvision path

def test_name_not_resolved_vs_lookup_timeout(settings, monkeypatch):
    monkeypatch.setattr(connection_probe, "HOSTNAME", lambda: "arx-test-host")
    monkeypatch.setattr(connection_probe, "LOCAL_ADDRESSES", lambda: set())
    build = lambda target: pytest.fail("an unresolved name is never connected")  # noqa: E731
    monkeypatch.setattr(connection_probe, "RESOLVE", lambda h: [])
    out = connection_probe.check_and_probe("nvr.test", settings, build)
    assert out == {"ok": False, "code": "source_unavailable", "reason": "name_not_resolved"}
    monkeypatch.setattr(connection_probe, "RESOLVE", lambda h: source_policy.NotAnswered(busy=False))
    out = connection_probe.check_and_probe("nvr.test", settings, build)
    assert out == {"ok": False, "code": "source_unavailable", "reason": "name_lookup_timeout"}


def _hik(settings):
    return dataclasses.replace(settings, nvr_vendor="hikvision", nvr_host=HOST, nvr_http_port=80, nvr_user="u", nvr_password="p", nvr_extra={})


def test_hikvision_probe_reasons(settings, monkeypatch):
    def refused(request):
        raise httpx.ConnectError("refused", request=request) from ConnectionRefusedError(errno.ECONNREFUSED, "refused")

    monkeypatch.setattr(connection_probe, "TRANSPORT", httpx.MockTransport(refused))
    assert connection_probe.probe(_hik(settings)) == {"ok": False, "code": "source_unavailable", "reason": "port_closed"}
    monkeypatch.setattr(connection_probe, "TRANSPORT", httpx.MockTransport(lambda r: httpx.Response(401, request=r)))
    assert connection_probe.probe(_hik(settings)) == {"ok": False, "code": "source_forbidden", "reason": "credentials_refused"}
    monkeypatch.setattr(connection_probe, "TRANSPORT", httpx.MockTransport(lambda r: httpx.Response(403, request=r)))
    assert connection_probe.probe(_hik(settings)) == {"ok": False, "code": "source_forbidden", "reason": "permission_denied"}


def test_frigate_bare_handshake_gets_the_same_reason(settings, monkeypatch):
    _cert_raises(monkeypatch, ConnectionRefusedError(errno.ECONNREFUSED, "refused"))
    cand = dataclasses.replace(settings, nvr_vendor="frigate", nvr_host=HOST, nvr_http_port=8971, nvr_user="u", nvr_password="p", nvr_extra={})
    assert connection_probe._probe_frigate(cand, 5.0, []) == {"ok": False, "code": "source_unavailable", "reason": "https_port_closed"}


def test_reason_is_never_free_text():
    assert connection_probe._failed("source_unavailable", "192.0.2.1 refused") == {"ok": False, "code": "source_unavailable"}
    assert connection_probe._failed("source_error", "port_closed") == {"ok": False, "code": "source_error"}


def test_turning_on_tls_compatibility_is_a_new_destination_of_the_password():
    from smplwise.routers import nvr_connection

    base = {"scheme": "https", "https_port": 443, "tls_mode": "pin"}
    assert nvr_connection._transport(base) == nvr_connection._transport({**base, "tls_legacy": False}), "unchanged for every stored row"
    assert nvr_connection._transport(base) != nvr_connection._transport({**base, "tls_legacy": True})


def test_every_reason_has_a_save_message_and_english():
    from smplwise import error_text
    from smplwise.routers import nvr_connection

    assert set(nvr_connection.REASON_MESSAGES) == set(connection_probe.REASONS)
    for text in nvr_connection.REASON_MESSAGES.values():
        assert error_text.english(text), text
