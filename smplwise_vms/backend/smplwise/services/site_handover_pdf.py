"""SITE-HANDOVER-2640: the site handover report PDF in an isolated render child (services/site_handover_engine.py), with the process
model and limits of the other report PDFs (services/bill_pdf.run_report_child: scrubbed environment, own process group, timeout,
memory / page / size caps) - the same shape as services/building_report_pdf.py.

`render(model, pictures)` returns PDF bytes or raises PdfError(code): `pdf_unavailable`, `pdf_timeout`, `pdf_page_limit`,
`pdf_too_large`. `pictures` maps a snapshot reference of the model (`snapshot.ref`) to its re-encoded JPEG (services/site_handover.reencode);
the child resolves only those references. Tests may replace the renderer with `set_renderer`; the real-render test drives the child."""
from __future__ import annotations

import base64
import logging
from typing import Any, Callable

from . import site_handover as rep
from .bill_pdf import _limits, run_report_child
from ..test_reset import register_reset

log = logging.getLogger("smplwise.handover.pdf")
MAX_PAGES = 80           # 256 cameras at about five a page, and the other sections
MIN_TIMEOUT_S = 45.0     # pictures make this report slower than the text-only reports (SW_BILL_PDF_TIMEOUT_S raises it further)


class PdfError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


_RENDERER: Callable[[dict[str, Any], dict[str, bytes]], bytes] | None = None
LAST_ENGINE: dict[str, str | None] = {"engine": None}


# test-only: test seam / test double - product code never calls it; the name is read only by tests (tests/test_site_handover_2640.py).
def set_renderer(fn: Callable[[dict[str, Any], dict[str, bytes]], bytes] | None) -> None:
    global _RENDERER
    _RENDERER = fn


def render(model: dict[str, Any], pictures: dict[str, bytes], engine: str | None = None) -> bytes:
    if _RENDERER is not None:
        return _RENDERER(model, pictures)
    limits = _limits(None, engine)
    timeout_s = max(limits.timeout_s, MIN_TIMEOUT_S)
    job = {"html": rep.html_of(model), "model": model, "pictures": {k: base64.b64encode(v).decode("ascii") for k, v in pictures.items()},
           "engine": limits.engine, "max_pages": MAX_PAGES, "memory_bytes": limits.memory_bytes, "cpu_seconds": int(timeout_s) + 5,
           "fsize_bytes": limits.max_pdf_bytes + 1_000_000}
    out, used = run_report_child(job, timeout_s, module="smplwise.services.site_handover_engine", what="handover report pdf", error=PdfError, logger=log)
    LAST_ENGINE["engine"] = used
    if len(out) > limits.max_pdf_bytes:
        raise PdfError("pdf_too_large")
    return out


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    LAST_ENGINE.clear()
    LAST_ENGINE.update({"engine": None})


register_reset(__name__, ("LAST_ENGINE",), _reset_for_tests)  # CR-SINGLETON-RESETS-2460: module-level tables (tests/test_singletons_registered.py)
