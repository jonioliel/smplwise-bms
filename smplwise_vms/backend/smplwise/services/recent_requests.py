"""FIX-MH4-2572 (fourth deep review of 2.57, MH4-07 / MH4-09): a short memory of the answers of requests that carried a
`client_request_id`, for routes that have no stored request id of their own (the home announcement, the plan editor's "import rooms").
A lost answer followed by a second press with the same id gets the first answer back instead of a second announcement / a second set
of rooms. A request with the same id that is still running is refused (`request_in_progress`), never run twice.

In memory on purpose: the add-on runs one process (`python -m smplwise` hands uvicorn an app object: one worker), the window is minutes,
and a restart in between is the honest edge (the screen says "unknown" on a lost answer either way). Keys always include the caller's
user id, so one person's id never answers another's request."""
from __future__ import annotations

import threading
import time
from collections import OrderedDict
from typing import Any, Hashable

from ..errors import ApiError

_PENDING = object()


class RecentRequests:
    def __init__(self, ttl_s: float = 600.0, cap: int = 512) -> None:
        self._ttl = ttl_s
        self._cap = cap
        self._lock = threading.Lock()
        self._items: OrderedDict[Hashable, tuple[float, Any]] = OrderedDict()

    def _prune(self, now: float) -> None:
        while self._items:
            key, (at, value) = next(iter(self._items.items()))
            if now - at <= self._ttl and len(self._items) <= self._cap:
                break
            if value is _PENDING and now - at <= self._ttl:
                break  # a running request is never forgotten while it runs (the cap only drops finished answers)
            self._items.popitem(last=False)

    def begin(self, key: Hashable) -> Any | None:
        """The stored answer of an earlier request with this key, or None after marking this one as running.
        Raises 409 `request_in_progress` while an earlier request with the key still runs."""
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            hit = self._items.get(key)
            if hit is not None:
                if hit[1] is _PENDING:
                    raise ApiError(409, "request_in_progress", "הבקשה הקודמת עדיין מטופלת. חכו רגע ובדקו את התוצאה לפני ששולחים שוב.")
                return hit[1]
            self._items[key] = (now, _PENDING)
            return None

    def done(self, key: Hashable, answer: Any) -> None:
        with self._lock:
            self._items[key] = (time.monotonic(), answer)
            self._items.move_to_end(key)

    def failed(self, key: Hashable) -> None:
        """The request was refused or failed before it did anything: a later one with the same id runs."""
        with self._lock:
            hit = self._items.get(key)
            if hit is not None and hit[1] is _PENDING:
                del self._items[key]

    def clear(self) -> None:
        with self._lock:
            self._items.clear()


def of(app: Any) -> RecentRequests:
    """The application's own memory (one per app: a test's fresh app never sees another's answers)."""
    r = getattr(app.state, "recent_requests", None)
    if r is None:
        r = app.state.recent_requests = RecentRequests()
    return r
