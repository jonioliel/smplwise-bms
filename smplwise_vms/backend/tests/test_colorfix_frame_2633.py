"""COLORFIX-FRAME-2633 - the colour fix never costs a picture (docs/changes/COLORFIX-FRAME-2633.md).

NMC 2026-12-12: with the colour fix on, every nvr-2 sub stream lost the picture after each keyframe (49 of 50 per GOP) and a
hardware decoder painted dark-green tiles. ffmpeg's `h264_metadata` / `hevc_metadata` parse every unit of an access unit and drop
the whole packet when one unit cannot be read; a plain copy passes it. The fix puts `filter_units` (slices and parameter sets
only) in front of the metadata filter, in the go2rtc source and in the export's remux alike.

Two layers:
- the generated chain and source (no ffmpeg);
- the real ffmpeg on a synthetic clip (testsrc, never a recorder's video) with a unit the metadata filter cannot read placed
  after every keyframe: the old bare filter loses those pictures, the chain keeps every one and still rewrites the description.
"""
from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from smplwise.services import go2rtc as g2
from smplwise.services import video_vui
from smplwise.services.recorders import vendor_io

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import HOST, PASSWORD, USER, settings_for  # noqa: E402

URL = f"rtsp://{USER}:{PASSWORD}@{HOST}:554/chID=26&streamType=sub1"
VUI = "colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
META = {"h264": "h264_metadata", "h265": "hevc_metadata"}
# what each codec's decoder and the metadata filter need: coded slices and parameter sets
NEEDED = {"h264": {1, 2, 3, 4, 5, 7, 8}, "h265": set(range(0, 35))}
UNIT_TYPES = {"h264": range(0, 32), "h265": range(0, 64)}


# ------------------------------------------------------------------------------------------------ the chain (no ffmpeg)


def _kept(guards: list[str], codec: str) -> set[int]:
    """The unit types a list of `filter_units=pass_types=..` / `filter_units=remove_types=..` filters lets through (ffmpeg's
    documented meaning: a list of numbers and `a-b` ranges separated by `|`)."""
    kept = set(UNIT_TYPES[codec])
    for g in guards:
        m = re.fullmatch(r"filter_units=(pass|remove)_types=([0-9|-]+)", g)
        assert m, g
        listed: set[int] = set()
        for part in m.group(2).split("|"):
            lo, _, hi = part.partition("-")
            listed |= set(range(int(lo), int(hi or lo) + 1))
        kept = kept & listed if m.group(1) == "pass" else kept - listed
    return kept


@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_metadata_filter_runs_behind_a_unit_guard(codec):
    chain = vendor_io.color_fix_chain(codec)
    assert chain is not None
    *guards, meta = chain.split(",")
    assert meta == f"{META[codec]}={VUI}", "the rewrite itself is unchanged and runs last"
    assert guards, "the metadata filter is never the first filter: it drops a packet holding a unit it cannot read"
    assert _kept(guards, codec) == NEEDED[codec], "slices and parameter sets pass; SEI, delimiters, filler and private units do not"
    assert vendor_io.color_fix_filter_name(codec) == META[codec]


@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_chain_is_safe_inside_a_go2rtc_source(codec):
    """go2rtc refuses a source with whitespace, splits its options on `#` and `=`; the add-on's own comparison percent-decodes them.
    `|` (filter_units' list separator) is avoided: it has never been through go2rtc's command building."""
    chain = vendor_io.color_fix_chain(codec)
    assert re.fullmatch(r"[A-Za-z0-9_=:,-]+", chain), chain


@pytest.mark.parametrize("codec", [None, "", "MJPEG", "MPEG4", "h266"])
def test_an_unknown_codec_gets_no_chain(codec):
    assert vendor_io.color_fix_chain(codec) is None and vendor_io.color_fix_filter_name(codec) is None
    assert vendor_io.color_fix_params(codec) == [] and vendor_io.color_fix_ffmpeg_args(codec) == []


def test_the_go2rtc_source_and_the_export_carry_the_same_chain(settings):
    s = settings_for(settings)
    for codec in ("h264", "h265"):
        chain = vendor_io.color_fix_chain(codec)
        src = vendor_io.go2rtc_source(s, URL, codec)
        assert src == f"ffmpeg:{URL}#video=copy#raw=-bsf:v#raw={chain}#backchannel=0"
        assert vendor_io.color_fix_ffmpeg_args(codec) == ["-bsf:v", chain]
    off = vendor_io.go2rtc_source(settings_for(settings, color_fix="off"), URL, "h264")
    assert off == f"ffmpeg:{URL}#video=copy#backchannel=0", "off: no filter at all, as before"
    native = vendor_io.go2rtc_source(settings_for(settings, go2rtc_source="rtsp"), URL, "h264")
    assert "filter_units" not in native and "_metadata" not in native


def test_a_stream_with_the_bare_filter_is_rewritten_once(settings):
    """The upgrade: go2rtc still holds the 2.62 source (the bare metadata filter). It differs from the new one in a visible part,
    so the stream is written (also with viewers) - and the new source then compares as unchanged."""
    new = vendor_io.go2rtc_source(settings_for(settings), URL, "h264")
    old = f"ffmpeg:{URL}#video=copy#raw=-bsf:v#raw=h264_metadata={VUI}#backchannel=0"
    assert g2.compare_source(old, new) == g2.DIFFERENT
    assert g2.compare_source(new, new) == g2.SAME
    hidden = new.replace(f"{USER}:{PASSWORD}@", "")
    assert g2.compare_source(hidden, new) == g2.SAME_IF_HIDDEN, "go2rtc hides the credentials: still the same stream"


# ------------------------------------------------------------------------------------------------ the real ffmpeg, a synthetic clip

FF = shutil.which("ffmpeg")
FRAMES, GOP = 100, 50
# A user-data SEI message that says it holds 40 bytes and ends after 6: a plain copy passes it, the metadata filters refuse the
# whole access unit ("Invalid SEI message: payload_size too large"). H.264: unit type 6; H.265: prefix SEI, unit type 39.
BAD_SEI = {"h264": b"\x00\x00\x00\x01\x06\x05\x28" + b"\x11" * 6, "h265": b"\x00\x00\x00\x01\x4e\x01\x05\x28" + b"\x11" * 6}
MUX = {"h264": "h264", "h265": "hevc"}


def _unit_type(data: bytes, at: int, codec: str) -> int:
    return data[at] & 31 if codec == "h264" else (data[at] >> 1) & 63


def _is_key(t: int, codec: str) -> bool:
    return t == 5 if codec == "h264" else 16 <= t <= 21


def _is_slice(t: int, codec: str) -> bool:
    return t in (1, 5) if codec == "h264" else (t <= 9 or 16 <= t <= 21)


def _units(data: bytes, codec: str) -> list[tuple[int, int]]:
    """(offset of the start code, unit type) of every unit of an Annex B stream - read here, without any decoder or filter."""
    out = []
    for m in re.finditer(b"\x00\x00\x01", data):
        if m.end() < len(data):
            start = m.start() - 1 if m.start() > 0 and data[m.start() - 1] == 0 else m.start()
            out.append((start, _unit_type(data, m.end(), codec)))
    return out


def _gops(data: bytes, codec: str) -> list[int]:
    """Pictures per GOP (these clips have one slice per picture)."""
    out: list[int] = []
    for _, t in _units(data, codec):
        if _is_key(t, codec):
            out.append(1)
        elif _is_slice(t, codec) and out:
            out[-1] += 1
    return out


def _clip(path: Path, codec: str) -> bytes:
    """100 frames, 25 fps, a keyframe every 50, no B-frames, the recorders' colour description (0/0/0) - the NMC sub stream's shape."""
    if codec == "h264":
        enc = ["-c:v", "libx264", "-preset", "ultrafast", "-x264-params", f"keyint={GOP}:min-keyint={GOP}:scenecut=0:bframes=0"]
    else:
        enc = ["-c:v", "libx265", "-preset", "ultrafast", "-x265-params", f"log-level=none:keyint={GOP}:min-keyint={GOP}:scenecut=0:bframes=0:open-gop=0"]
    zero = f"{META[codec]}=colour_primaries=0:transfer_characteristics=0:matrix_coefficients=0"
    r = subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=25", "-frames:v", str(FRAMES), *enc,
                        "-pix_fmt", "yuv420p", "-bsf:v", zero, "-f", MUX[codec], str(path)], capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        pytest.skip(f"this ffmpeg cannot make a {codec} clip: {r.stderr[-200:]}")
    data = path.read_bytes()
    assert _gops(data, codec) == [GOP, GOP], "the synthetic clip itself: two whole GOPs"
    return data


def _with_bad_sei(data: bytes, codec: str) -> bytes:
    """The unreadable unit in front of the picture that follows each keyframe (where ffmpeg's parser files a unit sent after it)."""
    out, last, after_key, placed = bytearray(), 0, False, 0
    for start, t in _units(data, codec):
        if after_key and _is_slice(t, codec) and not _is_key(t, codec):
            out += data[last:start] + BAD_SEI[codec]
            last, placed, after_key = start, placed + 1, False
        elif _is_key(t, codec):
            after_key = True
    assert placed == FRAMES // GOP
    return bytes(out + data[last:])


def _copy(src: Path, dst: Path, codec: str, bsf: str | None) -> subprocess.CompletedProcess:
    args = [FF, "-hide_banner", "-loglevel", "error", "-y", "-f", MUX[codec], "-i", str(src), "-map", "0:v:0", "-c:v", "copy"]
    return subprocess.run([*args, *(["-bsf:v", bsf] if bsf else []), "-f", MUX[codec], str(dst)], capture_output=True, text=True, timeout=180)


def _pictures(path: Path, codec: str) -> list[str]:
    r = subprocess.run([FF, "-hide_banner", "-loglevel", "fatal", "-f", MUX[codec], "-i", str(path), "-map", "0:v:0", "-f", "framemd5", "-"],
                       capture_output=True, text=True, timeout=180)
    assert r.returncode == 0, r.stderr
    return [line.rsplit(",", 1)[1].strip() for line in r.stdout.splitlines() if line and not line.startswith("#")]


@pytest.mark.skipif(FF is None, reason="ffmpeg is not installed")
@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_fix_keeps_every_picture_of_a_stream_with_an_unreadable_unit(tmp_path, codec):
    clean = tmp_path / f"clean.{MUX[codec]}"
    data = _clip(clean, codec)
    src = tmp_path / f"src.{MUX[codec]}"
    src.write_bytes(_with_bad_sei(data, codec))
    assert video_vui.from_annexb(src.read_bytes(), codec).vui == "0/0/0"

    plain = tmp_path / f"plain.{MUX[codec]}"
    assert _copy(src, plain, codec, None).returncode == 0
    assert _gops(plain.read_bytes(), codec) == [GOP, GOP], "a plain copy (the fix off) passes the stream whole"

    fixed = tmp_path / f"fixed.{MUX[codec]}"
    r = _copy(src, fixed, codec, vendor_io.color_fix_chain(codec))
    assert r.returncode == 0 and "Error applying bitstream filters" not in r.stderr, r.stderr[-400:]
    out = fixed.read_bytes()
    assert _gops(out, codec) == [GOP, GOP], "the fix: 50 of 50 pictures in every GOP"
    facts = video_vui.from_annexb(out, codec)
    assert facts is not None and facts.vui == "1/1/1" and not facts.bad_colour, "and the colour description is rewritten"
    assert {t for _, t in _units(out, codec)} <= NEEDED[codec], "only slices and parameter sets are left"
    hashes = _pictures(fixed, codec)
    assert len(hashes) == FRAMES and hashes == _pictures(clean, codec), "the same decoded pictures as the clean clip: copied, not re-encoded"


@pytest.mark.skipif(FF is None, reason="ffmpeg is not installed")
@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_the_bare_metadata_filter_loses_the_picture_after_each_keyframe(tmp_path, codec):
    """The defect itself, kept as a characterization: the 2.62 filter alone on the same stream. If a later ffmpeg makes its metadata
    filter tolerant this is skipped (the guard is then only a precaution), never silently green."""
    clean = tmp_path / f"clean.{MUX[codec]}"
    src = tmp_path / f"src.{MUX[codec]}"
    src.write_bytes(_with_bad_sei(_clip(clean, codec), codec))
    bare = tmp_path / f"bare.{MUX[codec]}"
    r = _copy(src, bare, codec, f"{META[codec]}={VUI}")
    if r.returncode != 0:
        return  # this ffmpeg stops at the unreadable unit: no stream at all, the same defect in another form
    gops = _gops(bare.read_bytes(), codec)
    if gops == [GOP, GOP]:
        pytest.skip(f"this ffmpeg's {META[codec]} passes the unreadable unit")
    assert gops == [GOP - 1, GOP - 1], "49 of 50: the picture after each keyframe went with the unit the filter could not read"
    assert "Error applying bitstream filters" in r.stderr
