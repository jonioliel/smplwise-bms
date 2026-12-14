# RECORDER-DOWN-2641 - a recorder that is down is said to be down, by name

Branch `pilot/RECORDER-DOWN-2641` from `v2.64.0` (`c03cca630`). Target: 2.64.1. Not merged.

## 1. The case

A site with three Provision-ISR recorders (2.63.2). The first (primary) one stopped answering completely: no API, live sockets
`upstream_error`, stale snapshots. Health said "the recorder does not answer queries - live video and recordings work as usual", named no
recorder, stayed orange; 15 of its 16 cameras were still `online` three hours later; the stream sync line said "the existing streams
keep working". `recorder.unreachable` opened about 3 minutes after the last event, `nvr.offline` (critical, no recorder name) 2 h 40 min
after that. The two working recorders were announced as unreachable five times, for silences of 2-4 minutes.

## 2. Root cause

The verdict asked `video_evidence` whether live video of the recorder had been seen. The evidence always belonged to the right
recorder (the stream name says which one; "evidence of any recorder" was checked and is not the cause). It was wrong in other ways:

1. A live session was recorded as proof of video when it **ended**. A tile that played before the outage and was closed during it became a
   fresh proof, dated after the recorder had died.
2. An answer of the video service (the negotiation, the init segment) counted as video.
3. For a Provision recorder the proof never expired and was not compared with the start of the outage.
4. Nothing ever looked at the video when nobody was watching.
5. Only the primary recorder was judged in the summary, and the text did not name it.

The regression test reproduces the site's sentence on the old code through items 1-3. Which of them produced it at the site cannot be
confirmed from here (no site access).

- `nvr.offline` 2 h 40 min late: it fires when the summary item `nvr` is an error for 120 s. The wrong verdict kept the item at the
  warning `nvr_api` until a later failure of a live session turned it over. This is read from the code and fits the times; it was not
  measured at the site. The two escalations are the normal ones of an unacknowledged critical notice.
- It was also a duplicate of `recorder.unreachable`: each had a rule against repeating the other only in one direction and only before the row was open.
- `recorder.unreachable` never followed a verdict that got worse: a row opened as a quiet notice stayed one.
- Cameras: `cameras.status` is written by a successful discovery only, so nothing ever took `online` away.
- Two working recorders announced: the threshold was 120 s of wall time, which is as little as two failed checks.
- Module health always orange: the module page builds the report without probing, and "not checked in this request" was counted as a
  warning of the video module.

## 3. What changed

**One verdict** (`health_levels.recorder_problem`, `recorder_health.outage`), read by the summary, the report, the recorder card, the
notifications and the cameras' status:

| the recorder | its own video | said | level |
|---|---|---|---|
| does not answer, less than the grace period | any | not answering, not known yet | card only: orange |
| does not answer | checked and plays | API silent, its live video was checked and plays; whether it records is not known | warning |
| does not answer | not known | API silent, not known yet whether its video works | warning |
| does not answer | checked and gone | disconnected: no live video, it may not be recording, check power and network on site | error |
| refuses the login | checked and gone | no access to the recorder and no live video | error |
| does not answer | nothing can tell (no video service, no camera, a Hikvision recorder without proof) | no answer from the recorder; live video and recordings may fail | error, as before |

- No text claims that recordings work.
- **Evidence** (`video_evidence`): a session proves video only while frames arrive. A proof counts for 15 minutes and only if it is newer than
  the start of the outage. When a recorder is silent for two checks, the poller asks the video service for one picture of up to three of that recorder's
  streams (other cameras each time, every 5 minutes, not while a viewer proved the video less than a minute ago). It reads by stream name; it creates and
  changes no stream. One picture proves the video. **"No live video"** is said only when
  - the video service itself answered with an error. Our own limit (20 s, the same constant as the stills of the product) running out is "not known";
  - two checks failed, on different streams and with no proof between them, or every stream of the recorder was tried. The second check is made at the
    next pass; if that one says nothing about the recorder, the five minutes are back;
  - the failure is the recorder's: a picture of a recorder that does answer comes through. Where no recorder answers (or there is only one), only the
    service's own words for a failed connection count (`dial ... i/o timeout`, `connection refused`, `no route to host`, `unreachable`, and not to the
    service's own address). Any other error is "not known": a stream that runs through ffmpeg (the colour fix) also fails when the converter is slow to start;
  - no viewer received video since the check began. Proofs newer than the start of the check are kept.
- "No live video from it" is said only when the poller itself found the recorder silent. With only the alarm channel down, one dead camera's failed session
  is not enough for that sentence.
- **Grace period**: `offline_after_min` (default 5, range 2-60, Settings > Health and jobs > recorder thresholds) **and** three failed checks in a row.
  The same value drives the notification, the health level and the cameras. A recorder that failed a check is read again within a minute, alone, until it is
  judged, so the minutes hold with a poll interval of 15 minutes too.
- **An open alert ends only after a check that found the recorder answering.** A restart of Arx is no such check. A recorder that was not read yet since the
  start is not judged (none of its alerts is closed or repeated), and when its first check after the start fails, the outage goes on from the start of the
  open alert: no new grace period, red stays red, and "since" is the outage's start. Before there is new evidence the alert's own words stand: a quiet
  notice stays quiet, too. In a running process every silence has its grace period, also while an alert is open because only the alert stream is down.
- **A recorder nobody reads has no alert.** Switched off or removed: its alerts are closed at once, without "it is back", its readings are forgotten, the
  summary says nothing about it, and the monitor opens nothing new (before: a new critical alert every 30 s until the next full poll). A recorder whose
  connection cannot be built (an unreadable password): the same for its alerts, and its card says "not known". "Not read yet" and the poller use one list.
- **One outage, one alert, also after the update**: 2.63.2 could leave two rows open for the first recorder. The more severe one stays (then the one
  somebody acknowledged, then the one with the name), with the recorder's name and the earlier start; the other is closed silently.
- **Every recorder by name**: items `nvr_down_<id>` (error) and `nvr_api_<id>` (warning) for the further recorders; `nvr` / `nvr_api` of the first one
  now carry its id and name.
- **Cameras** of a silent recorder become `unknown`, not `offline`, when its video was checked and is gone, when nothing can prove it (a Hikvision
  recorder) after the grace period, or when nothing is known for an hour: a viewer cannot open an `unknown` camera, so "not known" alone takes nothing off the
  wall. Which cameras were changed is kept in the database (setting `recorder_health.cameras_unknown`), and they are put back when the video is proven while
  the API is still silent, also after a restart, or from the first channel reading when the recorder answers; a discovery is asked for then. Cameras
  with a stream address of their own, and cameras a discovery still sees, are left alone. Open camera alerts stay open. No camera change has a push of its
  own in the product: the open walls and the kiosk read the camera list once a minute, and see it there.
- **Notifications**: `recorder.unreachable` is the one announcement: it names the recorder, rises (and is sent again) when the verdict gets worse - at once
  when a check found it, after the policy's own hold (2 minutes) when the video is only not known any more or the video service is down - and closes with
  the existing recovery notice. A better verdict changes the text silently, and only on evidence. `nvr.offline` is held back while it is open, and carries the recorder's name when it does fire (the
  per-recorder source switched off). The two nameless `system.health` notices about the same silence ("does not answer queries", "no events arrive") are
  held back too while that source is on.
- **Partners**: a row that is closed silently (the merge of the two rows, a recorder that was switched off) is silent for people only. The partner webhook
  gets its `resolved` for that row as for any other.
- **Module health**: a check that was not made in this request shows the last known state of the pollers, or "not known", and is not judged. A state
  nothing confirmed for 30 minutes is "not known".
- Frontend: the recorder card says "disconnected" / "not answering" with the whole verdict and the time it began; the new threshold field; the neutral
  "not known" label; the manual stream sync no longer says that the existing streams keep working. Hebrew and English.

### Known limits

- With several recorders that do not answer, one pass of the poller is long: up to 30 s for each of them, and up to about 90 s of video requests when the
  video service hangs (30 s in which requests may start, the last one, and two reference pictures). The readings of a long pass are not called old
  because of its length. The "check now" button no longer waits for the video checks; the poller makes them.
- A dead recorder whose streams are all being watched: the video service may keep a new request waiting instead of answering with an error. Then the
  verdict stays "not known" (orange, a normal alert; the cameras become `unknown` after an hour). Not checked with a real video service.
- A recorder that comes back for one check and fails again within the two minutes in which its alert is still open: the alert stays open, with no recovery
  and no second announcement, and health shows the new silence orange for its grace period.
- The same for a first recorder that is red because its alert stream is down: when its API falls silent too, health is orange during the grace period and
  red again after it. The alert stays open all the time.
- A site with one recorder whose streams run through ffmpeg (the colour fix): if the video service reports a dead recorder only in the converter's words,
  the verdict stays "not known" (orange, a normal alert), never "disconnected".

### To check in the lab (NOT_RUN: nothing here was tried against a real go2rtc)

The error words and times the rules expect come from what the product already knew about the video service (`services/live_diag.py`), from the review and
from a fake; nobody saw them on a running one in this row. Read only; `<g>` is the video service, `<id>` the recorder.
Taking a recorder off the network needs the owner's approval; a recorder that is down anyway serves as well.

1. Which kind of stream it is (prints one word, the full answer holds addresses: `rtsp` is a plain stream, `ffmpeg` or `exec` runs through the converter):
   `curl -s "http://<g>:1984/api/streams?src=smplwise_<id>_ch1_sub" | jq -r '.producers[] | .source // .url' | cut -d: -f1`
2. The picture request of the check:
   `curl -s -m 40 -o f.bin -w '%{http_code} %{time_total}\n' "http://<g>:1984/api/frame.jpeg?src=smplwise_<id>_ch1_sub"`, and when it is not 200:
   `head -c 300 f.bin | sed -E 's/[0-9]+(\.[0-9]+){3}/<ip>/g'`

| case | expected |
|---|---|
| a recorder that answers | `200`, a JPEG |
| a recorder off the network, a plain `rtsp` stream | `500` in less than 20 s, `streams: dial tcp <ip>:554: i/o timeout` or `... no route to host` |
| the same recorder, a stream with the colour fix (`ffmpeg`) | `500` with the converter's words (`exec ...`); write them down |
| the same recorder, while a live tile of the same stream is open | as the second row; if the request waits until our 20 s instead, the verdict is "not known" |

A different text or more than 20 s in the second row is safe (a site with one recorder stays orange), and `_NO_CONNECTION` in `services/video_evidence.py` gets the missing words.

## 3a. The independent review (FIX-FIRST on `3fa679a37`)

| # | finding | change |
|---|---|---|
| 1, 5 | a restart closed the open alert ("it is back"), started the grace period again, turned red to orange, showed the restart as "since" | `open_alerts`, `awaited`, `one_alert`, `record`; `health_tick` keeps `nvr.offline` while the recorder is silent or unread |
| 2 | cameras set to `unknown` did not come back while the API stayed silent | remembered in the database, put back on proof |
| 3 | "no live video" on weak proof; a broken converter | the rules under Evidence |
| 4 | recorders not reached yet after a restart lost their open alerts | not judged until the first check (camera alerts too) |
| 6 | with a long interval three checks took 30-45 minutes | read again within a minute until judged (`PeriodicWorker.wait_after`) |
| 7 | long passes, the manual check a minute longer | the manual check fixed; the pass length is a known limit (above) |
| 8 | an old "connected" shown as a state | 30 minutes at most |
| 9 | a backward clock step | readings and proofs from the future are no evidence; the outage keeps its length |
| 10 | a second outage waited for its first picture check | the recovery resets it |

### The second look (delta at `deadde3f6`)

| # | finding | change |
|---|---|---|
| N1 | switching off a dead recorder closed its alert and opened a new one every 30 s until the next full poll | `switched_off`, `close_gone` forgets the readings, `outage`, `health_tick`, the summary |
| N2 | one failed check followed by "not known" ones: asked for pictures every minute for the whole outage | `pending` is the last check only |
| N3 | no grace period whenever an alert was open | `_recall` only before the first check of the process |
| N4 | "not read yet" and the poller used different lists: a recorder without a usable connection kept its alerts for ever | `_connections`, `_unread`, `unwatched`; its card is "not known" |
| N5 | a quiet notice did not get louder on "not known" / "nothing can tell" | `_raise_open` |
| - | the converter's start-up timeout counted as the recorder's when no recorder answers | `_NO_CONNECTION` |

## 4. Checks

| check | where | result |
|---|---|---|
| `tests/test_recorder_down_2641.py`, the first two tests on the code of `v2.64.0` | PC | 2 FAILED, as intended: the site's false sentence; nothing said about a second dead recorder |
| the same file with the tests of the review round, on the reviewed code `3fa679a37` | runner | 27 FAILED, 23 passed, as intended (list below) |
| the same file (50 tests) at `deadde3f6` | runner | PASS |
| the same file with the tests of the second look, on `deadde3f6` | runner | 15 FAILED, 55 passed, as intended (list below) |
| the same file (70 tests) on the new code | runner | PASS |
| the 57 backend files below and `test_multi_nvr`, `test_multi_nvr_live` at `3eadd57ab` | runner | PASS: 1331 tests, 0 failed (no code changed after it) |
| 53 backend test files around the change (health, recorder health, notifications, media, Provision, readiness, self-heal, wire, i18n) and 4 more (owned streams, Frigate login, recording proof, camera image health) at `780052f70` | runner | PASS: 1281 tests, 0 failed (after it only a docstring of the product code and two tests of the new file changed; that file was run again: 50 passed) |
| `ruff check smplwise` and the new test file | PC | clean |
| `scripts/gen_wire_types.py --check` | PC | no difference |
| frontend at `87a51d262` (no frontend file changed since `c030d1c8d`): tsc, vite build, bundle budget, eslint | runner | clean |
| unit specs: i18n (with the English ratchet and the ar / ru lists), module health, recorder, diagnostics tabs | runner | PASS: 149 |
| browser specs: `evidence-recorder-down-2641` (new: 1440x900, 1024x768, 390x844), `evidence-health-warn-2620`, `evidence-health`, `evidence-status-pill`, `layout-recorder-health` (quick widths), `evidence-recorder-push-help-2600`, `evidence-recorder-alert-link-2630` | runner | PASS: 43, 14 skipped (specs that run in one project only) |
| pixel baselines | - | NOT_RUN: no pixel spec shows the recorder cards or the module page; none was changed |
| the whole backend suite, the release gate | - | NOT_RUN (the train's gate) |
| a real recorder, a real video service, the site, the lab | - | NOT_RUN (no site access in this row) |

Failed on `3fa679a37` and pass now, by finding:

- 1, 5: `test_an_update_during_the_outage_of_the_site` (both severities), `test_the_alert_somebody_acknowledged_stays`, `test_a_restart_neither_ends_an_outage_nor_begins_a_new_one`
  (first and third recorder), `test_a_restart_keeps_the_quiet_notice_quiet`, `test_the_alert_channel_dies_first_and_the_recorder_after_it`,
  `test_the_alert_of_a_recorder_that_was_switched_off_closes_without_a_recovery`
- 2: `test_the_cameras_come_back_when_the_video_is_proven_while_the_api_is_silent` (with and without a restart), `test_only_the_cameras_we_changed_come_back`
- 3: `test_our_own_limit_is_no_word_on_the_recorder`, `test_three_streams_do_not_speak_for_sixteen`, `test_a_proof_in_between_starts_the_count_again`,
  `test_a_check_takes_back_no_proof_that_is_newer_than_its_start`, `test_no_check_while_a_viewer_proves_the_video`, `test_the_converters_failure_is_no_recorders_failure`,
  `test_a_broken_converter_calls_no_recorder_disconnected`, `test_the_check_takes_other_cameras_every_time` (changed for the second check)
- 4: `test_a_restart_ends_no_other_alert_of_a_recorder_either`; 6: `test_a_long_poll_interval_does_not_stretch_the_minutes`; 7: `test_the_manual_check_does_not_wait_for_pictures`,
  `test_a_pass_that_took_long_keeps_its_own_readings`; 8: `test_an_old_connected_is_not_shown_as_a_state`; 9: `test_the_wall_clock_goes_back_during_an_outage`;
  10: `test_a_second_outage_gets_its_first_picture_check_at_once`

Failed on `deadde3f6` and pass now:

- N1: `test_switching_off_a_dead_recorder_ends_its_alert_and_opens_no_new_one` (first and third recorder, disabled and removed): in five minutes of the
  monitor without a poll there were 15 more announcements for the first recorder and 5 for the third one
- N2: `test_one_failed_check_does_not_hurry_the_poller_for_the_whole_outage`
- N3: `test_a_short_silence_while_only_the_alert_stream_is_down_has_its_grace_period`
- N4: `test_a_recorder_whose_connection_cannot_be_built_is_not_known` (first and third recorder, no adapter and no password)
- N5: `test_a_quiet_notice_gets_louder_when_its_video_is_not_known_any_more` (not known, nothing can tell)
- the converter: `test_when_no_recorder_answers_only_a_failed_connection_is_the_recorders` (3 of its 8 texts; the others are right in both)

`test_the_alert_channel_dies_first_and_the_recorder_after_it` was changed with N3: it opens the alert through the product now, and the grace period applies.

`test_the_poller_thread_asks_how_long_to_wait_after_each_pass` is a test of a new parameter: it fails there because the parameter does not exist.

Tests changed because the product's words or rules changed on purpose: `test_health_warn_2620` (the old sentence), `test_recorder_health` (an outage counts
after 5 minutes and 3 checks, it was 120 s), `test_outage_run_t035` and `test_recorder_alert_link_2630` (the item names the recorder). The recording
`fixtures/health_report_char_2450.json` was made again for the new rule: the only differences are the added meta keys `unchecked`, `recorder_id`,
`recorder_name` and `video`.

Screens (mocked data): `docs/evidence/RECORDER-DOWN-2641/`. Seen there and not changed (the shell is not this row's): the top banner is translucent, so
the text of a scrolled page shows through it.

## 5. Open questions (the recommendation is built)

1. A fully disconnected recorder: **error (red banner that can be hidden, critical notice)**, or orange. It is blocking: no video, perhaps no recording.
2. Grace period: **5 minutes**, or 3. The silences seen at the site lasted 2-4 minutes.
3. Cameras of a disconnected recorder: **`unknown`**, or `offline`. `offline` would open one alert per camera for one dead recorder.
4. API silent and the video not verified after the grace period: **orange and a normal alert**, or a quiet notice only.
5. All recorders silent at once, and the video service says about each that it could not open it: **disconnected** (a power or network fault of the site; also the only
   possible verdict on a site with one recorder), or "not known". Any other error of the video service is "not known" in that case.
6. Cameras of a silent recorder whose video is not known: **they keep their state for an hour**, then `unknown`.

## 6. DRAFT changelog line (bilingual)

- מקליט שהתנתק מוצג עכשיו כמנותק, בשמו, גם כשיש כמה מקליטים באתר: הבריאות אומרת מה באמת נבדק ולא מבטיחה שההקלטות עובדות, המצלמות שלו כבר לא נשארות "מחובר", ונשלחת
  התראה אחת עם שם המקליט. שתיקה קצרה של מקליט (עד 5 דקות, ניתן לשינוי) כבר לא יוצרת התראה.
- A recorder that went down is now shown as disconnected, by name, also on a site with several recorders: health says what was really checked and does
  not promise that recordings work, its cameras no longer stay "online", and one notice with the recorder's name is sent. A short silence of a
  recorder (up to 5 minutes, can be changed) no longer raises an alert.
