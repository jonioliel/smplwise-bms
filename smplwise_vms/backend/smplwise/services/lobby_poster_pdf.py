"""TENANTS-LOBBY-QR-2750: the lobby poster PDF in an isolated render child (services/lobby_poster_engine.py) with the process model and
limits of the other report PDFs (services/bill_pdf.run_report_child: scrubbed environment, own process group, timeout, memory / page / size
caps) - the shape of services/recording_certificate_pdf.py: fpdf2 only (one fixed page, drawn the same way on every installation).

`render(model)` returns the PDF bytes of a poster model (services/tenants/lobby_poster.model) or raises PdfError(code): `pdf_unavailable`,
`pdf_timeout`, `pdf_page_limit`, `pdf_too_large`, and `pdf_busy` - one poster is rendered at a time, the next waits RENDER_WAIT_S at
most (a manager pressing the key again never starts a second child, and a request never holds a worker thread for long: review L1-2;
the route's per-manager window is services/tenants/lobby_poster.take_pdf). Tests may replace the renderer with `set_renderer`; the real-render
test calls the engine itself."""
from __future__ import annotations

import logging
import threading
from typing import Any, Callable

from .bill_pdf import _limits, run_report_child
from ..test_reset import register_reset

log = logging.getLogger("smplwise.lobby_poster.pdf")
RENDER_TIMEOUT_S = 45.0  # one page, but Hebrew shaping in a cold child on a loaded box takes a while
RENDER_WAIT_S = 1.0  # review L1-2: a busy renderer answers `pdf_busy` at once rather than holding a worker thread
_LOCK = threading.Lock()


class PdfError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


_RENDERER: Callable[[dict[str, Any]], bytes] | None = None


# test-only: the render seam (tests/test_tenants_lobby_poster_2750.py) - product code never calls it
def set_renderer(fn: Callable[[dict[str, Any]], bytes] | None) -> None:
    global _RENDERER
    _RENDERER = fn


def render(model: dict[str, Any]) -> bytes:
    if _RENDERER is not None:
        return _RENDERER(model)
    limits = _limits(None, "fpdf2")
    timeout = max(limits.timeout_s, RENDER_TIMEOUT_S)
    job = {"model": model, "engine": "fpdf2", "max_pages": 1, "memory_bytes": limits.memory_bytes, "cpu_seconds": int(timeout) + 5,
           "fsize_bytes": limits.max_pdf_bytes + 1_000_000}
    if not _LOCK.acquire(timeout=RENDER_WAIT_S):
        raise PdfError("pdf_busy")
    try:
        out, _used = run_report_child(job, timeout, module="smplwise.services.lobby_poster_engine", what="lobby poster pdf", error=PdfError,
                                      logger=log)
    finally:
        _LOCK.release()
    if len(out) > limits.max_pdf_bytes:
        raise PdfError("pdf_too_large")
    return out


def _reset_for_tests() -> None:
    """Test seam: no renderer replaced (smplwise.test_reset; product code never calls it)."""
    global _RENDERER
    _RENDERER = None


register_reset(__name__, ("_RENDERER",), _reset_for_tests)  # module-level state (tests/test_singletons_registered.py)
