# FIX-VIDEO3-2571 (2.57 late additions, third deep review, area video / devices)

Findings VD3-05, VD3-06, VD3-08, VD3-09 of `docs/review/DEEP-REVIEW-2571-VIDEO-DEVICES.md` (branch
`origin/review/DEEP3-2571-VIDEO-DEVICES`). Base `origin/release/2570-train` (`831da0898`); every finding was confirmed still present at
the base (each new test below fails there). Not in this row: VD3-01..04, VD3-07, VD3-10, VD3-11 (automation / scene / schedule rows).

## What changed

- **VD3-05** `services/timeutil.py` (`nvr_wall_windows`, `window_in_repeated_hour`), `services/recordings.py`, `services/video_text.py`:
  the recording search turns the UTC window into recorder wall-clock windows split at every autumn change inside it (the UTC offset
  drops). Each part is read with its own offset, so the recorder is never sent reversed digits (Israel, 25.10.2026: 22:45Z -> 23:15Z
  is now `01:45 -> 02:00` + `01:00 -> 01:15`, was `01:45 -> 01:15`), and a window that ends exactly at the change ends at 02:00 (was
  `01:00 -> 01:00`). A window that runs past the change now also asks for the second occurrence (22:45Z -> 00:30Z used to skip
  01:00-01:45 of the second occurrence). The parts share one de-duplication; the repeated-page check (VD2-06) is per part. When the
  window starts or ends inside the repeated hour the answer is `coverage: partial` with the new reason `repeated_window` and its note
  (he / en, `recordings.repeated_window`) - also when nothing came back, because the recorder's digits there name both occurrences.
  A window covering both occurrences whole (a whole day) stays `complete` when nothing is found. Any other window: one search with
  the same digits as before. The export path reads the same coverage (`list_matches`), so an export estimate / job of such a window is
  `partial` too. The Provision path (`recorders/vendor_io`) has its own search and is not changed.
- **VD3-06** `services/exports.py`: `ExportFile.ambiguous` (additive, default False - stored payloads load unchanged) is set for a file
  whose start / end reading was a guess. The evidence manifest gains `actual_times` (`guessed` | `from_recorder`), `coverage`, and per
  file `time_basis` (`wall_clock, repeated hour - occurrence not known` for such a file), plus an English and a Hebrew note saying the
  UTC times, the cut and `actual_from` / `actual_to` may be one hour off. The download name of such an export (or of a requested range
  that starts / ends in the repeated hour) carries UTC (`..._2026-10-24_23-05-00Z_...`), since the local digits are the same for both
  occurrences. Other exports keep their local-time name.
- **VD3-08** `services/nvr_system.py`, `services/nvr_write.py`, `services/janitors.py`:
  - NVR reboot: a reboot the recorder took or may have taken (`applied` / `unknown`) holds the next reboot of the same recorder for
    300 s (`REBOOT_HOLD_S`, as the camera reboot's 5 minutes); disk check: an `unknown` check holds the next check of that disk for
    120 s. Refused with 429 `rate_limited` (`details.retry_after_s`, `scope` recorder / disk, `recorder_id`), audited `denied` /
    `cooldown`, nothing sent. One lock spans the check, the send and the record. The reboot / disk-check rows now record their recorder
    (they were always written as the primary recorder).
  - An `unknown` settings change is settled by the housekeeping pass (new step `nvr unknown settle`, NVR mode only) from ONE read of
    its document - never a write, never a re-send, not before 30 s (the PUT may still be landing), at most 10 reads per pass: the
    recorder holds what was sent -> `applied` (the ordinary undo then applies, the screen shows its undo button); it holds the previous
    document -> `no_effect` (`error = not_applied_on_read`); anything else -> stays `unknown`, closed (`error = closed_unknown`). A row
    the recorder could not be read for is tried on the next passes until 1 hour, then closed as unknown without a read. Each settle /
    close is audited with no actor (`phase: settle`). Commands (reboot, disk check, alarm output, camera reboot), stream changes and
    privacy masks are not settled here. A clock write (`keep_before=False`) whose answer was lost no longer stores the previous
    document either, so a settled clock write stays not rollbackable.
- **VD3-09** `services/media_commands.py`: a bridge call that failed after it may have left (`ha_unavailable` with a transport error
  other than ConnectError / ConnectTimeout / PoolTimeout - the rule of the tile route) records the command `unknown` (and its
  `ha_actions` row `unknown`), audits it `allowed` with `status / outcome: unknown`, and answers 504 `action_outcome_unknown`, not
  retryable, with `command_id` / `action_id`. A repeat of the same client request id answers the same 504 and sends nothing. "Never
  left" (connect error, or no transport name) stays `refused` / 503 as before.

New texts (he + en): `recordings.repeated_window`; the reboot / disk-check hold texts and the media unknown text in
`error_text_en.json`; the manifest notes.

## Known limits / open

- No "check now" button: the settle runs every housekeeping pass (30 s); a frontend button and a route would be a follow-up.
- The history-map minute model and the playback screen's `clock_change_note` (FIX-VIDEO2-2570 limits) are unchanged.
- VD3-07 (a 5xx status after the request left) is not this row; the media path keeps the tile route's transport-only rule.

## Tests

New: `smplwise_vms/backend/tests/test_fix_video3_2571.py` (16 tests). Changed: `tests/test_janitor.py` (the golden step list).

RESULTS_PLACEHOLDER
