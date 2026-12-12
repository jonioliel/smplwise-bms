"""RECORDING-CERT-2650: the recording certificate's PDF in an isolated render child (services/recording_certificate_engine.py) with the bill
PDF's process model and limits (scrubbed environment, own process group, timeout, memory / page / size caps; services/bill_pdf.run_report_child),
the shape of services/building_report_pdf.py.

One engine on purpose: fpdf2 (a fixed certificate layout drawn the same way on every installation, and the engine the development PC can render
and read back in its tests). `render(model)` returns PDF bytes or raises PdfError(code): `pdf_unavailable`, `pdf_timeout`, `pdf_page_limit`,
`pdf_too_large`. Tests may replace the renderer with `set_renderer`; the real-render tests call the engine itself."""
from __future__ import annotations

import logging
from typing import Any, Callable

from .bill_pdf import _limits, run_report_child
from ..test_reset import register_reset

log = logging.getLogger("smplwise.recording_certificate.pdf")
MAX_PAGES = 120  # a site of 64 cameras: the summary, the recorders, the cameras and a detail block per camera


class PdfError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


_RENDERER: Callable[[dict[str, Any]], bytes] | None = None
LAST_ENGINE: dict[str, str | None] = {"engine": None}


# test-only: the render seam (tests/test_recording_certificate_2650.py) - product code never calls it
def set_renderer(fn: Callable[[dict[str, Any]], bytes] | None) -> None:
    global _RENDERER
    _RENDERER = fn


def render(model: dict[str, Any]) -> bytes:
    if _RENDERER is not None:
        LAST_ENGINE["engine"] = "test"
        return _RENDERER(model)
    limits = _limits(None, "fpdf2")
    timeout = max(limits.timeout_s, 90.0)  # Hebrew shaping of a long camera list in two passes takes longer than a bill
    job = {"model": model, "engine": "fpdf2", "max_pages": MAX_PAGES, "memory_bytes": limits.memory_bytes, "cpu_seconds": int(timeout) + 5,
           "fsize_bytes": limits.max_pdf_bytes + 1_000_000}
    out, used = run_report_child(job, timeout, module="smplwise.services.recording_certificate_engine", what="recording certificate pdf",
                                 error=PdfError, logger=log)
    LAST_ENGINE["engine"] = used
    if len(out) > limits.max_pdf_bytes:
        raise PdfError("pdf_too_large")
    return out


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    LAST_ENGINE.clear()
    LAST_ENGINE.update({"engine": None})


register_reset(__name__, ("LAST_ENGINE",), _reset_for_tests)  # tests/test_singletons_registered.py
