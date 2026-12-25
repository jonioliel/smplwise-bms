# SHIFT-HANDOVER-2640 - shift summary and handover: one screen for the change of shift

Branch `pilot/SHIFT-HANDOVER-2640` from `origin/release/2632-all` (`2d186436f`). Target: 2.64 (idea 6 of the ideas page of 12.12,
`private/planning/ideas_2026-12-12_HE.html`; the page was left unanswered, so its recommendations apply). Builds on CR-SHIFT114 slice 1
(the summary computation, `docs/changes/CR-SHIFT114.md`), which had no screen. Not merged, no tag.

## 1. What the user gets

**ביטחון › חי › משמרת** (`#/live/shift`, the live section's last tab) - one screen, no scrolling (1366x768 and a 390x844 phone):

- **The summary of a shift**: one tile per section the reader is offered - service requests, alarms and safety alerts, **live incidents**
  (new), doors, unavailable devices, temperatures, elevators, generator - each a short ledger of its figures over the chosen period
  (e.g. requests: opened / closed / open now / overdue). A tile is a tinted field (red: an alarm or an incident still active; orange: an
  overdue request, a device still down, an excursion or an elevator still out, a generator alert still active) while something is still
  going on at the end of the period, and a quiet well when nothing needed attention. Counts only - by the reader's own rights, exactly the
  CR-SHIFT114 rules (a section only with its module on and one of its rights held; every row by the reader's visibility).
- **The period**: "the previous shift" (the window the latest handover covered), "the current shift" (since the latest handover - at most
  72 hours back, then marked "up to 72 hours back"; before the first handover the default shift length back) or "24 hours"; a handover
  from the history can be shown too. The screen opens on the previous shift while its handover waits for this reader, else on the current
  shift. Right after a handover the current shift is empty ("the shift has just begun") until its first minute is over.
- **Past windows speak of the end of the shift**: for the previous shift or a handover of the history, the "still going on" figures read
  "at the end of the shift" ("פתוחות בסוף המשמרת", "Open at shift end"), never "now" - in the tiles and in the copied text.
- **Copy summary** copies the server's plain text (the reader's language) - for a WhatsApp group or an e-mail, by hand.
- **The handover card** (the latest handover): who handed over and when, waiting / read **for this reader**, the notes, the open items
  handed on, how many of the previous shift's items were closed, and **every reader with the time** ("אישורי קריאה: מיכל 15:05 · אני
  15:06"). **"קראתי"** acknowledges it (never the author; a second press changes nothing); the screen then reads the server again.
  Pending is **per reader**: the card is a warm field, the tab carries an orange dot and on a narrow screen the handover pane opens first
  until *this* reader acknowledged it - another reader's acknowledgement does not clear it.
- **Handovers are site-wide**: the notes and items speak of the whole site, so reading or writing them needs `reports.shift` at the
  installation. A holder bound to floors keeps the own summary tiles and the periods; the card is replaced by one quiet line ("מסירות
  המשמרת מיועדות למפעילים של כל האתר"), no "סיום משמרת", no history, no dot.
- **"סיום משמרת"** (the page's primary action): when the shift began (since the previous handover, or 8 / 12 / 24 hours back - a choice; the
  server computes the instant; a last handover older than 72 hours gives the 72-hour window and the form says so), notes for the next shift
  (up to 2000 characters, a field of fixed height), and one list of open items - the previous shift's, each marked done or carried on, and
  new ones (up to 10 open items of 200 characters) - **5 rows a page**, each row at most two lines. One press sends it. Nothing scrolls
  inside the sheet, also with 2,000 characters of notes and 10 items of 200 characters.
- **History**: every handover, newest first, 6 a page; a row opens it - **in pages** when it does not fit: the notes first ("הערות
  (המשך)" pages as needed), then the open items; the closed count and the readers on the last page - with "show summary" for that shift
  while its rows are still kept.

**Settings › Security › סיכום ומסירת משמרת** (`#/system/security/shift`, `system.configure`; since 2.82 Settings › משמרת, `#/system/shift`): the switch (the existing CR-SHIFT114 switch
`reports.shift.enabled`, **OFF by default** - the owner's decision of 13.12: the setting exists and an administrator turns it on. The
default sits in the product settings registry (`settings_store.DEFAULTS["reports.shift.enabled"] = "false"`); no migration seeds the
key, so a fresh or upgraded installation without the row reads it as off; `PATCH /settings` does not know the key, only this page and
CR-SHIFT114's `PUT /reports/shift/status` switch it, both audited), the default shift length (8 / **12** / 24 hours; used when there is no recent
handover) and how long the history is kept (**365** days, 30-1095).

Wide screens (1200 px and up) show the handover card and the tiles side by side; narrower ones switch between them with a two-key control.
English (LTR) follows the user's interface language: the server writes the summary's titles, sentences and labels in the reader's language.

## 2. API (all under `/api/v1`, wire-modelled, strict request bodies)

While the switch is off, **five routes** (`/current`, the history, `/{id}`, `POST /shift-handovers`, `POST /{id}/read`) answer the uniform
**404** before any permission check (the summary's own rule); **`/pending` answers `{enabled: false, pending: false, latest_id: null}`** (the
shell asks it to hide the tab); the two **settings routes are not behind the switch** (they turn it on). With the switch on, `reports.shift`
is required, refused with the audited 403 - at any scope for `/pending` and `/current`, **at the installation** for every route that reads or
writes a handover's free text.

| route | right | notes |
|---|---|---|
| `GET /shift-handovers/pending` | `reports.shift` (any scope) | navigation only (the tab's dot, per reader): `{enabled, pending, latest_id}`; a holder bound to floors gets `pending: false, latest_id: null`; no audit |
| `GET /shift-handovers/current` | `reports.shift` (any scope) | `access` (`site` / `scoped`), `previous` (the window the latest handover covered + `summary_available`: times only), `latest` (site-wide only; null before the first), `pending` for this reader, the `draft` of the next one (`from`, `source`: `last_handover` / `clamped` / `default`, carried items and `previous_id` - empty for a scoped holder), `zone` |
| `GET /shift-handovers?page=&size=` | `reports.shift` (installation) | history, newest first, at most 20 a page |
| `GET /shift-handovers/{id}` | `reports.shift` (installation) | one handover |
| `POST /shift-handovers` | `reports.shift` (installation) | end the shift: `{start, notes, items, closed, previous_id}`, `start` one of `since_last` / `8h` / `12h` / `24h` (the server computes the instant; the end is the server's now); audited `shift.handover.create` |
| `POST /shift-handovers/{id}/read` | `reports.shift` (installation) | acknowledge; 409 `shift_handover_own` for the author; audited `shift.handover.read` the first time |
| `GET /shift-handovers/settings` | `system.configure` (installation) | values and ranges; not behind the switch |
| `PUT /shift-handovers/settings` | `system.configure` (installation) | partial; audited `shift.handover.settings` (the keys changed only); not behind the switch |
| `GET /reports/shift` (existing) | `reports.shift` (any scope) | **changed by this row:** wire-modelled (`wire/shift_summary.py`); written in the reader's language (`ui.lang`, Hebrew without one; `lang` in the answer); a new **live incidents** section (`incidents`, after the alarms: `events.read` and the live event mode on; counts by the reader's floors); `window.ends_now` (false for a window ending more than a minute before the request: its "still going on" sentences speak of the end of the shift); `reports.shift.read` audited **once per user and window** (the preset, or `custom\|from\|to`) in 12 hours, not on every read |

`/me` `modules.shift` (bool): the switch, for the shell (the tab is hidden while off, and never in the static demo).

Write rules (`services/shift_handover.py`, the server checks every one):
- `start`: `since_last` = the latest handover's instant (even one written seconds ago), at most 72 hours back (older: the 72-hour window,
  `draft.source: clamped`, never a refusal), the default shift length back before the first handover; `8h` / `12h` / `24h` = that far back.
  A shift shorter than a minute is **409 `shift_handover_too_short`** ("המשמרת התחילה לפני פחות מדקה...").
- `previous_id` must name the handover that is the latest now (null before the first), else **409 `shift_handover_moved`** - two operators
  ending a shift at once never carry items from the wrong handover; the form takes the new draft and keeps what was typed.
- One author writes at most one handover a minute: a second one inside 60 seconds is **409 `shift_handover_too_soon`** ("כתבת מסירה לפני
  פחות מדקה...").
- Every item of the previous handover is either handed on (`items`) or named in `closed`, else 422 `fields: ["items"]` - a carried item
  never vanishes silently. `closed` must be items the previous handover handed on (else 422 `fields: ["closed"]`); a closed item is not
  handed on again.
- Text hygiene: CR LF, CR and every other line or paragraph separator (VT, FF, U+001C-U+001E, NEL U+0085, U+2028, U+2029) -> LF; a tab
  reads as a space; dropped: the other C0 and C1 controls, DEL, the bidi marks, embeddings, overrides and isolates (LRM, RLM, ALM,
  U+202A-U+202E, U+2066-U+2069) and the invisible format characters (U+200B, U+2060-U+2064, U+FEFF, U+180E, U+206A-U+206F,
  U+FFF9-U+FFFB); ZWNJ and ZWJ stay; NFC; items one line each, duplicates dropped.
- The author's summary counts for the audit row are computed on the request's read connection, before the write transaction; only the
  checks, the insert and the audit row hold the write gate.
- A handover is a record: never edited, never deleted by a person; rows older than `keep_days` are deleted (with their reads) when a new one
  is written.
- **Pending** (the dot), per reader: the latest handover, written by someone else, not yet acknowledged by *this* reader, at most 72 hours old;
  site-wide readers only.

Audit rows hold ids and counts only - never the notes or an item's text: `shift.handover.create` details `{minutes, notes_chars, items,
closed, sections: {section key: the author's attention count}}`; `shift.handover.read` `{late}` (true when it was no longer the latest);
**`shift.handover.view`** (no details) the first time a user reads a handover's free text (the card, the history, one handover) - once per
user and handover; `reports.shift.read` once per user and window (above).

## 3. Privacy decision (for the lead to confirm)

The summary counts of a handed-over shift are **never stored with the handover**. Every reader asks `GET /reports/shift` for that window
and sees the counts their own rights allow (CR-SHIFT114 section 8: a count never shows a row the reader may not see). Consequences: an
incoming operator with fewer rights than the author sees fewer sections; once the window's rows are pruned (the notifications' retention,
30 days by default) the summary of that shift is no longer shown (`summary_available: false`; the screen does not offer it). The author's
own counts at writing time are kept only in the audit row (numbers per section, no text).

## 4. Storage - migration 0236 (number confirmed in the 2.64 train)

`smplwise/migrations/0236_shift_handovers.sql`: two new tables, `shift_handovers` (one row per handover) and `shift_handover_reads` (one row
per reader), and one index. Additive; every statement is `IF NOT EXISTS`.

**Number:** the 2.64 train (`release/2640-all`, local) already holds `0234_recording_proof.sql` and `0235_equipment_register.sql`
(SITE-HANDOVER-2640, renumbered there); this row takes **0236** - confirmed by the lead after the review round.
`tests/test_migrations.py` takes the train's `LATER` form (the real migrations after 0233), identical to RECORDING-PROOF-2640's lines, so the
merge is clean.

Rollback: older code never reads the tables (leave them; drop both to forget the history). `scripts/migration_downgrade_check.py --from 2d186436f`: PASS.

Train merge (read-only `git merge-tree` against local `release/2640-all` fb56f8849): the only conflict is the generated `contracts/API_INVENTORY.md`
(route-count line) - regenerate it at the train. `routers/__init__.py` mounts `shift_handover` before `shift_summary` so it merges cleanly beside
SITE-HANDOVER-2640's `site_handover`.

## 5. Files

Backend: `services/shift_handover.py`, `routers/shift_handover.py` (mounted before `shift_summary`), `wire/shift_handover.py`,
`wire/shift_summary.py`; `services/shift_summary.py` (incidents section, `lang`, `ends_now`), `services/shift_text.py` (incidents sentences,
English column, the past "end of the shift" sentences), `routers/shift_summary.py` (models, reader's language, the once-per-window audit),
`routers/me.py` + `wire/me.py` (`modules.shift`), `services/settings_store.py` (`reports.shift.enabled` = "false" in the registry),
`error_text_en.json` (5 messages), `scripts/gen_wire_types.py` (two families),
`contracts/API_INVENTORY.md` (regenerated).
Frontend: `screens/live-shift.ts`, `shift/{store,settings-form,end-shift-sheet,history-sheet,handover-view}.ts`,
`api/shift-handover.ts`, `api/shift-handover-logic.ts` (pure rules), `i18n/shift-handover.ts` (+ English pack), `shell/nav.ts` (tab, dot,
permissions, settings tab), `shell/sw-app.ts` (route, poll start), `shell/lazy-screens.ts`, `screens/system-security.ts`, generated types
`wire-shift-handover.ts`, `wire-shift-summary.ts`, `wire-me.ts`.
Tests: `tests/test_shift_handover_2640.py`, `tests/test_tickets_naming.py` (`modules.shift`), `tests/test_migrations.py` (LATER);
`frontend/tests/unit-shift-handover-2640.spec.ts`, `frontend/tests/evidence-shift-handover-2640.spec.ts`.
Evidence: `docs/evidence/SHIFT-HANDOVER-2640/`.

## 6. Tests and checks (PC, fakes only; no runner, no device)

PC 2026-12-13, after the review round (M1-L12) and the owner's default-off decision; venv Python 3.12, Node 24, heavy runs through the
shared PC limiter:

- Backend `tests/test_shift_handover_2640.py` alone: **53 passed** (every review item: M1 scoped holder and per-reader pending, M2 audit
  once per user and window / handover, L4 first minute, L5 every item handed on or closed, L7 start choices / clamped / too short, L8 nine
  cleaning cases, L10 past wording, L12 read-connection summary and the 60 s gap). With 18 neighbouring files (migrations, RBAC matrix, `/me`,
  step-up gates, wire routers and route coverage, routers table, English errors, error envelope, audited refusals, query plans, router
  helpers, GET routes on the read connection, CR-SHIFT114): **1606 tests: 1604 passed, 1 skipped, 1 failed** -
  `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final`, expected on this branch alone (0236 without the
  train's 0234/0235); contiguous on `release/2640-all`.
- Default off (owner 13.12): `test_the_part_ships_off_in_the_registry_the_migrations_and_a_fresh_installation` with the settings-store
  neighbours (`test_setting_value_parity`, `test_setting_callers_2440`, `test_secfix_restore_validate_2520`, `test_docs_settings_2550`) and
  CR-SHIFT114 (`test_shift114`): **103 passed**.
- Frontend unit `tests/unit-shift-handover-2640.spec.ts`: **14 passed**.
- Evidence `tests/evidence-shift-handover-2640.spec.ts` (desktop + phone, 2 workers, its own preview port): **35 passed, 1 skipped** (the
  1366x768 check is desktop only). 35 shots in `docs/evidence/SHIFT-HANDOVER-2640/`, new: `scoped`, `just-begun`, `end-shift-worst`,
  `history-worst-notes`, `history-worst-items`, `settings-off`. The no-scroll check (the document, the main area, the screen and the open
  sheet's body; the failure names the place) runs in 11 of the 18 tests: every ready, scoped, first-minute, acknowledge, end-of-shift and
  history state, worst cases included. The first pass found the worst case 23 px over on the phone (the card under the sheet) and the
  end-of-shift sheet 8 px over: fixed (phone card: four lines of notes, tighter padding; phone sheet: tighter form gap, 5rem notes field).
- tsc (app) 0 errors; tsc of the two shift specs (narrow config) 0 errors in them; vite build OK; eslint on the changed files 0 errors; unused exports: nothing outside the baseline; design ratchet,
  i18n missing keys, lazy tags: no count above the baseline; impeccable detector on the five changed views: 0 findings. Backend: ruff clean,
  `gen_wire_types --check` OK, wire ratchet 894 = baseline, request strict 144 holds, error contract 0 legacy 422, backend i18n errors 0
  without English, API inventory regenerated (2010 routes).
- The reviewer's proof tests P6/P7 post `from`: by design they now get 422 (the body carries `start`; review L7); not run.
- Full suite, runner gate, lab: NOT_RUN (no runner, no devices by the brief).

## 6a. Review round (Fable: 0 critical, 0 high, 3 medium, 9 low) - all fixed on this branch

Lead decisions applied as given (migration 0236 unchanged):

| item | fix | tests |
|---|---|---|
| M1 free text not scoped; one reader cleared the dot for all | history, one handover, end of shift and acknowledge need `reports.shift` at the installation (audited 403 otherwise); `/current` answers a floor-bound holder `access: scoped` with the periods only (no `latest`, no carried items, no `previous_id`); the screen shows one quiet line in place of the card and hides the handover actions; pending is per reader; the card lists every reader with the time | backend `test_a_holder_bound_to_floors_gets_the_periods_never_the_free_text`, the per-reader part of `test_write_pending_acknowledge_once_and_never_the_author`; unit periods; evidence "review M1" and the acknowledge test |
| M2 an audit row every minute | the screen polls only `/current`; the summary is read again only when the period's window changes or the reader acts (period, retry, send, acknowledge); `reports.shift.read` once per user and window in 12 h; `shift.handover.view` once per user and handover | backend `test_a_summary_read_is_audited_once_per_user_and_window`, `test_reading_a_handovers_free_text_is_audited_once_per_user_and_handover`; unit window keys; evidence "review M2" (fake clock, 3 polls, no summary re-read) |
| M3 scrolling inside the sheets | the end-of-shift sheet: one list of open items, 5 rows a page, rows at most two lines, notes field of fixed height; the history's detail: pages (notes first with "continued" pages, then items; closed count and readers on the last page) with a CSS clamp as the safety net; the overflow check covers the sheet bodies | unit `review M3` (text, item and detail pages); evidence worst case (2,000-character notes, 10 items of 200 characters carried in and handed on) on desktop and phone: end-of-shift sheet both row pages, every detail page |
| L4 first minute | the current shift starts at the latest handover even in its first minute; the screen shows "just begun" and reads the summary when the minute is over | backend draft test; unit `review L4`; evidence "review L4" |
| L5 a carried item could vanish | 422 `fields: ["items"]` unless every previous item is in `items` or `closed` | backend `test_every_previous_item_is_handed_on_or_closed` |
| L6 stale state after acknowledging | `load()` after the acknowledgement | evidence acknowledge test (a new `/current` read) |
| L7 client clock picked `from` | the body carries `start` (`since_last` / `8h` / `12h` / `24h`); the server computes the instant; since-last older than 72 h = the 72-hour window (`source: clamped`), shown in the form | backend start-choice, clamped and too-short tests; unit start choices; evidence POST body |
| L8 bidi and separators survived | the cleaning list above (bidi controls and isolates, line and paragraph separators, C1, invisible format characters; ZWJ/ZWNJ kept) | backend `test_bidi_controls_separators_and_invisibles` (9 cases) |
| L9 settings save started the poll without the right | `startShift(enabled, canNav('reports.shift'))` | evidence "review L9" (no `/pending` read after the save) |
| L10 past windows said "now" | `window.ends_now`; past sentences (`shift_text.PAST`, `PAST_EN`) and past figure labels (`p.<section>.<key>`) in Hebrew and English | backend `test_a_past_window_speaks_of_the_end_of_the_shift_not_now`, `test_every_past_sentence_has_its_english_and_never_says_now`; unit `review L10`; evidence L10 (Hebrew and English) |
| L11 the note did not match | sections 2 and 5 rewritten (five routes 404 while off, `/pending` `{enabled: false}`, settings exempt, the `GET /reports/shift` changes) | - |
| L12 summary inside the write gate; no gap | the audit row's counts are computed on the read connection, then a short write transaction (`db.write_aside`) holds the checks, the insert and the audit row; 409 `shift_handover_too_soon` inside 60 s for the same author | backend `test_the_summary_for_the_audit_row_is_computed_before_the_write_gate`, `test_one_author_writes_at_most_one_handover_a_minute` |

## 6b. State at 13.12 17:35 (the PC goes offline for a few hours)

- **Done:** every review item (M1-M3, L4-L12) and the owner's default-off decision, committed and pushed on `pilot/SHIFT-HANDOVER-2640`
  (backend 323d523a4, frontend 5087f393a, phone fit b2247a9c4, tests / evidence / docs / registry 4303f4938); results in section 6.
- **Left:** nothing on this branch. The narrow type check of the two spec files ran at 17:19 after their last edit: 0 errors in them (the
  12 it reports sit in 7 unrelated app files - the narrow config's missing globals such as `__ARX_BUILD__` and `import.meta.glob`). Next is
  the lead's merge into the 2.64 train, where `contracts/API_INVENTORY.md` is regenerated and migration contiguity holds.
- **Next command:** none for this row; at the train, `python scripts/api_inventory.py` after the merge, then the train's gate.

## 6c. Release gate 2640r1: the end-of-shift sheet on a 1024 x 768 tablet (branch fix/2640r1-SHIFT)

The gate (`gate-2640r1` at 99ce57a1d) failed two tablet-only tests, each again when run alone: the end-of-shift sheet's body overflowed
11 px (the ordinary case, evidence spec line 309) and 109 px (the worst case, line 355). Cause: at a window height of 768 px the centred
sheet is capped at 86vh = 660 px - less than a phone's bottom sheet - while the tablet took the roomy desktop layout (a 1440 x 900 desktop
fitted with 0 px to spare; a 1366 x 768 laptop would have failed the same way).

Fix, a density step by window height (the product already steps by `max-height` elsewhere): below 60em (960 px) of height, as on a phone -
no "start of the shift" label (the "since ... until now" line stays), a tighter form, a 5rem notes field, tighter rows (still five
two-line rows a page); the notes counter moved onto the label's row everywhere. Measured worst case after the fix: the sheet's body needs
511 px of 538 (tablet and 1440 x 900), 521 px on the phone. Evidence spec on tablet + desktop + phone (one build, 2 workers):
**52 passed, 2 skipped** (the 1366 x 768 check is desktop only); tablet shots added. Assertions unchanged.

## 7. Not built (later slices)

- **Automatic delivery** of the summary at the end of every shift or every morning to chosen recipients (the idea card's third part;
  CR-SHIFT114 slice 3). It needs a per-recipient rendering (each recipient's own rights) and the delivery channels; a lead decision on
  scope. Today the operator copies the text by hand.
- A push / notification when a new handover is written (today: the tab's dot, polled every minute).
- A shift roster (who is on which shift); a handover is written by whoever ends a shift.

## 8. Decisions for the lead

1. Default of the switch: **OFF** - decided by the owner 13.12 (an administrator turns it on in the settings page). Held by
   `test_the_part_ships_off_in_the_registry_the_migrations_and_a_fresh_installation`; the evidence shows the settings page off
   (`settings-off`), then turned on and saved (`settings`); every screen shot of the part is taken with the part on.
2. The summary of a handed-over shift is the reader's own, never a stored snapshot (section 3).
3. The tab lives in ביטחון › חי (after "תצוגות שמורות"); the settings under הגדרות › אבטחה, beside "מצב אירוע חי".
4. Migration number 0236: confirmed in the 2.64 train (section 4).
