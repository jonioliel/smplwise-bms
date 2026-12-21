# ESLINT-TESTS-2730 - ESLint lints frontend/tests too

Branch: `pilot/ESLINT-TESTS-2730`. Base: `origin/pilot/TRAIN-2740` (`ef00e4b94`, the 2.74 train). Target: 2.75. Priority P3.
Source: registered 19.12 from DEVICES-ROLLBACK-4XX-2720 (eslint answered "File ignored" for a spec).

Until now `frontend/eslint.config.mjs` ignored `tests/**`, so a Playwright spec was never linted: a missing `await` on a
web-first assertion or a page action, the classic Playwright mistake, could only be caught by a reviewer. From this branch on
**`npm run lint` = `npm run lint:src && npm run lint:tests`**, and the tests have a config block of their own.

No product file, no text, no style, no pixel, no PNG, no backend file, no dependency (only packages already in
`package-lock.json`: `eslint` 10.13.0, `typescript-eslint` 8.72.1). No rule is turned off, no line gets an `eslint-disable`
comment, `frontend/eslint-suppressions.json` stays `{}` (no baseline, no ratchet: every report is fixed).

## The config (`frontend/eslint.config.mjs`) and the scripts (`frontend/package.json`)

| Item | What | Why |
|---|---|---|
| `files: ['tests/**/*.ts']` | a block of its own; the `src/**` block is unchanged | specs, helpers, mocks, fixtures and the harness folders are all TypeScript under `tests/` |
| Type information | `parserOptions.project: './tsconfig.tests.json'` | `tests/` is not in `tsconfig.json` (CR-TSCONFIG-SPLIT-2443), so the project service of the `src` block cannot find it; `tsconfig.tests.json` is the program `tsc` already checks for the tests (same compiler options) |
| `@typescript-eslint/no-floating-promises` | error | an `expect(locator)...` / `page.click()` without `await` is a check that never fails the test; this is the rule Playwright's own documentation recommends for TypeScript specs |
| `@typescript-eslint/no-misused-promises` | error | an `async` function where a void callback is expected (a DOM listener, `forEach`): its rejection is seen by nobody. (`page.on(...)` accepts any return, so it is not reported.) |
| `@typescript-eslint/await-thenable` | error, default options | `await` on a value that is not a promise (a synchronous `expect(value)` written as if it were a web-first assertion), and a `Promise.all` over entries that can be other than a promise |
| `no-restricted-syntax`: `test.only(...)`, `test.describe.only(...)` | error | a focused test silently drops every other test of its file (eslint-plugin-playwright's `no-focused-test`; that plugin is not installed and this row adds no dependency) |
| `linterOptions.reportUnusedDisableDirectives: 'off'` | as in the `src` block | 38 existing comments in `tests/` (35 `@typescript-eslint/no-explicit-any`, 3 `no-new-func`) name rules this config does not turn on; reporting them would be noise, not a finding |
| ignores: `tests/**` -> `tests/archive/**` | the archive stays out | `tsconfig.tests.json` excludes it, no Playwright config runs it (`testIgnore: ['**/archive/**']`), and its moved files' relative imports point one level too high (`tests/archive/README.md`) |
| `lint:src` | `eslint src --pass-on-unpruned-suppressions` | exactly the old `lint`, and the command the release gate runs |
| `lint:tests` | `node --max-old-space-size=6144 node_modules/eslint/bin/eslint.js tests --pass-on-unpruned-suppressions` | see "Two processes" |
| `lint` | `npm run lint:src && npm run lint:tests` | the row's check inside the existing command (`npm run gates` calls it too) |

The `.js` fixture `tests/fixtures/media-player-card-stub.js` is parsed by ESLint's defaults and has no rule (no type
information for JavaScript in this program); it is the only non-TypeScript file under `tests/`.

### Two processes

The first version (`fc07982ce`) made `lint` = `eslint src tests`. On the runner that process aborted twice with
`FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory` (exit 134; after 211 s at `fc07982ce`,
after 68 s at `b890325e1`). The `src` block's program (`tsconfig.json`, project service) takes 3.7 GB RSS alone, the tests
block's program (`tsconfig.tests.json`, which holds `src` as well) 4.3 GB alone, and Node's default heap there is 4288 MB.
Sharing one program (the `src` block on `tsconfig.tests.json` too) would change what the gate's `eslint src` builds; so `lint`
runs the two halves one after the other, and `lint:tests` gets a 6 GB heap ceiling (it used 3.6-5.2 GB RSS, the higher figures
with the higher ceiling) so a growing suite does not hit the limit.

### Why `allowMixedPromiseArrays` is not used

Commit `b890325e1` first answered report 3 below with the rule's option `allowMixedPromiseArrays: true` (the code is correct).
On the runner `npm run lint:tests` then stopped after 21 s with "Oops! Something went wrong!": typescript-eslint 8.72.1
(`await-thenable.js`, `getValueTypesOfArrayLike`) asserts "number index type should exist on an array-like" and `any` has none
(`tests/evidence-multiselect-box.spec.ts:40`, a `Promise.all` over a `.json()` result). Commit `b07e1edf4` returns the rule to its
default options, and `ed5b4798b` fixes the spec instead. If a later typescript-eslint fixes the crash, the option can be
reconsidered; nothing depends on it.

## Per report

Before the fix (the config alone, `fc07982ce`; the same config ran first at the base as a draft): **3 reports in 1785 linted
files under `tests/`** (1784 `.ts`, 1 `.js`), one per typed rule; `test.only` / `test.describe.only`: 0. After the fix: **0**.

| # | File : line (before) | Rule | Fix | Behaviour |
|---|---|---|---|---|
| 1 | `tests/owner28/owner28-playback.owner28.ts` :59 (`ws.onMessage(() => { ...; ws.close(); })`) | no-floating-promises | `void ws.close()` (`ed4edfc1d`) | Unchanged: the same statement in the same synchronous handler; it never waited for the close and still does not (a WebSocketRoute's `close()` returns a promise). |
| 2 | `tests/evidence-pointer-lock.spec.ts` :93 (`c.addEventListener('pointerdown', async () => {...})` inside `page.evaluate`) | no-misused-promises | the listener is a plain function that starts the same async body as an IIFE marked `void` (`1f0df87dd`) | Unchanged: the body runs synchronously up to the same first `await` inside the click's user activation (pointer lock needs it), resolves the same verdict, and a rejection is unhandled exactly as before. The spec ran at the base and at the fix: 4 passed both times (Results). |
| 3 | `tests/smoke-skincomp-297.spec.ts` :26 (`await Promise.all([...box.querySelectorAll('*')].map((e) => e.updateComplete))`) | await-thenable (`invalidPromiseAggregatorInput`) | `... .updateComplete ?? Promise.resolve()` (`ed5b4798b`) | Unchanged: for a probe element that is not a Lit element the entry was `undefined`, which `Promise.all` turns into a settled promise itself; the entry is now that settled promise. The spec ran at the base and at the head (Results). |

## Results

All on the runner (16 cores, 14 GB), in this row's own worktrees `~/work/ESLINT-TESTS-2730-<sha>`, through `~/work/slotb.sh`;
no gate ran meanwhile (`gate_status.json`: `pass`, the 2.73 gate of 19.12, checked before each job). Nothing heavy ran on the PC.
The worktrees and output files were removed after the last job (`~/work/pilot-ESLINT-TESTS-2730` is the push entry check's own).

| # | Commit | Command (in `frontend/`) | Result |
|---|---|---|---|
| 1 | base `ef00e4b94` + the draft config (= `fc07982ce`'s) | `node node_modules/eslint/bin/eslint.js tests -f json` | exit 1: **3 reports**, 1785 files; 77 s, 4.3 GB RSS |
| 2 | `fc07982ce` (red) | `npm run lint` (then `eslint src tests`) | exit 134, heap out of memory after 211 s (see "Two processes") |
| 3 | `b890325e1` | `npm run lint` (then `eslint src tests`) | exit 134, heap out of memory after 68 s |
| 4 | `b890325e1` | `node node_modules/eslint/bin/eslint.js src --pass-on-unpruned-suppressions` (the gate's command) | exit 0; 50 s, 3.7 GB RSS |
| 5 | `b890325e1` | `npx tsc --noEmit -p tsconfig.tests.json`; `-p tsconfig.scripts.json` | exit 0; exit 0 |
| 6 | `b890325e1` and base `ef00e4b94` | `SW_BASE_URL=<vite dev> npx playwright test tests/evidence-pointer-lock.spec.ts --project=desktop --workers=4` | **4 passed** at both |
| 7 | `fc07982ce` (red) | `node --max-old-space-size=6144 node_modules/eslint/bin/eslint.js tests --pass-on-unpruned-suppressions` | exit 1: **3 problems** (the 3 above); 115 s, 5.1 GB RSS |
| 8 | `e657e3989` | `npm run lint:src` | exit 0; 53 s, 3.7 GB RSS |
| 9 | `e657e3989` | `npm run lint:tests` | exit 2: the `allowMixedPromiseArrays` crash (see above) |
| 10 | `e657e3989` | `npx tsc --noEmit -p tsconfig.tests.json`; `-p tsconfig.scripts.json` | exit 0; exit 0 |
| 11 | `b07e1edf4` | `npm run lint:tests` | exit 0, no report; 54 s, 5.2 GB RSS |
| 12 | `b07e1edf4` | **`npm run lint`** (the row's check) | **exit 0** (`lint:src` then `lint:tests`, no report); 101 s in all, 5.2 GB RSS at most |
| 13 | `b07e1edf4` | `npx tsc --noEmit -p tsconfig.tests.json`; `-p tsconfig.scripts.json` | exit 0 (49 s); exit 0 |
| 14 | `b07e1edf4` | probe: a scratch `tests/zz-eslint-probe-2730.spec.ts` (removed after), linted alone | exit 1, **9 reports, exactly on the 9 lines that must be reported** (lines 3-11: `test.only`, the un-awaited assertion, `await 5`, both entries of `[1, 2]`, the `forEach`, the `undefined` entry, the old report-3 form, `test.describe.only`); **0 on the lines that must stay quiet**, no crash |
| 15 | `b07e1edf4` and base `ef00e4b94` | `SW_BASE_URL=<vite dev> npx playwright test tests/smoke-skincomp-297.spec.ts --project=desktop --workers=1` | **3 passed** at both |

The probe's lines that must be reported: `test.only`, `test.describe.only`, an un-awaited `expect(locator).toBeVisible()`,
`await 5`, `Promise.all([1, 2])`, an async `forEach` callback, `Promise.all([page.title(), undefined])` and the old form of report 3.
Lines that must stay quiet: an awaited web-first assertion, `Promise.all([page.title(), Promise.resolve()])`, the new form of
report 3, `Promise.all(x)` with `x: any` (the crash case), `void page.title()`, a synchronous `expect(1).toBe(1)`, `test.skip`,
`test.describe.serial`.

NOT_RUN:
- `npm run lint` on the PC (Windows): not run, the PC had about 4 GB free and the tests half needs about 4-5 GB. Only the
  invocation was checked there (`node --max-old-space-size=6144 node_modules/eslint/bin/eslint.js --version` -> v10.13.0 through
  `cmd`, and `--print-config` for a test file and a `src` file). Command: `cd frontend && npm run lint`.
- `tests/owner28/owner28-playback.owner28.ts` (report 1) in a browser: its config is `playwright.owner28.config.ts`, the WisKey
  media reproduction, and no WisKey work runs on the runner today. The change is `void` before an expression statement, which runs
  the same. Command: `cd frontend && npx playwright test -c playwright.owner28.config.ts`.
- The release gate: it still lints `src` only (below), so nothing in it changes.

## What is not in this row

- **The release gate still lints `src` only.** `scripts/gate/release_gate.py` (`fe_lint_start`) runs `node eslint.js src
  --pass-on-unpruned-suppressions` itself and does not call `npm run lint`; the acceptance of this row is `npm run lint`. Linting
  `tests` in the gate means a second background process (one process runs out of heap, above) with its own budget, its selftest
  and a second item name next to `FE_LINT_IDENT`: a gate-engine change, left to the lead (question 1 of the report).
- eslint-plugin-playwright (rules such as `no-wait-for-timeout`, `prefer-web-first-assertions`, `no-conditional-in-test`) would need
  a new dependency and would report much of the current suite; not in this row.

## Rollback

Revert the row's commits (`fc07982ce`, `ed4edfc1d`, `1f0df87dd`, `b890325e1`, `e657e3989`, `ed5b4798b`, `b07e1edf4`) and this
note. Nothing else depends on them.

## Registry lines for the lead

- `ESLINT-TESTS-2730` (2.75, P3) -> **REVIEW**: `npm run lint` = `lint:src` (the old command) then `lint:tests` (eslint `tests/`,
  6 GB heap ceiling; one process for both ran out of heap); a `tests/**/*.ts` block typed through `tsconfig.tests.json` with
  `no-floating-promises`, `no-misused-promises`, `await-thenable` and no `test.only` / `test.describe.only`; `tests/archive/**`
  ignored. 3 reports before, 0 after, all three fixed in the specs without a change in what they check; no rule off, no disable
  comment, no suppression. Files: `frontend/eslint.config.mjs`, `frontend/package.json`,
  `frontend/tests/owner28/owner28-playback.owner28.ts`, `frontend/tests/evidence-pointer-lock.spec.ts`,
  `frontend/tests/smoke-skincomp-297.spec.ts`, this note. No dependency, no product file.
- test_catalog: `AT-ESLINT-TESTS-2730-1` - `cd frontend && npm run lint` exits 0 with `tests/` linted (red: 3 reports at
  `fc07982ce`; green at `b07e1edf4`), runner; plus the probe of Results row 14.
