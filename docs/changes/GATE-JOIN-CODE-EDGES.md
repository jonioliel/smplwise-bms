# GATE-JOIN-CODE-EDGES - the administrator's join code: never spent by a refusal after the match, and the administrator is told the number is on hold

Branch `pilot/GATE-JOIN-CODE-EDGES` (worktree `C:\cloude\wt-GATE-JOIN-CODE-EDGES`), cut from `origin/pilot/TRAIN-2740` (`65c4d9df1`).
Row for 2.75, priority P2, registered 2026-12-18 from the internal review of the 2.71 public surface. Backend, one sentence in the
join-code dialog, documents and tests: no migration, no new route, no new setting, no device or site contact. `management/*.json` is not
edited (section 7).

## State and next step

**State: done and pushed; not merged.** Section 5 lists what ran, where, and what did not.

Next step: the lead merges the branch into the 2.75 train. It touches none of the files of `pilot/GATE-JOIN-LINK-SHARE` (join windows
per network); with `pilot/TENANTS-GATE-PAIR-HOLD-ALERT-2750` it shares only `docs/security/TENANTS_RESIDENT_GATE.md`, in another
paragraph (section 6 here, the threat table and the activity table there).

## 1. What was already there (2.73.0)

The row was registered as BACKLOG, but most of it shipped in 2.73.0 under other rows, and the registry was never updated:

- **Edge 1, the code is not spent by a refusal after the match** - built by GATE-PUBLIC-HARDEN-2730 (section 3a of its note):
  `gate_pairing._complete` marks the join code used only after the refusals (browser pairing off, the device limit), right before the
  device is made. Its tests (`test_gate_public_harden_2730.py::test_a_refusal_after_the_match_keeps_the_join_code_browser_off` and
  `..._device_limit`) cover the usual path. **Met.** Not rebuilt.
- **Edge 2, the administrator is told the number is on hold** - GATE-PUBLIC-HARDEN-2730 answered it with a 409
  (`tenants_join_code_paused`) and the end time. TENANTS-GATE-PAIR-RESUME-2730 then let a live join code pass the hold and removed that
  409 (its open point 2); since then the hold shows only in the resident card's "paused until" row. **Partly met** - two real gaps:
  1. The card's row is as old as the card's last read. When the hold began after that read, the administrator makes the code and is
     told nothing, although the answer is the moment the administrator acts.
  2. Nobody tells the administrator what the resident must do. An attempt the resident began while the number was held and before the
     code was made is a decoy and stays one (T1; `test_tenants_gate_pair_resume_2730.py::test_an_attempt_without_a_live_join_code_is_still_held`):
     typing the new code into it answers "wrong code". The resident has to start again on the page.

  (Checked and not a gap: the card's row needs `tenants.manage`, the join code `system.configure`; only the built-in `system_admin`
  holds `system.configure`, and it holds `tenants.manage` as well.)

Through the hold (an attempt with `card_found = 2`) edge 1 had no test of its own; it holds (section 5, the red run).

## 2. Change (the missing part of edge 2 only)

- `services/tenants/gate_join_codes.py` `make`: the answer carries `held_until` - until when the number's new pairings are held as the
  code is made, from `gate_devices.held_until` (the pause, or a per-number cap that lasts; the same time as the card's
  `pairing_blocked_until`; a hold that ends within two minutes - the one-a-minute cap right after the resident's own try - is null).
  Read on the administrator's route only; nothing of it is kept in the code's row or written to the activity row.
- `wire/tenants_devices.py` `TenantJoinCode.held_until: str | None = None`; `frontend/src/api/generated/wire-tenants-gate.ts`
  regenerated (`scripts/gen_wire_types.py`). `scripts/api_inventory.py` gives the same `contracts/API_INVENTORY.md` (no route changed).
- `routers/tenants_devices.py`: the route's docstring only.
- The resident card (`frontend/src/tenants/residents-card.ts`, `residents-logic.ts` `joinCodeHeldUntil`):
  - while the card shows the number's hold, the dialog that makes the code ("קוד חיבור ידני", unchanged otherwise) adds one sentence
    under its text: "הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו." / "Pairing for this
    number is paused until {time}. The code gets past the pause: the resident starts over on the page and types it." The administrator
    reads it before deciding, at the moment of acting; after the code is made, the card's hold row ("מושהה עד D.M HH:MM" / "Paused
    until D.M HH:MM", with "resume pairing") stands just below the code, unchanged;
  - when the answer names a hold that is not over and the card does not show it yet (the card was read before the hold began), the card
    asks the screen to read it again (`card-changed`, as "resume pairing" does), so the hold row appears beside the code; the code stays
    on the card read again.
  No hold, no sentence and no extra read.
- English: `frontend/src/i18n/lang/en/i18n/msg/tenants-residents.ts`.
- `docs/security/TENANTS_RESIDENT_GATE.md` section 6 ("A join code through the hold"): the dialog, the answer, and edge 1 through the
  hold.

The design pass used the installed design skill (impeccable: the "clarify" playbook for the copy; its detector found nothing in the
card). The sentence reuses the card's words ("מושהה עד", "ההשהיה" / "paused until", "the pause") and the existing confirmation
dialog; no new panel. Two earlier versions put a line under the new code in the card itself; the resident card fills its panel at
1024x768, and in English the line took two to three rows there - the card overflowed its panel ("the card fits its panel" failed at
`758f82304` and, with a shorter line, at `f5e64c0a7`; section 5). A diagnostic run measured the English card at 1024x768: 320 px of
content in 299 px. The dialog has room, and it tells the administrator before the code is made rather than after.

## 3. What does not change

- The join code itself: six digits, thirty minutes, single use, one live code per number, the step-up hook, the reveal window, the
  `system.configure` permission, "only for a number that refused WhatsApp".
- The gate's public answers and their database work (T1): the start and the verify are untouched.
- The card's rows (the code row, the hold row), the resume route, and the devices area.

## 4. Mutations

Each mutation breaks one promise in a throw-away worktree of `758f82304`, and the tests must catch it (a one-off script on the test
server, removed afterwards). The backend and `joinCodeHeldUntil` did not change after `758f82304` (docstrings only), so the results
stand for the head; the dialog's sentence is pinned by the red run of round 3 (section 5): the new tests on the code without it fail.

| Mutation | What it breaks | Tests run | Result |
|---|---|---|---|
| `use_on_match` | the code is spent as soon as it matched, before the refusals (the old bug) | the four refusal-after-match tests (this row's two and GATE-PUBLIC-HARDEN's two) | caught: 4 failed (this row's two through the hold, GATE-PUBLIC-HARDEN's two on the usual path) |
| `held_never` | the answer never names the hold | `test_gate_join_code_edges.py` | caught: 4 failed, 4 passed |
| `held_pause_only` | a lasting per-number cap is not named | same | caught: 1 failed (the lasting cap) |
| `held_no_grace` | the one-a-minute cap right after a try is named too | same | caught: 1 failed (a free number after one try) |
| `held_logged` | the hold is written into the code's activity row | same | caught: 1 failed (neither logged) |
| `ui_past_hold` | the card would name a hold that is already over | `unit-gate-join-code-edges.spec.ts` | caught: 1 failed, 2 passed |

## 5. Tests

New: `smplwise_vms/backend/tests/test_gate_join_code_edges.py` (8 tests), `frontend/tests/unit-gate-join-code-edges.spec.ts` (3 tests),
`frontend/tests/evidence-gate-join-code-edges.spec.ts` (4 tests x 3 sizes). Written first, in their own commit (`8f54e3b4e`); when the
sentence moved to the dialog, the tests again first (`558cf8461`), then the code (`30cc8e373`), then a picture-timing fix (`f89e5005d`).
Server = the test server through the slot queue (`slotb`); PC = this workstation.

| # | Machine | Code | What ran | Result |
|---|---|---|---|---|
| 1 | PC | `8f54e3b4e` (base code, new tests) | `test_gate_join_code_edges.py` | red as expected: 6 failed, 2 passed (157 s) - no `held_until`; the two edge-1 tests through the hold pass on the base code |
| 2 | server | `8f54e3b4e` | the same; the unit spec; the evidence spec on the base build | backend 6 failed, 2 passed; unit spec does not load (no `joinCodeHeldUntil`); evidence 6 failed (held, English x 3), 3 passed (no hold x 3) |
| 3 | PC | `758f82304` | `test_gate_join_code_edges.py`; `gen_wire_types.py --check`; `api_inventory.py`; impeccable detector on the card | 8 passed (171 s); exit 0; exit 0, `contracts/API_INVENTORY.md` unchanged; no finding |
| 4 | server | `758f82304` | 8 backend files (this row, gate_public_harden_2730, pair_resume_2730, answers_a_2690, gate_2690, gate_attacks_2690, core_2690, wire_consumption_2450); ruff; wire check; tsc; eslint; 4 unit specs; build; 3 evidence specs | backend 249 passed, 1 failed (739 s) - `test_tenants_core_2690.py::test_every_tenants_file_that_writes_an_export_goes_through_the_cell_guard`, which fails on the base too (row 6); ruff clean; exit 0; tsc app 0, tsc tests 2 errors (fixed in `f5e64c0a7`); eslint 0; unit 25 passed; build ok; evidence 73 passed, 2 failed (English at tablet and phone: the card overflowed) |
| 5 | server | `758f82304` | the six mutations (section 4) | all caught |
| 6 | server | `8f54e3b4e` / `f5e64c0a7` | the core export-guard test on the base; tsc; eslint; 4 unit specs; build; 3 evidence specs | the guard test fails on the base as well (1 failed - `services/tenants/import_template.py`, not this row); tsc 0 / 0; eslint 0; unit 25 passed; build ok; evidence 77 passed, 1 failed (English at tablet: the card overflowed) |
| 7 | server | `f5e64c0a7` | a diagnostic run (not committed) measuring the card | English at 1024x768: 320 px of content in 299 px |
| 8 | server | `f89e5005d` tests on `f5e64c0a7` code and build | the unit spec; the evidence spec | red as expected: unit 1 failed (the dialog's English), 2 passed; evidence 6 failed (held, English x 3), 6 passed (a card read before the hold, no hold x 3) |
| 9 | server | `f89e5005d` | wire check; ruff; `test_gate_join_code_edges.py` + `test_wire_consumption_2450.py`; tsc app and tests; eslint on the changed sources; 5 unit specs (this row, pair_resume_2730, residents_2690, i18n_en_ratchet_2490, no_native_dialogs); build; 3 evidence specs (this row, pair_resume_2730, residents_2690) x 3 sizes | exit 0; clean; 21 passed (188 s); 0 / 0; 0; 28 passed; ok; 78 passed (46 s) |
| 10 | PC | `f89e5005d` | the unit spec | 3 passed (32 s) |

Pictures (run 9, test server, invented data), `docs/design/evidence/GATE-JOIN-CODE-EDGES/`: `dialog-{desktop,tablet,mobile}.png` and
`dialog-en-*.png` - the dialog with the hold sentence; `held-{desktop,tablet,mobile}.png` and `held-en-*.png` - the card after the
code, with its hold row beside it.

Not run:

- The whole backend suite (`cd smplwise_vms/backend && pytest`) and the full frontend lanes (all unit, evidence and pixel specs): only
  the files above. The backend after `758f82304` changed in docstrings only (row 9 reran this row's file).
- The runner's entry check (it starts on push; not watched here).
- Pixel baselines: none changed - the card at rest is as on the base (no line was added to it), and the dialog's
  sentence shows only for a held number after the key is pressed. Nothing to refresh on the server.
- ESLint on the spec files: the repository's config ignores `tests/`.
- A real site, phone or WhatsApp: no lab contact in this row.

## 6. Open points (built with the recommendation)

1. **Where the administrator is told.** Built: (a) in the join-code dialog, before the code is made, and through the answer's
   `held_until`, which brings the card's hold row up to date. Not built: (b) a line under the new code in the card - it does not fit the
   card at 1024x768 in English (section 2); (c) bring back the 409 refusal - it left the resident who refused WhatsApp no way in; (d) a
   message when a number with a live code enters the hold later - TENANTS-GATE-PAIR-HOLD-ALERT-2750 already raises repeated holds in
   the system health, and the code passes a later hold anyway.
2. **The resident's attempt that began before the code.** Built: (a) the dialog tells the administrator that the resident starts over.
   Not built: (b) let the code complete that decoy attempt - it would make a decoy differ from a wrong code (T1) and would complete for
   a number on no card of the link's building.
3. **A card read before the hold began.** Its dialog cannot name a hold it does not know; after the code is made the card is read again
   and its hold row ("paused until") appears beside the code, but the "starts over" sentence is not shown in that case. Built: (a)
   leave it so - the case needs the hold to begin in the minutes the card is open, and the resident who types the code into the old
   attempt is told "wrong code" and starts over. Not built: (b) a second notice after the code is made.

## 7. Registry lines (management/*.json not edited)

For the lead to apply with `scripts/project_status.py --write`:

- `management/tasks.json`, `GATE-JOIN-CODE-EDGES`: `status` BACKLOG -> REVIEW; `commit` the branch head (the commit that adds this
  note; code head `f89e5005d`); `acceptance` "target version 2.73" -> "2.75"; `evidence` += "2026-12-20: edge 1 (a refusal after the match keeps the code) was built in 2.73.0 by
  GATE-PUBLIC-HARDEN-2730 and is now also pinned through the hold; edge 2 was partly met (the card's hold row, the management's only,
  after TENANTS-GATE-PAIR-RESUME-2730 removed the 409) and is completed: the join-code answer names the hold (`held_until`; a card read before the hold
  is read again) and the join-code dialog tells the administrator until when and that the resident starts over. pilot/GATE-JOIN-CODE-EDGES (8f54e3b4e and
  558cf8461 tests first, 758f82304 and 30cc8e373 code, f89e5005d). Test server at f89e5005d: backend 21 passed, unit 28 passed,
  evidence 78 passed (3 specs x 3 sizes); six mutations caught; see docs/changes/GATE-JOIN-CODE-EDGES.md".
- `management/test_catalog.json`, `AT-GATE-JOIN-CODE-EDGES-1`: `notes` += "2026-12-20, test server, f89e5005d:
  test_gate_join_code_edges.py 8 passed, unit 3 passed, evidence 4 x 3 sizes passed; red first at 8f54e3b4e and again at 558cf8461". Evidence files:
  `smplwise_vms/backend/tests/test_gate_join_code_edges.py`, `frontend/tests/unit-gate-join-code-edges.spec.ts`,
  `frontend/tests/evidence-gate-join-code-edges.spec.ts`.

## 8. Migration and rollback

No migration, no stored data, no setting. Rollback: revert the branch's commits; an older card ignores `held_until` and an older
server leaves it out (the dialog's sentence comes from the card's own hold row, so it still shows; only the re-read is skipped).
