# COLOR-FLAG-2620 - Provision-ISR live and playback video: rewrite the bad colour flag (green / magenta) losslessly

Branch `pilot/COLOR-FLAG-2620` from `v2.61.0` (25ba15b82). Target: 2.62.

## Why

The owner sees strong green / magenta false colours on every camera of the NMC site (three Provision-ISR recorders) in his
Chrome (probably macOS) over WebRTC. The lead's read-only diagnosis of 2026-12-10 (private planning note, customer video kept in
`private-evidence/`, nothing of it copied here) found:

- the recorders send H.264 High (level 5.1, 8-bit 4:2:0, limited range) whose SPS VUI says `colour_description_present_flag=1`,
  `colour_primaries=0`, `transfer_characteristics=0`, `matrix_coefficients=0` - identity / GBR - while the pixels are ordinary
  YCbCr. ffprobe reads `color_space=gbr`. The same flag is on every stream probed (main and sub, all three recorders);
- a client that honours the flag shows Y as green, Cb as blue and Cr as red. Chrome 158 on Windows ignores it (verified there);
- go2rtc only remuxes (`ffmpeg:<rtsp>#video=copy`), so the flag reaches the browser unchanged.

## What changed

### Backend

- `services/recorders/vendor_io.py`:
  - `go2rtc_source(settings, rtsp_url, codec=None)`: the ffmpeg source of a Provision-ISR recorder now carries ffmpeg's
    `h264_metadata` (H.264) or `hevc_metadata` (H.265) bitstream filter, which rewrites the VUI colour description to BT.709
    (`colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1`). No decode, no re-encode: the codec, profile, level
    and pixels are unchanged. The exact source (credentials in the URL as before):

    ```
    ffmpeg:rtsp://<user>:<pass>@<host>:554/chID=11&streamType=main#video=copy#raw=-bsf:v#raw=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1#backchannel=0
    ```

    H.265 is the same with `hevc_metadata`.
  - Why two `#raw=` parameters: go2rtc 1.9.14 and 1.10.0 refuse a source written through `PUT /api/streams` that contains a
    space (`400 streams: source with spaces may be insecure`, runner check below), so `#raw=-bsf:v h264_metadata=...` cannot be
    written. go2rtc keeps every repeated `#raw=` in order and puts them into its ffmpeg command right after `-i <input>`; the
    option and its value are therefore two parameters. The filter value is a constant of the module, never input.
  - The filter must match the codec: `h264_metadata` on an H.265 stream makes ffmpeg exit before any video (runner check). The
    codec family comes from the camera registry (`capabilities_json.encoding.<profile>`, `live_codec.registry_codecs`); a profile
    whose codec is unknown, MJPEG or another codec gets no filter (the 2.61 source, byte for byte).
  - `color_fix_mode` / `color_fix_on` / `color_fix_params`, constants `COLOR_FIX_*`.
  - `LiveSources.url(..., codec=None)` passes the codec through.
- `routers/media.py` (`ensure_camera_stream`) and `services/autosync.py` (`ensure_streams`) pass the registry codec of the
  profile - the same value on both paths, so the live open and the stream sync write one source and never flip a stream.
- `services/playback.py`: `PlaybackSession.codec` (the registry codec of the camera's main profile - the recorder records the
  main stream), set by `create`, passed to `go2rtc_source` for every generation (start and seek).
- `services/recorders/provision_isr.py`: the connection field `color_fix` "תיקון צבעים בזרם" / "Fix stream colour metadata"
  (advanced select): `auto` (default, "אוטומטי (מומלץ)") / `on` ("מופעל") / `off` ("כבוי").

### The setting

`nvr_extra.color_fix` on the recorder connection, the house pattern of `go2rtc_source` and `backchannel`:

- `auto` (default, also for a missing or unknown stored value) = on for Provision-ISR. Every source this module builds is a
  Provision-ISR one, and `matrix_coefficients=0` is never valid for a 4:2:0 YCbCr stream, so pinning BT.709 cannot spoil a correct
  stream beyond what Windows Chrome already shows today. `auto` is kept separate from `on` so a later per-stream probe can narrow
  it without migrating stored values;
- `on`: always (also if a future caller builds a source for another vendor through this function);
- `off`: the 2.61 source.
- With `go2rtc_source = rtsp` (go2rtc's native RTSP client) there is no ffmpeg, so no filter, whatever the setting.
- Saving goes through the existing recorder connection save (`routers/nvr_connection.py`), validated as a select (`extra_invalid` for any
  other value) and audited as `nvr.connection.update`; like every connection field it applies after the add-on restart the
  screen already asks for. The stream sync then sees a different source (`go2rtc.compare_source` = DIFFERENT) and rewrites each
  `smplwise_` stream of the recorder once; a second pass writes nothing.

### Frontend

- `src/i18n/nvr-fields.ts` and `src/i18n/lang/en/i18n/nvr-fields.ts`: `field.color_fix`, `opt.color_fix.auto|on|off` (Hebrew
  word for word as the server's, English).

### Hikvision: unchanged

Hikvision streams are written as the plain RTSP URL (`go2rtc.hikvision_rtsp_url`, go2rtc's native client). The filter needs an
ffmpeg remux; moving every Hikvision camera onto go2rtc's ffmpeg source changes the transport of a proven path (an extra ffmpeg
process per stream, audio handling, reconnect behaviour) and is not trivially safe, and no Hikvision stream is known to carry the
bad flag. Not changed.

### Untouched, checked

- Stream names (`smplwise_<recorder>_ch<n>_<profile>`, `smplwise_pb_*`), the live budget and the namespace: unchanged.
- `#backchannel=0` and two-way talk: unchanged (the fix stays when talk-back drops `#backchannel=0`).
- The H.265 transcode variant (`ffmpeg:<our stream>#video=h264`): it names our base stream, so it inherits the fixed VUI. Runner:
  transcoding the BAD base gives an H.264 that still says `0/0/0` (libx264 copies the decoder's colour space), transcoding the
  fixed base gives `1/1/1`.
- Snapshots: go2rtc's `frame.jpeg` and the Provision thumbnail decode (`provision_playback.to_jpeg`) give byte-identical JPEGs
  from the bad and the fixed stream (ffmpeg 6.1 decodes the pixels the same and writes plain JFIF), and they look right
  (colour bars correct, viewed). So snapshots were correct before and stay correct.
- `go2rtc.compare_source` / redaction: an `ffmpeg:` source is compared as a string with the user info taken out; the new
  parameters change nothing there (tests).

## Runner evidence (2026-12-10, the runner, no device, no site, no lab go2rtc)

Tools: go2rtc 1.10.0 (e220416, the NMC version) and 1.9.14 (b5948cf, the lab add-on version), the official linux_amd64 release
binaries (sha256 `4446615151954aa0…5b922` and `32d616af226bd731…615a6`), in `~/colorflag2620/` on the runner; ffmpeg 6.1.1
(the add-on image carries ffmpeg 6.1.2). Two go2rtc instances on loopback only:

- instance A, the "recorder": `exec:` ffmpeg `testsrc2` 1920x1080 25 fps, libx264 `-profile:v high -level 5.1 -g 50 -bf 0`,
  then `-bsf:v h264_metadata=video_format=0:video_full_range_flag=0:colour_primaries=0:transfer_characteristics=0:matrix_coefficients=0`
  (and libx265 with `hevc_metadata` for H.265). ffprobe of A: `h264 High level 51 yuv420p tv gbr/reserved/reserved`;
  `trace_headers`: `profile_idc=100`, `video_format=0`, `video_full_range_flag=0`, `colour_description_present_flag=1`,
  `colour_primaries=0`, `transfer_characteristics=0`, `matrix_coefficients=0` - the NMC stream's VUI exactly;
- instance B, the "site go2rtc": streams written with `PUT /api/streams?name=&src=` as Arx does; read back over its RTSP
  output (ffprobe + `trace_headers`) and `GET /api/stream.mp4` (the MSE fMP4).

| Source written to B | go2rtc | PUT | B's output (RTSP) | MSE fMP4 |
|---|---|---|---|---|
| 2.61: `ffmpeg:<A>/bad264#video=copy#backchannel=0` | 1.10.0 | 200 | h264 High 51, `gbr/reserved/reserved`, VUI 0/0/0 | avc1 High 51, gbr |
| `...#video=copy#raw=-bsf:v h264_metadata=...#backchannel=0` (one parameter, a space) | 1.10.0, 1.9.14 | **400** "source with spaces may be insecure" | - | - |
| **`...#video=copy#raw=-bsf:v#raw=h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1#backchannel=0`** | 1.10.0 | 200 | **h264 High 51 yuv420p tv, `bt709/bt709/bt709`, VUI 1/1/1** | **avc1 High 51, bt709/bt709/bt709** |
| same | 1.9.14 | 200 | h264 High 51, bt709/bt709/bt709, VUI 1/1/1 | avc1 High 51, bt709 |
| `...bad265#video=copy#raw=-bsf:v#raw=hevc_metadata=...#backchannel=0` | 1.10.0 | 200 | hevc Main 120, bt709/bt709/bt709, VUI 1/1/1 | hev1 Main 120, bt709 |
| same | 1.9.14 | 200 | hevc Main 120, bt709/bt709/bt709, VUI 1/1/1 | - |
| `h264_metadata` on the H.265 source (wrong filter) | 1.10.0 | 200 | **no stream** (ffmpeg exits: "Error opening output files: Invalid argument") | - |
| `ffmpeg:smplwise_t265_fix#video=h264` (transcode of the fixed base) | 1.10.0 | 200 | h264 High 41, bt709, VUI 1/1/1 | - |
| `ffmpeg:smplwise_t265_base#video=h264` (transcode of the bad base) | 1.10.0 | 200 | h264 High 41, gbr, VUI 0/0/0 | - |

Last check: the strings produced by this branch's code (`vendor_io.go2rtc_source(..., "H.264")` and `(..., "hevc")` with the
emulator's URL), written to a fresh go2rtc 1.10.0 by `PUT /api/streams`: 200, H.264 High 51 and HEVC Main 120, both
`bt709/bt709/bt709`, VUI 1/1/1.

The ffmpeg command go2rtc 1.10.0 ran for the fixed H.264 source (debug log, loopback addresses):

```
ffmpeg -hide_banner -v debug -allowed_media_types video -fflags nobuffer -flags low_delay -timeout 5000000
  -user_agent go2rtc/ffmpeg -rtsp_flags prefer_tcp -i rtsp://127.0.0.1:18554/bad264
  -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1
  -c:v copy -an -user_agent ffmpeg/go2rtc -rtsp_transport tcp -f rtsp rtsp://127.0.0.1:28554/<id>
```

`-c:v copy` stays: no transcode, same profile (High), same level (5.1), same pixel format.

CPU cost (go2rtc 1.10.0, the producer ffmpeg process of B only, `/proc/<pid>/stat` utime + stime over 30 s with one consumer,
1080p25 synthetic source, the runner otherwise busy at load 2-5):

| Stream | Run 1 | Run 2 |
|---|---|---|
| 2.61 source (copy only) | 0.32 s = 1.07 % of one core | 0.37 s = 1.23 % |
| fixed source (copy + `h264_metadata`) | 0.38 s = 1.27 % | 0.52 s = 1.73 % |

About +0.2 to +0.5 percentage points of one core per running stream (the filter parses NAL headers and rewrites the SPS; it does
not touch the slices). Negligible next to a transcode; measured on synthetic 1080p, not on the NMC 2560x1440 streams.

Snapshots: go2rtc `GET /api/frame.jpeg` from the bad and the fixed stream: byte-identical JPEGs (md5 equal), JFIF
`yuvj420p / bt470bg`; the `to_jpeg` command line of `provision_playback.py` on a key frame of each: byte-identical too. Both
viewed: correct colour bars.

## Tests

| Command | Result |
|---|---|
| `pytest tests/test_color_flag_2620.py` (new, 43: the source per codec and per setting, spellings folded, unknown codec = no filter, native client, two-way talk, no space, option-then-value order, compare_source DIFFERENT then SAME, LiveSources, media route passes the registry codec, playback per codec and with `off`, `_recording_codec`, the field spec, the form's select validation) | 43 passed |
| `pytest tests/test_provision_*.py tests/test_color_flag_2620.py tests/test_media.py tests/test_media_api.py tests/test_live_h265.py tests/test_autosync.py tests/test_playback_*.py tests/test_go2rtc_*.py tests/test_stream_codecs.py tests/test_health_go2rtc_2430.py` (Windows PC, venv, serial) | 684: 683 passed, 1 skipped, 0 failed |
| `SW_WIRE_STRICT=1 pytest tests/test_wire_drift_2550.py tests/test_wire_ratchet_2480.py tests/test_gate_always_run.py tests/test_wire_consumption_2450.py` | 54 passed (exit 0) |
| `npx playwright test -c playwright.unit.config.ts tests/unit-provision-catalog-i18n-2600.spec.ts` | 8 passed |
| `npx tsc --noEmit -p .` (frontend) | exit 0 |
| `ruff check` (the repository's pyproject rules) on the 7 changed Python files, on the runner (ruff 0.17.5) | All checks passed |

NOT_RUN: the full backend suite, the frontend evidence / pixel specs, a release gate, and any check on a client that honours the
flag (no Mac). Belongs to the 2.62 gate.

`tests/test_provision_wiring.py::test_stream_sync_uses_the_device_paths_and_only_the_namespace` now expects the fix on the fake's
main (H.265) and sub (H.264) sources. No wire model changed: the connection extras are a free dict on the wire
(`wire/recorders.py`), and the vendor catalogue's field list is not part of the API inventory.

## Not done here (follow-ups)

- **Registry profile "baseline" vs the stream's High:** the recorder's own `GetVideoStreamConfig` reports `encodeLevel baseLine`
  for a stream that is High in the bitstream (known since 2026-10-04; `provision_isr_xml.webrtc_verdict` already refuses to trust
  it, so no transport decision depends on it). Correcting it needs a bitstream probe of each stream (e.g. one key frame's SPS
  after the first connect) - not small. The WebRTC SDP `profile-level-id=42001f` is go2rtc's own answer, not ours. Follow-up,
  together with the detection below.
- **Detection and health:** probe the SPS once per stream and record `vui_bad_matrix`; an orange health warning (owner's 10.12
  rule: no banner). Not built; the fix does not depend on it.
- **Exports:** a Provision export is downloaded by the add-on's ffmpeg (`provision_playback.rtsp_download`, `-c copy` to
  MPEG-TS) and still carries the device's flag; a downloaded clip played in a player that honours the flag (QuickTime / Safari on
  macOS, likely) would look green. Same filter, needs the codec passed to the export job. Follow-up.
- **Not verified on a client that honours the flag:** no Mac here. The runner proves the stream now says BT.709; that macOS
  Chrome then renders correctly is the expected consequence, to be confirmed by the owner at NMC after the update.
- **Owner check at NMC after installing 2.62 (one or two minutes):** the same camera, main profile, WebRTC, on the Mac: colours
  normal. If not: Settings › recorder › advanced › "תיקון צבעים בזרם" shows the value; "כבוי" restores the 2.61 source.

## DRAFT CHANGELOG line (for the 2.62.0 section; the release lead pastes it)

```
- וידאו של מקליטי Provision-ISR: המקליטים מסמנים את הווידאו שלהם כ־GBR, וחלק מהדפדפנים (כנראה Chrome ב־Mac) הציגו בגלל זה צבעים ירוקים וסגולים. Arx מתקן את הסימון בזרם החי ובניגון בלי קידוד מחדש ובלי עלות מעבד ממשית. הגדרה חדשה במקליט: "תיקון צבעים בזרם" - אוטומטי (ברירת מחדל, מופעל), מופעל, כבוי. - Provision-ISR video: the recorders mark their video as GBR, and some browsers (likely Chrome on a Mac) showed green and purple colours. Arx corrects the mark in live and playback video without re-encoding and at no real CPU cost. A new recorder setting "Fix stream colour metadata": automatic (default, on), on, off.
```

## Rollback

Set "תיקון צבעים בזרם" to "כבוי" on the recorder (after the restart the sync writes the 2.61 source back), or revert the branch's
commit; no migration, no stored data, nothing written to a device.
