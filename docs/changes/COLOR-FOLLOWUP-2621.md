# COLOR-FOLLOWUP-2621 - the colour flag in exports, an orange health warning, and the registry's Provision profile

Branch `pilot/COLOR-FOLLOWUP-2621` from `release/2620-all` (470a427d1). Target: 2.62.1. Follow-ups of COLOR-FLAG-2620.

## Why

COLOR-FLAG-2620 rewrote the bad colour description of the Provision-ISR recorders (SPS VUI `colour_primaries=0`,
`transfer_characteristics=0`, `matrix_coefficients=0`: identity / GBR on ordinary YCbCr 4:2:0 video, shown green and purple by
clients that honour it) in the live and playback go2rtc sources. Three things were left:

1. a recording EXPORT (the MP4 the user downloads) still carried the flag;
2. nothing told the administrator when a camera's viewers still receive the flag (the fix off, or not applicable);
3. the camera registry said `profile: baseline` for streams that are H.264 High (and for H.265 streams).

## 1. Exports and downloads

- `services/exports.py`: `Worker._finish(..., fix_colour, stream_key)` and `_ColourCheck`. For a Provision export (`ts`), every downloaded
  MPEG-TS file is read at its head before its TS -> MP4 remux (`video_vui.from_ts`: PAT, PMT, the first SPS of the H.264 / H.265
  video; no ffmpeg run, no device call). When the file's SPS carries the flag and the recorder's colour fix is on
  (`vendor_io.color_fix_on`, the same `nvr_extra.color_fix` setting: `auto` = on for Provision, `on`, `off`), the remux gets the same
  lossless filter as the live source: `-c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1`
  (`hevc_metadata` for H.265). The video stays a stream copy - no decode, no re-encode; the concat and the key-frame cut (`-c copy`)
  keep the rewritten description (runner check below).
- The codec of the filter is read from the FILE, never from the camera registry: a filter of the wrong codec makes ffmpeg exit
  (runner: exit 234), and the registry can be wrong (see "Risk" below). A clean file, an unreadable file, or a file of another codec
  is remuxed exactly as before.
- `vendor_io.color_fix_ffmpeg_args(codec)`: the filter as ffmpeg command-line arguments (the go2rtc `#raw=` form of COLOR-FLAG-2620
  is the same two strings with `raw=`); the value is the module's constant.
- The manifest gets a `colour` block (`files_read`, `codec`, `stream_profile`, `level`, `source_vui`, `bad_colour_files`, `fix`,
  `fixed_files`, `filter`, `output_vui` - read back from the finished MP4) and, when the flag was found, an English note saying
  it was rewritten to BT.709 (or kept, because the fix is off or ffmpeg is missing).
- Each reading also goes to the health evidence (item 2) as the recorder's own stream (`source`).
- Unchanged: `provision_playback.rtsp_download` (the RTSP backup copy), snapshots and thumbnails (`to_jpeg` decodes the pixels; the
  flag never changed them - COLOR-FLAG-2620 checked byte-identical JPEGs), Hikvision exports (no colour step at all, test).
- Not rewritten: the no-ffmpeg fallbacks (`_deliver_ts` hands over the device's `.ts`, `_deliver_raw`). Nothing can rewrite the SPS
  without ffmpeg; the files are still read, so the manifest and health say the flag is there.

## 2. Health: an orange warning when viewers get the flag

Evidence, from what the add-on already handles - no new poll, no device call, no go2rtc call:

- `delivered`: the SPS of go2rtc's MSE init segment, which the live relay forwards anyway. `services/relay.relay_ws(..., on_bytes=)`
  hands the binary frames, unchanged and undelayed, to an observer until it returns False (or raises: an observer never breaks the
  relay); `routers/media.py` passes `colour_evidence.InitProbe` for our recorder camera streams only (`smplwise_<rid>_ch<n>_<main|sub>`
  and its `_h264` transcode variant; never `smplwise_ha_`, `smplwise_pb_`, `smplwise_cam_`). The probe reads at most the first 3
  binary messages / 1 MiB of a session and stops at the init segment (`from_mp4`: `avcC` / `hvcC`). This is the stream AFTER the fix.
- `source`: the export's head (item 1) - the recorder's stream BEFORE any fix.
- A WebRTC session sends its media outside the add-on, so it gives no reading; an MSE session (the automatic transport's fallback,
  the camera wall, the MSE choice) or an export does. Process memory only (`services/colour_evidence.py`, at most 1024 streams,
  registered with `test_reset`), so a restart starts empty.

The rule (`colour_evidence.findings`): a camera stream (enabled camera) is reported when its latest `delivered` reading carries the
flag, or - without a delivered reading - when its `source` reading does while the live fix cannot apply (`vendor_io.color_fix_state`).
A clean delivered reading wins. Each finding says why (`reason`):

| reason | meaning | action in the text |
|---|---|---|
| `off` | the recorder's colour fix is off | turn it on (the settings path below) |
| `native` | `go2rtc_source = rtsp`: go2rtc's own RTSP client, no ffmpeg to carry the filter | choose "Through ffmpeg" |
| `codec` | the registry does not know the profile's codec, so no filter is built | run camera discovery |
| `mismatch` | the export is another codec than the registry says (the live filter would be the wrong one) | run camera discovery |
| `pending` | the fix applies by the settings, but viewers still get the flag (restart / stream sync pending) | sync the streams; else support |
| `vendor` | not a Provision-ISR recorder (the fix exists only for them) | set the camera / recorder to BT.709 if possible |

Shown as:

- the health report check `video_colour` "צבעי וידאו" / "Video colours", status `warn` -> level `warning` (orange, HEALTH-WARN-2620),
  only when there is a finding. Detail: what it means (the video is fine, only its description is wrong), up to 6 cameras with
  stream and reason, "ועוד N" / "and N more", and the actions (each once). `meta.streams` / `meta.reasons` for the screen and support.
- the summary item `video_colour` (warn -> warning): "צבעי הווידאו של N מצלמות עלולים להיראות שגויים (ירוק וסגול) — הפעילו את תיקון
  הצבעים בהגדרות › חיבורים" when a reason is `off`, else "... — הפרטים בבריאות המערכת" (English for both). No banner (a warning shows
  in the bar only with the administrator's `health.banner_warnings` setting, as HEALTH-WARN-2620 built it). Not in
  `notify_sources.HEALTH_ITEMS`, so no bell notice.
- `module_health`: the check belongs to the video module; `log_export`: a Hebrew recommendation for the support file.
- Texts: `health.colour.*`, `health.sum.video_colour*` in `services/health_report_text.py` (Hebrew and hand-written English, same slots).
- No frontend change: the diagnostics screen renders checks and summary items generically.

### Contradiction recorded: where the setting lives

The task said the text should send the administrator to "Settings › וידאו ומדיה". The colour fix is not on that tab: it is the
recorder connection field `color_fix` under the recorder's advanced section, i.e. **הגדרות › חיבורים › המקליט › הגדרות מתקדמות ›
תיקון צבעים בזרם** / **Settings › Connections › the recorder › Advanced settings › Fix stream colour metadata**
(`provision_isr.py` field spec, `nvr-connection-form.ts`). The texts name the real path. If the product moves the field to the
media tab later, only these strings change.

## 3. The registry's profile of a Provision stream

- Source of the wrong value: the recorder's `GetVideoStreamConfig` `encodeLevel` is the encoding SETTING, and every unit captured
  (the lab, 2026-10; the three NMC recorders, 2026-12) reads `baseLine` whatever it sends - H.264 High in the bitstream (live
  2026-10-04; NMC MSE captures 2026-12-10: High 5.1) and also on H.265 streams, which have no Baseline profile.
- Fix at the source: `provision_isr_xml.registry_profile_fields(setting)` -> `{"profile": None, "profile_setting": setting}`, used by
  both registry builders (`vendor_io._registry_entry` for discovery, `ProvisionIsrAdapter.registry_encoding` after an encoding write).
  The registry's `profile` now means the stream's profile; a Provision recorder does not report it, so it is unknown.
- What reads it, checked: `nvr.webrtc_verdict` reads `profile` for ISAPI (Hikvision) only; `provision_isr_xml.webrtc_verdict` never
  used it; `stream_codecs`, the hints and the live codec choice read `codec`, `webrtc`, `reason`; the frontend's `webrtcVerdict`
  profile check serves demo data only; the batch encoding planner and the encoding editor read the DEVICE element
  (`parse_stream_item`, unchanged: `profile` = the setting there). The one registry reader that shows the setting is the encoding
  editor's offline fallback (`nvr_settings._registry_streams`): it now shows `profile_setting` when present, so that screen is
  unchanged. Hikvision registry entries are untouched (no `profile_setting` key; the fallback reads `profile` as before).

## Risk found (COLOR-FLAG-2620's live source, not changed here)

One NMC recorder channel's bitstream (the 2026-12-10 MSE capture) is H.264, while that recorder's 2026-12-08 `GetVideoStreamConfig`
says `h265`. If the registry holds H.265 for a stream that is H.264, the live source built by COLOR-FLAG-2620 carries
`hevc_metadata` on an H.264 stream and ffmpeg exits: no live video for that stream. Exports are immune (the codec is read from the
file). This change makes it visible after an export of that camera (reason `mismatch`), but does not change the live source. Suggested
follow-up for the lead: before 2.62 reaches NMC, compare the registry codec with go2rtc's producer codec (`/api/streams`
`receivers[].codec`, already read by `live_choice`) or the delivered reading, and build no filter when they disagree.

## Tests

- New `tests/test_color_followup_2621.py` (46 tests, no skips: the real-ffmpeg ones ran): the SPS reader on synthetic SPS (x264 High 0/0/0 and 1/1/1, x264rgb High 4:4:4
  2/2/0 not flagged, constrained baseline without a description, x265 Main 0/0/0 and 1/1/1, QSV HEVC with inter-predicted RPS and
  long-term refs, x265 Main 10 with scaling lists) and on garbage; the Annex-B scanner fed in pieces; TS and MP4 heads built in the
  test; the ffmpeg arguments and the live-fix state matrix; `_ColourCheck` (fix on / off / no ffmpeg, codec from the file); the remux
  command keeps `-c:v copy` (no encoder); a Hikvision export has no colour step; **end to end with the real worker and the real
  ffmpeg** (H.264 and H.265 synthetic clips with 0/0/0): the MP4 reads 1/1/1, the decoded frames are identical (framemd5), the
  manifest says so; with the fix off the flag is kept and the health report warns (`off`); the evidence store bound and reset; the
  findings rule (pending, mismatch, codec, off, native, vendor, disabled / unknown cameras); the check and summary item are `warning`,
  Hebrew and English, no banner, no bell notice; every new text has English with the same slots; `relay_ws` hands every frame to the
  browser unchanged while the observer sees only the init segment (and an observer that raises breaks nothing), against a local
  WebSocket server; the live route passes the probe for a recorder camera and records the reading; the registry fix (discovery,
  written item, the editor's fallback).
- Existing suites (PC, Python 3.12 venv, `SW_WIRE_STRICT=1`, ffmpeg 9.0.1 on PATH), all green:
  - 599 passed: test_color_flag_2620, test_exports, test_export_scheduling, test_exports_housekeeping_2440,
    test_provision_export_credentials, test_provision_playback, test_provision_p3_wiring, test_provision_isr, test_provision_isr_p2,
    test_provision_isr_live_shape, test_provision_wiring, test_provision_encoding_write, test_provision_live_source_cache,
    test_provision_backchannel, test_provision_v2_2590, test_provision_vendor_guard, test_nvr_encoding_batch, test_nvr_encoding_plan,
    test_stream_codecs, test_live_h265, test_live_socket_caps_2440, test_live_review_fixes, test_live_logs_2610, test_ha_camera_live,
    test_intercom_media, test_multi_nvr_live, test_media;
  - 275 passed: test_health_report, test_health_report_char_2450, test_health_summary, test_health_warn_2620, test_health_go2rtc_2430,
    test_health_pollers_2440, test_module_health_2610, test_notify_sources, test_singletons_registered, test_i18n_backend_2490 / b / c,
    test_log_export_t033, test_recorder_health, test_wire_drift_2550, test_wire_ratchet_2480, test_gate_always_run,
    test_wire_consumption_2450, test_wire_route_coverage_2460, test_router_sql_ratchet_2620;
  - 67 passed (after the last edits): test_color_followup_2621, test_i18n_errors_en_2520, test_i18n_runtime_errors_2520,
    test_default_names_i18n_2600; and 54 passed: test_color_followup_2621, test_provision_export_credentials, test_exports.
  - ruff (the project's `F` rules, ruff 0.17.5) on every changed Python file: clean.
- Runner (light, 2026-12-10, `nice -n 19`, a scratch directory removed afterwards; no gate unit or gate file touched): ffmpeg 6.1.1
  (the add-on image carries 6.1.2) on synthetic 0/0/0 clips (libx264 + MP2 audio, libx265): the exact remux command of
  `exports._finish` with the filter gives `h264 High bt709/bt709/bt709` and `hevc Main bt709/bt709/bt709` (ffprobe) and VUI 1/1/1
  (this branch's `video_vui`), the trim step after it keeps 1/1/1, the decoded frames equal the source's (framemd5, both codecs), and
  `h264_metadata` on the H.265 file exits 234 ("Error opening output files: Invalid argument").
- go2rtc's MSE init segment: this branch's reader on the NMC MSE captures (read-only, numbers only, nothing copied): every stream
  `h264 high 5.1 chroma 1 vui 0/0/0` -> flagged; the capture made through the fixed source reads 1/1/1.

## NOT_RUN

- The full gate and the frontend suites (no frontend file changed).
- A live MSE session against a real go2rtc 1.10 with this branch (the init-segment path is covered by the NMC captures and the relay
  test; COLOR-FLAG-2620's runner table showed go2rtc's fMP4 carries the same `avcC` / `hvcC`).
- The site: nothing was written to any recorder, go2rtc or site.

## Rollback

Revert the branch's commit. No migration and no stored data: the evidence is process memory; the registry's `profile_setting` key is
rewritten by the next discovery after a revert (and is ignored by older code). An export made with the fix keeps BT.709 in its MP4;
setting "תיקון צבעים בזרם" to "כבוי" makes new exports keep the recorder's flag.

## DRAFT CHANGELOG line (for the 2.62.1 section; the release lead pastes it)

```
- ייצוא הקלטות ממקליטי Provision-ISR: קובץ ה־MP4 מקבל את אותו תיקון סימון הצבעים כמו הווידאו החי (בלי קידוד מחדש), כשתיקון הצבעים של המקליט מופעל. בבריאות המערכת מופיעה אזהרה כתומה כשצופים במצלמה עדיין מקבלים את סימון הצבעים השגוי, עם הסבר ומה לעשות. רישום המצלמות כבר לא שומר פרופיל "baseline" שגוי לזרמים של מקליטי Provision-ISR (זו הגדרת המקליט, לא הפרופיל של הזרם). - Provision-ISR recording exports: the MP4 gets the same colour-marking fix as live video (no re-encoding) when the recorder's colour fix is on. System health shows an orange warning when a camera's viewers still receive the wrong colour marking, with what it means and what to do. The camera registry no longer records a wrong "baseline" profile for Provision-ISR streams (that is the recorder's setting, not the stream's profile).
```
