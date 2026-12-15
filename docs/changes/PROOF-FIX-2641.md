# PROOF-FIX-2641 - recording proof: the strict check, one alert per recorder, the first night, "still filling"

Branch `pilot/PROOF-FIX-2641` from `v2.64.0` (`c03cca630`). Target: 2.64.1. Fixes the findings D2, D7, D11 and D13 of the read-only lab
check of 2.64.0 (14.12). **No migration** (the last one stays 0239).

## 1. A camera that records around the clock was judged by the weaker check (D2)

**Cause.** `KIND_BY_TYPE` (services/recordings.py) had no entry for a timed recording, and `_kind` turned every type it did not know into
`event`. `recording_proof._expectation` then saw no continuous recording and judged the camera as one that records on events: only a whole
day without any recording is a gap. A ten-hour hole read "no gaps", in the signed certificate too.

**Fix.**

- The map knows `TIMING` (continuous) and the combined and smart types the repository names elsewhere. A type that is still not in the map
  is `unknown` ("we do not know why this was recorded"), never an event, and its name is logged once per process. The same rule for
  Provision-ISR (`provision_playback.kind_of`), which had the same hole.
- The expectation no longer depends on the map alone. A camera gets the weaker check only when **nothing** speaks for continuous recording.
  In order: the choice in Settings › Health; the recorder's own evidence (the "continuous" list of recorder health, which is what a Provision
  recorder has, and the recording plan of a Hikvision recorder, next point); a continuous type in the answer; the day recorded at least 97 %;
  most of the camera's nights of the last week recorded at least 97 % (so the one night with a ten-hour hole stays strict whatever its type
  is); else events. An unknown type is no evidence either way (review, finding 9): alone it gives the weaker check, which is counted and
  worded as weaker - never silence, and never an alert every morning for a camera that records on motion.
- **The recorder's recording plan** (delta review, N1). `GET /ISAPI/ContentMgmt/record/tracks`, the read the storage page already makes, tells
  what each camera is planned to record. When the plan of the checked weekday is continuous for the whole day the check is strict, whatever the
  type and the earlier nights say, also on a camera's first night. Only the blocks that record count: the track's "default mode" says CMR for all
  16 channels at the lab, while the blocks of channels 1-10 record on motion. A plan on motion is no evidence for the strict check and no
  evidence against the others.
  - No source speaks against another, so the plan is read only when the others did not decide: one answer holds all the cameras of the recorder
    and is kept for the night, outside any database connection. Other vendors are not asked.
  - A recorder that is busy puts the camera off like a busy search does. After three failed reads in a night, or one refusal, the night goes on
    without the plan: an unreadable plan is never an error of the night.
- **Holes do not end the strict check** (delta review, N1). Without a plan to read and with an unknown type, the "most nights of the week" evidence
  is gone after about four nights with a hole. A camera that was judged strictly on its last night that was not full stays strict
  (`strict_so_far`) until a whole week has passed with neither a full day nor a gap. A plan on motion, or recordings that are all of a known
  event type, release it at once.

**The other uses of the map.**

| use | effect of `unknown` instead of `event` |
|---|---|
| time bar and recordings list (routers/recordings.py, sw-timeline) | drawn as plain recording (it was too); the kind's word is "unknown" |
| playback (routers/playback.py), frames, cases, recorded days | only the times are used |
| the recorder event log (events_derive.py) | a timed or unknown recording is no longer written as an event (it was: a false event per file) |
| history map | draws it as it did |
| Provision search with a kind filter | an unknown type is left out of a filtered search (it was counted as an event); no filter = it is returned |

**Nights already stored.** A stored night holds the recorded seconds but not the single recordings, so it cannot be judged again. It is read
differently instead (`weaker_check`), without a change to the table: a night judged as `events` whose whole unrecorded time is at most the
gap threshold is **proven** gap-free (at the lab: the six cameras with 86,400 s); any other is counted as "checked only for a whole day
without recording".

**The certificate.** Such a night has a mark of its own, `W` "Partly checked" ("נבדק חלקית"), and is not a fine day: it is outside `ok_days` and
the percentage (fully checked and fine days / days in service). `clean` is false while there is one. The document and the screen use one word for
the result, `recording_certificate_engine.result_of`: `clean` green, `partial` neutral (nothing wrong was found, not every day was fully checked),
`problem` orange. The headline says that gaps were checked on some days only (or on none), the caption of the percentage reads "fully checked
and fine", and no table prints "0" gaps for a camera that was only partly checked. The signed statement (`SWRC1`) and the verification did
not change. A certificate issued by 2.64.0 keeps its signed numbers and still verifies; because it did not count such nights, one with an
events camera is shown, and printed from now on, as `partial` with "on some camera-days". A PDF that 2.64.0 already made and stored keeps
its bytes (it is verified byte for byte); issue the month again for the new wording.

**The building report** has the same remark and the same `clean`.

## 2. One cause, one alert (D11)

| cause | alert |
|---|---|
| cameras of one recorder below their days-kept target | one row per recorder: its name, the number of cameras, the lowest camera with its days and target. One camera alone is named |
| the same gap (start and end within 10 minutes) on at least 3 cameras of a recorder | one row per recorder and checked day |
| more than 5 cameras of a recorder with gaps of their own on one day | one row per recorder and checked day, with the longest gap |
| any other gap | one row of its camera and checked day, as before - also when the camera shares a gap with others and has another one of its own |

- **In place.** When the numbers or the cameras change the row gets the new words, without a push. It resolves when every camera keeps its
  days (a gap row: the next morning, as before). An unanswered night keeps the rows: a recorder's row remembers its cameras
  (`origin.cameras`) and stays while one of them does not answer.
- **Both ways.** "Check again now" may show that a shared gap belongs to two cameras only. The recorder's row then goes on as the first
  camera's row and the second gets a quiet copy of it (`notify.split_off`: same start, recipients, read and acknowledged state, no escalation of its own). No push and no
  "all clear". A camera with a gap nobody was told about is a new alert.
- **Once per night.** While a recorder's night is still being checked nothing is announced, changed or closed, so the alert carries the final
  numbers. The night is over when every camera has its result, or when nothing was checked for 20 minutes.
- **Upgrade from 2.64.0.** The open per-camera rows collapse in the first pass: one goes on as the recorder's row (same id, recipients, read
  and acknowledged state), the others close as `superseded`. No push and no "all clear" message, also with the resolve notice switched on.
- **Who sees it.** A recorder's row has the subject `system` (`system.configure`), like every `recorder.*` alert. The default recipients are the
  managers, as before. A camera's row keeps the camera's scope.

## 3. The first check waits for the check hour (D11)

The setting `recording_proof.first_check` holds the version and the time of its first run. A version that runs for the first time waits for the next
check hour. "Check again now" works at any hour, a night that already has results is finished, and a plain restart of the same version still
catches up a check hour it missed.

## 4. "Still filling" (D11)

A camera below its target is `filling` when the recorder's disks have at least 1 % free (a reading of recorder health at most 6 hours old) **and**
the camera never had an older recording on this recorder, on any night we know. A replaced or formatted disk is therefore `below` every
night until the target is met again. It is not a warning and not an alert, and it is never "fine": the screen has its own word and count
("עדיין מתמלא" / "Still filling"), health says how many cameras, and the certificate and the building report both count the night as below the
target and say why. An open alert whose cameras turn out to be filling closes as `superseded`, without an "all clear": nothing recovered. No
disk reading, a full disk or a recorder that already deletes = below the target. In the table it is `below` with the mark `still_filling`, so
an older version reads the stricter word.

## 5. The building report (D7, D13)

- **D7.** The recording section was shown whenever the month had calendar days (`building_report_extra.has_data`). It now needs a night that was
  checked. A month in which the proof was on and checked no night has the reason `no_night` and one sentence, "Recording proof: No night was
  checked this month", in the preview, the PDF, the plain text, the mail and WhatsApp - never part of "nothing to report". The proof switched
  off stays REPORTS-FLAKES-2641's rule: one name in the closing line.
- **One line everywhere.** The section's summary is one text (`building_report.recording_text`), so every output has the same remarks beside the
  gaps: "16 cameras · 0 gaps · 1 below the target (1 because the recorder is still filling) · 11 nights partly checked · 3 unknown nights". The
  preview, the PDF and the plain text also have the two full sentences; a test compares the screen's words with the document's.
- **D13.** "Available for the whole month" is said only when the whole month was measured; else "available since the measurement began,
  14.11.2026".

## 6. Files

Backend: `services/recordings.py`, `recorders/provision_playback.py`, `recording_proof.py`, `recording_certificate.py`,
`recording_certificate_engine.py`, `building_report.py`, `building_report_extra.py`, `building_report_layout.py`, `notify.py` (new
`hand_over`, `split_off`), `notify_policy.py` (comment), `sysnote_text.py`, `health_report.py` (one expression), `health_report_text.py`,
`insights_delivery.py`, `wire/recording_proof.py`, `wire/recording_certificate.py`.
Frontend: `recording-proof-card.ts`, `recording-certificates-card.ts`, their logic modules, `insights/report-preview.ts`, `insights/model.ts`,
`api/insights.ts`, the Hebrew and English texts, the generated types.

## 7. The independent review (at `dbd3485a2`, FIX-FIRST)

Tests: `tests/test_recording_proof_review_2641.py`, one block per finding.

| # | finding | answer |
|---|---|---|
| 1 | partly checked nights are green in the certificate | fixed: section 1 |
| 2 | a replaced disk is "still filling" on its second night and the alert closes | fixed: section 4 |
| 3 | below -> filling sends an "all clear" | fixed: closes as `superseded` |
| 4 | a recorder's gap alert closes while its cameras do not answer | fixed: the row remembers its cameras |
| 5 | a shared gap that shrinks sends a recovery and two new alerts | fixed: handed over without a message |
| 6 | health says "0 below" while every camera is filling | fixed: the text names the cameras that are filling and the ones partly checked; the level stays "ok" |
| 7 | the nightly card reads "Fine / gaps: None" for a weaker night | fixed: state `weaker` "Partly checked", a count of its own, and "Not checked within the day" in the gaps column, also beside "below" and "still filling" |
| 8 | the two documents count a filling camera differently | one rule: below the target, with the reason beside the number |
| 9 | one unknown type makes a motion camera strict every night | fixed: more names in both maps, and an unknown type alone gives the weaker check plus the log line. The names could not be confirmed as record types in a public document, and no recorder of ours has answered with them. Every one of them names an event, so the entries can only be right |
| 10, 11 | - | limits, section 9 |

The delta review (at `aab4561e1`, MERGE-WITH-NOTES):

| # | finding | answer |
|---|---|---|
| N1 | a round-the-clock camera of an unknown type that loses hours every night falls back to the weaker check after about four nights; a new one is weaker at once | fixed: the recorder's recording plan, and holes do not end the strict check (section 1) |
| N4 | the copy `notify.split_off` makes also copies the escalation | fixed: only the row that goes on keeps it |
| N2, N3, N5 | - | limits, section 9 |

**Merged:** `pilot/REPORTS-FLAKES-2641` (`a1e328fd2`), merge commit `9cf361c4e`.

## 8. Checks

Run on 14.12. "Runner" = the Linux test server, with the real PDF library.

First round:

| check | commit | result |
|---|---|---|
| The new file `test_recording_proof_fix_2641.py` (69 tests) on the released code `c03cca630`, runner | - | **48 failed, 21 passed** (the 21 pin behaviour that must not change). The Hebrew PDF test was among the 21; it was made stricter and then failed there too (the two PDF tests again: 2 failed) |
| The same file and `test_recording_proof_2640.py` on the branch, runner | `9f6062860` | **101 passed** |
| 43 backend files: proof, certificate, building and monthly report, health, notifications, recordings, Provision playback, events, translations, wire types; runner | `73e7fd699` | **1880 passed**. No backend product file changed after this commit |
| `tsc` (app and tests), `vite build`, size budget, unused exports, `eslint`; runner | `9f6062860` | all exit 0 |
| Unit specs (i18n, recording, insights), runner | `9f6062860` | **134 passed** |
| `evidence-recording-proof-2640`, `evidence-recording-cert-2650` on desktop, tablet (1024x768) and phone, runner | `9f6062860` | **27 passed**. The first run, at `e44aab832`, had 2 failures on the tablet: the new remark took a line of its own and pushed the third camera off the details page. It now sits on the legend's line |
| `ruff` on `smplwise` and the three touched test files | `9f6062860` | clean |

After the review, on the merged tree:

| check | commit | result |
|---|---|---|
| The new file `test_recording_proof_review_2641.py` (64 tests then) on the merged code without the fixes, runner | `9cf361c4e` | **50 failed, 14 passed** (the 14 pin behaviour that must not change) |
| 50 backend files: the ones above and the other insights, building report and events files, with the new file in full (65 tests); runner | `9ebac9ba4` | **2083 passed**, none skipped |
| `tsc` (app and tests), `vite build`, size budget, unused exports, `eslint`; runner | `9ebac9ba4` | all exit 0 |
| Unit specs (i18n, recording, insights, and REPORTS-FLAKES-2641's four files), runner | `9ebac9ba4` | **161 passed** |
| `evidence-recording-proof-2640`, `evidence-recording-cert-2650`, `evidence-insights` on desktop, tablet (1024x768) and phone, runner | `9ebac9ba4` | **147 passed**, 9 skipped (the picture-only tests of `evidence-insights`, which need a folder to be named) |
| `ruff`, and the generated types against the backend models | `9ebac9ba4` | clean |

After the delta review (the recording plan, the holes, the escalation). The proof, certificate, storage and recorder-health files, the
notification and recorder-schedule files; no wider run and no new pictures, because no screen or text changed:

| check | commit | result |
|---|---|---|
| `test_recording_proof_review_2641.py` (103 tests, 38 of them new) on the product code of `aab4561e1`, runner | - | **34 failed, 69 passed**. 23 of the 34 test the two new functions directly; the other 11 test the behaviour |
| 24 backend files: the three proof files, certificate, storage, recorder health, recorder schedule, notifications, module state; runner | `27784b215` | **691 passed**, none skipped |
| `ruff` on `smplwise` and the three proof test files | `27784b215` | clean |

The upgrade from 2.64.0 is tested on a built database with the rows that version writes (16 open alerts), not on a copy of the lab's.

**NOT_RUN:** the whole backend suite, the full pixel suite and the release gate; any check on the lab or on a real recorder (the lab still has
2.64.0). Pictures: `docs/evidence/RECORDING-PROOF-2640/storage-card-filling-*`, `storage-card-partly-*` and `docs/evidence/RECORDING-CERT-2650/card-*`,
`details-*`. Two printed certificates (partly checked, mixed) were drawn on the runner and looked at in both languages; the PDF samples in that
folder are from the certificate's own row and were not made again.

## 9. Limits

- The raw type name of the lab's channels 11-16 was not seen; `TIMING` comes from the recorder's own mode name in this repository. The fix does
  not depend on it: a camera that records around the clock under an unknown name is judged strictly because the recorder plans it so, or
  because its day, or most of its week, is recorded almost fully, and the log names the type.
- **The plan:** only a whole day of continuous recording counts. A camera that is planned continuously for some hours of the day gets no proof
  for those hours from the plan. The plan is the one the recorder has when the check runs: a camera that was moved from motion to continuous
  recording after midnight can get one false gap alert for the day before. The recorder's holiday plan is not read.
- Without a plan and with an unknown type, a camera that was moved from continuous to motion recording is released only after a week without a
  gap; the camera's own choice in Settings › Health releases it at once.
- A night without a fresh reading of the disks (older than 6 hours) reads `below` for a recorder that is still filling, and sends one alert; the
  next night with a reading closes it quietly, and a later missing reading sends it again. It is the only way in which a days-kept alert can
  change from night to night (delta review, N2; `disk_has_room`, `still_filling`).
- A certificate of 2.64.0 that is printed again keeps "100 % of the camera-days were fine" as its large caption, because it has no count of the
  partly checked days (`weaker_days`). The tone is neutral, and the headline and the sentence below say that gaps were checked on some days
  only. The number is the signed one and is not changed (delta review, N3; `pct_word`).
- A camera that was moved to another channel under the same id, or a recorder that was replaced under the same id, reads `below` until the target
  is met. That is true, because the history is gone, but the alert can stay open for as long as the target (delta review, N5).
- A busy camera that records on motion and is recorded at least 97 % of the day on most nights of a week counts as a continuous one (the
  "habit"), so its first quiet night is a gap and an alert. The camera's own choice in Settings › Health overrides it (review, 10).
- A recording whose type is still unknown after the wider map is not written to the event log (2.64.0 wrote a general "event" for every such
  file, also for plain timed recording), and a Provision search with a kind filter leaves it out. The recording itself is listed, played and
  counted as before (review, 11).
- On a site that records on motion only, the certificate's percentage is 0.0 % "fully checked and fine" every month, in a neutral colour with
  the sentence beside it: it is the share that was proven, not a share of faults.
- If the add-on was down at the check hour and comes back as a **new** version, that one night stays unchecked (it reads "not checked", never
  fine).
- Where no plan can be read (Provision without the "continuous" list, or a recorder that refuses it), an events camera with a hole is told from a
  continuous one only by its types and its recent nights: on its very first night such a camera with a hole is judged as an events camera, and
  counted and worded as such.
- A camera added in the middle of a month has unknown nights before that day in the building report, so the month is not "all fine" there; the
  certificate counts it from the day it was added (as before).
- A camera added to a recorder whose disk is already full reads "below the target".
- A new camera checked for the day before it was added may alert "nothing was recorded" (as before).
