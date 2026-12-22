"""PAGE-ACCESS-2770: the real backend on this machine with an invented site, for tests/page-access-server-2770.spec.ts.

    python frontend/tests/support/page_access_server.py <port> <new data folder>

No device and no address of an installation: the world of the backend's own camera-scope tests (two sites, five cameras, events, cases) in a
new folder. The people and their choices are written through the real API. A cookie (`sw_test_person=<name>`) says who asks, because a browser cannot
put a header on a WebSocket; it is read by this script only, never by the product. Listens on 127.0.0.1."""
from __future__ import annotations

import sys
import threading
import time
from pathlib import Path
from typing import Any

BACKEND = Path(__file__).resolve().parents[3] / "smplwise_vms" / "backend"
sys.path[:0] = [str(BACKEND), str(BACKEND / "tests")]

import conftest  # noqa: E402,F401  (the switches of the test suite: no workers, strict answers)
import uvicorn  # noqa: E402
from test_rbac_camera_scope import _binding, _settings, _world  # noqa: E402

from smplwise.db import Database, now_iso  # noqa: E402

NO_MEDIA = "http://127.0.0.1:9"  # an installation with a media server that does not answer: the video pages open, no picture arrives
FULL = {"live": True, "rec": True, "exp": True}
SHUT = {"live": False, "rec": False, "exp": False}
WALL, VIEWS, PLAYBACK = "#/live/wall", "#/live/views", "#/investigate/playback"
RECORDINGS = [PLAYBACK, "#/investigate/playback/sync", "#/investigate/floors/f0/history", "#/investigate/exports"]


class AsPerson:
    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope["type"] in ("http", "websocket"):
            cookies = b"; ".join(v for k, v in scope["headers"] if k == b"cookie").decode("latin-1")
            who = next((c.split("=", 1)[1] for c in cookies.split("; ") if c.startswith("sw_test_person=")), "")
            if who:
                scope = {**scope, "headers": [h for h in scope["headers"] if h[0] != b"x-sw-dev-user"] + [(b"x-sw-dev-user", who.encode("latin-1"))]}
        await self.app(scope, receive, send)


def main(port: int, folder: Path) -> None:
    folder.mkdir(parents=True)  # a new one only: an existing folder is refused
    w = _world(_settings(folder, go2rtc_url=NO_MEDIA))
    c, settings, cams = w["c"], w["settings"], w["cams"]
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at) VALUES ('nvr-2', 'Parking recorder', ?)", (now_iso(),))
        conn.execute("UPDATE cameras SET recorder_id = 'nvr-2' WHERE id = ?", (cams["cam3"],))
        main_rec = conn.execute("SELECT recorder_id FROM cameras WHERE id = ?", (cams["cam2"],)).fetchone()[0]
    ids = []
    for name, cam in (("Lobby", "cam2"), ("Parking", "cam3")):
        r = c.post("/api/v1/views", json={"name": name, "cameras": [cams[cam]], "cols": 1, "rows": 1, "shared": True})
        assert r.status_code in (200, 201), r.text
        ids.append(r.json()["id"])
    every = {"mode": "all", "all": FULL, "each": {}}
    people: dict[str, tuple[str, dict[str, Any] | None, dict[str, Any]]] = {
        "free": ("operator", None, every),
        "freeviewer": ("viewer", None, every),
        "freemanager": ("site_admin", None, every),
        "wall": ("viewer", {"mode": "only", "open": [WALL], "closed": [], "home": WALL, "views": []}, every),
        "view": ("viewer", {"mode": "only", "open": [VIEWS], "closed": [], "home": VIEWS, "views": [ids[0]]}, every),
        "guard": ("operator", {"mode": "only", "open": [WALL], "closed": [], "home": WALL, "views": []}, every),
        "manager": ("site_admin", {"mode": "except", "open": [], "closed": RECORDINGS, "home": "", "views": []}, every),
        "norec": ("operator", {"mode": "except", "open": [], "closed": RECORDINGS, "home": "", "views": []}, every),
        "recorder": ("operator", {"mode": "perm", "open": [], "closed": [], "home": "", "views": []}, {"mode": "list", "all": FULL, "each": {str(main_rec): FULL, "nvr-2": SHUT}}),
        "player": ("operator", {"mode": "only", "open": [PLAYBACK], "closed": [], "home": PLAYBACK, "views": []}, every),
    }
    for name, (role, access, recorders) in people.items():
        assert c.get("/api/v1/me", headers={"x-sw-dev-user": name}).status_code == 200
        _binding(settings, name, role, "installation", "*")
        if access is not None:
            r = c.put(f"/api/v1/access/page-access/user/dev-{name}", json={"access": access, "recorders": recorders, "revision": 0})
            assert r.status_code == 200, r.text
    server = uvicorn.Server(uvicorn.Config(AsPerson(w["app"]), host="127.0.0.1", port=port, log_level="warning"))
    threading.Thread(target=lambda: _say_ready(server), daemon=True).start()
    server.run()


def _say_ready(server: uvicorn.Server) -> None:
    while not server.started:
        time.sleep(0.05)
    print("ready", flush=True)


if __name__ == "__main__":
    main(int(sys.argv[1]), Path(sys.argv[2]))
