# FLAKE-TICKETS-CAL-2730 - the tickets calendar spec that was quarantined (2.73)

## State and next step

Branch `pilot/FLAKE-TICKETS-CAL-2730`, cut from `pilot/GATE-FLAKES-2720` (`f9ba30ff3`). Product fix + red/green test + spec hardening +
quarantine entry removed. Next: merge with the 2.73 train; the full gate (not run here, no gate server) confirms.

## Row

`evidence-tickets-calendar.spec.ts:47 [mobile]` ("the switch offers the calendar; picking it shows the week") was red once in the 2.70
full run (`[data-cal]` not visible for 60 s after the calendar key) and quarantined by GATE-FLAKES-2720 (expiry 2026-12-25).

## Root cause (product)

The list's view switch (`listViewSwitch`, hosted by `screens/tickets-list.ts`) is built from the user's rights: the managers' **board**
key exists only when `tickets/meta` says `can.manage`. The screen starts in `loading` and draws the switch at once, so for the first
moments it has three keys (cards, table, calendar); when the rights arrive it has four, with the board key inserted before the calendar
key. A press that lands in that moment (the key moved between the browser's hit test and the press) hits the **board** key, which sets
`#/tickets/board` - the user leaves the list for the board and no calendar ever appears. The spec hit it because it waited for
`ticket-card`, which also matches the loading skeletons (`ticket-card[skeleton]`), so on a loaded runner it pressed the calendar key
during that window. On a quiet PC the rights arrive before the press (20 of 20 green before the fix, which is why it only showed under gate load).

This is a product defect (a control that moves under the finger, a press that navigates away), not only a test one.

## Fix

- `tickets/list-view-switch.ts`: `listViewSwitch(..., pending = false)` sets `?disabled` on the group while pending.
- `screens/tickets-list.ts`: passes `!this.meta` - the keys are held disabled until the rights arrive, so a press can only reach the final
  layout. (The board screen keeps the default: it is only reachable by managers and has its own meta.)
- Spec hardening: `evidence-tickets-calendar.spec.ts` waits for `ticket-card:not([skeleton])` (the two waits in the first test), so it no
  longer presses before the list has loaded.
- Quarantine: entry removed with `gate_quarantine.py remove` (kept in `history`); `check` = 0 active, 0 expired, 0 invalid.

## Tests

Run on the PC through `run_heavy.sh`, `--retries=0 --workers=2`, against a build of this branch head plus these changes.

| Check | Result |
|---|---|
| new `evidence-tickets-view-switch-2730.spec.ts` on the build BEFORE the fix (desktop + phone) | **2 failed** (red: the calendar key is enabled while the rights are pending) |
| the same spec on the fixed build (desktop + tablet + phone) | **3 passed** |
| `evidence-tickets-calendar.spec.ts:47` `--project=mobile --repeat-each=20` on the fixed build | **20 passed** |
| `evidence-tickets-calendar.spec.ts`, whole file, desktop + phone | **9 passed, 5 skipped** (the file's own phone / desktop skips) |
| `tsc --noEmit` | OK |
| eslint on `list-view-switch.ts`, `tickets-list.ts` | 0 errors (the spec files are in eslint's ignore list) |
| `gate_quarantine.py check` | 0 active, 0 expired, 0 invalid |

Before the fix the original spec also passed 20 of 20 on a quiet PC, so the failure was never reproduced in its original form; the cause
comes from the code and is shown by the red test, which holds the rights read and checks the keys. The 20 x 20 run above includes the
spec hardening, so on its own it does not separate the product fix from the wait change; the new spec does.

NOT_RUN: the full gate (no gate server); the unit test of the call log (the screen's data code is not touched); pixel baselines (the
switch looks the same once the rights are in; only the first moments of a load show the keys disabled).

## Registry lines (management/*.json not edited)

- `tasks.json`, row FLAKE-TICKETS-CAL-2730: status REVIEW; branch `pilot/FLAKE-TICKETS-CAL-2730`; evidence this file.
- `test_catalog.json`: add `frontend/tests/evidence-tickets-view-switch-2730.spec.ts` (evidence, desktop + phone + tablet).

## Migration

None.
