"""VIEWING-REPORT-2640: the camera viewing report PDF in an isolated render child (services/viewing_report_engine.py), with the bill PDF's
process model and limits (scrubbed environment, own process group, timeout, memory / page / size caps; services/bill_pdf.py) - the same
shape as services/building_report_pdf.py.

`render(model)` returns PDF bytes or raises PdfError(code): `pdf_unavailable`, `pdf_timeout`, `pdf_page_limit`, `pdf_too_large`. Tests may
replace the renderer with `set_renderer`; the real-render test drives the child itself."""
from __future__ import annotations

import logging
from typing import Any, Callable

from . import viewing_report_doc as doc
from .bill_pdf import _limits, run_report_child
from ..test_reset import register_reset

log = logging.getLogger("smplwise.viewing_report.pdf")
MAX_PAGES = 40


class PdfError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


_RENDERER: Callable[[dict[str, Any]], bytes] | None = None
LAST_ENGINE: dict[str, str | None] = {"engine": None}


# test-only: test seam / test double - product code never calls it; the name is read only by tests/test_viewing_report_2640.py.
def set_renderer(fn: Callable[[dict[str, Any]], bytes] | None) -> None:
    global _RENDERER
    _RENDERER = fn


def render(model: dict[str, Any], engine: str | None = None) -> bytes:
    if _RENDERER is not None:
        return _RENDERER(model)
    limits = _limits(None, engine)
    job = {"html": doc.html_of(model), "model": model, "engine": limits.engine, "max_pages": MAX_PAGES, "memory_bytes": limits.memory_bytes,
           "cpu_seconds": int(limits.timeout_s) + 5, "fsize_bytes": limits.max_pdf_bytes + 1_000_000}
    out, used = run_report_child(job, limits.timeout_s, module="smplwise.services.viewing_report_engine", what="viewing report pdf", error=PdfError,
                                 logger=log)
    LAST_ENGINE["engine"] = used
    if len(out) > limits.max_pdf_bytes:
        raise PdfError("pdf_too_large")
    return out


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    global _RENDERER
    _RENDERER = None
    LAST_ENGINE.clear()
    LAST_ENGINE.update({"engine": None})


register_reset(__name__, ("LAST_ENGINE", "_RENDERER"), _reset_for_tests)  # module-level state (tests/test_singletons_registered.py)
