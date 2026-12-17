# WISKEY-REFUSAL-HE (2.70)

## State and next step
Code, specs and unit fixes are on branch `pilot/WISKEY-REFUSAL-HE` (from `origin/release/2670-all`). Still to run: the re-run of the 4 fixed unit specs and the three-view evidence run (NOT_RUN, see Results). Next: refresh nothing (no pixel
baseline of this row exists); the lead merges the branch into the train.

## Problem
When WisKey refused an action (opening a door, a door check, pairing, station operations) Arx printed WisKey's English code
(`rate_limited`, `device_busy` ...) inside the Hebrew sentence or on its own line.

## Root cause
1. The backend builds some refusal sentences with the code inside (`WisKey דחה את הפקודה ({code}). לפי WisKey היא לא בוצעה.`,
   `WisKey סירב: <reason> ({code}).` ...) and the client printed `user_message` as is (`describeError`).
2. Several per-screen reason tables ended with `?? code`, so a code without an entry was printed raw (station operations, door technical
   writes, schedule editor, conflicts/alerts panel).
3. A few panels printed the code on its own line (`<code>`) beside the message.

## What changed (display only; no permission, outcome or door logic touched)
- `frontend/src/api/wiskey-refusal.ts` (+ English pack `i18n/lang/en/api/wiskey-refusal.ts`, registered in `i18n/lang/en.ts`): the
  catalogue of known WisKey codes (Hebrew and English), `wiskeyRefusalText`, `wiskeyReasonText`, `wiskeyRefusalOf`,
  `wiskeyRefusalTechnical`. A known code reads as its own sentence; an unknown code reads as one general sentence ("WisKey refused the
  action for a reason Arx does not recognise").
- `api/client.ts describeError`: when an error answer's sentence carries `details.wiskey_code`, the catalogue's sentence replaces it
  (language of the page). A sentence that does not carry the code (the server's own specific words) is untouched.
- `api/door-result.ts`: a refusal now also carries `technical` (the code) for a folded block; the `text` never has it.
- Fallbacks `?? code` replaced by the catalogue's general reason: `api/station-ops.ts`, `api/door-tech.ts`, `i18n/schedule-editor.ts`,
  `components/wk-triage-panel.ts`.
- `components/wiskey-technical.ts`: a closed one-line `<details>` ("Technical details") holding the code; used by the conflicts/alerts
  panel (result and review error), the bridge-key card's service-grant refusal and the installer's maintenance job rows.

## Tests
- `frontend/tests/unit-wiskey-refusal-he-2700.spec.ts` (6 tests): unknown code is general Hebrew, known code has both languages, every
  catalogue entry has Hebrew and English with no code, a sentence without the code is kept, the door result has no code in `text`, the
  reason fallbacks never return the code.
- `frontend/tests/evidence-wiskey-refusal-he-2700.spec.ts`: the incoming-call banner and the home door with a refused release, no code
  in the line (desktop, tablet 1024x768, phone). Pictures: `docs/design/evidence/WISKEY-REFUSAL-HE/` (SW_SHOTS=1).
- Order note: the unit spec was written first, but its first run was queued behind other agents and started after the code existed, so
  a red run was not observed.

## Results
- Unit batch (13 files, 137 tests) at the first commit state: 125 passed, 8 skipped, 4 failed. The 4 failures were old assertions that pinned
  the raw code (door-result, door-tech, station-ops) and the Hebrew-literal lint (the new catalogue file was not on its own-catalogue
  list). Fixed in the specs (they now pin the general reason) before the commit; the re-run is below.
- `tsc --noEmit -p tsconfig.json`: clean. eslint on the 10 changed source files: clean.
- RE-RUN of the 4 fixed specs: NOT_RUN (the PC-wide heavy queue was held by other agents for hours; the job was withdrawn).
- vite build and the evidence spec `evidence-wiskey-refusal-he-2700.spec.ts` (desktop, tablet 1024x768, phone): NOT_RUN for the same
  reason. No screenshots exist. Command: `SW_SHOTS=1 SW_BASE_URL=http://127.0.0.1:4871/ npx playwright test tests/evidence-wiskey-refusal-he-2700.spec.ts --project=desktop --project=tablet --project=mobile --workers=2` after `npx vite build`.
- Backend tests: NOT_RUN (no backend change).

## Not covered / follow-up
- Hebrew sentences the backend builds with the code inside while `details.wiskey_code` is absent are not detected (none found).
- Toasts cannot hold a folded block, so a refusal toast shows the sentence only; the code stays in the audit log.
- Arabic and Russian packs have no entry yet (they fall back to Hebrew like other new catalogues).

## Train gate tr2700r1 follow-up (17.12, branch `fix/2700-gate`, merged into `release/2700-all`)
- **Defect found by the gate** (`evidence-wiskey-capture.spec.ts:297`, the fixture WisKey): an answer with an UNKNOWN outcome (504
  `intercom_outcome_unknown`, "WisKey did not confirm the command (<code>). It may ...") names WisKey's code in its sentence, so
  `describeError` replaced it with the refusal sentence "WisKey refused the action ... The action was not done" - a false "nothing
  happened" on a physical action (card capture start, people writes, any unknown outcome read through `describeError`).
  Fix: `wiskeyRefusalOf` keeps an unknown outcome's own sentence and only takes the code out of it; a sentence that was only the code
  reads as the new general sentence `ui_unknown` ("WisKey did not confirm the action. It may or may not have been done - check before
  trying again", Hebrew and English). Refusals are unchanged. Regression test: `unit-wiskey-refusal-he-2700.spec.ts` (the 7th test;
  red before the fix, green after).
- `unit-akuvox-unlock-2621.spec.ts:104` pinned the stub sentence `msg <arx code>`; the stub names WisKey's code
  (`msg intercom_release_preflight_failed` holds `release_preflight_failed`), so it now reads as the catalogue's words, as designed. The
  spec expects `describeError`'s reading and that the line never holds the code.
- `pixel-wiskey-r8-2520.spec.ts` (classic and domus, refused): the line "the code WisKey returned: Unauthorized" became the closed
  "Technical details" fold, as this row intended; the baselines were refreshed on the runner (the note above said no baseline of this
  row existed - these four did).
- `evidence-wiskey-refusal-he-2700.spec.ts`: the toast is measured after `settle(page)` (the gate's spec lint).
