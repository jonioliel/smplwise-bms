"""BASE-IMAGE-ALPINE324-2750: a recorder login under the image's own Python and OpenSSL, over real sockets on 127.0.0.1.

A new base image brings its own CPython `ssl` / `hashlib` and OpenSSL build. Two things of old recorders depend on them:
  * RFC 2617 Digest with MD5 (every Hikvision ISAPI call, plain http) - OpenSSL must still offer MD5;
  * a TLS 1.2 stack with a 1024-bit DH group (`tls_legacy`, pinned certificates only: test_provision_test_clarity_2590.py) - OpenSSL
    must still accept security level 1 when, and only when, the installer turned it on.
The server below checks the Digest answer itself (a wrong hash is a second 401), so a pass is a login, not a mocked reply.
"""
from __future__ import annotations

import dataclasses
import datetime as dt
import hashlib
import http.server
import re
import ssl
import threading

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from test_provision_test_clarity_2590 import OAKLEY_2_PEM

from smplwise.errors import ApiError
from smplwise.services import nvr
from smplwise.services.recorders import provision_isr as pisr

USER, PASSWORD, REALM, NONCE = "u", "secret-p", "old-nvr-fake", "0123456789abcdef"
DISKS = b'<?xml version="1.0"?><config xmlns="http://www.ipc.com/ver10"><diskInfo type="list" count="0"></diskInfo></config>'


def _md5(text: str) -> str:
    return hashlib.md5(text.encode()).hexdigest()


class DigestRecorder(http.server.BaseHTTPRequestHandler):
    """Answers a request only after a correct Digest MD5 qop=auth login; `server.logins` counts the correct ones."""

    def _serve(self) -> None:
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        got = self.headers.get("Authorization", "")
        f = {k: a or b for k, a, b in re.findall(r'(\w+)=(?:"([^"]*)"|([^,\s]+))', got)}
        ha1, ha2 = _md5(f"{USER}:{REALM}:{PASSWORD}"), _md5(f"{self.command}:{f.get('uri', '')}")
        want = _md5(":".join([ha1, NONCE, f.get("nc", ""), f.get("cnonce", ""), "auth", ha2]))
        ok = got.startswith("Digest ") and f.get("uri") == self.path and f.get("response") == want
        self.server.logins += ok
        self.send_response(200 if ok else 401)
        if not ok:
            self.send_header("WWW-Authenticate", f'Digest realm="{REALM}", nonce="{NONCE}", qop="auth", algorithm=MD5')
        body = DISKS if ok else b""
        self.send_header("Content-Type", "application/xml")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    do_GET = do_POST = _serve

    def log_message(self, *args) -> None:
        pass


class _Server(http.server.ThreadingHTTPServer):
    logins = 0

    def handle_error(self, request, client_address) -> None:  # a refused handshake is the test's subject, not noise
        pass


@pytest.fixture()
def serve():
    running = []

    def start(ctx: ssl.SSLContext | None = None) -> _Server:
        srv = _Server(("127.0.0.1", 0), DigestRecorder)
        if ctx is not None:
            srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
        threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True).start()
        running.append(srv)
        return srv

    yield start
    for srv in running:
        srv.shutdown()
        srv.server_close()


def _old_tls(tmp_path) -> tuple[ssl.SSLContext, str]:
    """TLS 1.2 only, DHE with a 1024-bit group, a throw-away self-signed certificate; and the certificate's SHA-256."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, REALM)])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(7)
            .not_valid_before(now - dt.timedelta(days=1)).not_valid_after(now + dt.timedelta(days=1)).sign(key, hashes.SHA256()))
    pem, dh = tmp_path / "server.pem", tmp_path / "dh.pem"
    pem.write_bytes(cert.public_bytes(serialization.Encoding.PEM) + key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    dh.write_bytes(OAKLEY_2_PEM)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.maximum_version = ssl.TLSVersion.TLSv1_2
    ctx.set_ciphers("DHE-RSA-AES128-GCM-SHA256:@SECLEVEL=0")
    ctx.load_dh_params(str(dh))
    ctx.load_cert_chain(pem)
    return ctx, hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest()


def test_a_digest_md5_login_over_http(settings, serve):
    """The Hikvision path: nvr._client's own Digest answer is accepted by a server that recomputes it."""
    srv = serve()
    s = dataclasses.replace(settings, nvr_host="127.0.0.1", nvr_http_port=srv.server_address[1], nvr_user=USER, nvr_password=PASSWORD)
    with nvr._client(s) as client:
        assert nvr._get(client, "/ISAPI/System/deviceInfo") == DISKS.decode()
    assert srv.logins == 1


def test_a_digest_md5_login_over_an_old_tls_stack(settings, serve, tmp_path):
    """The Provision path over HTTPS: refused by default, and with the pin + `tls_legacy` the same Digest login goes through."""
    ctx, pin = _old_tls(tmp_path)
    srv = serve(ctx)

    def adapter(**extra):
        return pisr.ProvisionIsrAdapter("nvr-2", dataclasses.replace(
            settings, nvr_host="127.0.0.1", nvr_http_port=80, nvr_user=USER, nvr_password=PASSWORD, nvr_vendor="provision_isr",
            nvr_extra={"scheme": "https", "https_port": srv.server_address[1], "auth": "digest", "tls_mode": "pin", "tls_pin": pin, **extra}))

    pisr.clear_auth_cache()
    with pytest.raises(ApiError):
        adapter().storage()
    assert srv.logins == 0
    pisr.clear_auth_cache()
    assert adapter(tls_legacy=True).storage() == []
    assert srv.logins >= 1
