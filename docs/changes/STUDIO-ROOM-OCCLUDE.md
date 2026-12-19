# STUDIO-ROOM-OCCLUDE - a focused room stays in sight: the sight cut

## State and next step (18.12)

**Stands:** frontend change pushed on `pilot/STUDIO-ROOM-OCCLUDE-2720` (from `origin/release/2710-all`, `6e65fd33c`). While the room
card holds a room in focus, the 3D view lowers the walls standing between the eye and the room (the "sight cut"), like the level-2
cutaway it already has; at level 3 the section plane comes down as far as needed. A new demo-mode evidence spec reproduces the finding
of DEVICES-LIVE-REDS-2670 (live map 2) on the old build on all three sizes and passes on the new one; a new node unit spec pins the
maths. Evidence: 9 failed before, 9 passed after (desktop, tablet, phone x levels 1-3); type check, lint and build
clean; neighbours green (section 3). No pixel baseline is expected to change (section 5).

**Next step:** the lead merges the branch into the 2.72 train and runs, on the runner after the 2.71 gate: the live
`evidence-plan-studio-4` (live map 2 on the tablet) and the pixel baselines listed in section 5 (NOT_RUN here: the runner was busy with
the 2.71 full gate and was not touched). Open questions in section 6.

---

## 1. Root cause (measured)

The room card's focus (`room-focus.focusPose`, PLAN3D-R28-UI-2433) frames the room in the stage's free part: on the desktop and the
tablet the card stands at the stage's left (`inset.left` = min(360, w - 24) + 24 = 384 px), so the camera is panned to put the room in
the middle of what is left, and it is dollied in until the room fills 62 % of that part's shorter side. On a 3 m-high floor this
brings the perspective eye **under the walls' top**, and pans it **towards the card's side** - onto or past the wall beside the room.
Measured on the floor map (top preset, the evidence below, old build):

| size | stage | room | eye after the focus | what the view's pick met at the room |
|---|---|---|---|---|
| tablet 1024 x 768 | 878 x 473 | live map 2's room (1.6 x 1.44 m, 0.2 m from the west wall) | x 1.672 (inside the west wall, x 1.5-1.7), 2.87 m up | the room (the eye sits inside the wall box; its faces point away) |
| tablet | 878 x 473 | a closet against the west wall (0.86 x 1.44 m) | x 1.185 (west of the wall), 2.59 m up | the west wall at every sample point |
| desktop 1440 x 900 | 1294 x 647 | the closet | x 1.439 (west of the wall), 2.59 m up | the west wall at every sample point |

In plan studio 4's live run the tablet stage was a little shorter, so the eye landed west of the wall and every point of the room was
the west wall (DEVICES-LIVE-REDS-2670, section 4). The iso and perspective presets show the same thing through the south wall: the
focus moves the eye to 1.4-1.5 m over the floor south of the house (perspective), or keeps the overview's south wall run west of the
passage at full height (iso: the overview cutaway judges each run by its own centre, and that run's centre is on the far half).

**Why not "the camera does not come closer than the walls allow".** For the top preset the line from the room to the eye has a fixed
slope: tan = offX x 2 tan(fov/2) / stageH (offX = 192 px on the tablet), whatever the distance. A higher camera only moves further along
the same line, past the same wall. The perspective and iso presets behave the same way (the eye moves along the view direction). Pulling
the camera back far enough to clear a 3 m wall next to the room would also stop framing the room. So the walls are cut, not the camera.

## 2. The change

- `frontend/src/map/scene-frame.ts` (pure, node-tested): `roomSightPoints` (the room plate's centre and halfway to each corner, at most
  8), `segmentHitsBox` (a segment against a yaw-turned box; its first millimetre is left out), `sightCut(desc, room, eyeOf)` - every
  wall a sight line passes through (directly, or through a lintel, sill, window or door in it) with the height it keeps: the cutaway's
  0.7 m, or lower (5 cm under the lowest sight line through it, in 5 cm steps, 0 = hidden) when a low eye looks over a wall close by;
  the opening parts in a cut wall go along. `sightClearY` gives level 3 the height its section plane may stand at. `cutawayIds` is
  unchanged (its opening step moved into a shared helper).
- `frontend/src/map/scene-three.ts`: `setFocusRoom(id)`; `updateCutaway` adds the sight cut to the overview cutaway (levels 1 and 2,
  orbit presets only - not the walk, not a camera's own view), decided again only when the eye moves 0.25 m (perspective) or the view
  direction turns (orthographic); the cut heights are per part now (`cutNow` is a map), and the dark section caps sit on each cut wall's
  own height (none on a hidden wall). Level 3: the section plane comes down from its 1.25 m to what the sight lines need, never under
  0.15 m over the top level's floor, and back up when the room card closes. The pick passes over a hit on the part of a wall (or of
  an opening in it) that the section plane cut away (`clippedAway`, `SECTION_PICK_KINDS`): the ray caster ignores clipping planes, so
  a click on a room seen over a cut wall used to meet the wall's invisible upper part. Objects keep their click as before (a ceiling
  lamp above the plane is still picked: unit-plan3d-zoom's merged-furniture test relies on it; open question 4).
- `frontend/src/map/sw-plan-3d.ts`: `syncFocus` (and the view's start) hands the focused room to the view.
- Not changed: `room-focus.ts` (the framing is the same on every size), `explore-floor-map.ts` (the card's place). Desktop and phone
  keep their framing; the only visible change is walls lowered between the eye and a focused room.

**Why this look.** The studio already lowers the near walls to 0.7 m with a dark cap at level 2 (the overview cutaway) and cuts every
wall with one plane at level 3; the sight cut reuses exactly these, only for the walls in front of the focused room.

## 3. Tests

All on the workstation through `run_heavy.sh` (Chromium, software WebGL), in `C:\cloude\wt-studiooccl-2720`, `vite preview` of the
build on a port of its own (`SW_BASE_URL=http://127.0.0.1:4391/`, `4393/`), `--workers=2`. No runner, device or site was touched.

| run | build | command | result |
|---|---|---|---|
| before | `6e65fd33c` (no change) | `npx playwright test tests/evidence-studio-room-occlude.spec.ts --workers=2` | **9 failed** of 9 (each size x level): desktop and tablet - top: the closet's every point is the west wall; iso and perspective: live map 2's room is the south wall; phone - iso and perspective: the south wall |
| after 1 | the change, pick rule for every kind | same | 9 passed (7.0 min) |
| after 1 | same | `evidence-plan3d-polish-2430 --project=desktop` | 6 passed, 1 skipped (SW_SHOTS) |
| after 1 | same | page unit specs: `unit-plan-3d-quality`, `-view`, `-walk`, `unit-plan3d-zoom`, `unit-plan-3d-realistic` (`SW_UNIT_PAGES=1`) | 24 passed, 1 failed: zoom L94 (the merged-furniture click hits the demo's ceiling lamps, 2.8 m up, above the 1.25 m plane) - the pick rule was narrowed to walls and their openings |
| after 2 | final code | `tsc --noEmit -p tsconfig.json` | 0 errors |
| after 2 | final code | `eslint` on scene-frame.ts, scene-three.ts, sw-plan-3d.ts | 0 problems |
| after 2 | final code | `vite build` | built (2 min 47 s) |
| after 2 | final code | evidence-studio-room-occlude, 3 sizes | **9 passed** (8.0 min) |
| after 2 | final code | `unit-plan3d-zoom` (page) | 3 passed (L94: 7 of the 8 lamps picked, as before) |
| after 2 | final code | node unit: unit-studio-room-occlude, unit-plan-3d-frame, unit-plan3d-r28-ui, -real, -level3, -r32-answers, -polish-2430 | 62 passed, 1 failed (this row's own level-3 assertion assumed every blocked eye needs a lower plane; the eye inside the wall needs none) - assertion fixed, see after 3 |
| after 3 | final code | `tsc --noEmit -p tsconfig.tests.json` | 0 errors |
| after 3 | final code | the same node unit specs | **63 passed** |
| after 3 | final code | the five page unit specs (quality, view, walk, zoom, realistic; `SW_UNIT_PAGES=1`) | **25 passed** (6.2 min) |

What the evidence measures, per size, level (1 schematic, 2 full, 3 lite) and preset (top, iso, perspective), for live map 2's room and
the closet: the room is selected (a canvas click where a point shows it, else the host's room selection - the iso overview hides the
room behind the south wall's uncut run), the focus settles, then at the room's centre and halfway to each corner the topmost element
and the view's own pick must be the room (centre; the phone's overlays may cover the other points), a second canvas click clears the
selection, and after the card closes the parts cut and the section plane are the overview's again. Logged per step (after 2):

| level | what the sight cut did |
|---|---|
| 1 and 2 | top: the west wall's run (`wall:w#0`) for the closet (desktop, tablet) and for live map 2's room (tablet); iso and perspective: the south wall's west run (`wall:s#1`), which the overview cutaway keeps |
| 3 | the section plane from 1.25 m to 1.1 (desktop) / 0.7 (tablet) for the closet from the top, 0.45 m from iso, 0.2-0.35 m from the perspective |

The unit spec (node) pins: the segment / box test; the sight points; which walls an eye outside a wall cuts (only that wall, the
openings along, deterministic); the orthographic case (the run the overview keeps is cut); a low eye beside a wall (the wall is cut
lower than 0.7 m, down to hidden); and for the measured focus poses of the tablet and the desktop (the focus maths reproduces the
eyes the floor map reached) that no sight point stays hidden at levels 1-2 and under level 3's lowered plane.

## 4. NOT_RUN

- The live `evidence-plan-studio-4` (live map 2 on the tablet, with the backend): it runs on the runner, which was busy with the 2.71
  full gate and was not touched. The demo-mode evidence here rebuilds plan studio 4's floor (its walls, openings, levels, anchors and
  circuit) through the mocked backend; the lead runs the live spec after the gate.
- Pixel baselines (runner only): see section 5.
- A GPU run (the workstation's Chromium draws WebGL in software, as the runner does).

## 5. Pixel baselines to refresh (NOT_RUN)

None is expected to change: the sight cut acts only while a room card holds a room in focus, and the two pixel specs that show the 3D
element (`pixel-plan3d-r28-ui`, `pixel-walk-touch`) clear its canvas before the picture. To confirm on the runner after the 2.71 gate
(run, refresh only if they differ): `pixel-plan3d-r28-ui` (desktop, mobile: `r28-room-card-side`, `r28-room-card-peek`,
`r28-room-card-full`, `r28-pills*`, `r28-stack-*`) and `pixel-walk-touch`.

## 6. Open questions (recommendation first)

1. Level 3 lowers its one section plane for the whole top level, furniture included, while the focused room needs it (down to 0.15 m
   for a low perspective eye beside a wall). Recommended: (a) keep it - it lasts only while the card is open; (b) never below the
   cutaway's 0.7 m (the room may stay partly hidden behind the stub); (c) a part-wise cut at level 3 (a larger change of its merged
   meshes).
2. The overview's iso cutaway keeps the south wall's run west of the passage at full height (each run is judged by its own centre), so
   in the iso overview a room right behind it cannot be clicked on the canvas (it can from the 2D or a list, and the focus then shows
   it). Recommended: (a) a follow-up row to judge a run by its nearest point to the camera; (b) leave it.
3. The phone: after the focus, the pills, the level bar and the buttons over the small stage can cover every sample point of a small
   room (the structure no longer does - the evidence checks the centre's pick). Recommended: (a) leave it (the phone keeps its look, as
   the card asks); (b) a phone row to keep the overlays off the focused room.

4. Level 3: an object above the section plane (the demo's ceiling lamps) is invisible but still takes a click, and the merged-furniture
   test (unit-plan3d-zoom, PLAN3D-FURNMERGE-2434) clicks exactly those. Recommended: (a) leave it in this row (only walls and their
   openings pass the click on); (b) a follow-up row to apply the same rule to objects and move that test to visible furniture.

## 7. Registry lines (for the lead; this row does not edit management/*.json)

- tasks: STUDIO-ROOM-OCCLUDE - done on `pilot/STUDIO-ROOM-OCCLUDE-2720` (head in the report): the sight cut (levels 1-2), the lowered
  section plane (level 3), the pick passes over cut-away walls; evidence 9 failed before / 9 passed after; live plan studio 4 NOT_RUN.
- test catalog (new): `frontend/tests/unit-studio-room-occlude.spec.ts` (node unit, the sight maths and the measured poses);
  `frontend/tests/evidence-studio-room-occlude.spec.ts` (demo mode, desktop + tablet + phone, levels 1-3, presets top / iso /
  perspective; about 8 min with 2 workers). `tests/perf-3d-mocks.ts` gained a custom floor (`CustomFloor`, `anchorRow`) for it.
- tasks (proposed): open questions 1, 2 and 4 as follow-up rows if the lead takes option (b).
