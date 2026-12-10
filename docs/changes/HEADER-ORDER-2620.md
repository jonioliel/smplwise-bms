# HEADER-ORDER-2620 - the title at the start, the navigation chips right after it (every screen)

Branch `pilot/HEADER-ORDER-2620` from `pilot/CAMWALL-FILL-2620` at `4706f0c51` (needs its `sw-page` stack-mode fix), worktree
`C:\cloude\smplwise-headerorder-2620`. Row for 2.62 (or 2.62.1). Not merged.

## Owner decision (10.12, every screen)

On a wide screen the page title sits at the start edge (RTL: the far right). The shell's navigation dropdown chips (the section dropdowns,
e.g. "כל המצלמות", "לייב") sit DIRECTLY after the title with a small gap. The page's controls row starts flush at the start edge. The logos
and the status dot stay at the far end. LTR mirrors it. This is the default everywhere and stays changeable in the settings.

His 2.61 screens (the camera wall and a single camera, ~2000 px) showed the chips at the START edge, before the title, as fixed 190 px chips
right after the developer / installer logos, the title after them - that is placement 4 (`ui.dd_place` = 4; see "Stored values").

## The mechanism (unchanged in shape)

`ui.dd_place` (installation default + personal override): 1 own row, 2 far end, 3 right after the title, 4 the start edge before the title.
Below 1100 px every placement draws as the own row. The areas / screens in `DD_PLACE_DECLINED` / `DD_PLACE_DECLINED_SCREENS` (settings,
infrastructure, the service-management settings screen) keep drawing 3 as the own row (`data-dd-fallback="declared"`), unchanged.

## What changed

1. **Default 3.** `DD_PLACE_DEFAULT` (`shell/tabs-mode.ts`) and the backend twin (`services/dd_style.py` `DEFAULT_PLACE`,
   `services/settings_store.py` DEFAULTS) are `3` (was `1`). An unreadable stored value reads as 3. Nothing is migrated (below).
2. **Placement 3 is "directly after the title", measured** (`shell/dd-place-fit.ts` `afterTitle`, pure + unit-tested; `shell/header-fit.ts`):
   - the title is its glyphs (a text range), plus a control that wraps / overlaps it (the devices area selector) and the small icon keys
     (<= 48 px) attached right after it (<= 20 px gap: a camera switcher chevron, a rename pencil);
   - the chips go `DD_GAP` (12 px) after that, on the title's line. A title drawn lower than the chips' own hang (under a row of the
     screen's own segments) by more than 24 px brings the chips down to its line, centred on it (it used to be a collision -> own row);
   - **the old "first free gap of the row" is gone**: the chips used to jump past whatever followed the title (the page's actions) to the
     middle or the far end. That never happens now.
3. **Fallback rule** when the title's row has no room right after the title (a control there, a long title, the floating corner, the
   viewport edge):
   1. wait `DD_UNDER_WAIT_MS` (400 ms; a page with its actions on the title's row - `sw-page actions-inline` - makes the room a frame after
      the shell published it, `--sw-dd-span-room`); nothing moves meanwhile (on a fresh route the chips stay hidden: the first-paint burst
      runs on, up to 45 more frames, while that wait is pending);
   2. then the **row under the title, at the title block's start edge** (`data-dd-row="under"`). Only when the title belongs to an `<sw-page>`:
      the shell sets `--sw-dd-under-room` on THAT page (chip height + 8 px), which keeps the room under its title block (`.head` block-end
      padding; `:host` resets it to 0 so a nested page never inherits it); the chips drop by `--sw-dd-drop` (a margin). The choice sticks
      for the route until the width or the route changes (the room it opens moves the page's actions; it must not flip back);
   3. only then the own row: a title outside `sw-page` with no room after it, or any measured overlap that persists `DD_COLLIDE_MS`
      (the existing safety net, `data-dd-fallback="collision"`).
   Never the far end or the middle.
4. **The controls' row starts flush at the start edge when it wraps** (`components/sw-page.ts`): the start reserve (`--sw-lead-reserve`:
   the developer / installer logos at the start, placement 4's chips) is the title block's start padding in every mode, not the header's.
   CAMWALL-FILL-2620 did this for the stack mode; now the plain header and the `flush` header too, so a wrapped actions row is not indented
   by the logos' width. `fitActions` reads the start reserve from the title block in both modes (same arithmetic as before).
5. `data-dd-row` (`title` | `under`) on `sw-app` for the specs.
6. Settings card text (Settings > `#/system/diagnostics?tab=tabs` "לשוניות" > "מיקום התפריט הנפתח בכותרת"): the default is "right after the
   title (the row under the title when there is no room)"; "2-4 experimental" removed. HE + EN.

## Stored values - nothing migrated silently

`read_settings` returns the stored value when one exists; the default only fills a key that was never written (`PATCH /settings` writes only
the keys it is sent). So:
- an installation that never saved the placement moves from 1 to 3 on update;
- an installation that saved one (1, 2, 3 or 4) keeps it; a user's own preference (`/me/prefs`, `ui.dd_place`) keeps winning over both.

**The owner's sites:** his 2.61 screenshots show fixed-width (~190 px) chips at the start edge right after the logos, the title after them:
that is placement **4**, so a value is stored there (not 2 - placement 2 puts the chips at the far end, beside the SmplWise logo and the
status dot). These sites will NOT change by themselves. A personal override could also be stored per user.

**How to switch an existing site:** Settings ("הגדרות") > "לשוניות" tab (`#/system/diagnostics?tab=tabs`) > card "מיקום התפריט הנפתח
בכותרת": column "ברירת המחדל של ההתקנה" -> "מיד אחרי הכותרת" (needs system.configure). Each user who set the column "ההעדפה שלי" to a
placement switches it back to "לפי ההתקנה" (or to "מיד אחרי הכותרת"). The card's "מה פעיל אצלי עכשיו" line shows the effective value.

## Tests

| What | Command | Result |
| --- | --- | --- |
| tsc (app) | `npx tsc --noEmit -p .` | PASS |
| eslint (changed files) | `npx eslint --pass-on-unpruned-suppressions <files>` | PASS |
| design ratchet | `PYTHONUTF8=1 python scripts/design_ratchet.py` | PASS (px-literal 25508, one below the baseline) |
| vite build + entry budget | `npx vite build`; `node scripts/bundle-budget.mjs --dir dist --enforce` | PASS - entry gzip 644,483 B (budget 670,000) |
| unused exports | `node scripts/unused-exports.mjs --enforce` | PASS |
| spec lint | `python scripts/gate/lint_spec_waits.py <the 3 changed / new specs>` | PASS (0 findings) |
| backend | `pytest tests/test_dd_style.py` | PASS (37) |
| units, desktop + mobile | `unit-dd-place`, `unit-followups-2610`, `unit-camwall-one-row-2600`, `unit-infra-pages`, `unit-lead-reserve` | PASS (96) |
| evidence (new) | `evidence-header-order-2620.spec.ts` (13 screens x 1920 / 1440 / 1100 x RTL / LTR = 78), Vite dev server | PASS (78) |
| i18n | `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `unit-i18n-core`; `node scripts/i18n_missing_keys.mjs` | PASS (39); exit 0 |
| dd-place layout | `layout-dd-place`, `layout-dd-first-paint`, `layout-dd-click` (desktop project, Vite dev server, 4 workers) | run 1: 86 / 91; the 5 red: devices placement 3 (the chips centred 9 px low on the area selector's title - the title-line drop now needs > 24 px; the spec counts a control that wraps the title as the title), first paint of devices / tickets placement 3 (the chips painted on the title row, then moved under it - the first-paint burst now runs on while the under-row wait is pending), and two timing reds under load (devices placement 2 first paint: title not drawn in 10 s; the safety-net test: the collision re-check came after its 5 s poll). Re-run of those 15 cases after the fixes: PASS (15) |

The evidence spec sets the dropdown mode and does NOT set a placement (the default applies). Per case: the chips' start edge is `DD_GAP`
+-4 px after the title's end edge (or after an attached icon key) on the title's line, or - on the row under the title - below it at the
title block's start edge (+-2 px); no chip overlaps the title, a control of the top rows or the floating corner; inside the viewport; the
document does not scroll on either axis; a wrapped / stacked `sw-page` controls row starts within 4 px of the start edge; the declined
areas (settings, infrastructure) draw the own row above the title. Measured outcomes (1440 RTL): home, wall, single camera, map, schedules,
automations, WisKey: `title`; tickets at 1100: `under` (title + chips + actions do not fit);
settings and infrastructure: `1 declared`; notices: no chips (one page).

NOT_RUN here: the full pixel suite (linux baselines, runner only), the phone / tablet projects of the evidence and layout-dd-place specs
(those set their own viewports; the phone path is unchanged - placements need >= 1100 px), the gate's full fixture sweep.

## Pixel baselines

The default tab mode is `tabs` (`TAB_MODE_DEFAULT`); placement only exists in the dropdown mode. No `toHaveScreenshot` spec (pixel-* and the
`*-snapshots` dirs) sets `ui.tabs_mode` = dropdown or a placement, and none draws the start-side logos (`--sw-lead-reserve` > 0), the only
case where the `sw-page` reserve move changes a picture. Expected baseline moves: **none**. If the runner's pixel lane shows header diffs,
they are in specs that render the dropdown mode at >= 1100 px; refresh those per spec file. Evidence pictures (not baselines) that change:
`evidence-camwall-fill-2620` / `evidence-camwall-one-row-2600` placement-3 shots, `layout-dd-place` SW_DD_SHOTS.

## Rollback

Revert the commit. A site that wants the old look without a revert: set the installation default to 1 in the card above.

## DRAFT CHANGELOG lines (for the release owner; not in smplwise_vms/CHANGELOG.md)

- EN: The page title now starts the header row and the section dropdowns follow it directly (new default for the header dropdown
  placement: "right after the title"). When there is no room after the title they move to the row under it, at its start - never to the
  middle or the far end. A wrapped controls row starts at the start edge. Installations that saved a placement keep it (Settings > Tabs >
  Header dropdown placement).
- HE: כותרת הדף פותחת עכשיו את שורת הכותרת, והתפריטים הנפתחים של האזור באים מיד אחריה (ברירת מחדל חדשה למיקום התפריט הנפתח: "מיד אחרי
  הכותרת"). כשאין מקום אחרי הכותרת הם עוברים לשורה שמתחתיה, בתחילתה - לעולם לא לאמצע או לקצה הרחוק. שורת הפקדים שנשברת מתחילה בקצה ההתחלה.
  התקנה ששמרה מיקום שומרת אותו (הגדרות > לשוניות > מיקום התפריט הנפתח בכותרת).
