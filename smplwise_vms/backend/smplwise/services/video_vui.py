"""COLOR-FOLLOWUP-2621: what an H.264 / H.265 stream says about itself - its profile, level and the colour description of its
sequence parameter set (SPS VUI) - read from bytes the product already handles. Pure functions: no I/O, no device, no state.

Why: the Provision-ISR recorders of the NMC site send ordinary YCbCr 4:2:0 video whose SPS VUI says `colour_primaries=0`,
`transfer_characteristics=0`, `matrix_coefficients=0` (identity / GBR; COLOR-FLAG-2620). A client that honours the flag (Chrome and
Safari on a Mac, likely) shows such video green and magenta. COLOR-FLAG-2620 rewrites the flag in the live and playback sources; this
module lets the export pipeline see whether a downloaded file carries it (`from_ts`), and the live relay see what a viewer actually
receives (`from_mp4`, the MSE init segment go2rtc sends first), so health can warn when the fix is off or cannot apply.

The inputs:
  - `from_mp4(data)`: an MP4 / fMP4 head - the `avcC` / `hvcC` decoder configuration record of the sample entry carries the SPS;
  - `from_ts(data)`: an MPEG-TS head (a Provision export download, ffmpeg's `-f mpegts`) - PAT, PMT (stream type 0x1B = H.264,
    0x24 = H.265), then the first SPS NAL unit of the video elementary stream;
  - `from_annexb(data, codec)` and `parse_sps(nal, codec)` underneath.
Every reader is bounded and returns None when it cannot tell; nothing here raises on malformed input.

`StreamFacts.bad_colour` is the flag the fix exists for: a colour description that is present and invalid for the stream - the
identity matrix (`matrix_coefficients=0`) on a stream that is not 4:4:4 (ITU-T H.264 / H.265 E.2.1: 0 is allowed only with
chroma_format_idc 3), or the reserved value 0 for the primaries or the transfer characteristics. A stream without a colour
description, or with a valid one (BT.709 1/1/1, BT.601, ...), is not flagged; an RGB 4:4:4 stream with matrix 0 is valid."""
from __future__ import annotations

from dataclasses import dataclass

H264_PROFILES = {66: "baseline", 77: "main", 88: "extended", 100: "high", 110: "high10", 122: "high422", 244: "high444", 44: "cavlc444",
                 83: "scalable_baseline", 86: "scalable_high", 118: "multiview_high", 128: "stereo_high"}
H265_PROFILES = {1: "main", 2: "main10", 3: "main_still_picture", 4: "rext", 9: "scc"}
# profile_idc values whose SPS carries chroma_format_idc, bit depths and the scaling matrices (ITU-T H.264 7.3.2.1.1)
_H264_HIGH_FAMILY = frozenset({100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135})

MAX_SPS_BYTES = 4096  # a real SPS is tens of bytes; anything longer is not parsed
MAX_TS_BYTES = 8 << 20  # how much of a transport stream head is read for the first SPS (a few GOPs of a 4 Mbit/s stream)
MAX_ES_BYTES = 4 << 20  # how much video elementary stream is kept while looking for it
TS_PACKET = 188
TS_STREAM_TYPES = {0x1B: "h264", 0x24: "h265"}


@dataclass(frozen=True)
class StreamFacts:
    """What one SPS says. `colour` = (colour_primaries, transfer_characteristics, matrix_coefficients) when the VUI carries a colour
    description, else None. `profile` is the profile name (`high`, `main`, ...; `constrained_baseline` for H.264 66 with
    constraint_set1), `level` the level as written by people (`5.1`)."""

    codec: str
    profile: str | None
    level: str | None
    chroma_format_idc: int
    colour: tuple[int, int, int] | None
    full_range: bool | None

    @property
    def bad_colour(self) -> bool:
        if self.colour is None:
            return False
        primaries, transfer, matrix = self.colour
        return (matrix == 0 and self.chroma_format_idc != 3) or primaries == 0 or transfer == 0

    @property
    def vui(self) -> str | None:
        """`p/t/m` (e.g. `0/0/0`, `1/1/1`), None without a colour description."""
        return None if self.colour is None else "/".join(str(v) for v in self.colour)

    def as_dict(self) -> dict[str, object]:
        return {"codec": self.codec, "profile": self.profile, "level": self.level, "chroma_format_idc": self.chroma_format_idc,
                "vui": self.vui, "full_range": self.full_range, "bad_colour": self.bad_colour}


class _Short(Exception):
    """The bit reader ran past the end, or a value is out of any sane range: the SPS is not parsed."""


class _Bits:
    def __init__(self, data: bytes) -> None:
        self._v = int.from_bytes(data, "big")
        self._n = len(data) * 8
        self.pos = 0

    def u(self, k: int) -> int:
        if k == 0:
            return 0
        if self.pos + k > self._n:
            raise _Short
        self.pos += k
        return (self._v >> (self._n - self.pos)) & ((1 << k) - 1)

    def flag(self) -> bool:
        return self.u(1) == 1

    def skip(self, k: int) -> None:
        if self.pos + k > self._n:
            raise _Short
        self.pos += k

    def ue(self) -> int:
        zeros = 0
        while self.u(1) == 0:
            zeros += 1
            if zeros > 31:
                raise _Short
        return (1 << zeros) - 1 + self.u(zeros)

    def se(self) -> int:
        k = self.ue()
        return (k + 1) // 2 if k & 1 else -(k // 2)


def rbsp(nal: bytes) -> bytes:
    """The NAL unit without its emulation-prevention bytes (every 0x03 after two zero bytes)."""
    if b"\x00\x00\x03" not in nal:
        return nal
    out = bytearray()
    zeros = 0
    for b in nal:
        if zeros >= 2 and b == 3:
            zeros = 0
            continue
        out.append(b)
        zeros = zeros + 1 if b == 0 else 0
    return bytes(out)


def _vui_colour(r: _Bits) -> tuple[tuple[int, int, int] | None, bool | None]:
    """The start of vui_parameters() (H.264 E.1.1 and H.265 E.2.1 agree up to the colour description)."""
    if r.flag():  # aspect_ratio_info_present_flag
        if r.u(8) == 255:  # Extended_SAR
            r.skip(32)
    if r.flag():  # overscan_info_present_flag
        r.skip(1)
    if not r.flag():  # video_signal_type_present_flag
        return None, None
    r.skip(3)  # video_format
    full_range = r.flag()
    if not r.flag():  # colour_description_present_flag
        return None, full_range
    return (r.u(8), r.u(8), r.u(8)), full_range


def _h264_scaling_list(r: _Bits, size: int) -> None:
    last = nxt = 8
    for _ in range(size):
        if nxt != 0:
            nxt = (last + r.se() + 256) % 256
        last = nxt if nxt != 0 else last


# the level_idc values H.264 Annex A defines (9: level 1b); anything else is not an SPS this reader trusts
_H264_LEVELS = frozenset((9, 10, 11, 12, 13, 20, 21, 22, 30, 31, 32, 40, 41, 42, 50, 51, 52, 60, 61, 62))


def _h264_sps(r: _Bits) -> StreamFacts:
    profile_idc = r.u(8)
    constraints = r.u(8)
    level_idc = r.u(8)
    if level_idc not in _H264_LEVELS or r.ue() > 31:  # seq_parameter_set_id 0..31
        raise _Short
    chroma = 1
    if profile_idc in _H264_HIGH_FAMILY:
        chroma = r.ue()
        if chroma > 3:
            raise _Short
        if chroma == 3:
            r.skip(1)  # separate_colour_plane_flag
        if r.ue() > 6 or r.ue() > 6:  # bit_depth_luma_minus8, bit_depth_chroma_minus8: 0..6
            raise _Short
        r.skip(1)  # qpprime_y_zero_transform_bypass_flag
        if r.flag():  # seq_scaling_matrix_present_flag
            for i in range(8 if chroma != 3 else 12):
                if r.flag():
                    _h264_scaling_list(r, 16 if i < 6 else 64)
    if r.ue() > 12:  # log2_max_frame_num_minus4 0..12
        raise _Short
    poc_type = r.ue()
    if poc_type == 0:
        if r.ue() > 12:  # log2_max_pic_order_cnt_lsb_minus4 0..12
            raise _Short
    elif poc_type == 1:
        r.skip(1)  # delta_pic_order_always_zero_flag
        r.se()
        r.se()
        cycle = r.ue()
        if cycle > 255:
            raise _Short
        for _ in range(cycle):
            r.se()
    elif poc_type != 2:
        raise _Short
    if r.ue() > 16:  # max_num_ref_frames
        raise _Short
    r.skip(1)  # gaps_in_frame_num_value_allowed_flag
    r.ue()  # pic_width_in_mbs_minus1
    r.ue()  # pic_height_in_map_units_minus1
    if not r.flag():  # frame_mbs_only_flag
        r.skip(1)  # mb_adaptive_frame_field_flag
    r.skip(1)  # direct_8x8_inference_flag
    if r.flag():  # frame_cropping_flag
        for _ in range(4):
            r.ue()
    colour, full = _vui_colour(r) if r.flag() else (None, None)
    name = H264_PROFILES.get(profile_idc)
    if profile_idc == 66 and constraints & 0x40:
        name = "constrained_baseline"
    level = "1b" if level_idc == 9 or (level_idc == 11 and profile_idc in (66, 77, 88) and constraints & 0x10) else f"{level_idc // 10}.{level_idc % 10}"
    return StreamFacts("h264", name, level, chroma, colour, full)


def _h265_profile_tier_level(r: _Bits, max_sub_layers_minus1: int) -> tuple[int, int]:
    r.skip(2)  # general_profile_space
    r.skip(1)  # general_tier_flag
    profile_idc = r.u(5)
    compat = r.u(32)
    r.skip(4 + 43 + 1)  # progressive / interlaced / non-packed / frame-only, the 43 constraint bits, general_inbld_flag
    level_idc = r.u(8)
    present = [(r.flag(), r.flag()) for _ in range(max_sub_layers_minus1)]
    if max_sub_layers_minus1 > 0:
        r.skip(2 * (8 - max_sub_layers_minus1))  # reserved_zero_2bits
    for profile_present, level_present in present:
        if profile_present:
            r.skip(88)
        if level_present:
            r.skip(8)
    if profile_idc == 0:  # a profile given by compatibility flags only: the lowest one set
        for idc in range(1, 32):
            if compat & (1 << (31 - idc)):
                profile_idc = idc
                break
    return profile_idc, level_idc


def _h265_scaling_list_data(r: _Bits) -> None:
    for size_id in range(4):
        for _matrix_id in range(0, 6, 3 if size_id == 3 else 1):
            if not r.flag():  # scaling_list_pred_mode_flag
                r.ue()  # scaling_list_pred_matrix_id_delta
                continue
            coefs = min(64, 1 << (4 + (size_id << 1)))
            if size_id > 1:
                r.se()  # scaling_list_dc_coef_minus8
            for _ in range(coefs):
                r.se()


def _h265_st_ref_pic_sets(r: _Bits, count: int) -> None:
    """st_ref_pic_set(i) for i in 0..count-1 (H.265 7.3.7 / 7.4.8). An inter-predicted set's length depends on the delta POCs of
    the set it predicts from, so the sets are derived, not only skipped."""
    sets: list[tuple[list[int], list[int]]] = []  # (S0 delta POCs, negative; S1 delta POCs, positive)
    for idx in range(count):
        if idx != 0 and r.flag():  # inter_ref_pic_set_prediction_flag (delta_idx_minus1 exists only in a slice header)
            sign = r.u(1)
            delta_rps = (1 - 2 * sign) * (r.ue() + 1)
            ref_s0, ref_s1 = sets[idx - 1]
            ref = ref_s0 + ref_s1  # index j of use_delta_flag: the reference set's S0 then S1 entries, then the delta itself
            use = []
            for _ in range(len(ref) + 1):
                used = r.flag()
                use.append(used or r.flag())  # use_delta_flag is read only when used_by_curr_pic_flag is 0 (inferred 1)
            s0, s1 = [], []
            for j in range(len(ref_s1) - 1, -1, -1):
                d = ref_s1[j] + delta_rps
                if d < 0 and use[len(ref_s0) + j]:
                    s0.append(d)
            if delta_rps < 0 and use[len(ref)]:
                s0.append(delta_rps)
            for j in range(len(ref_s0)):
                d = ref_s0[j] + delta_rps
                if d < 0 and use[j]:
                    s0.append(d)
            for j in range(len(ref_s0) - 1, -1, -1):
                d = ref_s0[j] + delta_rps
                if d > 0 and use[j]:
                    s1.append(d)
            if delta_rps > 0 and use[len(ref)]:
                s1.append(delta_rps)
            for j in range(len(ref_s1)):
                d = ref_s1[j] + delta_rps
                if d > 0 and use[len(ref_s0) + j]:
                    s1.append(d)
        else:
            neg, pos = r.ue(), r.ue()
            if neg > 16 or pos > 16:
                raise _Short
            s0, s1, poc = [], [], 0
            for _ in range(neg):
                poc -= r.ue() + 1
                r.skip(1)  # used_by_curr_pic_s0_flag
                s0.append(poc)
            poc = 0
            for _ in range(pos):
                poc += r.ue() + 1
                r.skip(1)  # used_by_curr_pic_s1_flag
                s1.append(poc)
        if len(s0) + len(s1) > 32:
            raise _Short
        sets.append((s0, s1))


def _h265_sps(r: _Bits) -> StreamFacts:
    r.skip(4)  # sps_video_parameter_set_id
    max_sub = r.u(3)
    r.skip(1)  # sps_temporal_id_nesting_flag
    profile_idc, level_idc = _h265_profile_tier_level(r, max_sub)
    if max_sub > 6 or not level_idc or level_idc % 3 or r.ue() > 15:  # HEVC levels are 30 x the level (multiples of 3); sps id 0..15
        raise _Short
    chroma = r.ue()
    if chroma > 3:
        raise _Short
    if chroma == 3:
        r.skip(1)  # separate_colour_plane_flag
    r.ue()  # pic_width_in_luma_samples
    r.ue()  # pic_height_in_luma_samples
    if r.flag():  # conformance_window_flag
        for _ in range(4):
            r.ue()
    if r.ue() > 8 or r.ue() > 8:  # bit_depth_luma_minus8, bit_depth_chroma_minus8: 0..8
        raise _Short
    log2_poc_lsb = r.ue() + 4
    if log2_poc_lsb > 16:
        raise _Short
    first = 0 if r.flag() else max_sub  # sps_sub_layer_ordering_info_present_flag
    for _ in range(first, max_sub + 1):
        r.ue()
        r.ue()
        r.ue()
    for _ in range(6):  # coding / transform block sizes, transform hierarchy depths
        r.ue()
    if r.flag() and r.flag():  # scaling_list_enabled_flag, sps_scaling_list_data_present_flag
        _h265_scaling_list_data(r)
    r.skip(1)  # amp_enabled_flag
    r.skip(1)  # sample_adaptive_offset_enabled_flag
    if r.flag():  # pcm_enabled_flag
        r.skip(8)
        r.ue()
        r.ue()
        r.skip(1)
    st_sets = r.ue()
    if st_sets > 64:
        raise _Short
    _h265_st_ref_pic_sets(r, st_sets)
    if r.flag():  # long_term_ref_pics_present_flag
        lt = r.ue()
        if lt > 32:
            raise _Short
        for _ in range(lt):
            r.skip(log2_poc_lsb + 1)
    r.skip(1)  # sps_temporal_mvp_enabled_flag
    r.skip(1)  # strong_intra_smoothing_enabled_flag
    colour, full = _vui_colour(r) if r.flag() else (None, None)
    level = f"{level_idc // 30}" if level_idc % 30 == 0 else f"{level_idc / 30:.1f}"
    return StreamFacts("h265", H265_PROFILES.get(profile_idc), level, chroma, colour, full)


def parse_sps(nal: bytes, codec: str) -> StreamFacts | None:
    """One SPS NAL unit (with its NAL header, without a start code) of `codec` (`h264` | `h265`) -> its facts, None when it is not an
    SPS of that codec or cannot be read."""
    if not nal or len(nal) > MAX_SPS_BYTES or nal[0] & 0x80:  # forbidden_zero_bit
        return None
    try:
        if codec == "h264" and nal[0] & 0x1F == 7:
            return _h264_sps(_Bits(rbsp(nal[1:])))
        if codec == "h265" and len(nal) > 2 and (nal[0] >> 1) & 0x3F == 33:
            return _h265_sps(_Bits(rbsp(nal[2:])))
    except _Short:
        return None
    return None


def _is_sps(header: int, codec: str) -> bool:
    return header & 0x1F == 7 if codec == "h264" else (header >> 1) & 0x3F == 33


class AnnexBScanner:
    """Finds the first readable SPS of an Annex-B byte stream (start codes 00 00 01 / 00 00 00 01) fed in pieces. Only the bytes from
    the last start code on are kept, so a long stream costs no memory; an SPS is complete when the next start code follows it."""

    def __init__(self, codec: str) -> None:
        self.codec = codec
        self._buf = bytearray()

    def feed(self, chunk: bytes) -> StreamFacts | None:
        buf = self._buf
        buf += chunk
        while True:
            i = buf.find(b"\x00\x00\x01")
            if i == -1:
                del buf[:-3]  # a start code may straddle two pieces
                return None
            if i + 3 >= len(buf):
                del buf[:i]
                return None
            if not _is_sps(buf[i + 3], self.codec):
                del buf[:i + 3]
                continue
            nxt = buf.find(b"\x00\x00\x01", i + 3)
            if nxt == -1:
                del buf[:i]
                if len(buf) <= MAX_SPS_BYTES + 3:
                    return None  # wait for the rest of it
                del buf[:3]  # far too long for an SPS: not one
                continue
            facts = parse_sps(bytes(buf[i + 3:nxt]).rstrip(b"\x00"), self.codec)
            del buf[:nxt]
            if facts is not None:
                return facts


def from_annexb(data: bytes, codec: str) -> StreamFacts | None:
    """The first complete, readable SPS of an Annex-B byte stream (a buffer cut inside the SPS gives None)."""
    return AnnexBScanner(codec).feed(data)


# ---------------------------------------------------------------------------------------------- MP4 / fMP4 (the MSE init segment)

def _box_payload(data: bytes, kind: bytes) -> bytes | None:
    i = data.find(kind)
    while i >= 4:
        size = int.from_bytes(data[i - 4:i], "big")
        if 8 < size <= len(data) - (i - 4):
            return data[i + 4:i - 4 + size]
        i = data.find(kind, i + 4)
    return None


def from_mp4(data: bytes) -> StreamFacts | None:
    """The SPS in the `avcC` / `hvcC` decoder configuration record of an MP4 / fMP4 head (go2rtc's MSE init segment, an export's
    MP4). None when neither box is there or its SPS cannot be read."""
    avcc = _box_payload(data, b"avcC")
    if avcc is not None and len(avcc) >= 8:
        n, pos = avcc[5] & 0x1F, 6
        for _ in range(n):
            ln = int.from_bytes(avcc[pos:pos + 2], "big")
            facts = parse_sps(avcc[pos + 2:pos + 2 + ln], "h264")
            if facts is not None:
                return facts
            pos += 2 + ln
        return None
    hvcc = _box_payload(data, b"hvcC")
    if hvcc is not None and len(hvcc) >= 23:
        arrays, pos = hvcc[22], 23
        for _ in range(arrays):
            if pos + 3 > len(hvcc):
                return None
            nal_type, count = hvcc[pos] & 0x3F, int.from_bytes(hvcc[pos + 1:pos + 3], "big")
            pos += 3
            for _ in range(count):
                ln = int.from_bytes(hvcc[pos:pos + 2], "big")
                if nal_type == 33:
                    facts = parse_sps(hvcc[pos + 2:pos + 2 + ln], "h265")
                    if facts is not None:
                        return facts
                pos += 2 + ln
    return None


# ---------------------------------------------------------------------------------------------- MPEG-TS (a Provision export download)

def _section(payload: bytes) -> bytes | None:
    if not payload:
        return None
    sec = payload[1 + payload[0]:]  # pointer_field
    if len(sec) < 3:
        return None
    length = ((sec[1] & 0x0F) << 8) | sec[2]
    return sec[:3 + length] if len(sec) >= 3 + length else None


def ts_video(data: bytes) -> tuple[int, str] | None:
    """(video PID, `h264` | `h265`) from the PAT and PMT of a transport stream head; None when there is no H.264 / H.265 video."""
    found = _ts_walk(data, want_es=False)
    return found[0] if found else None


def from_ts(data: bytes) -> StreamFacts | None:
    """The facts of the first SPS of the H.264 / H.265 video of an MPEG-TS head. None when the head holds no such video or its first
    SPS is not complete within MAX_TS_BYTES."""
    found = _ts_walk(data[:MAX_TS_BYTES], want_es=True)
    return found[1] if found else None


def _ts_walk(data: bytes, *, want_es: bool) -> tuple[tuple[int, str], StreamFacts | None] | None:
    start = next((i for i in range(min(len(data), TS_PACKET)) if data[i] == 0x47 and (i + TS_PACKET >= len(data) or data[i + TS_PACKET] == 0x47)), None)
    if start is None:
        return None
    pmt_pid: int | None = None
    video: tuple[int, str] | None = None
    scanner: AnnexBScanner | None = None
    es_bytes = 0
    for off in range(start, len(data) - TS_PACKET + 1, TS_PACKET):
        pkt = data[off:off + TS_PACKET]
        if pkt[0] != 0x47:
            return (video, None) if video else None
        pusi = bool(pkt[1] & 0x40)
        pid = ((pkt[1] & 0x1F) << 8) | pkt[2]
        afc = (pkt[3] >> 4) & 0x3
        pos = 4 + (1 + pkt[4] if afc in (2, 3) else 0)
        if afc in (0, 2) or pos >= TS_PACKET:
            continue
        payload = pkt[pos:]
        if pid == 0 and pusi and pmt_pid is None:
            sec = _section(payload)
            if sec is not None and sec[0] == 0x00:
                for p in range(8, len(sec) - 4, 4):
                    if (sec[p] << 8 | sec[p + 1]) != 0:  # program 0 is the network PID
                        pmt_pid = ((sec[p + 2] & 0x1F) << 8) | sec[p + 3]
                        break
        elif pmt_pid is not None and pid == pmt_pid and pusi and video is None:
            sec = _section(payload)
            if sec is None or sec[0] != 0x02 or len(sec) < 16:
                continue
            p = 12 + (((sec[10] & 0x0F) << 8) | sec[11])
            while p + 5 <= len(sec) - 4:
                stype, epid, info = sec[p], ((sec[p + 1] & 0x1F) << 8) | sec[p + 2], ((sec[p + 3] & 0x0F) << 8) | sec[p + 4]
                if stype in TS_STREAM_TYPES:
                    video = (epid, TS_STREAM_TYPES[stype])
                    break
                p += 5 + info
            if video is None:
                return None
            if not want_es:
                return video, None
            scanner = AnnexBScanner(video[1])
        elif video is not None and scanner is not None and pid == video[0]:
            if pusi and payload[:3] == b"\x00\x00\x01" and len(payload) > 9:
                payload = payload[9 + payload[8]:]  # the PES header
            facts = scanner.feed(payload)
            if facts is not None:
                return video, facts
            es_bytes += len(payload)
            if es_bytes > MAX_ES_BYTES:
                return video, None
    return (video, None) if video else None


__all__ = ["StreamFacts", "AnnexBScanner", "parse_sps", "from_annexb", "from_mp4", "from_ts", "ts_video", "rbsp", "H264_PROFILES", "H265_PROFILES"]
