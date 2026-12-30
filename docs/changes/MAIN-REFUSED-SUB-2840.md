# MAIN-REFUSED-SUB-2840 - a main stream the recorder refuses is shown in the regular quality

Branch `pilot/MAIN-REFUSED-SUB-2840` from `47090e1c7d` (`pilot/TRAIN-2830`). Approved by the owner on 2026-12-28. Target: 2.85 (2.84 changes the
infrastructure only). The name keeps the number it was opened with. No migration, no new setting, no new API route. Not in 2.83.

## The problem (measured on one recorder, version 2.82.0)

With the wall in the high quality, some cameras of one recorder showed an error and played when opened on their own. The recorder gives nine
main streams at once: twelve main requests together gave nine pictures and three refusals in each of three runs, and the refused ones stayed
refused through more than ten retries while the nine were open. Each of the three played alone. Twelve sub streams together all played.
The recorder answers `404 Stream Not Found`, so this is its own limit and nothing in Arx can raise it.

## What changes

| Situation | Before | After |
|---|---|---|
| Main stream asked for (also by choice), the recorder refuses it | error, retried for ever | the sub stream on the same transport, with the tag "המקליט הגיע למגבלת השידורים באיכות גבוהה" |
| Main stream asked for, any other failure | error, retry | unchanged |
| Automatic quality whose sub stream is dead and whose main stream is refused | general error text | the same error with the reason above; no move back |
| Regular quality chosen | unchanged | unchanged |

- This is one exception to the rule of VIDEO-SUB-FALLBACK-2402 that an explicit quality never switches; the rule stands for everything else.
- **Server:** the main socket of a recorder camera gets the fixed code `recorder_refused` instead of `upstream_error` when go2rtc's error carries
  the recorder's status 404 or 453 (`services/live_diag.recorder_refused`, `services/relay.sanitize_main_frame`). go2rtc's text is still never
  forwarded. go2rtc's own "stream not found" (no status code) does not count.
- **Server, the viewing limits:** a refused main session ends at once and leaves both counts (installation and remote) before the viewer is
  told, so the move to the sub stream takes one place, not two, also on the last free place. Its stop row has the reason `recorder_refused`.
- **Player:** only the profile of the step is replaced (`mainHeld`), so a transport choice is kept.
- **Memory:** a wall tile remembers the refusal for the tab for 5 minutes (sessionStorage `sw.live.main_refused`) and opens the sub stream
  directly. A camera opened on its own always asks for the main stream first.
- **Audit:** the sub socket says `fallback=main_refused | main_remembered`; its rows hold `profile_fallback: {from: "main", to: "sub", reason}`.
- **Tag:** a chip (arrow down, words on a long press or in the tooltip) on a player narrower than 280 px.

## Limits

- A picture that plays is not interrupted to try the main stream again. It is asked for on the next connection after the 5 minutes.
- A 404 can also mean that the camera has no main stream on the recorder at all. The tile then plays the sub stream with another sentence: `MAIN-UNAVAILABLE-2870`.
- A camera the recorder does not have is refused for both streams: the tile shows an error, as before, and retries at the existing growing
  intervals without asking for the main stream again until the 5 minutes pass.
- A wall does not ask for all its main streams again together: only a tile that connects anew asks, and a tile that plays stays as it is.
- The sub socket passes the same route as any other: the viewing permission and both viewing limits are checked on it again. A wrong password, a network failure and a missing permission are never a reason to move.
- Which cameras get the high quality is decided by which request reaches the recorder first.

## Tests

- `smplwise_vms/backend/tests/test_main_refused_sub_2840.py`
- `frontend/tests/unit-main-refused-sub-2840.spec.ts`
- `frontend/tests/evidence-main-refused-sub-2840.spec.ts` (desktop, tablet and phone; with a wall of twelve, three refused)

The new tests were seen to fail on the code before the change. The results of the runs are at the end of this file.
NOT_RUN: a real recorder with this build. Check: a wall of more main streams than the recorder gives, in the high quality; every tile plays, and
the surplus tiles carry the sentence.

## Results (2026-12-28, on the workstation, fakes only)

| Run | Result |
|---|---|
| New server tests | 20 passed |
| Related server tests, 19 files, on the final code (permissions, viewing limits, H.265, transport, support window, page access) | 782 passed |
| New player tests, desktop + tablet + mobile | 39 passed |
| Existing live-player and wall tests, 40 files, desktop | 535 passed, 47 skipped, 2 failed (both below) |
| Existing live-player and wall tests, tablet + mobile: 44 files | 764 passed, 342 skipped (their own size conditions), 0 failed |
| `layout-skin-qa-2403` "the camera wall", tablet + mobile | 13 passed, 39 skipped, 0 failed |
| Type check of the app and of the tests, eslint on the changed files, build, bundle budget, unused exports | OK |

- The two failures: `unit-skin-qa-followup-2404` Q4 looked for the literal `name="arrowUp"`; it now expects both arrows and passes.
  `evidence-wall-retry-2660` "its stream fails" on a kiosk ran into its 300 s limit on a busy workstation; run alone, unchanged, it passes.
- The 40-file player run was made before the refused session was ended by the server. The player code did not change after it; the fake server of
  the new tests closes the socket the same way.
- `test_viewing_report_2640` (Arabic PDF names) failed in an earlier, wider run: the PDF library `fpdf` is not installed on the workstation.
- NOT_RUN: ruff (not installed there), the full gate, a real recorder.
