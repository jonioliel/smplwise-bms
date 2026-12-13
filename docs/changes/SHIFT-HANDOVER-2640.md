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
- **The period**: "the previous shift" (the window the latest handover covered), "the current shift" (since the latest handover, else the
  default shift length back) or "24 hours"; a handover from the history can be shown too. The screen opens on the previous shift while
  its handover waits for this reader, else on the current shift.
- **Copy summary** copies the server's plain text (the reader's language) - for a WhatsApp group or an e-mail, by hand.
- **The handover card** (the latest handover): who handed over and when, waiting / read, the notes, the open items handed on, how many of
  the previous shift's items were closed, who read it. **"קראתי"** acknowledges it (never the author; a second press changes nothing). While
  it waits for this reader the card is a warm field, the tab carries an orange dot and on a narrow screen the handover pane opens first.
- **"סיום משמרת"** (the page's primary action): when the shift began (since the previous handover, or 8 / 12 / 24 hours back), notes for the
  next shift (up to 2000 characters), the previous shift's open items each marked done or carried on, new open items (up to 10 open items of
  200 characters). One press sends it.
- **History**: every handover, newest first, 6 a page; a row opens it whole, with "show summary" for that shift while its rows are still kept.

**Settings › Security › סיכום ומסירת משמרת** (`#/system/security/shift`, `system.configure`): the switch (the existing CR-SHIFT114 switch
`reports.shift.enabled`, **OFF by default** - unchanged), the default shift length (8 / **12** / 24 hours; used when there is no recent
handover) and how long the history is kept (**365** days, 30-1095).

Wide screens (1200 px and up) show the handover card and the tiles side by side; narrower ones switch between them with a two-key control.
English (LTR) follows the user's interface language: the server writes the summary's titles, sentences and labels in the reader's language.

## 2. API (all under `/api/v1`, wire-modelled, strict request bodies)

Every route except the settings answers the uniform **404** while the switch is off, before any permission check (the summary's own rule);
then `reports.shift` at any scope is required, refused with the audited 403.

| route | right | notes |
|---|---|---|
| `GET /shift-handovers/pending` | `reports.shift` | navigation only (the tab's dot): `{enabled, pending, latest_id}`; answers `enabled: false` while off |
| `GET /shift-handovers/current` | `reports.shift` | the latest handover (null before the first), `pending` for this reader, the draft of the next one (`from`, `source`, carried items, `previous_id`), `zone` |
| `GET /shift-handovers?page=&size=` | `reports.shift` | history, newest first, at most 20 a page |
| `GET /shift-handovers/{id}` | `reports.shift` | one handover |
| `POST /shift-handovers` | `reports.shift` | end the shift: `{from, notes, items, closed, previous_id}`; the end is the server's now; audited `shift.handover.create` |
| `POST /shift-handovers/{id}/read` | `reports.shift` | acknowledge; 409 `shift_handover_own` for the author; audited `shift.handover.read` the first time |
| `GET /shift-handovers/settings` | `system.configure` (installation) | values and ranges |
| `PUT /shift-handovers/settings` | `system.configure` (installation) | partial; audited `shift.handover.settings` (the keys changed only) |
| `GET /reports/shift` (existing) | `reports.shift` | now wire-modelled (`wire/shift_summary.py`) and written in the reader's language (`ui.lang`, Hebrew without one); `lang` in the answer |

`/me` `modules.shift` (bool): the switch, for the shell (the tab is hidden while off, and never in the static demo).

Write rules (`services/shift_handover.py`, the server checks every one):
- `from` is an ISO instant with a zone; the window `[from, now)` is 1 minute to 72 hours (the summary's own limits), else 422 `fields: ["from"]`.
- `previous_id` must name the handover that is the latest now (null before the first), else **409 `shift_handover_moved`** - two operators
  ending a shift at once never carry items from the wrong handover; the form takes the new draft and keeps what was typed.
- `closed` must be items the previous handover handed on (else 422 `fields: ["closed"]`); a closed item is not handed on again.
- Text hygiene: CR LF -> LF, control characters dropped, NFC; items one line each, duplicates dropped.
- A handover is a record: never edited, never deleted by a person; rows older than `keep_days` are deleted (with their reads) when a new one
  is written.
- **Pending** (the dot): the latest handover, written by someone else, read by nobody yet, at most 72 hours old.

Audit rows hold ids and counts only - never the notes or an item's text: `shift.handover.create` details `{minutes, notes_chars, items,
closed, sections: {section key: the author's attention count}}`; `shift.handover.read` `{late}` (true when it was no longer the latest).

## 3. Privacy decision (for the lead to confirm)

The summary counts of a handed-over shift are **never stored with the handover**. Every reader asks `GET /reports/shift` for that window
and sees the counts their own rights allow (CR-SHIFT114 section 8: a count never shows a row the reader may not see). Consequences: an
incoming operator with fewer rights than the author sees fewer sections; once the window's rows are pruned (the notifications' retention,
30 days by default) the summary of that shift is no longer shown (`summary_available: false`; the screen does not offer it). The author's
own counts at writing time are kept only in the audit row (numbers per section, no text).

## 4. Storage - migration 0236 (PROVISIONAL number)

`smplwise/migrations/0236_shift_handovers.sql`: two new tables, `shift_handovers` (one row per handover) and `shift_handover_reads` (one row
per reader), and one index. Additive; every statement is `IF NOT EXISTS`.

**Number:** the 2.64 train (`release/2640-all`, local) already holds `0234_recording_proof.sql` and `0235_equipment_register.sql`
(SITE-HANDOVER-2640, renumbered there); this row takes **0236**. If another row lands on 0236 first, the train renumbers this file (content
unchanged; add the final number to `db.GUARDED_MIGRATIONS` only if another branch's database may have recorded it for something else).
`tests/test_migrations.py` takes the train's `LATER` form (the real migrations after 0233), identical to RECORDING-PROOF-2640's lines, so the
merge is clean.

Rollback: older code never reads the tables (leave them; drop both to forget the history). `scripts/migration_downgrade_check.py --from 2d186436f`: PASS.

Train merge (read-only `git merge-tree` against local `release/2640-all` fb56f8849): the only conflict is the generated `contracts/API_INVENTORY.md`
(route-count line) - regenerate it at the train. `routers/__init__.py` mounts `shift_handover` before `shift_summary` so it merges cleanly beside
SITE-HANDOVER-2640's `site_handover`.

## 5. Files

Backend: `services/shift_handover.py`, `routers/shift_handover.py` (mounted after `shift_summary`), `wire/shift_handover.py`,
`wire/shift_summary.py`; `services/shift_summary.py` (incidents section, `lang`), `services/shift_text.py` (incidents sentences, English
column), `routers/shift_summary.py` (models, reader's language), `routers/me.py` + `wire/me.py` (`modules.shift`), `error_text_en.json` (3
messages), `scripts/gen_wire_types.py` (two families), `contracts/API_INVENTORY.md` (regenerated).
Frontend: `screens/live-shift.ts`, `shift/{store,settings-form,end-shift-sheet,history-sheet,handover-view}.ts`,
`api/shift-handover.ts`, `api/shift-handover-logic.ts` (pure rules), `i18n/shift-handover.ts` (+ English pack), `shell/nav.ts` (tab, dot,
permissions, settings tab), `shell/sw-app.ts` (route, poll start), `shell/lazy-screens.ts`, `screens/system-security.ts`, generated types
`wire-shift-handover.ts`, `wire-shift-summary.ts`, `wire-me.ts`.
Tests: `tests/test_shift_handover_2640.py`, `tests/test_tickets_naming.py` (`modules.shift`), `tests/test_migrations.py` (LATER);
`frontend/tests/unit-shift-handover-2640.spec.ts`, `frontend/tests/evidence-shift-handover-2640.spec.ts`.
Evidence: `docs/evidence/SHIFT-HANDOVER-2640/`.

## 6. Tests and checks (PC, fakes only; no runner, no device)

PC 2026-12-13, venv Python 3.12, Node 24, heavy runs through the shared limiter:

- Backend `tests/test_shift_handover_2640.py` **35 passed** (switch off 404 on every route, audited 403 without `reports.shift`,
  floor-scoped operator allowed, settings `system.configure` + 422 cases, write / pending / acknowledge flow, own 409, moved 409,
  closed-item 422, bad input and bad window 422, text hygiene, paging, 72 h pending, `summary_available`, prune, `/me` modules.shift,
  migration idempotent, incidents section by floor, English summary). With the neighbours (18 files): **824 tests: 822 passed, 1 skipped,
  1 failed** - `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final`, expected on this branch alone (0236 without
  the train's 0234/0235); contiguous on `release/2640-all`. Re-run after the mount move: shift handover + routers table 45 passed.
- Frontend unit `tests/unit-shift-handover-2640.spec.ts` **11 passed**.
- Evidence `tests/evidence-shift-handover-2640.spec.ts` (desktop + mobile, 2 workers): **19 passed, 1 skipped** (the 1366x768 check is
  desktop only); 23 shots in `docs/evidence/SHIFT-HANDOVER-2640/` (ready RTL desktop / phone summary and handover panes, 1366, English LTR,
  acknowledged, end-shift sheet, history, empty, loading, error, summary error, settings); no page scroll asserted on every project.
- tsc app 0 errors; tsc tests 1 error in the evidence spec's fixture type (fixed); eslint on the changed files 0 errors; vite build OK;
  bundle budget OK; unused exports 7 new (fixed: two dead functions removed, local types no longer exported); design ratchet, i18n ratchet
  (no new gap), lazy tags, gen_wire_types --check, wire ratchet (897 -> 894, locked in), request strict, error contract, backend i18n errors
  (0 without English), migration downgrade check (PASS), impeccable detector (0 findings) all green.
- After the first evidence pass, review fixes landed (user-written text `dir="auto"` for an English interface, the "read by" sentence
  addresses the reader, a shorter notes field on phones, the mock's quiet rule, unused exports). Their second pass (tsc, narrow spec tsc,
  eslint, unused exports, unit, build, evidence) was still queued in the PC limiter at hand-off: **NOT_RUN** at the pushed commit; the shots
  are from the first pass.
- Full suite, runner gate, lab: NOT_RUN (no runner, no devices by the brief).

## 7. Not built (later slices)

- **Automatic delivery** of the summary at the end of every shift or every morning to chosen recipients (the idea card's third part;
  CR-SHIFT114 slice 3). It needs a per-recipient rendering (each recipient's own rights) and the delivery channels; a lead decision on
  scope. Today the operator copies the text by hand.
- A push / notification when a new handover is written (today: the tab's dot, polled every minute).
- A shift roster (who is on which shift); a handover is written by whoever ends a shift.

## 8. Decisions for the lead

1. Default of the switch: kept **OFF** (CR-SHIFT114's default; an administrator turns it on in the settings page). Alternative: on by default
   in 2.64.
2. The summary of a handed-over shift is the reader's own, never a stored snapshot (section 3).
3. The tab lives in ביטחון › חי (after "תצוגות שמורות"); the settings under הגדרות › אבטחה, beside "מצב אירוע חי".
4. Migration number 0236 provisional (section 4).
