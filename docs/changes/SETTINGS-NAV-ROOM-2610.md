# SETTINGS-NAV-ROOM-2610 - headroom for the settings side column

Branch `pilot/SETTINGS-NAV-ROOM-2610`, from `origin/release/2600-all` at `34f43b0fc`. Not merged. PC only.

## The problem

The settings side column (`frontend/src/screens/system-nav.ts`, owner decision 402: one group open at a time, no scroll of its own)
was close to overflowing again. In 2.60 the group "מערכת ותשתית" had 19 rows in a real installation (18 in demo mode). At 1440x900
it fitted with 28 px to spare, and only after FEED-SSRF-NAVFIT-2600 cut the rows to 26/24 px in the short-desktop band. One more
row would overflow 1440x900. Four or five more would overflow every desktop size.

## Options considered

| Option | What it takes | Verdict |
|---|---|---|
| a. Split the long group in two | One group header more. No route, screen, or style change | **chosen**: the least disruptive |
| b. One "אבחון" hub page with tabs for the live log, found-not-mapped, health, support | A new screen, old routes redirected, the screens drawn inside another page's tab strip | rejected: changes how four screens look and where they live, for the same gain |
| c. Fold rows as sub-rows under a parent | The parent and its children unfold together when the user is on one of them, so the worst case stays as long | rejected: it does not reduce the worst case |
| d. Denser rows again | Smaller targets and text | rejected: it changes the module's look and stays tight |

The other groups are short: 1-4 rows, 8 at most with the notification sub-rows unfolded. "מערכת ותשתית" was the only problem.

## What changed

`frontend/src/screens/system-index.ts` (the index the column and its search are drawn from):

- **"מערכת ותשתית"** (`id: 'system'`, same icon) keeps the connections and data rows: חיבורים, גשר Arx, קטלוג התקנים,
  נמצא ולא ממופה (moved up next to the device catalogue it belongs to), יומנים, חיבורי יומן, תשתיות, the tickets module, אחסון.
  9 rows.
- **New group "תחזוקה ואבחון"** (`id: 'maintenance'`, icon `wrench`, English "Maintenance and diagnostics") holds the upkeep and
  diagnostics rows: בריאות ועבודות, יומן חי, דיווח בריאות, גיבוי ושחזור, עדכונים, אשף התקנה, מוכנות ההתקנה, תמיכה, כל המסכים.
  9 rows.
- **"ערוץ ההודעות"** (`#/system/messaging-accounts`, the WhatsApp / SMS sender) moves to "התראות ואוטומציה". It sits with the
  notifications and their outgoing mail. Without this move one of the two halves would have had 10 rows in a real installation,
  and 10 + 8 does not fit 1440x900.

No row was added or removed. Every row keeps its label, address, keywords, permission gate and visibility rule. No route changed,
so there is nothing to redirect. Every old deep link opens the same screen, and the column marks the same row. Only the group that
opens around it is different. The search finds every row as before, and its crumb names the new group.

`system-nav.ts`: no style change. Only the comment of the short-desktop band was updated. The 26/24 px row pitch from
FEED-SSRF-NAVFIT-2600 stays. Type, ink, radius, padding, current-row field, group headers and the bubble skin's 44 px rows are
unchanged. The module keeps its look, and the settings key is not unified.

`frontend/src/i18n/lang/en/i18n/msg/system-b.ts`: the English label of the new group.

## Headroom (measured, demo mode, release build, `vite preview`)

"spare" is the height between the column's content and the bottom of the window. A negative value is the overflow. The "+8" column
adds 8 synthetic rows (copies of a real top-level row) to the open group.

| Size | Longest group before | Spare before | Before +8 rows | Longest group after | Spare after | After +8 rows |
|---|---|---|---|---|---|---|
| 1440x900 | system, 18 rows | 28 px | **-220 px** (overflow) | maintenance, 9 rows | 273 px | **25 px** |
| 1366x768 | system, 18 rows | 54 px | **-146 px** | maintenance, 9 rows | 251 px | **51 px** |
| 1280x800 | system, 18 rows | 86 px | **-114 px** | maintenance, 9 rows | 283 px | **83 px** |

After the change, "system" is 8 rows in demo mode (the calendar connections row is hidden there) with 56 / 76 / 108 px left after +8.
In a real installation it is 9 rows, which is the same as "maintenance". A row is 31 px at 1440x900 (30 + 1 px gap) and 25 px in
the ≤800 px band. So the longest group still has room for 8 rows at every desktop size, and for 8 + 0.8 / 2.0 / 3.3 rows at
1440x900 / 1366x768 / 1280x800. Below 1101 px wide (tablet, phone 390) the column is only the search field. Those sizes are
unchanged.

## Tests

- `frontend/tests/layout-settings-nav-fit-402.spec.ts`: a new **headroom** test per size (1440x900, 1366x768, 1280x800). It opens
  every group in turn, appends 8 synthetic rows (clones of a real top-level row, so the same height), and requires no inner scroll
  and the last row inside the window. It then removes them. The per-group spare is printed and attached as an annotation. Before
  the fix the new test fails at all three sizes, on the "system" group only. The existing fit tests are unchanged.
- `frontend/tests/unit-settings-index.spec.ts`: the old row-count expectation becomes 9 rows and 7 groups. A new test checks that
  each of the 19 addresses the group offered is still a top-level row and still marks itself as the active entry. It also checks
  the new group's rows, the message channel in "התראות ואוטומציה", and that no group's column tree is longer than 9 rows for any
  current page, unfolded sub-rows included.

## Results (PC, Windows, Node 24.21.0)

| Check | Command | Result |
|---|---|---|
| Fit + headroom, before (build of `34f43b0fc`) | `SW_BASE_URL=http://127.0.0.1:4291/ npx playwright test tests/layout-settings-nav-fit-402.spec.ts --project=desktop --workers=1` | fit 4 passed; headroom **3 failed** (as expected; numbers above) |
| Fit + headroom, after | same, against the new build on :4292 | **7 passed** |
| Settings / system layout + evidence specs, after | see the list below, `--project=desktop --project=mobile --workers=1` | 644 tests: **466 passed, 156 skipped (project skips), 22 failed**; every failure is unrelated, see below |
| Unit (settings index, search EN, intercom cards, switches, security public, intercom ops, readiness, tickets naming, i18n EN ratchet / completeness / core / lang packs) | `npx playwright test -c playwright.unit.config.ts ... --workers=1` | **106 passed** |
| tsc (app) | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tsc (tests + scripts) | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Design ratchet | `python scripts/design_ratchet.py` | no count above the baseline (scroll-container 13 = 13, px-literal 25503 ≤ 25509) |
| Entry bundle budget | `node scripts/bundle-budget.mjs --dir dist --enforce` | entry gzip **669,167 B** < 670,000 (before: 669,105 B, +62 B) -> OK |

The layout and evidence specs that were run: layout-settings-nav-fit-402, layout-settings-nav-295, layout-settings-cards-accordion-2402,
layout-settings-intercom-cards-2401, layout-uxfix-nav-295, evidence-calendars-nav-2310, evidence-calendars-settings-2310,
evidence-readiness-96, evidence-settings-cards-2380, evidence-settings-intercom-cards-2401, evidence-system-multimedia,
evidence-system-update, evidence-system-update-fixture, evidence-system-update-apply, evidence-tabs-dropdown-settings,
evidence-nav-size, evidence-tabs-scroll-2331, evidence-wiskey-messaging-settings, evidence-presence-settings,
evidence-frigate-settings, evidence-synoptic-phone-settings-2360, unit-small-ui-bugs-2343, unit-diag-tabs-2440.

The 22 failures, each checked against the build of the unchanged base (`34f43b0fc`, its own preview on :4291):

- `evidence-settings-cards-2380` (6 desktop + 8 phone) and `evidence-tabs-dropdown-settings` (3 desktop + 3 phone) fail the same way
  on the unchanged build: `Failed to fetch dynamically imported module .../src/api/session.ts` (and `.../src/shell/tabs-mode.ts`).
  These specs import source modules, so they need the Vite dev server, not a preview build. They are not caused by this change and
  not covered by this run.
- `evidence-system-multimedia` :144 and :294 (desktop) failed in the long run while a second run loaded the PC: an element was not
  found within 5 s, and a 60 s test timeout. Rerun alone on the new build: **15 passed**. The multimedia screen is in the "מדיה"
  group, which this change does not touch.

## Design skills

- ui-ux-pro-max (`search.py "sidebar navigation grouping many items settings" --domain ux` and two more queries): no rule for this
  case beyond keyboard order and sticky navigation. Both are kept: the new group header is the same button, and the tab order
  follows the visual order.
- The craft floor of the earlier audits: no new style, so no new state, contrast pair or motion. The group header reuses the
  existing toggle with its hover, press and focus states.
- impeccable: not run. Its detector cannot see CSS inside TS template literals, and this change has no CSS.

## Screenshots

`C:\cloude\smplwisebms\private\planning\settings_nav_room_2610\` (private, not in Git): `before_*` and `after_*` at 1440x900,
1280x800 and phone 390, each on `#/system/setup` (the "system" group open) and `#/system/logs` (before: the long "system" group;
after: "maintenance" open).

## Known limits / NOT_RUN

- Pixel baselines (Linux, runner) that show a settings page of the "system" group at 1440 will differ: the column is shorter and
  has one more header. For example, `audit30-f-calendars` `a30f-settings-*-1440` and `evidence-audit30c-tickets`
  `audit30c-settings-*-1440`. They were not refreshed or run here (PC only). Refresh them on the runner before the branch boards
  a train.
- Not run: the full Playwright suite, the backend suites (no backend change), the runner gate.
- The evidence specs rewrote screenshots under `docs/evidence/` and `docs/design/evidence/` on this PC (for example
  `UIR1-shell/nav-size-*-desktop-settings.png`). They were left out of the commit. The runner's gate run regenerates them.

## Rollback

Revert the branch's commit. There is no setting, no data, and no route change.
