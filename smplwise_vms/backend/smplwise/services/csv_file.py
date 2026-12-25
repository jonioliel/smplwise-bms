"""EXPORTS-CUT-SILENT-2820: a CSV file of any length, written row by row.

A file has every row of its filter, so nobody knows beforehand how long it is. The rows are written to a spooled file inside the request (the
database connection ends with it): up to 8 MB in memory, the rest on the disk. The number of rows is known before the first byte leaves, so it
is logged and answered with the file."""
from __future__ import annotations

import csv
import io
import tempfile
from collections.abc import Iterable, Iterator
from typing import Any

from fastapi.responses import StreamingResponse

IN_MEMORY = 8 * 1024 * 1024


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
