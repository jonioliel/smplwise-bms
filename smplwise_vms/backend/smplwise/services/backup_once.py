"""ONCE-REST-2830: one press of "back up now" makes one backup, also when its answer was lost on the way and the button is pressed again.

The page gives every press an id and sends the same id again only when no answer came. While the first request is still writing, the second one
waits for it (WAIT_S) and gets its backup; so it does for KEEP_S after it ended. Later than that a new backup is made, because the project may
have changed since. Kept in memory only: a restart cuts the archive that was being written (its part is removed), so there is nothing to return."""
from __future__ import annotations

import contextlib
import hashlib
import hmac
import json
import secrets
import threading
import time
from collections.abc import Iterator
from typing import Any

from ..test_reset import register_reset

REQUEST_ID = r"^[A-Za-z0-9-]{16,64}$"
WAIT_S = 20.0  # shorter than the time a proxy gives an answer
KEEP_S = 60.0

_KEY = secrets.token_bytes(32)  # the request holds a password: only a keyed digest of it is kept
_LOCK = threading.Lock()


class Turn:
    """One backup that was asked for. `entry` is set once it is made."""

    def __init__(self, key: bytes) -> None:
        self.key = key
        self.entry: dict[str, Any] | None = None
        self.ended: float | None = None
        self.over = threading.Event()


_TURNS: dict[bytes, Turn] = {}
register_reset(__name__, ("_TURNS",), _TURNS.clear)  # tests/test_singletons_registered.py


def take(asked: list[Any]) -> tuple[Turn, bool]:
    """The turn of this request and whether it is the first to come (the first one makes the backup). Everything that is asked for is part of
    it, so a changed note or password is another request."""
    key = hmac.new(_KEY, json.dumps(asked, ensure_ascii=False).encode(), hashlib.sha256).digest()
    now = time.monotonic()
    with _LOCK:
        for k in [k for k, t in _TURNS.items() if t.ended is not None and now - t.ended > KEEP_S]:
            del _TURNS[k]
        if (first := _TURNS.get(key)) is not None:
            return first, False
        turn = _TURNS[key] = Turn(key)
        return turn, True


def forget(turn: Turn) -> None:
    """There is no backup of this turn (it failed, or was deleted): the next request makes a new one."""
    with _LOCK:
        if _TURNS.get(turn.key) is turn:
            del _TURNS[turn.key]


@contextlib.contextmanager
def making(turn: Turn) -> Iterator[None]:
    """Ends the turn whatever happens."""
    try:
        yield
    finally:
        turn.ended = time.monotonic()
        if turn.entry is None:
            forget(turn)
        turn.over.set()
