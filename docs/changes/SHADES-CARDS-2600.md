# SHADES-CARDS-2600 - the shade card in the home and room favourites

Owner-approved follow-up of SHADES-HOME-2590 (row SHADES-HOME-2590, `docs/changes/SHADES-HOME-2590.md`). Base: `origin/pilot/SHADES-HOME-2600`
(`9e66baff1`), branch `pilot/SHADES-CARDS-2600`, for the next version.

## What changed

| Area | Change | Files |
|---|---|---|
| Favourites widget | A shade in the favourites of the home screen ("הבית שלי") and of a room screen is now the shades screen's card - the drawing by kind (roller, window, gate), the name and state, the `.dim` slider with the favourite-position ticks, and ONE button (open / close, "אישור" once a target is marked, "עצור" while it moves) - instead of the old open / stop / close trio with its "press again" arming. A drag only marks a target; the shade moves after the confirm. A tap on the drawing or the name opens the shade's own panel (the same one as on the shades screen). On the home screen the state line also names the shade's room; in its own room it does not. No star in the widget (the widget is the favourite; edit mode removes it). | `frontend/src/home/home-shades.ts` (`parts()` shared by the shades-screen card and the new exported `shadeWidget()`), `frontend/src/home/sw-home.ts` |
| Same logic, not a copy | The widget uses the card's state machine (`home-shades-logic.ts` `step`), its timers (mark expiry, movement sync), its actions (`shdCtx`, `shdOpen`, ...) and its panel - one state per shade, so a mark made in a widget is the panel's mark too. | `home-shades.ts` |
| Layout | The widget cell (two columns wide, one row high) holds the card the way the light widget (`.wl2`) holds a dimmer: drawing + name + button on the first row and the slider under them on a computer / landscape tablet; one row (drawing, name, slider, button) on a phone and a portrait tablet. Grid, page sizes and paging of the favourites are unchanged; no scrolling. Every control is `--hit` (44 px or more; 48 px on a phone). Sizes in rem / the home tokens. | `home-shades.ts` (`homeShadesStyles`: `.wshd`) |
| Removed | `sw-home.ts` `a_shade`, `trio()`, the `armed` state and its timer; the now unused rules `.trio`, `.rb.armed` and `.lcard.sh` (the pre-2.59 shade card); the English text of ": לחצו שוב לאישור". `home-logic.ts shadeText` stays (its unit test still covers it; no screen uses it now). | `sw-home.ts`, `home-styles.ts`, `home-styles-extra.ts`, `frontend/src/i18n/lang/en/i18n/msg/home.ts` |
| Control path | Unchanged: `home-actions.ts shadeCommand` -> POST `/ha/entities/{id}/actions` (same RBAC, confirmation grant, audit); stop without the grant. No backend change, no new field, no new text (every string is the shades card's, already in Hebrew and English). | - |
| Tests | New page spec `shades-cards-2600.spec.ts` (home favourites, room favourites, marking / confirm / stop, gate open, panel, fit + 44 px + no scroll, pictures); the shared mocks take optional favourites and a route. | `frontend/tests/shades-cards-2600.spec.ts`, `frontend/tests/home-simple-mocks.ts`, `frontend/tests/shades-home-2590-mocks.ts` |

## Tests (real results)

Windows 11 PC only (the runner was busy), Node 24.21.0, Python 3.12, Chromium of `@playwright/test`; `vite build` + `vite preview` on port
4291, `--workers=1`. The machine was heavily loaded by parallel work during the runs (see the re-runs).

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `npm run typecheck` (tests + scripts) | exit 0 |
| `npm run lint` (eslint src) and eslint on the changed source files | exit 0 / exit 0 |
| `node scripts/unused-exports.mjs --enforce` | OK, no export outside the baseline (unreferenced 46, file-local 52) |
| `python scripts/design_ratchet.py` | no count above the baseline; px-literal 25510 at the base -> 25504 (the removed trio / armed / `.lcard.sh` rules), every other metric unchanged |
| `vite build` | exit 0 |
| New page spec `shades-cards-2600.spec.ts` on the BASE build (`9e66baff1`, source changes stashed; fail-before) | 12 failed of 12 (the 4 behaviour tests x desktop / tablet / phone: no `.wshd` card in the favourites); the pictures test is not an assertion and made the "before" shots |
| New page spec on the branch, projects desktop (1440x900), tablet (1024x768), mobile (390x844) | 15 passed (5 tests x 3 projects) |
| Unit specs: `unit-shades-home-2590`, `unit-home-simple-logic`, `unit-home-favorites-2500`, `unit-i18n-home`, `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-home-screen`, `unit-home-lazy-2440` (desktop project) | 74 passed, 2 skipped |
| Neighbouring page specs: `shades-home-2590`, `home-favorites-2500`, `home-simple-2420`, `home-r32-answers-2438`, `home-v3-p2` (desktop + tablet + mobile) | 68 passed, 142 skipped (their own size / project rules), 3 failed under load: `home-v3-p2` "no scrolling ... phone" (the page did not open within 5 s), `shades-home-2590` state 2 (the 8 s mark expired before the confirming click while the machine was loaded), `home-simple-2420` administrator page (`sw-home-admin`, not touched here). Re-run of the three: `home-v3-p2` 3 passed, `shades-home-2590` state 2 passed, `home-simple-2420` admin failed once more at its first step (the admin page did not load in 5 s), then passed on its own re-run |

Compare page (before / after, light + dark, desktop + tablet + phone, home and room favourites; PC Chromium shots, private):
`private/planning/shades_cards_2600_compare/index.html`.

NOT_RUN:
- Linux pixel baselines. No pixel spec was run on the runner. `pixel-home-auditfix-2437` shoots the living room (`r/living`), whose default
  favourites put its first shade on the first page: those baselines will differ (old trio -> new card) and need a refresh (`-u`) on the
  runner before this row joins a train; any other pixel shot with a shade favourite likewise. No new pixel baseline was added.
- The full release gate (runner).
- A live Home Assistant / real cover (mocked backend only).
