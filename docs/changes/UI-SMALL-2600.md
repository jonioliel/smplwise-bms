# UI-SMALL-2600 - three small UI rows checked against the 2.59 line: all three already delivered

Branch `pilot/UI-SMALL-2600`, base `origin/release/2590-all` 65412ec02. Rows: GEN-UNITS-FIELD-2490, HAND-SWITCH-HOME-PERSONAL-2490,
DOOR-TECH-HOLD-FIX-2480. `management/tasks.json` is not edited (brief rule); the lead records the outcome.

## Step 0: each row is already done on origin/release/2590-all

No product file changes in this branch; this note is the only file. Every fix commit below is an ancestor of 65412ec02
(`git merge-base --is-ancestor`).

| Row | Delivered by | Evidence in the code at 65412ec02 |
|---|---|---|
| GEN-UNITS-FIELD-2490 (units out of the label, into the field frame) | bd551962d (v2.49.0); Arabic / Russian 579652ec6 (v2.53.0); routing minutes GEN-UNITS-FIELD-2520 | `frontend/src/generator/gen-settings.ts`: every number field is `<sw-field ... unit=...>` - the shared field's unit drawn inside the input frame (CR-FIELD-UNIT-2470, `components/sw-field.ts`); the unit maps `TH_UNIT` / `RET_UNIT` / `LOG_UNIT` and the rated kW / kVA fields. No unit is left in a label. tasks.json status DONE. |
| HAND-SWITCH-HOME-PERSONAL-2490 (personal card uses the shared switch) | ca28a964d (v2.50.0, change note `HAND-SWITCH-HOME-PERSONAL-2500.md`) | `frontend/src/shell/sw-home-personal.ts`: the widget on / off row is `<sw-toggle size="sm" labelHidden in-label ...>` read with `toggled()`. The design ratchet already went down with it (hand-switch 161 -> 160; baseline now 160). The one `type="checkbox"` left in the file is the elevators "include" chooser - a chooser, kept as check boxes on purpose (HAND-SWITCH-2480 "choosers stay", and the installation's elevator settings / home editor keep the same lists). tasks.json status REVIEW (its behaviour spec needs the live devices fixture backend; see below). |
| DOOR-TECH-HOLD-FIX-2480 (hold buttons usable during the re-read) | 5efb30eb1 (v2.48.0, DOOR-TECH-REREAD-2480 on FLAKY-SWEEP-2480; change note `DOOR-TECH-HOLD-FIX-2480.md`) | `frontend/src/components/wk-door-tech.ts`: after a write, `applyAnswer` draws the answer at once; during `reread` no button is disabled (`?disabled` depends only on `running` / `live`), a press is kept by `afterRead` (busy) and runs against the fresh state. `load()` keeps the drawn view while it reads (the loading note shows only when there is no view yet), so there is no flicker. tasks.json status DONE. |

Because nothing changed, no new fail-before / pass-after test was written; the existing regression tests of each row are re-run below.

## Tests (PC, Windows, Node 24.21.0; runner busy, not used)

All at 65412ec02 in the worktree `C:\cloude\smplwise-ui-small-2600` (node_modules a junction to the 2590-all worktree). The PC was
heavily loaded (about 0.5 GB free memory), so the times are long.

| Check | Command | Result |
|---|---|---|
| App type check | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| Typecheck (tests + scripts) | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Build | `npx vite build` | exit 0 (built in 8 m 29 s) |
| Design ratchet | `python scripts/design_ratchet.py` | no count above the baseline; hand-switch 160 (baseline 160), `sw-home-personal.ts` carries 1 (the elevators chooser). Baseline not changed: no count went down in this branch. |
| Unit specs | `npx playwright test -c playwright.unit.config.ts --workers=1 tests/unit-hand-switch-home-personal-2500.spec.ts tests/unit-home-personal-first-read-2443.spec.ts tests/unit-wiskey-door-tech.spec.ts tests/unit-gen-units-arru-2530.spec.ts tests/unit-generator.spec.ts` | 58 passed |
| Page specs, demo mode (mocked backend) | `SW_BASE_URL=http://127.0.0.1:4391/ npx playwright test --workers=1 --project=desktop --project=mobile tests/evidence-gen-units-en-2490.spec.ts tests/evidence-gen-units-arru-2530.spec.ts tests/evidence-gen-units-routing-2520.spec.ts tests/evidence-wiskey-door-tech.spec.ts tests/evidence-ui-polish-2443.spec.ts` | 44 passed, 4 skipped (12.4 m). Per file: gen-units-en 3, gen-units-arru 4, gen-units-routing 6, wiskey-door-tech 18 (both DOOR-TECH-REREAD-2480 re-read tests on desktop and phone), ui-polish 4 (personal card opens with its choices; the 4 skips are the phone project, by the phone skip list) |
| Personal card captures | `SW_SHOTS=1 SW_SHOTS_PHASE=after npx playwright test --workers=1 --project=desktop tests/hand-switch-home-personal-2500-shots.spec.ts` | 4 passed (desktop / phone, light / dark) |

NOT_RUN:

- `tests/evidence-home-screen.spec.ts` (the personal card behaviour test that presses the switch): needs `SW_LIVE=1
  SW_DEVICES_FIXTURE=1` and the devices fixture backend - not demo mode, not run here. This is the gap that keeps
  HAND-SWITCH-HOME-PERSONAL-2490 in REVIEW.
- Tablet project, full suites, the lab: not in scope.

The preview server was started by Playwright's `webServer` on port 4391 and stopped with each run (port checked free afterwards).
The door-tech evidence spec writes its pictures into `docs/design/evidence/wiskey-door-tech/` (untracked); they were moved to the
private compare folder and removed from the worktree.

## Compare page

`private/planning/ui_small_2600_compare/index.html` (private, not in git): the earlier accepted before / after pictures of the generator
units (23.11) and the door technician re-read (23.11), next to pictures captured today from the release head (generator units ar / ru,
personal card desktop / phone light / dark, door technician hold list / confirmation). The personal card has no "before" picture: the
2.50 capture was never run, and building 2.49 again on this loaded PC was not done.

## Open questions

1. HAND-SWITCH-HOME-PERSONAL-2490: close it on the code evidence above plus a runner run of `evidence-home-screen.spec.ts --grep
   personal` with the devices fixture backend (a) / keep REVIEW until that run (b)?
2. The elevators "include" check boxes in the personal card: keep as a chooser (a, recommended - matches the installation settings and
   the home editor) / turn into switches too (b)?

## Rollback

Nothing to roll back in the product; revert this docs commit to drop the note.
