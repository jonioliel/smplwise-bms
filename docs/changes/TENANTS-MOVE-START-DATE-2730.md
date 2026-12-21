# TENANTS-MOVE-START-DATE-2730 and TENANTS-PAY-NO-DATE-START-2730 - one start rule for a person's payment rows in a unit (version 2.73)

| | |
|---|---|
| Rows | `TENANTS-MOVE-START-DATE-2730` (review F6, M3; owner question 4 unanswered = recommendation 4a) and `TENANTS-PAY-NO-DATE-START-2730` (review F6, L1; owner question 3 unanswered = recommendation 3a). The second row's note is `docs/changes/TENANTS-PAY-NO-DATE-START-2730.md` (a pointer to this one) |
| Branch | `pilot/TENANTS-MOVE-PAY-DATES-2730`, cut from `origin/pilot/TENANTS-PAY-BY-SIZE-2730` at 1daac456c (the same payment files) |
| Migration | **none** (the move writes the card's existing `lives_from` column; nothing new is stored) |
| Module | Tenant Relations stays **off** by default; nothing here turns it on |

## State and next step

**State:** built red-first (tests `9100bbe67`, then the fix `d3e3519c0` and the screens) and pushed. Real results in section 5; what
did not run is listed there as NOT_RUN with the exact command.

**Next step:** the lead merges the branch into the 2.73 train **after** `pilot/TENANTS-PAY-BY-SIZE-2730` (this branch contains it) and
runs the runner lanes listed as NOT_RUN. Six owner questions are open (section 7), each built with the recommendation.

## 1. What was wrong (review F6)

* **M3 - a moved card.** `store.move_card` changed only `unit_id`. The payments tab (`gate_payments.move_in_periods`) and the copy
  (`gate_privacy_data._move_in`) start at the card's `lives_from` (the copy: else the creation month), so a card moved into an
  apartment kept its OLD start and saw - and could press "I paid" on, and got in "my data" - the months of whoever lived there before:
  per month, paid / exempt / in debt with the amount.
* **L1 - a card without a date.** The tab showed such a card **every** period of its apartment (the earlier owner decision in
  `docs/changes/TENANTS-PAY-2690.md`); the copy started at the creation month; `docs/security/TENANTS_RESIDENT_GATE.md` section 11
  described the copy's rule as "the payments tab's own rule". The one channel through which a new tenant saw the previous one's months.
* Found on the way, same class: the management's resident file (part `payments`, `payments._file_card`) had the tab's old rule; an extra
  unit (TENANTS-MULTI-UNIT) that follows its unit to another one by a merge or a removal kept its old date; the reminders' audience
  (`payments.due_reminders`, the interface a delivery channel will call) named every live card of the unit for every row; the copy
  took the UTC month of the creation instant (a card created at 01:30 on the 1st, site time, started a month early).

## 2. The rule now (`gate_payments.first_period`)

The first period of a person in a unit is:

1. the month of the card's `lives_from` (an extra unit: the link's own `lives_from`);
2. without a date: the **site's** month of the instant the card was created (an extra unit: the instant it was added) - never "every
   period" (TENANTS-PAY-NO-DATE-START-2730). The management may set an earlier date by hand; that opens the earlier months on purpose.

A **move** writes the start (TENANTS-MOVE-START-DATE-2730): `store.move_card` sets `lives_from = max(lives_from, arrival day)`, where
the arrival day is the site's calendar day (`gate_payments.today`) - or, when the card already held the target as one of its extra
units, the day it has been there since (that link's date, else the day it was added: Dana who held A-6 since February and moves her
home there keeps February). It covers every way a card's home changes: the move dialog, and `structure._move_all` (a unit merged into
another, a unit removed with a target). `card_units.relink_unit` does the same for an extra unit that follows its unit. A move back and
forth never widens the window (the second move's day wins). A later date (an incoming resident) stays as it is.

One rule for every reader: the residents' tab and "I paid" (`move_in_periods`), the copy (`_move_in`), the resident file
(`payments._file_card`) and the reminders' audience (`payments._starts_by`: a card whose start is after the row's period is not named).

The activity row `card.moved` says `lives_from: {"changed": true}` when the date changed - never the date (it is the row's own time);
`card.unit_added` of a relinked extra unit the same. Nothing else in the log changes.

## 3. Every surface

| Where | Change |
|---|---|
| `services/tenants/gate_payments.py` | `first_period`; `move_in_periods` uses it for the home card (date, else the creation month) and every extra unit (date, else the month it was added); the module text states the rule |
| `services/tenants/gate_payments_store.py` | `cards_lives_from` -> `cards_start` (also `created_at`) |
| `services/tenants/gate_card_units.py` | `units_of_cards` also returns an extra unit's `added_at` |
| `services/tenants/gate_privacy_data.py` | `_move_in`: the shared rule (the site's month, not the UTC one) |
| `services/tenants/payments.py` | the resident file and the reminders' audience use the shared rule |
| `services/tenants/store.py` | `arrival_day`; `move_card` writes the start and logs that it changed |
| `services/tenants/card_units.py` | `relink_unit` writes the same start on the link |
| Card editor (`frontend/src/tenants/residents-editor.ts`) | under "lives here from" a hint that follows the field: empty - "Empty: payments from the month the card was created."; set - "The resident sees payments from this month." (Hebrew and English); always the input's title too, and on the phone (one column) only the title, so the phone's editor is not made taller |
| Move dialog (`frontend/src/tenants/tenants-residents.ts`) | one line: if the date is earlier it becomes the day of the move, so the resident never sees the payments of whoever lived there before (Hebrew and English) |
| `docs/security/TENANTS_RESIDENT_GATE.md` | section 11: the rule, for every reader; T10's control and residual; the test map |
| Tests | `smplwise_vms/backend/tests/test_tenants_move_pay_dates_2730.py` (13); one test added to `frontend/tests/evidence-tenants-residents-2690.spec.ts` (the hint, the move line, no dialog scrolls; three sizes) |

No route, wire type, permission or setting changed (the move's answer already carries `lives_from`).

## 4. Permissions and privacy

No new right. The move stays `tenants.manage` on the card's building; the date it writes is the same field the editor writes. Fewer rows
reach a resident than before, never more. The management keeps every row of the unit on the payments screen.

## 5. Results

Real runs only, on this PC (the test server was not touched).

* **Red first** at 1daac456c + `9100bbe67` (before any code): `tests/test_tenants_move_pay_dates_2730.py` **11 failed, 2 passed** - the
  two that passed are the guards that hold before and after (a later date stays as it is; an earlier date set by hand opens the
  earlier months). Run directly (one file), not through the queue.
* **After the fix**, the same file alone: **13 passed**.
* **Backend, one run of 18 files** through `run_heavy.sh` at `d3e3519c0` (the code; the run started on the same tree before the
  commit): the new file and every tenant file that reads or writes what changed - `test_tenants_payments_2690`, `pay_by_size_2730`,
  `answers_b_pay_2690`, `privacy_2690`, `privacy_on_behalf_2710`, `file_2690`, `multi_unit_2700`, `structure_2690`,
  `answers_b_struct_2690`, `core_2690`, `gate_2690`, `gate_attacks_2690` (the gate's import allow-list), `residents_2690`,
  `import_2690`, `inquiries_2690`, `messages_2690`, `wa_2690`: **592 passed, 0 failed, 0 skipped** (1,500 s; junit counts).
  No existing test needed a change of expectation (one docstring only).
* **Frontend, run 1** (one `run_heavy.sh` job): eslint on the touched files 0 errors (the spec file is outside eslint's scope, a
  warning); `tsc` app 0; `tsc -p tsconfig.tests.json` 0; unit specs `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`,
  `unit-tenants-residents-2690` **28 passed**; `vite build` OK; evidence `evidence-tenants-residents-2690` on desktop, tablet and phone
  (`--workers=2`, the new test included): **38 passed, 1 failed** - the new test on the phone: the card editor's dialog body held
  74 px more than it shows with the date's hint as a line of its own.
* **The phone fix** (the precedent of TENANTS-PAY-BY-SIZE-2730 `bf7cf0ff9`): below the form's one-column breakpoint (899 px) the
  date's hint is the input's title, not a line. Measured then: the phone's editor holds **50 px** more than it shows - the same layout
  as before this row (the hidden hint is the only difference), so that scroll is not this row's; question 6.
* **Frontend, run 2** after the fix: eslint 0; `tsc` app 0; `tsc` tests 0; `vite build` OK; evidence `evidence-tenants-residents-2690`
  on three sizes: **39 passed, 0 failed** (desktop and tablet: the hint is under the field, the two date fields stay one row, neither
  dialog scrolls; phone: the hint is the field's title, the move dialog and the screen do not scroll). `dist` and `test-results`
  removed after each run.
* **NOT_RUN:** the runner lanes (the test server was busy and not to be used; the push watch runs tsc and the mapped backend tests by
  itself when the server is free - not read here); the full backend suite and the full frontend suites (never on this PC); pixel
  baselines (no pixel spec covers the editor or the move dialog); the frontend red run (the new spec's selectors did not exist before
  the change, so it could only fail). For the lead, on the runner:
  `npx playwright test -c playwright.config.ts tests/evidence-tenants-residents-2690.spec.ts --project=desktop --project=tablet --project=mobile --workers=2`
  and `pytest tests/test_tenants_move_pay_dates_2730.py -q -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`.

## 6. Merge notes

* Merge after `pilot/TENANTS-PAY-BY-SIZE-2730` (this branch is cut from it; it touches `payments.py` and `gate_payments.py` there).
* No migration, no generated file, no API inventory change.
* `tests/test_tenants_payments_2690.py`: only a docstring (the old "a card without a date sees every period").
* Another branch that calls `pstore.cards_lives_from` must use `cards_start` (checked on this base: no other caller).

## 7. Questions for the owner (built with the recommendation)

1. **A structure merge or a removal with a target** moves the cards of the unit: (a, built) the same rule as a move by hand - the start
   in the new unit is the merge day; the management sets an earlier date by hand when the two units were one apartment all along;
   (b) a merge keeps the dates.
2. **Back to a former unit** (A-9 -> A-6 -> A-9): (a, built) the start is the second move's day, so the resident no longer sees his own
   old A-9 rows (the management still does) - nobody else's months can slip in; (b) remember each stay (a new table; a later row).
3. **The move dialog** (the review's question 4): (a, built) no date field - the day of the move, editable afterwards in the editor;
   (b) a date field in the move dialog, today by default.
4. **A merged duplicate's date** (Q25, `structure._merge_duplicate`, not changed here): a duplicate card merged into the same number's
   card fills that card's EMPTY "lives from" with its own date, which may be earlier than the surviving card's start in its unit.
   (a, recommended) a small follow-up: fill only a date that is not earlier than the surviving card's own start; (b) leave it.
5. **A card whose "lives until" has passed** but which the hourly pass has not removed yet, moved in that window: its new "lives from"
   (the move day) is later than "lives until". (a, built) accepted - the card is removed by the next pass, and a later edit in the
   editor asks to fix the pair first (the editor checks it); (b) refuse such a move.
6. **The phone's card editor already scrolls inside its dialog** (50 px on a 390 x 844 phone, measured; not created by this row - its
   new hint is the field's title there). (a, recommended) a small follow-up row fits it on the phone (for example the two date fields
   side by side, as on the desktop), with an evidence check; (b) leave it.
