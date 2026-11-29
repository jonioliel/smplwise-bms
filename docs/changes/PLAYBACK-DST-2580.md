# PLAYBACK-DST-2580 (2.58; follow-up of FIX-VIDEO2-2570 VD2-04 / VD2-10)

Base `origin/release/2570-train` (`9e6ba5902`). The two frontend follow-ups FIX-VIDEO2-2570 left open under "Known limits" (the
playback screen does not show `clock_change_note`; the history-map minute model cannot address the repeated hour) and the shared-view
delete rule that VD2-10 left "unchanged".

## What changed

- **Playback screen shows `clock_change_note`** (`frontend/src/screens/investigate-playback.ts`): a start / seek (single camera or a
  group member) whose answer carries the server's `clock_change_note` shows it as its own amber status line (`[data-clock-change-note]`),
  in the reader's language as the server rendered it (he / en, `recordings.playback_repeated_hour`). Nothing is done automatically; the
  line clears on the next start / seek outside the repeated hour.
- **Both occurrences of the repeated autumn hour** (`frontend/src/api/recordings.ts`, new `frontend/src/screens/repeated-hour.ts`):
  - `repeatedInstants(date, minute, zone)` - the two instants of a wall time the autumn change repeats (else null; a spring-gap time is
    not repeated); `foldInZone(at, zone)`; `instantInZone(date, minute, zone, fold?)` - `fold` 0 / 1 as Python's, without it the answer
    is the one the function always gave (every other caller unchanged); `wallRanges(start, end, zone)` - a recording across the change
    (01:40 first -> 01:20 second) is two wall ranges instead of a range to midnight. Every offset comes from the IANA zone through Intl,
    probed half a day either side; no fixed offset.
  - The playback screen and the history map keep a `fold` with the cursor: set from every instant they move to (a deep link, the
    server's `requested_at`, the playing clock, a lane click), kept while a timeline click stays inside the repeated hour, 0 elsewhere.
    Inside the repeated hour a choice "השעה חוזרת היום: ראשונה · GMT+3 / שנייה · GMT+2" (`[data-repeated-hour]`, the offset names are
    Intl `shortOffset`) picks the occurrence; on the playback screen a pick while playing is a seek to that instant (coalesced like a
    timeline seek). The history map's -1 h / -5 min / +5 min / +1 h chips and arrow keys step in real time (from the first 01:30
    "+1 h" is the second 01:30; any other day the same minute as before), and the camera coverage at the cursor inside the repeated hour
    is looked up at the instant. Bug fixed on the way: the history map opened from a link to the FIRST 01:30 asked the map (and drew the
    states) for the second 01:30, an hour later.
  - Map and video geometry are untouched (nothing mirrored); the choice is ordinary chips in the existing bars, design tokens only.
  - New texts (he + en; `investigate` has no ar / ru tables): `השעה הזו חוזרת היום (מעבר לשעון חורף)`, `השעה חוזרת היום:`, `ראשונה`, `שנייה`.
- **Deleting a shared view needs the right to manage shared views** (`smplwise_vms/backend/smplwise/routers/views.py`): as editing it
  does (VD2-10) - an owner who lost `rbac.assign` gets 403 and the refusal is audited (`require(... "rbac.assign" ...)`, the same
  audited refusal as the edit path); the view stays. A personal view is deleted by its owner as before; a non-owner is still refused
  as `not_owner`.

## Known limits

- The minute-of-day timeline (`sw-timeline`) still draws both occurrences on the same wall hour (a 24-hour axis); the choice says which
  one the cursor is on, and the history map's time-scrub lanes (real time) show the 25-hour day as it is. Bookmark-by-Alt-click, the
  hover frame preview and the export dialog's time fields still read a wall time as before (no fold).
- The recorder takes wall-clock time only (quirk T4): a playback of the second occurrence may still play the first; the note says so.

## Tests (runner, slot B; real results)

New: `smplwise_vms/backend/tests/test_playback_dst_2580.py` (1 test), `frontend/tests/unit-playback-dst-2580.spec.ts` (4 tests),
`frontend/tests/evidence-playback-dst-2580.spec.ts` (built UI, mocked backend; 4 tests x desktop + mobile = 8).

| Run | Result |
|---|---|
| BEFORE: train `9688a783b` + the new backend test | **1 failed / 1** - the owner who lost `rbac.assign` deleted the shared view (200, expected 403) |
| BEFORE: + the new unit spec | **failed** - the helpers (`repeatedInstants`, `wallRanges`, `screens/repeated-hour`) do not exist (module not found) |
| BEFORE: + the new browser spec (built UI) | **8 failed / 8** - playback: no `[data-clock-change-note]`; history map: opened at the first 01:30 (`22:30Z`) it asked the map for `23:30Z` |
| AFTER (`38a59a066`, code identical to the head): browser specs desktop + mobile: the new spec + `layout-timescrub-noscroll` + `evidence-playback-display` + `evidence-playback-stall` + `layout-playback-stall` | **43 passed, 9 skipped** (skips are the specs' own, not mine) |
| AFTER (`38a59a066`): `test_audited_refusals_sa2_04.py` | 11 passed |
| AFTER (`38a59a066`): unit `unit-playback-dst-2580` + `unit-inv-playback-2440` + `unit-playback-scrub` + `unit-i18n-en-ratchet-2490` + `unit-screens-fix-b-2520` | 34 passed |
| AFTER (`38a59a066`): ruff (views.py + the new test); `tsc --noEmit` app + tests; eslint on the changed sources | all passed / exit 0 |
| AFTER, rebased on the train head (`2441a028f`): `test_playback_dst_2580` 1, `test_saved_views` 1, `test_fix_video2_2570` 9 | **all passed** (`test_saved_views` failed at the old base `9e6ba5902` for a reason fixed on the train by `d6c42e829`, not by this row) |
| AFTER, rebased (`2441a028f`): unit, the four files above | 30 passed, **1 failed**: `unit-i18n-en-ratchet-2490` - `msg/system-b: שנה` has no English. Not this row: the key came with FIX-SA4-2572 on the train |
| AFTER, rebased: `tsc --noEmit` app | exit 0 |
| Pixel baselines | NOT_RUN - none cover these screens; the new choice appears only inside the repeated hour |
| Full suites | NOT_RUN (the train gate runs them) |

Compare page (desktop + phone, light + dark, before / after): `private/planning/playback_dst_2580_compare_2026-11-29.html`.
