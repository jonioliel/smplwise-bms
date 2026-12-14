# RELEASE-2641-ALL - 2.64.1, the follow-up release of 2.64.0

Prepared on 2026-12-14. Branch `release/2641-all` (local `train/2641-all`, worktree `C:\cloude\wt-2640next`; `frontend\node_modules` is a
junction, removed only with `cmd /c rmdir`), cut from the tag `v2.64.0` (`c03cca630`). Six rows, four merged so far. No row adds a
migration (the last one stays `0239`), changes the bridge integration (0.10.12), `frontend/package.json` or the lock file. One full gate,
started by the lead after step 2. No tag, `main` and `addon` untouched, no install, no site or device contact.

**State: step 1 (four rows) prepared and pre-checked; step 2 (section 6) starts when the lead has merged the last two rows.** The
committed `www` / `www-public` are the 2.64.0 build until then, so `release_check.py` fails on the two UI-bundle rows and the tag.

## 1. Contents

| # | row | head | merge | what |
|---|---|---|---|---|
| 1 | `ALARM-FOLLOWUPS-2641` | `8893b42e5` | `5db1c22ba` | The incident pill covers nothing of the first row (`shell/pill-reserve.ts` measures the room), the live event mode's words, calls and jump left the entry chunk, px literals of the procedure became tokens |
| 2 | `REPORTS-FLAKES-2641` | `a1e328fd2` | `159978fe2` | The recording proof can be chosen in the monthly report, an English report on a Hebrew page is English; the causes of three tests that failed only in full gates (`unit-palettes:253`, `unit-mfa-reset-channel-ui-2520:104`, `test_route_cache`) |
| 3 | `HANDOVER-FIX-2641` | `9eb6c4b04` | `e8b43f162` | The site handover PDF: Hebrew camera cards, whole cards, page numbers on one line, no hardware addresses or people's devices, no false time zone / connection findings, grouped open issues |
| 4 | `KIOSK-WALL-2641` | `ce2e163af` | `85c941e1c` | The kiosk wall and the wall display make room on a device short of decoding; a lost camera comes back and is asked for less often |
| 5 | `RECORDER-DOWN-2641` | not merged (`deadde3f6` when this was written; the row goes on) | - | One verdict about a recorder that does not answer, by name; checked live video; one alert; cameras not left online |
| 6 | `PROOF-FIX-2641` (contains row 2) | not merged (`9cf361c4e` when this was written; the row goes on) | - | The strict check for cameras that record around the clock, one alert per cause, the first check at the check hour, "still filling" |

Routes: none added or removed (2046, as 2.64.0). Wire types: no change from rows 1-4 (`gen_wire_types.py --check` 0); rows 5 and 6 change
`wire/health.py` (comments), `wire/recording_proof.py` and `wire/recording_certificate.py` (new fields).

## 2. Merge log

Rows 1-4 were merged by the lead with `--no-ff`, in the order of the table, without conflicts. Then on the release branch:

| commit | what |
|---|---|
| `4f8c2be4d` | Version 2.64.1 (`config.yaml`, Dockerfile label, backend `__version__`), the CHANGELOG section, the date of 2.64.0, `contracts/API_INVENTORY.md` regenerated (only the version line changed) |
| `ee1998db3` | Registry (section 5) |
| `fb7b2091f` | Design ratchet px-literal 25527 -> 25506, measured |
| `e428ee394` | Entry budget measured on the combined tree; `layout-alarm-pill-2641` runs on all three projects in the gate |

Known for the last two merges (from the rows' notes, not tried here):

- `tests/fixtures/health_report_char_2450.json` was recorded by HANDOVER-FIX and by RECORDER-DOWN: take either side and record it once,
  `SW_RECORD_CHAR=1 python -m pytest tests/test_health_report_char_2450.py` from `smplwise_vms/backend` (HANDOVER-FIX's note, section 4, says
  what may differ).
- PROOF-FIX contains REPORTS-FLAKES (`a1e328fd2`), so that part is already here.

## 3. Version and CHANGELOG

- 2.64.1 in the four places of the 2.64.0 bump (`1933bf491`). The section is written from all six change notes, Hebrew and English; the lines of
  rows 5 and 6 come from their drafts and are checked again after the merge. Dated 2026-12-17 (the lead's date). Row names are left out of the text.
- 2.64.0 is dated 2026-12-14, the day it was published; the file said 2026-12-12.
- The "What's new" card reads the section: 15 items (5 improved, 10 fixed), each in both languages, nothing cut.

## 4. Baselines, measured on the combined tree

| what | 2.64.0 | rows alone | combined (rows 1-4) |
|---|---|---|---|
| px-literal (`design_ratchet.py`) | 25,542 | ALARM 25,527; REPORTS 25,521 | **25,506**; the other seven counts are at their baseline |
| entry chunk, gzip / raw (`vite build`, Linux runner) | 672,413 / 2,301,674 | ALARM 663,829 / 2,277,925 | **664,890 / 2,281,031** |
| entry budget | 680,000 / 2,325,000 (1 %) | 698,000 / 2,392,000 (5 %) | **699,000 / 2,396,000** (5 %) |
| unused exports | baseline | - | OK, nothing outside the baseline |
| wire types | - | - | no difference |
| API inventory | 2046 routes | - | 2046 routes |

## 5. Registry

New rows `ALARM-FOLLOWUPS-2641` (three requirements and tests), `REPORTS-FLAKES-2641`, `HANDOVER-FIX-2641`, `KIOSK-WALL-2641`: REVIEW with their
merged head. `RECORDER-DOWN-2641`, `PROOF-FIX-2641`: REVIEW, "not merged yet". `RELEASE-2641-ALL`: IN_PROGRESS. Every catalog record is NOT_RUN.
`project_status.py --write` PASS (957 tasks, 1073 requirements). The rows of 2.64.0 keep their status.

## 6. Step 2, after the last two merges

1. CHANGELOG and registry: compare with the final notes of rows 5 and 6, their heads and merges.
2. Measure again: `design_ratchet.py`, entry chunk and budget, unused exports, wire types, API inventory, the English ratchet.
3. Re-check: the static gates, the unit lane, the backend files and specs of rows 5 and 6 with the files they share with rows 1-4.
4. UI rebuild on the runner (`npm run build:addon`), one commit `release: 2.64.1 - rebuilt UI at <sha>`, then `release_check.py` (only the tag may fail).

## 7. Pre-check results

Linux runner, checkout `~/work/r2641p` (the pictures under `docs/` left out).

At `e428ee394` (rows 1-4):

| check | result |
|---|---|
| backend lint, spec lint, design ratchet, wire types, API inventory | 0 findings / at baseline / no difference |
| tsc (app, tests, scripts), eslint, lazy tags, unused exports | exit 0 |
| `vite build`, entry budget | exit 0; section 4 |
| node unit lane, whole | 6648 passed, 34 skipped, 0 failed |

The browser specs, the pixel lane and the backend files are running; this section is completed with the final tree.

## 8. Decisions

- **The gate's spec header rule.** The gate reads "one project" in a spec's header comment as "run on one project only", and "phone project"
  contains those words. `layout-alarm-pill-2641` was planned for desktop only, so its tablet and phone cases would not have run. The comment
  was reworded. Eight released specs have the same wording and have been planned for one project since they were written
  (`a11y-sweep-2490`, `evidence-automations-list`, `evidence-ha-events`, `evidence-kavarnit`, `evidence-media-players`, `evidence-pwa-push`,
  `evidence-system-multimedia`, `evidence-tickets-delete`); not changed here: it is a fault of the gate's rule
  (`scripts/gate/release_gate.py` `classify`, `one project` without a word boundary) and belongs in an engine change with its own check.
- The budget margin is 5 % as the lead asked. The ceiling (699,000) is higher than that of 2.64.0 (680,000 at 1 %) although the entry is smaller.

## 9. Limits

- Not run here: the release gate, the whole backend suite, the whole evidence lane.
- The limits of each row are in its own note; nothing in 2.64.1 was tried on a real recorder, wall tablet or installation.

## 10. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`) and its CHANGELOG lines by hand; after reverting ALARM-FOLLOWUPS or
REPORTS-FLAKES the px baseline and, for the first, the entry budget are measured again. An installation goes back to 2.64.0 with the backup whose
note reads "before upgrade 2.64.0 -> 2.64.1"; there is no migration to undo.
