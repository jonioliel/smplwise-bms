# STUDIO-ISO-WALL-SEGMENT-2730 - the overview cutaway judges a wall run by its point nearest to the camera

## State and next step (18.12)

**Stands:** frontend change on `pilot/STUDIO-ISO-WALL-SEGMENT-2730` (from `origin/release/2720-all`, `16ea8c3cf`, which already holds
STUDIO-ROOM-OCCLUDE). Level 2's overview cutaway now judges each wall run by its footprint's point nearest to the camera instead of
its own centre, so the south wall's run west of the passage no longer stands at full height in front of the rooms behind it in the iso
(and perspective) overview. Red unit and evidence assertions written first (section 3). The Playwright runs were queued in
`run_heavy.sh` behind other rows for more than 30 minutes and were withdrawn: they are NOT_RUN (section 5 has the exact commands). The
runner's watch after the push ran its tsc step on `e6b705c59`: ok.

**Next step:** run the commands of section 5 (the runner, or the workstation queue when free): the red unit run on the old rule, the
node units, the evidence on three sizes and the neighbouring page units. Then the lead merges the branch into the 2.73 train.

**19.12, follow-up:** the 2.73 train ran the evidence first; its new level-2 assertion (the room's centre to the pick) failed steadily
on the tablet and the phone from the perspective preset. Root cause in the test, not the product: there the perspective eye stands
lower, so the centre's line passes under the cut run's 0.7 m (on the tablet the closet's centre lies behind a chair) - no full-height
run stands in front.
The assertion is narrowed to the acceptance on `pilot/STUDIO-ISO-SMALL-SCREENS-2730`, which also ran this row's section 5 on the
PC: steps 2, 3, 5, 6 and 7, and step 1 for `unit-studio-room-occlude.spec.ts` (step 4 NOT_RUN) - see
`docs/changes/STUDIO-ISO-SMALL-SCREENS-2730.md`, section 5.

---

## 1. Root cause

STUDIO-ROOM-OCCLUDE, open question 2 (unanswered = recommendation 2a). Level 2's overview cutaway (`scene-frame.cutawayIds`, CR-006
slice 1a) lowers the walls on the camera's side of the extent centre whose outward normal faces the camera. "On the camera's side" was
decided by the run's **own centre**. A wall is split into runs by its openings, so a camera-facing facade with a passage, a door or a
window has runs whose centre lies on the far half while the run itself reaches over the centre line towards the camera.

Measured on plan studio 4's floor (the floor of evidence-plan-studio-4 and evidence-studio-room-occlude: 16 x 12 m plan, the walls at
x 1.6 / 14.4 m and z 1.2 / 7.2 m, a 1 m passage in the middle of the south wall; extent centre (8, 6)), iso preset (azimuth 45 deg):

| run | centre | centre's side (along the azimuth) | nearest point's side | old rule | new rule |
|---|---|---|---|---|---|
| `wall:s#1` (south, west of the passage, x 1.5-7.5 m) | (4.50, 7.20) | -1.63 m (far half) | +0.57 m (camera's side) | kept at 3 m | cut to 0.7 m |
| `wall:s#0` (south, east of the passage) | (11.50, 7.20) | +3.32 m | | cut | cut |
| `wall:e#0`, `wall:e#1` (east) | | camera's side | | cut | cut |
| `wall:n#*`, `wall:w#0` (north, west) | | | | kept (face away) | kept (face away) |

So in the iso overview live map 2's room (1.6 x 1.44 m, 0.2 m from the west wall, 0.14 m from the south wall) stood behind the 3 m run
`wall:s#1`: 7 of the 10 sight points of the two rooms of the evidence floor (the room and the closet) had a full-height wall in front
from the iso direction, 10 of 10 from the perspective preset's direction (node computation over the description, see section 4). The
room could not be clicked on the canvas there; STUDIO-ROOM-OCCLUDE's evidence picked it from the host instead.

## 2. The change

- `frontend/src/map/scene-frame.ts`: `footprintReach(part, tx, tz)` - how far a box part's footprint reaches past its centre along a
  horizontal direction (half its length and half its thickness, each against the direction). `cutawayIds` now skips a run only when
  its point nearest to the camera - the centre's offset along the azimuth plus that reach - is not on the camera's side; before, the
  centre's offset alone decided. Everything else is unchanged: the facing test (outward normal within 65 deg of the azimuth, oriented by
  the run's centre), a wall through the centre is never cut, the curved runs judged from their wall's pivot, the openings going along
  with their wall, the sorted deterministic list, the 10 deg azimuth bins, the cut height (0.7 m) and the caps.
- `frontend/src/map/scene-three.ts`: the header comment only (the rule is in scene-frame).
- `frontend/src/map/sw-plan-3d.ts`: not changed - the cutaway needs nothing from the element.
- Not changed: any framing (`isoFitFrame`, `perspFit`, `room-focus`), the desktop and the phone keep their camera and their layout. The
  only visible change: at level 2, from an orbit preset (iso, perspective, or an orbit), a camera-facing run that reaches over the
  centre line is lowered to the cutaway's 0.7 m with its dark cap, like the rest of that facade. Levels 1 and 3 are untouched (level 1
  has no overview cutaway, level 3 cuts with its section plane).

**Why this look.** It is the existing cutaway, applied to the whole facade instead of stopping at an opening: the run beside the
passage now matches the run on the other side of it.

## 3. Tests

Written before the fix was run (red first):

- `frontend/tests/unit-studio-room-occlude.spec.ts` (node unit):
  - new test "the overview cutaway judges each run by its point nearest to the camera": on plan studio 4's floor at the iso azimuth the
    run `wall:s#1` (centre on the far half, nearest point on the camera's side) is cut; every south and east run is cut, no north or
    west run; no run whose nearest point lies on the far half is cut; under the cut as the view draws it (0.7 m, openings along) no
    sight point of the room or the closet has a full-height wall in front from the iso direction or from the perspective preset's
    direction, and nothing at all stands in front of either room's centre; deterministic whatever the part order.
  - "the orthographic view" test: its old line pinned the old rule (the overview kept `wall:s#1`); it now expects the run cut.
- `frontend/tests/unit-plan-3d-frame.spec.ts` (node unit): the demo floor's cutaway test asserted that every cut wall's **centre** lies
  on the camera's side (the old rule); it now asserts the nearest point, and that a run with its centre on the far half is cut (the demo
  floor has four such parts at 45 deg: `wall:dw2#1`, `wall:dw3#1.1`, `door:do2`, `lintel:do2`).
- `frontend/tests/evidence-studio-room-occlude.spec.ts` (demo mode, desktop + tablet + phone): at level 2 (`full`), from the iso and the
  perspective presets, before any focus, the room's centre must be the room to the view's pick (levels 1 and 3 have no part-wise
  overview cutaway; the top preset cuts nothing). On the old build the iso overview picks live map 2's room from the host because
  `wall:s#1` hides it (STUDIO-ROOM-OCCLUDE section 3), which this assertion turns into a failure.

Results at this commit:

| run | build | command | result |
|---|---|---|---|
| red unit | old rule (`16ea8c3cf`'s scene-frame plus the new helper only) | section 5, step 1 | NOT_RUN (queue) |
| static: tsc | `e6b705c59` | the runner watch after the push (its own tsc step) | **ok** (29 s; watch file `pilot-STUDIO-ISO-WALL-SEGMENT-2730__e6b705c5.json`, state ok, no failures) |
| static: eslint, unused exports, tsc of tsconfig.tests.json | this branch | section 5, step 2 | NOT_RUN (queue) |
| node units | this branch | section 5, step 3 | NOT_RUN (queue) |
| red evidence | an old build (centre rule), level 2 | section 5, step 4 | NOT_RUN (queue) |
| evidence, 3 sizes x 3 levels | this branch | section 5, step 6 | NOT_RUN (queue) |
| page units: quality, view, walk, zoom | this branch | section 5, step 7 | NOT_RUN (queue) |

The node computation behind section 1 and section 4 was run (esbuild bundle of scene-builder and scene-frame, old and new, in node; a
scratch script, not committed): plan studio 4's floor, the demo floors and `contracts/fixtures/plan_geometry/sample-v2.json`.

## 4. What the rule does on other floors (node computation, not a test)

Parts added to the cutaway by the new rule (nothing is removed anywhere; the far half and the facing test still decide the rest):

| floor | 45 deg (iso, perspective) | 135 deg | 225 deg | 315 deg |
|---|---|---|---|---|
| plan studio 4 (evidence floor) | `wall:s#1` | `wall:s#0` | - | - |
| demo `f0` | `wall:dw2#1`, `wall:dw3#1.1`, `door:do2`, `lintel:do2` | `wall:dw6#1.2`, `wall:dw7#1` | - | - |
| demo `f-1` | `wall:dw3#0` | - | `wall:dw1#1.2`, `wall:dw2#1` | `wall:dw0#1.2` |
| `sample-v2` | `wall:wb#1`, `door:oc`, `lintel:oc` | - | - | - |

Sight points (room centre and halfway to each corner) with a full-height wall in front, along the iso / perspective direction, at 45 deg:

| floor | old rule iso / persp | new rule iso / persp |
|---|---|---|
| plan studio 4 (live map 2's room and the closet, 10 points) | 7 / 10 | **0 / 0** |
| demo `f0` (its 8 rooms as room plates, 40 points) | 17 / 18 | 16 / 17 |
| demo `f-1` (4 rooms, 20 points) | 5 / 6 | 5 / 6 |

The demo floors are built of separately walled rooms: a room lying wholly on the far half stays behind its own camera-facing wall,
because that wall's outward normal (taken from the extent centre) points away from the camera and its nearest point is on the far half
as well. That is the overview cutaway's design (the far half keeps the building's shape), unchanged by this row; open question 1.

## 5. NOT_RUN

The workstation queue (`run_heavy.sh`, two slots) held this row's single combined run behind other rows for more than 30 minutes; no
runner, device or site was touched. Exact commands, from `frontend/` of a checkout of this branch (Node 24; on the workstation wrap the
whole sequence in `run_heavy.sh`):

1. Red unit (expect failures in the two rule-pinned tests only): put the old rule in place with the new helper, run, restore:
   ```
   cp src/map/scene-frame.ts /tmp/scene-frame.new.ts
   git show 16ea8c3cf:frontend/src/map/scene-frame.ts > src/map/scene-frame.ts
   cat >> src/map/scene-frame.ts <<'EOF'
   export function footprintReach(p: ScenePart, tx: number, tz: number): number {
     const t = rad(p.rotation[1]);
     return (p.size[0] / 2) * Math.abs(Math.cos(t) * tx - Math.sin(t) * tz) + (p.size[2] / 2) * Math.abs(Math.sin(t) * tx + Math.cos(t) * tz);
   }
   EOF
   npx playwright test -c playwright.unit.config.ts tests/unit-studio-room-occlude.spec.ts tests/unit-plan-3d-frame.spec.ts --reporter=line
   cp /tmp/scene-frame.new.ts src/map/scene-frame.ts && git status --porcelain   # expect nothing listed
   ```
   Expected: unit-studio-room-occlude "the overview cutaway judges each run by its point nearest to the camera" and "the orthographic
   view" fail, unit-plan-3d-frame "the cutaway of the demo floor" fails; the rest pass.
2. Static: `npx tsc --noEmit -p tsconfig.json && npx tsc --noEmit -p tsconfig.tests.json && npx eslint src/map/scene-frame.ts src/map/scene-three.ts tests/unit-studio-room-occlude.spec.ts tests/unit-plan-3d-frame.spec.ts tests/evidence-studio-room-occlude.spec.ts && node scripts/unused-exports.mjs --enforce`
3. Node units: `npx playwright test -c playwright.unit.config.ts tests/unit-studio-room-occlude.spec.ts tests/unit-plan-3d-frame.spec.ts tests/unit-wall-path.spec.ts tests/unit-room-state.spec.ts tests/unit-plan3d-r28-ui.spec.ts tests/unit-plan3d-real.spec.ts tests/unit-plan3d-level3.spec.ts tests/unit-plan3d-r32-answers.spec.ts tests/unit-plan3d-polish-2430.spec.ts --reporter=line`
4. Red evidence (optional; expect `overview iso z-occl` failures on all three sizes): a build of `16ea8c3cf` in `dist/`, then
   `SW_BASE_URL=http://127.0.0.1:4471/ npx playwright test tests/evidence-studio-room-occlude.spec.ts -g "\(full\)" --workers=2 --reporter=line`
5. Build this branch: `rm -rf dist && npx vite build`
6. Evidence, three sizes x three levels (about 8 min with 2 workers):
   `SW_BASE_URL=http://127.0.0.1:4472/ npx playwright test tests/evidence-studio-room-occlude.spec.ts --workers=2 --reporter=line`
7. Page units against a preview of the same build (`npx vite preview --host 127.0.0.1 --port 4472 --strictPort` running):
   `SW_UNIT_PAGES=1 SW_BASE_URL=http://127.0.0.1:4472/ npx playwright test -c playwright.unit.config.ts tests/unit-plan-3d-quality.spec.ts tests/unit-plan-3d-view.spec.ts tests/unit-plan-3d-walk.spec.ts tests/unit-plan3d-zoom.spec.ts --workers=2 --reporter=line`

Also NOT_RUN: the live `evidence-plan-studio-4` (its level-2 checks - east and south runs cut, no north or west run - hold under the new
rule by the node computation; to confirm on the runner with the live backend), and a GPU run.

## 6. Pixel baselines

None is expected to change. The cutaway acts on the 3D canvas at level 2 only; the pixel specs that show the 3D element clear its canvas
(`pixel-plan3d-r28-ui`, `pixel-walk-touch`) or mask it (`pixel-plan-wizard-2433`, `pixel-plan-wizard-2434`) before the picture.

**Correction (19.12 evening):** wrong - `unit-plan-3d-determinism.spec.ts` draws the 3D canvas itself at level 2, and its 12 level-2
iso and perspective baselines change with this rule (the 2.73 full gate failed it). Refreshed on the runner on
`pilot/STUDIO-ISO-SMALL-SCREENS-2730`, commit `29cfa2beb`; the A/B and the numbers in `STUDIO-ISO-SMALL-SCREENS-2730.md` sections 7
and 10.2.

## 7. Open questions (recommendation first)

1. On floors built of separately walled rooms (the demo floors), a room lying wholly on the far half still sits behind its own
   camera-facing wall in the overview (section 4). Recommended: (a) leave it - the overview cutaway keeps the far half to keep the
   building's shape, and a room picked from the 2D or a list is shown by the focus's sight cut (STUDIO-ROOM-OCCLUDE); (b) a follow-up
   row for a per-room cutaway (every room's own camera-facing walls lowered: a larger change of the overview's look).
2. Level 1 (schematic) has no overview cutaway at all (CR-006: level 1 stays the phase-4 view), so its iso overview still shows the
   south run at full height. Recommended: (a) leave it (the fallback keeps its look); (b) give level 1 the same cutaway.
3. The acceptance line says "no full-height run stands between the camera and a room". That holds on the evidence floor (plan studio
   4) and wherever a camera-facing facade reaches over the centre line; it does not hold for question 1's rooms. Recommended: (a) read
   the acceptance as the rule the row decided (nearest point) with the evidence floor as its proof; (b) take question 1 (b) into it.

## 8. Registry lines (for the lead; this row does not edit management/*.json)

- tasks: STUDIO-ISO-WALL-SEGMENT-2730 - change on `pilot/STUDIO-ISO-WALL-SEGMENT-2730` (head in the report): `cutawayIds` judges a run
  by its nearest point (`footprintReach`); tests extended; Playwright runs NOT_RUN at this commit (queue), commands in section 5.
- test catalog: AT-STUDIO-ISO-WALL-SEGMENT-2730-1 -> `frontend/tests/unit-studio-room-occlude.spec.ts` ("the overview cutaway judges
  each run by its point nearest to the camera"), `frontend/tests/unit-plan-3d-frame.spec.ts` ("the cutaway of the demo floor", now the
  nearest-point rule), `frontend/tests/evidence-studio-room-occlude.spec.ts` (the level-2 overview centre check, three sizes).
- No migration, no backend change.
