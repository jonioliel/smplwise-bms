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
  In order: the choice in Settings › Health; the recorder's "continuous" list; a continuous or an unknown type in the answer; the day
  recorded at least 97 %; most of the camera's nights of the last week recorded at least 97 % (so the one night with a ten-hour hole stays
  strict even when the type is a known event type); else events.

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

**The certificate.** The number of such nights is in the signed model, per camera (`days_events`) and in total (`events_days`). When it is not
0 the verdict has a second sentence ("On 45 camera-days gaps within the day were not checked (recording on events)."), the camera's line
says "No whole day without recording. On 30 nights gaps within the day were not checked." instead of "No gap was found on any night
checked", and the screen's history and details say the same instead of "No gaps". The signed statement (`SWRC1`) and the verification did not
change. A certificate issued by 2.64.0 has no count: its screens, and a PDF made now, say "on some camera-days". A PDF that 2.64.0 already
made and stored keeps its bytes (it is verified byte for byte); issue the month again for the new wording.

**The building report.** The recording section has the same remark and is not "all fine" while there are such nights.

## 2. One cause, one alert (D11)

| cause | alert |
|---|---|
| cameras of one recorder below their days-kept target | one row per recorder: its name, the number of cameras, the lowest camera with its days and target. One camera alone is named |
| the same gap (start and end within 10 minutes) on at least 3 cameras of a recorder | one row per recorder and checked day |
| more than 5 cameras of a recorder with gaps of their own on one day | one row per recorder and checked day, with the longest gap |
| any other gap | one row of its camera and checked day, as before - also when the camera shares a gap with others and has another one of its own |

- **In place.** When the numbers change the row gets the new words, without a push. It resolves when every camera keeps its days (a gap row: the
  next morning, as before). An unanswered night keeps the rows.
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
the camera's oldest recording did not move forward since the last checked night. It is not a warning and not an alert, and it is never
"fine": the screen has its own word and count ("עדיין מתמלא" / "Still filling"), the certificate counts the night as below the target and says
why. No disk reading, a full disk or a recorder that already deletes = below the target. In the table it is `below` with the mark
`still_filling`, so an older version reads the stricter word.

## 5. The building report (D7, D13)

- **D7.** The recording section was shown whenever the month had calendar days (`building_report_extra.has_data`). It now needs a night that was
  checked. Without one the report says "Recording proof: no night was checked this month" and the summary has no "0 gaps" line. A month
  checked in part has its unknown nights in the same line ("1 cameras · 0 gaps · 0 below the target · 10 unknown nights").
- **D13.** "Available for the whole month" is said only when the whole month was measured; else "available since the measurement began,
  14.11.2026".

## 6. Files

Backend: `services/recordings.py`, `recorders/provision_playback.py`, `recording_proof.py`, `recording_certificate.py`,
`recording_certificate_engine.py`, `building_report.py`, `building_report_extra.py`, `building_report_layout.py`, `notify.py` (new
`hand_over`), `notify_policy.py` (comment), `sysnote_text.py`, `wire/recording_proof.py`, `wire/recording_certificate.py`.
Frontend: `recording-proof-card.ts`, `recording-certificates-card.ts`, their logic modules, the Hebrew and English texts, the generated types.

## 7. Checks

Run on 14.12. "Runner" = the Linux test server, with the real PDF library; the PC has none, so the PDF tests skip there.

| check | commit | result |
|---|---|---|
| The new file `test_recording_proof_fix_2641.py` (69 tests) on the released code `c03cca630`, runner | - | **48 failed, 21 passed** (the 21 pin behaviour that must not change). The Hebrew PDF test was among the 21; it was made stricter and then failed there too (the two PDF tests again: 2 failed) |
| The same file and `test_recording_proof_2640.py` on the branch, runner | `9f6062860` | **101 passed** |
| 43 backend files: proof, certificate, building and monthly report, health, notifications, recordings, Provision playback, events, translations, wire types; runner | `73e7fd699` | **1880 passed**. No backend product file changed after this commit |
| `tsc` (app and tests), `vite build`, size budget, unused exports, `eslint`; runner | `9f6062860` | all exit 0 |
| Unit specs (i18n, recording, insights), runner | `9f6062860` | **134 passed** |
| `evidence-recording-proof-2640`, `evidence-recording-cert-2650` on desktop, tablet (1024x768) and phone, runner | `9f6062860` | **27 passed**. The first run, at `e44aab832`, had 2 failures on the tablet: the new remark took a line of its own and pushed the third camera off the details page. It now sits on the legend's line |
| `ruff` on `smplwise` and the three touched test files | `9f6062860` | clean |

The upgrade from 2.64.0 is tested on a built database with the rows that version writes (16 open alerts), not on a copy of the lab's.

**NOT_RUN:** the whole backend suite, the full pixel suite and the release gate; any check on the lab or on a real recorder (the lab still has
2.64.0). Pictures: `docs/evidence/RECORDING-PROOF-2640/storage-card-filling-*` and `docs/evidence/RECORDING-CERT-2650/card-*`, `details-*`. The PDF
samples in that folder are from the certificate's own row and were not made again.

## 8. Limits

- The raw type name of the lab's channels 11-16 was not seen; `TIMING` comes from the recorder's own mode name in this repository. The fix does
  not depend on it: an unknown name is judged strictly, and the log names it.
- If the add-on was down at the check hour and comes back as a **new** version, that one night stays unchecked (it reads "not checked", never
  fine).
- An events camera with a hole is told from a continuous one only by its types and its recent nights. On the very first night a camera that the
  recorder types as motion and that has a hole is still judged as an events camera - and counted and worded as such.
- A camera added to a recorder whose disk is already full reads "below the target".
- A new camera checked for the day before it was added may alert "nothing was recorded" (as before).
