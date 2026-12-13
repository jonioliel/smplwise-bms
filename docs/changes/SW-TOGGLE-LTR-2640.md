# SW-TOGGLE-LTR-2640 - the switch knob left its track in the English interface

Branch `pilot/SW-TOGGLE-LTR-2640` from `origin/release/2632-all` (`49aea7d6f`), worktree `C:\cloude\wt-swtoggle-2640`. Target: the next
train after 2.63.2 (the lead decides). Frontend CSS only. PC only: no runner, lab, NMC, device or Home Assistant was contacted.

## The defect

In the English interface (`<html dir="ltr">`) every shared switch (`sw-toggle`) that is ON drew its knob outside the track, on the left.
Hebrew (RTL, the default) was correct. It hits every ON switch on every English screen, both sizes, and the Arx Soft skin's own switch.

## Cause

The knob is the button's `::after`. It starts at the track's inline start (`inset-inline-start: 3px`: the right edge in RTL, the left edge
in LTR) and an ON switch moves it with a physical transform, `translateX(-18px)`, which is "towards the inline end" only in RTL. The LTR
override was written as:

```css
:host-context([dir='ltr'][checked]) button::after { transform: translateX(18px); }
:host-context([dir='ltr'][size='sm'][checked]) button::after { transform: translateX(14px); }
```

`:host-context(X)` matches when the host **or one of its shadow-including ancestors** matches the compound `X` on its own. `checked` and
`size` are attributes of the host, `dir="ltr"` is on `<html>` (or another ancestor); no single element carries both, so the rule never
matched and LTR kept `translateX(-18px)`: the knob was drawn at 3 - 18 = -15 px, outside the track on the left. The Arx Soft skin
repeated the fault in its own form, `:host(sw-toggle[checked][dir='ltr'])` (the host never carries `dir`), so its 51 x 31 switch also
kept `translateX(-20px)` in English. (In Firefox and Safari `:host-context()` is not supported at all, so the old LTR rule was dropped
there too.)

The other host states were checked: `:host([disabled])`, `:host([size='sm'])` (track and knob size) and `:host(:not([disabled])) span`
have no direction part and are correct. The other `:host-context([dir='ltr'])` rules in the tree (`policy-switch.ts`,
`system-security-public.ts`, chevrons) put only `dir` inside `:host-context()` and the state inside the shadow tree, which is the valid
form; they are not part of this change.

## The fix (CSS only)

The LTR rules read the host's own direction with `:dir(ltr)`, the form sw-field, sw-pill, sw-load-bar and sw-recorded-month already use:

| file | before | after |
|---|---|---|
| `frontend/src/components/sw-toggle.ts` | `:host-context([dir='ltr'][checked])` | `:host([checked]:dir(ltr))` |
| `frontend/src/components/sw-toggle.ts` | `:host-context([dir='ltr'][size='sm'][checked])` | `:host([size='sm'][checked]:dir(ltr))` |
| `frontend/src/design/skins/arx-components.ts` (Arx Soft) | `:host(sw-toggle[checked][dir='ltr'])` | `:host(sw-toggle[checked]:dir(ltr))` |

The transforms (18 / 14 / 20 px) and every RTL rule are unchanged. `:dir()` follows the nearest `dir` (a switch in an English block of a
Hebrew page moves right, a switch in a Hebrew block of an English page moves left) and works in Chromium, Firefox and Safari.
Specificity keeps the skin order: the Soft LTR rule (0,3,3) beats the component's (0,3,2), as its RTL rule (0,2,3) beats the
component's (0,2,2); the compact LTR rule (0,4,2) still beats the Soft rule, as in RTL.

## Tests

New files (no product file besides the two CSS edits above):

- `frontend/tests/helpers/toggle-knob.ts`: measures where a switch draws its knob. The knob box is the track's inline start (the
  computed `inset-inline-start` and `inline-size` of `button::after`) moved by the computed transform, in px from the track's left edge.
  `expectKnobPlaced()` asserts the box lies inside the track, at the inline end when ON (the same gap as at the start) and at the inline
  start when OFF.
- `frontend/tests/unit-sw-toggle-ltr-2640.spec.ts`: a page spec (`SW_UNIT_PAGES=1`). It renders the real component in the app (demo mode)
  with 12 switches: OFF / ON, compact, disabled ON, with a label, in a `dir="ltr"` block, in a `dir="rtl"` block, and inside a shadow
  root. It runs under `<html dir="rtl">` and `<html dir="ltr">`, with the classic and the Arx Soft skin, plus one press in English. The
  Hebrew test also pins the transforms to the values they had (-18 / -14 / -20 px, OFF 0).
- `frontend/tests/evidence-sw-toggle-ltr-2640.spec.ts`: the style guide screen (`#/styleguide`, a real ON switch) and a specimen sheet
  (every state, the compact size, settings rows; classic and Arx Soft). It runs in the Hebrew and the English interface (demo mode,
  every `/api` call aborted, the English run answers the language preference) and asserts every drawn knob. Desktop project only. Its
  shots go to `docs/evidence/SW-TOGGLE-LTR-2640/` and are taken before the assertions, so the unfixed run left its "before" pictures.

### Results (this PC, 13.12, Chromium 153 bundled with Playwright 1.63, worktree Vite dev server on 127.0.0.1:5191 with no backend; every run inside the PC limiter)

| check | before the fix (`49aea7d6f` + the new tests) | after the fix |
|---|---|---|
| `unit-sw-toggle-ltr-2640.spec.ts` (`--workers=2`, ran in 1 worker) | **5 failed, 2 passed**: both "Hebrew page" tests pass; the LTR-block, English-page and press tests fail with `md-on (ltr, on): knob -15.0..3.0 in a 42px track - past the track's left edge` (Soft: `knob -18.0..9.0 in a 51px track`; press: `Expected: 18, Received: -18`) | **7 passed, 0 failed** |
| `evidence-sw-toggle-ltr-2640.spec.ts --project=desktop` | **3 failed (English), 3 passed (Hebrew)**, the same messages | **6 passed, 0 failed** |
| `tsc --noEmit -p tsconfig.json` (app) | - | exit 0, 0 errors |
| `tsc --noEmit` on the three new test files (a throwaway config extending `tsconfig.json`, removed after the run) | - | exit 0, 0 errors |
| `eslint src/components/sw-toggle.ts src/design/skins/arx-components.ts` (eslint ignores `tests/`) | - | exit 0, 0 problems |
| `unit-skincomp-297.spec.ts` (node; pins the Soft rule strings and the skin rule budget) | - | 6 passed, 0 failed |

Shots, `docs/evidence/SW-TOGGLE-LTR-2640/`, `<view>-<lang>-before|after.png`:

| view | Hebrew before vs after | English before | English after |
|---|---|---|---|
| `styleguide-*` | byte-identical PNG (sha256 `351cf275...`) | knob outside the track, left | knob at the right end |
| `specimen-classic-*` | byte-identical (`232d0b27...`) | every ON knob outside, left (regular, compact, disabled, settings row) | every ON knob at the right end |
| `specimen-soft-*` | byte-identical (`b90b5fa5...`) | every ON knob outside, left | every ON knob at the right end, 2 px gap |

NOT_RUN: the full unit / evidence / layout suites, a vite build, Firefox and WebKit (not installed on the PC), the runner and the
release gate. No pixel baseline was refreshed (the runner's job).

## Pixel baselines

Method: every spec with `toHaveScreenshot` (79 files, incl. `visual-matrix.spec.ts` and its 72 baselines) was searched for an English or
LTR context (`sw.ui.lang`, the `ui.lang` preference, `dir="ltr"`, `documentElement.dir`, `lang=en`) and for `sw-toggle`.

- **English baselines that change: none.** No pixel spec switches the interface to English: `pixel-home-account-2530`'s mock answers
  `ui.lang: 'en'` only to a PUT its shots never make, `pixel-legacy-import-2550` runs in Hebrew, and `tests/visual/matrix.json` has no
  language. The only LTR content in any baseline is the English block of `pixel-sw-checkbox` (`sw-checkbox-{light,dark}-{desktop,mobile}`),
  `pixel-sw-field` and `pixel-sw-table`, and none of them draws a `sw-toggle` there.
- **Hebrew baselines: unchanged.** No RTL rule changed, and `:dir(ltr)` does not match under `<html dir="rtl">` unless an ancestor
  carries `dir="ltr"` (or `dir="auto"` resolving to LTR). In the RTL screens no `sw-toggle` sits inside such an element: the `dir="ltr"` /
  `dir="auto"` attributes there are on inputs, `bdi`, spans and code blocks. The only switch containers with a computed `dir`
  (`notify-whatsapp-section`, `notify-whatsapp-mine`) follow the document language. The Hebrew evidence shots above are byte-identical
  before and after.

So the train builder has no baseline to refresh for this row. If a later English pixel spec includes an ON switch, its first baseline
will show the knob at the right end.

## Side notes

- The Vite dev server re-optimised its dependency cache in the shared `frontend/node_modules/.vite` (the junction to the main
  checkout's `node_modules`, as the other worktrees use). It is a cache and is rebuilt on demand.

## Addition (13.12, the lead): the other invalid `:host-context()` selectors

The first pass noted one more selector of the same family; the lead asked to fix it the same way (Safari on Apple devices is a supported
browser) and to sweep `frontend/src` for the rest.

### Fixed

| file | before | after |
|---|---|---|
| `frontend/src/screens/area-quick-sheet-css.ts` | `:host-context([dir='ltr']) :host([mode='drawer']) .panel,` | `:host([mode='drawer']:dir(ltr)) .panel,` |

The rule moves the closed drawer towards the inline start in LTR (`--qc-out: -100%`; the default `100%` is right for Hebrew). Its first
selector never matched: `:host` has no ancestor inside its own shadow tree, so `:host-context(...) :host(...)` is dead. Chromium still
drew the English drawer correctly through the second selector, `:host([mode='drawer'][data-ltr])` (the element sets `data-ltr` from
its parent's computed direction in `updated()`). Safari and Firefox have no `:host-context()`: an unknown pseudo-class invalidates the
whole selector list, so there the rule was dropped **with** its `data-ltr` fallback and the English drawer slid in from the wrong side
(on open it travelled from +100% instead of from the left edge). The `data-ltr` selector stays as it was. In Hebrew `:dir(ltr)` does not
match (the sheet's parents are the devices screens, no `dir="ltr"` ancestor), so Hebrew is unchanged; `:dir(ltr)` and `data-ltr`
agree for both places the sheet is used (`devices-area.ts`, `devices-building.ts`: no CSS `direction` override on the way).

### Sweep result (`grep ':host-context(' frontend/src`, comments excluded)

- **A direction beside a host attribute in one compound:** only the three switch rules fixed in the first pass. None left.
- **`:host` after `:host-context(...)`:** only the area quick sheet rule above. None left.
- **`:host(...[dir=...])` (a `dir` the host never carries):** only the Arx Soft switch rule fixed in the first pass. None left.

### Listed, not changed (valid in Chromium, ignored in Safari and Firefox)

These are valid selectors (`:host-context([dir='ltr'])` alone, the state inside the shadow tree), so Chromium draws them correctly. Safari
and Firefox drop each rule, so in the English interface there they keep the Hebrew look. Each would be mechanical (`:host(:dir(ltr)) ...`),
but it changes the matching from "any ancestor with dir=ltr" to "the nearest dir", so it is a separate decision:

| file:line | rule | English look in Safari / Firefox today |
|---|---|---|
| `messaging/policy-switch.ts:55` | `:host-context([dir='ltr']) .sw[aria-checked='true'] .track::after` | **hand-built switch: the ON knob outside its track** (the same bug as this row) |
| `screens/system-security-public.ts:78` | `:host-context([dir='ltr']) .sw[aria-checked='true'] .track::after` | **hand-built switch: the ON knob outside its track** |
| `access-control/status-css.ts:225`, `screens/wiskey-events.ts:995` | `... .chev { transform: scaleX(-1) }` | chevron points the Hebrew way |
| `tickets/board-tree.ts:80`, `notices/places-tree.ts:45` | folded tree arrow rotation | arrow rotated the Hebrew way |
| `screens/automation-editor-css.ts:256` | `.selx` background position | select arrow on the wrong side |
| `screens/nvr-batch-shell.ts:157`, `screens/nvr-confirm.ts:126`, `screens/system-security-privacy-masks.ts:633 / 732 / 882` | `box-shadow: inset 4px 0 0` accent bar | accent bar on the right edge |

The theme / skin rules (`calendars/styles.ts:20`, `map/sw-plan-3d.ts:578-592`, `wall/sw-wall.ts:202-203`) are not direction rules;
`components/sw-icon.ts:34` already has its own Safari / Firefox fallback (RTL-CHEVRON-2600).

### Tests added

- `frontend/tests/unit-host-context-guard-2640.spec.ts` (node, reads the source): (1) no `:host-context()` in `frontend/src` puts `[dir=...]`
  beside another attribute, and none is followed by `:host` (comments excluded); (2) pins the four fixed rules (the two `sw-toggle` rules,
  the Arx Soft rule, the area quick sheet rule) and that `sw-toggle.ts` / `area-quick-sheet-css.ts` have no `:host-context(` left.
- `frontend/tests/unit-sw-toggle-ltr-2640.spec.ts`, one more page test: the area quick sheet's real LTR rule (read from the source) on a
  test host without `data-ltr`: `--qc-out` is `-100%` in a `dir="ltr"` block for `mode="drawer"`, empty in a `dir="rtl"` block and for
  `mode="sheet"`. With the old rule the LTR value is empty (its only live selector needs `data-ltr`); that "before" case was reasoned,
  not run.

### Results of the addition (this PC, 13.12, PC limiter; the page spec on a Vite dev server the run started and stopped itself, no backend)

| check | result |
|---|---|
| `eslint src/screens/area-quick-sheet-css.ts src/components/sw-toggle.ts src/design/skins/arx-components.ts` | first run **1 error**: a parsing error in `area-quick-sheet-css.ts`. My new CSS comment quoted the old selector in backticks inside the `css` template literal; the backticks were replaced by quotes. Re-run: exit 0, 0 problems |
| `tsc --noEmit -p tsconfig.json` (app, started after the comment fix) | exit 0, 0 errors |
| `tsc --noEmit` on the four new / changed test files (throwaway config, removed) | exit 0, 0 errors |
| `unit-host-context-guard-2640.spec.ts` + `unit-skincomp-297.spec.ts` (node) | 8 passed, 0 failed |
| `unit-sw-toggle-ltr-2640.spec.ts` (page spec, `--workers=2`, ran in 1 worker) | 8 passed, 0 failed (the 7 switch tests and the new drawer test) |
| the guard's two patterns against the old lines (node one-liner) | flag all three old selectors; do not flag `:host-context([dir='ltr']) .chev` or the theme rules |

The evidence spec was not re-run: the switch CSS is unchanged since the first pass. NOT_RUN as before: full suites, vite build, Firefox /
WebKit (so the Safari case itself is not run on the PC), the runner gate.

### Pixel baselines, re-checked for the addition

Same method. No spec with `toHaveScreenshot` (still 79 files) refers to the area quick sheet (`area-quick`, `quick-sheet`), and
`tests/visual/matrix.json` has no quick sheet state and no language. The specs with English / LTR content are the same three as before
(`pixel-sw-checkbox`, `pixel-sw-field`, `pixel-sw-table`), and none of them opens the sheet. In Hebrew the new `:dir(ltr)` selector does
not match. **Affected baselines: none**, English or Hebrew.

## Follow-up (13.12, the lead): the Chromium-only direction rules

The twelve rules listed above under "Listed, not changed" are converted from `:host-context([dir='ltr']) X` to `:host(:dir(ltr)) X`
(for `notices/places-tree.ts`, `:host(:dir(ltr)) { --fold-rot: -90deg; }`). The specificity is the same - `:host()` and
`:host-context()` each count as a pseudo-class plus their argument - so each override still beats its RTL rule exactly as before.
Every RTL rule is unchanged.

| area | file:line | LTR override, now |
|---|---|---|
| hand-built switches | `messaging/policy-switch.ts:55` (the settings cards "הודעות", "מדיניות" and the person's "הודעות" tab), `screens/system-security-public.ts:78` | `:host(:dir(ltr)) .sw[aria-checked='true'] .track::after { transform: translateX(18px) }` |
| chevrons | `access-control/status-css.ts:225`, `screens/wiskey-events.ts:995` | `:host(:dir(ltr)) .chev { transform: scaleX(-1) }` |
| tree arrows | `tickets/board-tree.ts:80`, `notices/places-tree.ts:45` | `:host(:dir(ltr)) .tw[aria-expanded='false'] .ic { rotate(-90deg) }`, `:host(:dir(ltr)) { --fold-rot: -90deg }` |
| select arrow | `screens/automation-editor-css.ts:256` | `:host(:dir(ltr)) .selx { background-position: right 10px center }` |
| accent bars | `screens/nvr-batch-shell.ts:157`, `screens/nvr-confirm.ts:126`, `screens/system-security-privacy-masks.ts:633 / 732 / 882` | `:host(:dir(ltr)) ... { box-shadow: inset 4px 0 0 var(--sw-accent) }` |

### A subtree with its own `dir`

The matching changes from "any ancestor with `dir="ltr"`" to "the nearest `dir`". The app sets `dir` on `<html>`
(`index.html` ships `dir="rtl"`, `src/i18n/ui-lang-boot.ts` sets it from the interface language), so the two agree unless a block
below `<html>` carries its own `dir`. I checked every place that renders these hosts (`system-access-control`, `wiskey-person-drawer`,
`system-security`, `wiskey-embed` / `sw-app`, `tickets-board`, `devices-notices`, `system-security-cameras`, `nvr-camera-editor`,
`nvr-camera-batch`, `nvr-encoding-batch`, `automation-editor-base`, `automation-builder`, `automation-drawer`, `automation-editors`,
`devices-automations`, `system-diagnostics`, `system-security-wiskey-package`): none sets `dir` on a container (only on single inputs
and `bdi` runs). The containers in `frontend/src` that do set their own `dir` (the WhatsApp
sections, the report and paper previews, the message template previews, the ticket names block) hold none of these components. So no
rule needed the old matching, and none is kept.

If one of these components is ever put inside such a block, the new rule follows the block (an RTL block in an English page draws the
Hebrew side). The old rule would still have drawn the English side there, because `<html dir="ltr">` is an ancestor.

### Kept: `components/sw-icon.ts:34`

`:host-context([dir='rtl']) svg[data-dir]` stays. RTL-CHEVRON-2600 chose "any rtl ancestor" on purpose: an LTR island inside a Hebrew
page keeps its mirrored chevron. `tests/unit-rtl-chevron-page-2600.spec.ts` pins that, and Safari and Firefox get the same match from
`data-rtl` (`components/dir-context.ts`). It is the only entry in the guard's allow-list.

### Guard and tests

- `frontend/tests/unit-host-context-guard-2640.spec.ts` (node), two more tests:
  - any `:host-context(...[dir...])` in `frontend/src` (`.ts` and `.css`, comments excluded, so the notes that quote the old selectors
    do not count) fails unless it is listed in `DIR_CONTEXT_KEPT`. A listed rule that disappears also fails, so the list cannot go stale;
  - the twelve converted overrides and their RTL rules are present, and none of the ten files has a `:host-context(` left.

  A comment now keeps its line breaks, so the reported line numbers are the real ones.
- `frontend/tests/unit-host-dir-rules-2640.spec.ts` (page spec, new; table in `frontend/tests/helpers/dir-rules-2640.ts`):
  - each of the twelve pairs is read from the real source (the RTL rule and the override as written) and adopted in a test shadow root
    inside the app (its tokens, demo mode);
  - three sheets per case: the RTL rule alone (Hebrew), the RTL rule plus the override as shipped, and the RTL rule plus the override
    on `:host` alone (what LTR draws). The shipped sheet must match the Hebrew one in a Hebrew page and the LTR one in an English page,
    and the two must differ;
  - in a block with its own direction, the nearest `dir` decides: an LTR block in a Hebrew page draws LTR, an RTL block in an English
    page draws RTL;
  - with the old selectors, Chromium draws the same picture except in the last case; that was reasoned, not run.

### Results of the follow-up (this PC, 13.12, PC limiter; the page specs on a Vite dev server the run started and stopped itself, no backend)

| check | result |
|---|---|
| `eslint` on the ten changed source files (the three test files are on the lint config's ignore list: 3 "file ignored" warnings) | exit 0, 0 errors |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0, 0 errors |
| `tsc --noEmit` on the guard, the new page spec, both helpers and the switch spec (throwaway config, removed) | exit 0, 0 errors (both runs) |
| `unit-host-context-guard-2640.spec.ts` + `unit-skincomp-297.spec.ts` (node) | 10 passed, 0 failed |
| `unit-host-dir-rules-2640.spec.ts` + `unit-sw-toggle-ltr-2640.spec.ts` (page specs, `--workers=2`), first run | 9 passed, **2 failed**: a test fault, not a product fault. The 11 cases before it passed in the Hebrew page. The last case, `sw-dialog .count`, read an empty value: the fixture's `sw-dialog` had not rendered its slot yet, and a child that is not slotted has no computed style. The spec now waits for each fixture component's first render and one frame before it reads, and it fails on an empty value |
| the same two page specs, after the fix | 11 passed, 0 failed |

NOT_RUN: full suites, vite build, Firefox / WebKit (so Safari itself is not run on the PC), the runner gate.

### Pixel baselines, re-checked for the follow-up

Same method. 13 of the 79 snapshot specs shoot these screens:

- `pixel-access-status`, `pixel-access-events`, `pixel-access-s12`, `pixel-access-wiskey-status-2520`;
- `pixel-wiskey-messaging`, `pixel-nvr-encoding-batch`, `pixel-dialog-toplayer-2381`, `pixel-settings-intercom-cards-2401`;
- `pixel-sw-tabs`, `pixel-audit30a-glass-bridge`, `evidence-audit30a-glass-bridge`, `evidence-audit30c-tickets`, `evidence-audit30i-devices`.

All of them run in Hebrew. The only specs with English or LTR content are still `pixel-sw-checkbox`, `pixel-sw-field` and `pixel-sw-table`, and none of them shows these screens. No snapshot spec uses `setContent` (a page without `dir`, where `:dir(ltr)` would match by default). The app's pages always carry `dir`. In a Hebrew page the new selectors do not match, exactly as the old ones did not.

**Affected baselines: none.**

## Follow-up 2 (13.12, the lead, for 2.64): the theme and skin rules

The owner recommends Safari to Apple users, so a theme rule that Safari and Firefox drop is a real bug. The last five
`:host-context()` rules in `frontend/src` keyed on the page's scheme or skin:

| file | rule | in Safari / Firefox before |
|---|---|---|
| `calendars/styles.ts:20` (`calCss`, 17 element classes) | `:host-context(html[data-theme='dark'])`: the calendar hues and the event fill / ink of the dark scheme | the calendars kept their **light hues in the dark scheme** |
| `map/sw-plan-3d.ts:578-592` | the opaque soft field of the selected chip over the 3D canvas (dark; light outside classic / infra) and its alpha per skin | the chip field stayed translucent over the scene |
| `wall/sw-wall.ts:202-203` | the bubble skin's pill corners on the strip and the panel | square corners in the bubble skin |

### The mechanism

- **What the app already uses:** a host attribute set by a controller. `SkinController` (`design/skin.ts`) mirrors the skin onto the
  host as `data-skin` for `:host([data-skin='bubble'])`, and the device screens carry `data-devices-scheme`.
- **The new controller:** `PageLookController` (`design/page-look.ts`, about 40 lines, no imports) does the same for both page
  attributes. It copies `<html>`'s `data-theme` and `data-skin` onto the host as `data-page-theme` and `data-page-skin`, so a rule
  becomes `:host([data-page-theme='dark'])`.
- **Why not `SkinController`:**
  - it follows the design state (`onDesign`), while the old selectors read the `<html>` attributes themselves;
  - several evidence specs write `data-theme` on `<html>` directly;
  - so the new controller reads the attributes, through one shared `MutationObserver` on `<html>`. It mirrors when the host connects
    (before its first render) and on every change, and it stops when the last host disconnects. No re-render.
- **Not used:**
  - container style queries: I could not confirm Firefox support for custom-property style queries, so they are not relied on;
  - design tokens: `tokens.ts` allows only semantic `--sw-*` names, and the calendar palette is module data.
- **Every host of these rules creates the controller:** the 17 element classes that adopt `calCss` (13 in `calendars/`, plus
  `system-calendars` and `system-calendar-sync`), `sw-plan-3d` and `sw-wall`. Each is one field before `static styles`.

### Chrome stays identical

- **Same match:** the new selectors match exactly when the old ones did, for every scheme x skin. The page spec below checks this
  in Chromium against the old rule text.
- **Specificity:** each rule loses one type selector (`html`, 0,0,1). I checked every competing declaration:
  - calendars: only the base `:host` (0,1,0) sets the hues;
  - `sw-plan-3d`: nothing else sets `--sw-accent-soft` or `--p3d-soft-alpha` on `.bar`, and the two field rules exclude each other;
  - `sw-wall`: the only other `border-radius` on `.strip` / `.panel` is the base (0,1,0);
  - no skin sheet styles these hosts.

  So no cascade result changes.

### Guard and tests

- `frontend/tests/unit-host-context-guard-2640.spec.ts` (node):
  - now flags **any** `:host-context(` in `frontend/src`. The only allow-list entry is sw-icon's rule, and a stale entry fails.
    `selector(:host-context(*))`, the `CSS.supports` feature query in `components/dir-context.ts`, is not a rule and is not counted;
  - one more test pins the converted theme / skin selectors and the controller wiring: `sw-plan-3d` and `sw-wall` create
    `PageLookController`, and every `static styles = [calCss ...` class creates exactly one (17 in all).
- `frontend/tests/unit-page-look-2640.spec.ts` (node, new) runs the controller on a fake `<html>` and a fake `MutationObserver`:
  - mirrors when the host connects, and an attribute missing on `<html>` stays absent on the host;
  - every change reaches the connected hosts and never a disconnected one;
  - a removed attribute is removed from the host, and `data-rail` and other attributes are not watched;
  - one shared observer, disconnected after the last host leaves;
  - a host that reconnects reads the page as it is now.
- `frontend/tests/unit-page-look-css-2640.spec.ts` (page spec, new):
  - each of the seven converted cases is read from the real source and adopted in a test shadow root in the app, for every scheme
    (light, dark) x skin (classic, infra, domus, tesla, crystal, soft, bubble);
  - four sheets per case: the base alone, the base plus the **old** `:host-context` rule (verbatim from e7a97b509), the base plus the
    rule as shipped (the host carrying the mirror), and the base plus the rule on `:host` alone where the old condition holds;
  - the shipped rule must draw the expected value in every state. In an engine with `:host-context()` (Chromium) the old rule must
    draw exactly the same (Chrome unchanged); elsewhere the old rule draws nothing (the bug);
  - a third test loads the real `design/page-look.ts` in the page and checks it against live `<html>` changes. It runs on the Vite
    dev server only and skips on a built app, which does not serve the source.

### Results of follow-up 2 (this PC, 13.12, PC limiter; page specs on a Vite dev server the run started and stopped itself, no backend)

| check | result |
|---|---|
| `eslint` on the 19 changed source files and `design/page-look.ts` | exit 0, 0 errors |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0, 0 errors |
| `tsc --noEmit` on the seven test files (throwaway config, removed) | exit 0, 0 errors |
| node: `unit-host-context-guard-2640` (5) + `unit-page-look-2640` (3) + `unit-skincomp-297` (6) | 14 passed, 0 failed |
| page, Chromium: `unit-page-look-css-2640` (3) + `unit-host-dir-rules-2640` (3) + `unit-sw-toggle-ltr-2640` (8) | 14 passed, 0 failed |
| page, **WebKit** (Playwright webkit-2359, the Safari engine), the same 14 tests (throwaway config, removed) | **14 passed, 0 failed**: the theme / skin rules, the direction rules, the switch knob and the quick sheet drawer all draw right in WebKit |
| page, Firefox (firefox-1543) | **BLOCKED**: every launch failed with `browserType.launch: spawn UNKNOWN`. Windows did not start `firefox.exe`, although the file is installed. Not worked around |

NOT_RUN: full suites, vite build, the runner gate, the pixel suites (their baselines are the runner's Linux images).

### Pixel baselines for follow-up 2

Snapshot specs whose source names these screens (a text search for calendar, 3D, map and wall routes or tags; not every hit shows
the converted rules):

- `audit30-f-calendars`, `pixel-round4-leftovers-2390`, `pixel-time-correct-2540`, `pixel-dst-timeline-2540`, `pixel-mb-filter-2520`;
- `pixel-plan3d-r28-ui`, `evidence-replay-3d`, `pixel-walk-touch`, `pixel-home-fb-2431`, `pixel-medium-rest-2540`, `home-perms-warn-2550`;
- `pixel-wall-plan`, `pixel-wall-followups-2390`, `pixel-skin-qa-2403`, `pixel-notice-tv-portrait-chips`, `pixel-sw-segmented`,
  `evidence-audit30g-video`;
- `visual-matrix`: `live-wall` and `map-floor`, in the light and the dark scheme (classic).

Several evidence specs set `data-theme` on `<html>` directly instead of through the app.

**Expected to move: none.**

- In Chromium the new rules draw the same values as the old ones in all 14 scheme x skin states. The page spec checks this against
  the old rule text.
- The mirror is on the host before its first render. A direct `<html>` write reaches the host in a microtask, before the next frame
  and before any screenshot round trip.
- No competing declaration sits between the old and the new specificity.
- The two new host attributes are read by nothing else. No spec snapshots host attributes: `evidence-replay-3d`'s
  `toMatchSnapshot` is a canvas image.

The pixel suites were not run on the PC. If the runner shows a move in one of the specs above, that is the place to look.
