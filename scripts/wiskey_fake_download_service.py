#!/usr/bin/env python3
"""WISKEY-ONECLICK-2630: a LOCAL FAKE of the WisKey download service (docs/changes/WISKEY-ONECLICK-2630.md, the API contract in
docs/wiskey/FEED_PROTOCOL_v1.md). It is the publisher's side of the contract, written on its own (it does not import Arx's feed code),
so the tests prove Arx against an independent implementation.

SYNTHETIC ONLY. It serves a tiny made-up integration signed with a throwaway key made when it starts. No WisKey code, no WisKey key, no
real site key. It listens on the loopback interface only and is never deployed: the real service needs the owner's approval first.

    py -3.12 scripts/wiskey_fake_download_service.py serve [--port 8799] [--versions 2.0.0,2.0.1]
        Serve the two requests of the contract until Ctrl+C and print a made-up site key and curl lines to look at the answers.
        A running Arx will NOT accept this service (loopback addresses are refused, and the throwaway key is not pinned): it is for
        reading the contract's answers.

    py -3.12 scripts/wiskey_fake_download_service.py demo
        The whole one-click flow against this service, in one process and a temporary folder: a fresh Arx backend (the real API), the
        key typed once, "install the latest", an update, a wrong key, a tampered package, a cut download and a rollback. Uses the
        backend's own test seams (transport, resolver, extra signing key) - nothing in the product is switched off. Needs the
        backend's Python environment (the workstation venv).

What it answers (everything else is 404):
    GET /v1/<channel>/index.json     the signed index envelope
    GET /v1/<channel>/<file>.zip     a package
with `Authorization: Bearer <site key>`: no or an unknown key -> 401, a key that may not read that channel -> 403.
Faults for tests: `status[path]` (answer that status), `cut[path]` ([bytes, times]: close the socket after that many body bytes),
`tamper[path]` (flip one byte of the body), and stop() (network down)."""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import secrets
import shutil
import sys
import tempfile
import threading
import zipfile
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wiskey_pkg_verify import ROOT, load_core  # noqa: E402

SIG_CONTEXT = b"wiskey-feed-index.v1\n"  # FEED_PROTOCOL_v1.md section 3 (the same bytes as services/wiskey_feed.SIG_CONTEXT)
INDEX_KIND = "wiskey-feed-index"
INDEX_FIELDS = ("format", "kind", "channel", "sequence", "generated_at", "expires_at", "key_id", "packages")
KEY_ID = "fake-download-service"
LOOPBACK = "127.0.0.1"
PUBLIC_NAME = "https://downloads.example.test/wiskey"  # what Arx is given in the tests and the demo (a reserved test name)
PUBLIC_ADDRESS = "93.184.216.34"  # the public address the feed tests resolve *.example.test to (never dialled: LoopbackTransport)
MANIFEST_NAME = "wiskey-package.json"
SAMPLE_FILES = {
    "__init__.py": b"\"\"\"Synthetic sample integration (fake download service).\"\"\"\nDOMAIN = 'hikvision_intercom'\n",
    "client/api.py": b"def call():\n    return 'synthetic'\n",
    "translations/en.json": b"{\"title\": \"Synthetic\"}\n",
}
SAMPLE_REQUIREMENTS = ["defusedxml==0.7.1"]


def _stamp(t: datetime) -> str:
    return t.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def sample_meta(key_id: str = KEY_ID, **over: Any) -> dict[str, Any]:
    m = {"channel": "stable", "git_sha": "c" * 40, "git_tag": "v0.0.0", "built_at": "2026-12-11T10:00:00Z", "ha_min": "2026.11.0",
         "ha_tested": ["2026.12.0"], "arx_min": "2.0.0", "bridge_min": "0.1.0", "rollback_safe_to": "", "migrations": "none",
         "changelog": {"he": "גרסת הדגמה סינתטית", "en": "Synthetic demo version"},
         "acceptance": {"suite": "synthetic", "passed": 3, "failed": 0, "not_run": 0, "report_sha256": "d" * 64}, "key_id": key_id}
    m.update(over)
    return m


def sample_package(pv: Any, work: Path, version: str, key: Ed25519PrivateKey, key_id: str = KEY_ID, **meta_over: Any) -> Path:
    """A deterministic package of a made-up integration (the contract's builder, shared with the verifier), written under `work`."""
    src = work / f"src-{version}-{secrets.token_hex(3)}" / "hikvision_intercom"
    src.mkdir(parents=True)
    (src / "manifest.json").write_text(json.dumps({"domain": "hikvision_intercom", "name": "synthetic", "version": version,
                                                   "requirements": SAMPLE_REQUIREMENTS}), encoding="utf-8")
    for rel, body in SAMPLE_FILES.items():
        (src / rel).parent.mkdir(parents=True, exist_ok=True)
        (src / rel).write_bytes(body)
    name, data = pv.build_package(src, sample_meta(key_id, **meta_over), key)
    out = work / "out" / version / name
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    return out


class FakeDownloadService:
    """The download service on a loopback port. `site_keys`: site key -> the channels it may read."""

    def __init__(self, signing_key: Ed25519PrivateKey | None = None, key_id: str = KEY_ID,
                 site_keys: dict[str, set[str]] | None = None) -> None:
        self.signing_key = signing_key or Ed25519PrivateKey.generate()
        self.key_id = key_id
        self.site_keys: dict[str, set[str]] = dict(site_keys or {})
        self.rows: dict[str, list[dict[str, Any]]] = {}  # channel -> index rows
        self.files: dict[str, bytes] = {}  # request path -> body
        self.envelopes: dict[str, bytes] = {}  # channel -> the signed answer of index.json
        self.sequence = 0
        self.status: dict[str, int] = {}
        self.cut: dict[str, list[int]] = {}
        self.tamper: set[str] = set()
        self.requests: list[dict[str, Any]] = []  # {path, key: ok | missing | unknown | forbidden, headers (names only + safe values)}
        self._lock = threading.Lock()
        self._server: ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None
        self.port = 0

    # ------------------------------------------------------------ publishing (the publisher's side of the contract)

    def new_site_key(self, channels: tuple[str, ...] = ("stable",)) -> str:
        key = secrets.token_urlsafe(32)
        self.site_keys[key] = set(channels)
        return key

    def add_package(self, path: Path, *, channel: str = "stable", **over: Any) -> dict[str, Any]:
        """Offer a package file on `channel`: the index row comes from the package's own manifest (`over` changes fields of the row)."""
        data = Path(path).read_bytes()
        with zipfile.ZipFile(path) as zf:
            m = json.loads(zf.read(MANIFEST_NAME))
        name = Path(path).name
        self.files[f"/v1/{channel}/{name}"] = data
        row = {"version": m["version"], "channel": m["channel"], "sha256": hashlib.sha256(data).hexdigest(), "size": len(data),
               "url": name, "min_arx": m["arx_min"], "rollback_safe_to": m["rollback_safe_to"]}
        row.update(over)
        rows = [r for r in self.rows.get(channel, []) if r["version"] != row["version"]]
        self.rows[channel] = [*rows, row]
        return row

    def publish(self, channel: str = "stable", *, lifetime: timedelta = timedelta(days=14)) -> int:
        """Sign and serve the index of `channel` with the next sequence number. Returns the sequence."""
        self.sequence += 1
        now = datetime.now(timezone.utc)
        index = {"format": 1, "kind": INDEX_KIND, "channel": channel, "sequence": self.sequence, "generated_at": _stamp(now),
                 "expires_at": _stamp(now + lifetime), "key_id": self.key_id, "packages": list(self.rows.get(channel, []))}
        raw = (json.dumps({k: index[k] for k in INDEX_FIELDS}, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        env = {"format": 1, "key_id": self.key_id, "index": base64.b64encode(raw).decode("ascii"),
               "signature": base64.b64encode(self.signing_key.sign(SIG_CONTEXT + raw)).decode("ascii")}
        self.envelopes[channel] = (json.dumps(env, indent=2) + "\n").encode("utf-8")
        return self.sequence

    # ------------------------------------------------------------ serving

    def _key_state(self, header: str | None, channel: str) -> str:
        if not header or not header.startswith("Bearer "):
            return "missing"
        channels = self.site_keys.get(header[len("Bearer "):])
        if channels is None:
            return "unknown"
        return "ok" if channel in channels else "forbidden"

    def answer(self, path: str, headers: dict[str, str]) -> tuple[int, bytes, int | None]:
        """(status, body, cut after this many body bytes or None) of one GET. Records the request without the key's value."""
        parts = path.split("?", 1)[0].strip("/").split("/")
        channel = parts[1] if len(parts) == 3 and parts[0] == "v1" else ""
        state = self._key_state(headers.get("authorization"), channel)
        safe = {k: ("<site key>" if k == "authorization" else v) for k, v in headers.items()}
        with self._lock:
            self.requests.append({"path": path, "key": state, "headers": safe})
            if not channel:
                return 404, b"", None
            if state in ("missing", "unknown"):
                return 401, b"", None
            if state == "forbidden":
                return 403, b"", None
            if path in self.status:
                return self.status[path], b"", None
            body = self.envelopes.get(channel) if parts[2] == "index.json" else self.files.get(path)
            if body is None:
                return 404, b"", None
            if path in self.tamper:
                body = body[:-1] + bytes([body[-1] ^ 0x01])
            cut = None
            plan = self.cut.get(path)
            if plan and plan[1] > 0:
                plan[1] -= 1
                cut = plan[0]
            return 200, body, cut

    def paths(self, part: str = "") -> list[str]:
        return [r["path"] for r in self.requests if part in r["path"]]

    def start(self, port: int = 0) -> "FakeDownloadService":
        service = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def do_GET(self) -> None:  # noqa: N802 - http.server's name
                status, body, cut = service.answer(self.path, {k.lower(): v for k, v in self.headers.items()})
                self.send_response(status)
                self.send_header("Content-Type", "application/json" if self.path.endswith(".json") else "application/zip")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Connection", "close")
                self.end_headers()
                self.wfile.write(body if cut is None else body[:cut])
                self.wfile.flush()
                self.close_connection = True

            def log_message(self, fmt: str, *args: Any) -> None:  # quiet: the requests are in service.requests
                return

        self._server = ThreadingHTTPServer((LOOPBACK, port), Handler)
        self._server.daemon_threads = True
        self.port = self._server.server_address[1]
        self._thread = threading.Thread(target=self._server.serve_forever, name="fake-wiskey-download-service", daemon=True)
        self._thread.start()
        return self

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(5)
            self._thread = None


def loopback_transport(service: FakeDownloadService, public_base: str = PUBLIC_NAME) -> Any:
    """An httpx transport that carries Arx's requests for `public_base` to the fake service's loopback port over a REAL socket (a cut
    download is a real broken connection). Arx still sees, checks and audits the public https name; a request to any other origin is
    a connection failure. For tests and the demo only (services/wiskey_feed.TRANSPORT, a test seam)."""
    import httpx

    public = httpx.URL(public_base)
    prefix = public.path.rstrip("/")

    class Transport(httpx.BaseTransport):
        def __init__(self) -> None:
            self.inner = httpx.HTTPTransport(trust_env=False)

        def handle_request(self, request: httpx.Request) -> httpx.Response:
            url = request.url
            if (url.scheme, url.host, url.port) != (public.scheme, public.host, public.port) or not url.path.startswith(prefix + "/"):
                raise httpx.ConnectError("not the fake download service", request=request)
            local = httpx.URL(f"http://{LOOPBACK}:{service.port}{url.path[len(prefix):]}")
            headers = [(k, v) for k, v in request.headers.raw if k.lower() != b"host"]
            return self.inner.handle_request(httpx.Request(request.method, local, headers=headers, extensions=request.extensions))

        def close(self) -> None:
            self.inner.close()

    return Transport()


# ---------------------------------------------------------------- command line

def _serve(args: argparse.Namespace) -> int:
    pv = load_core()
    work = Path(tempfile.mkdtemp(prefix="wiskey-fake-service-"))
    service = FakeDownloadService()
    site_key = service.new_site_key()
    try:
        for version in [v.strip() for v in args.versions.split(",") if v.strip()]:
            service.add_package(sample_package(pv, work, version, service.signing_key))
        service.publish("stable")
        service.start(args.port)
        base = f"http://{LOOPBACK}:{service.port}"
        print("FAKE WisKey download service (synthetic packages, throwaway signing key, loopback only)")
        print(f"  address          {base}")
        print(f"  made-up site key {site_key}")
        print(f"  signing key id   {service.key_id}   public key (raw base64) {pv.public_key_b64(service.signing_key.public_key())}")
        print(f'  index            curl -H "Authorization: Bearer {site_key}" {base}/v1/stable/index.json')
        for path in service.files:
            print(f'  package          curl -H "Authorization: Bearer {site_key}" -o package.zip {base}{path}')
        print("  no key -> 401, another channel -> 403. Ctrl+C stops it.")
        threading.Event().wait()
    except KeyboardInterrupt:
        print("stopped")
    finally:
        service.stop()
        shutil.rmtree(work, ignore_errors=True)
    return 0


def _demo(_args: argparse.Namespace) -> int:
    import os

    work = Path(tempfile.mkdtemp(prefix="wiskey-oneclick-demo-"))
    ha = work / "ha"
    (ha / "custom_components").mkdir(parents=True)
    (ha / "configuration.yaml").write_text("default_config:\n", encoding="utf-8")
    os.environ.update(SW_HA_CONFIG_DIR=str(ha), SW_WISKEY_VENDOR_DIR=str(work / "vendor"), SW_WISKEY_FEED_WORKER="0",
                      SW_STARTUP_WARMUP="0", SW_WISKEY_EVENT_RESUME="0")
    (work / "vendor").mkdir()
    sys.path.insert(0, str(ROOT / "smplwise_vms" / "backend"))
    from fastapi.testclient import TestClient

    from smplwise.config import Settings
    from smplwise.main import create_app
    from smplwise.services import wiskey_feed as wf
    from smplwise.services import wiskey_package as wp
    from smplwise.services import wiskey_package_verify as pv
    from smplwise.services.partner import ssrf

    service = FakeDownloadService().start()
    site_key = service.new_site_key()
    # the backend's test seams, in this process only: the throwaway signing key, the test name's address, the loopback carrier
    wp.EXTRA_KEYS[service.key_id] = service.signing_key.public_key()
    wp._ha_version = lambda: None
    ssrf.RESOLVE = lambda h: [PUBLIC_ADDRESS] if h.endswith(".example.test") else []
    ssrf.HOSTNAME = lambda: "arx-demo-host"
    ssrf.LOCAL_ADDRESSES = lambda: set()
    wf.TRANSPORT = loopback_transport(service)
    wf.SLEEP = lambda s: None
    settings = Settings(data_dir=work / "data", www_dir=None, in_addon=False, trusted_proxies=(), dev_user="demo-admin",
                        bootstrap_admin_username="demo-admin", nvr_host="nvr-placeholder.test", nvr_http_port=80, nvr_user=None,
                        nvr_password=None, go2rtc_url=None, log_level="warning")
    api = "/api/v1/wiskey/package/feed"
    failed = 0

    def show(step: str, r: Any, want: str) -> None:
        nonlocal failed
        v = r.json() if r.status_code == 200 else {}
        one = v.get("one_click") or {}
        got = one.get("state", f"HTTP {r.status_code}")
        mark = "ok  " if got == want else "FAIL"
        failed += got != want
        print(f"  [{mark}] {step:<52} state={got:<17} installed={one.get('installed_version')} last={v.get('last_code')}"
              f" restart_needed={one.get('restart_needed')}")

    try:
        with TestClient(create_app(settings)) as c:
            print("WISKEY-ONECLICK-2630 demo: a fresh Arx backend against the local fake download service")
            service.add_package(sample_package(pv, work, "2.0.0", service.signing_key))
            service.publish()
            show("1. nothing typed yet", c.get(api), "needs_source")
            show("2. the address and the site key are saved", c.put(api, json={"url": PUBLIC_NAME, "license": site_key}), "not_installed")
            show("3. ONE CLICK: install the latest", c.post(api + "/install-latest"), "restart_needed")
            c.post("/api/v1/wiskey/package/restart-done")
            show("4. the administrator restarted the home system", c.get(api), "up_to_date")
            service.add_package(sample_package(pv, work, "2.0.1", service.signing_key))
            service.publish()
            show("5. a newer version is published; a check finds it", c.post(api + "/check"), "update_available")
            path = "/v1/stable/wiskey-ha-2.0.1.zip"
            service.cut[path] = [200, 1]
            show("6. ONE CLICK: update (the download is cut once)", c.post(api + "/install-latest"), "restart_needed")
            c.post("/api/v1/wiskey/package/restart-done")
            bad = sample_package(pv, work, "2.0.2", service.signing_key)
            service.add_package(bad)
            service.tamper.add("/v1/stable/wiskey-ha-2.0.2.zip")
            service.publish()
            show("7. a tampered package is refused, nothing changes", c.post(api + "/install-latest"), "problem")
            service.tamper.clear()
            show("8. a wrong site key is refused", c.put(api, json={"license": "wrong-" + site_key}) and c.post(api + "/install-latest"),
                 "problem")
            c.put(api, json={"license": site_key})
            show("9. the right key again: the fixed package installs", c.post(api + "/install-latest"), "restart_needed")
            r = c.post("/api/v1/wiskey/package/rollback")
            print(f"  [{'ok  ' if r.status_code == 200 and r.json()['installed']['version'] == '2.0.1' else 'FAIL'}] "
                  f"10. rollback puts the previous version back             installed={r.json().get('installed', {}).get('version')}")
            failed += not (r.status_code == 200 and r.json()["installed"]["version"] == "2.0.1")
            print(f"  requests the service saw: {len(service.requests)} (site key sent to the service's own origin only)")
    finally:
        service.stop()
        shutil.rmtree(work, ignore_errors=True)
    print("DEMO OK" if not failed else f"DEMO FAILED ({failed} steps)")
    return 0 if not failed else 1


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Local fake of the WisKey download service (WISKEY-ONECLICK-2630). Synthetic only.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("serve", help="serve the contract's two requests on a loopback port")
    s.add_argument("--port", type=int, default=8799)
    s.add_argument("--versions", default="2.0.0,2.0.1")
    s.set_defaults(fn=_serve)
    d = sub.add_parser("demo", help="run the whole one-click flow against the fake service, in one process")
    d.set_defaults(fn=_demo)
    args = ap.parse_args(argv)
    return int(args.fn(args))


if __name__ == "__main__":
    raise SystemExit(main())
