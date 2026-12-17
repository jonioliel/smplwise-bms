# AKUVOX-MEDIA-2700 - an intercom station's picture and live video, whatever its maker and whether WisKey sent its host

## State and next step

- Branch `pilot/AKUVOX-MEDIA-2700`, cut from `origin/release/2670-all` (`c6ab850ad`, 2.67.0); the base's later commits (up to
  `c75a1f33e`: release notes, two gate specs, two pixel baselines - no file of this row) are merged in. Not merged into a train.
- Built, in four parts:
  1. the station source by maker (Akuvox `/live/ch00_0`), the Home Assistant camera fallback when WisKey sends no host, the
     `bridge_too_old` / `needs_admin` states and their words on the entry center (commit `086d3e312`);
  2. WisKey's published media routes of an Akuvox station (WisKey candidate of 16.12, `AKUVOX_ARX_MEDIA_WIRE_HE.md`): `media.rtsp`
     first, the maker's default only when it is missing (commit `6bb7314a9`);
  3. the review round of 16.12 (section 3a): the camera-source policy and the foreign-stream rule on the host path, the published
     still route no longer used, removal of station streams nothing wants, the reader and catalogue rules, per-station delays and a
     read budget of its own, wider secret checks (commit `66322abcc`);
  4. the light fixes of the second review (17.12): a refusal of the reading identity is not a failure of the station, and delays are
     kept per reading identity; the foreign-stream rule by the exact stream name; a station id that is not a plain stream name gets a
     code; the Frigate answer for a refused recorder address; the missing translations of this row's refusal texts; tests of what the
     cleanup never deletes and of a cleanup that starts during a read (the commit after `d71eab014`).
- Release notes line (for the version that carries this branch): "A door station whose address is link-local (`169.254.x.x`) is now
  refused by the camera-source policy, like any other camera source; it used to get a picture from its default path."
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

1. **The published RTSP route** (host + `media.rtsp`): `rtsp(s)://<Arx's credentials>@host:<port><path>` for live video, and the
   still is a frame of that same stream (the still and the video share the station's stream name, and go2rtc keeps one source per
   name).
2. **A host without a published RTSP route**: the maker's default on port 554 - Akuvox `/live/ch00_0`, Hikvision and unknown makers
   `/Streaming/Channels/101` exactly as before. The maker: WisKey's `provider`, else the one Arx verified through the capabilities.
   A published still route (`media.snapshot`) is never used: it is `http(s)`, a class the camera-source policy refuses (go2rtc would
   fetch it with Arx's credentials, in clear text over `http`). The still then comes from this RTSP stream; a station WisKey published
   a still only for still offers no live video (`no_video`, `intercom_camera_no_video` on the stream route).
   Steps 1 and 2 build the source from WisKey's row (host, port, path), so before go2rtc sees it the source passes the camera-source
   policy (`services/source_policy.py`: `rtsp`/`rtsps` only; no loopback, `localhost`, link-local, multicast or IPv6 zone id, in any
   spelling or behind a name; never go2rtc's own host, on any port) and, right before go2rtc is given it, the foreign-stream rule (its
   path must not name another go2rtc stream - compared by the exact name, so station `st1` may not name `smplwise_wiskey_st10`). A
   refused source is `422 source_not_allowed` (a code, never the value), in the still route, the live video and the WisKey password
   test alike.
3. **No host, a camera entity in Arx's catalogue (present, enabled) that is not an NVR channel, and a bridge that answers
   `stream_source`** (>= 0.3.1): the entity's stream source, read through the bridge (the `ha_camera_streams` transport, source
   policy and refusal codes, plus the foreign-stream rule), registered in go2rtc's memory under the station's own
   `smplwise_wiskey_<station>` stream. No Arx credential needed. A camera outside the catalogue or an NVR channel is `no_host`
   (the same checks `ha_camera_streams.enable` makes).
4. **Neither**: `no_host`; `bridge_too_old` when the bridge is older than 0.3.1.

The signed WisKey path (`access.station_media_provider = auto`) is unchanged and maker-agnostic: an Akuvox lease is registered as WisKey
gives it; a lease WisKey cannot give falls back to Arx's own source, i.e. to step 1.

Whose identity reads a Home Assistant source (the bridge answers only an active Home Assistant administrator): the administrator who
enabled the camera's live video (`camera_card.ha_live` opt-in) while still holding `sources.configure` (the lead's decision of 16.12:
kept for a viewer with `access.read` on the station); else the viewer when they hold `sources.configure` and are not an Arx-only
identity; else nobody - a stream go2rtc already holds is shown by name while that read may still be served (`held`), otherwise
`needs_admin`.

Reads: the delays are kept per station and reading identity, so one identity's failures never hold back another's read. After a
success the source is read again at most once per 30 s; after a failure that identity waits 30 s, doubling with every failure in a row
up to 10 minutes (`503 intercom_camera_source_unavailable` with `retry_after_s` meanwhile; a registered stream is still asked for by
name, without a new read). A refusal of the identity itself (`ha_admin_required`, `ha_user_unknown`: an Arx administrator who is not a
Home Assistant administrator) is not a failure of the station: it builds no streak - that identity waits the plain 30 s - and while
the opt-in's identity is refused that way, a viewer who may read sources reads as themself. At most 10 reads a minute over all
stations - a budget of its own; the standalone cameras' re-read budget is never used. Audited as `intercom.station_camera.source`
(ids and codes only): one row per successful read and one per failure streak or run of identity refusals (its first; the next success
carries the streak's length in `failures`). The row's actor is the viewer who caused the read; `read_as` / `read_by` say whose
identity it was read as.

The station's stream name is `smplwise_wiskey_<station id>`, and it must be a plain station stream name: no dot (the spelling of a
leased `.w10.` or a sub-profile name) and not in the probe namespace. A station id that would give another name is refused with
`422 intercom_station_id_unsupported` on the still, the live video and the thumbnail; the overview still answers, and the cleanup
never takes such an id's name for a station stream.

### 3a. Removing a station stream nothing wants

`station_camera_source.reconcile` (janitor step `station camera reconcile`, at most once a minute) and the still / live-video paths on
the way delete `smplwise_wiskey_<station>` from go2rtc - by exact name, never a leased (`.w10.`) or probe stream, never anything
outside `smplwise_wiskey_` - when: the station left WisKey's overview (`station_gone`); its camera entity changed (`camera_changed`) or
went (`no_camera`); the camera left the catalogue or became an NVR channel (`camera_not_allowed`); the bridge can no longer be used
(`bridge_unavailable`); WisKey started sending a host (`host_reported`: the station's own source takes the name); a station without a
host holds no read this process may serve (`not_held`: a host WisKey stopped sending - Arx's credentials do not stay in go2rtc - or
a read of an earlier run); the identity it was read as may no longer read it (`reader_revoked`: the opt-in was turned off, or that
person lost `sources.configure`). `held` turns false at once, so nothing serves such a stream by name in the meantime. Each removal is
audited (`intercom.station_camera.stream_removed`, with the reason). The per-station tables of stations that left are pruned.
The removal re-checks the name (a name that is not a plain station stream name is left alone, never an error) and deletes only when
the stream is still what the cleanup judged, under the station's lock: a read that registers the stream meanwhile is never dropped
(tested with a cleanup started during a read).

| Place | File | Change |
|---|---|---|
| Entry center `camera_access` | `services/wiskey_camera.py`, `routers/access_control_entry.py` | no host: `ready` / `bridge_too_old` / `needs_admin` / `no_host`, per caller |
| Incoming call / home screen `still` | `routers/intercom_calls.py` | the same, per caller |
| Station still (`camera-snapshot.jpg`) | `routers/access_control_stills.py` | published RTSP route, else default (source checks first); no host: the Home Assistant camera |
| Live video: drawer, call (`LocalProvider`) | `services/intercom_media.py` | `media.rtsp`, else default (source checks first); still-only: `no_video`; no host: Home Assistant |
| Station thumbnail | `routers/intercom_media.py` | passes the viewer, so a read it causes names them in the audit |
| WisKey camera password test | `routers/app_secrets.py` | the probe uses the station's still source, after the source checks (a refused source: `station_failed`, nothing sent) |
| `GET /media/streams` | `services/go2rtc.py` `redact_source` | a station stream shows its path only when it is a known one (`/Streaming/Channels/101`, `/live/ch00_0`, `/picture.jpg`), else the scheme only |
| Station host | `services/go2rtc.py` `rtsp_host` | an IPv6 address with a zone id is not a host (affects every caller: WisKey stations and the Frigate restream host) |
| Frigate restream address | `services/recorders/frigate_restream.py` `source_url` | a set recorder address `rtsp_host` refuses answers `409 frigate_restream_refused` "כתובת המקליט נדחתה." (reason `source_not_supported`, as the policy answered before), not "not set" |
| Foreign-stream rule | `services/go2rtc.py` `names_foreign_stream(exact=True)` | the station paths compare the exact stream name |
| English of the refusal texts | `smplwise/error_text_en.json` | this row's seven Hebrew refusal texts |
| Cleanup | `services/station_camera_source.py` `reconcile`, `services/janitors.py` | section 3a |
| Live validation words | `services/wiskey_live_validation.py` | `no_video` |
| Screen words | `frontend/src/screens/wiskey-overview.ts`, `api/intercom.ts`, `i18n/lang/en/i18n/msg/wiskey.ts` | `bridge_too_old`, `needs_admin` in Hebrew and English |

`access.station_media` (off / video / video_talk) is unchanged.

## 4. Security

- Published routes are paths and ports only; Arx adds its own credentials from its secrets store. A route that could carry an address,
  a credential or a query is refused before it can reach go2rtc.
- Every station source - published route or default, host from WisKey - passes the camera-source policy and the foreign-stream rule
  before go2rtc sees it (section 3), the same rules as a Home Assistant camera's source; go2rtc's own host is refused on every port.
  Arx's station password is never put in an `http` URL (the published still route is not used).
- No source (published, default, leased or from Home Assistant) leaves the server: never logged, audited, stored, served or put in
  an error. The listing shows `rtsp://***/<known path>` or the scheme only. The secret checks cover the still, the live video, the
  thumbnail, the opt-in path, refusals, the audit and the database.
- A Home Assistant source is read only as an identity that holds `sources.configure`: Arx-only identities (an `l_` id or a local
  principal) never read it as viewers, and an opt-in an Arx-only administrator gave is read only through the service identity's
  extended mode, as in `ha_camera_streams`. The camera must be in the catalogue and not an NVR channel.
- Only `smplwise_` streams are written (in memory) and removed; a stream nothing wants is removed (section 3a).
- Known limit (as for every go2rtc source): go2rtc < 1.9.14 logs a source when it registers it. A name is resolved here and again by
  go2rtc (the policy's stated residual).

## 5. Intentional changes for every site, not changed, not done

- Intentional: a Hikvision station WITHOUT a host (WisKey's non-administrator channel) used to answer `no_host`; with a bridge >= 0.3.1
  and a catalogued camera entity it now answers `ready` / `needs_admin` and shows that camera through the bridge (the same path as an
  Akuvox station without a host). A Hikvision station WITH a host is unchanged, still and live video alike: the same source string
  and stream name (test `test_a_hikvision_station_with_a_host_is_unchanged_in_live_video_too`).
- Intentional (display only): `GET /media/streams` shows a leased station stream (`smplwise_wiskey_<station>.w10.*`) or a path Arx
  does not know as the scheme only, where it used to show `rtsp://***/<path>`.
- Intentional: an IPv6 host with a zone id is refused everywhere `rtsp_host` is used. For the Frigate restream address that answer is
  the one it had before (`409 frigate_restream_refused`, now with the words "the recorder address was refused").
- Intentional: a station on a link-local address (`169.254.x.x`) used to get a picture from the default path; the camera-source
  policy refuses it now (`422 source_not_allowed`) - the release notes line above.
- Intentional: a station id with a dot (or one that falls in the probe namespace) used to get a stream named after it on the host
  path; it is now refused with `422 intercom_station_id_unsupported` (a leased `.w10.` name could be spelled by such an id). WisKey's
  station ids have no dot today.
- Not changed: the leased (W10) stream names of the signed WisKey path still start from the station id as before.
- Not changed: a station read holds its station's lock across the bridge call and one frame grab, so concurrent viewers of the same
  station wait for one read (as before).
- No device, site, WisKey, Home Assistant or go2rtc contact.
- No talk on Arx's own path (as before). The signed WisKey path keeps its talk.
- `wire/intercom_media.py`'s reason list in a docstring is not regenerated (a free string; new reasons `bridge_too_old`, `no_video`).
- The published still route is not used (section 3); a still-only station (R29S) shows its still from the RTSP default path, to be
  seen on the real station (question 3).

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

Review round (16.12-17.12), red first - `tests/test_akuvox_media_review_2700.py` (29 tests) on the part-2 code: 21 failed, 4 errors
(the per-station clock did not exist), 4 passed. The 4 that passed prove rules that already held but had no test: a source the policy
allows is used; an Arx-only identity never reads; a Hikvision station with a host is unchanged in live video too; no source leaves
through live video, the thumbnail or the opt-in path. Green on the final code, each file in its own pytest process:
`test_akuvox_media_review_2700` 29 passed, `test_akuvox_media_2700` 20, `test_akuvox_media_contract_2700` 31 (two assertions follow
the still decision), `test_janitor` 12 (the new step in the golden list), `test_intercom` 184 (its go2rtc fake answers the stream
listing), `test_secrets_store` 15 (its fake lists no streams), `test_intercom_media` 35, `test_wiskey_media_v11` 67,
`test_redact_table` 103, `test_ha_camera_live` 86, `test_go2rtc_owned_streams` 21, `test_singletons_registered` 4,
`test_station_media_readiness_2382` 29, `test_wiskey_live_validation_2390` 58, `test_intercom_calls_2382` 17, `test_frigate_restream`
18, `test_frigate_api` 40, `test_frigate_wire_0182` 58, `test_wiskey_r2_align_2272_contracts` 9 (+1 skipped, as before),
`test_video_transport_2400` 49, `test_wiskey_media_v2_2530` 39, `test_wkdirect_295` 53, `test_media` 7, `test_go2rtc_stream_sync_2436`
52, `test_wa4_2580_validation_ops` 4, `test_akuvox_readonly_round2_2610` 30, `test_service_identity_extended` 89,
`test_lows_backend_2550_core` 9, `test_get_routes_read_conn` 792. No frontend file changed in this round (the round-1
frontend results stand).

Second review round (17.12), red first - nine new tests in `tests/test_akuvox_media_review_2700.py` and one in
`tests/test_frigate_restream.py`, on the round-2 code: red for N1 (the right administrator got `intercom_camera_source_unavailable`
after another identity's refusal; the opt-in case the same), N6 (a station path naming `smplwise_wiskey_ev-pre0` was served), N2 (three
odd station ids served a picture; the cleanup raised on a station id spelling a leased name) and N4 (503 `source_not_configured` for a
zone-id recorder address). `tests/test_i18n_errors_en_2520.py` was red too: five refusal texts of rounds 1-2 had no English (a gap of
those rounds, fixed here with the two new ones). Green from the start, as proofs of existing behaviour: the cleanup never deletes a
leased, sub-profile, probe, camera or foreign stream, and a cleanup started during a read never drops what the read registers. Green on
the final code, each file in its own pytest process (34 files): `test_akuvox_media_review_2700` 38, `test_akuvox_media_2700` 20,
`test_akuvox_media_contract_2700` 31, `test_janitor` 12, `test_i18n_errors_en_2520` 9, `test_frigate_restream` 19, `test_intercom` 184,
`test_intercom_media` 35, `test_akuvox_contract_2631` 57, `test_lows_backend_2550_video` 6, `test_stylize` 4, `test_wkf01f02_295` 28,
`test_wiskey_media_v11` 67, `test_redact_table` 103, `test_secrets_store` 15, `test_ha_camera_live` 86, `test_go2rtc_owned_streams` 21,
`test_singletons_registered` 4, `test_station_media_readiness_2382` 29, `test_wiskey_live_validation_2390` 58,
`test_intercom_calls_2382` 17, `test_frigate_api` 40, `test_frigate_wire_0182` 58, `test_wiskey_r2_align_2272_contracts` 9 (+1
skipped, as before), `test_video_transport_2400` 49, `test_wiskey_media_v2_2530` 39, `test_wkdirect_295` 53, `test_media` 7,
`test_go2rtc_stream_sync_2436` 52, `test_wa4_2580_validation_ops` 4, `test_akuvox_readonly_round2_2610` 30,
`test_service_identity_extended` 89, `test_lows_backend_2550_core` 9, `test_get_routes_read_conn` 792. ruff (the gate's lane, the
`smplwise/` package): clean. No frontend file changed.

NOT_RUN: the whole backend suite and the full Playwright gate (by rule, on the runner with the next train); a look at the real
station (no site access by rule).

## 7. Open questions (recommendation first)

1. Identity for a Home Assistant read when no opt-in exists - (a, recommended, built) the viewer who holds `sources.configure`;
   (b) only the camera's live-video opt-in; (c) a per-station switch.
2. A host with no published routes from WisKey's candidate means "camera off or stale" - (a, built, the lead's rule) the maker's
   default is still tried; (b) treat it as "no camera" when the row has `api_profile` (the candidate's marker).
3. A still-only station (WisKey published `media.snapshot` only) - (a, recommended, built) the still from the station's RTSP default
   path and no live video offered, as WisKey published; (b) also offer live video from that RTSP path; (c) let Arx fetch the JPEG
   itself over `https` (a new fetch path, with its own checks).
4. A station camera outside the catalogue or an NVR channel - (a, recommended, built) the existing `no_host` state and words; (b) a
   state of its own with new words on the entry center.
5. While the bridge refuses the opt-in administrator's identity (no longer a Home Assistant administrator) - (a, recommended, built) a
   viewer who holds `sources.configure` reads as themself, and the opt-in is tried again by the next viewer who may not; (b) nobody
   reads until the opt-in is turned off or the administrator is restored.
6. A station id with a dot - (a, recommended, built, the lead's rule) refused with a code; (b) a digest name for such an id, as for
   ids that are not plain names.
