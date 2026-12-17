# AKUVOX-MEDIA-NOMEDIA-2700 - an Akuvox contract row with a host and no media route means "no video now"

## State and next step

- Branch `pilot/AKUVOX-MEDIA-NOMEDIA-2700`, cut from `origin/release/2690-all` (`399bc5b1c`). Not merged into a train.
- Built and tested on the PC (section 5). Nothing ran on the runner or against a device (by the task's rule).
- Next: the lead reviews the open questions (section 6) and boards the branch on the next train. On the site nothing changes while
  WisKey rc.23 is installed (a row from before the contract: no `api_profile`), so its default path stays. With WisKey's next candidate
  a station whose camera is off or that is offline says "no picture from the camera right now" instead of trying a guessed RTSP path.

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

- `services/intercom_sync.py`: the feed keeps, with the served copy, which station rows carry a non-empty `api_profile` (presence only,
  the value is not kept) - `station_has_api_profile`. Kept and dropped with the copy, like the host and the media routes.
- `services/station_camera_source.py`:
  - `no_media_now(settings, station_id)`: the row has a host, its `provider` (in WisKey's reply) is `akuvox`, it carries `api_profile`,
    and no media route Arx accepts was published (`media_routes` gave nothing: no `media`, or only routes Arx refuses).
  - `own_host(settings, station_id)`: WisKey's host, except when `no_media_now`. Every path that builds or keeps the station's own source
    now asks it instead of `intercom_sync.station_host`: `route`, `_why_not` (the Home Assistant stream's revocation), `reconcile`, the
    still route (`routers/access_control_stills.py`), live video (`intercom_media.LocalProvider.video_stream`), the entry center's
    `camera_access` (`wiskey_camera.camera_access`) and the shared-password test (`routers/app_secrets.py` `_probe_wiskey`).
  - `route` gives the new state `no_media_route` where it gave `no_host` before, for such a row; the station's Home Assistant camera is
    still tried first (section 3).
  - The still route and live video answer `503 intercom_camera_no_media_route` (retryable), the descriptor `Unavailable("no_media_route")`
    (the thumbnail: `intercom_media_unavailable` with that reason), the entry center's `camera_access` `unavailable`.
  - The cleanup removes a station stream that is not a Home Assistant read when its station has no host of its own any more; the reason
    is `no_media_route` when WisKey withdrew the route from a contract row (`not_held` as before otherwise). A Home Assistant fallback
    stream of such a row is kept, and handed back (`host_reported`) once a route is published again.
- Texts: the Hebrew refusal and its English in `smplwise/error_text_en.json`; the live-validation reason line `no_media_route`
  (`services/wiskey_live_validation.py`, Hebrew like its neighbours).
- `services/wiskey_camera.py` lost its now unused `intercom_sync` import.

Kept as reviewed in AKUVOX-MEDIA-2700: the camera-source policy and the foreign-stream rule on every source, the exact stream-name
comparison, the delays per station and reading identity, the read budget, the stream-name rules and what the cleanup never deletes.
Unchanged: a row from before the contract (no `provider` or no `api_profile`, WisKey rc.23) keeps `/live/ch00_0`; a contract row with a
published RTSP route uses it; a still-only contract row (`media.snapshot` alone) keeps its still from the RTSP default and no live video;
Hikvision rows keep `/Streaming/Channels/101`, also when a row carries `provider` and `api_profile` (the contract speaks of Akuvox rows
only); the signed W10 lease path.

## 3. Decisions

1. **The station's Home Assistant camera stays the fallback of a contract row without a route.** WisKey's answer forbids inferring an
   RTSP source from WisKey's host; it says nothing against a separate source the owner configured. The Home Assistant camera is the
   station's own camera entity, read through the bridge with all of AKUVOX-MEDIA-2700's checks (catalogue, not an NVR channel, the
   reader rules); when the camera is really off it simply fails and backs off as before. A bridge too old for it is still named
   (`bridge_too_old`).
2. **A published route Arx refuses counts as no route.** On a contract row the host is never an RTSP source, so a row whose only routes
   fail Arx's checks gets no guessed default either (before: the maker's default).
3. **`camera_access` is `unavailable`**, a word the entry center already explains ("no picture from the camera right now",
   `wiskey-overview.ts` STILL_TEXT), so no frontend change was needed. The API code (`intercom_camera_no_media_route`) and the
   descriptor reason (`no_media_route`) are specific.
4. **Contract row = `provider` akuvox in WisKey's reply AND a non-empty `api_profile` on the row.** The maker verified only through the
   capabilities does not make a row a contract row (such a row has no `provider`, so it is from before the contract).

## 4. Tests

- New: `tests/test_akuvox_media_nomedia_2700.py` (11 tests: the contract row without media and with refused routes, the password test,
  the English text, the pre-contract rows by `provider` and by the capabilities, a contract row with a route, Hikvision with the contract
  fields, the Home Assistant fallback and an old bridge, the cleanup when the route goes and comes back, and the hand-back from the
  fallback).
- Changed (they encoded the old default for contract rows): `tests/test_akuvox_media_contract_2700.py` - `ak-off` and `ak-bad` now
  expect `intercom_camera_no_media_route` / `unavailable`; `tests/test_akuvox_media_review_2700.py` - `ev-zone` gets a published route,
  so the IPv6 zone id is still judged on the host path.

## 5. Results (real runs on the PC, Python 3.12 venv, from `smplwise_vms/backend`)

- Red first: `pytest tests/test_akuvox_media_nomedia_2700.py` before the fix - 10 failed, 1 passed (the contract row with a route).
  The behavioural failures: the password test answered `ok` (it probed the guessed source), the fallback got `/live/ch00_0` instead of the
  Home Assistant camera, the cleanup deleted 0 streams after the route was withdrawn; the rest failed on the missing functions.
- After the fix: `pytest tests/test_akuvox_media_nomedia_2700.py` - 11 passed.
- The three existing files of AKUVOX-MEDIA-2700 with the fix and before their update: 5 failed (exactly the 5 tests listed in section 4),
  84 passed.
- The required list, after the fix and the test updates (through `run_heavy.sh`): `pytest tests/test_akuvox_media_2700.py
  tests/test_akuvox_media_review_2700.py tests/test_akuvox_media_contract_2700.py tests/test_akuvox_media_nomedia_2700.py
  tests/test_intercom_media.py tests/test_intercom.py tests/test_janitor.py tests/test_frigate_restream.py
  tests/test_i18n_errors_en_2520.py tests/test_akuvox_contract_2631.py` - 416 passed (7 min 26 s).
- Other files that reach the changed code (through `run_heavy.sh`): `pytest tests/test_wiskey_live_validation_2390.py
  tests/test_secrets_store.py tests/test_wiskey_r2_align_2272_contracts.py tests/test_wa4_2580_validation_ops.py
  tests/test_fix_sa4_2572.py tests/test_media.py tests/test_akuvox_open_2620.py tests/test_wkaudin_295.py tests/test_followups_2610.py`
  - 144 passed, 1 skipped (the existing skip: "rc10-extract is not in this tree") (6 min 13 s).
- `ruff check smplwise/` (ruff 0.17.5 via `py -3.12 -m ruff`) and the three changed test files: all checks passed.

NOT_RUN: the whole backend suite and the Playwright gate (by rule, on the runner with the next train); the frontend (not changed); a look
at a real station (no device access by rule).

## 6. Open questions (recommendation first)

1. A still-only contract row (`media.snapshot` only, `video_channel` false) - (a, recommended, kept) the still from the RTSP default path
   as reviewed in AKUVOX-MEDIA-2700, until WisKey says whether the answer's rule covers it; (b) treat it like a row without a route (no
   guessed RTSP, the Home Assistant camera or "no picture now").
2. The frontend type `IntercomCameraAccess` does not list `unavailable` (it renders correctly already) - (a, recommended) add it with the
   next frontend change of the entry center; (b) a frontend change of its own now.

## Release notes line

- HE: "עמדת Akuvox ש־WisKey מדווח שאין לה כרגע נתיב וידאו (מצלמה כבויה או עמדה לא מחוברת) מציגה עכשיו 'אין תמונה מהמצלמה כרגע', ו־Arx כבר לא מנסה בשבילה כתובת וידאו משוערת."
- EN: "An Akuvox door station that WisKey reports as having no video route right now (camera off or station offline) now shows 'no picture from the camera right now', and Arx no longer tries a guessed video address for it."
