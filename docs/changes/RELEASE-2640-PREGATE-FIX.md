# RELEASE-2640-PREGATE-FIX - the test failures of the 2.64.0 pre-gate

Gate: `release/2640-all @ 7a243d260` (pre-run 2640p1 on the runner, full tier, finished 13.12 20:07 local). Branch
`pilot/RELEASE-2640-PREGATE-FIX`, cut from `5ab41534e` (the train's local head: 7a243d260 + H265-FIRST + the SW-TOGGLE follow-up).
Not in this branch: the wall-performance spec (its own agent), the release-check / bundle-version hard failures (the version bump of
phase B), the three flaky rows (passed alone).

## Failures, causes, changes

| # | failure | cause | change |
|---|---------|-------|--------|
| 1 | `test_get_routes_read_conn.py::test_converted_get_answers_while_the_write_lock_is_held` `[GET /recording-proof/certificate.pdf]`, `[GET /reports/handover.pdf]` (failed twice: 500 `database_busy`) | Both routes already read on the request's READ connection and write their one audit row on success through `db.write_aside` - the test's `AUDITS_ON_SUCCESS` case, whose side transaction waits for the write lock by design. They were not listed. On a Windows PC the PDF engine is missing: the routes answer 503 before the audit and the held lock never shows (so the branches' PC runs passed). On the Linux runner the PDF renders, the row waits for the held lock for `BUSY_TIMEOUT_S` and the request ends in 500. Reproduced on the PC with a stub renderer (`set_renderer`): the same two 500s. | No route change. An audited PDF never leaves without its row (fail closed), so the row is not written fire-and-forget; that is the existing design (the other audited downloads, and `VIEWING-REPORT-2640`'s `viewing.pdf`, are in the same set). The two routes join `AUDITS_ON_SUCCESS` through a block of their own (`AUDITED_PDFS`, after `WRITES_ASIDE_HERE`; the set's literal is untouched, so the VIEWING-REPORT merge stays clean). New test `test_audited_pdf_routes_record_their_row_aside_and_never_hand_out_an_unaudited_pdf` gives both routes a PDF engine on every machine: 200 with no write request connection and the row written through `db.write_aside`; under a held lock (wait shortened to 1 s) no PDF is handed out (retryable `database_busy`) and no second row is written. |
| 2 | `unit-uxfix-rtl.spec.ts:60` (3 projects) "no source line pairs a Hebrew string with U+203A" | `i18n/recording-proof.ts:53` (RECORDING-PROOF-2640): the Hebrew `off` text used the forward U+203A in its settings path. `i18n/lang/en/i18n/msg/api-video.ts:79` (H265-FIRST-2640): the Hebrew key already used U+2039, its English value on the same line used U+203A. Neither mirrors a server text (the backend sends no such sentence; `H265_ADMIN_HINT` is built in the frontend with `tr`), so `MIRRORS_SERVER` does not apply. | The Hebrew text uses the shared left-pointing U+2039 (`CRUMB_SEP`); the English value of the Hebrew-keyed line uses ">" (the RELEASE-2600-ALL precedent for these tables). |
| 3 | `evidence-site-handover-2640.spec.ts:164` [tablet] the register: `table.scrollWidth - clientWidth` 144 > 1; `:265` [tablet] the handover tab: the shell scrolls 172 px | The tablet project (1024x768) was never run for the row (SITE-HANDOVER-2640 notes: NOT_RUN). Both breakpoints of the screen are viewport media queries at 1023/1024 px: at 1024 the screen draws its two columns and `sw-table` shows every optional column (supplier note, serial), while the shell has already stacked the settings column into a search row above the page (up to 1100 px) - so the register card is about 584 px wide for a table that needs about 730, and the page starts about 56 px lower. Vertically the page was a fixed layout tuned to 1440x900 ("fitted with nothing to spare", TAB_ROWS = 7): the 673 px report card and a 7-row register do not fit 768 px (nor 1366x768). | See "The tablet layout" below. |

## The tablet layout (`screens/system-handover.ts`)

From 1024 px (the two columns) the page takes the height the shell gives it, as the row's readiness tab does (`:host` / `sw-page`
`block-size: 100%`, `.layout` `flex: 1 1 0`): the document and the shell never scroll. The rest is measured, not guessed (`fit()`,
run in the same task as each render and again when the layout's size changes):

- **Sideways:** the register's `sw-table` loses the component's fixed 560 px floor (`--sw-table-min: 0px`): on the tablet the card is
  narrower than 560 px, so the floor alone kept the table scrolling sideways whatever it showed (the first fix round still measured
  16 px with both optional columns out). The columns' own widths decide, and while the table is wider than its card the fit steps,
  one step per measure: 1 the supplier note steps out; 2 the long cells (name, serial) end in their ellipsis earlier and the report
  column gives the register 20 px; 3 the serial steps out (last resort). The edit dialog still shows every field. Measured (probe, not
  committed): at 1024x768 one step (the supplier note out; the table is 544 px in a 544 px card: device 113, installed 95, warranty
  130, serial 150, edit 55); at 1440x900 no step (all six columns, 724 px). The fit measures again when a web font lands (`document.fonts` `loadingdone`) or the
  table's own box changes, and a measure for a state that already moved on is dropped (two passes never take two steps at once).
- **Rows:** the register pages as many rows as its card holds, at most `TAB_ROWS` / `ROWS_PER_PAGE` (1440x900 keeps 7; 1024x768
  pages 3, with the pager); the first row of the page stays in view when the count changes.
- **The report card** is a fixed set of lines; it scrolls inside its own column only when the screen is shorter than the card (1024x768,
  1366x768), the readiness tab's rule for its checklist. At 1440x900 it fits and nothing changes. Below 1024 px (the stacked layout and
  the phone) nothing changes.

Open for the owner (design, not done here): at 1024x768 and 1366x768 the report card's download button is below the fold of its
column. A compact report card for short screens (a one-line KPI row, the hint under the button folded) would make it fit without the
inner scroll.

## Pixel / visual items of the gate (verdicts, nothing changed here)

All three are intended changes of rows already in the train; none is a defect. Each needs its baseline re-taken on the runner (Linux
baselines), not a code change.

| item | diff | verdict |
|------|------|---------|
| `pixel-onboarding-2530.spec.ts:149` onboarding row, 1440 | the page heading reads "מוכנות ומסירה" (was "מוכנות ההתקנה"), the new tab strip ("מוכנות ההתקנה" / "דוח מסירה ופנקס ציוד") pushes the content down, the settings-column row is renamed | intended - SITE-HANDOVER-TABS-2640 |
| `pixel-onboarding-2530.spec.ts:142` support page light, 1440 (170 px) | only the settings-column row label ("מוכנות ההתקנה" -> "מוכנות ומסירה") | intended - SITE-HANDOVER-TABS-2640 |
| visual `settings-diagnostics/ready/dark/desktop` (run and retry, same diff) | the baseline (506281bf5, RELEASE-2600-ALL) predates the settings column regrouping of SETTINGS-NAV-ROOM-2610 (the maintenance rows in their own group "תחזוקה ואבחון") and the row rename above; the page's own content is identical | intended - SETTINGS-NAV-ROOM-2610 + SITE-HANDOVER-TABS-2640; re-take with `node scripts/visual.mjs accept --screens settings-diagnostics` on the runner |

## Tests

Run on the PC (Windows, Python 3.12 venv, Node 24, a private `vite preview` port; Playwright `--workers=2`), on this branch:

- Backend, one process: `tests/test_get_routes_read_conn.py` (whole file) + `tests/test_recording_proof_2640.py` +
  `tests/test_site_handover_2640.py`: **823 passed, 3 skipped** (the real PDF engine tests: `fpdf` / `pymupdf` are not installed on
  the PC; the runner has them), 0 failed. Before the fix, the same two routes with a stub renderer under a held lock: 500
  `database_busy` (reproduced).
- `evidence-site-handover-2640.spec.ts`, tablet: **7 passed** (the two failed tests included; a copy of the spec beside the geometry probe passed 7/7 again). Desktop + mobile:
  **13 passed, 1 skipped** (`:309` skips the phone: the settings column search is a desktop column). The first fix round (columns only, the 560 px floor kept) still failed `:164` on the tablet (16 px): that is how the
  floor was found.
- `unit-uxfix-rtl.spec.ts`, desktop + tablet + mobile: **42 passed** (14 per project).
- `unit-site-handover-2640.spec.ts` (unit config): **14 passed**.
- `tsc --noEmit -p tsconfig.json` (the app): clean. `npm run typecheck` (tests + scripts): clean. `eslint src/screens/system-handover.ts`: clean.
- Earlier on this branch (after the i18n fix, before the layout): `unit-uxfix-rtl.spec.ts` alone (unit config) 14 passed.

NOT_RUN here: the full gate (the runner, overnight), the real PDF engine on the PC, the other specs of the screens around the row.
