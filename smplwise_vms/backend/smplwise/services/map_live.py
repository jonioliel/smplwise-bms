"""MAP-LIVE-STATE-2820: what an open floor map must hear without being loaded again - a camera that went down or came back, and a plan
that was published.

One look every LOOK_S at the two things the map is drawn from: `cameras.status` (the column `GET /floors/{id}/map` answers with - there is
no second rule for "down" here) and which plan version and structure each floor has published. Looking at the tables, and not telling from
each place that writes them, covers every writer (discovery, the recorder's health, a manual stream, a restore) and only after its commit.

- `camera_health_changed` {cameras: [{id, status}]}: the first change of a camera is told at once, and then its state at most once per
  HOLD_S, so a flickering camera is two messages a minute at most and its last word is the true one. A camera that changed inside the
  hold is told at its end even when it is back where it was: somebody may have opened the map in between and read the other state.
- `plan_published` {floor_ids}: also the floors that show a room of the changed floor (CR-009).

Both go out on `/ha/ws`, which hands each person only the cameras and floors he sees (`Reader`). While no socket is open nothing is read.
The first look after that tells the state of every camera, for what changed between a map's own reading and this look; the plans of the
last look are kept, and what was published meanwhile is told."""
from __future__ import annotations

import logging
import os
import sqlite3
import threading
import time
from typing import Any

from ..db import Database
from ..rbac import Principal
from ..test_reset import register_reset
from . import ha_sync
from .access import CameraScope, camera_scope, floor_reach

log = logging.getLogger("smplwise.map_live")

LOOK_S = 5
HOLD_S = 30
TYPES = ("camera_health_changed", "plan_published")
PERM = "map.read"


def _published(conn: sqlite3.Connection) -> dict[str, tuple[str, str | None]]:
    """floor id -> (its published version, that version's published structure)."""
    return {str(r[0]): (str(r[1]), r[2]) for r in conn.execute(
        "SELECT v.floor_id, v.id, g.id FROM plan_versions v LEFT JOIN plan_geometry g ON g.plan_version_id = v.id AND g.status = 'published' "
        "WHERE v.status = 'published'").fetchall()}


def _shares(conn: sqlite3.Connection) -> list[tuple[str, str]]:
    """(the floor a shared room belongs to, a floor that shows it)."""
    from .shared_spaces import all_shares

    return [(s.home_floor_id, s.floor_id) for s in all_shares(conn)]


class Watch:
    def __init__(self) -> None:
        self.stop_evt = threading.Event()
        self.thread: threading.Thread | None = None
        self.forget()

    def forget(self) -> None:
        self.status: dict[str, str] | None = None  # the cameras at the last look (None: no look yet)
        self.owed: set[str] = set()  # changed and not told yet
        self.alone = True  # nobody listened since the last look
        self.told_at: dict[str, float] = {}
        self.plans: dict[str, tuple[str, str | None]] = {}

    def look(self, db: Database, now: float) -> None:
        listened = ha_sync.listened()
        if self.status is not None and not listened:
            self.alone = True
            return
        with db.connection(mode="read", label="map live") as conn:
            cameras = {str(r[0]): str(r[1]) for r in conn.execute("SELECT id, status FROM cameras").fetchall()}
            plans = _published(conn)
            moved = {f for f, key in plans.items() if self.plans.get(f) != key} if self.status is not None else set()
            if moved:
                moved |= {shown for home, shown in _shares(conn) if home in moved}
        before = self.status or {}
        self.owed = {c for c, s in cameras.items() if c in self.owed or s != before.get(c, s)}
        due = {c for c in self.owed if now - self.told_at.get(c, float("-inf")) >= HOLD_S}
        tell = set(cameras) if self.alone else due
        self.told_at = {c: t for c, t in self.told_at.items() if c in cameras} | dict.fromkeys(due, now)
        self.owed -= tell
        self.status, self.plans, self.alone = cameras, plans, not listened
        if tell and listened:
            ha_sync.publish({"type": "camera_health_changed", "cameras": [{"id": c, "status": cameras[c]} for c in sorted(tell)]})
        if moved:
            ha_sync.publish({"type": "plan_published", "floor_ids": sorted(moved)})

    def start(self, db: Database) -> None:
        if os.environ.get("SW_MAP_LIVE", "1") == "0" or (self.thread and self.thread.is_alive()):
            return
        self.stop_evt.clear()
        self.thread = threading.Thread(target=self._run, args=(db,), name="map-live", daemon=True)
        self.thread.start()

    def _run(self, db: Database) -> None:
        while True:
            try:
                self.look(db, time.monotonic())
            except Exception:  # noqa: BLE001 - never dies; the next look retries
                log.warning("map live look failed", exc_info=True)
            if self.stop_evt.wait(LOOK_S):
                return

    def shutdown(self) -> None:
        self.stop_evt.set()


WATCH = Watch()


class Reader:
    """What one socket's person may hear of the map: computed when a message of the map arrives, and again after RESCOPE_S or an access change."""

    RESCOPE_S = 60

    def __init__(self, db: Database, principal: Principal) -> None:
        self.db = db
        self.principal = principal
        self.scope: CameraScope | None = None
        self.key: tuple[int, float] = (-1, 0.0)

    def admitted(self) -> bool:
        """The person sees some map (the door of `/ha/ws?for=map`)."""
        with self.db.connection(mode="read", label="map live door") as conn:
            if camera_scope(conn, self.principal, PERM).any():
                return True
            return any(floor_reach(conn, self.principal, str(r[0])) for r in conn.execute("SELECT id FROM floors WHERE deleted_at IS NULL").fetchall())

    def payload(self, msg: dict[str, Any]) -> dict[str, Any] | None:
        """The part of the message that is this person's, or None."""
        from . import revocation

        gen = revocation.generation(self.principal.user_id)
        fresh = self.scope is not None and gen == self.key[0] and time.monotonic() - self.key[1] < self.RESCOPE_S
        if msg["type"] == "camera_health_changed" and fresh:
            return self._cameras(msg)
        with self.db.connection(mode="read", label="map live scope") as conn:
            if not fresh:
                self.scope, self.key = camera_scope(conn, self.principal, PERM), (gen, time.monotonic())
            if msg["type"] == "camera_health_changed":
                return self._cameras(msg)
            mine = [f for f in msg["floor_ids"] if floor_reach(conn, self.principal, f)]
        return {"floor_ids": mine} if mine else None

    def _cameras(self, msg: dict[str, Any]) -> dict[str, Any] | None:
        assert self.scope is not None
        mine = [c for c in msg["cameras"] if self.scope.allows(c["id"])]
        return {"cameras": mine} if mine else None


register_reset(__name__, ("WATCH",), WATCH.forget)
