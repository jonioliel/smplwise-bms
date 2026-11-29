# FIX-CAL3-2571 - calendar findings of the third deep review of 2.57

Base: `origin/release/2570-train` (`831da0898`, includes FIX-CALENDAR-2570). Findings: `docs/review/DEEP-REVIEW-2571-COMMS-UTILITIES.md`
(branch `origin/review/DEEP3-2571-COMMS-UTILITIES`) - CU3-01, CU3-02, CU3-05, CU3-13 (owner decision: before the 2.57 release), CU3-11 and
CU3-12 (re-verify, fix if real). Each finding was confirmed at the base by reading the path, and by a test that fails there (below).

## What changed

### CU3-01 (medium) - a series re-linked from one listed instance is no longer cancelled in the same pass
- `engine._apply_pull`: after `_external_upsert`, the series id of an instance is added to the listed set whenever the series is mapped
  NOW (it may have been re-linked / repaired by this very instance). Before, only a series mapped before the change counted, so a full
  listing holding one instance re-linked the series and cancelled it a few lines later (rooms released, `calendar.sync.cancel`).

### CU3-02 (medium) - a series sent as one plain event is never cancelled because of that event
- Adapter protocol (additive, optional): `sends_series(event: OutEvent) -> bool` - False when `push` sends a recurring entry as its first
  instance only. `MicrosoftAdapter.sends_series` = `recurrence(event) is not None` (a rule that makes `recurrence` raise counts as "not a
  series"). Google has no method (it sends every RRULE) and keeps the old behaviour. `FakeAdapter.series_as_first_instance` (test control,
  default False) plays a provider that says so.
- `engine._sent_as_one_event` decides per Arx row (a check that cannot be completed counts as "one event": the side that never cancels).
- `_inside_listing`: such a series is judged by its first instance (the event the provider actually holds), like a single entry - once that
  event is older than the window, a full listing leaves the series alone.
- `_external_delete`: when the provider's event of such a series is reported deleted (incrementally, or missing from a full listing inside
  the window), the series is FLAGGED `deleted_external` (the existing flag path: a human keeps / cancels it) instead of cancelled, whatever
  `sync_external_delete` says. The series keeps its rule and its link (identity).
- Note: the decision reads the CURRENT rule. If a later version teaches `recurrence()` more patterns, events pushed before as one event stay
  one event at the provider until the entry is edited (pushed again); that version should re-push such series.

### CU3-05 (medium) - iCal import zones, floating times, all-day dates
- New `services/calendar_sync/windows_zones.py`: the CLDR `windowsZones` "001" table (Windows name -> IANA, newer tzdata name first) and
  `resolve(name)` (IANA, Windows name case-insensitively, a path-prefixed IANA name such as `/mozilla.org/20050126_1/Asia/Jerusalem`).
- `Binding.tz` (additive, default ""): `engine.binding_of` fills the installation's zone (`timeutil.site_zone_name`, validated).
- `ics._zone` / `_when` / `parse` / `events_of(body, now, home_tz="UTC", unknown=None)`: a TZID is resolved through `windows_zones`; a
  floating time is read in the feed's `X-WR-TIMEZONE`, else in the installation's zone; an all-day DATE starts at midnight of the
  installation's zone (a date, not a UTC instant); a zone name that cannot be resolved is read in the next zone of that order (at the latest
  the installation's) AND recorded.
- Quoted parameter values (`TZID="(UTC+02:00) Jerusalem":...`) are parsed whole (`_PROP_Q` / `_PARAM_Q`); before, the colon inside the
  quotes broke the line and the event was dropped.
- `PullResult.warnings` (additive): the iCal adapter reports `tz_unknown:<name>`; the engine puts them in the sync report (`warnings`),
  logs them and writes one `calendar.sync.warning` audit row per listing (reason `tz_unknown`, the names in the details; never the feed
  address). The feed is parsed only when its body changed, so this is not repeated every poll.
- Not done (frontend, another row): the connections screen does not show the warning yet (it shows `error_code` only in the error state).

### CU3-11 (low, PLAUSIBLE -> real at the engine) - a series deleted in Outlook
- Confirmed by reading: `microsoft.to_ext` turns `@removed` items into `ExtDeletion(id)` with no series id; occurrences of our series have
  no map row of their own, so `_external_delete` found nothing and the Arx series stayed until some later full listing.
- `engine._apply_pull`: an incremental removed item that names no series, belongs to no link, on a binding that links a live Arx series
  (`_holds_series`), drops the binding's sync token: the next pull is a full listing, which keeps the series when any occurrence is still
  listed and cancels it when none is (report `relist_next`). Graph's exact delta answer for a deleted master stays unproven (no network);
  the fix does not depend on it.

### CU3-12 (low, PLAUSIBLE -> real in the code) - the series re-link never replaces a known link
- `engine._external_upsert`: the series row is (re-)written only when it is missing or holds an instance id of the SAME series
  (`<series>_...`, the 2.56 state); a second series carrying our marker is an echo and the known link stays (as the non-series path).

### CU3-13 (low) - a pause stops the run in flight
- `engine.run_connection` re-reads the connection state after every pull, in the apply transaction and before every push. `paused`,
  `revoked`, `needs_reauth` or a removed connection stop the run (`skipped: <state>`, `state` = the owner's state): nothing more is
  applied or sent; pushes that already went out are still recorded (a resumed run does not send them twice).

## Fourth review of this branch (`docs/review/DEEP-REVIEW-2572-COMMS-UTILITIES.md`, read at `20d8bac88`) - fixed in this row

### CU4-13 (low) - the CU3-11 relist cost
- Per-binding sync memory (`settings` key `calendar.sync.binding.<id>.state`, `engine._bstate`): `ours` = provider ids Arx deleted itself
  (`_apply_push`, kept 2 days, at most 500). Their removal echo at the next pull is not "unknown" and never asks for a full listing.
- Unknown removals ask for a full listing at most once per `RELIST_GAP` (1 hour) per binding; one wanted sooner is kept
  (`relist_pending`, report `relist_deferred`) and done at the first pull after the gap - the CU3-11 detection is delayed, never lost.
- The memory is deleted with the binding (`calendar_sync_store.drop_binding`) and with the connection (`remove_connection`).

### CU4-14 (low) - the CU3-05 warning audit
- `calendar.sync.warning` (and its log line) is written when the set of warnings differs from the last one audited for that binding, or
  a day (`WARN_REPEAT`) after it; a clean listing resets it (a returning warning is audited at once). Every sync report still carries
  `warnings`.

### CU4-06 (low, PLAUSIBLE) - Microsoft all-day entries
- `microsoft.to_ext(item, home_tz="UTC")`: when `isAllDay`, start / end are the DATE parts of `dateTime`, as midnight of the
  installation's zone (`Binding.tz`, passed by `MicrosoftAdapter.pull`), and the entry's `tz` is that zone - the rule iCal and Google
  already follow. Timed entries are unchanged. The echo of an Arx all-day entry therefore no longer moves the Arx entry to 02:00.

## CU3-24 (low, iCal parts; added by the lead from FIX-UTIL3) - UNTIL in UTC, events that take no time

- `ics._until`: a DATE-TIME `UNTIL` is an instant (UTC with `Z`, else in the zone DTSTART was read in). The recurrence module gets the
  series-local DATE of that instant (it reads UNTIL as an inclusive local date) and the expansion then drops an occurrence of that last
  day that starts after the instant. Before, `UNTIL=20261116T230000Z` (17.11 01:00 Israel time) was cut to 16.11 and the last meeting
  was lost; an UNTIL earlier in the day than the meeting kept it. A DATE `UNTIL` is unchanged (inclusive).
- A timed event without DTEND / DURATION, or with DTEND = DTSTART, takes no time (RFC 5545 3.6.1). Arx calendars hold occupied time
  (a zero-length entry inside a booking would count as a collision and could refuse a booking), so it is still not imported, but it is
  now REPORTED: `PullResult.warnings` carries `zero_length` (sync report + the deduplicated `calendar.sync.warning` audit). An all-day
  event whose DTEND equals its DTSTART date is that one day (it was dropped). Google / Microsoft zero-length entries are still skipped
  by the engine (`ev.end <= ev.start`), unchanged.

## Tests

New: `smplwise_vms/backend/tests/test_calendar_sync_fix_2571.py` (provider answers are fixtures in the documented Google / Graph / Outlook
iCal shapes; no network).

Runner, slot B, `SW_WIRE_STRICT=1`, one pytest process per file, one worktree at `dff8d5aca` (the BEFORE runs check out the older
product code `smplwise_vms/backend/smplwise` into it and keep the new test file).

BEFORE:
- base product code (`831da0898`): `test_calendar_sync_fix_2571.py` 20 failed, 4 passed - the 4 are the controls (two listed instances,
  a real provider series deleted outside, one removed Graph occurrence, the echo of an Arx deletion which the base never relists).
- first branch commit (`20d8bac88`, CU3 fixes only): 7 failed (the three CU4 tests and the CU3-24 tests except the date-UNTIL
  control), 17 passed.

AFTER (`dff8d5aca`; the next commit changes only this note):
| File | Result |
|---|---|
| `test_calendar_sync_fix_2571.py` | 24 passed |
| `test_calendar_sync_fix_2570.py` | 19 passed |
| `test_calendar_sync_2300.py` | 38 passed |
| `test_calendar_connect_2330.py` | 30 passed |
| `test_calendar_engine_2300.py` | 45 passed |
| `test_calendar_attendees_2343.py` | 20 passed |
| `test_calendar_feed_review_2351.py` | 16 passed |
| `test_wire_calendar_2470.py` | 3 passed |
| `test_calendar_far_series_fail_closed_2570.py` | 3 passed |
| `test_calendar_far_series_2540.py` | 5 passed |
| `test_calendar_recurrence_2300.py` | 23 passed |
| `test_singletons_registered.py` | 4 passed |
| `test_timeutil_formats.py` | 55 passed |
| ruff (`smplwise` + the new test file) | clean |

NOT_RUN: the rest of the backend suite (the train gate runs it), any browser spec (no screen changed), any real Google / Microsoft
account or published Outlook feed (no network in this task; the Graph all-day value under `Prefer: UTC` and the delta answer for a
deleted master stay as documented, not observed).
