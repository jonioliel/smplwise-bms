# STICKY-BAR-2582 - an open dropdown list stayed behind when the page scrolled

Branch `pilot/STICKY-BAR-2582` from `origin/pilot/CAMWALL-SCALE-2590` (075bc4972). Target: 2.58.2 (the camera-wall release). The diff
stays out of the wall / kiosk paging code: it touches two shared components and adds one helper.

## Owner report (08.12, a site with many cameras, desktop browser through HA ingress)

In the infrastructure area and in the security area, "when you scroll, the toolbar row with the dropdowns stays fixed on the screen and
something there gets completely broken".

## Root cause

`sw-dropdown` (every dropdown chip: the shell's area / section / page chips in the dropdown tab mode, the screens' own filter chips) shows
its list as a top-layer popover. `place()` computed the list's position ONCE, in viewport coordinates, when the list opened, and nothing
moved it afterwards: the component listened to outside presses (close) and, on a phone, to the on-screen keyboard - never to a scroll.
The chip sits in a scrolling page (the shell's `<main>`, or a screen's own scroller). Scrolling with the list open moved the chip (and the
whole chip row) away while the list stayed where it had been drawn: a detached panel hanging over the content, out of reach of its
chip. A long page (many cameras, a short HA ingress frame) makes the page scroll, which is why it showed on the owner's site.
`sw-recorded-month` (the "days with recordings" card of the playback screen, also in the security area) had the same pattern: placed
once, re-placed only on a window resize.

What was ruled out on the way (reproduced and measured, no change needed): the shell's chip row is not sticky on a desktop (it scrolls
with the page; only the phone's pair row is sticky, opaque, at `--sw-banner-h`); `.dh` / `sw-table` sticky headers are opaque with a
z-index; the floating corner (`.float`, `.leadbrand`) is absolute and fades its logos on scroll; the infrastructure screens decline the
hanging placements 2-4 (`DD_PLACE_DECLINED`).

## What changed

- `frontend/src/components/anchor-follow.ts` (new): `followAnchor(anchor, onMove, onLost)` listens to the scroll of every container the
  anchor sits in (walked through shadow roots and slots, the flat tree), to the window's scroll and to its resize. After each event it
  calls `onMove()` while any part of the anchor is inside the window and inside every clipping container, else `onLost()`. Scroll
  events come at most once a frame, so the work is done in the handler, before the frame paints. Returns the stop function.
- `sw-dropdown`: while a popover list (`present === 'pop'`) is open it follows its chip (`follow()`: `place()` again and the position
  written to the popover at once, then the existing keep-inside-the-viewport shift, now `keepInside()`), and closes (focus back to the
  chip without scrolling) once the chip has scrolled out of view. Stopped on close and on disconnect. The phone's sheet, the centred
  box and the inline list are not anchored and are unchanged.
- `sw-recorded-month`: the same follow / close (the phone's bottom sheet only re-reads its width); it replaces the old resize-only
  listener.
- No CSS change and no change to the chip row, the wall toolbar or any screen: no look changes at rest, so no pixel baseline should
  move (to be confirmed by the runner gate).

## Tests

| Test | Where | Result |
| --- | --- | --- |
| `tests/sticky-bar-2582.spec.ts` (new, 10 tests): infrastructure (generator, mocked) and security (live overview, 80 mocked cameras) in the dropdown tab mode, 1920x1080 and 1366x768, light and dark, RTL, plus each area inside an HA-ingress-sized iframe (1110x652 in 1366x708). A spacer makes `<main>` scroll. Asserts: the list is attached to its chip when it opens; after scrolling 12 px the chip row moved with the page (not pinned) and the list is still open and attached (within 10 px of the chip edge, overlapping it sideways); after 30 px still attached; after 400 px the chip is out of view and the list is closed. | PC, Vite dev server, Chromium, `--project=desktop --workers=1` | **before the fix: 10 failed** (every test: list 16 px off its chip after the scroll, and still open after the chip left); **after the fix: 10 passed** |
| Related dropdown specs: `dropdown-styles`, `compare-dropdown`, `dropdown-capsule`, `evidence-tabs-pair`, `evidence-tabs-dropdown` (with the fix) | PC, Vite dev server, `--project=desktop --workers=2` | 90 passed, 2 skipped (their own runtime skips), 0 failed |
| `npm run typecheck:app` (tsc, the app) | PC | passed (no errors) |
| `tsc -p tsconfig.tests.json` (the specs) | PC | passed (no errors) |
| eslint on the three touched source files | PC | passed (0 errors; the spec file is outside eslint's scope) |
| Pixel baselines of the screens with dropdown chips | runner | NOT_RUN (no look change expected; the gate's pixel suite confirms) |
| Phone / tablet projects | - | NOT_RUN: the new spec is desktop-only (listed in `tests/phone-skip-list.json`, `tabletAlso` too); the phone sheet path is unchanged |

Evidence (private, not in the repository): `private/planning/sticky_bar_2582_compare/index.html` - before / after pictures of the 10
scenarios (open, after a short scroll, after a long scroll), with Hebrew captions.

## Runner steps left

1. Run `tests/sticky-bar-2582.spec.ts` on the runner (`--project=desktop --workers=2`) against the train build.
2. The pixel suite of the screens that carry dropdown chips (settings, security, infrastructure, tickets, WisKey, devices) - no baseline
   should change; refresh nothing unless a picture differs.
3. The usual dropdown / tab-row specs in the gate (`dropdown-*`, `evidence-tabs-*`, `layout-dd-*`, `unit-recorded-month`).
