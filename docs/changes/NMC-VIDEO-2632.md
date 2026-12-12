# NMC-VIDEO-2632 - live video at NMC: the WebRTC connect clock, per-recorder stream sync, no needless go2rtc rewrites

Branch `pilot/NMC-VIDEO-2632` from `origin/release/2631-all` (`0878d3e2f`), worktree `C:\cloude\wt-nmcvideo-2632`. Target 2.63.2.
Evidence: the private diagnosis `private/planning/nmc_webrtc_diag_2026-12-12.md` (raw captures stay in `private-evidence/`, nothing
copied). Code and tests only: PC only, no NMC access, no runner, no device or go2rtc contacted (fakes: an in-memory go2rtc
`/api/streams` over `httpx.MockTransport`, stand-in recorder sources, the browser fake media stack `frontend/tests/live-fake-media.ts`).

## 1. WebRTC connect clock (player)

The live player started its 5 s (LAN) / 8 s (remote wall, remote plan) ICE bound before it sent the offer. go2rtc answers only after it
started the camera's stream (NMC 12.12: 2.4 s median, p90 3.4 s, max 7.2 s), so ICE often had 1-2 s left: 90 `ice_timeout` MSE
fallbacks in a day on a site where WebRTC works.

- The answer wait has its own bound: new installation setting `media.webrtc_answer_s` (seconds, 3..30, default 10; INT key, PATCH
  validated `ge=3, le=30`; select in הגדרות › וידאו ומדיה, "10 שניות (מומלץ)").
- The ICE bound and the first-frame cap run from the answer's arrival (`frontend/src/api/video-policy.ts` `connectVerdict`,
  `webrtcAnswerMs`; `sw-live-player.ts` `offerAt` / `answerAt`). A WebRTC attempt still decides within answer bound + ICE bound
  (+ the first-frame cap once connected); the 60 s connecting cap stays above it.
- A missed answer is its own reason `answer_timeout`: the MSE socket says `transport_fallback=answer_timeout` (accepted and audited by
  `routers/media.py` `TRANSPORT_FALLBACKS`, listed in `webrtc_reach.FALLBACK_REASONS`, never counted as an ICE miss), and the tab's
  "WebRTC unreachable" memory is NOT set (the network was never tested). A remote plan jumps to its MSE step like an ICE miss.
- The plain `webrtc`-only path (no watch) gets the answer timer too, and its 12 s media timeout starts at the answer.
- Player message: "שרת הווידאו לא ענה בזמן" (English entry added).

## 2. Stream sync per recorder (autosync)

`autosync.ensure_streams` ended at the first recorder whose source could not be built (`nvr_not_supported` 60 times a day at NMC), so
another recorder's 31 main streams kept their old source. Now:

- A refusal of one stream (`nvr_not_supported`, `source_error`, `source_invalid`, `value_not_allowed`, `validation`, `not_found`,
  `source_forbidden` with device code 4) is counted and the recorder's other cameras are still tried.
- Any other source error (unreachable, refused login, busy ...) skips that recorder's remaining cameras for this run (asked once, no
  timeout storm), counted as skipped.
- go2rtc refusing one stream (`media_error` with `details.stream`) counts for its recorder; go2rtc itself unavailable is still the run's
  outcome (as before).
- `result["failed_recorders"] = {recorder: code}`; `autosync.STREAM_FAILURES` (replaced by every complete run, reset-registered); one
  log line per change of (recorder, code), "synced again" when it clears.
- Health: one warning summary item per failing recorder (`id: stream_sync_<recorder>`, `recorder_id`, `recorder_name`; warning level,
  so not the top banner by default) and a report line `stream_sync` (warn, only while a recorder fails). Hebrew/English texts in
  `services/health_report_text.py`.

## 3. No needless go2rtc rewrites

93 rewrites a day, each cutting off everyone watching that camera. go2rtc 1.9.15+ hides credentials in `/api/streams`, and the only proof
that the hidden part is unchanged was an in-memory digest lost at every restart.

- New `services/go2rtc_applied.py`: the applied source per `smplwise_` stream, durably, as keyed HMAC-SHA256 digests in
  `<data>/go2rtc/applied_sources.json` (key in `<data>/keys/go2rtc_applied.key`, never in a backup; no source, password or host in
  the file). Attached in `main.create_app`. A damaged state file or a missing key starts empty (never trusted); a damaged key file (present,
  wrong length) keeps the loaded digests but answers them with a key made for this process, so each stream reads as "another source
  was recorded" and is written once, viewers or not, as before this row (FIX-2632-REVIEW finding 6, wording corrected); foreign
  names are never loaded.
- `go2rtc.stream_decision`: SAME -> unchanged; DIFFERENT -> write; SAME_IF_HIDDEN -> the record decides; nothing recorded and viewers
  attached (`consumers > 0`) -> DEFER (left alone, logged once); nothing recorded and no viewers -> write once, recorded.
- Concurrent opens (a stale listing) write once: per-name striped locks + `Listing.fetched_at` vs the last write time.
- A refused or broken write forgets the record. Only `smplwise_` streams are ever written.

## 4. Dark-green first-frame guard (optional)

Not done; proposed for 2.64. It needs a canvas-sampling loop with its own lifecycle over a playing video (poster over a playing
picture, zoom thumb, arrival badge, pixel baselines), and its thresholds should be calibrated on real NMC frames, which this PC-only
task could not reach.

## Tests

- Backend `tests/test_nmc_video_2632.py` (fakes): restart keeps an unchanged stream untouched; keyed digests only; viewers + nothing
  recorded -> no rewrite; real change (visible / password / colour filter) -> rewrite even with viewers; concurrent opens -> one write;
  refused write forgets; damaged state / missing key / foreign names; memory-only when not attached; `create_app` attaches; sync goes
  past a soft failure (nvr-1) and a hard failure (nvr-2, asked once) and writes nvr-3; health summary/report warning and its clearing;
  go2rtc refusing one stream; go2rtc unavailable still the run's outcome; `answer_timeout` audited not counted; the setting's bounds.
  Red on the base code (checked: 12 of the then 15 failed with the fix stashed), green with it.
- Frontend unit `tests/unit-nmc-video-2632.spec.ts` (setting parsing, the connect clock incl. the NMC answer distribution, the
  fallback reason).
- Evidence `tests/evidence-nmc-video-2632.spec.ts` (slow answer 4.5 s + slow ICE 1.5 s plays WebRTC; no answer + 3 s setting -> MSE
  with `answer_timeout`, no tab memory; the settings select). Harness: `__answerDelay`, `__iceDelay`, `fallback` per socket entry.

## Checks run (PC, SW_WIRE_STRICT=1, at most 2 Playwright workers)

- Backend groups (relay, go2rtc, streams, health, media, multi-NVR, provision, settings, singletons, wire; 65 files): 1378 passed,
  0 failed. Settings-catalog files (MFA screens, setting callers / value parity, restore validation, settings audit order, health
  report characterization): all passed. After the last test was added: `test_nmc_video_2632` + health summary / report / warn /
  report-char + singletons: 45 passed. `test_nmc_video_2632.py`: 18 tests (12 of the first 15 red on the base code).
- Frontend: `tsc -p tsconfig.json` and `npm run typecheck` clean; eslint on the changed files clean; `unused-exports.mjs --enforce` OK
  (`ConnectVerdict` kept file-local); `i18n_missing_keys.mjs` and the unit spec `unit-i18n-en-ratchet-2490` pass; unit specs
  (`unit-nmc-video-2632`, `unit-webrtc-reach-2590`, `unit-camwall-followup-2631`, i18n ratchet): 32 passed; `vite build` exit 0,
  `bundle-budget.mjs --enforce` OK (gzip 650.7 KB of 670 KB).
- Evidence (built app, desktop project): `evidence-nmc-video-2632` + `evidence-webrtc-first`: 13 passed. Player specs
  (camwall-scale, player-ha2612, remote-video, video-conn-test, video-sub-fallback, video-transport, wall-live-cap, webrtc-only,
  camera-card): 84 passed, 24 skipped (other projects), 2 failed, 7 did not run - `evidence-camera-card` needs the real backend
  (control port 8100 not running on this PC; the rest of its serial group did not run) and the `evidence-wall-live-cap` LAN case hit
  its 5 s poll under load; that file rerun alone twice: 24 passed, 0 failed.
- Scripts: design ratchet, error contract (0 legacy 422), request strict (144), i18n backend errors (0 without English), i18n system
  notes, wire ratchet (897 = baseline) hold; `gen_wire_types.py` and `api_inventory.py` changed nothing (no response model changed:
  GET /settings is a free dict, the summary item and report line use existing fields).
- NOT_RUN: anything on NMC, the lab or the runner (real go2rtc answer / ICE timing, the gate).

## Limits

- The answer bound is measured from the moment the offer is sent on an open socket; socket opening keeps its own bound (unchanged).
- A stream with viewers and no record (only the first start after the upgrade) is deferred while watched and written once nobody
  watches; until then a credential change hidden by go2rtc waits for the viewers to leave (a visible change is written at once).
- Per-recorder health needs the first recorder to be configured (the summary's recorder block); the failing recorder is named by its
  saved name.
