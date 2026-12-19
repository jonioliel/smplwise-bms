# TENANTS-GATE-PAIR-HOLD-ALERT-2750 - repeated pairing holds of one resident card raise an orange health warning

Branch `pilot/TENANTS-GATE-PAIR-HOLD-ALERT-2750` (worktree `C:\cloude\wt-pairhold`), cut from `origin/release/2730-all` (`935d17395`).
Row registered as BACKLOG in `18d6f8662` (`origin/pilot/TRAIN-2740-REGISTRY`). Source: what was left of M-3 of the internal review of
2.73's public surface - TENANTS-GATE-PAIR-RESUME-2730 open point 4, option (a). Backend, health texts, two settings with their screen
texts, one activity word; no migration, no new route, no device or site contact. `management/*.json` is not edited (section 7).

## State and next step

**State: implemented and pushed; not merged.** Tests were written first and run red (section 4). Section 4 lists what ran, on which
machine (the red run on the PC, the green run on the test server), and what did not.

Next step: the lead merges the branch into the 2.75 train (or whichever train takes it). It touches files that other 2.73 rows touched
too (`gate_devices.py`, `gate_pairing.py`, `health_report.py`, `health_report_text.py`, `settings_doc.py` and the two tenants screen
catalogues); every change is an addition beside the existing lines except `number_state`, whose body moved into `_hold_times`
(section 2.1). The branch entry check and the train's full gate are NOT_RUN here.

## 1. The problem

Anyone who holds a building link and a resident's number can put the number's new pairings on hold: three starts in an hour cap it for
an hour, six in a day for a day, three failed attempts pause it for a day. Since TENANTS-GATE-PAIR-RESUME-2730 the resident card shows
the hold and the management lifts it ("resume pairing"), but nothing told anyone that one card is held again and again - after every
resume the same person can hold it again, and the resident simply cannot pair a new phone.

## 2. Change

### 2.1 An entry into the hold is recorded once, after the answer

- `services/tenants/gate_devices.py`
  - `_hold_times(created, dead, now)`: the caps and the pause from the attempts' start times and the dead attempts' end times - the
    body of `number_state`, moved unchanged; `number_state` calls it and answers exactly what it answered before.
  - `hold_entered(conn, attempt_id, event)`: whether this event - the start of the attempt (`start`) or its death (`dead`) - put the
    number's new pairings on hold: held right after it as the card shows a hold (`held_until`: the end past the two-minute grace), and
    not held right before it. The number's events (every start and every death of its attempts the management did not lift) are put in
    one order - their time, a death after a start of the same second, then the attempt's row number - and the hold is computed at the
    event's time from the events up to it and from those before it. Holds grow only by events (time ends them; a resume lifts the
    attempts, so they no longer count), so every entry is the entry of one event, and a hold that grows - the hour's cap becoming the
    day's, the pause on top of a cap - is one hold. Known limit: the attempts' own 24-hour retention can shorten a pause whose dead
    attempts are spread over most of a day (existing behaviour of `number_state`, unchanged); an entry is still counted once.
    Answer: `{"kind": "pause" | "cap", "since", "until"}` (UTC ISO).
  - `record_hold(conn, attempt_id, event)`: on an entry, one `pair.held` row on every live card of the number (all buildings - the caps
    are per number), the system as the actor. A card that already has a `pair.held` newer than its last `pair.resumed` for a hold that
    began within the grace (two minutes) of this one gets none: two events of one hold read out of order by the dispatcher, or one event
    read twice. Two real entries without a resume between them are further apart (the first hold lasted past the grace).
  - `repeated_holds(conn, now, times, hours)`: the live cards with at least `times` `pair.held` rows in the last `hours` hours (the
    activity log's time) whose latest is newer than the card's latest `pair.resumed` (row ids, which only grow): how many, and the first
    20 by building name and unit label (card, building and unit ids and names, the count) - never a number.
- `services/tenants/gate_pairing.py`: the dispatcher calls `_record_hold` after every start job (a decoy's too: a decoy of a number on a
  card in another building, or inside a cap, counts in the caps) and after every `Ended` job. `_record_hold` reads the attempt's number
  and its cards in a read connection and returns at once for a number on no card; otherwise one write transaction runs `record_hold`.
  Best effort, like the send outcome: a failure is logged without anything about the number. **The start itself is unchanged** - no new
  statement in the request (T1); the old `_do` body moved to `_send`.
- `services/tenants/activity.py`: the action `pair.held` (audited, like every `pair.` row). Its detail is content-free: `kind`,
  `since`, `until`.
- `services/tenants/file.py` and `frontend/src/tenants/file-words.ts` (+ the English catalogue `i18n/lang/en/i18n/msg/tenants-file.ts`):
  the activity word "הצימוד הושהה" / "Pairing paused" in the resident file, the export and the screen.

### 2.2 The health line

- `services/health_report.py` `tenants_pair_holds_check(conn, now=None)`: only while Tenant Relations is on, and only when a card is
  due. Status `warn` (orange), a report check - never a `summary` item, so never the top banner (owner rule 10.12). The text names each
  card as "<building> · יחידה <unit> (<n> פעמים)" / "<building> · unit <unit> (<n> times)", five at most and "and N more"; the meta has
  `cards` (how many), `times`, `hours` and `items` (up to 20: card, building and unit ids and the count). Not in the support window's
  checks (`support_technical.CHECKS`) nor in the fleet report's named checks; the module health page shows it under "core", like the other
  tenants lines. `/health/report` is `system.configure` at the installation.
- `services/health_report_text.py`: the label, the sentence, the card item and "and N more", Hebrew and English (the counted words go
  through the count forms, so a count of one does not keep a plural - `tests/test_count_forms_2660.py`).
- It clears when the pairing is resumed on the card after the latest hold, or when the holds leave the window. Nothing is sent to the
  resident; the card's existing "paused until" row and "resume pairing" key (TENANTS-GATE-PAIR-RESUME-2730) are the management's action.

### 2.3 Two system settings

- `services/tenants/settings_doc.py`: `pairing.hold_alert_times` (3, 2-20) and `pairing.hold_alert_hours` (24, 1-168), `sys`
  (system.configure; a management that could raise them would quiet its own warning), not per building. The settings page shows them in
  the pairing group with their texts (`frontend/src/i18n/tenants-screens.ts` and its English pack: label, unit, explanation).
- `docs/security/TENANTS_RESIDENT_GATE.md`: T14 (the repeated-hold line), section 10 (the `pair.held` row, audited), section 13 (the
  test file).

## 3. What does not change

- The caps, the pause, the grace, the card's hold row, the resume route and the join code through the hold.
- The start's and the verify's database work in the request (T1, L2): the hold is found after the answer.
- No migration: the rows are activity rows (append-only, the module's retention, the person's erasure and copy as before).

## 4. Tests

New: `smplwise_vms/backend/tests/test_tenants_gate_pair_hold_alert_2750.py` (15 tests) and
`frontend/tests/unit-tenants-pair-hold-alert-2750.spec.ts` (2 tests, Node). Both written first, in their own commit (`776a396f4`), and
run red against the unchanged code from a copy of that commit (`git archive`, so the code commit could be written meanwhile).

- The red run ran on the PC, through the PC-wide heavy-job queue (`run_heavy.sh`), with Python 3.12 of the repository's venv and Node 24.
- The green run ran on the test server, in a detached worktree of `77e2454f2`, through the server's job queue (`~/work/slotb.sh`), with
  the server's Python 3.12 venv and Node, Playwright with 4 workers. The lead opened the server for heavy row tests on 20.12 while no
  gate runs; no gate ran meanwhile. The PC queue was 16 jobs long, so the queued PC job was withdrawn before it started.

| Lane | Machine | Commit | Result |
|---|---|---|---|
| Backend, the new file (red) | PC | `776a396f4` (copy) | 15 collected: 14 failed, 1 passed (the one-minute cap is not a hold - true before the change too) |
| Frontend unit, the new spec (red) | PC | `776a396f4` (copy) | 2 failed (the two settings texts are missing; the activity word `pair.held` is missing) |
| `ruff check`, the changed Python files and the new test | PC | `77e2454f2` | All checks passed |
| `eslint`, the five changed TypeScript files | test server | `77e2454f2` | exit 0, 0 errors (1 warning: the spec file is outside the lint's file pattern) |
| `tsc --noEmit` of the app, and `-p tsconfig.tests.json` | test server | `77e2454f2` | exit 0 and exit 0 |
| Frontend unit: the new spec + `unit-tenants-core-2690`, `unit-tenants-file-2690`, `unit-i18n-en-ratchet-2490`, `unit-count-forms-2660` (4 workers) | test server | `77e2454f2` | 29 passed |
| Backend: the new file + `test_tenants_gate_pair_resume_2730`, `test_gate_public_harden_2730`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_answers_a_2690`, `test_tenants_core_2690`, `test_tenants_file_2690`, `test_health_report`, `test_health_public_lines_2730`, `test_module_health_2610`, `test_count_forms_2660`, `test_i18n_backend_2490`, `test_singletons_registered` | test server | `77e2454f2` | 408 passed, 0 failed (9 min) |

NOT_RUN:

- The branch entry check and the train's full gate.
- The whole backend suite and the whole frontend unit, evidence, layout and pixel lanes (the row's files and their neighbours only).
- Evidence screenshots: no layout changed. The settings page draws the two new rows with its existing generic row (label, number field,
  unit, explanation), and the health page draws the line with its existing check row; the resident file shows the new word in its
  existing activity list. If the lead wants pictures, on the runner in a worktree of this branch:
  `~/work/slotb.sh bash -c 'cd frontend && npx vite build && npx playwright test tests/evidence-tenants-settings-answers-a-2690.spec.ts --workers=2'`
  (that spec mocks its own schema, so it shows the page as before; the new rows appear only against the real server).
- `vite build` (only text tables changed; `tsc` of the app and of the tests ran).
- A real phone, WhatsApp account or site.

## 5. Open points (built with the recommendation)

1. **When the warning clears.** Built: (a) when the pairing is resumed on the card after the latest hold, or when the holds leave the
   window - the two conditions of the row; a hold that ended by itself does not clear it (the pattern stays visible until the window
   passes). (b) also when the hold ends by itself.
2. **What counts after a resume.** Built: (a) the holds before a resume still count toward the threshold (a resume clears the line, and
   the next hold brings it back) - without that, three holds in a day would need a day with no resume, and the attack the row is about
   (hold, resume, hold again) would never show. (b) a resume starts the count again.
3. **Who sets the threshold.** Built: (a) system keys (the line is the system administrator's). (b) management keys.
4. **A number on cards in two buildings.** Built: (a) both cards get the row and the line names both (the caps are per number, and one
   resume lifts the number for both). (b) only the cards in the building of the link that was used.
5. **The settings range.** Built: 2-20 holds, 1-168 hours, no "off" (an orange report line is quiet by design). Alternative: 0 = off.

## 6. Migration and rollback

No migration. Rollback: revert the branch's commits. `pair.held` rows already written stay in the activity log (append-only) and read
as the raw word "pair.held" in an older interface; the two settings keys are kept as stored and ignored by an older version.

## 7. Registry lines (for the lead; `management/*.json` is not edited here)

Task row (status REVIEW; replaces the BACKLOG row registered in `18d6f8662`):

```json
{"id": "TENANTS-GATE-PAIR-HOLD-ALERT-2750", "title": "Tenant Relations: repeated pairing holds on one card raise a health warning for the manager", "epic": "TENANTS", "phase": "V2", "dependencies": ["TENANTS-GATE-PAIR-RESUME-2730", "HEALTH-PUBLIC-LINES-2730"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false, "acceptance": ["When a resident card enters the pairing hold a configurable number of times in a window (default: three in 24 hours), the management health shows an orange warning naming the building and the unit (never the phone number), cleared when the hold is resumed or the window passes; no permanent banner; no message to the resident; red first."], "requirement_ids": ["R-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1"], "test_ids": ["AT-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1"], "status": "REVIEW", "blocker": null, "priority": "P3", "model_policy": {"implementation": "balanced", "review": "balanced", "effort": "medium", "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."}, "deliverables": ["Branch pilot/TENANTS-GATE-PAIR-HOLD-ALERT-2750, tests first, change note docs/changes/TENANTS-GATE-PAIR-HOLD-ALERT-2750.md"], "evidence": ["2026-12-20: red on the PC (backend 14 failed, 1 passed; unit 2 failed); green on the test server at 77e2454f2 (backend 408 passed in the row's files and neighbours; unit 29 passed; eslint and both tsc exit 0); entry check and full gate NOT_RUN."], "owner": null, "commit": "77e2454f2", "actual_cost_usd": null}
```

Test catalogue row (replaces the NOT_RUN row registered in `18d6f8662`):

```json
{"id": "AT-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1", "requirement_ids": ["R-TENANTS-GATE-PAIR-HOLD-ALERT-2750-1"], "task_ids": ["TENANTS-GATE-PAIR-HOLD-ALERT-2750"], "title": "Tenant Relations: repeated pairing holds on one card raise a health warning for the manager", "kind": "unit/integration", "preconditions": ["Build tied to a recorded commit", "Fakes and fixtures only; no live device, phone number or WhatsApp account"], "procedure": ["Run the tests or checks named in the change record against the commit recorded here.", "Test files: smplwise_vms/backend/tests/test_tenants_gate_pair_hold_alert_2750.py; frontend/tests/unit-tenants-pair-hold-alert-2750.spec.ts."], "expected": "Every entry of a card into a shown pairing hold (a cap that lasts past the grace, or the pause after failed attempts) writes one content-free, audited pair.held row on each live card of the number, once per hold; when a card has at least the set number of such rows in the set window (default three in 24 hours) and the latest is newer than its last resume, the health report has one orange line naming the building and the unit with the count, never the phone number or the name, and nothing reaches the banner or the resident; a resume clears the line and the next hold brings it back; the line clears when the window passes; both settings are system keys with their screen texts; the start does the same database work for every number."}
```
