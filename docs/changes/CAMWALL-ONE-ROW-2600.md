# CAMWALL-ONE-ROW-2600 - the camera wall toolbar on one row, and an even "עמודות אוטו"

Branch `pilot/CAMWALL-ONE-ROW-2600` from `origin/release/2600-all` (77536d535), for 2.60.

## Owner request (09.12)

The wall "כל המצלמות" at about 2000 px: the top took three rows - the title with the shell's chips "לייב" / "כל המצלמות" at the far
end, then the count / columns / quality pills, then the recorder pill "מלונית", the search and two icon keys. The ask: the title and
every control in one row on a desktop (and a tablet where they fit), compact pills like the slim CAMWALL-SCALE-2590 toolbar, no double
borders; a narrow tablet at most two rows with the search shrinking first; the phone's icon row (SKIN-QA-2403) and the kiosk unchanged;
same controls, texts and behaviour; no scrolling; the tiles take the freed space.

Added the same day (owner approved, same branch): "עמודות אוטו" gave 16 cameras as 6 + 6 + 4. The automatic column count should prefer
an even split: 1) the fewest empty cells in the last row, 2) the biggest tile, 3) the old pick as the tie-break. Auto only.

## Why it was three rows

- `sw-page` put its `actions` slot on its own line under the title whenever the shell's chips hung at the far end of the title row
  (`ui.dd_place` = 2, the owner's setup): the shell measures the controls against the chips and, when any control reached under them,
  fell back to placement 1 (`data-dd-fallback="collision"`), or the actions wrapped into two rows under the title.
- The toolbar used the user's dropdown size (md: 46 px pills, 180 px floor per capsule select, the 44 px keys), so about 900 px of
  controls did not fit beside the title and the chips.

## What changed

- **`sw-page` `actions-inline`** (new opt-in attribute, `components/sw-page.ts` + the pure `components/page-actions-fit.ts`): the actions
  sit on the title's row, centred on it, at the end side. A ResizeObserver measures the title, the actions and the room and sets
  `data-actions`: `row` (beside the title, wrapping there if needed) or `stack` (the full width under the title) - whichever gives fewer
  header rows (`actionsPlacement`). In `stack` the title keeps clear of the shell's hanging chips by its own end padding, so the controls'
  row gets the full width. The title row is at least as tall as the hanging chips (`--sw-dd-hang-h`), so nothing of the next row starts
  beside them and the shell's collision fallback no longer fires.
- **Shell** (`shell/header-fit.ts`, `shell/sw-app.ts`): publishes the hanging chips' height (`--sw-dd-chip-h` -> `--sw-dd-hang-h`,
  placements 2-4, 1100 px and up). No other shell change.
- **Wall toolbar** (`screens/live-wall.ts`, desktop / tablet only, 768 px and up): one bar in the order recorder / area, cameras a page
  (+ the pager), (demo: view), columns, quality, search, the full-wall key, the kiosk key. The dropdowns and capsule selects use the small
  size of the dropdown dial (`sm`: 38 px drawn, the 44 px hit box kept) whatever the dial says elsewhere - the style (capsule, ring, panel)
  still follows the installation; every control is sized by its own label (no 180 px floor) and never stretched; the keys and the pager
  keys are 38 px; the search is the only elastic control (120-180 px) and gives up its width first.
- **`sw-field` small capsule select** (`components/sw-field.ts`, 768 px and up): drawn 38 px inside its 44 px hit box, like the small
  capsule dropdown draws its chip (the pill is the field box's `::before`, the select is the transparent hit box) - the two small capsules
  are alike, one ring each. md / lg and the phone (under 768 px) are unchanged. The capsule shadows became two private properties
  (`--_cshadow`, `--_cfocus`), same values.
- **Auto columns** (`screens/wall-grid.ts` `chooseAutoCols`, `fitTileWidth`): among the column counts whose tile is at least 75 % of
  the biggest possible tile (and over 80 px), the pick is the fewest empty cells in the last row, then the biggest tile, then fewer
  columns (the old rule). Manual columns, paging, the live cap, the phone and the kiosk are unchanged - the kiosk lays out explicit
  cols x rows and never calls the auto chooser. 75 % rather than 80 %: on a width-bound wall 10 cameras at 5 columns sit at about 0.8 of
  4 columns and flipped on a pixel.

| Cameras | Grid room (w x h) | Before | After |
| --- | --- | --- | --- |
| 16 | 1700 x 600 (the owner's three toolbar rows) | 6 (6 + 6 + 4) | 4 (4 x 4) |
| 16 | 1900 x 900 | 4 | 4 |
| 16 | 3800 x 900 (very wide) | 6 (6 + 6 + 4) | 8 (8 x 2) |
| 12 | 1900 x 900 | 4 | 4 (4 x 3) |
| 12 | 3000 x 700 | 6 | 6 (6 x 2) |
| 10 | 1900 x 900 | 4 (4 + 4 + 2) | 5 (5 x 2) |
| 9 | 1900 x 900 | 3 | 3 (3 x 3) |
| 13 | 1900 x 900 | 4 (4 + 4 + 4 + 1) | 5 (5 + 5 + 3) |
| 7 | 1900 x 900 | 3 (3 + 3 + 1) | 4 (4 + 3) |
| 48 | 1900 x 900 | 8 | 8 |
| 4 / 2 / 1 | - | 2 / 2 / 1 | 2 / 2 / 1 |

## Measured (mocked wall, 16 cameras, classic light; grid top in CSS px)

| Shell placement | Width | Before | After |
| --- | --- | --- | --- |
| 2 (chips at the far end of the title row, the owner's setup) | 1920 | 120 (title / controls) | 82 (one row: title, controls, chips) |
| 2 | 1280 | 222 (title / two control rows) | 136 (title + chips / one control row; 1440 also two rows) |
| 2 | 1024 tablet | - | 186 (title with the controls beside it on two lines) |
| 1 (default: the shell's own row) | 1920 / 1440 / 1280 | already one page row | 134, one row |

Limit: with the chips at the far end of the title row (placement 2), 1440 px and below cannot fit the title, the chips, about 900 px of
controls and the logo reserve on one line; the controls then take the full row under the title - two rows, never three. With placement
3 (chips after the title) the order is exactly the suggested one (title, mode, view, recorder, ...); with placement 2 the shell's chips
stay at the far end (they belong to the shell, not to the page).

## Tests (PC, `--workers=1`; the runner was busy)

| Check | Result |
| --- | --- |
| `tsc -p tsconfig.json` (app), `npm run typecheck` (tests + scripts) | exit 0 |
| eslint on the changed files | 0 errors |
| `scripts/design_ratchet.py` | no count above the baseline (px-literal 25509 -> 25503; the new CSS uses spacing tokens) |
| `vite build` + `gate:budget` | entry gzip 668,949 B against 670,000 (-1,051); after the merge of origin/release/2600-all (ef32f7039 + FEED-SSRF-NAVFIT-2600): 669,105 B (-895), raw 2,297,642 against 2,316,000 |
| `gate:unused-exports` | OK (`AUTO_MIN_TILE` kept file-local) |
| unit (`playwright.unit.config.ts`): `unit-camwall-one-row-2600` (new, 19), `unit-camwall-scale-2590`, all `unit-wall-*` | 187 passed; re-run of the grid / one-row / scale / logic specs after the last edits: 65 passed |
| wall evidence + layout, desktop + tablet + mobile, `--workers=1`, mocked API on the dev server: `evidence-camwall-one-row-2600` (new), `evidence-camwall-scale-2590`, `layout-skin-qa-2403`, `evidence-multi-nvr`, `evidence-multi-nvr-live`, `layout-multi-nvr`, `wall-live-count`, `evidence-wall-*` (alerts, answers-2400, followups-2390, hide, live-cap, pano, phone, plan, wall), `layout-dropdown-fit`, `layout-dd-first-paint` | 328 passed, 0 failed, 404 skipped (other projects / skins) |
| `layout-noscroll-297` (the wall rows: `--grep wall`) | 6 passed, 12 skipped |

**Fail-before** (`evidence-camwall-one-row-2600` against `origin/release/2600-all` 6d81c6e41, the same mocks): 5 failed, 3 passed.
Failed: the owner's setup at 1920 (the controls on their own row, 62 px under the title's centre) and at 1440 (three rows), 16 cameras at
1920 x 760 (6 columns: 6 + 6 + 4), and the 1920 / 1440 cases with the shell's tabs on their own row - there the wall already shared the
title's row and failed only on the centring (6.8 px) and the 46 px pills; those two are guards more than proof. Passed before as well:
the tablet (two rows), the manual column choice, the phone bar. **Pass-after**: all 8 pass.

`layout-dropdown-fit` changed with the request: its "capsules alike" rule compared every capsule on the screen; the wall's toolbar is
now the compact (small) size while the shell's chips keep the user's dial, so each set is compared on its own (and the small capsule
select is measured by its drawn pill). It failed on the branch before that change (crystal 1280: 46 px chips vs 38 px toolbar pills).

Before / after shots (16 cameras, placement 2, the six skins light and dark at 1920 / 1280 / 390):
`private/planning/camwall_one_row_2600/index.html`. Grid top at 1920: 113-142 -> 82-86 px (one row in every skin); at 1280:
215-244 -> 136-140 px (two rows); tile width 1920: 381-395 -> 406-408 px, 1280: 211-225 -> 257-260 px. Phone (390): pixel-identical.

Not run here: the pixel specs (Linux baselines, runner), the backend (no backend change).

## Affected pixel specs (baselines to refresh on the runner)

None expected. The change draws only on the camera wall at 768 px and up (`actions-inline` is set by the wall alone; the small
capsule select is used by the wall's desktop bar alone; the shell only publishes a property). The pixel specs that open the wall or a
wall-like screen were checked: `pixel-skin-qa-2403` (the wall's phone icon row, mobile; the desktop image is the access cards screen),
`pixel-skin-qa-followup-2404` (a phone tile chip; a diagnostics badge), `pixel-wall-plan`, `pixel-wall-followups-2390`,
`pixel-medium-rest-2540` (the wall display `sw-wall` / kiosk, not `live-wall`). Their baselines are Linux-only (skipped on the PC), so
a runner run of these five is the confirmation; if one moves, it is one of them. The phone shots at 390 px are pixel-identical before and
after in all 12 skin / scheme pairs.

## Rollback

Revert the branch's commit. No setting, no migration, no backend change; the `actions-inline` attribute is opt-in (only the wall sets it).
