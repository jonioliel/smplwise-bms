# DEVICES-LIVE-REDS-2670 - evidence-devices and plan studio 4 red on the tablet / phone when run live

## State and next step (16.12, 08:40 UTC)

**Stands:** test changes only, pushed on `pilot/DEVICES-LIVE-REDS-2670`. evidence-devices is green live on all three sizes (desktop 42
passed, 1 skipped; tablet + phone 76 passed, 10 skipped). Plan studio 4: the building page (line 552), the live map's empty spot, the
state layer's reading and the phone's anchor panel are fixed and pass; three things stay red and were NOT changed: the frame-rate
budgets and the level-2 default (the runner draws WebGL in software; a GPU run is NOT_RUN), and one product finding on the tablet
(section 4, "live map 2": with a room selected the 3D hides the room behind its wall). Neighbours: one stale test fixed
(evidence-area-redesign ALLON, tablet), the rest green. No product file changed, no pixel baseline changed.

**Next step:** the lead merges the branch into the train (tests only). Open questions 1-4 below: a GPU run of the frame budgets, the
room-focus finding on the tablet (product decision), the fixture group's projects, the anchor panel's one-off.

---

Branch `pilot/DEVICES-LIVE-REDS-2670`, from `origin/release/2660-all` (`902de48c8`), fast-forwarded to `ee32004fe` (the train's merge of
`pilot/GATE-REDS-2660`, `4c2bfa6f4`; it is the lead's local `rel/2660` and not on origin yet - the plan studio 4 work builds on its fixes).
Test changes only; no product file changed, so no pixel baseline changed. No device, site, installation or go2rtc touched.

**Why nobody saw these.** Both specs skip themselves without `SW_LIVE=1`, which is how the release gate's "rest" lane runs them.
`evidence-devices` sits in the fixture group `devices` with `gate: false` and `projects: ["desktop"]`, so even the fixture job runs it on
the desktop only - and on the desktop it is green except the 6a glass test that GATE-REDS-2660 fixed. `evidence-plan-studio-4` is in no
fixture group.

**How it is run here** (runner, `~/work/dlr2670b.sh`, a copy of GATE-REDS-2660's `gr2660j.sh` steps; inside `~/work/slotc.sh`): `vite build`,
then per group a throwaway backend (own port, own empty data dir) behind a `vite preview` of the build, `--retries=0`, `--workers=1` per
group. evidence-devices: `tests/fixtures/devices_fake_ha.py` as the backend, `SW_LIVE=1 SW_DEVICES_FIXTURE=1`, the desktop group and the
tablet + phone group side by side (two browsers: the file changes installation-wide settings, so one worker per backend).
Plan studio 4: the plain developer backend with `GO2RTC_URL=http://127.0.0.1:9`, `SW_LIVE=1 SW_CHROME=1`, all three projects; once as
committed (`describe.serial`) and once as a copy without `.serial` (so a failure does not hide the tests after it; the copy is deleted).

## 1. evidence-devices - base runs

| run | ref | desktop | tablet + phone |
|---|---|---|---|
| gr2660-base2 (GATE-REDS, 15.12 20:15) | `a7d31bcfc` (v2.64.1) | - | 10 failed, 10 skipped, 66 passed |
| dlr2670-base (this row, 20:37) | `902de48c8` (release/2660-all) | 1 failed (6a glass), 1 skipped, 41 passed | 10 failed, 10 skipped, 66 passed |

The ten tablet / phone failures: tablet - bulk controls (1043), sensors card (1332), 6a glass (1402), 6a density (1543), 6b phone layout
(1955); phone - building tree (202), area screen (255), bottom nav (616), 6a glass (1402), area row click (2270).

## 2. evidence-devices - causes (every one is an intended product change; the tests were not updated with it)

| test (project) | what failed | cause (commit, date) | kind | change |
|---|---|---|---|---|
| bottom nav (phone) | 7 items, test expected 6 | CR-023 `3199b4c9e` (04.10) added the "תשתיות" area for an energy.view holder who may manage meters; `7d9cd1581` (04.10) made seven items fit (`nav.bottom.crowded`, labels capped at 10.5 px) | test drift | expects the six areas in order + the avatar, the `crowded` class, every item inside the 390 px viewport, no two items overlapping, the bar not scrolling, no label cut |
| building tree (phone) | the alarm in the info strip hidden | POLISH-295 `c3f56b000` (25.10): the phone's strip drops the alarm; HOMEEDIT-POLISH-2331 `99224a72d` (01.11): it keeps a triggered one | test drift | on the phone: the quiet alarm is in the strip but hidden, its state is on the floor card; set to triggered it shows (danger tone); set back |
| area screen (phone) | `selected` attribute missing | home polish `68552173e` (10.10): the phone's chip row of areas became the same picker as every width (menuitemradio, aria-checked) | test drift | aria-checked on every width |
| area row click (phone), building tree / bottom nav (phone, hidden behind the first failure) | the press did not enter the area | AREAPOPUP-297 `f665570fe` (27.10): `home.screen.phone_area` (default `sheet`) opens the bottom sheet on a phone | test drift | `screenAndIndicators` also sets `phone_area: full`; the afterEach puts every changed key back (`home.screen` is a partial update on the server) |
| bulk controls (tablet), 6a glass (tablet) | the building buttons absent (glass: the click waited until the test timed out) | HOME-295 `8a10ea0a9` (26.10, owner answer 8): `building_off_tablet` = hide drops them on a landscape tablet; the floor menus keep the action | test drift | bulk: checks that default on the tablet (floor menu yes, building buttons no), then sets `keep`; glass: sets `keep` |
| sensors card (tablet), 6b phone layout (tablet) | the card / layout item hidden | NOSCROLL-1366-2437 `7498521e8` (12.11): from 1024x560 the area screen's cards region keeps the window's height and pages its cards (`sw-pager[data-area-pager]`, `data-band-off`) | test drift | `showOnAreaPage` turns the pages until the card is shown |
| 6a density (tablet) | compact card padding 6 px, expected 10 | FIXTURE-SPECS-2405 `d14cd9c32` (06.11): where the cards still overflow (1024x768) the fit steps (`data-fit` 1 / 2) tighten the cards past compact | test drift | exactly 10 px without a fit step, below 10 px with one |
| 6a glass (desktop, phone) | the surface colour | AUDIT30-A-GLASS-BRIDGE `f57dcd44a` (12.11) | test drift | fixed by GATE-REDS-2660 (in this branch's base) |

The bottom bar question of the task: the seventh item is intended (CR-023); the test now proves there is no overflow, overlap or scrolling
at 390 px and that no label is cut.

## 3. evidence-plan-studio-4

Runs of the release agent (`~/work/rel2660j.sh`, output copied to `~/work/dlr2670-keep/`) at `4c2bfa6f4`, with `GO2RTC_URL`:
serial - 6 passed, 3 failed, 4 skipped, 29 did not run; without serial - 24 passed, 13 failed, 5 skipped.

| test (project) | what failed | cause | kind | change |
|---|---|---|---|---|
| building page isometric (desktop, tablet, phone) | 2 reads counted, 1 expected | the counter matched `/assets/geometry-<hash>.js`, the shared code chunk of `src/api/geometry.ts` since the lazy screens of PERF-HOME-DEVICES-2342 `3b999334a` (01.11) | test drift | counts `/api/v1/.../geometry` only |
| live map (tablet) | no empty spot found | the camera's card stands over the plan's whole right edge (meta list, offline tile, notes were the topmost elements at the six points) | test drift | the left and top edges are tried too, same rule |
| live map 2 (tablet) | the wall click selected nothing; then the room toggle | the level strip stands over the west wall along its whole length; the next point found was on the canvas but the click met no wall there (pick: nothing); then, with the room selected, the room lies behind the west wall | wall: test drift; room toggle: product finding (section 4) | the wall point: on the canvas and a wall to the view's pick (`pickAt`), on any of the four walls; the room point: on the canvas and the room to the pick, looked for before each click; the room toggle stays red on the tablet |
| state layer (desktop, tablet) | no `room:<id>#temp` part | PLAN3D-R28-UI-2433 `e5eadbfaa` (11.11): one pill per room carries its temperature; the host drops the chip part | test drift | the room's pill data holds 21.5, and with L0 in focus the drawn pill's label says 21.5° |
| anchor panel (phone) | the editor's marker not found | the plan editor is not offered on a phone (`acc45bd68`, owner 30.09; after this spec) | test drift | skipped on the phone |
| performance (desktop, tablet, phone) | level 2 on 3,000 chairs 6 / 9 fps (>= 30), phone level 1 18 fps (>= 20) | the runner has no GPU: headless Chrome draws WebGL with SwiftShader; the budgets are a GPU's (CR-006 §7c, measured on the workstation's GPU) | environment - NOT changed | the renderer is reported; `SW_PERF_GPU=1` starts Chrome on the GPU (plan-studio-6's switches) |
| quality level 2 (phone) | the auto default fell back to level 1 | the frame probe measured 25 fps on SwiftShader at 390 px and fell back, as designed for a slow device | environment - NOT changed | the renderer is reported |

The frame-rate assertions and the level-2 default are unchanged (the owner rule: the frame-rate test is not weakened). Whether there is a
real performance problem can only be told on a GPU: NOT_RUN here (the workstation has an integrated Intel UHD GPU and had 3 GB free;
the measurement would be distorted by six agents' load). Command for a quiet machine with a GPU, from `frontend/` after `npm run build`,
a backend with `GO2RTC_URL` set and `vite preview` in front of it:
`SW_LIVE=1 SW_CHROME=1 SW_PERF_GPU=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-plan-studio-4.spec.ts -g "performance|quality level 2" --project=desktop --project=mobile --workers=1`.

## 4. Proof

| run | ref | what | result |
|---|---|---|---|
| dlr2670-fix1 (21:15) | `68afee662` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-fix1 | `68afee662` | evidence-devices, tablet + phone | 74 passed, 2 failed, 10 skipped |
| dlr2670-fix1 | `68afee662` | evidence-devices, desktop | 34 passed, 8 failed, 1 skipped - not a test result: the fixture's fake bridge waits 60 s for its backend, which came up later under load 12 ("the backend never came up; bridge not paired"), so every test through the real action route had no bridge; the same tests pass in the base run |

The two fix1 failures (tablet): the bulk test opened the same address twice (a hash change only, so the screen kept the options read
before the setting changed - now a reload), and the opened sensors card grows, so the region is paged again (now brought into view by
its page). Fixed in `73651b022`.

| run | ref | what | result |
|---|---|---|---|
| dlr2670-nb (16.12 01:45) | `68afee662` build (product = base) | neighbours a: evidence-devices-tiles, evidence-home-polish, evidence-area-redesign, 3 projects | 60 passed, 2 failed, 37 skipped |
| dlr2670-nb | same | neighbours b: evidence-home-screen, evidence-area-nav, desktop + phone | 32 passed, 30 skipped (its fake bridge did not pair under load - the tests that need it may not have exercised it) |
| dlr2670-ps4a (01:59) | `73651b022` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-ps4a | `73651b022` | plan studio 4 as committed (serial), 3 projects | 18 passed, 3 failed, 5 skipped, 16 did not run |
| dlr2670-ps4a | `73651b022` | plan studio 4 without serial (a throwaway copy, deleted) | 30 passed, 6 failed, 6 skipped |

Neighbour failures (the product is the base's; only test files differ): evidence-area-redesign ALLON (tablet) - the switches card is on
the area screen's second page (NOSCROLL-1366-2437, the same cause as in evidence-devices; fixed in `3aa07ea02`); evidence-devices-tiles
locks (desktop) - the lock's confirmation did not arrive within 8 s; the backend log shows a 2-second database write at that moment
(load), re-run in fix3.

Plan studio 4 at `73651b022`: building page, live map (tablet), state layer, anchor panel - all pass now. Left: live map 2 (tablet) - the
level strip stands over the west wall along its whole length (the stray click is looked for along all four walls in `3aa07ea02`); the
performance test (desktop and phone level 1 on the chairs 18 / 17 fps, >= 20; level 2 on the chairs 5 / 7 fps, >= 30) and quality level 2
(desktop and phone: the probe fell back to level 1) - software WebGL, not changed.

| run | ref | what | result |
|---|---|---|---|
| dlr2670-fix3 (16.12 06:57) | `3aa07ea02` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-fix3 | `3aa07ea02` | evidence-devices, desktop | 42 passed, 1 skipped |
| dlr2670-fix3 | `3aa07ea02` | evidence-devices, tablet + phone | 76 passed, 10 skipped |
| dlr2670-fix3 | `3aa07ea02` | evidence-area-redesign ALLON, tablet | 1 failed (the switches part passed; the helper turned back to the lighting card's page and looked before that page's cards were shown) |
| dlr2670-fix3 | `3aa07ea02` | evidence-devices-tiles locks, desktop | NOT_RUN (its backend could not bind its port: another process took it between the free-port probe and the start) |
| dlr2670-fix3 | `3aa07ea02` | plan studio 4 serial, 3 projects | 18 passed, 3 failed (performance desktop + phone, live map 2 tablet), 5 skipped, 16 did not run |
| dlr2670-fix3 | `3aa07ea02` | plan studio 4 without serial | 29 passed, 7 failed (performance x3, quality level 2 x3, live map 2 tablet), 6 skipped |

Live map 2 (tablet) at `3aa07ea02`: the point found was on the 3D canvas, but the click's selection said "nothing" - the wall there was
not a wall to the view's pick (most likely a wall on the camera's side, cut away). `d6b75b8c3` also requires the view's own pick
(`pickAt`, the same pick a click makes) to meet a wall at the point; the click's selection event is still asserted to be a wall. The
pager helper now waits for each turn ("n / m" moves, then a frame).

| run | ref | what | result |
|---|---|---|---|
| dlr2670-fix4 (16.12 07:22) | `d6b75b8c3` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-fix4 | `d6b75b8c3` | evidence-area-redesign ALLON, tablet | 1 passed |
| dlr2670-fix4 | `d6b75b8c3` | evidence-devices-tiles locks, desktop | 2 passed |
| dlr2670-fix4 | `d6b75b8c3` | evidence-devices, desktop | 40 passed, 2 failed, 1 skipped - both "connection refused" on the fixture's control server (a port race with the second group started beside it; not a test result) |
| dlr2670-fix4 | `d6b75b8c3` | evidence-devices, tablet + phone | NOT_RUN (its backend could not bind its port) |
| dlr2670-fix4 | `d6b75b8c3` | plan studio 4 serial, 3 projects | 17 passed, 3 failed (anchor panel desktop - see below; live map 2 tablet; performance phone), 5 skipped, 17 did not run |
| dlr2670-fix4 | `d6b75b8c3` | plan studio 4 without serial | 30 passed, 6 failed (performance x3, quality level 2 desktop + phone, live map 2 tablet), 6 skipped |

Live map 2 (tablet) at `d6b75b8c3`: the wall step passes; the next step (the room toggles its selection) failed - the second click on
the room's centre selected a device of the room (another id each run). `7c4db2cf2` looks for the room's point before each click
(centre, then halfway to each corner; on the canvas and the room to the view's pick).

The anchor panel (desktop) failed once in five desktop runs: after `fill('45')` + Tab the field showed the old 3, not the clamped 30;
the other runs (and every tablet run) pass. Not changed here; see open question 4.

| run | ref | what | result |
|---|---|---|---|
| dlr2670-fix5 (16.12 07:59) | `7c4db2cf2` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-fix5 | `7c4db2cf2` | evidence-devices, desktop | **42 passed, 1 skipped** |
| dlr2670-fix5 | `7c4db2cf2` | evidence-devices, tablet + phone (after the desktop group, not beside it) | **76 passed, 10 skipped** |
| dlr2670-fix5 | `7c4db2cf2` | plan studio 4 without serial | 30 passed, 6 failed (performance x3, quality level 2 desktop + phone, live map 2 tablet), 6 skipped |
| dlr2670-fix6 (08:26) | `3579a3dbc` | vite build, tsc of the tests | rc 0, 0 errors |
| dlr2670-fix6 | `3579a3dbc` | plan studio 4 serial, 3 projects | 18 passed, 3 failed (performance desktop: level 2 on the chairs 6 fps; performance phone: level 1 on the chairs 18 fps; live map 2 tablet), 5 skipped, 16 did not run (a serial suite stops a project at its first failure) |

**Live map 2 on the tablet - a product finding, not changed.** With the room selected (quality level 2, the top preset), every point of
the room - its centre and halfway to each corner - is the west wall to the view's own pick (`pickAt`, the same pick a click makes), so
the room cannot be clicked again to clear its selection there; on the desktop the same step passes. Cause as read in the code: round 28's
room focus (`room-focus.ts focusPose`, PLAN3D-R28) moves a perspective camera close to the room (down to 2 m) and off the room's axis so
the room sits in the stage space the side card leaves free (`roomCardPlace` = side above 700 px); on the 1024 px stage the room, next to
the west wall, then lies behind that wall. Not changed here - which way it should go (a minimum distance, the walls around a focused room
cut away, or the room card as a sheet on a tablet) is a design decision. The test stays as it was meant: it is red on the tablet with a
message that says what covers the room.

The performance and quality-level-2 numbers over the eight plan studio 4 runs of this row (software WebGL, `SwiftShader`, as the test now
reports): level 1 on 3,000 chairs 10-20 fps (budget 20), level 2 on the chairs 5-8 fps (budget 30), the level-2 probe 21-25 fps at
390 px (falls back to level 1) - every one with the runner's load at 5-13.

## 5. Open questions (the recommended option was taken)

1. The frame-rate budgets of plan studio 4 cannot be proven on the runner (software WebGL). Recommended: run the command in section 3
   on the workstation when it is quiet; until then the test stays red on the runner, as before.
2. The room focus on the tablet (section 4, live map 2). Recommended: a product row for the design owner - keep the focused room in
   sight on a narrow stage (for example a camera that does not come closer than the walls' height allows, or the walls around a focused
   room cut away); until then the step stays red on the tablet.
3. `fixture_specs.json` runs `evidence-devices` on the desktop only (`projects: ["desktop"]`, `gate: false`), which is why these reds
   stayed hidden. Recommended: add tablet and mobile to its projects once this branch is merged (a registry / gate decision for the lead;
   not changed here).
4. The anchor panel (desktop) showed the old mount height once in six desktop runs after a clamped entry (section 4). Recommended:
   watch it; if it repeats, a row to look for a late reload that overwrites the field.

## Registry lines (for the lead; this row does not edit management/*.json)
- tasks: DEVICES-LIVE-REDS-2670 - test drift in evidence-devices (tablet, phone), evidence-plan-studio-4 and evidence-area-redesign
  (ALLON, tablet); no product change; head `3579a3dbc`.
- tasks (new, proposed): a product row for the room focus on the tablet (open question 2).
- test catalog: evidence-devices live fixture - desktop 42 passed / 1 skipped, tablet + phone 76 passed / 10 skipped (fix5);
  evidence-plan-studio-4 live (GO2RTC_URL) - serial 18 passed / 3 failed / 5 skipped / 16 not run (fix6), red: frame budgets (software
  WebGL), live map 2 tablet (product finding); evidence-area-redesign ALLON tablet 1 passed; evidence-devices-tiles locks desktop 2 passed.

## Runner
Script `~/work/dlr2670b.sh` (and the first `~/work/dlr2670.sh`), outputs `~/work/dlr2670-*`, the copies of the release agent's run in
`~/work/dlr2670-keep`, and every worktree `~/work/DEVICES-LIVE-REDS-2670*` were removed after the runs.
