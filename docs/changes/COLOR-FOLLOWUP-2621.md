# COLOR-FOLLOWUP-2621 - the colour flag in exports, an orange health warning, and the registry's Provision profile

Branch `pilot/COLOR-FOLLOWUP-2621` from `release/2620-all` (470a427d1). Target: 2.62.1, then 2.63.0 (section 6). Follow-ups of
COLOR-FLAG-2620, and (section 4, the lead's decision of 2026-12-11) a codec guard on COLOR-FLAG-2620's live source, with its cold start
(section 6, M1, the lead's task of 2026-12-11 for 2.63.0).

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
flag, or - without a delivered reading - when its `source` reading does while the live fix cannot apply (`vendor_io.color_fix_state`),
or when the codec guard (section 4) withholds the fix because the live stream is another codec than the registry says. A clean
reading wins. Each finding says why (`reason`):

| reason | meaning | action in the text |
|---|---|---|
| `off` | the recorder's colour fix is off | turn it on (the settings path below) |
| `native` | `go2rtc_source = rtsp`: go2rtc's own RTSP client, no ffmpeg to carry the filter | choose "Through ffmpeg" |
| `codec` | the registry does not know the profile's codec, so no filter is built | run camera discovery |
| `mismatch` | the stream is another codec than the registry says - seen live (go2rtc's producer, a viewer's init segment: the guard of section 4 builds no filter) or in an export | run camera discovery |
| `suspect` | the stream did not start WITH the filter, so the guard holds the filter off (section 6); stage `start` until a colour reading exists | run camera discovery |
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

## 4. The codec guard of the live source

The risk: COLOR-FLAG-2620 picks the live filter from the camera registry's codec. If the registry says H.265 for a stream that is
H.264 (or the reverse), the source carries `hevc_metadata` on H.264 and go2rtc's ffmpeg exits: no live video for that stream, where
2.61 showed it with wrong colours. The NMC evidence (lead, 2026-12-10): `/api/v1/media/live/<camera>?profile=main` reports
`{"main":"h264","sub":"h264"}` for the channel whose 2026-12-08 configuration read said `h265`, so today's registry agrees with that
channel's bitstream; the guard is for the next stale registry. 2.62 ships without it; this is for 2.62.1.

- The rule (`vendor_io.live_fix_codec(recorder, channel, profile, registry_codec)`): the registry's codec picks the filter, unless the
  stream was SEEN to carry another codec - then no filter (the stream plays with the recorder's colour flag instead of not at all).
  Nothing seen: the registry's codec, exactly as COLOR-FLAG-2620 built it. An unknown registry codec: no filter, as before.
- Applied in `LiveSources.url`, the one builder of the live source for both the live open (`routers/media.ensure_camera_stream`) and
  the stream sync (`autosync.ensure_streams`), so they always write one source; and in the playback session's codec
  (`playback._recording_codec`, the camera's main stream).
- What is "seen" (`colour_evidence.observe_codec` / `observed_codec`, process memory, at most 1024 streams, reset with the evidence):
  - go2rtc's producer codec (`receivers[].codec`, `producer_video_codec`, as `live_choice` reads it) from listings the add-on makes
    anyway: `Go2rtc.list_streams` and `probe_video_codec` hand their result to `colour_evidence.note_listing` (never raises, no request
    of its own). No new polling.
  - the SPS codec of a live viewer's MSE init segment (`InitProbe`, section 2).
  - Only the camera's OWN stream counts (`own_stream`): never a transcode variant (`<stream>_h264` is another codec by design), never a
    Home Assistant, playback or manual-source stream, never an export (an old recording may be another codec than the live stream; it
    still raises `mismatch` in health as before, but does not move the live source).
  - The latest observation wins; an unknown codec (no producer yet, a dead stream) never replaces a known one.
- Read before build: the live open now fetches the listing that `ensure_stream` fetched anyway BEFORE it builds the source and hands it
  to `ensure_stream(streams=)`; the stream sync reads its one listing per run at the start (it was read at the first write). So a
  running 2.61 stream (no filter, producer codec known) never gets the wrong filter, even on the first build. Request counts are
  unchanged (the live open's transient-source fallback reuses the same listing: one request fewer there). A go2rtc failure surfaces
  where and as it did: the sync keeps the failure and raises it where the listing is first needed; the live open falls back to the old
  call.
- Unknown at build time, corrected later: a stream built with the wrong filter is dead, so go2rtc reports no codec and nothing changes;
  when a reading later disagrees (a viewer's init segment, or a listing that shows the real codec, e.g. after the registry was
  corrected), the next live open or sync (at most `autosync.INTERVAL_S` = 600 s) builds the source without the filter, and
  `ensure_stream` writes it only because it really differs (`stream_up_to_date`).
- No flapping: the decision depends only on (registry codec, latest observation). A stream without the filter keeps being seen with its
  real codec, so the next builds give the same source (`unchanged`). When discovery corrects the registry to the real codec, the filter
  comes back - one more write - and stays.
- Health: a disagreement is the finding's reason `mismatch` (stage `codec` when no colour reading exists yet; with a bad delivered
  reading, stage `delivered`), shown as "run camera discovery". A clean delivered reading clears it (viewers are fine). With the fix
  off there is nothing to withhold, so no finding.
- Limits: observations live in memory (a restart forgets them until the first listing after it, which comes with the first sync or
  live open). A stream that is ALREADY dead from a wrong filter yields no reading (go2rtc reports no codec, a viewer gets no init
  segment), so the guard cannot see it; it recovers when camera discovery corrects the registry (the filter then matches). That
  includes a stream 2.62 wrote with a wrong filter before 2.62.1 is installed. The guard prevents the wrong filter on every stream
  that was seen running (2.61's unfiltered streams, any stream after a correct build); it does not detect a dead stream. Exports are
  unaffected (their codec is read from the file, section 1). Section 6 (M1) closes the dead-stream gap from the live sockets.

## 5. Review follow-ups (2.62.1 review, 2026-12-11)

- L3, the export remux: the remux with the colour filter was one ffmpeg call, and its failure sent the whole export to the raw
  fallback (no MP4). Now a file whose remux with the filter fails is remuxed once more without it (`exports._finish`; only
  `RuntimeError`, the non-zero exit of `_ffmpeg`; the partial output is removed first). The file keeps the recorder's description; the
  manifest's `colour` block counts it (`filter_failed_files`, and it no longer counts in `fixed_files`), and the notes say the filter
  failed on N files, which were remuxed without it. A second failure, or a failure of a file that had no filter, goes to the old raw
  fallback exactly as before.
- L4, the stream names: `colour_evidence._NAME` took `[A-Za-z0-9-]` for the recorder id and the variant suffix, while go2rtc's
  `NAME_RE` (and so `stream_name`) also takes `_` and `.`. A recorder id such as `site_a` or `nvr.2` matched nothing, so the evidence,
  the codec guard and the health finding were silently inactive for it. The class is now `[A-Za-z0-9_.-]` (lazy recorder id, still
  bounded by `_ch<n>_<main|sub>`; `smplwise_ha_` and `smplwise_pb_` still excluded).
- L5, the health summary: every summary (each operator's health poll) ran `SELECT * FROM cameras WHERE enabled = 1` and parsed each
  row's registry JSON once any listing had been noted (a listing records every stream's codec). The summary now goes through
  `colour_evidence.summary_findings`: nothing seen -> no query; otherwise the last result is reused while no reading or codec changed
  (a generation counter moves only when a reading is recorded or a stream's codec family changes, so repeated equal listings do not
  move it) and it is younger than `SUMMARY_CACHE_S` (30 s), keyed by the settings object and data directory. A new observation is seen
  at once; a camera or settings change within 30 s. The administrator's full health report calls `findings` directly (always fresh).

## 6. M1: the cold start of the codec guard (2.63.0)

The gap (section 4, Limits): after a restart nothing is observed, so the first build takes the registry's codec. A stale registry (NMC,
08.12: `h265` for a channel that sent H.264) gives the filter of the wrong codec, go2rtc's ffmpeg exits, and nothing is ever observed.

### Why not the listing ("consumers > 0 and no producer codec for N seconds")

The preferred option of the earlier M1 proposal (design only, in this note at 0a48555cb) read go2rtc's listing. It cannot see this
failure: go2rtc attaches a consumer only after one of the stream's producers started and its tracks matched (go2rtc's `AddConsumer`: the
error is returned to the viewer and the consumer is not added), so a source whose ffmpeg exits is listed with `consumers: null` and a
producer with only its `url` - exactly like an idle stream. And the rule would misfire on a working stream whose only consumer asked for
audio (no video receiver, so no video codec). Not implemented; the same idea is read where the failure IS visible: the live viewer's
socket, which the add-on relays anyway. (go2rtc's behaviour here is from its stream code as known, not re-checked against a running
go2rtc in this change - NOT_RUN below.)

### The evidence: what a live socket says (no request of its own)

- `routers/media._live_relay` already watches go2rtc's text frames (`live_diag.LiveDiag`). go2rtc answers a socket with its `mse` codec
  line or its `webrtc/answer` only after the consumer was attached (the producer started); a dead source gets an `error` frame instead.
  `LiveDiag.start_outcome()`: `answered`, the first error's class (`live_diag.classify`, unchanged), and two booleans read from go2rtc's
  error text (the text itself is kept only sanitized, as before, and never reaches the viewer - VIDEO-SECFIX-2520 unchanged):
  `filter_error` (ffmpeg's words "bitstream filter": "... is not supported by the bitstream filter ...", "Error initializing bitstream
  filter", "Unknown bitstream filter"; a source's own options say `-bsf:v`, never these words) and `producer_ran` (go2rtc's
  `codecs not matched`: its producer ran, the viewer's browser does not take that codec).
- When go2rtc answers, `colour_evidence.note_started(stream)` runs at once; when the socket ends, `colour_evidence.note_session(stream,
  seconds=..., **start_outcome)`. Recorder camera streams only (`smplwise_<rid>_ch<n>_<main|sub>` and its transcode variant, which reads
  the camera stream through go2rtc's RTSP server, so its failure is evidence for the camera stream); never HA, playback, manual-source or
  foreign names. Never raises.
- `vendor_io.LiveSources.url` (the one builder of the live open and the stream sync) records what it built: `note_build(key, family)`,
  the filter's codec family or None (`vendor_io.live_filter_family`: the fix off, the native client, an unknown codec, or held off).
  A playback session's codec (`playback._recording_codec`) follows the guard but is not a build of the live stream.

### The rule (`colour_evidence`, process memory, same bound and reset)

A socket of a stream this process built WITH the filter, that never got go2rtc's answer:

| what the socket saw | meaning | effect |
|---|---|---|
| an error naming the bitstream filter | ffmpeg says the filter cannot run on this stream | suspect at once (`why: filter`) |
| another error frame, not on the recorder's side | the stream did not start, cause unknown (`exit status 234`, a cut stderr, a dropped connection) | a failure (`why: failed`) |
| no answer and no error for `SUSPECT_AFTER_S` | go2rtc kept the viewer waiting: the stream did not start | a failure (`why: no_answer`) |
| an error of class auth / timeout / refused / not_found / busy (`INPUT_FAILURES`), camera's own stream | ffmpeg's INPUT failed (the recorder), before its output and the filter; the unfiltered stream would fail the same way | nothing |
| `codecs not matched`, or go2rtc answered | the producer ran, so the filter ran | a start: the failing clock stops; with the filter built, the count is cleared |
| closed sooner, no answer, no error | the viewer left | nothing |
| the add-on's own socket to go2rtc failed | go2rtc down | nothing |

A failure becomes a suspect once the stream has failed for `SUSPECT_AFTER_S` with no start in between (the failing clock: the first
failed socket's start; a start, a producer codec in a listing, or a delivered init segment stop it; a new build starts it over). The player
retries a failed stream at 3, 6, 12 ... 30 s (and falls back from sub to main), so a dead stream gets there in two to four sockets; a
single blip does not. A stream built WITHOUT the filter is never a suspect.

**N = `SUSPECT_AFTER_S` = 15 s.** go2rtc's normal start of an ffmpeg source is a few seconds (the RTSP handshake under ffmpeg's 5 s
`-timeout`, its input probe, the first keyframe of a GOP of up to ~4-6 s); 15 s is clear of that, and it is below the player's own
give-up on an MSE start (`MSE_TIMEOUT_MS` 20 s), so a socket left waiting is still counted. The proposal's "about 15 s" for the same
reason. A definite error (`filter`) needs no N.

**Held off.** `vendor_io.live_fix_codec` returns None while `colour_evidence.withheld(key, family)`: the next build (live open or sync)
writes the source WITHOUT the filter - the same source otherwise (`ffmpeg:<rtsp>#video=copy#backchannel=0`), one write because it really
differs (`stream_up_to_date`). Only that stream, only that filter's codec (a registry corrected to the other codec builds its own filter).

**Bounded retry.** The held-off filter is tried again only when (a) the unfiltered stream was seen with the filter's codec after the
mark (a producer codec in a listing made anyway, or a viewer's init segment) - so it is the right filter for that stream - and (b)
`RETRY_S * 2^(tries-1)` passed since the mark: 600 s (one stream-sync interval) after the first, 1200 s after the second. After
`MAX_TRIES` = 3 marks in a row with no start of the filtered stream between them, the filter stays off in this process (until a restart,
or until discovery changes the registry's codec). A start of the filtered stream clears the count, so separate blips months apart never
add up. Seen with ANOTHER codec instead: section 4's rule takes over (`mismatch`, held until discovery corrects the registry). Worst
case of a filter that never runs although the codec agrees: 3 failed sockets and 5 rewrites (each followed by the player's retry that
plays), then stable.

**Log and health.** A mark logs a warning with the stream name, the filter's codec, why, and the try ("colour fix held off on
`smplwise_<rid>_ch<n>_<profile>`: the stream did not start with its h265 filter (filter; try 1 of 3); the next build leaves it out"; the
third: "... for good ... until the add-on restarts or camera discovery changes the codec"); a retry and a filter that runs again log
at info. Names and codecs only - never a source or an address. Health: the `video_colour` check (WARNING, orange, no banner, no bell -
section 2) gets the reason `suspect` ("הזרם לא עלה עם תיקון הצבעים, ולכן התיקון הושהה בו כדי שהווידאו יוצג" / "the stream did not start
with the colour fix, so the fix is held off for it to keep the video playing"; action: run camera discovery), stage `start` until a
colour reading exists, and `meta.streams[].suspect` = `{why, tries, final}` for support. Once the unfiltered stream is seen as another
codec the finding is `mismatch` (section 4); a clean delivered reading clears it.

### Limits

- Evidence needs a live viewer: a stream nobody opens stays as built (it is not needed either). WebRTC and MSE sockets both count.
- go2rtc's error text: the bitstream-filter words come from ffmpeg's stderr, which go2rtc puts in its error frame (VIDEO-SECFIX-2520
  records that it does). If a go2rtc version cuts it, the error is an unexplained failure and the 15 s path still applies.
- A transcode variant that fails for its own reason (its encoder) while the camera stream works is read as the camera stream failing;
  the camera stream's producer codec in the listing each live open makes stops the clock while it runs, and the retry bounds the rest.
- Memory only: a restart forgets marks and counts (a dead stream is found again by its first viewer).

## Tests

- New `tests/test_color_followup_2621.py` (55 tests at a2487d1e6, 62 after the review follow-ups of section 5, no skips: the real-ffmpeg ones ran): the SPS reader on synthetic SPS (x264 High 0/0/0 and 1/1/1, x264rgb High 4:4:4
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
- The codec guard (section 4), 9 of the 55: agree / disagree / unknown (`live_fix_codec`, per stream and recorder, an unknown codec
  never clears a known one, an unknown registry codec builds no filter); only the camera's own stream is an observation (a transcode
  variant, HA / manual / foreign names and an export are not; a bad listing never raises); with the REAL `Go2rtc` adapter on an
  in-memory go2rtc whose producer dies on a wrong-codec filter: an agreeing stream keeps its filter and is written once; a running
  2.61 stream seen as H.264 never gets the H.265 filter (no write at all); unknown at build -> the registry's filter (dead stream, no
  codec, no change) -> a later reading disagrees -> exactly one rewrite without the filter -> stable over further syncs -> the
  registry corrected -> one rewrite back to the right filter (3 writes in total); the live open (`ensure_camera_stream`) reads the
  listing before it builds; `LiveSources.url` and the playback session codec apply the guard; health reports a live disagreement as
  `mismatch` (stage `codec`, then `delivered`), cleared by a clean reading, none with the fix off; a go2rtc failure at the early
  listing leaves the live open's calls and the sync's error and request count as before.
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
- After the codec guard (final tree, same environment):
  - 685 passed, 1 failed: the new suite, test_color_flag_2620, test_autosync, test_cam_h264_verify_2361, test_camera_sources_2410,
    test_frigate_live_0180, test_frigate_restream, test_go2rtc_owned_streams, test_go2rtc_stream_sync_2436, test_multi_nvr,
    test_multi_nvr_identity, test_multi_nvr_live, test_playback_cap / dst_2580 / race / release / scrub_2341 / stall_settings / sync /
    timing_t074, test_stream_codecs, test_live_h265, test_live_socket_caps_2440, test_live_review_fixes, test_ha_camera_live,
    test_intercom_media, test_media, test_provision_wiring, test_provision_live_source_cache, test_provision_p3_wiring,
    test_provision_backchannel, test_provision_v2_2590, test_provision_playback, test_exports, test_provision_export_credentials.
    The failure: `test_multi_nvr_live::test_disabling_a_recorder_applies_at_once...` - `two.hits` holds one
    `GET /ISAPI/Event/notification/alertStream` of the disabled recorder's event-listener thread (a path this change does not touch),
    the load-sensitive flake recorded in CR-RESPONSE-MODELS-D-2470 and NVR-PUSH-AUTOCONF-2620. Alone on the final tree: passed in the
    three-file re-run, then 1 failed and 1 passed. On the base 470a427d1 (a scratch worktree, removed afterwards), alone, 4 runs:
    2 failed the same way, 2 passed - pre-existing, not caused here.
  - 292 passed: the health, i18n, wire and ratchet suites listed above plus test_recorder_health.
  - ruff `F` on every changed Python file: clean.
- Runner (light, 2026-12-10, `nice -n 19`, a scratch directory removed afterwards; no gate unit or gate file touched): ffmpeg 6.1.1
  (the add-on image carries 6.1.2) on synthetic 0/0/0 clips (libx264 + MP2 audio, libx265): the exact remux command of
  `exports._finish` with the filter gives `h264 High bt709/bt709/bt709` and `hevc Main bt709/bt709/bt709` (ffprobe) and VUI 1/1/1
  (this branch's `video_vui`), the trim step after it keeps 1/1/1, the decoded frames equal the source's (framemd5, both codecs), and
  `h264_metadata` on the H.265 file exits 234 ("Error opening output files: Invalid argument").
- go2rtc's MSE init segment: this branch's reader on the NMC MSE captures (read-only, numbers only, nothing copied): every stream
  `h264 high 5.1 chroma 1 vui 0/0/0` -> flagged; the capture made through the fixed source reads 1/1/1.

- Review follow-ups (section 5, PC, Python 3.12 venv, 2026-12-11): 126 passed - test_color_followup_2621 (62),
  test_color_flag_2620, test_health_warn_2620, test_health_summary, test_health_report; 24 passed - test_exports,
  test_export_scheduling, test_exports_housekeeping_2440, test_provision_export_credentials, test_singletons_registered. ruff `F` on
  the changed Python files: clean.

- M1 (section 6, PC, Python 3.12 venv, `SW_WIRE_STRICT=1`, 2026-12-11), written first and seen red: 16 new tests in
  test_color_followup_2621 (78 in the file). With the REAL `Go2rtc` adapter on an in-memory go2rtc that also answers a viewer's socket
  (a consumer only once the producer started; a dead source lists no consumer and no codec, like an idle one): cold start with a stale
  registry (H.265 registry, H.264 camera) -> one failed socket naming the bitstream filter -> one rewrite without the filter -> plays ->
  seen as H.264 -> stable for 30 days of syncs -> the corrected registry brings the H.264 filter (3 writes); a correct registry keeps its
  filter (1 write, never held off); an unexplained error needs 15 s of failing (2 sockets: no, 3: yes); a socket left 15 s without an
  answer counts, a shorter one does not; a start, or a listing's producer codec, stops the failing clock; recorder-side errors (401,
  timeout, refused, 404, 453) never hold the filter off, `codecs not matched` is a start, the add-on's own go2rtc socket failing is
  nothing; the transcode variant's failure counts for its camera stream; a stream built without the filter is never a suspect (nor HA /
  manual / playback / foreign names); flapping bounded: a filter that never runs is retried after 600 s and 1200 s only, then stays off
  (6 writes in all, stable after 90 days); no retry before the filter's codec is seen; a retry that runs clears the count; the state is
  bounded and reset; `LiveDiag.start_outcome` keeps two booleans, never the text; the live route notes go2rtc's error (the viewer still
  gets `upstream_error`) and its answer; health `suspect` (stage `start`, `meta.streams[].suspect`, Hebrew and English, warning level),
  then `mismatch` once the codec is seen, cleared by a clean reading, none with the fix off; playback follows the hold-off.
  - Before the change (head 0a48555cb): the requested suites - test_color_followup_2621, test_color_flag_2620, test_health_warn_2620,
    test_health_summary, test_health_report, test_live_h265, test_live_socket_caps_2440, test_go2rtc_stream_sync_2436 - 212 passed.
  - After: the same suites 228 passed (212 + the 16 new); on the final tree, the same suites plus test_singletons_registered: 232
    passed.
  - Neighbours (same tree but for the last docstring wraps): 537 passed, 1 failed - test_singletons_registered, test_video_secfix_2520,
    test_video_transport_2400, test_webrtc_reach_2590, test_intercom_capture_lease, test_multi_nvr_live, test_media,
    test_live_review_fixes, test_live_logs_2610, test_autosync, test_provision_live_source_cache, test_provision_wiring,
    test_provision_p3_wiring, test_playback_sync, test_stream_codecs, test_module_health_2610, test_log_export_t033,
    test_wire_drift_2550, test_ha_camera_live, test_intercom_media, test_recorder_health, test_i18n_backend_2490 / b / c,
    test_provision_v2_2590, test_cam_h264_verify_2361. The failure,
    `test_video_secfix_2520::test_recorder_camera_live_never_forwards_or_logs_the_error_text` (TypeError in its stand-in relay), is
    PRE-EXISTING on this branch: it fails the same way at 0a48555cb (a scratch worktree, removed afterwards) - the stand-in had no
    `on_bytes` parameter since section 2 added it. Fixed here (the stand-in accepts it); test_video_secfix_2520 then 10 passed.
  - ruff `F` (0.17.5) on every changed Python file: clean.

## NOT_RUN

- The full gate and the frontend suites (no frontend file changed).
- The codec guard against a real go2rtc (covered by the real adapter on an in-memory go2rtc API; go2rtc's producer codec field is the
  one `live_choice` and LIVE-H265-2341 already read).
- A live MSE session against a real go2rtc 1.10 with this branch (the init-segment path is covered by the NMC captures and the relay
  test; COLOR-FLAG-2620's runner table showed go2rtc's fMP4 carries the same `avcC` / `hvcC`).
- M1 against a real go2rtc: the dead-source behaviour (no consumer attached, the error frame with ffmpeg's stderr) is from go2rtc's
  stream code as known and VIDEO-SECFIX-2520's record of its error text; the tests use an in-memory go2rtc. A runner check (a
  `smplwise_` test stream with a wrong-codec filter, a WebSocket `mse` request, the frames and the listing read back) is the next step.
- The site: nothing was written to any recorder, go2rtc or site.

## Rollback

Revert the branch's commit. No migration and no stored data: the evidence is process memory; the registry's `profile_setting` key is
rewritten by the next discovery after a revert (and is ignored by older code). An export made with the fix keeps BT.709 in its MP4;
setting "תיקון צבעים בזרם" to "כבוי" makes new exports keep the recorder's flag.

## DRAFT CHANGELOG line for 2.63.0 (section 6, M1; the release lead pastes it)

```
- תיקון הצבעים בווידאו החי של מקליטי Provision-ISR: זרם שלא עלה עם התיקון (למשל אחרי הפעלה מחדש, כשרישום המצלמה מציין קידוד שגוי) נבנה מחדש בלי התיקון כדי שהווידאו יוצג, והתיקון נוסה שוב מאוחר יותר במספר מוגבל של פעמים; בבריאות המערכת מופיעה על כך אזהרה כתומה עם הצעה להריץ גילוי מצלמות. - Provision-ISR live colour fix: a stream that does not start with the fix (for example after a restart, when the camera registry records the wrong codec) is rebuilt without it so the video plays, and the fix is retried later a limited number of times; system health shows an orange warning with a suggestion to run camera discovery.
```

## DRAFT CHANGELOG line (for the 2.62.1 section; the release lead pastes it)

```
- ייצוא הקלטות ממקליטי Provision-ISR: קובץ ה־MP4 מקבל את אותו תיקון סימון הצבעים כמו הווידאו החי (בלי קידוד מחדש), כשתיקון הצבעים של המקליט מופעל. בבריאות המערכת מופיעה אזהרה כתומה כשצופים במצלמה עדיין מקבלים את סימון הצבעים השגוי, עם הסבר ומה לעשות. רישום המצלמות כבר לא שומר פרופיל "baseline" שגוי לזרמים של מקליטי Provision-ISR (זו הגדרת המקליט, לא הפרופיל של הזרם). תיקון הצבעים בווידאו החי לא מופעל על זרם שנראה בפועל בקידוד אחר מזה שרשום למצלמה, כדי שהזרם לא ייעצר; בבריאות המערכת מופיעה על כך אזהרה עם הצעה להריץ גילוי מצלמות. - Provision-ISR recording exports: the MP4 gets the same colour-marking fix as live video (no re-encoding) when the recorder's colour fix is on. System health shows an orange warning when a camera's viewers still receive the wrong colour marking, with what it means and what to do. The camera registry no longer records a wrong "baseline" profile for Provision-ISR streams (that is the recorder's setting, not the stream's profile). The live colour fix is no longer applied to a stream seen to carry a different codec from the one the camera registry records, so that stream keeps playing; system health warns about it and suggests running camera discovery.
```
