"""EXPORTS-CUT-SILENT-2820: a CSV file of any length, written row by row.

A file has every row of its filter, so nobody knows beforehand how long it is. The rows are written to a spooled file inside the request (the
database connection ends with it): up to 8 MB in memory, the rest on the disk. The number of rows is known before the first byte leaves, so it
is logged and answered with the file. As nothing limits the length, `turn` limits how many of them one person has written."""
from __future__ import annotations

import collections
import csv
import io
import tempfile
import threading
import time
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from typing import Any

from fastapi.responses import StreamingResponse

from ..errors import ApiError
from ..rbac import Principal
from ..test_reset import register_reset

IN_MEMORY = 8 * 1024 * 1024
A_MINUTE = 10


class Turns:
    """Who has a file written now, and when his last ones began."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.began: dict[str, collections.deque[float]] = {}
        self.busy: set[str] = set()

    def reset(self) -> None:
        with self.lock:
            self.began.clear()
            self.busy.clear()


TURNS = Turns()
register_reset(__name__, ("TURNS",), TURNS.reset)


@contextmanager
def turn(principal: Principal) -> Iterator[None]:
    """While a file is written: one at a time for a person and ten a minute, of all the files that ask for a turn together. Otherwise 429."""
    who, now = principal.user_id or principal.username or "-", time.monotonic()
    with TURNS.lock:
        for k in [k for k, q in TURNS.began.items() if now - q[-1] > 60]:
            del TURNS.began[k]
        last = TURNS.began.setdefault(who, collections.deque(maxlen=A_MINUTE))
        if who in TURNS.busy or (len(last) == A_MINUTE and now - last[0] <= 60):
            if not last:
                del TURNS.began[who]
            raise ApiError(429, "rate_limited", "יותר מדי בקשות. נסו שוב בעוד רגע.", details={"message_en": "Too many requests. Try again shortly.", "retry_after_s": 60})
        last.append(now)
        TURNS.busy.add(who)
    try:
        yield
    finally:
        with TURNS.lock:
            TURNS.busy.discard(who)


def written(rows: Iterable[Iterable[Any]], *, quoting: int = csv.QUOTE_MINIMAL) -> tuple[Any, int]:
    """(the file from its beginning, the rows without the heading). The first row is the heading. The caller makes each cell safe
    (`tickets/text_hygiene.csv_cell`)."""
    out = tempfile.SpooledTemporaryFile(max_size=IN_MEMORY)
    try:
        text = io.TextIOWrapper(out, encoding="utf-8", newline="", write_through=False)
        text.write("\ufeff")
        writer, count = csv.writer(text, quoting=quoting, lineterminator="\r\n"), -1
        for row in rows:
            writer.writerow(row)
            count += 1
        text.flush()
        text.detach()
        out.seek(0)
    except BaseException:
        out.close()
        raise
    return out, max(count, 0)


def _parts(f: Any) -> Iterator[bytes]:
    with f:
        while part := f.read(256 * 1024):
            yield part


def answer(f: Any, rows: int, name: str, headers: dict[str, str] | None = None) -> StreamingResponse:
    return StreamingResponse(_parts(f), media_type="text/csv; charset=utf-8",
                             headers={"Cache-Control": "private, no-store", **(headers or {}), "Content-Disposition": f'attachment; filename="{name}"', "X-Export-Rows": str(rows)})
