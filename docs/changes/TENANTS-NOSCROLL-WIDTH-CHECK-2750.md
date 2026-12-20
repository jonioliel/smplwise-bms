# TENANTS-NOSCROLL-WIDTH-CHECK-2750 - the no-scroll evidence also checks the page is never wider than the window

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-NOSCROLL-WIDTH-CHECK-2750`, from `origin/pilot/TRAIN-2750` 4638984da |
| Status | Tests only, no product code. The new check passes on the base (327 passed, 3 skipped, 0 failed), so there is no sideways scroll today; the 1 px mutant is caught |
| Next step | The row goes to REVIEW; the residents' first-screen spec on the test server after the gate |

## Finding

The 2690 and 2740 no-scroll evidence read the sideways overflow as `scrollWidth - clientWidth <= 1` (or `- innerWidth <= 1`). One
pixel of allowance means a single element one pixel too wide passes. So the gap was not a missing width check but a width check too
loose to see a one-pixel mutant. The check now has no allowance.

## What changed

* `frontend/tests/helpers/no-sideways-scroll.ts` (new): `expectNoSidewaysScroll(page, where)` asserts
  `document.documentElement.scrollWidth <= innerWidth` and the same for `document.scrollingElement`. It is one shared helper.
* Called, beside the checks that were already there (they stay), in the places that check a screen, dialog or page does not scroll
  (the sizes and languages those specs already run, 1440x900, 1024x768 and 390x844):
  `evidence-tenants-board`, `-inbox`, `-messages` (2 places), `-privacy`, `-settings-answers-a`, `-shell`, `-file`, `-payments`,
  `-residents`, `-invite`, `-structure` (all 2690), `evidence-tenants-unit-kind-parking` (2 places), `-committee` and
  `-committee-stepup` (2740), and `evidence-resident-answers-a-2690`.
* Already strict (`<= 0` against `innerWidth`), left as they are: `evidence-resident-2690`, `-inquiries`, `-payments`, `-privacy`
  and `evidence-resident-committee-2740`.

## Tests

| What | Where | Result |
|---|---|---|
| The 14 `evidence-tenants-*2690/2740` files, 3 projects, `--workers=2`, built `dist` of this branch, on the PC through run_heavy | `npx playwright test <the 14 files> --workers=2` with `SW_BASE_URL=http://127.0.0.1:4391/` | 327 passed, 3 skipped, 0 failed |
| `tsc --noEmit -p tsconfig.tests.json` | PC, run_heavy | exit 0 |
| `eslint` on the changed files | PC, run_heavy | exit 0 (0 errors; the config ignores `tests/`, so it checked nothing there) |
| Mutation: `html::after` 1 px wider than the window added to `dist/index.html` | PC, run_heavy | 160 failed, 167 passed, 3 skipped: the mutant is caught in all 14 files, and every failure names the new check ("the document is not wider than the window"). The 167 passing tests do not call a no-scroll check. `dist/index.html` restored afterwards |
| `evidence-resident-answers-a-2690` (own config, needs `npm run build:resident`) | NOT_RUN | `npm run build:resident && npx playwright test -c playwright.resident.config.ts tests/evidence-resident-answers-a-2690.spec.ts --workers=2` |

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-NOSCROLL-WIDTH-CHECK-2750`:

* `status`: `REVIEW`
* `evidence`: `2026-12-20: branch pilot/TENANTS-NOSCROLL-WIDTH-CHECK-2750, tests only (ce593b7da). The 2690/2740 no-scroll evidence read
  the sideways overflow with a 1 px allowance; a shared helper now asserts scrollWidth <= innerWidth with none, called in 15 files.
  PC through run_heavy: base 327 passed, 3 skipped, 0 failed; tsc tests exit 0. Mutation (a 1 px wider html::after): 160 failed, 167 passed, 3 skipped, caught in all 14 files. Not run: the residents'
  first-screen spec (own config), the test server, the full gate. Change note docs/changes/TENANTS-NOSCROLL-WIDTH-CHECK-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-NOSCROLL-WIDTH-CHECK-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `ce593b7da`
* `evidence`: `["docs/changes/TENANTS-NOSCROLL-WIDTH-CHECK-2750.md"]`
* test files: `frontend/tests/helpers/no-sideways-scroll.ts` and the 15 specs above
