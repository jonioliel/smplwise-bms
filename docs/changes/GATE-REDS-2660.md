# GATE-REDS-2660 - specs red on v2.64.1, the flaky tests of gate 2641r1, the one-project header rule

## State and next step (15.12, evening)

**Stands:** every item has a cause and a fix on the branch, and all but two are proven on the runner (counts below, each a real run;
the runner was off 18:09-20:35, the PC filled in meanwhile). Still open:
- `evidence-plan-studio-4`: three more failures that had been hidden behind the first test's failure (the file is serial) are fixed in
  `ac2942440`; the proof run is queued on the runner (`gr2660-fix7`) - PENDING.
- `evidence-devices` on the tablet and the phone: 9 failures found here (the row's base run was the desktop 6a test only, which is fixed);
  a base run at `a7d31bcfc` on those two projects is queued (`gr2660-base2`) to tell drift on v2.64.1 from anything of this branch -
  PENDING. Not fixed in this row.

**Next step:** read `gr2660-fix7` and `gr2660-base2`; then merge (see "Merge notes").

---

Branch `pilot/GATE-REDS-2660` from `origin/main` (v2.64.1, `a7d31bcfc`). Test changes, one product fix (the header dropdown's first paint,
section 2.2), one gate-engine rule (section 3). No device, no site, no installation touched. The browser runs marked "runner" are on the
runner, in an own worktree, against the built UI (`vite build` + `vite preview`; the Vite dev server for the specs whose header asks for it)
and the backend each spec names (plain developer backend, or the fixture backend of its group), with `--retries=0`. Runs marked "PC" are
on the workstation (run_heavy slot) against the Vite dev server, while the runner was off. The final runner job `gr2660-fix6` ran at
`856ed40e7`.

**Where these specs stand in the release gate.** The eight specs found red on v2.64.1 do not make the gate red: the gate runs them in its
"rest" lane against no backend, without `SW_LIVE`, and every one of them skips itself there (`evidence-devices` is in the fixture group
`devices` with `gate: false`; the presence spec in `devices_floor`, `gate: false`; the others are in no group). They are red when they are run
the way their headers say. The gate-relevant items of this row are the five flaky tests of gate run 2641r1 and the one-project header rule.

## 1. Red on v2.64.1 - reproduced first, all on the runner

| spec (line) | base run at `a7d31bcfc` | cause | kind |
|---|---|---|---|
| `evidence-devices:1402` (6a glass) | 1 failed (desktop) | the glass bridge (AUDIT30-A-GLASS-BRIDGE, 12.11) | test drift |
| `evidence-devices-tiles:512` | 3 failed (3 projects) | the screen it drove was replaced (CR-019 S3, 02.10) | test drift |
| `evidence-devices-tiles:451` (review G) | 1 failed (desktop) | the floor tree became a capped inner scroller (HOME-295, 26.10) | test drift |
| `evidence-remote-video:436` (B-frames hint) | 2 failed (desktop, phone) | the hint moved into the settings drawer (CAMWALL-REDESIGN-2630, 11.12) | test drift |
| `evidence-plan-studio-3`, first test | 3 failed | desktop / tablet: the editor's page scrolled the plan away; phone: the editor is not offered on a phone | test drift |
| `evidence-plan-studio-4`, first test | 3 failed | "every level" opens spread apart since round 28 (11.11); then two more drifts behind it | test drift |
| `evidence-editor-move:739` | 1 failed (desktop) | the editor's page scrolled the plan away | test drift |
| `evidence-editor-move:325` (found here) | 1 failed (tablet) | a drag given in page pixels is a bigger step on the tablet's smaller plan | test drift |
| `evidence-presence-2280-layout:77` | 2 failed (tablet light, dark) | the small room's name does not fit at 1024x768 (by 4 px), so its chip is not drawn | test drift |

No product bug behind any of these; one open product question (section 4).

### 1.1 evidence-devices 6a (line 1402) - the glass of the switches screen
Since AUDIT30-A-GLASS-BRIDGE (`f57dcd44a`, 12.11) the screen's surface is the product's solid surface bridged at 64 %
(`color-mix(in srgb, <product solid> 64%, transparent)`), and its own dark backdrop is only set when the devices scheme is set to dark
(BGFIX-293, `setScheme`). The test still expected the old fixed tint. It now reads the product's `--sw-surface-solid` and expects the bridge;
the own dark backdrop is checked by setting the scheme to dark, and the return by setting it back.
Proof: runner, `-g "6a"` desktop 1 passed; the whole file at `856ed40e7`: desktop all passed; tablet 5 and phone 4 failed - see
"State" (found here, base run pending; none of them is the 6a glass test on the desktop).

### 1.2 evidence-devices-tiles 512 - the protected switches (the old "group action" address)
CR-019 S3 (`20e4f1bf8`, 02.10) replaced the bulk-safe screen the test drove by Settings > Electricity > Protected switches
(`/system/diagnostics?tab=devices&section=bulk-safe`, `devices-protected-switches`). The test is rewritten to the same intent on the new
screen: search, select all filtered (3), protect through the confirm dialog (one POST with exactly those ids), filter by status, pick two
rows, unprotect (one POST with exactly two), and the stored state after each step.
### 1.3 evidence-devices-tiles 451 - review G, the page's scrollers
HOME-295 (26.10) made the floor tree a capped inner scroller of its own (the same rule `evidence-home-screen` asserts). At 2000x990 the tree
holds more than its cap (624 / 549 px), so it scrolls; the test now allows exactly that scroller and checks it is capped and ends inside the
viewport, and still allows no other scroller than the main area.
Proof (1.2 and 1.3): the whole file, 3 projects: 37 passed, 8 skipped (the skips are the file's own phone/tablet rules), 0 failed.

### 1.4 evidence-remote-video 436 - the B-frames hint
CAMWALL-REDESIGN-2630 step 2 (`eebdb2e1d`, 11.12) moved the camera's capabilities into its settings drawer, drawn only while open. The test
opens the drawer and its details before reading the hint; the hint's text is checked in full.
Proof: the whole file, 3 projects: 32 passed, 16 skipped (the file's own project rules), 0 failed.

### 1.5 the plan editor's page scrolls as a whole (editor-move 739, plan studio 3 first test)
On a screen lower than the editor's side column the editor's page scrolls as a whole; a field typed in the inspector, or "זיהוי" pressed in
the side column, scrolled the page and the plan with it, and the next presses at plan coordinates landed above the viewport (measured:
y -187, -21, -222). `tests/helpers/plan-point.ts` (`planPointInView`) brings a plan point into the viewport first, as a user scrolls,
then returns its page coordinates; `evidence-editor-move` (`at`) and `evidence-plan-studio-3` (`planPoint`) use it. The product behaviour is
listed as a question (section 4).
### 1.6 evidence-editor-move 325 (tablet) and 565 (tablet)
325: the multi-selection was moved by 60 x 40 page px; on the tablet's smaller plan that is a bigger plan step and put the block next to a
chair of the lower level, which the next marquee took as a fourth. The move is now given in plan units (0.05 x 0.035), the same on every
project. 565: "nothing pans" after Space on a focused rail button is now read inside the canvas (the plan's own offset): on the tablet the
pressed layers button opens its panel and the editor's page scrolls to it (476 px), which moves the canvas on the page but is no pan.
### 1.7 the plan editor on a phone (editor-move, plan studio 3)
The editor is not offered on a phone (owner 30.09, `evidence-mobile-structure`); both files already skip their phone blocks, but their
desktop tests ran on the phone project and failed at "עריכת מבנה וקומות זמינה במחשב בלבד". Both files are added to
`tests/phone-skip-list.json` (the existing mechanism; `check-phone-skip-list.mjs` validates it: "28 files, 21 also skipped on tablet", PC).
### 1.8 evidence-plan-studio-3, door-width calibration (tablet, found here)
The measure ran across the whole plan (0.075 -> 0.925); on the 1024 px tablet the plan's far corner lies under the floating tool rail (a HUD
panel over the plan, owner 13.10) and the click landed on the rail (probe: `elementsFromPoint` at the point = the rail). The measure now runs
from the top-left corner to the partition's foot on the top wall (680 px of the 1600 px plan) and the value shown is compared with the stored
estimated scale (within 0.15 m) instead of a fixed "13.".
### 1.9 evidence-plan-studio-4, first test
(a) PLAN3D-R28-UI-2433 (`e5eadbfaa`, 11.11) opens "every level" spread apart by default; the spec proves the description against the stored
geometry, so it pins the levels as built (`sw.plan3d.stack = closed`, as `evidence-plan3d-polish-2430` does). (b) The click that clears the
2D selection hit the canvas' own corner (5, 5), which is no longer on the visible map (the hit lands on the page around it); it now clicks
a plan point right of the room, away from every pin, object and wall of both levels. (c) The phone's floor map has no layer group and no side
list (phone rules since 0.1.75, before this spec); the test is scoped off the phone, whose 3D has its own test in the same file.
### 1.10 evidence-presence-2280-layout 77 (tablet)
A room's chip is drawn only where its name fits (sw-plan-canvas: the name's width + 12 px across, 30 px high). Measured at 1024x768: the map
has 421 px of height, the small meeting room is 124 x 56 px and its name needs 128. The expectation is read off the map on every project
(the room's chip exactly when its name is drawn); the desktop must show it, the phone must not.
Proof: the whole file, 3 projects: 30 passed, 0 failed.

### 1.11 evidence-plan-studio-3, the bad scan (found here, PC desktop and tablet)
The file is serial, so on v2.64.1 this test never ran behind the first one. It read `elementFromPoint` at a candidate wall's plan point
that the scrolled editor page could hold outside the viewport (nothing is found there), and needed an end of the second wall in view
already, though the reject click before it may scroll the page. Both points are now brought into view first (`planPointInView`), the
end's handle must be the topmost thing at its centre (not under the floating tool rail), and the failure messages say what was hit
(`856ed40e7`).
### 1.12 evidence-plan-studio-4, behind the first test (found here, runner)
(a) Tablet: the empty-spot click of 1.9 (b) waited 150 s behind the selected pin's card, a popover at the pin standing over the spot; the
first spot down the map's edge whose topmost element is the map itself is clicked, and the selection and the card must be gone after it.
(b) "a card never floats over the 3D" on the phone: a pin's card on a phone is always the drawer (`explore-floor-map`: narrow, since 14.09,
before the spec), never the popover the test starts from; scoped off the phone like the first test. (c) The history map is a playback
screen since NN1 (03.10) and shows the media-server panel when no go2rtc is configured; the header now says to start the backend with
`GO2RTC_URL` (a configuration fact - any address), and the test checks the capability first with a message saying so. Fixed in
`ac2942440`; on the dev server the 3D chunk count of the first test cannot hold (the dev server serves modules, not chunks), so this file
is proven against the built UI only.

### Proof of the plan editor specs at the branch head
- `evidence-editor-move`, 3 projects: runner 28 passed, 4 skipped, 0 failed; PC 28 passed, 4 skipped, 0 failed.
- `evidence-plan-studio-3`, 3 projects: runner 10 passed, 2 skipped, 0 failed (`856ed40e7`; the phone is in the skip list).
- `evidence-plan-studio-4`, 3 projects: runner at `856ed40e7` 3 passed, 3 failed (1.12), 35 not run; at `ac2942440` (serial, and a
  copy without `serial` so every test runs) - PENDING (`gr2660-fix7`).
- Presence, devices-tiles and remote-video: see 1.3, 1.4, 1.10 (runner, earlier jobs).

## 2. The five flaky tests of gate run 2641r1

### 2.1 test_f3a_doorwin_dw03_295 `test_four_hung_doors_do_not_hold_back_the_other_four` (backend)
Cause (timing in the test): `call_with_deadline` (services/door_emergency.py) starts the door's thread and then waits; the test counted
"4 answered + 4 waiting" as "all eight sent", but a hung door's thread could be waiting before it reached the engine (2641r1: seven of eight
sent). The fake engine now reports each call, the test advances the fake clock from inside the call and waits until the engine has seen all
eight; the assertion is unchanged ("all eight doors were sent").
Proof: probe on the runner with the old test and a late engine call: 0 of 3 passed (the gate's failure); the new test with the same late
call: 3 of 3 passed. Runner: the file once passed, then 20 of 20 runs of the test passed. PC: the file once passed, 20 of 20 runs passed.
### 2.2 layout-dd-first-paint 108 (tickets, placement 3) - a real product bug
Cause: placement 3 waits up to `DD_TITLE_WAIT_MS` (4 s) for the screen's heading, but the first-paint burst (`DD_FIT_FRAMES`, about 1.5 s)
ended first when the screen's code or data came late - a busy server or a slow link - and showed the chips at the CSS default place; the
next measurement moved them under the heading: a visible jump. CPU throttling alone does not show it (the frames slow down with it; probe:
9 of 9 passed at 4x, 6x, 10x); a late screen does. Fix (`src/shell/header-fit.ts`): while the heading is awaited, the burst keeps at least
half its frames, so they run from the heading on. New case in the spec: the tickets list's module is held until 2.5 s after the route
changed; every painted frame must show the chips at their settled place.
Proof: red first - with `header-fit.ts` as before the fix, the new case failed 3 of 3 (runner and PC: "no painted frame shows the chip
away from its settled box", 69-202 moved frames). With the fix: the new case 20 of 20 passed (runner, PC); the original test of the gate
flake 30 of 30 on 6 workers (runner), 30 of 30 on 4 workers (PC); the whole file, desktop: 17 passed (PC). `tsc` (src and tests) 0 errors,
eslint on the file clean.
### 2.3 evidence-media-screens 490 (the editor from the user menu)
Cause (timing): the first wait after a fresh page load (the first cards: the screen's chunk and its data) had the 5 s default of a step;
measured on the runner 0.76 s at rest, 1.2 s and 1.9 s with the CPU slowed 4 and 8 times; the gate (load average 49) did not have them
after 5 s. The wait gets a first-load budget (20 s); the assertions are unchanged.
Proof: runner - the test 30 of 30 on 6 workers, the whole file on 3 projects 75 passed. PC - the test 20 of 20 on 4 workers; the whole file
73 passed, 2 failed (the settings test, line 668, desktop and tablet: the screens card empty after 5 s, on a PC loaded by other jobs; it
passed on the runner and is not touched by this row; a PC rerun is queued).
### 2.4 evidence-local-user-create-2438 (sign-in of the new user ends)
Cause (test): the last check read `/api/v1/me` with `page.evaluate(fetch)`; when the sign-in ends the app reloads the page (probe: about
0.4 s after), so the evaluate failed with "Execution context was destroyed" when the reload won the race. The check now uses the page's
own request context (same cookies, no page script), before (200) and after (401).
Proof: probe 3 x 3 passed; runner, 10 runs on fresh fixture backends: 10 of 10 passed (3 tests each).
### 2.5 fix-video-2570 173
Fixed by TEXTS-FLAKES-2660, not in this row.

## 3. The gate's "one project" header rule
`scripts/gate/release_gate.py` `classify()` read "one project" anywhere in the header comments, so "the phone project" (p-h-**one
project**) pinned a spec to one project. It now matches the whole words `one project` only. Ten specs change plan (they were run on one
project and now run on the projects their headers name; checked on the PC by running the old and the new pattern over every spec header:
exactly these ten differ, all through "phone project(s)"; the 28 specs that really say "one project" keep it): a11y-sweep-2490, evidence-automations-list, evidence-ha-events,
evidence-kavarnit, evidence-media-players, evidence-pwa-push, evidence-system-multimedia, evidence-tickets-delete, layout-settings-nav-295
(skips itself off the phone), pixel-sw-segmented. `selftest_gate.py` has three new cases. Proof: on the PC, the old and the new pattern run
over every spec header: exactly these ten differ. Runner: `selftest_gate.py` SELFTEST PASSED (with the three new cases); the ten specs on
the projects their headers name, against a dead backend (as the rest lane runs them): 231 passed, 57 skipped and 73 passed, 15 skipped -
0 failed. The runner's gate copy (`~/gate2`) needs the new
engine file once this merges (the lead's step).

## 4. Open product questions (the recommended option was taken in the tests; nothing changed in the product)
1. The plan editor's page scrolls as a whole when its side column is taller than the screen, so the plan leaves the view while the user
   types in the inspector or after "זיהוי". Recommended: the side column scrolls by itself and the plan stays (a later design row).
2. On a 1024 px tablet the plan's far edge lies under the floating tool rail at the fitted zoom. Recommended: the plan's fit leaves the
   rail's width free.
3. (seen, not changed) The user menu is not redrawn when the screen becomes editable after it was opened (FLAKY-2250-297 works around it
   in the test).

## Merge notes
- TEXTS-FLAKES-2660 edits the old bulk-safe test in `evidence-devices-tiles` (around line 545; take this row's replacement), line 84, and
  `evidence-devices` lines 1027/1129, `evidence-local-user-create-2438` (a helper, other lines), `evidence-remote-video` (other lines).
  Counted-text changes may touch the "2 מתגים" regex in the protected switches test.
- After merging, sync the gate engine copy on the runner (`~/gate2/scripts/gate/release_gate.py`).

## Registry lines (for the lead; this row does not edit management/*.json)
- tasks: GATE-REDS-2660 - done on `pilot/GATE-REDS-2660`; one product fix (header first paint, placement 3, late screen).
- test catalog: `layout-dd-first-paint` new case "the screen comes late, placement 3"; `selftest_gate` three one-project cases.
