"""Electricity bill PDF (CR-023 P3): `render_bill_pdf(snapshot) -> bytes`.

The bill is a consumption bill and payment demand (not a tax invoice). The renderer is a pure function of the frozen
bill snapshot: it never reads the database, the clock, settings or the network, and never recomputes an amount.

The render runs in a child process (`python -m smplwise.services.bill_pdf_engine`) with a wall-clock timeout, CPU,
address-space and file-size limits, a scrubbed environment and its own process group, so a hostile bill or a library
fault can neither hang nor exhaust the add-on. Limits (all overridable through the environment, see `_limits`):
timeout 20 s, 1.5 GiB address space, 40 pages, 10 MB of PDF. Engine: WeasyPrint, with fpdf2 as the fallback when the
WeasyPrint stack cannot load on the target (SW_BILL_PDF_ENGINE = auto | weasyprint | fpdf2).

Owner decision (round 4): in `auto`, a WeasyPrint render that exceeds 5 s (SW_BILL_PDF_FALLBACK_S, 1-60) is stopped and the
bill is rendered again with the simple engine (fpdf2). Which engine is active is never silent: `self_check()` runs once at
start-up (main.create_app, background thread), logs the result and `engine_status()` exposes it (billing settings and every
bill's `pdf` field), together with the engine of the last render and the number of slow fallbacks.
"""
from __future__ import annotations

import base64
import json
import logging
import math
import os
import re
import signal
import subprocess
import sys
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Mapping

from .bill_pdf_logo import LogoError, sanitize_logo
from .bill_pdf_words import HE
from .child_env import minimal_env
from .bill_pdf_model import NUMBER_RE, BillSnapshot, BillSnapshotError
from ..test_reset import register_reset

log = logging.getLogger("smplwise.bill_pdf")

__all__ = ["render_bill_pdf", "bill_pdf_filename", "BillPdfError", "BillSnapshotError", "LogoError", "sanitize_logo", "self_check", "engine_status"]

_PACKAGE_PARENT = str(Path(__file__).resolve().parent.parent.parent)
_STDERR_KEEP = 2000
SELF_CHECK_TIMEOUT_S = 60

_STATUS_LOCK = threading.Lock()
# What the add-on really renders with (never a silent fallback): filled by self_check() and by every render.
_STATUS: dict[str, Any] = {"configured": None, "active": None, "checked": False, "checked_at": None, "detail": "",
                           "check_seconds": None, "last_render_engine": None, "last_render_at": None, "slow_fallbacks": 0,
                           "crash_fallbacks": 0, "fallback_after_s": None}


class BillPdfError(Exception):
    """Rendering failed. `code` is stable for the API: pdf_render_failed (retryable, 503), pdf_timeout (retryable),
    pdf_page_limit and pdf_too_large (not retryable: the bill is beyond the limits)."""

    def __init__(self, code: str, retryable: bool = True):
        super().__init__(code)
        self.code = code
        self.retryable = retryable


@dataclass(frozen=True)
class _Limits:
    timeout_s: float
    memory_bytes: int
    max_pages: int
    max_pdf_bytes: int
    engine: str


def _env_number(name: str, default: float, low: float, high: float) -> float:
    """An operator's number from the environment, clamped to [low, high]. Re-review L4 (MONTHLY-REPORT-EMAIL-2650): empty, unreadable,
    nan or infinite falls back to `default` (nan passed the clamp, and `int(nan)` failed the render)."""
    try:
        v = float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default
    if not math.isfinite(v):
        return default
    return min(max(v, low), high)


def _limits(timeout_s: float | None, engine: str | None) -> _Limits:
    chosen = (engine or os.environ.get("SW_BILL_PDF_ENGINE") or "auto").lower()
    if chosen not in ("auto", "weasyprint", "fpdf2"):
        chosen = "auto"
    return _Limits(
        timeout_s=timeout_s if timeout_s else _env_number("SW_BILL_PDF_TIMEOUT_S", 20, 1, 120),
        memory_bytes=int(_env_number("SW_BILL_PDF_MEMORY_MB", 1536, 256, 8192)) * 1024 * 1024,
        max_pages=int(_env_number("SW_BILL_PDF_MAX_PAGES", 40, 1, 200)),
        max_pdf_bytes=10 * 1024 * 1024,
        engine=chosen)


def bill_pdf_filename(number: str | None) -> str:
    """ASCII-only download name built from the bill number, never from user text: bill-2026-12-0001.pdf.
    A running suffix "/2" becomes "_2" (2026-12-0001/2-2 -> bill-2026-12-0001_2-2.pdf); no number (a draft) -> bill-draft.pdf."""
    if number and NUMBER_RE.fullmatch(number):
        return f"bill-{number.replace('/', '_')}.pdf"
    return "bill-draft.pdf"


def _child_extra() -> dict[str, str]:
    """What the render child needs on top of services/child_env.minimal_env() (no token, no proxy, nothing of the add-on's
    configuration): the package path, a writable HOME/cache for fontconfig, and the library/font search paths when set."""
    extra = {"PYTHONPATH": _PACKAGE_PARENT, "HOME": "/tmp", "XDG_CACHE_HOME": "/tmp", "PYTHONUNBUFFERED": "1", "PYTHONDONTWRITEBYTECODE": "1"}
    for keep in ("LD_LIBRARY_PATH", "FONTCONFIG_PATH", "FONTCONFIG_FILE"):
        if os.environ.get(keep):
            extra[keep] = os.environ[keep]
    return extra


# test-only: no product caller; used by tests/test_bill_pdf.py. Kept (owner decision O10 a, CR-BE-DEAD-CODE-2442).
def _child_env() -> dict[str, str]:
    """The scrubbed environment of the render child (what the Popen calls below pass as env=minimal_env(_child_extra()))."""
    return minimal_env(_child_extra())


def render_bill_pdf(snapshot: Mapping[str, Any], *, logo: bytes | None = None, watermark: str | None = None,
                    timeout_s: float | None = None, engine: str | None = None, lang: str = HE) -> bytes:
    """Render one bill to PDF bytes (the contract of ELECTRICITY_BILL_SNAPSHOT.md section 5).

    snapshot: the frozen bill snapshot v1 as parsed JSON. logo: the logo bytes (PNG or JPEG); they are decoded and
    re-encoded here, and a logo that fails the checks is dropped (the bill still renders: the logo is decoration).
    watermark: None | "draft" | "void" | "copy" (a draft snapshot is always marked "draft").
    lang: "he" is the bill; "en" its translation (BILL-PDF-ENGLISH-2810: the same sealed numbers, and a line that the Hebrew bill counts).
    Raises BillSnapshotError for a malformed snapshot (a caller bug) and BillPdfError for render failures."""
    BillSnapshot.from_billing_snapshot(snapshot, watermark=watermark, lang=lang)  # validate in the caller's process first
    limits = _limits(timeout_s, engine)
    logo_png: bytes | None = None
    if logo:
        try:
            logo_png = sanitize_logo(logo)
        except LogoError as exc:
            log.warning("bill logo dropped: %s", exc)
    job = {"snapshot": snapshot, "logo": base64.b64encode(logo_png).decode("ascii") if logo_png else None,
           "watermark": watermark, "lang": lang, "max_pages": limits.max_pages, "engine": limits.engine,
           "memory_bytes": limits.memory_bytes, "cpu_seconds": int(limits.timeout_s) + 5,
           "fsize_bytes": limits.max_pdf_bytes + 1_000_000}
    fallback_s = _env_number("SW_BILL_PDF_FALLBACK_S", 5, 1, 60)
    if limits.engine == "auto":
        slow_budget = fallback_s < limits.timeout_s
        try:
            out, used = _run_child(job, fallback_s if slow_budget else limits.timeout_s)
        except BillPdfError as exc:
            if exc.code == "pdf_timeout" and slow_budget:
                # owner round 4: WeasyPrint over 5 s on the target -> the simple engine, automatically
                log.warning("bill pdf: WeasyPrint exceeded %.0f s; rendering again with the simple engine (fpdf2)", fallback_s)
                counter = "slow_fallbacks"
            elif exc.code == "pdf_render_failed":
                # EL8: the WeasyPrint child died without a PDF (a native crash in Pango/cairo, out of memory). A Python
                # error is already handled inside the child; this covers the process itself. Pages/size limits never retry.
                log.warning("bill pdf: the WeasyPrint render process failed; rendering again with the simple engine (fpdf2)")
                counter = "crash_fallbacks"
            else:
                raise
            with _STATUS_LOCK:
                _STATUS[counter] += 1
            out, used = _run_child({**job, "engine": "fpdf2"}, limits.timeout_s)
    else:
        out, used = _run_child(job, limits.timeout_s)
    if len(out) > limits.max_pdf_bytes:
        raise BillPdfError("pdf_too_large", retryable=False)
    with _STATUS_LOCK:
        _STATUS["last_render_engine"] = used
        _STATUS["last_render_at"] = time.time()
    return out


def _run_child(job: Mapping[str, Any], timeout_s: float) -> tuple[bytes, str | None]:
    """One render process: (pdf bytes, the engine it used)."""
    payload = json.dumps(job, default=str).encode("utf-8")
    kwargs: dict[str, Any] = {"stdin": subprocess.PIPE, "stdout": subprocess.PIPE, "stderr": subprocess.PIPE, "cwd": _PACKAGE_PARENT}
    if os.name == "posix":
        kwargs["start_new_session"] = True  # own process group: only this child tree is ever signalled
    cmd = [sys.executable, "-s", "-m", "smplwise.services.bill_pdf_engine"]
    try:
        proc = subprocess.Popen(cmd, env=minimal_env(_child_extra()), **kwargs)
    except OSError as exc:
        log.error("bill pdf: cannot start the render process: %s", exc)
        raise BillPdfError("pdf_render_failed") from exc
    try:
        out, err = proc.communicate(payload, timeout=timeout_s)
    except subprocess.TimeoutExpired:
        _kill_group(proc)
        proc.communicate()
        log.error("bill pdf: render timed out after %.1f s", timeout_s)
        raise BillPdfError("pdf_timeout") from None
    finally:
        if proc.poll() is None:  # defensive: never leave the child behind
            _kill_group(proc)
    tail = err.decode("utf-8", "replace")[-_STDERR_KEEP:].strip()
    if proc.returncode == 3:
        code = "pdf_too_large" if "pdf_too_large" in tail else "pdf_page_limit"
        raise BillPdfError(code, retryable=False)
    if proc.returncode != 0 or not out.startswith(b"%PDF-"):
        log.error("bill pdf: render failed (exit %s): %s", proc.returncode, tail[-400:])
        raise BillPdfError("pdf_render_failed")
    m = re.search(r"engine=(weasyprint|fpdf2)", tail)
    return out, (m.group(1) if m else None)


def run_report_child(job: Mapping[str, Any], timeout_s: float, *, module: str, what: str, error: Callable[[str], Exception],
                     logger: logging.Logger) -> tuple[bytes, str | None]:
    """CR-PDF-CHILD (review 04:F11): the launch the report PDFs share (services/building_report_pdf.py, services/temperature_pdf.py
    were copies): one render child `python -s -m <module>` with the bill child's process model - the scrubbed environment, its own
    process group, the JSON job on stdin, the timeout, the kill of the whole group. Returns (pdf bytes, the engine it used).
    Raises `error(code)`: `pdf_unavailable` (cannot start, or the child failed), `pdf_timeout`, `pdf_page_limit`, `pdf_too_large`.
    `what` names the report in the log lines ("temperature pdf")."""
    payload = json.dumps(job, default=str).encode("utf-8")
    kwargs: dict[str, Any] = {"stdin": subprocess.PIPE, "stdout": subprocess.PIPE, "stderr": subprocess.PIPE, "cwd": _PACKAGE_PARENT}
    if os.name == "posix":
        kwargs["start_new_session"] = True
    try:
        proc = subprocess.Popen([sys.executable, "-s", "-m", module], env=minimal_env(_child_extra()), **kwargs)
    except OSError as exc:
        logger.error("%s: cannot start the render process: %s", what, exc)
        raise error("pdf_unavailable") from exc
    try:
        out, err = proc.communicate(payload, timeout=timeout_s)
    except subprocess.TimeoutExpired:
        _kill_group(proc)
        proc.communicate()
        raise error("pdf_timeout") from None
    finally:
        if proc.poll() is None:
            _kill_group(proc)
    tail = err.decode("utf-8", "replace")[-_STDERR_KEEP:].strip()
    if proc.returncode == 3:
        raise error("pdf_too_large" if "pdf_too_large" in tail else "pdf_page_limit")
    if proc.returncode != 0 or not out.startswith(b"%PDF-"):
        logger.error("%s: render failed (exit %s): %s", what, proc.returncode, tail[-400:])
        raise error("pdf_unavailable")
    m = re.search(r"engine=(weasyprint|fpdf2)", tail)
    return out, (m.group(1) if m else None)


def _self_check_child(engine: str, timeout_s: float) -> tuple[str | None, str]:
    """One self-check child: (the engine that rendered or None, the reason/detail text)."""
    try:
        kwargs: dict[str, Any] = {"stdin": subprocess.PIPE, "stdout": subprocess.PIPE, "stderr": subprocess.PIPE, "cwd": _PACKAGE_PARENT}
        if os.name == "posix":
            kwargs["start_new_session"] = True
        proc = subprocess.Popen([sys.executable, "-s", "-m", "smplwise.services.bill_pdf_engine"], env=minimal_env(_child_extra()), **kwargs)
        try:
            out, err = proc.communicate(json.dumps({"selfcheck": True, "engine": engine}).encode("utf-8"), timeout=timeout_s)
        except subprocess.TimeoutExpired:
            _kill_group(proc)
            proc.communicate()
            out, err = b"", b"self-check timed out"
        finally:
            if proc.poll() is None:
                _kill_group(proc)
    except OSError as exc:
        return None, f"cannot start the render process: {type(exc).__name__}"
    text = (out + b"\n" + err).decode("utf-8", "replace")
    m = re.search(r"engine=(weasyprint|fpdf2)", text)
    active = m.group(1) if m else None
    r = re.search(r"reason=([^\n]{0,160})", text)
    return active, (r.group(1).strip() if r else ("" if active else text.strip()[-160:]))


def self_check(timeout_s: float = SELF_CHECK_TIMEOUT_S) -> dict[str, Any]:
    """Which engine this installation really renders with: a tiny render in the isolated child (WeasyPrint first unless
    SW_BILL_PDF_ENGINE says otherwise, fpdf2 when WeasyPrint cannot load). Logged once; never raises."""
    configured = _limits(None, None).engine
    started = time.perf_counter()
    active, detail = _self_check_child(configured, timeout_s)
    if active is None and configured == "auto":
        # EL8: the WeasyPrint check died without an answer (a native crash takes the whole child, so the child's own
        # fallback never runs): ask for the simple engine alone, as a render would (render_bill_pdf crash fallback)
        crashed = detail
        active, detail = _self_check_child("fpdf2", timeout_s)
        detail = f"weasyprint self-check crashed: {crashed[-120:]}" + (f"; {detail}" if detail else "")
    seconds = round(time.perf_counter() - started, 2)
    with _STATUS_LOCK:
        _STATUS.update(configured=configured, active=active, checked=True, checked_at=time.time(), detail=detail,
                       check_seconds=seconds, fallback_after_s=_env_number("SW_BILL_PDF_FALLBACK_S", 5, 1, 60))
        snap = dict(_STATUS)
    if active == "weasyprint":
        log.info("bill pdf engine: WeasyPrint (self-check %.2f s)", seconds)
    elif active == "fpdf2":
        log.warning("bill pdf engine: the SIMPLE engine fpdf2 is active (configured %s; %s)", configured, detail or "WeasyPrint not loadable")
    else:
        log.error("bill pdf engine: NO PDF engine works on this installation (%s)", detail or "unknown")
    return snap


def engine_status() -> dict[str, Any]:
    """The PDF engine state for the API: configured / active engine, whether the self-check ran, the last render."""
    with _STATUS_LOCK:
        s = dict(_STATUS)
    if s["configured"] is None:
        s["configured"] = _limits(None, None).engine
    if s["fallback_after_s"] is None:
        s["fallback_after_s"] = _env_number("SW_BILL_PDF_FALLBACK_S", 5, 1, 60)
    return s


def _kill_group(proc: subprocess.Popen) -> None:
    try:
        if os.name == "posix":
            os.killpg(proc.pid, signal.SIGKILL)  # the group created for this child (its pid is its pgid)
        else:
            proc.kill()
    except (ProcessLookupError, PermissionError):
        pass


def _reset_for_tests() -> None:
    """Test seam: puts the module-level tables back to what a freshly started process has (smplwise.test_reset; product code never calls it)."""
    with _STATUS_LOCK:
        _STATUS.clear()
        _STATUS.update(configured=None, active=None, checked=False, checked_at=None, detail="", check_seconds=None, last_render_engine=None,
                       last_render_at=None, slow_fallbacks=0, crash_fallbacks=0, fallback_after_s=None)


register_reset(__name__, ("_STATUS",), _reset_for_tests)  # SINGLETONS-REST-2480: module-level tables (tests/test_singletons_registered.py)
