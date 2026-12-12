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
  the file). Attached in `main.create_app`. A damaged file or a missing key starts empty (never trusted); foreign names are never loaded.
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

## State / next steps (WIP commit, account switch)

Done and run on the PC (SW_WIRE_STRICT=1, at most 2 Playwright workers):
- backend groups (relay, go2rtc, streams, health, media, multi-NVR, provision, settings, singletons, wire): 1378 passed, 0 failed
  (before the last health-route test was added);
- frontend: app + tests typecheck clean, eslint clean on changed files, unused exports OK (after making `ConnectVerdict` file-local),
  i18n en ratchet unit spec passed; unit specs 32 passed; evidence `evidence-nmc-video-2632` + `evidence-webrtc-first` 13 passed;
  player evidence specs 84 passed, 2 failed: `evidence-camera-card` needs the real backend (control port 8100 not running here) and
  `evidence-wall-live-cap` LAN case timed out under load - passed 2/2 when rerun alone;
- design ratchet, error contract, request strict, i18n backend errors, i18n system notes, wire ratchet: all hold.

Open:
1. `test_the_health_routes_carry_the_recorder_warning_on_the_wire` (last test in `tests/test_nmc_video_2632.py`) is RED: GET
   `/api/v1/health/summary` did not return 200 in the test - investigate (the test setup, or the summary item failing the strict wire
   model `HealthHealthSummaryItem`), fix, rerun the file and the health group.
2. `scripts/gen_wire_types.py` / `scripts/api_inventory.py` check (no wire model changed so far), `vite build` + `bundle-budget.mjs
   --enforce`.
3. Task row in `management/tasks.json`, `scripts/project_status.py --write`, CRLF -> LF on the regenerated views.
4. Final commit, push `pilot/NMC-VIDEO-2632` (no merge into a train, no tags), report.
