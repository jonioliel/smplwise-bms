# TENANTS-EDITOR-PHONE-FIT-2730 (2.73)

## State and next step

Done and pushed on `pilot/TENANTS-EDITOR-PHONE-FIT-2730`, cut from `pilot/TENANTS-MOVE-PAY-DATES-2730` (76d69c3a8); merge after it.
Next: the lead runs the runner lanes listed under NOT_RUN.

## 1. What was wrong

Question 6 of `TENANTS-MOVE-START-DATE-2730.md`: on a 390 x 844 phone the card editor's dialog body held 50 px more than it shows
(content 715 px, visible 665 px), so it scrolled inside its dialog and the last field (the internal note) was cut off. This breaks the
owner's rule: no scrolling in control screens.

## 2. The change (`frontend/src/tenants/residents-editor.ts`, CSS and two attributes)

Only below the form's one-column breakpoint (899 px). Desktop (1440 x 900) and tablet (1024 x 768) are not touched.

* The two date fields ("lives from", "lives until") sit side by side, as on the desktop; every other field keeps its own full row.
* The date hints become the inputs' titles on the phone (the precedent of TENANTS-MOVE-PAY-DATES-2730 for "lives from"; "lives until"
  gets the same, plus a `title`).
* The form's row gap is 8 px on the phone (was 12 px). The column gap stays 12 px.
* No field or key is hidden; same texts, same order, same look.

## 3. Measurements (Playwright, `--workers=2`, the dialog body = `sw-dialog`'s own scroll box)

| size | before: body shows / content / overflow | after: body shows / content / overflow |
| --- | --- | --- |
| 1440 x 900 | not measured separately (the existing test asserted 0) | 503 / 503 / 0 |
| 1024 x 768 | 503 / 503 / 0 | 503 / 503 / 0 |
| 390 x 844 | 665 / 715 / **50** (internal note outside the visible dialog) | 585 / 585 / **0** |

The document does not scroll at any size, and the screen's `noScroll` check passes.

## 4. Results (real runs on this PC, through `run_heavy.sh`)

* **Red first**, before any code change: new test `TENANTS-EDITOR-PHONE-FIT-2730` and the existing MOVE-PAY-DATES test (its phone branch
  now asserts no scroll instead of logging): desktop and tablet passed, **phone 2 failed** (overflow 50 px both).
* **After the fix, one job:** eslint on `residents-editor.ts` 0; `tsc` app 0; `tsc -p tsconfig.tests.json` 0; `vite build` OK;
  `unit-tenants-residents-2690` **36 passed** (three projects); `evidence-tenants-residents-2690` on desktop, tablet and phone
  **42 passed, 0 failed**. `dist` and `test-results` removed.
* The new test checks, on all three sizes: the dialog body does not scroll, the document does not scroll, and all 11 controls
  (inputs, dropdown, segmented controls, the keys) lie inside the visible dialog.

## 5. NOT_RUN

* The runner lanes (the test server is off and was not contacted); the full frontend and backend suites (never on this PC).
* Pixel baselines: no pixel spec covers the editor. For the lead, on the runner:
  `npx playwright test -c playwright.config.ts tests/evidence-tenants-residents-2690.spec.ts --project=desktop --project=tablet --project=mobile --workers=2`
* The phone editor with the "new number" warning shown (one more line): not measured; the test measures the default edit state.
* No migration, no generated file, no API change.

## 6. Questions for the owner (built with the recommendation)

1. **The phone editor with the number-change warning** (typing a new number adds a 2-3 line note): (a, recommended) accept it as is;
   it is a transient message and the dialog still has room (the sheet is 585 px of 844); (b) a measured follow-up if it must stay
   without a scroll at the largest case.
2. **The "lives until" hint is only a title on the phone**: (a, built, same as "lives from") title only; (b) keep the line and let the
   date row grow by one text line.
