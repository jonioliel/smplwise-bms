# ALARM-FOLLOWUPS-2641 - the incident pill's room on the first row, the live event mode out of the entry chunk, tokens for the procedure's px

Branch `pilot/ALARM-FOLLOWUPS-2641` from tag `v2.64.0` (`c03cca630`), worktree `C:\cloude\wt-alarmproc-2660`. Target 2.64.1.
The three follow-ups the 2.64.0 train recorded for ALARM-PROCEDURE-2660 (`RELEASE-2640-ALL.md`, sections 4.10 and 7.1). Frontend only: no
route, migration, setting, permission or wire model. Fake data only; no device, no Home Assistant, no site access.

## 1. The pill covered the first row

**Root cause.** The pill ("אירוע פעיל", or "אירוע חדש · מעבר" while a jump of this station waits) hangs absolutely beside the floating
corner, outside the corner's box. Every reserve of the page's first row is a constant written for the corner (76 / 84 / 86 / 96 / 112 px,
plus the logos' measured width), and the header fit of the dropdown tabs measured the corner's box alone. Nothing knew about the pill. It
predates 2.64 (the same in v2.63.2).

The failing test came first (`tests/layout-alarm-pill-2641.spec.ts`: the pill is taken out of the hit test and every second pixel of its
box is asked what lies under it). On v2.64.0 it showed more than the reported case:

- 1024 px, investigate tabs: the pill over "בריאות מצלמות" and the strip's scroll arrow (the report); with the longer words ("12 אירועים
  פעילים", "אירוע חדש · מעבר", and both in English) up to 1200 px.
- Settings › Security: the long settings strip reaches the corner at **every** width, so the pill covered its last tab at 1920 px too.

**Fix.** `shell/pill-reserve.ts` measures where the pill ends and, only while one is drawn, sets `data-evpill` and `--sw-pill-end` on the
shell. Each reserve of that row reaches there instead of its constant: the tab rows (own row and dropdown placements 1-4), the phone's
section rows, `--sw-float-reserve` (the page title), `--sw-corner-extra` (setup hint, recorder restart and bridge key lines) and the home
strip. `header-fit.ts` counts the pill as part of the corner. Measured, not a constant: the width depends on the count, the language and
the logos beside it. The measurement is a ResizeObserver's on the pill and the corner's row: after the frame's layout and before its
paint, so a render of the shell lays nothing out to ask, and no painted frame shows the pill without its room (the spec records the frames).
With no incident open there is no attribute and no variable, and the layout is what it was.

**The jump pill** shows its dot alone below 1200 px (its name is the label and, new, the tooltip). The phone rule is unchanged.

**"Both pills together"**: they are never drawn together. The jump pill stands in for the active one while a jump waits; the spec asserts
exactly one pill in every case.

The pill moved from `.float` into `.cornerrow` (same place). Before, opening the search panel or the status popover widened `.float` and
pushed the pill aside; now it stays.

What changes on screen, all of it only while an incident is open: investigate tabs at 1024 px and up to 1200 px with the longer words; the
settings strip at every width; on a phone the first row ends about 40 px earlier when the corner has both keys. A strip that gets shorter
scrolls with its own arrows, as it does today.

Pictures (fake data, the runner's Chromium): `docs/evidence/alarm-followups-2641/before-after-1024-he.png`, `before-after-1024-en.png`.

## 2. The live event mode leaves the entry chunk

The entry keeps `incidents/store.ts` alone: the 15 s summary read, the current answer, the station switch. On-demand now, and held there by
`scripts/lazy-tags-check.mjs` (`NOT_IN_ENTRY`):

| module | what | comes with |
|---|---|---|
| `i18n/incidents.ts` | the words of the page, the procedure and the settings | the screens that show them |
| `api/incidents.ts` | the pages' calls and the demo data | the same |
| `incidents/jump.ts` (new) | the station's automatic jump, moved from the store unchanged | fetched by the store as soon as the module is on |

- **The pill never waits for a chunk.** Its four texts and the red dot's are the shell's own (`i18n/msg/shell.ts`, English in the shell's
  pack); they exist once.
- **The jump reacts as before.** The store asks for `jump.ts` (2.4 KB) in the same tick as the first summary read. The first answer only
  learns what was open already, so the chunk has a whole poll (15 s) to land before anything could jump. Answers that come before it are
  held and then counted together; the station decides once, on the last. A failed fetch is asked again with every poll (`chunkLoader`, a
  fresh address, so Chromium really asks). Module off: neither is fetched.

| entry chunk (`vite build`, Linux runner) | gzip | raw |
|---|---|---|
| v2.64.0 (its baseline) | 672,413 B | 2,301,674 B |
| this branch | **663,829 B** (-8,584) | **2,277,925 B** (-23,749) |
| budget 2.64.0 (margin 1 %) | 680,000 | 2,325,000 |
| budget now (margin **5 %**) | 698,000 | 2,392,000 |

The margin is back at 5 % as asked. Note that 5 % over a smaller entry is still a higher ceiling than the 1 % one (and than the 670,000 of
2.47-2.63): the entry itself is 25.8 KB above PERF-2490's 638,012.

### Is anything slower for an operator? No difference found

Measured on the Linux runner, both production builds in one session (an earlier run on the loaded PC was dropped as noise). The runner was
busy too (load average 9-30), so every number comes with its spread or a control.

**After the page is up** - 3 repeats, 10 loads each per build, a 0.7 s poll instead of 15 s; median of each repeat in ms (p90 in brackets):

| | v2.64.0 | this branch |
|---|---|---|
| answer -> pill drawn, local | 1.8 / 2.0 / 3.3 (2.4 / 3.7 / 5.8) | 1.7 / 2.6 / 3.3 (5.1 / 5.9 / 6.5) |
| answer -> pill drawn, 10 Mbit/s + 40 ms | 1.9 / 2.1 / 3.5 (4.3 / 3.4 / 5.5) | 1.7 / 2.5 / 3.2 (3.6 / 4.3 / 4.2) |
| answer -> the station has jumped, local | 2.3 / 2.6 / 4.5 (4.9 / 6.8 / 7.6) | 2.5 / 3.3 / 4.4 (3.8 / 11.8 / 8.0) |
| answer -> the station has jumped, 10 Mbit/s + 40 ms | 2.4 / 3.2 / 6.6 (4.6 / 6.9 / 12.9) | 2.3 / 3.3 / 4.2 (5.1 / 13.5 / 7.4) |
| the jump chunk is there after the first summary, local | - | -4 / -20 / -31 (173 / 14 / -4) |
| the same, 10 Mbit/s + 40 ms | - | 103 / 90 / 35 (271 / 121 / 107) |

The jump chunk is there at the latest 0.3 s after the first answer (p90), and the first answer that can make a station jump is 15 s later.

**Loading the page** - the same three repeats showed "shell ready" 31-42 ms later on the branch, each time (local; the 10 Mbit/s runs went
both ways), with 10 loads per build, a fixed order and no control. Repeated properly: 40 loads per arm in random order, v2.64.0 twice as a
control; median of the paired differences against v2.64.0 and its 95 % bootstrap interval:

| | control (v2.64.0 again) | this branch |
|---|---|---|
| shell ready, one incident open | -8 ms [-46, +20] | -1 ms [-42, +36] |
| pill drawn, one incident open | -7 ms [-51, +21] | -19 ms [-56, +15] |
| main-thread time, one incident open | -12 ms [-36, +31] | -4 ms [-31, +52] |
| shell ready, no incident | -20 ms [-72, +3] | -28 ms [-59, +23] |
| main-thread time, no incident | -15 ms [-73, +22] | -4 ms [-52, +37] |

So no difference was found, and one under about 40 ms could not have been seen. What is real and small: with a pill drawn the page does 2 more
layouts and 2 more style passes (25 -> 27, 104 -> 106) - the room being made - for about 7 ms of style time [+3, +14]; layout time is 5 ms
lower [-13, -1]. With no incident open the counts are equal.

## 3. px literals

`procedure-panel.ts` 12, `procedures-editor.ts` 1, `investigate-incidents.ts` 2 read the spacing / control tokens (`--sw-s-*`,
`--sw-check-touch`, `--sw-ctl-h-sm`, `--sw-r-xs`, `thin`) and the shared phone query `PHONE_MQ`. The pill's own `8px` became `--sw-s-2` and
pays for the one new breakpoint (1199 px). Design ratchet px-literal **25542 -> 25527** (baseline lowered with `--update`).

No visible change, shown on the runner: the incident page, its sheets, the procedure editor and the settings, Hebrew and English, three
projects, pill hidden, fixed clock. The computed styles are identical (36 of 36 files). Of 48 pictures 32 are byte-identical; the 16 others
are no more than the build differs from itself - v2.64.0 photographed twice differs in 20 of 48. The largest difference on both sides is the
focus ring of the "change procedure" sheet, taken before or after its autofocus landed.

## 4. Checks

On the Linux runner unless said otherwise, production build, `--retries=0`. Heads: `bfc24e927` (pixel / investigate run), `afaa59d4c` (final
run), `b3d6bf8e3` (last product commit; after it only this note, its pictures and the measured sizes in `gates-baseline.json`).

| check | head | result |
|---|---|---|
| `layout-alarm-pill-2641` on v2.64.0 (written first, PC) | `c03cca630` | 38 failed, 16 passed - the overlap, as expected |
| the two new specs + `evidence-alarm-procedure-2660`, `evidence-incidents`; three projects | `b3d6bf8e3` | **151 passed, 8 skipped, 0 failed** |
| incidents, alarm, header, logo, dropdown, shell, two pixel specs (23 files), three projects | `afaa59d4c` | 965 passed, 368 skipped, **2 failed** (A, B below) |
| every `pixel-*` spec, investigate (events, event detail, cases, history map, review), playback layouts | `bfc24e927` | 789 passed, 438 skipped, 15 failed (C below); no pixel baseline moved or refreshed |
| `evidence-tabs-dropdown` on a Vite dev server | `b3d6bf8e3` | 48 passed, 6 skipped |
| node unit lane, whole | `b3d6bf8e3` | 6607 passed, 36 skipped, **1 failed** (D below) |
| tsc (app, tests, scripts), eslint `src`, `unused-exports --enforce`, `lazy-tags-check` | `b3d6bf8e3` | exit 0 each |
| `design_ratchet.py` | `b3d6bf8e3` | no count above the baseline; px-literal 25527 |
| `bundle-budget.mjs --enforce` | `b3d6bf8e3` | 663,829 of 698,000 gzip; 2,277,925 of 2,392,000 raw |

The failures:

- **A** `evidence-header-order-2620:432` [desktop] wall `/live/wall` 1100 ltr (M3): 2-4 frames in placement 4 before placement 1. Not new: the
  same test repeated 8 times fails once on v2.64.0 and twice here, with the same message (too few to compare the rates), and it was
  quarantined in 2.63. The spec mocks no incident, so no pill is drawn in it.
- **B** `layout-alarm-procedure-worst-2660:134` [mobile] default en 360x740: the checklist measured once more after it had settled. Seen once,
  under load; 40 repeats on this branch and 40 on v2.64.0 all pass, as did the earlier run of the file at `a3a3b1f88`. The suspicion that the
  pill's room resizes the panel is refuted: its box is the same with and without the pill at 7 window sizes, Hebrew and English, both builds.
  **The cause is not known.**
- **C** a fault of the run, not of the product: `evidence-tabs-dropdown` imports `/src/...` modules, which a production build does not serve. Run
  again on a dev server (the row below it).
- **D** `unit-palettes:253`: `unit-page-look-2640.spec.ts` sets a fake `document` and never restores it, so this test fails whenever both land in
  one worker (reproduced with the two files alone, `--workers=1`). Both files are v2.64.0's and belong to another row: reported, not edited.

The whole unit lane also found a fault of this branch, fixed in `b3d6bf8e3`: `--sw-pill-end` was read without a declared default
(`unit-designtokens-297`).

NOT_RUN: the backend suite (no backend change), the evidence specs of other screens, the kiosk wall, a real station or an installed system.

## 5. For the registry (not edited here)

- tasks: `ALARM-FOLLOWUPS-2641` - REVIEW, branch and head as reported.
- requirements: `R-ALARM-FOLLOWUPS-2641-1` the incident pill covers nothing of the page's first row (Hebrew, English; 1024-1920 px, tablet,
  phone; tabs and dropdown placements); `-2` the live event mode's words, calls and station jump are not in the entry chunk and the jump
  behaves as before; `-3` the px ratchet stands at 25527.
- test catalog: `AT-ALARM-FOLLOWUPS-2641-1` `layout-alarm-pill-2641.spec.ts`; `-2` `evidence-alarm-jump-chunk-2641.spec.ts`,
  `unit-alarm-followups-2641.spec.ts`, `lazy-tags-check.mjs`, `bundle-budget.mjs --enforce`; `-3` `design_ratchet.py`.

## 6. Seen, not changed

The list's subtitle says "1 אירועים פעילים" / "1 active incidents" for a single incident (`listSubOpen`); the pill has a singular.
