# REPORTS-FLAKES-2641 - the recording proof in the monthly report's section choice, and three tests that failed only in full gates

Branch `pilot/REPORTS-FLAKES-2641` from tag `v2.64.0`. Not merged. Two independent parts, in separate commits. No device, no site, no
installation was touched; every test uses fakes or a mocked wire contract.

## Part A - the monthly building report

### A.1 The recording proof can be chosen and left out

The server builds a `recording` section since 2.64.0 (RECORDING-PROOF-2640), but the frontend's `SECTION_IDS` did not know it. A manager
could not untick it, the preview drew nothing for it, and the settings line "new sections were added - choose whether to include them"
never went away: the settings screen sends the list of the sections it knows, `recording` was never in it, so the server kept it on hold.

- `src/api/insights.ts`: `recording` in `SectionId` and `SECTION_IDS` (the server's order, between `uptime` and `waste`), and its data type.
  Not in `LEGACY_SECTION_IDS`: a choice saved before this version picks the section up once on the screen; the e-mail still waits for a
  saved choice (INSIGHTS-HOLD-2580).
- `src/insights/report-preview.ts`: the preview body. Four figures (cameras, gaps, below the target, unknown nights), the month's nights,
  one table row per camera with the PDF's columns, the "all clean" line, the note. On a phone the table keeps camera, gaps and days kept, the
  two columns that carry the problem marks, and nothing is cut off.
- `src/insights/model.ts`: a "recording gaps" figure when fewer than four figures exist; a month with only a recording section is not empty.
- Hebrew and English strings, the PDF's own words.
- Guard: `unit-insights` compares `SECTION_IDS` and `LEGACY_SECTION_IDS` with the tuples in `insights_common.py`, so the next section the
  server adds cannot be forgotten on the screen.

### A.2 An installation without a proof behaves like every other empty section

Owner rule 13.12: an empty section has no row and no box; it is named once in the closing line.

- The proof switched off: `section_gate` answered `switch_off`, so the report listed the section under "not included" with a reason. It now
  answers `no_data`.
- A month in which no night was checked (the month before the proof existed): `has_data` looked at `totals.days`, which counts the
  month's calendar days, so the report printed a table of zeros. It now asks whether any camera has a checked night.
- A night the recorder did not answer still counts as asked for: the section stays and shows it as an unknown night.

This is the server's answer, so the PDF, the e-mail and the screen behave alike.

### A.3 px literals

MONTHLY-REPORT-EMAIL-2650 added 20 px literals to the insights screens (`design_ratchet.py` counting rule, its merge `d36807c4f`: 247 -> 267 in
the seven insights files). 21 were removed (267 -> 246) and replaced by spacing tokens of the same value. Where no token has the value, the
repository's `calc()` pattern is used (2px = half of `--sw-s-1`, 10px = half of `--sw-s-5`, 220px = 5.5 x `--sw-s-10`). The three added 1px
separators share the two existing border rules. The whole tree: 25,542 -> 25,521. The ratchet baseline was not edited; it can be lowered with
`--update` by its owner.

**No visible change, measured.** A build of v2.64.0 and a build of this branch, the same mocked data, element by element (position, size, padding,
margin, gap, border, colours) in the delivery card and the water, incidents, costs and availability sections at 1440, 1920, 1024 and 390 px:
2,752 elements, 22 differ, all of them cells hidden on a phone (size zero), and only in the meaningless position of a hidden box. Of 52 screenshots
43 are identical to the pixel. Five show the new "recording proof" item in the section picker and what moved because of it. Two differ in 4 and
7 pixels by one colour level. The last two (`delivery-card-1440`, `waste-390`) are the renderer's own variation: taken twice, one build differs from
itself by as much, and the other pair is identical. Not in that comparison, because the mocked page did not show them: `.nothing-line` and
`.sections-new`; their tokens have the old values (4, 12 and 20/2 px, the same in every theme).

### A.4 An English report on a Hebrew page was written in Hebrew (found on the way, fixed)

The report has a language button of its own. Since CR-I18N-LAZY-LANG-2443 only the page's language is loaded at start, so on a Hebrew page the
English preview turned left to right and kept every Hebrew label, in all sections. `infra-report.ts` now fetches the English words together
with the English report (`ensureLangPack`). The PDF and the e-mail are written by the server and were not affected. The old spec checked only the
direction; the new one reads every title and column head, and that the section stays inside its frame.

## Part B - tests that failed in a gate and passed alone

### B.1 `unit-palettes.spec.ts:253`

**Cause.** `unit-page-look-2640.spec.ts` set `globalThis.document = { documentElement }` (no `style`) and a fake `MutationObserver` in
`beforeAll` and never removed them. Playwright runs the next spec file in the same worker process, so `applyLook()` found a `document` and read
`root.style.setProperty`. The gate report of `6445dbfa9` shows that file directly before `unit-palettes` in the failing worker, in all three projects.

**Fix, both ends.** The leaker restores the two globals in `afterAll`; `unit-palettes` puts aside a `document` left by somebody else and gives
it back.

### B.2 `unit-mfa-reset-channel-ui-2520.spec.ts:104`

**Cause.** `tests/helpers/localhost-origin.ts` answered each request with `route.fetch()` and then `route.fulfill({ response })`. When the test
ends, Playwright disposes the context's fetched responses before it closes the page, so a request still between the two steps throws
"Fetch response has been disposed" (six gates) or "route.fetch: Test ended" (two) in a test whose checks had all passed.

**Fix.** One step: `route.continue({ url })` sends the request to the base address and keeps the page's own origin. There is nothing left to
dispose. `unit-mfa-passkeys-2490.spec.ts` had its own copy of the same two steps and got the same change.

Regression test: `unit-localhost-origin-2641.spec.ts` closes pages in the middle of a load, five rounds.

### B.3 `test_route_cache.py::test_the_product_app_answers_the_same_with_and_without_the_cache`

**Cause.** No test leaks anything, and neither the product nor the route cache is wrong. Python treats `Literal["info", "alert", "critical"]` and
`Literal["critical", "alert", "info"]` as equal, and `typing` remembers the unions it built in a cache of 128 entries. Evaluating a route's
annotation `Literal[...] | None` therefore returns whichever equal union was built first and is still remembered. The product writes these
values in both orders (`routers/notifications.py`, `routers/generator.py`). The cached analysis dates from the start of the process, the plain
one from the moment of the test. In between, other tests had pushed the entry out, and the `enum` of `GET /notifications` (`severity_min`) and
`GET /generator/alerts` (`severity`) came back in the other order. Everything else in the two documents was identical.

**How it was found.** Gate 2640r2's shard 2 order was run on the runner in slices of 36 files, comparing the cached analysis with a fresh one
after every few modules. Slices 1 and 2 are clean; in slice 3 the two routes differ after the group `test_energy_bill_opening_reading` to `test_energy_counter`, and the test fails.

**Fix.** The test compares the two OpenAPI documents with every `enum` sorted and nothing else touched; in JSON Schema an `enum` is a set. A new
test provokes both orders on a small application, and checks that a missing value is still a difference.

## Results

On the Linux runner. The frontend lines marked (*) at `4abdf7799`, the last commit that changes code; the others at `dc6f1d6b4`, before A.4, which
touches only `infra-report.ts` and its spec.

| check | result |
|---|---|
| `unit-mfa-reset-channel-ui-2520` x30, 4 workers, **helper of v2.64.0** | **10 failed**, 140 passed, 60 skipped: :104 eight times "Fetch response has been disposed", :137 twice "route.fetch: Test ended" - the two messages of the gates |
| the same x30, 4 workers, same dev server, **with the fix** | 150 passed, 60 skipped (the two screenshot tests need a folder) |
| `unit-mfa-passkeys-2490` + `unit-mfa-ha-passkey-2520` x5 | 40 passed, 15 skipped |
| `unit-page-look-2640` + `unit-palettes` x30 in the failing order, one worker | 630 passed |
| the same pair before the fix, `unit-palettes.spec.ts:253` (PC) | 30 of 30 failed |
| `test_route_cache`, slice 3 of the gate's order (runner, earlier commit of this branch) | before: the gate's failure; after: 513 passed, 4 skipped |
| backend: recording_proof, monthly_report_email, monthly_report_review, insight215_report, recording_certificate, route_cache | 203 passed |
| the new English test on the build from before A.4, three projects | **3 failed** (expected "Camera", received the Hebrew word) |
| (*) `evidence-insights` + `evidence-insights-polish-2331` on the production build, desktop + tablet + mobile | 120 passed |
| (*) the whole node unit lane (`playwright.unit.config.ts`) | 6612 passed, 34 skipped |
| (*) tsc (app, tests), eslint, unused exports; tsc (scripts) at `dc6f1d6b4` | exit 0 |
| (*) vite build, bundle budget | exit 0 |
| (*) design ratchet, spec waits; wire types, wire ratchet, backend lint at `dc6f1d6b4` | exit 0 |

The route cache failure depends on the order of the modules, not on chance, so it was repeated by order (the slice above) and not by count.

One run on the PC is not counted: 30 repeats of the reset spec, with the fix, were stopped part way while the PC was overloaded (40 passed, 16
skipped, 23 failed). 22 of the 23 are "worker process exited unexpectedly" (Windows code 0xC0000142, a process that could not start) and one is
a browser that closed at launch; none reached a check of the test or shows one of the two messages above. Whether the overload or the stop
itself caused them was not examined. The runner run above replaces it.

NOT_RUN: a full release gate; the whole backend suite; a real installation, a real recorder or a real e-mail.

## Open points (the recommended option is built)

1. **How a switched-off proof appears.** Recommended and built: like the other empty sections, named once in the closing line ("nothing to report
   this month: ..."). The alternative, not naming it at all, would need a new "silent" reason only for this section.
2. **The same two-step request copy in evidence specs.** `evidence-arx-admin-default`, `-arx-remote`, `-arx-second-factor`, `-arx-sessions`,
   `-local-user-create-2438`, `-plan-studio-3`, `-presence-2280-layout`, `-remote-video` and `tk260-expand-nav` also use `route.fetch` then
   `route.fulfill`. None of them failed in the gates looked at, they belong to other rows, and some change the answer on the way, which needs
   the two steps. Not touched; recommended: change the plain copies when their owners next edit them.
3. **Another test with a random failure, seen in the log of gate 2640r2.** `test_intake_service_098.py:371` asserts that "972" does not occur in
   the whole JSON answer, which includes a random hex id (`6dad972a...`). Not in this row's scope; recommended: look at the phone fields only.

## Registry lines for the lead

- task `REPORTS-FLAKES-2641` (epic INSIGHTS, REVIEW), requirement `R-REPORTS-FLAKES-2641-1`: "The monthly report's recording proof can be chosen and
  left out, and is left out like any empty section without a proof; unit-palettes, test_route_cache and unit-mfa-reset-channel-ui-2520 give the
  same result in any order", test `AT-REPORTS-FLAKES-2641-1`.
- design ratchet: px-literal 25,542 -> 25,521 (minus 21), for the owner of the baseline file.
