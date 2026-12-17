# AKUVOX-MEDIA-NOMEDIA-2700 - an Akuvox contract row without a published RTSP route means "no video now"

## State and next step

- Branch `pilot/AKUVOX-MEDIA-NOMEDIA-2700`, cut from `origin/release/2690-all` (`399bc5b1c`). Merged into the 2.70 train
  (`release/2700-all`) at `bb6074dd3` (head `990d966e7`). WisKey answered both open WisKey questions on 17.12 (section 6a): no code change.
- Round 1 (commits `7f69b7c26`, `a62c802be`): the rule, the new code, the cleanup. Round 2 (this note's latest commit): the independent
  review of 17.12 (APPROVED with minor fixes) and the lead's decisions on it - the decision and the source taken from one copy of
  WisKey's reply, a still route alone is "no route" on a contract row, any `api_profile` but None marks a contract row, tests through
  real copies of the feed (section 3a).
- Built and tested on the PC (section 5). Nothing ran on the runner or against a device (by the task's rule).
- Next: boarded on the 2.70 train; WisKey was asked whether still-only stations (R29S) have RTSP and answered (section 6a). On the
  site nothing changes while WisKey rc.23 is installed (a row from before the contract: no `api_profile`), so its default path stays.
  With WisKey's next candidate a station whose camera is off or that is offline says "no picture from the camera right now" instead of
  trying a guessed RTSP path.

## 1. The problem

AKUVOX-MEDIA-2700 (2.69, `services/station_camera_source.py`) chooses a station's video source in this order: WisKey's published
`media.rtsp`; else the maker's default path on the station host (Akuvox `/live/ch00_0` on port 554, Hikvision
`/Streaming/Channels/101`); else the station's Home Assistant camera; else `no_host`. Its open question 2 asked what a host without
published routes means on a row of WisKey's media contract; the build kept the maker's default.

WisKey answered on 17.12 (its rc.26 review, "answers to the media questions", answer 1 - read as data): on an Akuvox row of the current
contract, recognised by `provider` and `api_profile`, a `host` with the connection fields and no `media` means WisKey publishes no media
route for the station now - its camera is off, the station is offline, or its profile offers no supported route. The host belongs to the
station's connection; no RTSP source may be inferred from it on such a row. The old default may still apply to rows from WisKey versions
before the contract. WisKey's media wire document (`AKUVOX_ARX_MEDIA_WIRE_HE.md`, candidate of 16.12) speaks of Akuvox rows only and says
the row omits the media routes when the camera is off.

So 2.69 built `rtsp://<Arx credentials>@<host>:554/live/ch00_0` for exactly the rows where WisKey says there is no route: a source go2rtc
would pull with Arx's credentials toward a path WisKey did not publish, a password test (`POST /system/secrets/wiskey_password/test`)
that could probe it, and - when the route disappeared after a station stream had been registered - a cleanup that kept the stream
(Arx's credentials inside go2rtc), because the cleanup kept any station stream whose station still had a host.

## 2. What changed

- `services/intercom_sync.py`: with the served copy the feed keeps which station rows carry `api_profile` with any value but None
  (presence only, the value is not kept). `station_source_facts(settings, station_id)` returns the station's host, maker
  (`provider`, strip + lower), that mark and the accepted media routes from ONE copy, under one lock (`SourceFacts`).
- `services/station_camera_source.py`:
  - `no_media_now(settings, station_id)`: the row has a host, its `provider` is `akuvox`, it carries `api_profile`, and no published RTSP
    route Arx accepts - no `media`, only routes Arx refuses, or `media.snapshot` alone (with or without a refused `media.rtsp`).
  - `own_host(settings, station_id)`: WisKey's host, except when `no_media_now`. Every path that decides on the station's own source asks
    it instead of `intercom_sync.station_host`: `route`, `_why_not` (the Home Assistant stream's revocation), `reconcile`, the still route
    (`routers/access_control_stills.py`), live video (`intercom_media.LocalProvider.video_stream`), the entry center's `camera_access`
    (`wiskey_camera.camera_access`) and the shared-password test (`routers/app_secrets.py` `_probe_wiskey`). `route` and `reconcile`
    decide on one copy's facts.
  - `sources_with(settings, station_id, username, password)` (no `host` argument any more; `host_still_source` / `host_video_source`
    likewise) builds the source from one copy's facts and checks the rule again on that copy: a copy stored after the caller decided gives
    `503 intercom_camera_no_media_route` (or `intercom_camera_host_unknown` when that copy has no host), never a guessed source.
  - `route` gives the new state `no_media_route` where it gave `no_host` before, for such a row; the station's Home Assistant camera is
    still tried first (section 3).
  - The still route and live video answer `503 intercom_camera_no_media_route` (retryable), the descriptor `Unavailable("no_media_route")`
    (the thumbnail: `intercom_media_unavailable` with that reason), the entry center's `camera_access` `unavailable`. A refused W10 lease
    whose local fallback has no route keeps WisKey's own refusal (as before for any local path that fails).
  - The cleanup removes a station stream that is not a Home Assistant read when its station has no host of its own any more; the reason
    is `no_media_route` when WisKey withdrew the route from a contract row (`not_held` as before otherwise). A Home Assistant fallback
    stream of such a row is kept, and handed back (`host_reported`) once a route is published again.
- Texts: the Hebrew refusal and its English in `smplwise/error_text_en.json`; the live-validation reason line `no_media_route`
  (`services/wiskey_live_validation.py`, Hebrew like its neighbours); the overview's docstring lists `camera_access` `unavailable`.
- `services/wiskey_camera.py` lost its now unused `intercom_sync` import.

Kept as reviewed in AKUVOX-MEDIA-2700: the camera-source policy and the foreign-stream rule on every source, the exact stream-name
comparison, the delays per station and reading identity, the read budget, the stream-name rules and what the cleanup never deletes;
a published still route is never fetched (http(s)). Unchanged: a row from before the contract (no `provider`, or no `api_profile`, or
`api_profile` None - WisKey rc.23) keeps `/live/ch00_0` (and a still route alone there keeps its still from the RTSP default, no live
video); a contract row with a published RTSP route uses it; Hikvision rows keep `/Streaming/Channels/101`, also when a row carries
`provider` and `api_profile` (the contract speaks of Akuvox rows only); the signed W10 lease path.

## 3. Decisions

1. **The station's Home Assistant camera stays the fallback of a contract row without a route.** WisKey's answer forbids inferring an
   RTSP source from WisKey's host; it says nothing against a separate source the owner configured. The Home Assistant camera is the
   station's own camera entity, read through the bridge with all of AKUVOX-MEDIA-2700's checks (catalogue, not an NVR channel, the
   reader rules); when the camera is really off it simply fails and backs off as before. A bridge too old for it is still named
   (`bridge_too_old`).
2. **No published RTSP route that passes Arx's checks = no route** (the lead's decision of 17.12, reversing round 1's open question 1):
   on a contract row RTSP is never guessed - also not for a row with `media.snapshot` alone (R29S) or with a refused `media.rtsp` beside a
   valid still. `media.snapshot` is still never fetched over http(s). The lead asks WisKey whether still-only stations have RTSP.
3. **`camera_access` is `unavailable`**, a word the entry center already explains ("no picture from the camera right now",
   `wiskey-overview.ts` STILL_TEXT), so no frontend change was needed. The API code (`intercom_camera_no_media_route`) and the
   descriptor reason (`no_media_route`) are specific.
4. **Contract row = `provider` akuvox (strip + lower) in WisKey's reply AND `api_profile` present with any value but None** (the lead's
   decision of 17.12: a value that is not text counts). The maker verified only through the capabilities does not make a row a contract
   row (such a row has no `provider`, so it is from before the contract).

## 3a. The review of 17.12 and what was done

- Finding 1 (a copy stored between `own_host` and `sources_with` gave the guessed source): fixed - one copy per decision and per build,
  and the builder checks the rule itself (section 2). A red test reproduces the window through the real feed path.
- Finding 2 (a still route alone, or a refused RTSP route beside a valid still, still got `/live/ch00_0`): fixed per decision 2.
- Finding 3 (an `api_profile` that is not text, or empty, read as "before the contract"): fixed per decision 4; `provider` is compared
  after strip + lower, as the feed already stores it.
- Finding 4 (left, by the lead's decision): after WisKey withdraws a route, the station's stream with Arx's credentials stays in go2rtc
  until the next cleanup (it runs at most every 60 s, the janitor every 30 s: up to about 90 s), and a live view already open keeps
  pulling it by name until then; without a served copy (WisKey disconnected) the cleanup does not judge stations at all, as before. A
  small race existed before and remains: the cleanup judges "no route", the route returns, a still request registers the new source
  (not under the station lock), and the removal then deletes the fresh stream - the next request registers it again (a live view is cut
  once).
- Finding 5 (test gaps): added - see section 4.
- Finding 6 (information): the reason lists in `wire/intercom_media.py` and `routers/intercom_media.py` docstrings do not name
  `no_media_route` (nor the older `no_video`, `bridge_too_old`); the field is free text. A Home Assistant fallback stream of an earlier
  run removed from a contract row without a route is audited as `no_media_route`, not `not_held`. Both left as they are.

## 4. Tests

- `tests/test_akuvox_media_nomedia_2700.py` (25 tests): contract rows without an RTSP route - no media, a refused route, a still route
  alone, a refused route beside a still, `provider` " AKUVOX " with `api_profile` 1, `api_profile` {} and "" - build nothing (the still,
  live video, the descriptor, the builder itself, the live check, `camera_access`); the live check's words; the password test skips such
  a station and tests the next one with a route, or finds none; the English text; the decision-to-build window (still and live video,
  through a real copy stored inside the window); rows from before the contract (by `provider`, by the capabilities, `api_profile` None, a
  still route on such a row); a contract row with a route; Hikvision with the contract fields; the Home Assistant fallback (no media, a
  still route alone) and an old bridge; the cleanup when the route goes and comes back, with a camera nobody may read yet, the full cycle
  route - fallback - route, the site's upgrade from rc.23 to a contract row without a route, and the hand-back from the fallback. Every
  change of WisKey's reply goes through the real feed path (`republish` -> `intercom_sync._store`).
- `tests/test_akuvox_media_2700.py`: `media_env` serves its own copy of the overview (`m.overview`); `edit_raw` / `republish` store
  WisKey's next copy through `_store`; `test_a_host_that_arrives_later_takes_over` uses it instead of replacing `station_host`.
- `tests/test_akuvox_media_contract_2700.py`: `ak-off`, `ak-bad` and `ak-r29s` (a still route alone) expect
  `intercom_camera_no_media_route` / `unavailable`; new: a refused lease for a station without a route keeps WisKey's refusal.
- `tests/test_akuvox_media_review_2700.py`: `ev-zone` gets a published route (the IPv6 zone id is still judged on the host path);
  `ev-snap` / `ev-snap-tls` (a still route alone) expect no source; the host that appears and goes is a real copy (`republish`).
- `tests/test_secrets_store.py` (one line, outside this row's own tests): the shared-password test replaced `SYNC.station_host`; it now
  replaces `station_source_facts` (the probe reads one copy), with the same made-up hosts.

## 5. Results (real runs on the PC, Python 3.12 venv, from `smplwise_vms/backend`)

Round 1:
- Red first: `pytest tests/test_akuvox_media_nomedia_2700.py` before the fix - 10 failed, 1 passed (the contract row with a route).
  The behavioural failures: the password test answered `ok` (it probed the guessed source), the fallback got `/live/ch00_0` instead of the
  Home Assistant camera, the cleanup deleted 0 streams after the route was withdrawn; the rest failed on the missing functions.
- After the fix: 11 passed. The three existing files of AKUVOX-MEDIA-2700 with the fix and before their update: 5 failed (the tests that
  encoded the old default), 84 passed.
- The required list (through `run_heavy.sh`): 416 passed. Other files that reach the changed code: 144 passed, 1 skipped (the existing
  skip: "rc10-extract is not in this tree").

Round 2:
- Red first: `pytest tests/test_akuvox_media_nomedia_2700.py` (25 tests) on round 1's code - 11 failed, 14 passed. Failed: the seven
  rows without an RTSP route (still-only rows got `/live/ch00_0`, `api_profile` 1 / {} / "" read as before the contract, and
  `sources_with` had no check of its own), the password test that must skip a still-only station (it probed `/live/ch00_0`), the
  decision-to-build window for the still (200 with the guessed source) and live video (no refusal), and the Home Assistant fallback of
  a still-only row. Passed already: the coverage tests of finding 5 (cleanup cycles, the site upgrade, words, unchanged rows).
- After the fix: 25 passed. The four files of the module (`tests/test_akuvox_media_2700.py`, `..._review_2700.py`,
  `..._contract_2700.py`, `..._nomedia_2700.py`): 115 passed.
- Round 1's whole list again (through `run_heavy.sh`): the required list - 431 passed (8 min 16 s); the other files that reach the
  changed code - first run 1 failed, 143 passed, 1 skipped: `tests/test_secrets_store.py::test_the_wiskey_test_uses_the_shared_account_on_a_station_without_its_own`
  replaced `SYNC.station_host`, which the probe no longer reads (it reads one copy, `station_source_facts`); the test now replaces
  `station_source_facts` with the same made-up hosts (test change only). After it, the whole second list again: 144 passed, 1 skipped (the same existing skip)
  (5 min 23 s).
- `ruff check smplwise/` and the changed test files (ruff 0.17.5 via `py -3.12 -m ruff`): all checks passed.

NOT_RUN: the whole backend suite and the Playwright gate (by rule, on the runner with the next train); the frontend (not changed); a look
at a real station (no device access by rule).

## 6. Open questions (recommendation first)

1. A `provider` that names Akuvox with more than the maker (for example "Akuvox R20K") is not `akuvox` after strip + lower, so such a row
   reads as an unknown maker (the Hikvision path, as before this row) - (a, recommended) keep the exact maker as WisKey's contract spells
   it and ask WisKey to confirm the value; (b) treat any `provider` that starts with "akuvox" as Akuvox. **Answered by WisKey on 17.12
   (section 6a): (a) is right; nothing to change.**
2. The frontend type `IntercomCameraAccess` does not list `unavailable` (it renders correctly already) - (a, recommended) add it with the
   next frontend change of the entry center; (b) a frontend change of its own now.

## 6a. WisKey's answers of 17.12 (relayed by the lead, read as data)

1. **The `provider` value** is always exactly `akuvox` (lower case); the station's model comes in the separate `model` field. The exact
   comparison of this row (strip + lower, then equal to `akuvox`) matches the contract. WisKey also confirmed that this row's behaviour
   for a contract row with no route, or with only a route Arx refuses, matches the contract.
2. **Still-only stations (R29S):** in the current WisKey version RTSP is enabled only in the R20K profile; an R29S station publishes a
   still only, so it stays still-only, with the station's Home Assistant camera as the fallback. WisKey will publish `media.rtsp` for
   R29S only after it adds and verifies RTSP for it in the firmware. This row already behaves so (decision 2): a still route alone is
   "no route" on a contract row, and `media.snapshot` is never fetched. Follow-up row `WISKEY-SNAPSHOT-ONLY-RTSP` stays BACKLOG until
   WisKey publishes such a route; then a published, accepted route is used with no Arx change.

No code or test change follows from either answer.

## Release notes line

- HE: "עמדת Akuvox ש־WisKey לא מפרסם לה כרגע נתיב וידאו (מצלמה כבויה, עמדה לא מחוברת, או עמדה עם תמונה בלבד) מציגה עכשיו 'אין תמונה מהמצלמה כרגע', או את מצלמת המערכת שלה אם הוגדרה, ו־Arx כבר לא מנסה בשבילה כתובת וידאו משוערת."
- EN: "An Akuvox door station for which WisKey publishes no video route right now (camera off, station offline, or a still-only station) now shows 'no picture from the camera right now', or its system camera when one is set up, and Arx no longer tries a guessed video address for it."
