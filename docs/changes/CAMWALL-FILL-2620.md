# CAMWALL-FILL-2620 - the camera wall: the controls' row at the start, pages of 56 / 64, tiles that fill the screen

Branch `pilot/CAMWALL-FILL-2620` from `v2.61.0` (25ba15b82), worktree `C:\cloude\smplwise-camwallfill-2620`. Row for 2.62. Not merged.

## Owner report (10.12, his site on 2.61.0, a desktop of about 2000 px)

"כל המצלמות", 63 cameras, page 1 of 2, "48 בעמוד", automatic columns, high quality. The title and the shell's two dropdown chips on the
first row; the wall's controls wrapped to a second row that sat away from the right edge with a large empty space on the right; an 8 x 6 grid
of 16:9 tiles with about 190 px empty on each side; the footer "... מכסת זרמים 64 ...".

1. The control row must start at the right (the inline start in RTL).
2. "אי אפשר לבחור ביותר מ־48 מצלמות במסך".
3. "המון שטח מבוזבז בצדדים".

## 1. The controls' row - cause and fix

Reproduced on the PC (the v2.61.0 build, mocked API, 63 cameras, 48 a page, 1920 / 2000 x 1000, RTL; each shell placement):

| Placement | `sw-page` mode | Controls' row (header 28-1796 at 1920) |
| --- | --- | --- |
| 1 (the shell's own row) | `row` - beside the title | correct (the end side of the title's row) |
| 2 (chips at the far end of the title's row) | `stack` | starts at 1796 - correct |
| 3 (chips after the title, FOLLOWUPS-2610) | `stack` | starts at 1796 - correct |
| **4 (chips at the START of the title's row)** | `stack` | **starts at 1356: 440 px in from the right edge, the start side empty** |

Cause (CAMWALL-ONE-ROW-2600, not FOLLOWUPS-2610): in placement 4 the shell reserves the chips' room at the start of the page's first row
through `--sw-lead-reserve`, which `sw-page` applies as the header's `padding-inline-start`. The stack mode (controls on the full row under the
title) moved the END reserve (`--sw-float-reserve`) from the header to the title block, but not the START one - so the header's start padding
pushed the controls' row too, away from the start edge, and with more controls it ran to the far (left) side. The measuring code
(`fitActions`) counted the stack row's room as the width less that reserve, consistent with the bug.

Fix (`components/sw-page.ts`): in the stack mode the header has no start padding either; the title block carries `--sw-lead-reserve` as its own
start padding (the title does not move). `fitActions` reads both reserves from where they live in each mode and gives the stack row the full
width. Placements 1-3 and the row mode are unchanged. LTR: the same rule mirrored (checked at 1920 / 2000 in every placement).

## 2. Pages of 56 and 64

- `wall-count.ts`: 56 joins the per-page ladder (`COUNT_STEPS`); `BUDGET_STEPS` = 56, 64; `budgetPageMax(max, liveBudget)`;
  `pageChoices` / `pageChoiceId` / `pageSize` take an `extraMax`.
- `wall-paging.ts`: `pageLiveBudget` (the channel cap and the per-page budget, as before), `wallPageMax(layoutMax, channelCap, perPage,
  stillsAbove)` = { `max`: the page maximum `ui.wall_layout_max` (48), `extraMax`: raised to 56 / 64 while the live budget - the footer's
  "מכסת זרמים" - covers them and the stills-only rule does not turn such a page into stills }.
- The wall's per-page dropdown (desktop) and select (phone) offer the steps above 48 up to `extraMax`, and stop at the first step that holds
  every camera (63 cameras: ... 48, 56, 64). Tiles beyond the live budget stay refreshing stills (`pageLiveCap`, unchanged).
- Nothing is migrated: "all" keeps paging by the page maximum (a stored "all" is never read as a bigger page); a stored 56 / 64 where the
  budget is lower (the remote channel's 16) shows the largest page offered and is not rewritten; the kiosk's layouts (up to 8 x 6) and the
  saved views (`?view=`) are untouched - a view's own cols x rows still sets its page.
- **Default change**: `media.wall_stills_above` (a page of MORE tiles than this is stills only) defaults to **64** (was 48), backend and
  frontend - otherwise every page of 56 / 64 the wall now offers would be a page of stills by default. A value an administrator stored is kept
  (48 stays 48, and then no page above 48 is offered); the kiosk pages hold at most 48 tiles, so it is unaffected. Settings › Video & media
  marks "מעל 64 (מומלץ)" and gains 56 in the stills, page-maximum and per-page-live lists; the default-count list follows `COUNT_STEPS`.

## 3. Tiles that fill the screen

**(a) The automatic column count** (`screens/wall-grid.ts`, lead decision 10.12): every column count is tried against the grid's real width
and height; the layout with the largest tile AREA wins, and an even split (fewer empty cells - CAMWALL-ONE-ROW-2600's rule) is preferred only
among the layouts within 5 % of that area (`AUTO_NEAR_BEST_AREA` 0.95; then the bigger tile, then fewer columns). It replaces 2600's "tiles at
least 75 % as wide as the biggest". Manual columns, the phone and the kiosk never come here.

**(b) "מילוי המסך באריחים" / "Fill the screen with tiles"** - new installation setting `ui.wall_fill_screen`, `true` (default) | `false`
("הצג את כל התמונה" / "Show the whole picture": the 16:9 tiles of before). Settings › Video & media, right after "מילוי האריח בקיר ובקיוסק",
where the other wall settings live; system.configure to write, any signed-in user reads, audited as `settings.update` like every setting
(backend `DEFAULTS` + `SettingsPatch`, pattern `true|false`).
- With it, on the desktop / tablet wall (768 px and up) a tile takes its whole grid cell - `tileBox`: the cell itself while its shape is
  between 4:3 and 21:9; a cell wider than 21:9 keeps a 21:9 tile (centred: the only case that leaves a side gap), a narrower one a 4:3 tile.
  The grid draws rows of the fitted height (`grid-auto-rows`), the tile's own 16:9 box gives way; sizes in hundredths of a pixel (whole pixels
  lost 9 px a row at 9 columns). The picture follows `media.wall_fit` as before (`cover`, the default: cropped a little); a spanned
  (panoramic) tile is N columns at the row's height, stretched as before.
- Overlays: name, status dot and the "המצלמה מנותקת" field keep their places (absolute / centred in the tile), wider tiles only give them more
  room. A compact tile under 100 px tall (pages of 56 / 64, or a short screen) gets `short` (`sw-camera-tile`): the down field's ring 24 px
  and tighter gaps, so ring, reason and name stay inside the tile (checked on every tile of every evidence case).
- The demo wall follows the same rule. **Unchanged**: the kiosk (explicit cols x rows, never the chooser or the fill); the phone's grid (below
  768 px: no fill; its 16:9 tiles checked). Shared with the phone, trivially: the per-page choices 56 / 64 (the same `pageChoices`) and the
  `short` down field when a manual column choice makes phone tiles short.

What the owner's screen gets (grid room 1848 x 804 at 2000 x 1000): 48 tiles 8 x 6 at 224 x 127 (filled) instead of 8 x 6 at 16:9 with
the sides empty; 63 cameras on a page of 64: 9 x 7, the full width; 64: 8 x 8 at the 21:9 limit, about 23 px each side.

| Cameras | Room (w x h) | 16:9 tiles (setting off) | Filled (default) |
| --- | --- | --- | --- |
| 48 | 2000 x 700 | 8 x 6, 195 px, 192 px empty each side | 8 x 6, 243 x 110, full width |
| 48 | 1920 x 1080 | 7 x 7 (262 px; 8 x 6 is 233) | 8 x 6, 233 x 173, full width |
| 63 | 1900 x 900 | 9 x 7 | 9 x 7, full width |
| 64 | 1900 x 900 | 8 x 8 | 8 x 8, 230 x 105 |
| 16 | 1900 x 900 | 4 x 4 | 4 x 4 |
| 9 / 1 | 1900 x 900 | 3 x 3 / 1 | 3 x 3 / 1 (1900 x 900) |
| 15 | 1768 x 880 | 4 + 4 + 4 + 3 | 5 x 3 (96.9 % of the biggest: the even split inside the window) |

**Behaviour change against CAMWALL-ONE-ROW-2600 (for the owner's attention)**: the lead's rule puts the largest tile first. In a SHORT room the
half-empty last row that the owner rejected on 09.12 comes back: 16 cameras at 1920 x 760 (grid about 1768 x 560) -> 6 + 6 + 4 (the 4 x 4 tile
is a fifth smaller), with 16:9 tiles also 10 -> 4 + 4 + 2 and 7 -> 3 + 3 + 1 at 1900 x 900. At 1920 x 1080 16 cameras stay 4 x 4.
`evidence-camwall-one-row-2600` dropped its 1920 x 760 case and `unit-camwall-one-row-2600` records both rules side by side. If the owner
prefers the even split there, the knob is `AUTO_NEAR_BEST_AREA` (the 4 x 4 layout there is 68 % of the best area with 16:9 tiles and 80 % when filled; a window of 0.65 would bring the even split back for those 16 cameras, at the price of smaller tiles elsewhere).

## Files

Frontend: `components/sw-page.ts`, `components/sw-camera-tile.ts`, `screens/live-wall.ts`, `screens/wall-grid.ts`, `screens/wall-count.ts`,
`screens/wall-paging.ts`, `screens/system-diagnostics.ts`, `api/media.ts`, en pack `i18n/lang/en/i18n/msg/system-a.ts`.
Backend: `services/settings_store.py` (`ui.wall_fill_screen`, `media.wall_stills_above` 64), `routers/settings.py`.
Tests: `frontend/tests/unit-camwall-fill-2620.spec.ts` (new), `frontend/tests/evidence-camwall-fill-2620.spec.ts` (new),
`smplwise_vms/backend/tests/test_camwall_fill_2620.py` (new); updated `unit-camwall-one-row-2600.spec.ts`, `evidence-camwall-one-row-2600.spec.ts`,
`test_camwall_scale_2590.py` (the stills default).

## Results (PC, 10.12; the runner was not used)

Fail-before: the new evidence spec against the v2.61.0 build (`25ba15b82`, served from a copy of its `dist`), desktop project:
**29 failed, 10 passed, 1 skipped**. The 24 size cases fail (no 56 / 64 in the per-page list -> no page of 64; 16:9 tiles leave the sides empty);
placement 4 fails at 1920 / 2000 in RTL and LTR (`{"headerStart":1876,"nearest":1436}` at 2000 RTL: the controls' row 440 px in from the start
edge); the per-page list offers no 56 / 64. Placements 2 and 3, the live budget of 16 and "show the whole picture" pass there as well (they
check behaviour that 2.61 already had right).

With the branch (final build, the same PC):

| Check | Result |
| --- | --- |
| `evidence-camwall-fill-2620` (desktop / tablet / mobile projects) | PASS: all 24 size cases (1440 / 1920 / 2000 / 2560, RTL + LTR, 48 / 63 / 64 cameras), placements 2 / 3 / 4 at 1920 / 2000 RTL + LTR, the per-page list 48 / 56 / 64, the live budget of 16, the setting off, the phone. Every case 0.0 px on each side except 64 cameras at 2000 x 1000 (the 21:9 limit, 23.4 px each side, recorded as an annotation) |
| camwall evidence (`fill-2620`, `one-row-2600`, `scale-2590`), all projects | 78 passed, 0 failed (141 skipped: the specs' own project / size guards) |
| Wall regression set: the above + `layout-skin-qa-2403`, `evidence-multi-nvr`, `evidence-multi-nvr-live`, `layout-multi-nvr`, `wall-live-count`, `evidence-wall-*` (alerts, answers-2400, followups-2390, hide, live-cap, pano, phone, plan), `evidence-wall`, `layout-dropdown-fit`, `layout-dd-first-paint`, `evidence-mobile-wall-kiosk`, `evidence-kiosk` - 3 workers, CPU shared with a typecheck | 347 passed, 32 failed, 509 skipped. 28 of the failures are `layout-dd-first-paint` (it imports `/src/shell/tabs-mode.ts`, which exists only on the vite DEV server, not on a preview of the build: environment, the same for any build - NOT_RUN in effect, needs the dev server). The other 4 (`evidence-wall-alerts:221`, `evidence-wall-plan:55`, `evidence-wall-plan:135`, `evidence-multi-nvr:189` mobile) re-run alone: 9 passed, 2 failed (`evidence-wall-plan:135`); `evidence-wall-plan:135` then passed 3 / 3 on v2.61.0, 3 / 3 and 9 / 9 (`--repeat-each=3`) on the branch - a timing flake under load in the wall display (`sw-wall`), code this row does not touch |
| Unit: `unit-camwall-fill-2620`, `unit-camwall-one-row-2600`, `unit-camwall-scale-2590`, every `unit-wall-*`, `unit-i18n-lang-packs-2443` | 231 passed |
| Unit specs that read the changed code: `unit-followups-2610` (its L3 wiring regex updated: the stack row is now the full width), `unit-audit30b2-page-action`, `unit-lead-reserve`, `unit-review-2600c-fixes`, `unit-uxfix-nav-295`, `unit-camera-discovery-2500`, `unit-rfq-list-screen-fix6-2580`, `unit-screen-display` | 31 + 35 passed after the regex update (1 failed before it: the L3 regex) |
| i18n: `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-i18n-core`, `unit-i18n-arru-completeness-2550`, `unit-i18n-api-2442`; `node scripts/i18n_missing_keys.mjs` | passed (lang-packs re-run alone after a 30 s timeout under load); missing-keys gap 4, unchanged |
| Backend (`.venv`): `test_camwall_fill_2620` (new), `test_camwall_scale_2590`, `test_camwall_snapshot_sec2590`, `test_settings_patch_audit_order`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_settings_nav_pref` | 48 passed, exit 0 (on an idle CPU; an earlier run under load had one timing failure in `test_snapshot_fetches_from_one_recorder_are_bounded`, which passed alone) |
| `tsc --noEmit` app, tests, scripts | 0 / 0 / 0 |
| eslint (the 9 source files) | 0 errors |
| Design ratchet (`PYTHONUTF8=1 py -3.12 scripts/design_ratchet.py`) | no count above the baseline (px literals 25508; the tile's short field uses `--sw-s-1` / `--sw-s-6`) |
| Entry bundle (`bundle-budget.mjs --enforce`) | gzip 643,342 B of 670,000 (v2.61.0: 642,907 B, +435 B) |
| `unused-exports.mjs --enforce` | OK, inside the baseline |
| `scripts/gate/lint_spec_waits.py` on the 4 new / changed camwall specs | 0 findings |

`layout-noscroll-297 --grep wall`: 6 passed, 12 skipped.

NOT_RUN: the runner (pixel specs, the full gate); the lab / the owner's site; `layout-dd-first-paint` on a dev server;
`evidence-owner-round11` (no spec of that name in this tree).

## Pixel baselines to refresh on the runner

- `visual-matrix.spec.ts`: `live-wall-ready-{light,dark}-{desktop,tablet}` (the demo wall's tiles now fill their cells). The `-mobile` pair
  should not move (the phone's grid is unchanged) - a run confirms it.
- Settings › Video & media gains a row ("מילוי המסך באריחים") and new list values: any pixel baseline of that card (none found by name in
  `tests/`; `visual-matrix` has no settings-media screen) would move.
- Checked and expected unchanged: `pixel-skin-qa-2403` (the phone wall's icon row), `pixel-skin-qa-followup-2404` (a phone tile chip),
  `pixel-wall-followups-2390` / `pixel-wall-plan` (`sw-wall`, the wall display, not `live-wall`), `pixel-medium-rest-2540` (the kiosk).

## Rollback

Revert the branch's commit. Setting `ui.wall_fill_screen` to `false` restores the 16:9 tiles without a revert (the column rule stays the new
one). The new setting key and the stills default need no migration: nothing is stored until an administrator changes them; a stored
`ui.wall_fill_screen` left behind by a revert is ignored by the old code.
