# RTL-CHEVRON-2600 - sw-icon's chevrons follow the reading direction in Safari and Firefox too

Branch `pilot/RTL-CHEVRON-2600`, base `origin/release/2590-train` @ `7442c2259`. Frontend only (`frontend/src/components/`), no backend.

## The problem

The shared `sw-icon` mirrors its two directional glyphs (`chevron`, `chevronBack`, marked `data-dir` on the svg) with
`:host-context([dir='rtl']) svg[data-dir] { transform: scaleX(-1) }`. `:host-context()` exists in Chromium only; Safari (WebKit) and
Firefox drop the rule, so on a Hebrew page the chevrons were never mirrored there - on an iPad kiosk the pager arrows of `sw-pager`
(and every other chevron: back buttons, "open" rows, the year steppers) pointed the wrong way.

## The change

- `frontend/src/components/dir-context.ts` (new, no DOM global at import time):
  - `rtlContext(el)`: the exact rule `:host-context([dir='rtl'])` applies - the element itself or any shadow-including ancestor (a
    shadow root leads to its host) has `dir="rtl"`, ASCII case-insensitive and untrimmed as the HTML attribute selector reads it.
    "Any ancestor", not "the closest `[dir]`": that is what Chromium matched, so an LTR island inside a Hebrew page keeps its mirrored
    chevron in every engine (no visual change in Chromium, the same picture in Safari and Firefox);
  - `hostContextSupported()`: `CSS.supports('selector(:host-context(*))')` (false when `CSS.supports` or `selector()` is missing);
  - `watchDir()` / `unwatchDir()`: one shared `MutationObserver` (attribute `dir`, subtree) on the document element and on every shadow
    root above a watched icon; a change re-syncs the watched icons once per microtask.
- `frontend/src/components/sw-icon.ts`: the `:host-context` rule stays as it was; a second, separate rule
  `:host([data-rtl]) svg[data-dir] { transform: scaleX(-1) }` (separate, because an engine that does not know `:host-context` drops the
  whole rule it appears in). Only where `hostContextSupported()` is false, the icon sets `data-rtl` from `rtlContext(this)` when it
  connects and on every `dir` change, and stops following when it disconnects. Chromium never sets `data-rtl`: its rendering is the
  old rule alone.
- `flip` is unchanged: `flip` and RTL together are still one mirror (both rules set the same transform).

## Tests (real results, Windows PC, Node 24.21.0, @playwright/test 1.63.0)

- `tests/unit-rtl-chevron-2600.spec.ts` (node, `-c playwright.unit.config.ts`): **12 passed**. The rule on fake nodes (rtl html, the
  host itself, across two shadow roots, an LTR island inside RTL still mirrors, case / whitespace / `auto`, detached nodes and an
  `<a>`-like `host` string), the feature test (true / false / missing / throwing `CSS.supports`, no `CSS` in Node), the watched shadow
  roots, and the wiring of `sw-icon.ts` (both rules separate, fallback only without `:host-context`).
- `tests/unit-rtl-chevron-page-2600.spec.ts` (a page spec, the built app; `vite build`, then `SW_BASE_URL=http://127.0.0.1:4391/ npx
  playwright test tests/unit-rtl-chevron-page-2600.spec.ts --project=desktop --workers=1`, the config's preview server started and
  stopped by Playwright): **8 passed in Chromium** (4 cases x {native, forced fallback}). Cases: a Hebrew page (chevron and
  chevronBack mirror, `info` never, `flip` + RTL one mirror, an RTL block, inside a shadow root, an LTR island still mirrored), an
  English page (nothing mirrors except under an RTL block / an RTL shadow host), live changes (the page's `dir`, a block's `dir`, an
  element's `dir` inside a shadow root), and which mechanism ran (`:host-context` natively, else `data-rtl` - never both). Every case
  runs twice: the engine as it is, and a "forced fallback" where an init script hides `:host-context` from `CSS.supports`, so the
  fallback path is checked in Chromium too (its `data-rtl` must equal the context of every icon).
- `tsc --noEmit`: `tsconfig.json`, `tsconfig.tests.json`, `tsconfig.scripts.json` all rc 0. ESLint (`--pass-on-unpruned-suppressions`)
  on `sw-icon.ts` and `dir-context.ts`: rc 0. `vite build`: rc 0.
- Design ratchet (`python scripts/design_ratchet.py`): no count above the baseline (color-literal 1984, px-literal 25510 of 25513,
  native-select 262, native-table 58, hand-switch 160, scroll-container 13, native-dialog 3, undefined-token 0); the change adds no
  occurrence of any metric.
- Unused exports (`node scripts/unused-exports.mjs --enforce`): FAIL with 18 exports outside the baseline, all in other files and the
  base `release/2590-train` already carries them (pre-existing, none names a file of this change; the two helper types here are
  file-local).
- WebKit / Firefox: NOT_RUN - only `chromium-1243` / `chromium_headless_shell-1243` are installed in `%LOCALAPPDATA%\ms-playwright`.
  Install and run (from `frontend/`):
  `npx playwright install webkit firefox`, then
  `npx playwright test tests/unit-rtl-chevron-page-2600.spec.ts --project=desktop --workers=1 --browser=webkit` (and `--browser=firefox`).
