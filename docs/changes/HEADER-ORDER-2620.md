# HEADER-ORDER-2620 - the navigation chips at the start edge, the page title right after them, the controls row flush under it

Branch `pilot/HEADER-ORDER-2620` from `pilot/CAMWALL-FILL-2620` at `4706f0c51` (needs its `sw-page` stack-mode fix), worktree
`C:\cloude\smplwise-headerorder-2620`. Row for 2.62.1. Not merged.

## Owner decisions (10.12)

1. (afternoon, every screen) A fixed header order on a wide screen; the page's controls row starts flush at the start edge (RTL: the right);
   the logos and the status dot stay at the far end; LTR mirrors it; the default everywhere, still changeable in the settings.
   First reading: title first, chips right after it (placement 3) - commit `b7ec516a0`.
2. (22:05, revision) The chips at the START edge (RTL: the right), the title to their left on the SAME top row - "כל המצלמות" to the left of
   the "לייב" and "כל המצלמות" dropdowns - to save that row's space; the dead space under it must shrink. That is placement **4**.
   This commit makes 4 the default and finishes it; placement 3's measured "right after the title" from (1) stays as the option.

His 2.61 screens (the camera wall and a single camera, ~2000 px) already showed placement 4 (fixed 190 px chips at the start edge after the
developer / installer logos, the title after them) - so his sites most likely store `ui.dd_place` = 4 (see "Stored values"): they get the
placement-4 fixes below without any setting change.

## The mechanism (unchanged in shape)

`ui.dd_place` (installation default + personal override): 1 own row, 2 far end, 3 right after the title, 4 the start edge before the title.
Below 1100 px every placement draws as the own row (the phone is unchanged). The areas / screens in `DD_PLACE_DECLINED` /
`DD_PLACE_DECLINED_SCREENS` keep drawing 4 as the own row (`data-dd-fallback="declared"`), unchanged and for their recorded reasons:
settings (`system`: the settings menu column holds the start edge, the title sits under the section's tab row) and infrastructure (`infra`:
no title on the first row, a per-page toolbar there), and the service-management settings screen.

## What changed

1. **Default 4.** `DD_PLACE_DEFAULT` (`shell/tabs-mode.ts`) and the backend twin (`services/dd_style.py` `DEFAULT_PLACE`,
   `services/settings_store.py` DEFAULTS) are `4` (was `1`). An unreadable stored value reads as 4. Nothing is migrated (below).
2. **Placement 4's start reserve is exact and includes the alarm button** (`shell/sw-app.ts`): the title block keeps
   `--sw-lead-reserve` = the chips' extent from the row's start (30 px + 190 px a chip + 12 px between them) less 2 px, plus the start
   logos (`--sw-lead-brand`) and, when the security pair shows its alarm button, 44 px more (`data-dd-pin`, new, set by the shell).
   One chip 218 px, two 420 px (they were 204 / 440: two chips left 46 px before the title and the alarm button only 2 px). A page that
   starts its title block 14 px or more in from the row's edge (every skin's page padding; the `flush` header's 16 px) keeps at least
   `DD_GAP` (12 px) between the last chip and its title - 26 px at the usual 28 px.
3. **The controls row starts flush at the start edge, below the chips** (`components/sw-page.ts`): the start reserve is the title block's
   start padding in every mode, not the header's (CAMWALL-FILL-2620 did the stack mode; now the plain and the `flush` header too - the
   "toolbar indented by ~440 px" bug of placement 4 is gone everywhere), and in placement 4 the title block is at least as tall as the
   chips (`--sw-dd-lead-h`, the measured chip height), so a row that wraps under the title starts below them, never beside them. The rows
   are the header's normal 10 px apart: no dead band.
4. **`actions-stack`** (ported from the CAMWALL-R2 mockup, `mockup/CAMWALL-R2` `6b172238a`): an opt-in `sw-page` attribute - with
   `actions-inline`, the actions always take their own row under the title (`data-actions="stack"`, not measured). The mockup's other
   `sw-page` change (the start reserve on the title row only) is item 3. No product screen opts in here: the wall keeps CAMWALL-ONE-ROW-2600's
   measured choice (owner 09.12: "all of them in one row" when they fit; otherwise the row under the title - with 12 cameras mocked it is
   that row at 1280 / 1440 / 1920 px, flush at the start edge right under the title). One attribute in `live-wall.ts`
   (`?actions-stack=${!phone}`) switches the wall to the mockup's always-stacked form if the owner wants that (not done here: the wall
   files belong to the CAMWALL row).
5. **A title with no room beside the chips takes the own row** (`shell/header-fit.ts`, `shell/dd-place-fit.ts` `textLines` / `lineBoxes` /
   `squeezedTitle`, pure + unit-tested): in placement 4, a title drawn on more than one line that would fit on one line in its own width
   plus the chips' reserve counts as a collision; after `DD_COLLIDE_MS` the route draws as 1 (`data-dd-fallback="collision"`). A title that
   wraps even without the chips does not count. Seen only at 1100 px (the wall's "כל המצלמות", a camera name) - not at 1280 / 1440 / 1920.
6. **Placement 3 (the option)** - from the first commit: measured directly after the title (the title's glyphs plus a control wrapping it
   and small icon keys attached to it, then `DD_GAP`), never "the first free gap of the row" (the chips used to jump past the page's actions
   to the middle or the far end); with no room there, after `DD_UNDER_WAIT_MS` (400 ms) the row under the title at its start edge
   (`data-dd-row="under"`, `--sw-dd-under-room` on that `sw-page`, `--sw-dd-drop`), only then the own row. A title drawn more than 24 px
   below the chips' hang brings them down to its line.
7. Settings card text (Settings > `#/system/diagnostics?tab=tabs` "לשוניות" > "מיקום התפריט הנפתח בכותרת"): the default is "start of the
   title row, before the title (its own row when the title has no room there)"; "2-4 experimental" removed. HE + EN. `DOCS.md`,
   `DOCS_HE.md` and the Hebrew user guide (`80-settings_HE.md`) say the same.

## Stored values - nothing migrated silently

`read_settings` returns the stored value when one exists; the default only fills a key that was never written (`PATCH /settings` writes only
the keys it is sent). So:
- an installation that never saved the placement moves from 1 to 4 on update;
- an installation that saved one (1, 2, 3 or 4) keeps it; a user's own preference (`/me/prefs`, `ui.dd_place`) keeps winning over both.

**The owner's sites:** his 2.61 screenshots show placement 4 (fixed-width chips at the start edge right after the logos, the title after
them; placement 2 would put the chips at the far end beside the SmplWise logo), so 4 is stored there (installation or his own preference):
nothing to switch; the fixes above apply on update.

**How to switch a site that stored another value:** Settings ("הגדרות") > "לשוניות" tab (`#/system/diagnostics?tab=tabs`) > card "מיקום
התפריט הנפתח בכותרת": column "ברירת המחדל של ההתקנה" -> "בתחילת שורת הכותרת, לפני הכותרת" (needs system.configure). Each user who set the
column "ההעדפה שלי" switches it back to "לפי ההתקנה". The card's "מה פעיל אצלי עכשיו" line shows the effective value.

## Tests

All on this PC (Windows, Vite dev server with mocked APIs for the browser specs, desktop project unless said).

| What | Command | Result |
| --- | --- | --- |
| tsc (app, tests) | `npx tsc --noEmit -p .`; `npx tsc --noEmit -p tsconfig.tests.json` | PASS, PASS |
| eslint (changed files) | `npx eslint --pass-on-unpruned-suppressions <files>` | PASS |
| design ratchet | `PYTHONUTF8=1 python scripts/design_ratchet.py` | PASS (px-literal 25509 = baseline) |
| vite build + entry budget | `npx vite build`; `node scripts/bundle-budget.mjs --dir <out> --enforce` | PASS - entry gzip 645,117 B (budget 670,000), raw 2,217,540 B |
| unused exports | `node scripts/unused-exports.mjs --enforce` | PASS |
| spec lint | `python scripts/gate/lint_spec_waits.py <the 3 changed specs>` | PASS (0 findings) |
| backend | `pytest tests/test_dd_style.py` | PASS (37) |
| units + i18n, desktop + mobile projects | `unit-dd-place`, `unit-followups-2610`, `unit-camwall-one-row-2600`, `unit-infra-pages`, `unit-lead-reserve`, `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-i18n-core`; `node scripts/i18n_missing_keys.mjs` | PASS (156); exit 0 |
| evidence (placement 4, the default) | `evidence-header-order-2620.spec.ts`: 13 screens x 1920 / 1440 / 1280 / 1100 x RTL / LTR | PASS (104) |
| dd-place layout | `layout-dd-place` (every placement at 1440 / 1024 / 390 + the default swept at 1920 / 1280), `layout-dd-first-paint`, `layout-dd-click` | PASS (101: 93 + the 8 demo first-paint cases re-run on a restarted dev server - they had failed only because the server's hot reload of `tabs-mode.ts` gave the spec's dynamic import a second module instance) |
| dropdown-mode specs against the new default | `dropdown-capsule`, `dropdown-phone-choice`, `dropdown-picker-choice`, `dropdown-styles`, `evidence-tabs-dropdown-settings`, `evidence-tabs-dropdown`, `evidence-tabs-pair-scroll`, `evidence-tabset-293`, `layout-dropdown-fit`, `tabs-mode-apply`, `layout-header-logo-295`, `sticky-bar-2582`, `evidence-camwall-fill-2620`, `evidence-camwall-one-row-2600`, `evidence-infra-tabs` | PASS (200, 9 skipped by their own project rules) |

The evidence spec sets the dropdown mode and does NOT set a placement. Per case: placement 4 with no fallback (at 1100 px a title that has
no room beside the chips may take the own row - the wall and the single camera do; nothing falls back at 1280 / 1440 / 1920); the chips
start at the page's start edge (+-8 px); the title (or the key that starts its block) on the chips' row, 11-48 px after the last chip (26 px
measured); no chip overlaps the title, a control of the top rows or the floating corner; inside the viewport; the document does not scroll
on either axis; a wrapped controls row starts within 4 px of the start edge and below the chips; settings and infrastructure draw the
declared own row above the title.

Measured (RTL; LTR mirrored): home, wall, camera, map, schedules, automations, tickets, WisKey: placement 4, title 26 px after the last
chip (the alarm button included); the wall's and the tickets' controls on the row under the title, flush at the start edge, 10 px under
it, the content right under them.

NOT_RUN: the pixel suite (linux baselines, runner only - the runner is down), the gate's full fixture sweep, the phone / tablet projects
of the browser specs (layout-dd-place covers 1024 and 390 px inside the desktop project; placement needs >= 1100 px, the phone path is
untouched). The first commit's results (placement 3 as the default) are superseded by these.

## 2.62.1 review follow-ups (2026-12-11)

- M2: `evidence-header-order-2620.spec.ts` had no project gate; it sets its own 1100-1920 px viewports, so the tablet and mobile
  projects ran its cases again. A `test.beforeEach` skips every project but `desktop` (as `evidence-camwall-fill-2620` /
  `evidence-camwall-one-row-2600` do).
- M3: at 1100-1279 px (the dropdown placements start at 1100; the iPad in landscape is 1180 / 1194) a title the start-edge chips
  squeezed (placement 4) was drawn wrapped for DD_COLLIDE_MS (900 ms) and then moved to the own row, on every entry to the route.
  `header-fit.ts` now:
  - falls back in the pass that measured the squeeze (no 900 ms wait). While a web font is still loading the measure can change, so
    that case keeps the old wait and measures again the moment `document.fonts.ready` resolves;
  - keeps the per-frame burst after a route entry running (at most DD_FIT_FRAMES more frames) while placement 4 has not seen the
    screen's title yet - a screen that draws its heading when its data arrives was otherwise measured only by the 1.2 s tick, the
    wrapped title on screen meanwhile - and observes the measured title for size changes (the resize observer runs before paint), so
    a title that wraps after it was first drawn is measured before that frame is painted;
  - remembers the squeezed route per window width and interface language (`squeezedAt`); `sw-app` passes the asked placement to
    `enterRoute`, and the next entry of that route at that width starts on the own row from its first frame. Other collisions (a
    chip over a control, the corner, off the page) keep the DD_COLLIDE_MS wait as before (a loading screen's provisional header).
  - The evidence: `evidence-header-order-2620.spec.ts` "no jump on entering the route" - the app is opened on another screen first,
    the route is entered as the user does (twice), and every frame is sampled after it was painted: one placement and one line count
    from the title's first painted frame on (the screen's own title text; a screen moving its title while its data loads is its own
    business). 8 screens with chips + settings x 1180 / 1100 x RTL / LTR. `assertScreen` allows the own row below 1280 px (was: at
    1100 only).
  - Residual, allowed by the check on the FIRST entry only: one painted frame (16 ms) of the squeezed title, when a screen draws its
    heading from its own animation-frame / resize callback after the shell's per-frame measurement of that frame (seen once in three
    runs of the wall at 1100 px RTL). The second entry of the route allows none (the remembered own row from its first frame).
  - Before / after (same check, 1100 px, first entry; painted frames of the wrapped title before the own row): with the fix reverted
    the wall RTL 87, the wall LTR 50, the camera RTL 57, the tickets RTL 12; with the fix 0 (one run of the wall RTL: 1).
  - At 1180 px no screen of the evidence mocks squeezes (placement 4 holds on all 8); the 1180 cases show the title steady there.
- L2: `tabs-mode.ts` said the default placement is 3; it is 4 (`DD_PLACE_DEFAULT`).
- L6 (checked, not reproduced, no change): `brand.logo_side = start` with the tallest logo (company size `xl`, 51 px at 8 px from the
  top), a 900 px action injected into the page's actions slot so the row wraps, single-line and wrapped titles, tabs mode and
  placement 4, 820 / 1100 / 1180 px, on `/devices/schedules`, `/wiskey/overview`, `/devices/notices` (22 cases): the wrapped actions'
  row starts at 82 px (the title block is 58 px tall from 14 px, plus the 10 px row gap) - 23 px below the logo's bottom; no overlap.
  The row could reach the logo only with a title block under about 45 px (a much smaller `--sw-h1`); measured in design a (the
  default skin) only - the other skins' title sizes were not measured. Not fixed.

### 2.62.1 tests (PC, Vite dev server with mocked APIs, workers 2-3; the PC was shared and loaded)

| What | Result |
| --- | --- |
| tsc (app, tests) | PASS, PASS |
| eslint (`header-fit.ts`, `sw-app.ts`, `tabs-mode.ts`) | PASS |
| desktop: `evidence-header-order-2620` (104 + 36 new), `layout-dd-place`, `layout-dd-first-paint`, `layout-dd-click`, `unit-dd-place`, `unit-shell-timers`, `unit-followups-2610` | 278 passed, 6 failed under load; the 6 re-run alone: 22 passed (the -g matched every placement of them). The 6: three 1920 RTL evidence cases timed out at 120 s (the first cases after a dev-server restart, cold module compile), first paint of devices / tickets in placement 3 (chip followed the title), the safety net (5 s poll) |
| desktop, the placement-3 first-paint cases, `--repeat-each=3` | fix: 6 failed while tsc ran beside it, then 6 passed quiet; base (HEAD sources): 6 passed quiet - load-sensitive, the placement-3 path is not touched by this change |
| tablet sample: `evidence-header-order-2620`, `layout-dd-first-paint`, `layout-dd-click`, `unit-dd-place` | 43 passed, 140 skipped (the evidence spec's new desktop gate), 1 failed (the same placement-3 first-paint case, tsc running beside it) |
| desktop: `evidence-camwall-fill-2620`, `evidence-camwall-one-row-2600`, `layout-header-logo-295`, `layout-logo-side-295` | 69 passed, 4 skipped (their own project rules) |

NOT_RUN: the pixel suite, the mobile project, the full gate.

## Pixel baselines

The default tab mode is `tabs` (`TAB_MODE_DEFAULT`); a placement only exists in the dropdown mode. No `toHaveScreenshot` spec (`pixel-*`
and the `*-snapshots` dirs) sets `ui.tabs_mode` = dropdown or `ui.dd_place`, and none draws the start-side logos (`--sw-lead-reserve` > 0
outside the dropdown placements) - the only cases where these changes move a picture. Expected baseline refreshes: **none**. NOT verified
on the runner (linux baselines; the runner is down). If its pixel lane shows header diffs, they are in specs that render the dropdown mode
at >= 1100 px; refresh those per spec file. Evidence pictures (not baselines) that change: `evidence-camwall-fill-2620` /
`evidence-camwall-one-row-2600` placement-4 shots, `layout-dd-place` `SW_DD_SHOTS`.

## Rollback

Revert the commits. A site that wants the old look without a revert: set the installation default to 1 in the card above.

## DRAFT CHANGELOG lines (for the release owner; not in smplwise_vms/CHANGELOG.md)

- EN: The section dropdowns now start the header row and the page title follows them on the same row (new default for the header dropdown
  placement: "start of the title row, before the title"); the page's controls row sits right under it, starting at the start edge. The room
  kept before the title is exact (the alarm button included), and a title that has no room on that row moves to its own row instead of
  wrapping. Installations that saved a placement keep it (Settings > Tabs > Header dropdown placement).
- HE: התפריטים הנפתחים של האזור פותחים עכשיו את שורת הכותרת, וכותרת הדף באה מיד אחריהם באותה שורה (ברירת מחדל חדשה למיקום התפריט הנפתח:
  "בתחילת שורת הכותרת, לפני הכותרת"); שורת הפקדים של הדף ממש מתחתיה ומתחילה בקצה ההתחלה. המקום שנשמר לפני הכותרת מדויק (כולל כפתור
  האזעקה), וכותרת שאין לה מקום בשורה עוברת לשורה משלה במקום להישבר לשתי שורות. התקנה ששמרה מיקום שומרת אותו (הגדרות > לשוניות > מיקום
  התפריט הנפתח בכותרת).
