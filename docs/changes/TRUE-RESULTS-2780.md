# TRUE-RESULTS-2780 - every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing (version 2.78)

| | |
|---|---|
| Branch | `pilot/TRUE-RESULTS-2780`, from `pilot/TRAIN-2770` (`41c165cc5`) |
| Source | the lead's row of 22.12; `SCREEN-FIXES-2780.md` section 1 "Looked at and not changed" (its question 2, a); two findings on the residents' page |
| Priority | P3, frontend only: no server change, no migration |
| Commits | red `8a6056640` (tests only); green `b39b7cd57`, then `b94cda127` (the drawer reads the state; whole answers in the cases) `851b2af26` with `f8ac81b41` (the entry's weight) and `1e5b91438` (the row's width in a person's drawer); `release/2770-all` (`97669d080`) is merged in |

## 1. A result is announced only with the state that proves it

The rule of `SCREEN-FIXES-2780` (`frontend/src/components/read-back.ts`, `ReadBack`) now holds in the screens that were left out of it. The
result is said after the state it stands on was read. When the read gets no answer, a row says "Sent, but the state is not confirmed", with
the reason and the key "Try again"; when the server still answers the state of before, the row says that. The key reads. The action itself is
sent once, whatever happens after it.

| Screen | File | Said only when |
|---|---|---|
| Remote access on / off | `screens/system-access.ts` | the directory shows the person so |
| A camera's name | `screens/system-devices.ts` | the list shows the name |
| Notices: publish, a board (turn on, name, switch), the module's switch | `screens/system-notices.ts` | the boards (and the notices) were read; a board shows the name and the switch |
| Emergency opening settings | `screens/system-emergency-open.ts` | every changed setting reads as asked |
| Home platform users: create, activate, deactivate, delete | `screens/system-ha-users.ts` | the list shows the user so (or no longer has it) |
| Scenarios: save, on / off, delete | `screens/scenarios-panel.ts` | the list shows it so |
| Automations: turn on in the drawer | `screens/automation-drawer.ts` | the automation reads as on |
| Automations: saved, copied, deleted, restored, one or many | `screens/devices-automations.ts` | the list was read (deleted: it no longer has them) |
| Tickets: the owner | `tickets/ticket-detail.ts` | the ticket reads with the new owner |
| Expenses: the claim mode | `tickets/costs-tab.ts` | the costs read with the new mode |
| Diagnostics: the bridge was installed | `screens/system-diagnostics.ts` | the bridge's state reads as the installation answered |

**What is on the screen stays when a later read fails.** The boards, the scenarios and the home platform's users keep their list, and the
emergency card stays. A list of boards that was never read is an error with a key, and never "no boards yet".

**The row stands where the reader looks.** In an open drawer it is in the drawer; when it opens it comes into view by itself. On the control
screens (automations, scenarios) the list gives it its height, so the screen still does not scroll.

**In a person's drawer the row takes the whole width.** Beside the labels its words had 136 px on a computer and 49 px on a phone; the pictures
of this row found it. The row's tile keeps its shape in a narrow place (`sw-state-panel.ts`, this row only).

**What the server said by itself stays.** What a bulk delete or restore skipped, and why, is shown whatever the list says. A sentence that the
action's own answer proves (a new link, a count) is as it was.

**Small things that came with it.**

* What waits belongs to the ticket or the automation it was sent for; it is never announced on the next one (`ReadBack.forget()`).
* A new scenario whose page could not be read after the save keeps the id it got, so the next save updates it.
* Emergency settings typed while the state is not confirmed stay in their fields.

## 2. The check that finds a new place

`frontend/tests/unit-announce-after-read-2780.spec.ts` (the scanner: `tests/helpers/announce-scan.ts`) reads every class in `frontend/src` and
finds a method that sends something, reads the screen's data by a reader that keeps a failure to itself, and announces a result beside it.
A new place fails the check, with the line and what to write instead. The places of today are in `tests/announce-after-read-known.json`:

* `after`, 17 places: announced after a read that may have failed; each with the reason it may stay. Seven say `open`: they are listed in
  section 7.
* `before`, 103 places: announced from the action's own answer, and only then read. The list is frozen: a new one fails.

What it does not see is written at the top of the scanner: a read written out in the method itself, a reader of another class, and functions
outside a class.

## 3. The residents' page

**An inquiry is sent also from a browser that keeps nothing** (private browsing, storage that is blocked or full;
`resident/section-inquiries.ts`). An inquiry and a reply go through the page's outbox when the browser keeps it, as before. When it does not,
they go straight from their field: the field keeps the text until the gate has it, and one press sends one inquiry. If it could not be sent,
the page says "Sending did not work. Leave this page open and try again.", in the four languages, and the text
stays. The same text sent again carries the same request id, so an answer that was lost on the way does not make a second inquiry.

**The committee tab is drawn for whoever is here when its part arrives** (`resident/section-committee.ts`). The part is one for the page; when
it has loaded (or could not), the page drawn last is asked to draw.

The rules of `RESIDENT-SAME-PERSON-2780` stay as they are: the direct sending goes through the page's one door to the gate, its answer asks
`live(ctx)` first, and what it remembers (the item, the "on its way" flag) is in the reset for another person.

Weight (gzip, the page's entry; ceiling 45,056 B, unchanged), from a real build on the server: 44,672 B before, 45,028 B now (+356), 28 B are
left. The first build of this row was 45,090 B, over the ceiling: the words for "not sent" were made shorter in the four languages, and an
item in the outbox no longer carries a time nobody reads (an item saved by the version before is read as before). The next row that adds to
the entry has to make room first, or move a part of the page to a file that is loaded when it is needed.

## 4. Tests

All of it ran on the server, on 22.12, in parts of up to four workers each.

| What | Result |
|---|---|
| Red: the 48 cases of `unit-true-results-2780` on the code of 2.77 | 34 failed, 14 passed. Each of the 34 reaches the step that is tested and fails there: the row "Sent, but the state is not confirmed" is not there (in one, the error of a list that was never read). In the 25 of the table the action had been sent once by then. The 14 are the 13 cases "announced as before" and a card that was never read and stays absent. Six cases ran out of time beside other jobs and ran once more alone; the numbers are after that |
| Red: `unit-resident-same-person-2780` on the code of 2.77 | 13 of the 14 new cases failed; the last ("one person: drawn once, as before") and the 52 of 2.77 passed |
| Red: `unit-announce-after-read-2780` on the code of 2.77 | 1 failed: it lists the places this row changed |
| Green: `unit-true-results-2780` | 48 passed of 48 |
| Green: `unit-resident-same-person-2780` | 66 passed of 66 |
| Green: `unit-announce-after-read-2780`, `unit-read-back-2780`, `unit-no-native-dialogs` | 30 passed |
| Residents' page: `unit-resident-2690` (with the entry's ceiling, on the built page), `unit-resident-lang-2750`, `unit-tenants-inbox-2690` | 56 passed |
| Neighbours, part 1 (with the 48 cases above) | 436 passed |
| Neighbours, part 2 | 369 passed |
| Neighbours, part 3 | 434 passed, 6 skipped (they need `SW_SHOTS_DIR`) |
| Neighbours, part 4 | 356 passed |
| Residents' page in a browser: `resident`, `resident-inbox`, `resident-same-person` | 82 passed of 84 beside other jobs. The two that failed ("offline", "the other ways in") stopped at "Unable to capture screenshot", a message of the browser itself. Before the entry was made smaller all 84 passed. They ran again in three sizes: 3 of 6 beside other jobs, then 23 of 24 on this row and 22 of 24 on 2.77, side by side, always with the same message: it happens on the code of 2.77 too, and is not this row's |
| Residents' page in a browser: `resident-frame-redraw`, `resident-committee`, `resident-committee-redraw`, `resident-committee-items-picked`, `resident-committee-schedules`, `resident-lang` | 117 passed |
| Evidence `evidence-true-results-2780` (two screens, two languages, three sizes) and `evidence-read-back-2780` | 12 of 12, and 13 passed with 2 skipped. In its first run the drawer failed in all three sizes; that is the width in section 1 |
| `npm run build`, `npm run build:resident`, the bundle budget, unused exports | passed |
| `tsc` (sources, tests, scripts), `eslint` on the changed files | `tsc` 0 on all three; `eslint` 0 |
| `design_ratchet.py`, `lint_spec_waits.py`, `i18n_missing_keys.mjs`, the phone skip list | passed; no new missing key, no hard-coded Hebrew |

## 5. NOT_RUN

* The neighbours' evidence pictures of the changed screens are not complete; the gate of 2.78 runs them. Automations: 371 of 450 cases started
  before the time of the part ended, and five failed; these five passed when they ran again alone (10 of 10). Notices: 211 passed, 2 skipped. Settings: 72 passed, 90 skipped (not made for that size). Tickets: the
  part had not ended at the push (201 of 273 cases started); in its two runs four desktop cases failed, another pair each time (the deletion bar, the
  device tab, the create sheet, the one-row table). They were not run alone yet; none of them presses what this row changed. With a built page
  served on a free port and `SW_BASE_URL` set:
  `npx playwright test tests/evidence-automations-list.spec.ts tests/evidence-automations-builder.spec.ts tests/evidence-fix-automation2-2570.spec.ts tests/evidence-automation-ha2612-2590.spec.ts tests/evidence-noscroll-295.spec.ts tests/evidence-notices.spec.ts tests/evidence-board-mgmt-2381.spec.ts tests/evidence-tickets-3b.spec.ts tests/evidence-tickets-costs.spec.ts tests/evidence-tickets-drawer.spec.ts tests/evidence-groups-delegation.spec.ts tests/evidence-page-access-2770.spec.ts --workers=4`
* The full gate and the pixel comparison.
* A real phone in private browsing: the browser that keeps nothing is a storage that throws or forgets, in the tests.

## 6. Merge notes

* No other row of 2.78 that was on the server on 22.12 at 22:15 changes the residents' page: a dry merge of each of the seven branches leaves
  `frontend/src/resident` as it is here, so the entry's weight stays.
* A dry merge with every open branch of 2.78 on the server (15, on 22.12 at 23:30) has no conflict in the source or the tests. The new check was run over their sources on 22.12: no new place.
* A row whose merge brings a new place fails `unit-announce-after-read-2780`; its message says what to write.
* `npm run build` and `npm run build:resident` are needed at the train: `www`, `www-public` and `www-resident` are not committed here.

## 7. Found on the way, not changed

* Seven places of the check's list are `open`: the recorder form (`components/nvr-connection-form.ts` save and remove), the external access
  screen (`screens/access-external.ts` `readBack`) and the plan editor (`place`, `confirmDiff`, `createCustom`, `importLibrary`).
* `tickets/costs-tab.ts`: "decided" on a quote, its kinds and its mode is said from the action's own answer; the costs under it may be old.
* `screens/system-notices.ts` `setItems`: when the items of a board were saved and the second read fails, it says the reason of the read alone.
* `screens/system-access.ts` and `screens/system-ha-users.ts`: after a refusal the screen reads again, and the read clears the words of the
  refusal (read in the code; no test shows it).

## 8. Rollback

Revert the green commit. No data and no settings change.

## 9. Questions (built on the first option)

1. A place that says the result first, from the action's own answer, and then reads (103 today).
   a. (built) The list is frozen: a new place fails the check, the old ones stay.
   b. The check looks only at what is said after a failed read.
2. The seven `open` places of section 7.
   a. (recommended) A small row of its own, with the same `ReadBack`.
   b. Leave them: each shows the failure of the read somewhere else on its screen.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`:

```json
{
  "id": "TRUE-RESULTS-2780",
  "title": "Every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing",
  "epic": "UI",
  "phase": "V2",
  "dependencies": [
    "SCREEN-FIXES-2780",
    "RESIDENT-SAME-PERSON-2780"
  ],
  "chapters": [],
  "screens": [],
  "owner_role": "frontend",
  "requires_hardware": false,
  "acceptance": [
    "A result is announced only after the state it stands on was read, on every screen of the list; a read that failed or shows the state of before says so, with a key that only reads; a new place fails the check. A resident's inquiry is sent, or says it was not and keeps its text, also when the browser keeps nothing; the committee tab is drawn for whoever is here when its part arrives"
  ],
  "requirement_ids": [
    "R-TRUE-RESULTS-2780-1"
  ],
  "test_ids": [
    "AT-TRUE-RESULTS-2780-1"
  ],
  "status": "REVIEW",
  "blocker": null,
  "priority": "P3",
  "model_policy": {
    "implementation": "balanced",
    "review": "balanced",
    "effort": "medium",
    "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
  },
  "deliverables": [
    "docs/changes/TRUE-RESULTS-2780.md"
  ],
  "evidence": [
    "docs/changes/TRUE-RESULTS-2780.md",
    "docs/design/evidence/TRUE-RESULTS-2780/"
  ]
}
```

`management/requirements.json`:

```json
{
  "id": "R-TRUE-RESULTS-2780-1",
  "title": "Every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing",
  "statement": "A result is announced only after the state it stands on was read, on every screen of the list; a read that failed or shows the state of before says so, with a key that only reads; a new place fails the check. A resident's inquiry is sent, or says it was not and keeps its text, also when the browser keeps nothing; the committee tab is drawn for whoever is here when its part arrives",
  "task_ids": [
    "TRUE-RESULTS-2780"
  ],
  "chapters": [],
  "screens": [],
  "phase": "V2",
  "priority": "P3",
  "status": "PLANNED",
  "test_ids": [
    "AT-TRUE-RESULTS-2780-1"
  ]
}
```

`management/test_catalog.json`:

```json
{
  "id": "AT-TRUE-RESULTS-2780-1",
  "requirement_ids": [
    "R-TRUE-RESULTS-2780-1"
  ],
  "task_ids": [
    "TRUE-RESULTS-2780"
  ],
  "title": "Every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing",
  "kind": "unit/integration",
  "preconditions": [
    "Build tied to a recorded commit"
  ],
  "procedure": [
    "npx playwright test -c playwright.unit.config.ts tests/unit-true-results-2780.spec.ts tests/unit-announce-after-read-2780.spec.ts tests/unit-resident-same-person-2780.spec.ts",
    "SW_BASE_URL=<the built page> npx playwright test tests/evidence-true-results-2780.spec.ts"
  ],
  "expected": "A result is announced only after the state it stands on was read, on every screen of the list; a read that failed or shows the state of before says so, with a key that only reads; a new place fails the check. A resident's inquiry is sent, or says it was not and keeps its text, also when the browser keeps nothing; the committee tab is drawn for whoever is here when its part arrives",
  "status": "NOT_RUN",
  "notes": "The branch runs are in the change note; the release gate is the proof.",
  "commit": "1e5b91438",
  "environment": "",
  "evidence": [
    "docs/changes/TRUE-RESULTS-2780.md",
    "docs/design/evidence/TRUE-RESULTS-2780/"
  ],
  "executed_at": null
}
```
