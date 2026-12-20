# TENANTS-LOBBY-QR-2750 - a lobby poster with the building's join QR code (version 2.75)

| | |
|---|---|
| Branch | `pilot/TENANTS-LOBBY-QR-2750`, cut from `origin/release/2730-all` at 935d17395 |
| Task | `management/tasks/TENANTS-LOBBY-QR-2750.md` (registered BACKLOG in 69bbf9aaf on `pilot/TRAIN-2740-REGISTRY`) |
| Migration | none (the poster's history is the existing `tenant_activity` table, a new action word `link.poster`) |

## State and next step

**State:** done and pushed; red then green on this PC (section 4). What did not run is in section 5 - above all the REAL PDF render
(fpdf2 is not installed on this PC), which needs the runner.
**Next step:** the lead merges the row into the 2.75 train; the runner runs the real render test of section 5 with the train's gate
(`npm run build:addon` as usual - no tracked build output is touched here).

## 1. What it does

* **The poster.** One A4 portrait page per building, from the link dialog of the residents' screen (Tenant Relations), as a print view
  and as a PDF. Top to bottom: the building's name; the Hebrew title and the English one (by the site kind: residents / businesses /
  both); a short line in both languages; the join QR code with the site's host printed in words under it (row LINK's security review
  L7); "how to join" and the three steps in Hebrew (right to left), then in English; a note (nobody asks for the one-time code; a poster
  whose code was replaced opens nothing) in both languages; the privacy notice address when one is set (TENANTS-PRIVACY-NOTICE-LINK-2730);
  the foot: the poster code and the day, Hebrew on the right and English on the left.
* **No new secret.** The QR code is the building's page address - the SAME public join link the dialog already shows, copies, sends
  and printed before (`link_send.page_url`, `https://<site>/<gate prefix>/d#<link>`), byte for byte the same code as the dialog's (the
  backend QR is `services/qr_code.py`, already pinned to the frontend library by `test_qr_code_2650.py`). No card, unit, number,
  one-time join code (`gate_join_codes`) or key is on the poster; the link is never printed in words.
* **The poster code.** Six capital letters (`KMR-TWX`; no digits, so it reads the same inside a right-to-left line; no I/L/O/B/G/S/Z/Q)
  derived from the live link's reference (`link_send.link_ref`, a short hash of the stored link hash and key id - never the link).
  A replaced link, or a new module key, gives a new code.
* **Old posters stop, and the screen says so.** Replacing the link (`POST .../link/replace`, unchanged: `tenants.configure`, the
  step-up hook, audited) already makes the old link answer the uniform 404 on the gate - so every poster made before opens nothing.
  Each poster made writes one activity row `link.poster` (`{"poster": <code>, "kind": "pdf"|"print"}`, content-free); the link view
  carries `poster: {code, since, last_made_at, stale}`, and `stale` is true while the last poster made carries another code than the
  live link's. The dialog's new poster line shows the live code; when stale it says, in a warning, that the link was replaced after the
  last poster and the posters printed before open nothing. The replace confirmation now names posters, and the "replaced" note asks
  for a new poster for every entrance. Making a new poster clears the warning.
* **Only the building's managers.** Both routes use the link view's own check (`_manageable_building`, `tenants.manage` on that
  building): a building the caller cannot see is the uniform 404, a committee member the audited 403, the module off 404.
* **Routes.**
  * `GET /api/v1/tenants/buildings/{building_id}/link/poster` - the poster model (`TenantLobbyPoster`) for the print view; records
    `print`.
  * `GET /api/v1/tenants/buildings/{building_id}/link/poster.pdf` - the same model rendered as one A4 page (`application/pdf`,
    `attachment; filename="lobby-poster-<code>.pdf"`, `private, no-store`); records `pdf` after the file is made; a render that fails
    answers 503 (`pdf_unavailable` / `pdf_timeout` / `pdf_busy` / ..., `retryable`) and records nothing.
  * Both: 409 `tenants_poster_no_address` without a public https address (nothing rendered or recorded).
* **PDF.** `services/lobby_poster_pdf.py` + `services/lobby_poster_engine.py`, the recording certificate's pattern exactly: the isolated
  render child of the report PDFs (`bill_pdf.run_report_child`: scrubbed environment, no network, own process group, timeout, memory /
  page / size caps), fpdf2 only, the bundled Heebo / Noto fonts, Hebrew through the shaping engine (`pdf_shaping.HEBREW`). One render
  at a time (`pdf_busy` after 20 s). No new library. Hebrew sentences are drawn one per line where they fit (the fpdf2 2.8.9 wrapped-line
  quirk of RECORDING-CERT-2650); a layout that would not fit one page is drawn again with a smaller QR code (86 / 76 / 66 mm) and refused
  (`pdf_page_limit`) only when even the smallest does not fit. The creation date is the poster's `made_at`, so the same poster renders
  the same bytes.
* **Print view.** `frontend/src/tenants/lobby-poster.ts` (`printPoster`), light DOM and CSP-safe like the sheet it replaces: one
  constructable sheet adopted only while printing (`@page` A4, no margin), one SVG path for the code, 210 x 296 mm. It REPLACES the
  Hebrew-only "printable sheet" of TENANTS-LINK-2690 (`printSheet` is gone; its attributes `data-invite-sheet`, `-site`, `-notice` stay
  on the poster, and the print key keeps `data-invite-print`).
* **Texts.** The poster's texts come from the server in both languages (one source for the PDF and the print view). The dialog's new
  texts are in `msg/tenants-link` with their English; the old sheet's texts are removed from the English pack.

### Files

* Backend: `services/tenants/lobby_poster.py` (new: code, state, model, made, filename), `services/lobby_poster_pdf.py` (new),
  `services/lobby_poster_engine.py` (new), `routers/tenants_link.py` (two routes, `poster` in the view, two messages),
  `wire/tenants_link.py` (`TenantLinkPoster`, `TenantPosterTexts`, `TenantLobbyPoster`; the PDF route in `NO_JSON`),
  `services/tenants/activity.py` (`link.poster`), `services/tenants/file.py` (its Hebrew / English words).
* Generated: `frontend/src/api/generated/wire-tenants-link.ts` (`scripts/gen_wire_types.py`), `contracts/API_INVENTORY.md`
  (`scripts/api_inventory.py`, 2146 -> 2148 routes).
* Frontend: `src/tenants/lobby-poster.ts` (new), `src/tenants/tenants-invite.ts` (the poster line, print and PDF keys; the old sheet
  removed), `src/tenants/invite-logic.ts` (`posterNotice`, `posterPdfName`, `posterBlocks`, `PosterLike`),
  `src/i18n/lang/en/i18n/msg/tenants-link.ts`.
* Tests: `tests/test_tenants_lobby_poster_2750.py` (new), `frontend/tests/unit-tenants-lobby-poster-2750.spec.ts` (new),
  `frontend/tests/evidence-tenants-lobby-poster-2750.spec.ts` (new), `frontend/tests/evidence-tenants-invite-2690.spec.ts` (its mock
  answers the poster route and carries `poster` in the link view: its three printable-sheet tests now print the poster).
* Evidence: `docs/design/evidence/TENANTS-LOBBY-QR-2750/` (invented data only: building "מגדל הים", site `res.example.test`).

## 2. Design

Design skill: `impeccable` (context loaded; no PRODUCT.md / DESIGN.md, so the incumbent look is the authority - refinement, Operate mode
for the dialog, a printed Read surface for the poster). What it set: one clear order on the poster (building name 30 pt > Hebrew title
21 pt blue > English title 15 pt > the code > the steps 11.5 / 10.5 pt > notes 10 / 9.5 pt > foot 9 pt); no label above a heading
(the blue bar is a rule, not an eyebrow); grey text #546078 on white (about 6.4:1); more space above a section than below its heading;
everything on one page with a fixed A4 box and a fit check in the evidence (`scrollHeight` within the page). The dialog keeps its look:
the poster line is one bordered row in the dialog's own tokens (the code in the mono face, the warning in the warning text colour and
border), two small pills like the row above it, no new scrolling. Checked at the three sizes from the evidence pictures: that look found
the older phone clipping of the link tab (section 4, follow-up), fixed here. The detector (`impeccable detect --json`) over the two changed UI
files: no findings.

## 3. Security

* The poster adds no secret and no new way in: its QR text is the link the dialog already shows to the same managers (`tenants.manage`
  on the building), and a link alone gives nothing (a pairing still needs a number on a card and the one-time code sent to it).
* The activity row is content-free (`activity.content_free`): the poster code and the kind only; the code is derived from a hash of
  the link reference and cannot be turned back into the link.
* The PDF route holds no database connection while rendering; the child has no network and the report caps. The file name is ASCII
  and never the building name.

## 4. Tests run (this PC, through `run_heavy`)

All on this PC (Windows, `.venv` Python 3.12, Node 24), through the PC queue `run_heavy.sh`. The test server was not used (its
access is not granted to this agent).

**Red** - the tests alone (commit d712f393a) on a snapshot of that commit, 20.12 01:01-01:03:

* `pytest tests/test_tenants_lobby_poster_2750.py`: exit 1 - 1 failed (`test_the_poster_code`: `ImportError: cannot import name
  'lobby_poster'`), 11 errors at setup (`ImportError: cannot import name 'lobby_poster_pdf'`) - 12 of 12 red.
* `playwright test -c playwright.unit.config.ts tests/unit-tenants-lobby-poster-2750.spec.ts`: exit 1 - the spec does not load
  (`invite-logic` does not provide `posterBlocks`), no test ran.
* The evidence spec was not run red (it needs a build of the base; the backend and unit runs are the red proof).

**Green** - the working tree of the green commit, 20.12 01:03-01:55:

* `pytest` (exit 0): `test_tenants_lobby_poster_2750.py`, `test_tenants_link_2690.py`, `test_tenants_file_2690.py`,
  `test_tenants_core_2690.py`, `test_tenants_gate_2690.py`, `test_tenants_answers_a_2690.py`, `test_singletons_registered.py`,
  `test_wire_route_coverage_2460.py`, `test_wire_ratchet_2480.py`, `test_wire_drift_2550.py`, `test_routers_table_2440.py`,
  `test_i18n_backend_2490.py` / `b` / `c`, `test_qr_code_2650.py` - **372 tests: 370 passed, 2 skipped, 0 failed**. The skips: the real
  render test of this row (fpdf2 not installed, section 5) and one skip already in `test_tenants_link_2690.py`. 11 of the 12 new tests
  pass.
* `scripts/gen_wire_types.py --check`: exit 0. `scripts/wire_ratchet.py`: exit 0 (892 unmodelled JSON routes = baseline 892).
* `tsc --noEmit -p tsconfig.json`: exit 0; `npm run typecheck` (tests + scripts): exit 0.
* `eslint` on the changed frontend files: exit 0. `node scripts/unused-exports.mjs --enforce`: exit 0 (no export outside the baseline).
* Unit (`-c playwright.unit.config.ts`, `--workers=2`): `unit-tenants-lobby-poster-2750`, `unit-tenants-link-2690`,
  `unit-i18n-en-ratchet-2490` - **29 passed**.
* `vite build`: exit 0; evidence against `vite preview` on our own port (`SW_BASE_URL`, `--workers=2`, desktop 1440x900, tablet
  1024x768, phone 390x844): `evidence-tenants-lobby-poster-2750.spec.ts` + `evidence-tenants-invite-2690.spec.ts` - **69 passed**
  (3.9 min). `dist` and `test-results` deleted after the run.

**Follow-up** (commit after the green afe1efbd8) - the phone pictures of the green run showed the link tab cut at its sides on the
phone (an older fault of the link dialog, not of this row: the phone layout's bare `1fr` column grew to the address's one-line width,
so the copy key, the address and the note were clipped). Fixed (`minmax(0, 1fr)`, the text column stretched), and the evidence spec's
fit check now also asserts that no key or the address is cut at the dialog's sides. The poster line's sub-text now starts in Hebrew
("כרזה בגודל A4 להדפסה...") for a clean right-to-left line. Run 20.12 01:57-02:14, PC queue:

* `eslint` (the changed files): exit 0; `tsc --noEmit -p tsconfig.tests.json`: exit 0.
* Unit `unit-i18n-en-ratchet-2490` + `unit-tenants-lobby-poster-2750`: **13 passed**.
* `vite build`: exit 0; evidence `evidence-tenants-lobby-poster-2750` + `evidence-tenants-invite-2690`, three projects: **69 passed**
  (2.8 min). The pictures in `docs/design/evidence/TENANTS-LOBBY-QR-2750/` are from this run. `dist` and `test-results` deleted.

## 5. Not run

* **The real PDF render** - `test_the_real_poster_is_one_a4_page_with_both_languages` skips here: fpdf2 is not installed in the PC's
  `.venv` nor in `py -3.12` (PyMuPDF only in the latter). On the runner, from `smplwise_vms/backend`:
  `python -m pytest -q tests/test_tenants_lobby_poster_2750.py -k real_poster` (it checks: one page 595.28 x 841.89 pt, the code, the
  day, the site, "How to join", the English step 3, Hebrew words, no link in the text, the same bytes twice).
* The full gate and the release check of the 2.75 train (the train's gate runs them).
* A printed paper copy and a phone scan of a real printed poster (lab work; the code equals the dialog's code, which is pinned).

## 6. Known limits

* `since` (when the live link was made or last replaced) does not move on a new module key - the code does, so `stale` still turns
  on; only the date in the poster line's data is the older one.
* `stale` reads the activity log: after the activity retention removes the last `link.poster` row, the line shows the live code again
  without a warning (the old posters still open nothing - the gate answers 404).
* The poster is allowed while the residents' gate is off or the residents' page is not installed yet; the dialog's existing warnings
  stay above it.

## 7. Rollback

Revert the green commit: the routes, the poster line and the action word go; the link view loses `poster`. Activity rows
`link.poster` already written stay in the log (an unknown action word only means no label in a file view; no screen lists them).
The old printable sheet returns with the revert.

## 8. Questions for the owner (built as recommended)

1. A poster while the residents' gate is off or the page is not installed: (a) allowed, with the existing warnings - built; (b) refused.
2. The activity row of a made poster: (a) normal class, not audited - built; (b) audited.
3. The old Hebrew-only printed sheet: (a) replaced by the bilingual poster - built; (b) both kept.
4. The poster's title by the site kind (residents / businesses / both): (a) yes - built; (b) always "residents".

## 9. Registry lines (for the lead; `management/*.json` is not edited here)

* `management/tasks.json` row `TENANTS-LOBBY-QR-2750`: status `REVIEW`, branch `pilot/TENANTS-LOBBY-QR-2750` (red d712f393a, green
  afe1efbd8, then the phone follow-up commit - the branch head),
  evidence `docs/design/evidence/TENANTS-LOBBY-QR-2750/`, change note `docs/changes/TENANTS-LOBBY-QR-2750.md`.
* `management/test_catalog.json`: add `smplwise_vms/backend/tests/test_tenants_lobby_poster_2750.py` (backend, tier M; the real-render
  case needs fpdf2 - runner), `frontend/tests/unit-tenants-lobby-poster-2750.spec.ts` (unit, S),
  `frontend/tests/evidence-tenants-lobby-poster-2750.spec.ts` (evidence, M, all three projects).
