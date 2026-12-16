# AKUVOX-MEDIA-2700 - an intercom station's picture and live video, whatever its maker and whether WisKey sent its host

## State and next step

- Branch `pilot/AKUVOX-MEDIA-2700`, cut from `origin/release/2670-all` (`c6ab850ad`, 2.67.0); the base's later commits (up to
  `c75a1f33e`: release notes, two gate specs, two pixel baselines - no file of this row) are merged in. Not merged into a train.
- Built, in two parts:
  1. the station source by maker (Akuvox `/live/ch00_0`), the Home Assistant camera fallback when WisKey sends no host, the
     `bridge_too_old` / `needs_admin` states and their words on the entry center (commit `086d3e312`);
  2. WisKey's published media routes of an Akuvox station (WisKey candidate of 16.12, `AKUVOX_ARX_MEDIA_WIRE_HE.md`): `media.rtsp` /
     `media.snapshot` first, the maker's default only when a route is missing.
- Results: section 6 (real runs only).
- Next: the lead reviews the open questions (section 7); the branch boards the next train. On the site: WisKey rc.23 sends no host, so
  the Home Assistant path is what shows the Akuvox camera there - bridge 0.3.1 or later, and an administrator opens the entry center
  once (or turns on the camera's live video in the camera settings, which survives restarts). With WisKey's candidate installed the
  published routes take over by themselves. A look at the real station (picture and video) is still to be done at the site after
  WisKey's candidate is accepted and installed.

## 1. The problem (root cause)

At the customer site (Arx 2.66, WisKey rc.23) an Akuvox R20K door station was added. Home Assistant has its camera entity and plays it.
The Arx entry center showed "WisKey did not give the station's address, so there is no picture from it" (`camera_access` = `no_host`).

- Arx built a station's media only through go2rtc, from the station host WisKey reports in `overview`, with a FIXED Hikvision path and
  port (`services/go2rtc.py` `WISKEY_RTSP_PATH = /Streaming/Channels/101`, port 554).
- WisKey rc.23 sends no `host` for an Akuvox station, so every path stopped at `no_host`: `wiskey_camera.camera_access`, the still
  route (`routers/access_control_stills.py`), `intercom_media.LocalProvider` (`describe` / `video_stream`).
- Even with a host, an Akuvox station's RTSP path is `/live/ch00_0` and its RTSP port is the station's own setting.
- Arx already could take a Home Assistant camera's stream source through the bridge (`services/ha_camera_streams.py`, bridge 0.3.1+),
  used only for standalone cameras.

## 2. WisKey's published routes (candidate of 16.12)

In the channel that may see a station's connection (a Home Assistant administrator, or the paired Arx bridge) WisKey's row of an Akuvox
station carries `host`, `scheme`, `port`, `provider`, `api_profile`, and `media`:
`{"rtsp": {"scheme", "port", "path"}, "snapshot": {"scheme", "port", "path"}}` (paths and ports only, never a credential), plus
`observations` (`snapshot`, `video_channel`: what actually worked). A model with a still only (R29S) publishes `snapshot` alone; a camera
turned off publishes neither; a stale station publishes no `media`; a Hikvision row keeps `host` only. The signed
`media/station_descriptor` covers Akuvox video; the private source comes only through `media/stream_lease`.

Arx (`services/intercom_sync.py`):
- `media_route` / `media_routes`: a route is kept only when every part passes - the route's own schemes (`rtsp`/`rtsps` for the video,
  `http`/`https` for the still), an integer port 1-65535, an absolute path of plain segments (letters, digits, `.`, `_`, `~`, `-`; no
  query, no `..`, no `@` or `:`, at most 128 characters). Anything else is ignored as if not published.
- the accepted routes are kept server-side with the host (`station_media`), like the host: never in the served copy, an answer, a log.
- `observations` is not used (the decision is made by the routes; a failed picture shows as before).

## 3. The source order

`services/station_camera_source.py`:

1. **Published routes** (host + `media`): `media.rtsp` -> `rtsp(s)://<Arx's credentials>@host:<port><path>` for live video, and the
   still is a frame of that same stream (the still and the video share the station's stream name, and go2rtc keeps one source per
   name). A station with `media.snapshot` only: the still comes from `http(s)://<Arx's credentials>@host:<port><path>` through go2rtc;
   live video is `no_video` (`intercom_camera_no_video` on the stream route).
2. **A host without published routes**: the maker's default on port 554 - Akuvox `/live/ch00_0`, Hikvision and unknown makers
   `/Streaming/Channels/101` exactly as before. The maker: WisKey's `provider`, else the one Arx verified through the capabilities.
3. **No host, a camera entity, and a bridge that answers `stream_source`** (>= 0.3.1): the entity's stream source, read through the
   bridge (the `ha_camera_streams` transport, source policy and refusal codes, plus a check that it does not name another go2rtc
   stream), registered in go2rtc's memory under the station's own `smplwise_wiskey_<station>` stream. No Arx credential needed.
4. **Neither**: `no_host`; `bridge_too_old` when the bridge is older than 0.3.1.

The signed WisKey path (`access.station_media_provider = auto`) is unchanged and maker-agnostic: an Akuvox lease is registered as WisKey
gives it; a lease WisKey cannot give falls back to Arx's own source, i.e. to step 1.

Whose identity reads a Home Assistant source (the bridge answers only an active Home Assistant administrator): the administrator who
enabled the camera's live video (`camera_card.ha_live` opt-in) while still holding `sources.configure`; else the viewer when they hold
`sources.configure` and are not an Arx-only identity; else nobody - a stream go2rtc already holds is shown by name, otherwise
`needs_admin`. One read per station per 30 s, within `ha_camera_streams`' re-read budget, audited as `intercom.station_camera.source`.

| Place | File | Change |
|---|---|---|
| Entry center `camera_access` | `services/wiskey_camera.py`, `routers/access_control_entry.py` | no host: `ready` / `bridge_too_old` / `needs_admin` / `no_host`, per caller |
| Incoming call / home screen `still` | `routers/intercom_calls.py` | the same, per caller |
| Station still (`camera-snapshot.jpg`) | `routers/access_control_stills.py` | published route, else default; no host: the Home Assistant camera |
| Live video: drawer, call (`LocalProvider`) | `services/intercom_media.py` | `media.rtsp`, else default; still-only: `no_video`; no host: Home Assistant |
| WisKey camera password test | `routers/app_secrets.py` | the probe uses the station's still source (published route, else default) |
| `GET /media/streams` | `services/go2rtc.py` `redact_source` | a station stream shows its path only when it is a known one (`/Streaming/Channels/101`, `/live/ch00_0`, `/picture.jpg`), else the scheme only |
| Live validation words | `services/wiskey_live_validation.py` | `no_video` |
| Screen words | `frontend/src/screens/wiskey-overview.ts`, `api/intercom.ts`, `i18n/lang/en/i18n/msg/wiskey.ts` | `bridge_too_old`, `needs_admin` in Hebrew and English |

`access.station_media` (off / video / video_talk) is unchanged.

## 4. Security

- Published routes are paths and ports only; Arx adds its own credentials from its secrets store. A route that could carry an address,
  a credential or a query is refused before it can reach go2rtc.
- No source (published, default, leased or from Home Assistant) leaves the server: never logged, audited, stored, served or put in
  an error. The listing shows `rtsp://***/<known path>` or the scheme only.
- A Home Assistant source is read only as an identity that holds `sources.configure`; Arx-only identities never read it.
- Only `smplwise_` streams are written (in memory). A Home Assistant source that names another go2rtc stream is refused.
- Known limit (as for every go2rtc source): go2rtc < 1.9.14 logs a source when it registers it.

## 5. Not changed / not done

- No device, site, WisKey, Home Assistant or go2rtc contact.
- No talk on Arx's own path (as before). The signed WisKey path keeps its talk.
- `wire/intercom_media.py`'s reason list in a docstring is not regenerated (a free string; new reasons `bridge_too_old`, `no_video`).
- An Akuvox still over `https` uses the station's own certificate: whether go2rtc accepts it and the station's authentication scheme
  are to be seen on the real station (question 3).

## 6. Tests (real results)

All on the workstation, each file in its own pytest process inside the shared heavy-job slots; Playwright with 2 workers. The remote
runner was busy with the 2.67 full run: nothing was sent there.

Red first:
- `tests/test_akuvox_media_2700.py` (part 1, 20 tests): on the base code 2 failed + 18 errors (no `station_camera_source`); with an
  empty stand-in module 17 failed, 3 passed (the three guards: Hikvision unchanged, no host without a bridge, old answers kept).
- `tests/test_akuvox_media_contract_2700.py` (part 2, 31 tests): before the implementation 26 failed, 5 passed (the guards: the
  default path, refused routes ignored, the source order, the maker-agnostic lease, the fixture's shape).

Green on the final code: `test_akuvox_media_contract_2700` 31 passed; `test_akuvox_media_2700` 20 passed; regression files passed:
`test_intercom_media` (35), `test_wiskey_media_v11` (67), `test_wiskey_live_validation_2390` (58), `test_redact_table` (103 - one row
updated: a value without a scheme on a station stream now shows `***`, and two rows added), `test_secrets_store` (15),
`test_station_media_readiness_2382` (29), `test_singletons_registered` (4), `test_intercom_calls_2382` (17),
`test_wa4_2580_validation_ops` (4), `test_akuvox_readonly_round2_2610` (30), `test_go2rtc_owned_streams` (21), `test_media` (7),
`test_intercom` (184). Passed on the part-1 code (the files part 2 does not touch): `test_get_routes_read_conn` (792),
`test_ha_camera_live` (86), `test_go2rtc_stream_sync_2436` (52), `test_clean_text_2660` (81), `test_wkaudin_295` (19),
`test_akuvox_open_2620` (12), `test_fix_wiskey2_2570` (18).

Frontend: `tsc` (app and tests) clean; eslint of the changed files clean; `unit-i18n-en-ratchet-2490` + `unit-i18n-lang-packs-2443`
16 passed; production build passed; `tests/evidence-akuvox-media-2700.spec.ts` against the built preview: 7 passed, 2 skipped (the
English check runs on desktop only). Evidence images in `docs/design/evidence/AKUVOX-MEDIA-2700/`: the entry center with an Akuvox
station's still from its camera, `bridge_too_old` and `needs_admin` in words, a Hikvision card unchanged (desktop, tablet, phone, and
English); the live video of an Akuvox station in the station drawer (desktop, tablet, phone).

NOT_RUN: the whole backend suite and the full Playwright gate (by rule, on the runner with the next train); a look at the real
station (no site access by rule).

## 7. Open questions (recommendation first)

1. Identity for a Home Assistant read when no opt-in exists - (a, recommended, built) the viewer who holds `sources.configure`;
   (b) only the camera's live-video opt-in; (c) a per-station switch.
2. A host with no published routes from WisKey's candidate means "camera off or stale" - (a, built, the lead's rule) the maker's
   default is still tried; (b) treat it as "no camera" when the row has `api_profile` (the candidate's marker).
3. A still-only station over `https` with the station's own certificate - (a, recommended) verify at the site after the candidate is
   installed, and if go2rtc refuses the certificate, take that still from the station's RTSP stream; (b) let Arx fetch the JPEG itself.
