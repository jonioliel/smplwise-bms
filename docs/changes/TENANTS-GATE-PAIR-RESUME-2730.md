# TENANTS-GATE-PAIR-RESUME-2730 - "resume pairing" in the resident card, a join code through the number's hold

Branch `pilot/TENANTS-GATE-PAIR-RESUME-2730` (worktree `C:\cloude\wt-pairresume`), cut from `origin/pilot/GATE-PUBLIC-HARDEN-2730`
(`11a40f87a`). One row for 2.73 (P2). Source: the internal review of the 2.73 public surface, finding M-3, and GATE-PUBLIC-HARDEN-2730's
open point 2, option (a). No migration, no new route, no new setting, no device or site contact. `management/*.json` is not edited (the
registry lines are at the end of this note).

## State and next step

**State: done and pushed; not merged.** Tests were written first and run red (section 4); the code commit is `07cc05a75`, and all PC runs
in section 4 are real and green at that commit. The runner lanes did not run (the runner was off; section 4, NOT_RUN).

Next step: the lead merges this branch into the 2.73 train after (or together with) `pilot/GATE-PUBLIC-HARDEN-2730` - it is cut from it and
changes three of its tests (section 4). When the runner is on, its entry check runs on the branch. Open points are in section 5, each built
with the recommendation.

## 1. The problem

The residents' gate pauses new pairings of a number for 24 hours after three dead attempts, and caps a number at 1 a minute, 3 an hour and
6 a day. Anyone who holds the building link and a resident's number can cause that hold. The management route that lifts it
(`POST /tenants/cards/{id}/pairing/resume`, `tenants.manage`, audited) exists since 2.69, but the card had no key for it. For a resident
who refused WhatsApp it was worse: GATE-PUBLIC-HARDEN-2730 made the administrator's join-code route refuse (409) while the number was held,
because every attempt of a held number was a decoy and no join code could complete it - so that resident had no way in until the hold ended.

## 2. The card shows the hold and lifts it

* `TenantCardDetail.pairing_blocked_until` (optional, `str | None`): until when (UTC) new pairings of the card's number are held - the pause,
  or a per-number cap that lasts more than two minutes (the one-a-minute cap right after the resident's own try is not shown; it is over
  before anyone acts on it). Only for a caller who may manage the card, like `note`; for anyone else the key is absent.
* The core reads it through a new registry hook (`registry.register_pairing_hold` / `pairing_hold`), registered by the gate
  (`gate_devices.held_until`, which replaces `gate_join_codes.blocked_until`). Without the gate the value is null. The hook list is in
  `tests/singletons_constant_tables.txt`.
* The resident card (`frontend/src/tenants/residents-card.ts`) shows one row while the number is held: "צימוד" / "Pairing", a warning tag
  "מושהה עד D.M HH:MM" / "Paused until D.M HH:MM" (local time), and the key "חידוש צימוד" / "Resume pairing". The key asks first (one
  confirmation dialog that says the pause may come from someone else and that the action is logged), then calls the existing resume route
  and re-reads the card. Only for `tenants.manage`; no hold, no row. The row sits beside the join-code row, inside the card's existing
  key-value list - no new panel, no scrolling.
* `frontend/src/api/generated/wire-tenants.ts` regenerated with `scripts/gen_wire_types.py`. `scripts/api_inventory.py` gives the same
  `contracts/API_INVENTORY.md` (no route added or renamed).

## 3. A live join code passes the hold

* `gate_join_codes.passes`: in the start's transaction, for every number, one read of the number's live join code (unused, not replaced,
  unexpired, under the current module key) and of the tries spent by the attempts that went through the hold since the code was made.
* When the number is held and has a live code with fewer than five tries spent that way, the new attempt goes through the hold: it holds a
  random code hash and nothing is sent by WhatsApp, so only the join code completes it. The attempt row marks it `card_found = 2` (0 a decoy,
  1 a real attempt; the column has no check and every reader treats it as a truth value). Each such attempt ends the previous one
  (`expired`), so there is one at a time.
* The code itself does not change: its thirty minutes, its single use, and the attempt's five tries. Through the hold, fewer than ten
  guesses reach one code (four left on one attempt plus five on the next). An attempt without a live code is held exactly as before.
* T1 (the same database work for every number) holds: the new read and the new update run on every start, and every value in them is bound,
  so the statements the database sees do not depend on the number (`test_the_start_of_a_held_number_with_a_live_code_does_the_same_database_work`).
* The join-code route makes a code while the number is held (the 409 `tenants_join_code_paused` and its text entry are removed). The
  step-up hook, the per-user reveal window, the `system.configure` permission and the "only for a number that refused WhatsApp" rule stay.
* `docs/security/TENANTS_RESIDENT_GATE.md`: T14 and section 6 ("A join code through the hold").

## 4. Tests

Written first, in their own commit (`a5ef78a97`), and run red against the unchanged code:

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_gate_pair_resume_2730.py` (new, 8 tests), red | PC, one file | **8 failed, 0 passed** (409 from the join-code route; `KeyError: pairing_blocked_until`) |
| `tests/test_gate_public_harden_2730.py`, the three changed tests (`-k`), red | PC, one file | **3 failed** (the old 409 refusal) |
| `frontend/tests/unit-tenants-pair-resume-2730.spec.ts` (new, 3 tests), red, from a copy of the red commit | PC, `run_heavy.sh` | **red: the file does not load** - `residents-logic` has no `instantDayTime` (nor `pairingHeldUntil`, `resumePairing`), so none of the 3 tests ran |
| New backend file after the fix, first run | PC, one file | 5 passed, 3 failed - a real finding: the number's own third dead attempt, made in the same second as the code, counted as tries spent against it. Fixed by counting only attempts that went through the hold (`card_found = 2`) |
| New backend file after that fix | PC, one file | **8 passed** |
| `tests/test_gate_public_harden_2730.py` (whole file) | PC, one file | **15 passed** |
| One run at `07cc05a75`: `pytest` of the new file + `test_gate_public_harden_2730.py`, `test_tenants_answers_a_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_gate_attacks_2690.py`, `test_tenants_core_2690.py`, `test_tenants_residents_2690.py`, `test_singletons_registered.py`, `test_wire_consumption_2450.py` | PC, `run_heavy.sh` | **269 passed, 0 failed, 0 skipped** |
| `scripts/gen_wire_types.py --check` | same run | exit 0 |
| `tsc --noEmit` (app) and `tsc --noEmit -p tsconfig.tests.json` | same run | exit 0, exit 0 |
| `eslint` on the changed frontend files (card, logic, api, English catalogue, generated wire file) | same run | exit 0 |
| Unit (node): the new spec + `unit-tenants-residents-2690.spec.ts` + `unit-i18n-en-ratchet-2490.spec.ts`, `--workers=2` | same run | **21 passed** (the new spec 3 of them) |
| `vite build` | same run | exit 0 |
| Evidence: `evidence-tenants-pair-resume-2730.spec.ts` (new, 5 tests) + `evidence-tenants-residents-2690.spec.ts`, desktop 1440x900, tablet 1024x768, phone 390x844, `--workers=2`, own preview port | same run | **51 passed** (new spec 5 x 3 = 15; residents 12 x 3 = 36) |
| `ruff check` on the changed Python files and both test files | PC | All checks passed |
| `scripts/api_inventory.py` | PC | `contracts/API_INVENTORY.md` unchanged (no route added or renamed) |

The evidence spec checks, at each size: the held row and its text, that the screen does not scroll, that the key asks first (cancel makes
no call; confirm makes exactly one), that the row is gone after the card is read again, no row without a hold, no row for the committee,
and the English interface. Pictures: `docs/design/evidence/TENANTS-GATE-PAIR-RESUME-2730/held-{desktop,tablet,mobile}.png` and
`held-en-{desktop,tablet,mobile}.png`.

Changed tests of the base row (`test_gate_public_harden_2730.py`, 15 tests before and after): the three tests of the 409 refusal now
expect the code to be made and to work while the number is paused, while it is at its cap, and through the reveal window like any code.

**NOT_RUN**
* The red run of the new evidence spec (it would need a build of the old code; the new unit spec and backend tests carry the red proof).
* The whole backend suite and the whole frontend unit, evidence and layout lanes (the PC rule: the row's files only).
* Everything on the runner (it was off): the branch entry check, which starts by itself after a push when the runner is on; and, if the
  lead wants the UI lane there, in a worktree of this branch on the runner:
  `~/work/slotb.sh bash -c 'cd frontend && npx vite build && npx playwright test tests/evidence-tenants-pair-resume-2730.spec.ts tests/evidence-tenants-residents-2690.spec.ts --workers=2'`
  through `bash C:/cloude/smplwisebms/private/handoff-package/scripts-2026-12-15/r.sh '<that command>'`.
* No pixel baseline changed or was refreshed: the residents screen has no screenshot baselines, and the row appears only with a hold.
* Nothing against a real site, phone or WhatsApp account.

## 5. Open points (built with the recommendation)

1. **The join code passes the caps as well as the pause.** Recommended: (a) both, as built - a capped number of a resident who refused
   WhatsApp is just as locked; (b) the pause only.
2. **The administrator's 409 while the number is held.** Recommended: (a) removed, as built - the code now works then, and the
   administrator still sees the hold and its end time in the card's row; (b) keep the refusal until someone presses "resume pairing".
3. **The card shows a lasting cap too, not only the pause.** Recommended: (a) yes, as built - from the resident's side both look the same;
   (b) the pause only.
4. **What is left of M-3.** Anyone with the link and a number can still cap or pause it again after a resume; the management sees it and
   lifts it, and a join code passes it. Recommended: (a) a separate row that looks at the per-number limits as a whole (for example an alert
   to the management when one number is held repeatedly); (b) leave it.
5. **The guess bound through the hold** (fewer than ten guesses per join code, against a 1-in-a-million code). Recommended: (a) accept;
   (b) tighten to one attempt per code (five guesses), at the price that a resident who mistyped four times needs a new code.

## 6. Migration and rollback

No migration: the value 2 of `tenant_pair_attempts.card_found` fits the existing integer column, and attempts are kept for a day only.
Rollback: revert the branch's commits. After a rollback an attempt marked 2 still reads as "found" for its remaining minutes; nothing else
reads the value.

## 7. Registry lines (for the lead; `management/*.json` is not edited here)

Task row (status REVIEW; replaces nothing):

```json
{"id": "TENANTS-GATE-PAIR-RESUME-2730", "title": "Tenant Relations: resume a held pairing from the resident card, and let the administrator's join code pass the hold", "epic": "TENANTS", "phase": "V2", "dependencies": ["GATE-JOIN-CODE-EDGES"], "chapters": [], "screens": [], "owner_role": "fullstack", "requires_hardware": false, "acceptance": ["While new pairings of a number are held (the pause after failed attempts, or a per-number cap that lasts), the resident card shows until when and a 'resume pairing' key for tenants.manage only, through the existing resume route, with a confirmation; no hold, no key; Hebrew and English; no scrolling on desktop, tablet or phone.", "A live join code of the system administrator lets the number's next attempt through the hold, keeping its lifetime and single use and bounded tries; an attempt without a code stays held; the start does the same database work for every number."], "requirement_ids": ["R-TENANTS-GATE-PAIR-RESUME-2730-1"], "test_ids": ["AT-TENANTS-GATE-PAIR-RESUME-2730-1"], "status": "REVIEW", "blocker": null, "priority": "P2", "model_policy": {"implementation": "balanced", "review": "balanced", "effort": "medium", "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."}, "deliverables": ["Branch pilot/TENANTS-GATE-PAIR-RESUME-2730, tests first, change note docs/changes/TENANTS-GATE-PAIR-RESUME-2730.md"], "evidence": ["2026-12-19: red then green on the PC (backend 269 passed in the row's files; unit 21 passed; evidence 51 passed at 1440x900, 1024x768, 390x844); runner NOT_RUN (off)."], "owner": null, "commit": "07cc05a75", "actual_cost_usd": null}
```

Test catalogue row:

```json
{"id": "AT-TENANTS-GATE-PAIR-RESUME-2730-1", "requirement_ids": ["R-TENANTS-GATE-PAIR-RESUME-2730-1"], "task_ids": ["TENANTS-GATE-PAIR-RESUME-2730"], "title": "Resident card: the pairing hold with 'resume pairing'; a live join code passes the hold", "kind": "unit/integration", "preconditions": ["Build tied to a recorded commit", "Fakes and fixtures only; no live device, phone number or WhatsApp account"], "procedure": ["Run the tests or checks named in the change record against the commit recorded here.", "Test files: smplwise_vms/backend/tests/test_tenants_gate_pair_resume_2730.py; smplwise_vms/backend/tests/test_gate_public_harden_2730.py; frontend/tests/unit-tenants-pair-resume-2730.spec.ts; frontend/tests/evidence-tenants-pair-resume-2730.spec.ts."], "expected": "The card's pairing_blocked_until is the hold's end for the management and absent for others; the key asks, calls the resume route once and the row is gone after the card is read again; no row without a hold or for the committee; a join code made while the number is held completes the number's next attempt with nothing sent, keeps its thirty minutes and single use, and fewer than ten guesses reach it through the hold; an attempt without a live code stays held; the start's database work is the same for every number."}
```

The GATE-JOIN-CODE-EDGES row's acceptance ("the administrator receives a message when the number is placed on hold") is now met by the
card's hold row instead of the join-code refusal (section 5, question 2).
