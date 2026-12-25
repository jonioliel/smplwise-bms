"""SCOPE-LISTS-2820: which items of a case one person sees, and with them which cases. The list, the counts, the case page and every
route under a case ask here, so they answer alike.

An item: a camera's item with `events.read` on the camera; an event of a recorder (no camera) while the recorder is open to the person;
an imported item only for a reader of every camera; a note always.

A case is shown unless everything in it that belongs to a place is out of the person's reach. So these stay: a case without items or with
notes alone, a case with one item in reach, a case of one's own, and - for a reader of the whole installation - a case whose items belong
to no camera of this installation (imported, or of a camera that was removed)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..rbac import INSTALLATION, Principal, authorize
from . import cases_store as store
from .access import visible_camera_ids
from .page_sources import Sources

READ = "events.read"


class CaseReader:
    """Built once per request, never kept."""

    def __init__(self, conn: sqlite3.Connection, principal: Principal):
        self.conn, self.principal = conn, principal
        self.cameras = visible_camera_ids(conn, principal, READ)  # None = every camera
        self._sources = Sources(conn, principal)
        self._whole: bool | None = None

    @property
    def everything(self) -> bool:
        return self.cameras is None and not self._sources.limited

    def sees(self, camera_id: str | None, imported: bool, recorder_id: str | None) -> bool:
        """`recorder_id`: the recorder of an event without a camera, None for everything else."""
        if self.cameras is not None and (imported or (camera_id and camera_id not in self.cameras)):
            return False
        return recorder_id is None or self._sources.recorder(recorder_id, READ)

    def _installation(self) -> bool:
        if self._whole is None:
            self._whole = authorize(self.conn, self.principal, READ, INSTALLATION).allowed
        return self._whole

    def _keeps(self, r: sqlite3.Row) -> bool:
        """Does this item, which belongs to a place, leave the case with the person?"""
        if self.sees(r["camera_id"], bool(r["imported"]), r["recorder_id"]):
            return True
        nowhere = r["imported"] or (r["camera_id"] and not r["known_camera"])
        return bool(nowhere) and self._installation()

    def hidden_cases(self, case_id: str | None = None) -> set[str]:
        """The cases (or this one) that are not shown to the person."""
        if self.everything:
            return set()
        kept: dict[str, bool] = {}
        for r in store.placed_items(self.conn, self.principal.user_id, case_id):
            kept[r["case_id"]] = kept.get(r["case_id"], False) or self._keeps(r)
        return {cid for cid, keep in kept.items() if not keep}
