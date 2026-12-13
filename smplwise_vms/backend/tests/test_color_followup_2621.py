"""COLOR-FOLLOWUP-2621: the follow-ups of COLOR-FLAG-2620 (the Provision recorders mark their YCbCr 4:2:0 video as identity / GBR in the
SPS VUI, `0/0/0`, which browsers and players show green and purple).

1. Exports: a Provision export's remux rewrites the colour description with the same lossless bitstream filter as the live source, when the
   recorder's colour fix is on and the downloaded file carries the flag (H.264 and H.265; `-c:v copy` stays; snapshots unchanged).
2. Health: a camera stream whose viewers get the flag while the fix is off or cannot apply is an orange warning (HEALTH-WARN-2620), read from
   what the add-on already handles - the MSE init segment the live relay forwards and the export's head; no new poll.
3. Registry: a Provision recorder's `encodeLevel` is its encoding setting, not the stream's profile; the registry says `profile: None`.

The SPS below are from synthetic clips (ffmpeg lavfi testsrc, x264 / x265 / Intel QSV, made for this change), never from a recorder."""
from __future__ import annotations

import asyncio
import json
import shutil
import sqlite3
import subprocess
import sys
import time
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from smplwise.i18n import CATALOGUE, localize
from smplwise.services import colour_evidence as ce
from smplwise.services import exports as ex
from smplwise.services import health_report, module_health, notify_sources, video_vui
from smplwise.services.recorders import provision_isr_xml as px
from smplwise.services.recorders import vendor_io
from smplwise.test_reset import _RESETS

sys.path.insert(0, str(Path(__file__).resolve().parent / "fixtures"))
from fake_provision import settings_for  # noqa: E402

HEB = "֐-׿"

# ------------------------------------------------------------------------------------------------ synthetic SPS (NAL header included)

SPS = {
    # x264 High 5.1, VUI 0/0/0 (the recorders' flag) and 1/1/1 (BT.709, what the fix writes)
    "h264_bad": ("h264", "67640033acb200f0044fcb80a10000030040000003004000000c83c60c92"),
    "h264_709": ("h264", "67640033acb200f0044fcb80b501010140000003004000000c83c60c92"),
    # libx264rgb High 4:4:4: matrix 0 is valid with chroma 3 (GBR really is GBR)
    "h264_rgb": ("h264", "67f4001e919b281405ff1380b702020040000003004000000c83c58b6580"),
    # constrained baseline without a colour description
    "h264_none": ("h264", "6742c01ed900b0126c0440000003004000000c83c58b92"),
    "h265_bad": ("h265", "420101016000000300900000030000030078a003c08010e596566924caf014200000030080000003008000000c84"),
    "h265_709": ("h265", "420101016000000300900000030000030078a003c08010e596566924caf016a020202080000003008000000c84"),
    # Intel QSV HEVC: 8 short-term RPS with inter prediction and long-term refs in the SPS
    "h265_qsv_bad": ("h265", "420101214000000300900000030000030096a001402005a164149b91b01289e846ba6fcb8f5e627644e658fb01420000030028000003000800000300c840"),
    # x265 Main 10 with scaling lists
    "h265_m10_bad": ("h265", "42010102200000030090000003000003003fa005020169365959649395e0ad40000003010000030001000003001908"),
}
PPS = {"h264": bytes.fromhex("68ebe3cb22c0"), "h265": bytes.fromhex("4401c172b46240")}
VPS = bytes.fromhex("40010c01ffff016000000300900000030000030078959809")


def sps(name: str) -> bytes:
    return bytes.fromhex(SPS[name][1])


@pytest.mark.parametrize("name, profile, level, chroma, vui, bad", [
    ("h264_bad", "high", "5.1", 1, "0/0/0", True),
    ("h264_709", "high", "5.1", 1, "1/1/1", False),
    ("h264_rgb", "high444", "3.0", 3, "2/2/0", False),
    ("h264_none", "constrained_baseline", "3.0", 1, None, False),
    ("h265_bad", "main", "4", 1, "0/0/0", True),
    ("h265_709", "main", "4", 1, "1/1/1", False),
    ("h265_qsv_bad", "main", "5", 1, "0/0/0", True),
    ("h265_m10_bad", "main10", "2.1", 1, "0/0/0", True),
])
def test_sps_reading(name, profile, level, chroma, vui, bad):
    codec = SPS[name][0]
    f = video_vui.parse_sps(sps(name), codec)
    assert f is not None
    assert (f.codec, f.profile, f.level, f.chroma_format_idc, f.vui, f.bad_colour) == (codec, profile, level, chroma, vui, bad)
    assert f.as_dict()["bad_colour"] is bad


def test_sps_reader_refuses_what_is_not_an_sps():
    assert video_vui.parse_sps(PPS["h264"], "h264") is None
    assert video_vui.parse_sps(sps("h264_bad")[:6], "h264") is None  # cut short
    assert video_vui.parse_sps(sps("h264_bad"), "h265") is None  # the other codec's header
    assert video_vui.parse_sps(b"", "h264") is None
    assert video_vui.parse_sps(b"\x67" + b"\xff" * 40, "h264") is None  # garbage never raises


def _annexb(codec: str, sps_name: str, long_start: bool = True) -> bytes:
    sc = b"\x00\x00\x00\x01" if long_start else b"\x00\x00\x01"
    aud = b"\x09\xf0" if codec == "h264" else b"\x46\x01\x50"
    head = [aud] + ([VPS] if codec == "h265" else []) + [sps(sps_name), PPS[codec]]
    return b"".join(sc + n for n in head) + sc + (b"\x65\x88" if codec == "h264" else b"\x26\x01") + b"\x00" * 20


@pytest.mark.parametrize("name", ["h264_bad", "h265_bad", "h265_qsv_bad"])
def test_annexb_scanner_finds_the_sps_fed_in_any_pieces(name):
    codec = SPS[name][0]
    data = _annexb(codec, name)
    whole = video_vui.from_annexb(data, codec)
    assert whole is not None and whole.bad_colour
    for step in (1, 2, 3, 7, 50):
        sc = video_vui.AnnexBScanner(codec)
        got = None
        for i in range(0, len(data), step):
            got = got or sc.feed(data[i:i + step])
        assert got == whole, step
    assert video_vui.from_annexb(_annexb(codec, name, long_start=False), codec) == whole
    # an SPS not followed by another start code yet is not complete
    cut = data[:data.index(sps(name)) + len(sps(name))]
    assert video_vui.from_annexb(cut, codec) is None


# ------------------------------------------------------------------------------------------------ MPEG-TS and MP4 heads built here

def _ts_packets(pid: int, payload: bytes) -> bytes:
    out, first, cc = b"", True, 0
    while payload or first:
        chunk, payload = payload[:184], payload[184:]
        head = bytes([0x47, (0x40 if first else 0) | (pid >> 8), pid & 0xFF])
        if len(chunk) < 184:
            n = 183 - len(chunk)
            af = bytes([n]) + (bytes([0]) + b"\xff" * (n - 1) if n else b"")
            out += head + bytes([0x30 | cc]) + af + chunk
        else:
            out += head + bytes([0x10 | cc]) + chunk
        first, cc = False, (cc + 1) & 0xF
    return out


def _section(table: bytes) -> bytes:
    return b"\x00" + table + b"\x00\x00\x00\x00"  # pointer field, the table, a CRC the reader does not check


def make_ts(codec: str | None, sps_name: str | None = None) -> bytes:
    vpid, pmt = 0x100, 0x1000
    pat_body = b"\x00\x01\xc1\x00\x00" + b"\x00\x01" + bytes([0xE0 | pmt >> 8, pmt & 0xFF])
    pat = bytes([0x00, 0xB0, len(pat_body) + 4]) + pat_body
    stype = {"h264": 0x1B, "h265": 0x24, None: 0x0F}[codec]  # 0x0F: AAC only
    es = bytes([stype, 0xE0 | vpid >> 8, vpid & 0xFF, 0xF0, 0x00])
    pmt_body = b"\x00\x01\xc1\x00\x00" + bytes([0xE0 | vpid >> 8, vpid & 0xFF, 0xF0, 0x00]) + es
    pmt_t = bytes([0x02, 0xB0, len(pmt_body) + 4]) + pmt_body
    out = _ts_packets(0, _section(pat)[:-4] + b"\x00" * 4) + _ts_packets(pmt, _section(pmt_t)[:-4] + b"\x00" * 4)
    if codec and sps_name:
        pes = b"\x00\x00\x01\xe0\x00\x00\x80\x00\x00" + _annexb(codec, sps_name)
        out += _ts_packets(vpid, pes)
    return out


def _box(kind: bytes, body: bytes) -> bytes:
    return (8 + len(body)).to_bytes(4, "big") + kind + body


def make_init(codec: str, sps_name: str) -> bytes:
    s = sps(sps_name)
    if codec == "h264":
        rec = bytes([1, s[1], s[2], s[3], 0xFF, 0xE1]) + len(s).to_bytes(2, "big") + s + b"\x01" + len(PPS["h264"]).to_bytes(2, "big") + PPS["h264"]
        entry = _box(b"avc1", b"\x00" * 78 + _box(b"avcC", rec))
    else:
        arrays = [(32, VPS), (33, s), (34, PPS["h265"])]
        rec = bytes([1]) + b"\x00" * 21 + bytes([len(arrays)]) + b"".join(bytes([0x80 | t]) + b"\x00\x01" + len(n).to_bytes(2, "big") + n for t, n in arrays)
        entry = _box(b"hvc1", b"\x00" * 78 + _box(b"hvcC", rec))
    return _box(b"ftyp", b"iso5\x00\x00\x02\x00iso5iso6mp41") + _box(b"moov", _box(b"trak", _box(b"stsd", b"\x00" * 8 + entry)))


@pytest.mark.parametrize("name", ["h264_bad", "h264_709", "h265_bad", "h265_709", "h265_qsv_bad"])
def test_ts_and_mp4_heads(name):
    codec = SPS[name][0]
    want = video_vui.parse_sps(sps(name), codec)
    ts = make_ts(codec, name)
    assert video_vui.ts_video(ts) == (0x100, codec)
    assert video_vui.from_ts(ts) == want
    assert video_vui.from_ts(b"\x00" * 3 + ts) == want, "a head that does not start on a packet boundary"
    assert video_vui.from_mp4(make_init(codec, name)) == want


def test_heads_without_readable_video():
    assert video_vui.from_ts(make_ts(None)) is None and video_vui.ts_video(make_ts(None)) is None  # audio only
    assert video_vui.from_ts(make_ts("h264")) is None  # the PMT but no video yet
    assert video_vui.from_ts(b"") is None and video_vui.from_ts(b"\x47" * 500) is None
    assert video_vui.from_mp4(b"") is None and video_vui.from_mp4(_box(b"ftyp", b"isom")) is None
    init = make_init("h264", "h264_bad")
    assert video_vui.from_mp4(init[:len(init) - 10]) is None, "a box cut short is not read"


# ------------------------------------------------------------------------------------------------ item 1: the export's remux


def test_ffmpeg_arguments_of_the_fix():
    assert vendor_io.color_fix_ffmpeg_args("h264") == ["-bsf:v", "filter_units=remove_types=6,filter_units=pass_types=1-8,h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"]
    assert vendor_io.color_fix_ffmpeg_args("H.265") == ["-bsf:v", "filter_units=pass_types=0-34,hevc_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"]
    assert vendor_io.color_fix_ffmpeg_args("hevc") == vendor_io.color_fix_ffmpeg_args("h265")
    for other in (None, "", "MJPEG", "MPEG4", "h266"):
        assert vendor_io.color_fix_ffmpeg_args(other) == [], other
    # the live source's go2rtc parameters are the same filter (COLOR-FLAG-2620)
    assert vendor_io.color_fix_params("h264") == [f"raw={a}" for a in vendor_io.color_fix_ffmpeg_args("h264")]


@pytest.mark.parametrize("extra, codec, state", [
    ({}, "h264", "applies"),
    ({"color_fix": "on"}, "h265", "applies"),
    ({"color_fix": "off"}, "h264", "off"),
    ({"go2rtc_source": "rtsp"}, "h264", "native"),
    ({"go2rtc_source": "RTSP", "color_fix": "on"}, "h265", "native"),
    ({}, None, "codec"),
    ({}, "mjpeg", "codec"),
])
def test_live_fix_state_of_a_provision_recorder(settings, extra, codec, state):
    assert vendor_io.color_fix_state(settings_for(settings, **extra), codec) == state


def test_live_fix_state_of_another_vendor(settings):
    assert vendor_io.color_fix_state(settings, "h264") == "vendor"  # Hikvision: its go2rtc sources are not built by vendor_io


def _write(tmp_path: Path, name: str, data: bytes) -> Path:
    p = tmp_path / name
    p.write_bytes(data)
    return p


def test_colour_check_reads_each_file_and_asks_for_the_filter_only_when_it_helps(tmp_path):
    key = ("nvr-1", 3, "main")
    on = ex._ColourCheck(True, key)
    assert on.args_for(_write(tmp_path, "a.ps", make_ts("h264", "h264_bad"))) == vendor_io.color_fix_ffmpeg_args("h264")
    assert on.args_for(_write(tmp_path, "b.ps", make_ts("h265", "h265_bad"))) == vendor_io.color_fix_ffmpeg_args("h265"), \
        "the codec is read from the FILE, never from the registry"
    assert on.args_for(_write(tmp_path, "c.ps", make_ts("h264", "h264_709"))) == [], "a clean file is remuxed as before"
    assert on.args_for(_write(tmp_path, "d.ps", b"not a transport stream")) == [], "an unreadable file is remuxed as before"
    assert on.args_for(tmp_path / "missing.ps") == []
    m = on.manifest()
    assert (m["files_read"], m["bad_colour_files"], m["fixed_files"], m["fix"]) == (3, 2, 2, "on")
    assert (m["codec"], m["source_vui"], m["filter"]) == ("h264", "0/0/0", "h264_metadata,hevc_metadata")
    assert "rewrote the description to BT.709" in on.notes()[0]
    assert ce.readings()[key]["source"]["vui"] == "1/1/1", "the latest file's reading is kept (c.ps)"

    off = ex._ColourCheck(False, None)
    assert off.args_for(_write(tmp_path, "e.ps", make_ts("h264", "h264_bad"))) == []
    assert off.manifest()["fix"] == "off" and off.manifest()["bad_colour_files"] == 1 and off.manifest()["fixed_files"] == 0
    assert "colour fix is off" in off.notes()[0]
    no_ff = ex._ColourCheck(True, None)
    no_ff.args_for(_write(tmp_path, "f.ps", make_ts("h264", "h264_bad")), read_only=True)
    assert no_ff.fixed == 0 and "ffmpeg was not available" in no_ff.notes()[0]
    assert ex._ColourCheck(True, None).notes() == []


def test_the_remux_command_keeps_stream_copy(tmp_path, monkeypatch):
    """The filter joins the TS -> MP4 remux; the video is still copied (no decoder, no encoder), the concat and the cut are unchanged."""
    calls: list[list[str]] = []

    def fake_ffmpeg(ff, args, cwd=None):
        calls.append(args)
        Path(args[-1]).write_bytes(b"\x00" * 64)

    monkeypatch.setattr(ex, "_ffmpeg", fake_ffmpeg)
    monkeypatch.setattr(ex, "ffmpeg_path", lambda: "ffmpeg")
    d = tmp_path / "job"
    d.mkdir()
    files = [ex.ExportFile(name=f"f{i}", start_at="2026-10-04T09:00:00Z", end_at="2026-10-04T09:05:00Z", start_raw="", end_raw="", size=None, state="downloaded")
             for i in range(2)]
    (d / "000.ps").write_bytes(make_ts("h265", "h265_bad"))
    (d / "001.ps").write_bytes(make_ts("h265", "h265_709"))
    payload = ex.Payload(files=files, estimate_bytes=None, timezone="Asia/Jerusalem", coverage="full")
    row = {"requested_from": "2026-10-04T09:00:00Z", "requested_to": "2026-10-04T09:05:00Z", "camera_id": "c1", "camera_name": "Gate"}
    ex.WORKER._finish("j1", d, payload, files, row, ts=True, fix_colour=True, stream_key=("nvr-1", 1, "main"))
    remux = [a for a in calls if a[:2] == ["-f", "mpegts"]]
    assert len(remux) == 2
    first, second = remux
    i = first.index("-c:v")
    assert first[i:i + 4] == ["-c:v", "copy", *vendor_io.color_fix_ffmpeg_args("h265")]
    assert "-bsf:v" not in second and second[second.index("-c:v") + 1] == "copy"
    assert not any(x in a for a in calls for x in ("libx264", "libx265", "-vf", "-filter:v", "-c:v:0"))
    manifest = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["colour"]["fixed_files"] == 1 and manifest["colour"]["bad_colour_files"] == 1 and manifest["colour"]["filter"] == "hevc_metadata"
    assert manifest["source"]["kind"] == "provision-isr-rtsp-backup"


def test_a_hikvision_export_has_no_colour_step(tmp_path, monkeypatch):
    calls: list[list[str]] = []
    monkeypatch.setattr(ex, "_ffmpeg", lambda ff, args, cwd=None: calls.append(args) or Path(args[-1]).write_bytes(b"\x00"))
    monkeypatch.setattr(ex, "ffmpeg_path", lambda: "ffmpeg")
    d = tmp_path / "job"
    d.mkdir()
    (d / "000.ps").write_bytes(make_ts("h264", "h264_bad"))
    files = [ex.ExportFile(name="f", start_at="2026-10-04T09:00:00Z", end_at="2026-10-04T09:05:00Z", start_raw="", end_raw="", size=None)]
    payload = ex.Payload(files=files, estimate_bytes=None, timezone="Asia/Jerusalem", coverage="full")
    row = {"requested_from": "2026-10-04T09:00:00Z", "requested_to": "2026-10-04T09:05:00Z", "camera_id": "c1", "camera_name": "Gate"}
    ex.WORKER._finish("j2", d, payload, files, row)
    assert not any("-bsf:v" in a for a in calls)
    assert "colour" not in json.loads((d / "manifest.json").read_text(encoding="utf-8"))
    assert ce.readings() == {}


# --------------------------------------------------------------------------- item 1 end to end: the real worker and the real ffmpeg

FF = shutil.which("ffmpeg")


def _synthetic_ts(path: Path, codec: str) -> None:
    """A 2 s clip with the recorders' flag (0/0/0), made by ffmpeg here (testsrc; never a recorder's video)."""
    enc = ["-c:v", "libx264"] if codec == "h264" else ["-c:v", "libx265", "-x265-params", "log-level=none"]
    filt = "h264_metadata" if codec == "h264" else "hevc_metadata"
    r = subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10", "-frames:v", "20", *enc,
                        "-pix_fmt", "yuv420p", "-bsf:v", f"{filt}=colour_primaries=0:transfer_characteristics=0:matrix_coefficients=0", "-f", "mpegts", str(path)],
                       capture_output=True, text=True, timeout=120)
    if r.returncode != 0:
        pytest.skip(f"this ffmpeg cannot make a {codec} clip: {r.stderr[-200:]}")


def _frame_hashes(path: Path) -> list[str]:
    r = subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-i", str(path), "-map", "0:v:0", "-f", "framemd5", "-"], capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return [line.rsplit(",", 1)[1].strip() for line in r.stdout.splitlines() if line and not line.startswith("#")]


@pytest.fixture()
def pworld(settings, monkeypatch, request):
    from fake_provision_playback import FakeProvisionPlayback

    from smplwise.main import create_app
    from smplwise.services import recordings
    from smplwise.services.recorders import provision_isr as pisr
    from smplwise.services.recorders import provision_playback as pp

    pisr.clear_auth_cache()
    pp.clear_caches()
    recordings.invalidate()
    fake = FakeProvisionPlayback()
    fake.shape = "live"
    fake.recordings = {1: [("2026-10-04 12:00:00", 600, "motion")]}
    fake.install(monkeypatch)
    s = settings_for(settings, auth="basic", osd_names=False, **getattr(request, "param", {}))
    app = create_app(s)
    with TestClient(app) as c:
        deadline = time.monotonic() + 20
        cam = None
        while time.monotonic() < deadline and cam is None:
            with app.state.db.connection(mode="read") as conn:
                cam = conn.execute("SELECT id, capabilities_json FROM cameras WHERE recorder_id = 'nvr-1' AND channel = 1").fetchone()
            time.sleep(0.05)
        yield app, c, s, cam["id"]


def _export(app, c, s, cid, src: Path, monkeypatch) -> tuple[dict, Path]:
    monkeypatch.setattr(ex.WORKER, "downloader", lambda st, uri, dest, progress=None: shutil.copyfile(src, dest))
    r = c.post("/api/v1/exports", json={"camera_id": cid, "from_at": "2026-10-04T09:00:00Z", "to_at": "2026-10-04T09:05:00Z"})
    assert r.status_code == 201, r.text
    job = r.json()["id"]
    deadline = time.monotonic() + 90
    state = None
    while time.monotonic() < deadline:
        with app.state.db.connection(mode="read") as conn:
            state = conn.execute("SELECT state, error FROM export_jobs WHERE id = ?", (job,)).fetchone()
        if state["state"] in ("done", "failed"):
            break
        time.sleep(0.1)
    assert state is not None and state["state"] == "done", dict(state) if state else None
    d = ex.job_dir(s, job)
    return json.loads((d / "manifest.json").read_text(encoding="utf-8")), d / "clip.mp4"


@pytest.mark.skipif(FF is None, reason="ffmpeg is not installed")
@pytest.mark.parametrize("codec", ["h264", "h265"])
def test_export_end_to_end_rewrites_the_flag_losslessly(pworld, tmp_path, monkeypatch, codec):
    app, c, s, cid = pworld
    src = tmp_path / f"src_{codec}.ts"
    _synthetic_ts(src, codec)
    assert video_vui.from_ts(src.read_bytes()).vui == "0/0/0"
    manifest, clip = _export(app, c, s, cid, src, monkeypatch)
    col = manifest["colour"]
    assert (col["codec"], col["source_vui"], col["output_vui"], col["fixed_files"], col["fix"]) == (codec, "0/0/0", "1/1/1", 1, "on")
    out = video_vui.from_mp4(clip.read_bytes()[:4 << 20])
    assert out is not None and out.vui == "1/1/1" and not out.bad_colour and out.codec == codec
    assert _frame_hashes(clip) == _frame_hashes(src), "the same decoded pictures: the bitstream was copied, not re-encoded"
    assert any("BT.709" in n for n in manifest["notes"])
    assert ce.readings()[("nvr-1", 1, "main")]["source"]["bad_colour"] is True


@pytest.mark.skipif(FF is None, reason="ffmpeg is not installed")
@pytest.mark.parametrize("pworld", [{"color_fix": "off"}], indirect=True)
def test_export_with_the_fix_off_keeps_the_flag_and_health_warns(pworld, tmp_path, monkeypatch):
    app, c, s, cid = pworld
    src = tmp_path / "src.ts"
    _synthetic_ts(src, "h264")
    manifest, clip = _export(app, c, s, cid, src, monkeypatch)
    assert manifest["colour"]["fix"] == "off" and manifest["colour"]["fixed_files"] == 0 and manifest["colour"]["output_vui"] == "0/0/0"
    assert video_vui.from_mp4(clip.read_bytes()[:4 << 20]).vui == "0/0/0"
    check = next(x for x in c.get("/api/v1/health/report").json()["checks"] if x["id"] == "video_colour")
    assert (check["status"], check["level"]) == ("warn", "warning")
    assert check["meta"]["reasons"] == ["off"] and check["meta"]["streams"][0]["stage"] == "source"
    assert "תיקון צבעים בזרם" in check["detail"]


# ------------------------------------------------------------------------------------------------ item 2: the evidence and the rule


def test_stream_names_of_recorder_cameras_only():
    assert ce.key_of("smplwise_nvr-1_ch5_main") == ("nvr-1", 5, "main")
    assert ce.key_of("smplwise_nvr-12_ch11_sub_h264") == ("nvr-12", 11, "sub"), "a transcode variant counts for its camera stream"
    for other in ("smplwise_ha_camera_x_ch1_main", "smplwise_pb_a_b_g1", "smplwise_cam_abc_main", "intercom_door_1", "", None,
                  "smplwise_nvr-1_ch5_other", "xsmplwise_nvr-1_ch5_main"):
        assert ce.key_of(other) is None, other


def test_init_probe_reads_the_mse_init_segment_once():
    p = ce.InitProbe("smplwise_nvr-1_ch2_main")
    init = make_init("h264", "h264_bad")
    assert p.feed(init[:40]) is True, "the init segment is not complete yet"
    assert p.feed(init[40:]) is False, "found: the relay stops calling"
    assert p.facts is not None and p.facts.bad_colour
    assert ce.readings()[("nvr-1", 2, "main")]["delivered"]["vui"] == "0/0/0"
    gives_up = ce.InitProbe("smplwise_nvr-1_ch3_sub")
    assert [gives_up.feed(b"\x00" * 100) for _ in range(3)] == [True, True, False]
    assert ("nvr-1", 3, "sub") not in ce.readings()
    assert ce.InitProbe("smplwise_ha_cam_main").feed(init) is False and ce.InitProbe("smplwise_ha_cam_main").key is None


def test_the_store_is_bounded_and_registered(monkeypatch):
    monkeypatch.setattr(ce, "MAX_STREAMS", 2)
    facts = video_vui.parse_sps(sps("h264_bad"), "h264")
    for ch in range(1, 5):
        ce.record(("nvr-1", ch, "main"), facts, "delivered")
    ce.record(("nvr-1", 1, "main"), facts, "source")  # a stream already kept takes its other stage
    ce.record(("nvr-1", 1, "main"), facts, "nonsense")
    ce.record(None, facts, "source")
    ce.record(("nvr-1", 1, "main"), None, "source")
    assert sorted(ce.readings()) == [("nvr-1", 1, "main"), ("nvr-1", 2, "main")]
    assert set(ce.readings()[("nvr-1", 1, "main")]) == {"delivered", "source"}
    assert "smplwise.services.colour_evidence" in _RESETS
    ce.reset()
    assert ce.readings() == {}


def _cams_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("CREATE TABLE cameras (id TEXT, recorder_id TEXT, channel INTEGER, alias TEXT, name_source TEXT, enabled INTEGER, sort_order INTEGER, capabilities_json TEXT)")
    enc = lambda main, sub: json.dumps({"encoding": {"main": {"codec": main}, "sub": {"codec": sub}}})  # noqa: E731
    conn.executemany("INSERT INTO cameras VALUES (?, ?, ?, ?, ?, ?, 0, ?)", [
        ("c1", "nvr-1", 1, "Gate", "", 1, enc("H.264", "H.264")),
        ("c2", "nvr-1", 2, None, "Lobby", 1, enc("H.265", "H.264")),
        ("c3", "nvr-1", 3, None, "", 1, enc(None, None)),
        ("c4", "nvr-1", 4, "Off", "", 0, enc("H.264", "H.264")),
    ])
    return conn


def _facts(name: str) -> video_vui.StreamFacts:
    return video_vui.parse_sps(sps(name), SPS[name][0])


def test_findings_rule(settings):
    conn = _cams_db()
    prov = settings_for(settings)  # automatic colour fix: on for a Provision recorder
    # a bad source reading the live fix applies to: nothing to say; a clean one: nothing either
    ce.record(("nvr-1", 1, "main"), _facts("h264_bad"), "source")
    ce.record(("nvr-1", 1, "sub"), _facts("h264_709"), "source")
    assert ce.findings(conn, prov) == []
    # the viewers still get it although the fix applies: pending
    ce.record(("nvr-1", 1, "main"), _facts("h264_bad"), "delivered")
    assert [(f["camera_id"], f["profile"], f["stage"], f["reason"]) for f in ce.findings(conn, prov)] == [("c1", "main", "delivered", "pending")]
    # a clean delivered reading wins over a bad source one
    ce.record(("nvr-1", 1, "main"), _facts("h264_709"), "delivered")
    assert ce.findings(conn, prov) == []
    # the export shows another codec than the registry (registry H.265, the stream H.264): the live fix is built for the wrong codec
    ce.record(("nvr-1", 2, "main"), _facts("h264_bad"), "source")
    assert [(f["camera_id"], f["name"], f["reason"]) for f in ce.findings(conn, prov)] == [("c2", "Lobby", "mismatch")]
    ce.reset()
    # the registry does not know the codec: the live fix cannot be built
    ce.record(("nvr-1", 3, "main"), _facts("h265_bad"), "source")
    assert [(f["name"], f["reason"]) for f in ce.findings(conn, prov)] == [("ערוץ 3", "codec")]
    ce.reset()
    ce.record(("nvr-1", 1, "main"), _facts("h264_bad"), "source")
    assert [f["reason"] for f in ce.findings(conn, settings_for(settings, color_fix="off"))] == ["off"]
    assert [f["reason"] for f in ce.findings(conn, settings_for(settings, go2rtc_source="rtsp"))] == ["native"]
    assert [f["reason"] for f in ce.findings(conn, settings)] == ["vendor"]
    # a disabled camera, a camera that is gone, another recorder's channel: skipped
    ce.record(("nvr-1", 4, "main"), _facts("h264_bad"), "delivered")
    ce.record(("nvr-1", 9, "main"), _facts("h264_bad"), "delivered")
    ce.record(("nvr-7", 1, "main"), _facts("h264_bad"), "delivered")
    assert [f["camera_id"] for f in ce.findings(conn, settings)] == ["c1"]
    one = ce.findings(conn, settings)[0]
    assert set(one) == {"camera_id", "name", "recorder_id", "channel", "profile", "stage", "codec", "stream_profile", "level", "vui", "reason"}


def test_health_check_and_summary_are_an_orange_warning_in_both_languages(settings):
    conn = _cams_db()
    s = settings_for(settings, color_fix="off")
    assert health_report._colour_check(s, conn) is None, "nothing read: no check at all"
    for ch in (1, 2):
        ce.record(("nvr-1", ch, "main"), _facts("h264_bad" if ch == 1 else "h265_bad"), "source")
    check = health_report._colour_check(s, conn)
    assert check is not None and check["id"] == "video_colour" and check["status"] == "warn"
    from smplwise.services import health_levels

    health_levels.add_levels([check])
    assert check["level"] == "warning"
    assert check["meta"]["reasons"] == ["off"] and [x["camera_id"] for x in check["meta"]["streams"]] == ["c1", "c2"]
    he, en = str(check["detail"]), localize(check["detail"], "en")
    assert "Gate (זרם ראשי): תיקון הצבעים כבוי" in he and "הגדרות › חיבורים › המקליט › הגדרות מתקדמות › תיקון צבעים בזרם" in he
    assert "Gate (main stream): the colour fix is off" in en and "Settings › Connections › the recorder › Advanced settings › Fix stream colour metadata" in en
    assert not any("֐" <= ch <= "׿" for ch in en.replace("Gate", "")), en
    assert localize(check["label"], "en") == "Video colours"


def test_many_cameras_are_counted_and_actions_are_not_repeated(settings):
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("CREATE TABLE cameras (id TEXT, recorder_id TEXT, channel INTEGER, alias TEXT, name_source TEXT, enabled INTEGER, sort_order INTEGER, capabilities_json TEXT)")
    enc = json.dumps({"encoding": {"main": {"codec": "H.265"}}})
    conn.executemany("INSERT INTO cameras VALUES (?, 'nvr-1', ?, ?, '', 1, 0, ?)", [(f"c{i}", i, f"Cam {i}", enc) for i in range(1, 10)])
    for i in range(1, 10):
        ce.record(("nvr-1", i, "main"), _facts("h264_bad"), "source")  # registry H.265, the export H.264: mismatch on every camera
    check = health_report._colour_check(settings_for(settings), conn)
    en = localize(check["detail"], "en")
    assert "and 3 more" in en and en.count("Run camera discovery") == 1 and check["meta"]["reasons"] == ["mismatch"]


def test_the_summary_item_is_a_warning_and_never_a_notification(client: TestClient, settings):
    client.get("/api/v1/me")
    cam = client.post("/api/v1/cameras", json={"channel": 5, "alias": "Yard"})
    assert cam.status_code in (200, 201), cam.text
    ce.record(("nvr-1", 5, "main"), _facts("h264_bad"), "delivered")
    summ = client.get("/api/v1/health/summary").json()
    item = next(i for i in summ["items"] if i["id"] == "video_colour")
    assert (item["status"], item["level"]) == ("warn", "warning")
    assert item["label"] == "צבעי הווידאו של 1 מצלמות עלולים להיראות שגויים (ירוק וסגול) — הפרטים בבריאות המערכת"
    assert summ["banner_warnings"] is False, "a warning shows no banner unless the administrator asked for it (HEALTH-WARN-2620)"
    assert "video_colour" not in notify_sources.HEALTH_ITEMS, "a colour flag never raises a bell notice"
    report = client.get("/api/v1/health/report").json()
    check = next(x for x in report["checks"] if x["id"] == "video_colour")
    assert check["level"] == "warning" and check["meta"]["reasons"] == ["vendor"]
    assert dict(module_health.MODULES)["video"].count("video_colour") == 1
    assert client.put("/api/v1/me/prefs", json={"ui.lang": "en"}).status_code == 200
    item_en = next(i for i in client.get("/api/v1/health/summary").json()["items"] if i["id"] == "video_colour")
    assert item_en["label"].startswith("The video colours of 1 cameras may look wrong")
    check_en = next(x for x in client.get("/api/v1/health/report").json()["checks"] if x["id"] == "video_colour")
    assert not any("֐" <= ch <= "׿" for ch in check_en["detail"] + check_en["label"]), check_en


def test_every_new_text_has_both_languages_with_the_same_slots():
    import re

    keys = [k for k in CATALOGUE if k.startswith(("health.colour.", "health.sum.video_colour"))]
    assert len(keys) == 20, keys  # label, meaning, item, 2 streams, 7 reasons, more, 5 actions, 2 summary labels
    for k in keys:
        he, en = CATALOGUE[k]["he"], CATALOGUE[k]["en"]
        assert re.search(f"[{HEB}]", he) or k == "health.colour.item", k
        assert en and not re.search(f"[{HEB}]", en), k
        assert sorted(re.findall(r"\{(\w+)\}", he)) == sorted(re.findall(r"\{(\w+)\}", en)), k
    for r in health_report.REASON_ORDER:
        assert f"health.colour.reason.{r}" in CATALOGUE
        assert f"health.colour.action.{health_report.ACTION_OF.get(r, r)}" in CATALOGUE


# ------------------------------------------------------------------------------------------------ item 2: the relay and the live route


def test_relay_hands_binary_frames_to_the_observer_unchanged():
    import websockets

    init, media = make_init("h264", "h264_bad"), [b"\x01" * 1000, b"\x02" * 2000]

    class Browser:
        def __init__(self):
            self.got: list[bytes | str] = []

        async def send_bytes(self, b):
            self.got.append(b)

        async def send_text(self, t):
            self.got.append(t)

        async def receive(self):
            await asyncio.sleep(3600)

    async def go(observer):
        async def handler(ws):
            await ws.send('{"type":"mse","value":"video/mp4; codecs=\\"avc1.640033\\""}')
            for m in (init, *media):
                await ws.send(m)

        async with websockets.serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            browser = Browser()
            from smplwise.services.relay import relay_ws

            reason = await relay_ws(browser, f"ws://127.0.0.1:{port}/api/ws?src=x", {}, lambda n: None, on_bytes=observer)
            return reason, browser.got

    seen: list[bytes] = []
    probe = ce.InitProbe("smplwise_nvr-1_ch7_main")

    def observer(b):
        seen.append(b)
        return probe.feed(b)

    reason, got = asyncio.run(go(observer))
    assert reason == "upstream_closed" and got[1:] == [init, *media], "every frame reaches the browser, in order and unchanged"
    assert seen == [init], "the observer stops after the init segment"
    assert ce.readings()[("nvr-1", 7, "main")]["delivered"]["bad_colour"] is True

    def boom(b):
        raise RuntimeError("an observer bug")

    reason, got = asyncio.run(go(boom))
    assert reason == "upstream_closed" and got[1:] == [init, *media], "an observer that raises never breaks the relay"


@pytest.fixture
def live(settings, monkeypatch):
    from smplwise.main import create_app
    from smplwise.routers import media

    s = replace(settings, nvr_host="nvr.local", nvr_user="u", nvr_password="p", go2rtc_url="http://go2rtc.test:1984")
    app = create_app(s)
    c = TestClient(app)
    cam = c.post("/api/v1/cameras", json={"channel": 5, "alias": "ch5"}).json()

    class FakeGo2rtc:
        def __init__(self, *a, **k):
            pass

        def list_streams(self):
            return {}

        def ensure_stream(self, name, src, check=None):
            return "created"

        def ws_url(self, name):
            return f"ws://go2rtc.test/api/ws?src={name}"

        def ws_headers(self):
            return {}

    monkeypatch.setattr(media.g2, "Go2rtc", FakeGo2rtc)
    calls: list[dict] = []

    async def relay(websocket, upstream_url, headers, on_down, should_stop=None, on_text=None, **kw):
        calls.append({"src": upstream_url.rsplit("src=", 1)[1], **kw})
        if kw.get("on_bytes"):
            kw["on_bytes"](make_init("h265", "h265_bad"))
        return "client_closed"

    monkeypatch.setattr(media, "relay_ws", relay)
    yield c, cam, calls


def test_the_live_route_reads_the_init_segment_of_a_recorder_camera(live):
    c, cam, calls = live
    with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=main&mode=mse"):
        pass
    deadline = time.monotonic() + 5
    while not calls and time.monotonic() < deadline:
        time.sleep(0.02)
    assert calls and calls[0]["src"] == "smplwise_nvr-1_ch5_main" and "on_bytes" in calls[0]
    reading = ce.readings()[("nvr-1", 5, "main")]["delivered"]
    assert (reading["codec"], reading["vui"], reading["bad_colour"]) == ("h265", "0/0/0", True)


# ------------------------------------------------------------------------------------------------ item 3: the registry's profile


def test_registry_profile_is_the_streams_not_the_setting():
    assert px.registry_profile_fields("baseline") == {"profile": None, "profile_setting": "baseline"}
    entry = vendor_io._registry_entry({"codec": "H.264", "codec_raw": "h264", "profile": "baseline", "gop": 50, "webrtc": "unknown",
                                       "webrtc_reason": "b_frames_unknown"})
    assert entry["profile"] is None and entry["profile_setting"] == "baseline"
    assert (entry["codec"], entry["gov_length"], entry["source"], entry["webrtc"], entry["reason"]) == ("H.264", 50, "provision_isr", "unknown", "b_frames_unknown")
    # the verdict never read it (live 2026-10-04: baseLine reported for a High stream)
    assert px.webrtc_verdict("H.264", "baseline") == px.webrtc_verdict("H.264", None) == px.webrtc_verdict("H.264", "high")


def test_discovery_and_the_encoding_editor_after_the_registry_fix(pworld):
    app, c, s, cid = pworld
    with app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM cameras WHERE id = ?", (cid,)).fetchone()
    enc = json.loads(row["capabilities_json"])["encoding"]
    # the fake recorder: main H.265 "mainProfile", sub H.264 "baseLine" (what the real units report whatever they send)
    assert enc["main"]["profile"] is None and enc["main"]["profile_setting"] == "main"
    assert enc["sub"]["profile"] is None and enc["sub"]["profile_setting"] == "baseline"
    assert (enc["main"]["codec"], enc["sub"]["codec"]) == ("H.265", "H.264"), "the codecs (what the live fix reads) are unchanged"
    from smplwise.services import nvr_settings

    shown = {x["role"]: x["profile"] for x in nvr_settings._registry_streams(row, 1)}
    assert shown == {"main": "main", "sub": "baseline"}, "the encoding editor's offline view still shows the recorder's setting"


def test_registry_encoding_of_a_written_item_carries_the_setting_aside():
    from smplwise.services.recorders.provision_isr import ProvisionIsrAdapter

    item = ("<item id=\"0\"><name><![CDATA[rtsp://h/chID=1&streamType=main]]></name><resolution>2592x1520</resolution><frameRate>25</frameRate>"
            "<bitRateType>VBR</bitRateType><maxBitRate>4096</maxBitRate><encodeType>h264</encodeType><encodeLevel>baseLine</encodeLevel>"
            "<quality>higher</quality><GOP>50</GOP></item>")
    parsed = ProvisionIsrAdapter.parse_element(item)
    assert parsed["profile"] == "baseline", "the adapter's own reading (the encoding editor) keeps the setting as its profile"
    reg = ProvisionIsrAdapter.registry_encoding(item)
    assert reg is not None and reg["codec"] == "H.264" and reg["profile"] is None and reg["profile_setting"] == "baseline"


# ------------------------------------------------------------------------------------------------ the codec guard of the live source

GUARD_URL = "rtsp://nvr.test:554/chID=4&streamType=main"


def test_guard_agree_disagree_and_unknown(settings):
    key = ("nvr-1", 4, "main")
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "h265") == "h265", "nothing seen yet: the registry's codec, as COLOR-FLAG-2620 built it"
    ce.observe_codec(key, "hevc", "producer")
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "H.265") == "H.265", "seen, and it agrees"
    ce.observe_codec(key, "h264", "delivered")
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "h265") is None, "seen as another codec: no filter (the wrong one stops the stream)"
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "H.264") == "H.264"
    assert vendor_io.live_fix_codec("nvr-1", 4, "sub", "h265") == "h265", "each stream of a camera is its own"
    assert vendor_io.live_fix_codec("nvr-2", 4, "main", "h265") == "h265", "and each recorder's"
    ce.observe_codec(key, None, "producer")
    ce.observe_codec(key, "", "delivered")
    assert ce.observed_codec(key) == "h264", "an unknown codec never clears what was seen"
    for registry in (None, "", "mjpeg", "mpeg4"):  # unknown at build time: no filter, as before
        assert vendor_io.color_fix_params(vendor_io.live_fix_codec("nvr-1", 4, "main", registry)) == []
    s = settings_for(settings)
    assert vendor_io.go2rtc_source(s, GUARD_URL, vendor_io.live_fix_codec("nvr-1", 4, "main", "h265")) == f"ffmpeg:{GUARD_URL}#video=copy#backchannel=0"


def test_the_guard_sees_only_the_cameras_own_live_stream(tmp_path):
    from smplwise.services import go2rtc as g2

    key = ("nvr-1", 4, "main")
    info = lambda codec: g2.StreamInfo(name="x", sources=[], online=True, video_codec=codec)  # noqa: E731
    ce.note_listing({"smplwise_nvr-1_ch4_main_h264": info("h264"),  # the H.264 transcode of an H.265 stream: another codec by design
                     "smplwise_ha_door_main": info("h264"), "smplwise_cam_x1_main": info("h264"), "intercom_door_1": info("h264"),
                     "smplwise_nvr-1_ch4_main": info(None)})
    assert ce.observed_codec(key) is None
    probe = ce.InitProbe("smplwise_nvr-1_ch4_main_h264")
    assert probe.feed(make_init("h264", "h264_bad")) is False
    assert ce.observed_codec(key) is None and ce.readings()[key]["delivered"]["bad_colour"], "a variant's colour counts, its codec does not"
    ex._ColourCheck(True, key).args_for(_write(tmp_path, "old.ps", make_ts("h264", "h264_bad")))
    assert ce.observed_codec(key) is None, "an export is never a codec observation (an old recording may be another codec)"
    ce.note_listing({"smplwise_nvr-1_ch4_main": info("hevc")})
    assert ce.observed_codec(key) == "h265"
    ce.note_listing(None)
    ce.note_listing({"smplwise_nvr-1_ch4_main": object()})  # never raises
    ce.note_listing(["not", "a", "listing"])
    assert ce.observed_codec(key) == "h265"


class MiniGo2rtc:
    """go2rtc's stream API in memory, for the real `Go2rtc` adapter: a stream's producer reports the codec the camera really sends -
    unless its colour filter is for the other codec (ffmpeg exits: no producer codec, no video)."""

    def __init__(self, real: str):
        self.real = real
        self.streams: dict[str, str] = {}
        self.writes: list[str] = []

    def handler(self, request):
        import httpx

        if request.method == "GET":
            return httpx.Response(200, json={n: {"producers": [self._producer(s)]} for n, s in self.streams.items()})
        if request.method == "DELETE":
            self.streams.pop(request.url.params["src"], None)
            return httpx.Response(200)
        name, src = request.url.params["name"], request.url.params["src"]
        self.streams[name] = src
        self.writes.append(src)
        return httpx.Response(200)

    def _producer(self, src: str) -> dict:
        wrong = ("hevc_metadata" in src and self.real == "h264") or ("h264_metadata" in src and self.real == "h265")
        return {"url": src} if wrong else {"url": src, "receivers": [{"codec": {"codec_name": self.real, "codec_type": "video"}}]}


@pytest.fixture()
def mini(settings, monkeypatch):
    import httpx

    from smplwise.services import go2rtc as g2

    def make(real: str):
        m = MiniGo2rtc(real)
        monkeypatch.setattr(g2.Go2rtc, "_client_for", lambda self, timeout_s: httpx.Client(base_url=self.base, transport=httpx.MockTransport(m.handler)))
        s = replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
        client = g2.Go2rtc(s)
        name = "smplwise_nvr-1_ch4_main"

        def sync(registry: str | None) -> str:
            """What the stream sync and the live open both do now: read the listing they fetch anyway, build the source (the guard of
            LiveSources.url), ensure it with that listing."""
            listed = client.list_streams()
            return client.ensure_stream(name, vendor_io.go2rtc_source(s, GUARD_URL, vendor_io.live_fix_codec("nvr-1", 4, "main", registry)), streams=listed)

        return m, sync, name

    return make


def test_agreeing_stream_keeps_its_filter_and_is_written_once(mini):
    m, sync, name = mini("h264")
    assert sync("h264") == "created" and "h264_metadata" in m.streams[name]
    assert [sync("h264") for _ in range(3)] == ["unchanged"] * 3, "go2rtc's producer agrees: the same source, never rewritten"
    assert ce.observed_codec(("nvr-1", 4, "main")) == "h264", "the producer codec came from the listings the sync makes anyway"
    assert len(m.writes) == 1


def test_a_running_stream_seen_as_another_codec_never_gets_the_wrong_filter(mini):
    """go2rtc still runs the 2.61 source (no filter); the registry says H.265 but the camera sends H.264 (a stale registry). The
    listing read before the source is built shows H.264, so the H.265 filter - which would stop the stream - is never written."""
    m, sync, name = mini("h264")
    m.streams[name] = f"ffmpeg:{GUARD_URL}#video=copy#backchannel=0"
    assert [sync("h265") for _ in range(3)] == ["unchanged"] * 3
    assert m.writes == [] and "metadata" not in m.streams[name]


def test_unknown_at_build_time_then_a_later_reading_corrects_it_once(mini, settings):
    """Nothing seen yet: today's source (the registry's filter). The stream does not play (the wrong codec), so go2rtc reports no codec
    and nothing changes. A later reading of the stream disagrees: the next sync drops the filter - one rewrite - and then holds, because
    the unfiltered stream keeps being seen with its real codec. The registry corrected by discovery brings the right filter, once."""
    m, sync, name = mini("h264")
    key = ("nvr-1", 4, "main")
    assert sync("h265") == "created" and "hevc_metadata" in m.streams[name]
    assert [sync("h265") for _ in range(2)] == ["unchanged"] * 2 and ce.observed_codec(key) is None, "a dead stream says nothing"
    ce.observe_codec(key, "h264", "delivered")  # a later reading (e.g. a viewer's MSE init segment) disagrees
    assert sync("h265") == "updated" and "metadata" not in m.streams[name]
    assert [sync("h265") for _ in range(4)] == ["unchanged"] * 4, "no flapping: the producer keeps reporting H.264"
    assert ce.observed_codec(key) == "h264"
    assert sync("h264") == "updated" and "h264_metadata" in m.streams[name], "the registry now agrees: the filter is back"
    assert [sync("h264") for _ in range(3)] == ["unchanged"] * 3
    assert len(m.writes) == 3


def test_the_live_open_reads_the_listing_before_it_builds(settings, monkeypatch, mini):
    """routers/media.ensure_camera_stream with the real go2rtc adapter: the listing it fetches anyway is read first, so the guard sees
    the running stream's codec on the very first open."""
    from smplwise.routers import media

    m, _sync, name = mini("h264")
    m.streams[name] = f"ffmpeg:{GUARD_URL}#video=copy#backchannel=0"

    class Adapter:
        def live_source(self, channel, profile):
            return GUARD_URL

    monkeypatch.setattr(vendor_io, "adapter", lambda s, rid: Adapter())
    monkeypatch.setattr(vendor_io, "_enabled", lambda s: None)
    monkeypatch.setattr("smplwise.recorder_scope.camera_settings", lambda s, cam: s)
    s = replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
    cam = {"id": "c4", "recorder_id": "nvr-1", "channel": 4, "main_track": 4,
           "capabilities_json": json.dumps({"encoding": {"main": {"codec": "H.265"}, "sub": {"codec": "H.264"}}})}
    assert media.ensure_camera_stream(s, cam, "main") == name
    assert m.writes == [], "the H.265 filter was never written over the running H.264 stream"


def test_live_sources_and_playback_apply_the_guard(settings, monkeypatch):
    from smplwise.services import playback as pb

    class Adapter:
        def live_source(self, channel, profile):
            return GUARD_URL

    monkeypatch.setattr(vendor_io, "adapter", lambda s, rid: Adapter())
    monkeypatch.setattr(vendor_io, "_enabled", lambda s: None)
    s = settings_for(settings)
    assert "hevc_metadata" in vendor_io.LiveSources().url(s, "nvr-1", 4, "main", "h265")
    ce.observe_codec(("nvr-1", 4, "main"), "h264", "producer")
    assert "metadata" not in vendor_io.LiveSources().url(s, "nvr-1", 4, "main", "h265")
    assert "hevc_metadata" in vendor_io.LiveSources().url(s, "nvr-1", 4, "sub", "h265")
    cam = {"id": "c4", "recorder_id": "nvr-1", "channel": 4, "main_track": 4, "capabilities_json": json.dumps({"encoding": {"main": {"codec": "H.265"}}})}
    assert pb._recording_codec(cam) is None, "the recording of a main stream seen as H.264 gets no H.265 filter either"
    assert pb._recording_codec({**cam, "channel": 5}) == "h265"


def test_health_reports_a_live_disagreement_as_mismatch(settings):
    conn = _cams_db()  # c2: registry main H.265
    prov = settings_for(settings)
    ce.observe_codec(("nvr-1", 2, "main"), "h264", "producer")
    got = ce.findings(conn, prov)
    assert [(f["camera_id"], f["stage"], f["codec"], f["reason"]) for f in got] == [("c2", "codec", "h264", "mismatch")], \
        "the guard withholds the fix: said even before a colour reading"
    ce.record(("nvr-1", 2, "main"), _facts("h264_bad"), "delivered")
    assert [(f["stage"], f["reason"], f["vui"]) for f in ce.findings(conn, prov)] == [("delivered", "mismatch", "0/0/0")]
    ce.record(("nvr-1", 2, "main"), _facts("h264_709"), "delivered")
    assert ce.findings(conn, prov) == [], "viewers get a clean stream: nothing to say"
    ce.reset()
    ce.observe_codec(("nvr-1", 2, "main"), "h265", "producer")  # agrees: nothing
    assert ce.findings(conn, prov) == []
    ce.observe_codec(("nvr-1", 2, "main"), "h264", "producer")
    assert ce.findings(conn, settings_for(settings, color_fix="off")) == [], "with the fix off the guard has nothing to withhold"
    check = health_report._colour_check(prov, conn)
    assert check["meta"]["reasons"] == ["mismatch"] and "Run camera discovery" in localize(check["detail"], "en")


def test_a_go2rtc_failure_at_the_early_listing_changes_nothing(settings, monkeypatch):
    """The live open: go2rtc does not answer the early listing -> the source is built and ensured exactly as before (ensure_stream
    lists and reports go2rtc's failure itself). The stream sync: the failure is kept and raised where the listing is first needed -
    one request, the same error."""
    from smplwise.errors import ApiError
    from smplwise.routers import media
    from smplwise.services import autosync
    from smplwise.services import go2rtc as g2

    calls: list[tuple] = []

    class Down(g2.Go2rtc):
        def list_streams(self):
            calls.append(("list",))
            raise ApiError(503, "media_unavailable", "down", retryable=True)

        def ensure_stream(self, name, src, check=None, streams=None):
            calls.append(("ensure", name, streams))
            return "created"

    class Adapter:
        def live_source(self, channel, profile):
            return GUARD_URL

    monkeypatch.setattr(g2, "Go2rtc", Down)
    monkeypatch.setattr(vendor_io, "adapter", lambda s, rid: Adapter())
    monkeypatch.setattr(vendor_io, "_enabled", lambda s: None)
    monkeypatch.setattr("smplwise.recorder_scope.camera_settings", lambda s, cam: s)
    s = replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
    cam = {"id": "c4", "recorder_id": "nvr-1", "channel": 4, "main_track": 4, "capabilities_json": json.dumps({"encoding": {"main": {"codec": "H.264"}}})}
    assert media.ensure_camera_stream(s, cam, "main") == "smplwise_nvr-1_ch4_main"
    assert calls == [("list",), ("ensure", "smplwise_nvr-1_ch4_main", None)]

    calls.clear()
    conn = _cams_db()
    monkeypatch.setattr(autosync, "unlocked", lambda c: __import__("contextlib").nullcontext())
    with pytest.raises(ApiError) as err:
        autosync.ensure_streams(s, conn, reason="manual")
    assert err.value.code == "media_unavailable" and calls.count(("list",)) == 1


# ------------------------------------------------------------------------------------------------ review follow-ups (2.62.1)


def _two_ts_files(tmp_path: Path) -> tuple[Path, ex.Payload, list[ex.ExportFile], dict]:
    d = tmp_path / "job"
    d.mkdir()
    files = [ex.ExportFile(name=f"f{i}", start_at="2026-10-04T09:00:00Z", end_at="2026-10-04T09:05:00Z", start_raw="", end_raw="", size=None, state="downloaded")
             for i in range(2)]
    (d / "000.ps").write_bytes(make_ts("h264", "h264_bad"))
    (d / "001.ps").write_bytes(make_ts("h265", "h265_bad"))
    payload = ex.Payload(files=files, estimate_bytes=None, timezone="Asia/Jerusalem", coverage="full")
    row = {"requested_from": "2026-10-04T09:00:00Z", "requested_to": "2026-10-04T09:05:00Z", "camera_id": "c1", "camera_name": "Gate"}
    return d, payload, files, row


def test_a_failing_colour_filter_retries_once_without_it_and_the_manifest_says_so(tmp_path, monkeypatch):
    """L3: the remux with the filter fails (ffmpeg refuses the bitstream filter) -> the same file once more without it; the export stays
    an MP4, the other file keeps its fix, and the manifest counts the file and says the description was kept."""
    calls: list[list[str]] = []

    def fake_ffmpeg(ff, args, cwd=None):
        calls.append(args)
        if any(a.endswith("h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1") for a in args):
            Path(args[-1]).write_bytes(b"half")  # a partial output the retry must not keep
            raise RuntimeError("ffmpeg failed (1): Error initializing bitstream filter")
        Path(args[-1]).write_bytes(b"\x00" * 64)

    monkeypatch.setattr(ex, "_ffmpeg", fake_ffmpeg)
    monkeypatch.setattr(ex, "ffmpeg_path", lambda: "ffmpeg")
    d, payload, files, row = _two_ts_files(tmp_path)
    ex.WORKER._finish("j-l3", d, payload, files, row, ts=True, fix_colour=True, stream_key=("nvr-1", 1, "main"))
    remux = [a for a in calls if a[:2] == ["-f", "mpegts"]]
    assert len(remux) == 3, "file 1 with the filter, file 1 again without it, file 2 with its own filter"
    assert "-bsf:v" in remux[0] and "-bsf:v" not in remux[1] and remux[1][remux[1].index("-c:v") + 1] == "copy"
    assert remux[2][remux[2].index("-c:v"):remux[2].index("-c:v") + 4] == ["-c:v", "copy", *vendor_io.color_fix_ffmpeg_args("h265")]
    assert (payload.remux, payload.container, payload.output) == ("done", "mp4", "clip.mp4")
    assert all(f.state == "remuxed" for f in files)
    manifest = json.loads((d / "manifest.json").read_text(encoding="utf-8"))
    col = manifest["colour"]
    assert (col["bad_colour_files"], col["fixed_files"], col["filter_failed_files"]) == (2, 1, 1)
    notes = " ".join(manifest["notes"])
    assert "rewrote the description to BT.709" in notes and "bitstream filter failed on 1 file(s)" in notes and "kept as recorded" in notes


def test_a_remux_that_fails_without_the_filter_too_is_the_old_raw_fallback(tmp_path, monkeypatch):
    calls: list[list[str]] = []

    def broken(ff, args, cwd=None):
        calls.append(args)
        raise RuntimeError("ffmpeg failed (1): broken input")

    monkeypatch.setattr(ex, "_ffmpeg", broken)
    monkeypatch.setattr(ex, "ffmpeg_path", lambda: "ffmpeg")
    d, payload, files, row = _two_ts_files(tmp_path)
    with pytest.raises(RuntimeError):
        ex.WORKER._finish("j-l3b", d, payload, files, row, ts=True, fix_colour=True, stream_key=None)
    assert len(calls) == 2 and "-bsf:v" in calls[0] and "-bsf:v" not in calls[1], "exactly one retry, then the caller's raw fallback"


def test_a_clean_file_is_never_retried(tmp_path, monkeypatch):
    calls: list[list[str]] = []

    def broken(ff, args, cwd=None):
        calls.append(args)
        raise RuntimeError("ffmpeg failed (1)")

    monkeypatch.setattr(ex, "_ffmpeg", broken)
    monkeypatch.setattr(ex, "ffmpeg_path", lambda: "ffmpeg")
    d, payload, files, row = _two_ts_files(tmp_path)
    (d / "000.ps").write_bytes(make_ts("h264", "h264_709"))
    with pytest.raises(RuntimeError):
        ex.WORKER._finish("j-l3c", d, payload, files, row, ts=True, fix_colour=True, stream_key=None)
    assert len(calls) == 1, "no filter, nothing to drop: the failure goes straight to the caller as before"


@pytest.mark.parametrize("name, key", [
    ("smplwise_site_a_ch4_main", ("site_a", 4, "main")),
    ("smplwise_nvr.2_ch1_sub", ("nvr.2", 1, "sub")),
    ("smplwise_b_1.x-y_ch12_main", ("b_1.x-y", 12, "main")),
])
def test_recorder_ids_with_every_character_go2rtc_allows(name, key):
    """L4: go2rtc.NAME_RE takes `_` and `.`; a recorder id with them must still be guarded (it was silently not)."""
    from smplwise.services import go2rtc as g2

    assert g2.stream_name(key[0], key[1], key[2]) == name
    assert ce.key_of(name) == key and ce.own_stream(name) == key
    assert ce.key_of(f"{name}_h264") == key and ce.own_stream(f"{name}_h264") is None, "a transcode variant is not the camera's own stream"
    assert ce.key_of(f"{name}_v.2") == key
    ce.observe_codec(ce.own_stream(name), "hevc", "producer")
    assert ce.observed_codec(key) == "h265"


def test_the_health_summary_reads_the_cameras_only_when_something_changed(settings, monkeypatch):
    """L5: the summary's colour item reads the camera rows once per change (or SUMMARY_CACHE_S), not on every poll."""
    conn = _cams_db()
    prov = settings_for(settings)
    runs: list[int] = []
    real = ce.findings
    monkeypatch.setattr(ce, "findings", lambda c, s: runs.append(1) or real(c, s))
    assert ce.summary_findings(conn, prov) == [] and runs == [], "nothing seen: no query at all"
    ce.observe_codec(("nvr-1", 1, "main"), "h264", "producer")  # agrees with the registry: no finding
    assert ce.summary_findings(conn, prov, now=100.0) == [] and len(runs) == 1
    for _ in range(5):  # the next listings repeat the same codec: same generation, no new query
        ce.observe_codec(("nvr-1", 1, "main"), "h264", "producer")
        assert ce.summary_findings(conn, prov, now=110.0) == []
    assert len(runs) == 1
    ce.observe_codec(("nvr-1", 2, "main"), "h264", "producer")  # registry H.265: a new observation is seen at once
    assert [f["reason"] for f in ce.summary_findings(conn, prov, now=111.0)] == ["mismatch"] and len(runs) == 2
    assert [f["reason"] for f in ce.summary_findings(conn, prov, now=111.0 + ce.SUMMARY_CACHE_S - 1)] == ["mismatch"] and len(runs) == 2
    # a camera change without a new observation: seen once the copy is SUMMARY_CACHE_S old
    conn.execute("UPDATE cameras SET enabled = 0 WHERE id = 'c2'")
    assert ce.summary_findings(conn, prov, now=111.0 + ce.SUMMARY_CACHE_S + 1) == [] and len(runs) == 3
    ce.record(("nvr-1", 1, "main"), _facts("h264_bad"), "delivered")  # a new reading moves the generation
    assert [f["reason"] for f in ce.summary_findings(conn, prov, now=150.0)] == ["pending"] and len(runs) == 4
    assert [f["reason"] for f in ce.summary_findings(conn, settings_for(settings, color_fix="off"), now=150.0)] == ["off"], "other settings: own copy"
    ce.reset()
    assert ce.summary_findings(conn, prov) == []
    # the full report is always fresh, the summary goes through the copy
    ce.observe_codec(("nvr-1", 2, "main"), "h264", "producer")
    conn.execute("UPDATE cameras SET enabled = 1 WHERE id = 'c2'")
    runs.clear()
    health_report._colour_findings(prov, conn, summary=True)
    health_report._colour_findings(prov, conn, summary=True)
    health_report._colour_findings(prov, conn)
    health_report._colour_findings(prov, conn)
    assert len(runs) == 3


# ------------------------------------------------------------------------------------------------ M1: the cold start of the codec guard
#
# After a restart nothing is observed, so the first build takes the registry's codec. A stale registry gives the filter of the wrong
# codec: ffmpeg exits, go2rtc never attaches a consumer (it does so only once a producer started), so its listing shows the stream with
# no consumer and no codec - exactly like an idle one - and the guard of section 4 never learns. What a live viewer's socket says does:
# go2rtc answers with an error frame instead of its `mse` / `webrtc/answer`. That outcome, for a stream this process built WITH the
# filter, is the suspect evidence; the next build leaves the filter out; a bounded retry brings a correct filter back.

BSF_ERROR = ("streams: exec/rtsp\n[hevc_metadata @ 0x1] Codec 'h264' (27) is not supported by the bitstream filter 'hevc_metadata'. "
             "Supported codecs are: hevc (173)\nError opening output files: Invalid argument")
NO_BSF_ERROR = "streams: exec/rtsp\n[vost#0:0/copy @ 0x1] Unknown bitstream filter h264_metadata\nError opening output files: Option not found"
EXIT_ERROR = "streams: exec/rtsp: exit status 234"
UNMATCHED = "streams: codecs not matched: video:H265 => video:H264"
INPUT_ERRORS = ("streams: exec/rtsp\n[rtsp @ 0x1] method DESCRIBE failed: 401 Unauthorized",
                "streams: exec/rtsp\n[tcp @ 0x1] Connection to tcp://<host> failed: Connection timed out",
                "streams: exec/rtsp\n[tcp @ 0x1] Connection to tcp://<host> failed: Connection refused",
                "streams: exec/rtsp\n[rtsp @ 0x1] method DESCRIBE failed: 404 Not Found",
                "streams: exec/rtsp\n[rtsp @ 0x1] method SETUP failed: 453 Not Enough Bandwidth")
KEY4 = ("nvr-1", 4, "main")
NAME4 = "smplwise_nvr-1_ch4_main"
MSE_ANSWER = {"type": "mse", "value": 'video/mp4; codecs="avc1.640033"'}


class Clock:
    def __init__(self) -> None:
        self.t = 1_800_000_000.0

    def __call__(self) -> float:
        return self.t

    def tick(self, s: float) -> float:
        self.t += s
        return self.t


@pytest.fixture()
def clock(monkeypatch):
    c = Clock()
    monkeypatch.setattr(ce, "_now", c)
    return c


def session(stream: str, frames: list[dict], seconds: float, clock: Clock, asked_after: float | None = 0.0) -> dict:
    """One live session as routers/media._live_relay sees it: the viewer's request (`mse`, `asked_after` seconds after the socket opened;
    None: it never asked) and go2rtc's text frames through LiveDiag; at the end, its outcome to the guard (the same call the route makes)."""
    from smplwise.services.live_diag import LiveDiag

    diag = LiveDiag(now=0.0)
    if asked_after is not None:
        diag.up_text(json.dumps({"type": "mse", "value": "avc1.640029,hvc1.1.6.L153.B0,mp4a.40.2"}), now=asked_after)
    for f in frames:
        diag.down_text(json.dumps(f), now=0.5)
    clock.tick(seconds)
    ce.note_session(stream, seconds=seconds, asked_seconds=diag.asked_seconds(now=seconds), **diag.start_outcome())
    return diag.details()


class ViewGo2rtc(MiniGo2rtc):
    """MiniGo2rtc plus a viewer's socket. go2rtc attaches a consumer only once the stream's producer started: a source whose ffmpeg exits
    answers the viewer with an error frame and stays listed with no consumer and no codec - like an idle stream. A stream lists its
    producer codec only while someone watches. `bsf_missing`: an ffmpeg without the metadata filters (every filtered source exits)."""

    def __init__(self, real: str, bsf_missing: bool = False, error: str | None = None):
        super().__init__(real)
        self.bsf_missing = bsf_missing
        self.error = error
        self.watching: set[str] = set()

    def dead(self, src: str) -> bool:
        wrong = ("hevc_metadata" in src and self.real == "h264") or ("h264_metadata" in src and self.real == "h265")
        return wrong or (self.bsf_missing and "_metadata" in src)

    def handler(self, request):
        import httpx

        if request.method == "GET":
            return httpx.Response(200, json={n: self._entry(n, s) for n, s in self.streams.items()})
        if request.method == "DELETE":
            self.watching.discard(request.url.params["src"])  # go2rtc drops the stream's consumers with it
        return super().handler(request)

    def _entry(self, name: str, src: str) -> dict:
        if self.dead(src) or name not in self.watching:
            return {"producers": [{"url": src}], "consumers": None}
        return {"producers": [{"url": src, "receivers": [{"codec": {"codec_name": self.real, "codec_type": "video"}}]}], "consumers": [{"type": "MSE"}]}

    def frames(self, name: str) -> list[dict]:
        src = self.streams[name]
        if self.dead(src):
            return [{"type": "error", "value": self.error or (NO_BSF_ERROR if self.bsf_missing else BSF_ERROR)}]
        self.watching.add(name)
        return [MSE_ANSWER]


@pytest.fixture()
def mview(settings, monkeypatch, clock):
    import httpx

    from smplwise.services import go2rtc as g2

    class Adapter:
        def live_source(self, channel, profile):
            return GUARD_URL

    monkeypatch.setattr(vendor_io, "adapter", lambda s, rid: Adapter())
    monkeypatch.setattr(vendor_io, "_enabled", lambda s: None)

    def make(real: str, **kw):
        m = ViewGo2rtc(real, **kw)
        monkeypatch.setattr(g2.Go2rtc, "_client_for", lambda self, timeout_s: httpx.Client(base_url=self.base, transport=httpx.MockTransport(m.handler)))
        s = replace(settings_for(settings), go2rtc_url="http://go2rtc.test:1984")
        client = g2.Go2rtc(s)

        def sync(registry: str | None) -> str:
            """The stream sync / live open: the listing they fetch anyway, the source from LiveSources.url (the one builder), ensure."""
            listed = client.list_streams()
            return client.ensure_stream(NAME4, vendor_io.LiveSources().url(s, "nvr-1", 4, "main", registry), streams=listed)

        def view(seconds: float = 2.0, stream: str = NAME4) -> dict:
            return session(stream, m.frames(NAME4), seconds, clock)

        return m, sync, view

    return make


def test_cold_start_with_a_stale_registry_drops_the_filter_after_one_failed_view(mview, clock, settings):
    """NMC 08.12: the registry said H.265 for a channel that sends H.264. After a restart nothing is observed: the first build carries
    the H.265 filter and the stream is dead; the listings cannot tell (no consumer, no codec, as for an idle stream). The first viewer's
    socket gets go2rtc's error naming the bitstream filter: the next build leaves the filter out and the stream plays; once seen as H.264
    the normal guard holds it (no flapping); discovery's corrected registry brings the right filter back."""
    m, sync, view = mview("h264")
    assert sync("h265") == "created" and "hevc_metadata" in m.streams[NAME4]
    assert [sync("h265") for _ in range(2)] == ["unchanged"] * 2 and ce.observed_codec(KEY4) is None, "dead or idle: the listing cannot tell"
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "h265") == "h265"
    d = view(2.0)
    assert d["transport"] is None and d["upstream_error"] == "codecs"
    assert vendor_io.live_fix_codec("nvr-1", 4, "main", "h265") is None, "ffmpeg said its bitstream filter failed: held off at once"
    assert vendor_io.live_fix_codec("nvr-1", 4, "sub", "h265") == "h265" and vendor_io.live_fix_codec("nvr-1", 4, "main", "h264") == "h264", \
        "only that stream, and only the filter that failed"
    assert sync("h265") == "updated" and "metadata" not in m.streams[NAME4], "one rewrite, the source otherwise unchanged"
    assert m.streams[NAME4] == f"ffmpeg:{GUARD_URL}#video=copy#backchannel=0"
    assert view(30.0)["transport"] == "mse", "the stream plays (with the recorder's colour flag)"
    assert sync("h265") == "unchanged" and ce.observed_codec(KEY4) == "h264", "the listing made anyway now shows the real codec"
    clock.tick(30 * 86400.0)
    assert [sync("h265") for _ in range(4)] == ["unchanged"] * 4, "no flapping: seen as H.264 while the registry says H.265"
    assert sync("h264") == "updated" and "h264_metadata" in m.streams[NAME4], "discovery corrected the registry: the right filter"
    assert view(30.0)["transport"] == "mse" and [sync("h264") for _ in range(3)] == ["unchanged"] * 3
    assert len(m.writes) == 3


def test_a_correct_registry_keeps_its_filter(mview, clock):
    m, sync, view = mview("h264")
    assert sync("h264") == "created" and "h264_metadata" in m.streams[NAME4]
    for _ in range(5):
        assert view(60.0)["transport"] == "mse"
        assert sync("h264") == "unchanged"
        clock.tick(3600.0)
    assert len(m.writes) == 1 and ce.guard_view(KEY4)["suspect"] is None


def test_an_unexplained_failure_withholds_only_after_N_seconds_of_failing(mview, clock):
    """go2rtc's error without ffmpeg's words (`exit status 234`): a suspect only once the stream has failed for SUSPECT_AFTER_S with no
    start in between - the player's retries (3 s, 6 s, 12 s ...) get there; one failed attempt does not."""
    assert ce.SUSPECT_AFTER_S == 15.0
    m, sync, view = mview("h264", error=EXIT_ERROR)
    sync("h265")
    view(2.0)
    assert not ce.withheld(KEY4, "h265")
    clock.tick(5.0)
    view(2.0)  # failing for 9 s
    assert not ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["failing_since"] is not None
    clock.tick(5.0)
    view(2.0)  # failing for 16 s
    assert ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["suspect"]["why"] == "failed"
    assert sync("h265") == "updated" and "metadata" not in m.streams[NAME4]


def test_a_socket_that_waits_N_seconds_without_an_answer_is_evidence_and_a_short_one_is_not(clock):
    ce.note_build(KEY4, "h265")
    session(NAME4, [], 4.0, clock)  # the viewer left before go2rtc answered: says nothing
    clock.tick(60.0)
    session(NAME4, [], 4.0, clock)
    assert not ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["failing_since"] is None
    session(NAME4, [], ce.SUSPECT_AFTER_S, clock)  # go2rtc kept the viewer waiting SUSPECT_AFTER_S: the stream did not start
    assert ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["suspect"]["why"] == "no_answer"


def test_m2_only_the_time_since_the_viewer_asked_counts_an_idle_or_stalled_client_is_no_evidence(clock):
    """Review 2630 M2: `no_answer` counted from the socket's OPEN - a client that opened the socket and never sent its `mse` / WebRTC
    request (a stalled tab, a background page, a player that gave up before asking) waited SUSPECT_AFTER_S "without an answer" and marked
    the colour filter suspect though go2rtc was never asked. Now only the time since the request was forwarded upstream counts."""
    ce.note_build(KEY4, "h265")
    for _ in range(ce.MAX_TRIES + 1):  # never asked: no evidence, however long the socket stays open
        session(NAME4, [], 120.0, clock, asked_after=None)
        clock.tick(60.0)
    assert not ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["failing_since"] is None and ce.guard_view(KEY4)["suspect"] is None
    session(NAME4, [], 40.0, clock, asked_after=30.0)  # open 40 s, but asked only 10 s before it closed: the viewer left
    assert not ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["failing_since"] is None
    clock.tick(60.0)
    session(NAME4, [], 60.0, clock, asked_after=60.0 - ce.SUSPECT_AFTER_S)  # asked, and kept waiting SUSPECT_AFTER_S: the stream did not start
    assert ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["suspect"]["why"] == "no_answer"
    # an error frame is still evidence without the request seen (go2rtc said why it did not start)
    ce.reset()
    ce.note_build(KEY4, "h265")
    session(NAME4, [{"type": "error", "value": BSF_ERROR}], 2.0, clock, asked_after=None)
    assert ce.withheld(KEY4, "h265") and ce.guard_view(KEY4)["suspect"]["why"] == "filter"


def test_m2_live_diag_notes_the_viewers_first_stream_request_only():
    from smplwise.services.live_diag import LiveDiag

    d = LiveDiag(now=0.0)
    assert d.asked_seconds(now=30.0) is None
    for other in ('{"type":"webrtc/candidate","value":"candidate:1"}', "not json", "[]", '{"type":"ping"}', '{"value":"mse"}'):
        d.up_text(other, now=1.0)
    assert d.asked_seconds(now=30.0) is None, "only the stream request counts"
    d.up_text('{"type":"mse","value":"avc1.640029"}', now=5.0)
    d.up_text('{"type":"webrtc/offer","value":"v=0"}', now=20.0)  # a second request: the first one counts
    assert d.asked_seconds(now=30.0) == 25.0
    d = LiveDiag(now=0.0)
    d.up_text('{"type":"webrtc/offer","value":"v=0"}', now=2.0)
    assert d.asked_seconds(now=3.0) == 1.0
    d = LiveDiag(now=0.0)
    d.up_text('{"type":"webrtc","value":"v=0"}', now=2.0)  # go2rtc's older single-message WebRTC request
    assert d.asked_seconds(now=2.0) == 0.0


def test_m2_the_relay_hands_the_viewers_frames_to_the_observer_after_forwarding_them():
    import websockets

    got: list[str | bytes] = []

    class Browser:
        def __init__(self):
            self.queue = [{"type": "websocket.receive", "text": '{"type":"mse","value":"avc1.640029"}'}, {"type": "websocket.receive", "bytes": b"\x01\x02"}]

        async def send_bytes(self, b):
            pass

        async def send_text(self, t):
            pass

        async def receive(self):
            if self.queue:
                return self.queue.pop(0)
            await asyncio.sleep(3600)

    async def go(observer):
        async def handler(ws):
            got.append(await ws.recv())
            got.append(await ws.recv())

        async with websockets.serve(handler, "127.0.0.1", 0) as server:
            port = server.sockets[0].getsockname()[1]
            from smplwise.services.relay import relay_ws

            return await relay_ws(Browser(), f"ws://127.0.0.1:{port}/api/ws?src=x", {}, lambda n: None, on_up=observer)

    seen: list[str | bytes] = []
    assert asyncio.run(go(seen.append)) == "upstream_closed"
    assert got == ['{"type":"mse","value":"avc1.640029"}', b"\x01\x02"] and seen == got, "forwarded unchanged, then observed"
    got.clear()

    def boom(payload):
        raise RuntimeError("an observer bug")

    assert asyncio.run(go(boom)) == "upstream_closed" and got == ['{"type":"mse","value":"avc1.640029"}', b"\x01\x02"], "an observer that raises never breaks the relay"


def test_m2_the_live_route_reports_when_the_viewer_asked(live, monkeypatch):
    from smplwise.routers import media

    c, cam, calls = live
    noted: list[dict] = []
    monkeypatch.setattr(ce, "note_session", lambda stream, **kw: noted.append(kw))
    ask = [True]

    async def relay(websocket, upstream_url, headers, on_down, should_stop=None, on_text=None, **kw):
        calls.append({"src": upstream_url.rsplit("src=", 1)[1], **kw})
        if ask[0]:
            kw["on_up"]('{"type":"mse","value":"avc1.640029"}')
        return "client_closed"

    def wait_for(cond) -> None:
        deadline = time.monotonic() + 5
        while not cond() and time.monotonic() < deadline:
            time.sleep(0.02)

    monkeypatch.setattr(media, "relay_ws", relay)
    with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=main"):
        wait_for(lambda: noted)
    # (two clocks: the session's wall-clock seconds and the request's monotonic time - only "asked, a moment ago" is compared)
    assert len(noted) == 1 and noted[0]["asked_seconds"] is not None and 0.0 <= noted[0]["asked_seconds"] < 5.0
    ask[0] = False
    with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=main"):
        wait_for(lambda: len(noted) == 2)
    assert len(noted) == 2 and noted[1]["asked_seconds"] is None, "a viewer that never asked: no time without an answer is counted"


def test_a_start_clears_the_failing_clock(clock):
    ce.note_build(KEY4, "h264")
    session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
    clock.tick(10.0)
    session(NAME4, [MSE_ANSWER], 30.0, clock)  # it started (a camera blip): the clock starts over
    clock.tick(2.0)
    session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
    assert not ce.withheld(KEY4, "h264")
    ce.observe_codec(KEY4, "h264", "producer")  # so does a listing that shows the producer's codec
    assert ce.guard_view(KEY4)["failing_since"] is None
    clock.tick(20.0)
    session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
    assert not ce.withheld(KEY4, "h264")


def test_the_recorder_side_failing_never_withholds_the_filter(clock):
    """A refused login, a timeout, a refused connection, a wrong path, no bandwidth: ffmpeg failed on its INPUT, before its output and
    the filter - the unfiltered stream would fail the same way. go2rtc's `codecs not matched` means its producer RAN (the viewer's
    browser does not take that codec): the filter worked."""
    ce.note_build(KEY4, "h264")
    for _ in range(3):
        for text in INPUT_ERRORS:
            session(NAME4, [{"type": "error", "value": text}], 5.0, clock)
            clock.tick(20.0)
    assert not ce.withheld(KEY4, "h264") and ce.guard_view(KEY4)["suspect"] is None
    session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
    clock.tick(20.0)
    session(NAME4, [{"type": "error", "value": UNMATCHED}], 2.0, clock)
    assert ce.guard_view(KEY4)["failing_since"] is None, "the producer ran"
    for _ in range(3):  # the add-on's own socket to go2rtc failed (go2rtc down): nothing about the stream
        ce.note_session(NAME4, answered=False, error_class=None, filter_error=False, producer_ran=False, seconds=60.0, upstream_failed=True)
        clock.tick(20.0)
    assert not ce.withheld(KEY4, "h264") and ce.guard_view(KEY4)["failing_since"] is None


def test_the_transcode_variant_counts_for_its_camera_stream(clock):
    """`<stream>_h264` reads our own stream through go2rtc's RTSP server: when that stream is dead the variant's ffmpeg gets a 404 (or a
    dropped connection) from go2rtc itself - evidence for the camera stream, never a recorder-side failure."""
    ce.note_build(KEY4, "h265")
    variant = f"{NAME4}_h264"
    session(variant, [{"type": "error", "value": INPUT_ERRORS[3]}], 2.0, clock)
    assert not ce.withheld(KEY4, "h265")
    clock.tick(15.0)
    session(variant, [{"type": "error", "value": INPUT_ERRORS[3]}], 2.0, clock)
    assert ce.withheld(KEY4, "h265")
    ce.reset()
    ce.note_build(KEY4, "h265")
    session(variant, [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    assert ce.withheld(KEY4, "h265")


def test_a_stream_built_without_the_filter_is_never_suspect(clock):
    for built in (None, "unbuilt"):
        ce.reset()
        if built != "unbuilt":
            ce.note_build(KEY4, built)  # the fix off, the native client, an unknown codec, or already withheld
        for _ in range(3):
            session(NAME4, [{"type": "error", "value": BSF_ERROR}], 20.0, clock)
            clock.tick(20.0)
        assert not ce.withheld(KEY4, "h265") and not ce.withheld(KEY4, "h264")
        assert (ce.guard_view(KEY4) or {}).get("suspect") is None
    for name in ("smplwise_ha_door_main", "smplwise_cam_x1_main", "smplwise_pb_a_b_g1", "intercom_door_1", None):
        ce.note_session(name, answered=False, error_class="other", filter_error=True, producer_ran=False, seconds=60.0)  # never raises


def test_a_filter_that_never_runs_is_retried_twice_then_left_off(mview, clock):
    """The registry's codec is right but the filter fails anyway (here: an ffmpeg without the metadata filters). Each failure holds the
    filter off; a retry comes only after the unfiltered stream was seen with the filter's codec, RETRY_S after the first failure and twice
    that after the second; the third failure leaves it off for this process. Six writes in all, then stable."""
    assert (ce.RETRY_S, ce.MAX_TRIES) == (600.0, 3)
    m, sync, view = mview("h264", bsf_missing=True)
    assert sync("h264") == "created"
    for attempt in (1, 2, 3):
        d = view(2.0)
        assert d["upstream_error"] and ce.withheld(KEY4, "h264") and ce.guard_view(KEY4)["tries"] == attempt
        assert sync("h264") == "updated" and "metadata" not in m.streams[NAME4]
        assert view(60.0)["transport"] == "mse" and sync("h264") == "unchanged" and ce.observed_codec(KEY4) == "h264"
        if attempt == 3:
            break
        wait = ce.RETRY_S * 2 ** (attempt - 1)
        clock.tick(wait - 70.0)
        assert sync("h264") == "unchanged", "not before the back-off"
        clock.tick(10.0)
        assert sync("h264") == "updated" and "h264_metadata" in m.streams[NAME4], f"retry {attempt}"
    clock.tick(90 * 86400.0)
    assert [sync("h264") for _ in range(4)] == ["unchanged"] * 4 and ce.withheld(KEY4, "h264")
    assert len(m.writes) == 6
    assert ce.guard_view(KEY4)["suspect"]["final"] is True


def test_a_retry_needs_the_filter_s_codec_seen_first(clock):
    ce.note_build(KEY4, "h264")
    session(NAME4, [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    clock.tick(10 * ce.RETRY_S)
    assert ce.withheld(KEY4, "h264"), "never seen since (WebRTC viewers, no listing while watched): the working source stays"
    ce.observe_codec(KEY4, "h264", "producer")
    assert not ce.withheld(KEY4, "h264"), "seen with the filter's codec, the back-off long over: retried on the next build"


def test_a_transient_failure_is_retried_and_the_filter_comes_back_for_good(mview, clock):
    """A failure the filter did not cause (the camera dropped out with an unexplained error) holds the filter off; the retry runs, which
    clears the count: a later blip starts again from one try."""
    m, sync, view = mview("h264")
    sync("h264")
    for _ in range(2):
        session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
        clock.tick(14.0)
    assert ce.withheld(KEY4, "h264")
    assert sync("h264") == "updated" and view(60.0)["transport"] == "mse" and sync("h264") == "unchanged"
    clock.tick(ce.RETRY_S)
    assert sync("h264") == "updated" and "h264_metadata" in m.streams[NAME4]
    assert view(60.0)["transport"] == "mse", "the filter runs"
    g = ce.guard_view(KEY4)
    assert g["suspect"] is None and g["tries"] == 0
    clock.tick(3600.0)
    assert [sync("h264") for _ in range(3)] == ["unchanged"] * 3
    for _ in range(2):
        session(NAME4, [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
        clock.tick(14.0)
    assert ce.guard_view(KEY4)["tries"] == 1, "not cumulative across runs"
    assert len(m.writes) == 3


def test_the_guard_state_is_bounded_and_reset(monkeypatch, clock):
    monkeypatch.setattr(ce, "MAX_STREAMS", 2)
    for ch in range(1, 5):
        ce.note_build(("nvr-1", ch, "main"), "h264")
    assert ce.guard_view(("nvr-1", 3, "main")) is None and ce.guard_view(("nvr-1", 2, "main"))["built"] == "h264"
    ce.note_build(None, "h264")
    session("smplwise_nvr-1_ch1_main", [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    assert ce.withheld(("nvr-1", 1, "main"), "h264")
    ce.reset()
    assert ce.guard_view(("nvr-1", 1, "main")) is None and not ce.withheld(("nvr-1", 1, "main"), "h264")


def test_live_diag_keeps_two_facts_of_go2rtc_s_error_and_never_its_text():
    from smplwise.services.live_diag import LiveDiag

    d = LiveDiag(now=0.0)
    d.down_text(json.dumps({"type": "error", "value": BSF_ERROR}), now=1.0)
    assert d.start_outcome() == {"answered": False, "error_class": "codecs", "filter_error": True, "producer_ran": False}
    assert not any(BSF_ERROR in str(v) for v in vars(d).values()), "the raw text is not kept"
    d = LiveDiag(now=0.0)
    d.down_text(json.dumps({"type": "error", "value": UNMATCHED}), now=1.0)
    assert d.start_outcome() == {"answered": False, "error_class": "codecs", "filter_error": False, "producer_ran": True}
    d = LiveDiag(now=0.0)
    d.down_text(json.dumps(MSE_ANSWER), now=1.0)
    assert d.start_outcome() == {"answered": True, "error_class": None, "filter_error": False, "producer_ran": False}
    d = LiveDiag(now=0.0)
    d.down_text(json.dumps({"type": "error", "value": INPUT_ERRORS[0]}), now=1.0)
    assert d.start_outcome()["error_class"] == "auth"


def test_the_live_route_reports_each_session_to_the_guard(live, clock, monkeypatch):
    """routers/media._live_relay: go2rtc's error frame (the viewer still gets only the fixed `upstream_error`) is the suspect evidence;
    go2rtc's answer is a start, noted as it arrives."""
    from smplwise.routers import media

    c, cam, calls = live
    key = ("nvr-1", 5, "main")
    ce.note_build(key, "h265")  # as LiveSources.url notes it for a Provision camera
    frames: list[str] = [json.dumps({"type": "error", "value": BSF_ERROR})]
    got: list[str | None] = []

    async def relay(websocket, upstream_url, headers, on_down, should_stop=None, on_text=None, **kw):
        calls.append({"src": upstream_url.rsplit("src=", 1)[1]})
        got.extend(on_text(f) for f in frames)
        return "client_closed"

    def wait_for(cond) -> None:
        deadline = time.monotonic() + 5
        while not cond() and time.monotonic() < deadline:
            time.sleep(0.02)

    monkeypatch.setattr(media, "relay_ws", relay)
    with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=main"):
        wait_for(lambda: ce.withheld(key, "h265"))  # the route's end runs while the test client still holds the socket
    assert ce.withheld(key, "h265") and ce.guard_view(key)["suspect"]["why"] == "filter"
    assert got == [json.dumps({"type": "error", "value": "upstream_error"})], "the viewer never sees go2rtc's text"
    ce.reset()
    ce.note_build(key, "h265")
    session("smplwise_nvr-1_ch5_main", [{"type": "error", "value": EXIT_ERROR}], 2.0, clock)
    assert ce.guard_view(key)["failing_since"] is not None
    frames[:] = [json.dumps(MSE_ANSWER)]
    with c.websocket_connect(f"/api/v1/media/live/{cam['id']}/ws?profile=main"):
        wait_for(lambda: ce.guard_view(key)["failing_since"] is None)
    assert ce.guard_view(key)["failing_since"] is None, "go2rtc answered: the stream started"


def test_health_says_the_fix_is_held_off_until_the_codec_is_known(settings, clock):
    conn = _cams_db()  # c2: registry main H.265
    prov = settings_for(settings)
    key = ("nvr-1", 2, "main")
    ce.note_build(key, "h265")
    session("smplwise_nvr-1_ch2_main", [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    got = ce.findings(conn, prov)
    assert [(f["camera_id"], f["stage"], f["reason"]) for f in got] == [("c2", "start", "suspect")]
    assert got[0]["suspect"] == {"why": "filter", "tries": 1, "final": False}
    check = health_report._colour_check(prov, conn)
    from smplwise.services import health_levels

    health_levels.add_levels([check])
    assert check["level"] == "warning" and check["meta"]["reasons"] == ["suspect"]
    assert check["meta"]["streams"][0]["suspect"]["why"] == "filter"
    he, en = str(check["detail"]), localize(check["detail"], "en")
    assert "Lobby (main stream): the stream did not start with the colour fix" in en and "Run camera discovery" in en
    assert "Lobby (זרם ראשי): הזרם לא עלה עם תיקון הצבעים" in he
    assert [f["reason"] for f in ce.summary_findings(conn, prov)] == ["suspect"]
    ce.observe_codec(key, "h264", "producer")  # the unfiltered stream plays and is seen: the codec guard's own finding
    assert [(f["stage"], f["reason"]) for f in ce.findings(conn, prov)] == [("codec", "mismatch")]
    ce.record(key, _facts("h264_709"), "delivered")
    assert ce.findings(conn, prov) == [], "viewers get a clean stream: nothing to say"
    ce.reset()
    ce.note_build(key, "h265")
    session("smplwise_nvr-1_ch2_main", [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    assert ce.findings(conn, settings_for(settings, color_fix="off")) == [], "with the fix off there is nothing held off"


def test_playback_follows_the_held_off_live_filter(settings, monkeypatch, clock):
    from smplwise.services import playback as pb

    cam = {"id": "c4", "recorder_id": "nvr-1", "channel": 4, "main_track": 4, "capabilities_json": json.dumps({"encoding": {"main": {"codec": "H.265"}}})}
    ce.note_build(KEY4, "h265")
    assert pb._recording_codec(cam) == "h265"
    session(NAME4, [{"type": "error", "value": BSF_ERROR}], 2.0, clock)
    assert pb._recording_codec(cam) is None, "the main stream did not start with the H.265 filter: its recordings get none either"
    assert ce.guard_view(KEY4)["built"] == "h265", "a playback session is not a build of the live stream"
