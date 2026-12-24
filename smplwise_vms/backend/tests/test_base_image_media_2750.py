"""BASE-IMAGE-ALPINE324-2750: the media and PDF tools of the add-on image, driven through the product's own calls.

The base image moves from CPython 3.12 / Alpine 3.22 (ffmpeg 6.1.2, poppler 25.04) to CPython 3.14 / Alpine 3.24 (ffmpeg 8.1.4,
poppler 25.12; openssl 3.5 on both). These tests run the code paths that call those tools: an H.265 key frame to a JPEG
(`provision_playback.to_jpeg`, the snapshot path - H.265 is what most Hikvision / Provision streams carry), a PDF page count and a
page raster (`plan_render`: the floor-plan upload, pdfinfo + pdftoppm), and the TLS library Python is linked with.

A missing tool skips on a workstation. Inside the image (`SW_REQUIRE_MEDIA_TOOLS=1`, the runner step in
docs/changes/BASE-IMAGE-ALPINE324-2750.md) a missing tool FAILS, and the last test checks that the image really carries the updated
packages (the versions of FLOORS or newer).
"""
from __future__ import annotations

import datetime as dt
import io
import os
import re
import shutil
import sqlite3
import ssl
import subprocess
import sys
from pathlib import Path

import pytest

from smplwise.services import plan_render
from smplwise.services.recorders import provision_playback as pp

REQUIRE = os.environ.get("SW_REQUIRE_MEDIA_TOOLS") == "1"
# what the add-on image must carry after this row (Alpine 3.24 on 19.12.2026: ffmpeg 8.1.4, poppler-utils 25.12.0, libssl3 3.5.10)
FLOORS = {"python": (3, 14), "alpine": (3, 24), "ffmpeg": (8, 1), "poppler": (25, 12), "openssl": (3, 5)}


def tool(name: str) -> str:
    path = shutil.which(name)
    if path is None:
        msg = f"{name} is not installed"
        if REQUIRE:
            pytest.fail(msg + " (SW_REQUIRE_MEDIA_TOOLS=1: the add-on image must have it)")
        pytest.skip(msg)
    return path


def run(cmd: list[str], timeout: int = 120) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def version(text: str, pattern: str) -> tuple[int, int] | None:
    m = re.search(pattern, text, re.M)
    return (int(m.group(1)), int(m.group(2))) if m else None


def test_an_h265_key_frame_decodes_to_a_jpeg(tmp_path):
    """A Main-profile H.265 key frame (made by the local ffmpeg, not taken from a camera) through the snapshot decoder."""
    from PIL import Image

    ff = tool("ffmpeg")
    if "libx265" not in run([ff, "-hide_banner", "-encoders"]).stdout:
        msg = "this ffmpeg has no libx265 encoder to make the test frame"
        if REQUIRE:
            pytest.fail(msg + " (Alpine's ffmpeg is built --enable-libx265)")
        pytest.skip(msg)
    raw = tmp_path / "k.h265"
    made = run([ff, "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=1", "-frames:v", "1",
                "-pix_fmt", "yuv420p", "-c:v", "libx265", "-x265-params", "log-level=error", "-f", "hevc", str(raw)])
    assert made.returncode == 0 and raw.stat().st_size > 0, made.stderr[-400:]
    snap = pp.SnapshotAt(data=raw.read_bytes(), content_type="image/h265", codec="h265",
                         requested_at=dt.datetime(2026, 12, 19, tzinfo=dt.timezone.utc))
    jpeg = pp.to_jpeg(snap, width=160)
    assert jpeg.startswith(b"\xff\xd8")
    with Image.open(io.BytesIO(jpeg)) as im:
        assert im.format == "JPEG" and im.size == (160, 120), "scale=160:-2 of a 320x240 frame"


def test_a_pdf_plan_is_counted_and_rasterized(tmp_path):
    """The floor-plan path: pdfinfo counts the pages, pdftoppm renders one with its longest edge at the requested size."""
    from PIL import Image

    tool("pdfinfo")
    tool("pdftoppm")
    fpdf = pytest.importorskip("fpdf", reason="fpdf2 (a requirement of the image) makes the test PDF")
    pdf = fpdf.FPDF()   # A4 portrait: the longest edge is the height
    for n in (1, 2):
        pdf.add_page()
        pdf.set_font("helvetica", size=24)
        pdf.cell(text=f"Plan page {n}")
    src = tmp_path / "plan.pdf"
    pdf.output(str(src))
    assert plan_render.pdf_page_count(src) == 2
    out = tmp_path / "page2.png"
    plan_render.render_pdf_page(src, 2, out, 400, 60)
    with Image.open(out) as im:
        assert im.format == "PNG" and max(im.size) == 400 and im.size[0] < im.size[1], im.size


def test_python_links_openssl_3_with_tls_1_3():
    assert ssl.OPENSSL_VERSION_INFO[0] >= 3 and ssl.HAS_TLSv1_3, ssl.OPENSSL_VERSION


@pytest.mark.skipif(not REQUIRE, reason="inside the add-on image only (SW_REQUIRE_MEDIA_TOOLS=1)")
def test_the_image_carries_the_updated_packages():
    rel = Path("/etc/alpine-release")
    pdftoppm = run([tool("pdftoppm"), "-v"])
    got = {
        "python": sys.version_info[:2],
        "alpine": version(rel.read_text(encoding="utf-8") if rel.exists() else "", r"^(\d+)\.(\d+)"),
        "ffmpeg": version(run([tool("ffmpeg"), "-hide_banner", "-version"]).stdout, r"^ffmpeg version n?(\d+)\.(\d+)"),
        "poppler": version(pdftoppm.stdout + pdftoppm.stderr, r"pdftoppm version (\d+)\.(\d+)"),
        "openssl": ssl.OPENSSL_VERSION_INFO[:2],
    }
    print(f"image versions: {got} (sqlite {sqlite3.sqlite_version}, {ssl.OPENSSL_VERSION})")
    low = {k: {"found": got[k], "floor": floor} for k, floor in FLOORS.items() if got[k] is None or got[k] < floor}
    assert not low, low
