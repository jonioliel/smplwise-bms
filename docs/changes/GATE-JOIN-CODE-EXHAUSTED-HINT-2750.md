# GATE-JOIN-CODE-EXHAUSTED-HINT-2750 - the resident card says the join code's tries are used up

Branch `pilot/GATE-JOIN-CODE-EXHAUSTED-HINT-2750` (worktree `C:\cloude\wt-join-exhausted`), cut from `origin/pilot/GATE-JOIN-CODE-EDGES`
(`756a0a856`). Row for 2.75, from the independent review `private/review/REVIEW_GATE_JOIN_LOBBY_2750_2026-12-20.md`, finding L2-2,
owner answer 3a. Backend (one closed field on an existing management answer), one row of the resident card, documents and tests: no
migration, no new route, no new setting, no device or site contact. `management/*.json` is not edited (section 7).

## State and next step

**State: done and pushed; not merged.** Section 5 lists what ran, where, and what did not.

Next step: the lead merges the branch into the 2.75 train after `pilot/GATE-JOIN-CODE-EDGES` (its base). Beside that row it touches
`docs/security/TENANTS_RESIDENT_GATE.md` section 6 only (one paragraph appended at the end of the join-code part).

## 1. The gap (review L2-2)

A stranger who knows a resident's number and holds the building's link can spend the administrator's join code: while the number is
held, every attempt through the hold (`card_found = 2`) counts its wrong codes against the live join code (`gate_join_codes.passes`,
five tries, `gate_pairing.WRONG_MAX`). Once they are spent, `gate_pairing.start` makes the number's next attempt a decoy, and the
resident who then types the right code is told "wrong code". The public answers must stay exactly as they are (T1: the same for a
decoy, a wrong code and any number), so the resident cannot be told. The administrator was not told either: the card kept showing the
general join-code text, as if the code were still usable.

## 2. Change

- `services/tenants/gate_join_codes.py`: `reason(conn, key, phone_key, now, tries)` - a closed reason, `SPENT`, while the number is held
  (the start's own test - a cap or the pause, to its very end; security review J-1, section 9) and the attempts through the hold since
  the live code was made spent `tries`; else None (no
  live code, tries left, a code under another module key, no hold - the usual attempt takes the code again). It reads `_PASS_SQL`, the
  statement `passes()` reads, so the card says what the resident meets (an attempt in the same second as the code counts against it in
  both; pinned by a test).
- `routers/tenants_devices.py`: the pairing state of the card's devices view (`GET /tenants/cards/{id}/devices`, and the answers of
  approve and resume, which return the same view) carries `join_code`, for the holder of the join code's own permission only
  (`system.configure`, `holds_installation`); null for every other caller. The module key is read with `create=False` (no key yet: null).
  The read writes nothing (no activity, audit or attempt row).
- `wire/tenants_devices.py`: `TenantPairingState.join_code: Literal["spent"] | None = None`; `frontend/src/api/generated/wire-tenants-gate.ts`
  regenerated (`scripts/gen_wire_types.py`). No route added, so `contracts/API_INVENTORY.md` is unchanged (regenerated, no diff).
- `frontend/src/tenants/residents-logic.ts`: `TenantPairing.join_code`, `NO_PAIRING.join_code = null`, `joinCodeSpent(pairing)`.
- `frontend/src/tenants/residents-card.ts`: the join-code row (one existing row) says "הניסיונות נוצלו, צרו קוד חדש" / "Tries used up,
  make a new code" - a warning tag in place of the row's general text, beside the row's existing "make" key; no new row, no scroll.
  After a new code the card reads the devices view again (review J-3): a new code has its own tries, so the reason goes - unless an
  attempt of the code's own second already counts against it, and then the server, and the card, still say spent. English in `frontend/src/i18n/lang/en/i18n/msg/tenants-residents.ts`. No Arabic or Russian: a management screen
  (`unit-resident-lang-2750.spec.ts` covers the residents' page only).
- `docs/security/TENANTS_RESIDENT_GATE.md` section 6: the paragraph on the spent reason, who sees it and why the public answers stay.

Design (impeccable, Operate mode refinement on the incumbent card; no PRODUCT.md / DESIGN.md): the card's existing `tag warn` - the
same tone and size as its other warnings (the hold row's beside it). On a phone the value column is about 148px and the sentence about
162px: the first evidence run caught it cut there (the row's value cell is a flex container and `.tag` is `flex: none`), so in this
row the tag may shrink and wrap to two balanced lines inside the row's own height, with a softer corner; on desktop and tablet it stays
one line. The detector on `residents-card.ts`: `[]` (no finding).

## 3. What a stranger learns

Nothing new. The reason is on a management route, for `system.configure` only; the public start, code and resume answers are byte for
byte the same as before (`test_the_public_answers_do_not_change` compares them with a number on no card). The reason is closed (one
value) and carries no count, no time and no attempt detail.

## 4. Tests

- `smplwise_vms/backend/tests/test_gate_join_code_exhausted_hint_2750.py` (13): a stranger who spends the tries through the hold shows
  on the card; the tries of two attempts add up (4 + 1); a new code clears it and the resident gets through; the reason ends with the
  hold (and the old code then completes a usual attempt); a code under another module key is not called spent; an expired code names no
  reason; only the system administrator is told (a tenants manager sees null); the public answers do not change; reading the reason
  writes nothing; the wire model names one closed reason; the reason agrees with the start in the same second; (review round) the
  reason lasts into the hold's last two minutes, while the start still refuses (J-1); with no module key file the read answers null
  and makes no key (J-2).
- `frontend/tests/unit-gate-join-code-exhausted-hint-2750.spec.ts` (3): `joinCodeSpent` truth table and `NO_PAIRING`; the English text;
  the device source passes the reason through.
- `frontend/tests/evidence-gate-join-code-exhausted-hint-2750.spec.ts` (5 x 3 sizes): the spent row (picture `spent-*`); a new code
  takes the row back after the card reads the server again (`new-code-*`); a code made in the same second as the spent attempt stays
  spent on the card (J-3); no reason, no tag; English (`spent-en-*`); each checks that nothing scrolls and the row's value is
  not cut. Pictures: `docs/design/evidence/GATE-JOIN-CODE-EXHAUSTED-HINT-2750/`.

## 5. What ran, and what did not

All on this PC (the test server was unavailable and was not touched), through the shared heavy-run queue, Playwright `--workers=1`.

**Red, at `b2545bca9` (the tests alone on the base code):**
- backend `test_gate_join_code_exhausted_hint_2750.py`: 9 failed, 1 passed (the 10 tests of that commit). Every failure is `KeyError:
  'join_code'`; the one that passed is `test_the_public_answers_do_not_change`, which pins the existing public behaviour.
- unit: the spec does not load (`joinCodeSpent` is not exported) - 0 ran.
- evidence: NOT_RUN on the base (it needs a build of the base; the spec waits for `[data-join-spent]`, which the base never draws).

**Green (code `466d18703`, the phone fix in the next commit):**
- `scripts/gen_wire_types.py --check`: exit 0. `ruff check` (ruff 0.17.5 under Python 3.12; the worktree's venv has no ruff) on the
  four Python files: all checks passed.
- pytest, the new file with its neighbours `test_gate_join_code_edges.py`, `test_tenants_gate_pair_resume_2730.py`,
  `test_tenants_gate_2690.py` and `test_wire_consumption_2450.py`: 84 passed, 1 failed. The failure was the test's own clock: it made the
  new code in the same second as the stranger's attempt, and an attempt of that second counts against the code (in `passes()` as in
  `reason()`). The test now acts a minute later, and `test_the_reason_agrees_with_the_start_in_the_same_second` pins that the card and
  the start agree. The new file alone afterwards: 11 passed.
- unit (`playwright.unit.config.ts`): 31 passed - the new spec, `unit-gate-join-code-edges`, `unit-tenants-pair-resume-2730`,
  `unit-tenants-residents-2690`, `unit-i18n-en-ratchet-2490`, `unit-no-native-dialogs`.
- eslint on the changed sources: 0 errors. `tsc --noEmit -p tsconfig.tests.json`: exit 0.
- `npm run build`: exit 0. First page (entry): gzip 680,991 B of 699,000 (-18,009), raw 2,324,228 B of 2,396,000 (`bundle-budget.mjs`).
- evidence, the new spec with `evidence-gate-join-code-edges` and `evidence-tenants-pair-resume-2730`, three sizes: first run 37 passed,
  2 failed - on the phone the warning was cut (design note in section 2); after the fix 39 passed.

**Mutations (each applied alone, then restored; all caught):**
1. the reason ignores the hold -> 1 failed (`test_the_reason_ends_with_the_hold`).
2. `<` becomes `<=` (five spent tries not enough) -> 9 failed.
3. no `system.configure` check -> 1 failed (`test_only_the_system_administrator_is_told`).
4. no module-key check -> 1 failed (`test_a_code_under_another_module_key_is_not_called_spent`). (Its first attempt did not apply - the
   pattern was found twice - and that run, 11 passed, is not counted; the corrected one is.)
5. the card never sees the reason (`joinCodeSpent` false) -> unit 2 failed, 1 passed.
6. a new code does not clear the reason on the card -> evidence (desktop) 1 failed, 3 passed.

**NOT_RUN (the test server; exact commands for the lead):**
- the full backend suite: `cd smplwise_vms/backend && python -m pytest -q`;
- the runner entry check of the branch and the release gate's evidence with the pixel baselines refreshed on the runner (the pictures
  here are PC renders): `bash ~/gate_clean.sh` then the usual gate run for the 2.75 train with this branch merged;
- the evidence red on the base, in a scratch worktree of `756a0a856` with this branch's spec copied into `frontend/tests/`:
  `npm run build && npx playwright test tests/evidence-gate-join-code-exhausted-hint-2750.spec.ts --workers=1`.

## 6. Open points (decided by the recommendation; for the owner)

1. **Where the reason is shown.** Built: (a) the card's join-code row only, for the system administrator. Not built: (b) also a line in
   the system health or a message to the administrator - TENANTS-GATE-PAIR-HOLD-ALERT-2750 already raises repeated holds there.
   **Answered 4a** with the security review (2026-12-20): the card's row only.
2. **The resident.** Built: (a) the public answers stay the same (T1); the administrator tells the resident to wait for a new code. Not
   built: (b) any public hint - it would tell a stranger that a code exists and that its tries are spent.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, new row `GATE-JOIN-CODE-EXHAUSTED-HINT-2750`: `status` REVIEW; `priority` P3; `acceptance` "target version
  2.75: when the join code's tries are spent through the hold, the resident card's join-code row says so (system.configure only); the
  public answers unchanged"; `commit` the branch head; `evidence` "2026-12-20: review L2-2, owner answer 3a.
  pilot/GATE-JOIN-CODE-EXHAUSTED-HINT-2750 (b2545bca9 tests first, 466d18703 code); see docs/changes/GATE-JOIN-CODE-EXHAUSTED-HINT-2750.md".
- `management/test_catalog.json`, new entry `AT-GATE-JOIN-CODE-EXHAUSTED-HINT-2750-1`: "the card says the join code's tries are
  spent; only the system administrator is told; the public answers unchanged"; evidence files
  `smplwise_vms/backend/tests/test_gate_join_code_exhausted_hint_2750.py`, `frontend/tests/unit-gate-join-code-exhausted-hint-2750.spec.ts`,
  `frontend/tests/evidence-gate-join-code-exhausted-hint-2750.spec.ts`; `notes` "2026-12-20, this PC (the test server was unavailable):
  see section 5 of the change note; the test server run is still due".

## 8. Migration and rollback

No migration, no stored data, no setting. Rollback: revert the branch's commits; an older card ignores `join_code`, and an older server
leaves it out (the card then shows its general text, as before).

## 9. Security review round (2026-12-20): approved with fixes, no high finding

The review approved the row with fixes. Done here, each with a test:

- **J-1** (owner answer 4a; `services/tenants/gate_join_codes.py`): `reason` read the hold through `gate_devices.held_until`, which
  returns "no hold" when less than `HOLD_GRACE_S` (120 s) is left, while `gate_pairing.start` holds the number to the very end
  (`capped or paused_until`). In the hold's last two minutes the card dropped the reason although the resident was still refused. The
  reason now tests "held" as the start does. Test: `test_the_reason_lasts_to_the_end_of_the_hold_even_in_its_last_two_minutes` (an
  hour cap with 90 s left - the day-long pause outlives the 30-minute code, so a cap is the realistic case; the start still makes the
  resident's attempt a decoy there).
- **J-2**: `test_without_a_module_key_the_reason_is_null_and_no_key_is_made` - no key file, the system administrator's devices read
  answers 200 with no reason, and the file is still not there. It passes on the code as it was (it pins behaviour); it fails when the
  `GateKeyError` branch is changed or the key is read with `create=True` (the review's surviving mutation).
- **J-3** (`frontend/src/tenants/residents-card.ts`): after a new code the card no longer clears the reason itself; it reads the
  devices view again (`refreshPairing`, which keeps what the card shows until the answer comes), so a code made in the same second as
  the spent attempt still shows as spent. Evidence: the "new code" test checks the read, and a new test covers the same second.
- The four neighbours that did not run after the test-clock fix (round 1) ran now (below).

Runs (this PC, the heavy-run queue, Playwright `--workers=1`):
- red, at `a99217095` (the tests alone): backend (the two new tests): 1 failed (J-1, at "90 seconds left"), 1 passed (J-2, pinning);
  evidence, desktop: 2 failed (the card did not read the server again after the code; the same-second case), 3 passed;
- green, at `5e15ad942`: ruff clean; pytest, the new file with `test_gate_join_code_edges.py`, `test_tenants_gate_pair_resume_2730.py`,
  `test_tenants_gate_2690.py`, `test_wire_consumption_2450.py`: 88 passed; unit (the new spec, `unit-tenants-residents-2690`,
  `unit-gate-join-code-edges`): 19 passed; eslint 0 errors; `tsc -p tsconfig.tests.json` exit 0; build exit 0, first page gzip 680,989 B
  of 699,000 (-18,011); evidence (the new spec, `evidence-gate-join-code-edges`, `evidence-tenants-pair-resume-2730`, three sizes): 42
  passed;
- mutations: the reason back on `held_until` -> 1 failed (J-1); `except GateKeyError` -> `except ValueError` -> 1 failed (J-2);
  `create=False` -> `create=True` -> 1 failed (J-2); the card back on the local null
  after a new code (`refreshPairing` kept but not called) -> evidence (desktop) 2 failed, 3 passed (J-3: "new code" and "same
  second"). A first try of that last mutation failed to build (the unused method trips `noUnusedLocals`) and is not counted.
