# STUDIO-ISO-SMALL-SCREENS-2730 - the level-2 overview check of STUDIO-ISO-WALL-SEGMENT-2730 on the tablet and the phone

## State and next step (19.12)

**Stands:** a test-only follow-up of STUDIO-ISO-WALL-SEGMENT-2730 on `pilot/STUDIO-ISO-SMALL-SCREENS-2730` (cut from
`origin/pilot/STUDIO-ISO-WALL-SEGMENT-2730`, `3802a3d72`; the 2.73 train is **not** merged into it). The row's new evidence
assertion failed steadily on the tablet and the phone from the perspective preset in the 2.73 train (`RELEASE-2730-TRAIN.md`,
section 5). Root cause: **the test, not the product** - the cutaway does cut every run in front of the room there; the assertion
asked for more than the acceptance (the room's centre to the pick), and that only holds where the eye stands high enough over the
0.7 m stub. The assertion now checks what the acceptance says, from both presets, and the room's centre from the iso preset only.
`frontend/src` is unchanged. Results (this PC): the row's assertion red on the tablet and the phone (2 of 2, the train's lines);
the narrowed spec green on three sizes x three levels x three repeats (27 of 27); node units 87, page units 20, tsc and the build
clean; the new unit test red on the old rule (section 5).

**Next step:** the lead merges this branch into the 2.73 train (it starts at the row's head `3802a3d72`, which the train already
holds: the merge brings this branch's commits only) and runs the targeted evidence after the full gate (section 6 has the command).

---

## 1. The failure

STUDIO-ISO-WALL-SEGMENT-2730 added to `evidence-studio-room-occlude.spec.ts` (level 2, `full`): from the iso and the perspective
presets, before any focus, the room's centre must be the room to the view's pick. In the 2.73 train (`6ceda1edb`) it failed on the
tablet (stage 878 x 473) and the phone, from the perspective preset only, every run: live map 2's room (`z-occl`) is `s` (the south
wall) and the closet (`z-closet`) is `ch3` (a chair) to the pick, with the cut
`[head:wn sill:wn wall:e#0 wall:e#1 wall:lw#0 wall:s#0 wall:s#1 window:wn]`. The iso preset and the desktop passed. The row's branch
had never run this evidence (its note lists every Playwright run NOT_RUN), and no other train row touches `frontend/src/map/` or the
spec: the train ran it first.

## 2. Root cause

The row's acceptance (management/tasks.json, STUDIO-ISO-WALL-SEGMENT-2730): "The overview cutaway judges each wall run by its point
nearest to the camera, so no full-height run stands between the camera and a room; evidence on three viewports."

That holds on the tablet and the phone. What failed is a stronger claim the row's evidence added, the room's centre to the pick:

- **The perspective preset's eye slides down on a stage whose bar takes more of its height.** `scene-frame.perspFit` keeps the
  drawn building inside the stage less its overlays (`sw-plan-3d.syncFrameInsets`: a 12 px margin, 52 px at the top of a stage 480 px
  high or more, the bar's height plus 16 px at the bottom) by moving camera and target together along the screen axes. The tablet's
  bar is 64 px of a 473 px stage (bottom inset 80 px), the desktop's 30 px of 647 (46 px), so at about the same distance (17.98 m
  against 18.13 m) the fit slides the camera 3.30 m down the screen's up axis on the tablet against 2.12 m on the desktop, and the
  eye stands lower: 8.24 m against 9.32 m. The phone's bar is 152 px of a 568 px stage (bottom inset 168 px): its eye stands
  farther and higher (14.06 m) but the slide tilts its line to the room as low as the tablet's. (The browser's poses, section 4;
  `perspFit` in node with the same insets gives the same eyes to 1 mm, and with the desktop's and the tablet's insets the top preset's poses that
  `unit-studio-room-occlude.spec.ts` pins from an earlier run of the floor map.)
- **The room's centre then lies behind the cut stub.** Live map 2's room starts 0.14 m from the south wall's inner face, its centre
  0.86 m from it. The line from the centre to the eye crosses that face **0.727 m** up on the desktop, **0.625 m** on the tablet
  and **0.626 m** on the phone; the cutaway keeps the run (`wall:s#1`, cut) **0.7 m** high. So the desktop passes by 2.7 cm and the
  tablet and the phone fail by 7.5 cm - on a wall run the cutaway did lower, not a full-height one: the browser's pick meets
  `wall:s#1` on its 0.7 m top there (section 4). The closet's centre lies behind chair `ch3` (0.85 m, furniture the cutaway never
  lowers) on the tablet's line, and just clear of it on the desktop's and the phone's.
- **The row's unit test could not see it:** it judged the perspective preset by parallel lines 60 m along `PERSP_DIR` (31 deg up),
  which cross the face 0.74 m up, and its floor has no furniture.
- From the iso preset (orthographic: parallel lines 35.3 deg up on every stage) the centre's line crosses the face 0.87 m up,
  0.17 m over the stub (0.15 m over its 2.5 cm dark cap), and misses the chairs: the centre holds on every stage.

The product therefore meets the acceptance on the three viewports: no part of the structure left at full height stands between the
eye and either room, and a part of each room is in sight and clickable. That is option (b) of the lead's brief: the assertion is
narrowed to what the acceptance says; the product is not changed. Option (a) - moving the perspective eye or cutting lower on small
stages - would change the tablet's and the phone's perspective framing or the cutaway's look, which the row keeps, for a stub the
acceptance allows (the row's own unit test already noted that the points near the south corners may sit behind it).

**A limit found on the way (open question 1):** on a much squatter stage than the three viewports - about 400 px high or less with a
bar of 100 px or more (node sweep of 384 stage sizes: 32 such) - the fit slides the eye so far that the stub hides all five sample
points of live map 2's room in the perspective overview. Still no full-height run; the room is then picked from the 2D or a list,
and the focus's sight cut (STUDIO-ROOM-OCCLUDE) shows it.

## 3. The change

- `frontend/tests/evidence-studio-room-occlude.spec.ts`, level 2, iso and perspective presets, before any focus:
  - each sample point's pick also returns the part it met (`partId`); **no sample point's line may meet a wall run or an opening
    part the cutaway left at full height first** (a part of the structure not in the overview's cut) - the acceptance;
  - **a point of each room must be the room to the pick** (the room is in sight; the phone's overlays apart);
  - **the room's centre must be the room to the pick from the iso preset** (unchanged there); from the perspective preset it is no
    longer required (section 2). The report line now lists every sample point's pick and part and the pose.
  - The checks after the focus are unchanged.
- `frontend/tests/unit-studio-room-occlude.spec.ts`: a new node test, "the perspective overview on the desktop and the tablet": the
  perspective pose as `perspFit` places it on the two measured stages (the insets checked against the measured top poses), the
  tablet's eye lower than the desktop's, no full-height run in front of any sight point of either room, a sight point of each room
  with nothing in front, and the centre's line over the stub on the desktop and under it on the tablet.
- Not changed: `frontend/src` (identical to `3802a3d72`), the desktop, the iso preset, every framing and the cutaway.

## 4. What stands in front of each sample point (the browser, and node)

**The browser** (a diagnostic spec run once against this branch's build, not committed: at level 2, the iso and the perspective
presets, before any focus, each sample point's pick - id, part and where the ray met it; three sizes). The stage, the insets the
view frames in, and the perspective eye:

| stage | insets top / right / bottom / left (px) | perspective eye | perspective target |
|---|---|---|---|
| desktop 1294 x 647 | 52 / 12 / 46 / 12 | 20.115, 9.321, 17.413 | 9.125, -0.021, 6.423 |
| tablet 878 x 473 | 12 / 12 / 80 / 12 | 20.453, 8.235, 17.745 | 9.556, -1.028, 6.847 |
| phone 390 x 568 | 52 / 12 / 168 / 12 | 28.264, 14.055, 25.863 | 9.698, -1.726, 7.298 |

What the pick meets first at the five sample points (the centre first; `*` = a part in the overview cut, at y = the height the ray
met it; the cut is `[head:wn sill:wn wall:e#0 wall:e#1 wall:lw#0 wall:s#0 wall:s#1 window:wn]` on every size and both presets):

| preset, stage | `z-occl` (live map 2's room) | `z-closet` |
|---|---|---|
| iso, every stage | room, room, room, `wall:s#1`* 0.70, `wall:s#1`* 0.70 | room x 5 |
| perspective, desktop | room, room, room, `wall:s#1`* 0.61, `wall:s#1`* 0.61 | room, room, room, `obj:ch3` 0.85, room |
| perspective, tablet | **`wall:s#1`* 0.70**, room, room, `wall:s#1`* 0.52, `wall:s#1`* 0.52 | **`obj:ch3` 0.85**, room, room, `obj:ch3` 0.74, room |
| perspective, phone | **`wall:s#1`* 0.70**, room, room, `wall:s#1`* 0.52, `wall:s#1`* 0.52 | room, room, room, `obj:ch3` 0.79, room |

So nothing at full height stands in front of either room anywhere: every structure hit is the cut run `wall:s#1`, met on its 0.7 m
top or below it. On the tablet and the phone the centre's ray comes down onto that top (the 2.73 train's `s`), and on the tablet the
closet's centre ray meets the chair's top (`ch3`). In the phone's perspective overview every point of live map 2's room also lies
under the phone's pills and buttons, so the spec picks the room from the host there, as it did before this row (STUDIO-ROOM-OCCLUDE
question 3); the view's own pick, which the narrowed check reads, still meets the room at two points.

**Node** (the esbuild bundle of `scene-builder` and `scene-frame` over the evidence floor with its six chairs and two lamps,
`perspFit` with the insets above, each sight point's line to the eye through the cut description): the same eyes to 1 mm and the
same first parts at every point of the desktop and the tablet rows. The centre's line crosses the south wall's inner face 0.727 m
up on the desktop, 0.625 m on the tablet and 0.626 m on the phone. On the old rule (the run judged by its centre, `wall:s#1` kept at
3 m) every point of `z-occl` is behind the full-height `wall:s#1` from the iso direction and both perspective eyes, and every point of
`z-closet` from the perspective eyes: the narrowed assertion fails there (section 5, the old-rule unit).

## 5. Tests

All on this PC in one `run_heavy.sh` job (19.12, 18:07-18:56), Playwright with `--workers=2 --retries=0`, demo mode (a mocked
backend); no server, device or site contact. Branch head `4dc98a114` (the test commit); `frontend/src` identical to `3802a3d72`
(`git diff --name-only 3802a3d72 HEAD -- frontend/src`: 0 files), so one build of this tree served the red and the green runs.

| check | what | result |
|---|---|---|
| **red** - the row's assertion as it is at `3802a3d72` (the spec from a frozen copy of that commit), this build | `evidence-studio-room-occlude.spec.ts -g "(full)"`, tablet + phone | **2 failed of 2** - the 2.73 train's lines: tablet `overview persp z-occl: the room's centre is s`, `overview persp z-closet: ... is ch3`; phone `overview persp z-occl: ... is s` (same cut as the train) |
| diagnostic (not committed) | the picks of section 4, three sizes | 3 passed (prints only) |
| `tsc --noEmit -p tsconfig.json` | the app | exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | the tests | exit 0 |
| eslint, the two changed files | `tests/evidence-studio-room-occlude.spec.ts`, `tests/unit-studio-room-occlude.spec.ts` | 0 errors; both files are outside the lint by its config (`tests/**` is ignored: 2 "File ignored" warnings) - tsc above is their check |
| `node scripts/unused-exports.mjs --enforce` | | OK: no export outside the baseline |
| `scripts/gate/lint_spec_waits.py` (direct) | the two changed files | 0 findings in 2 files |
| node units | `unit-studio-room-occlude`, `unit-plan-3d-frame`, `unit-wall-path`, `unit-room-state`, `unit-plan3d-r28-ui`, `unit-plan3d-real`, `unit-plan3d-level3`, `unit-plan3d-r32-answers`, `unit-plan3d-polish-2430` | **87 passed** (the new perspective test among them) |
| build | `vite build` | exit 0 (2 m 51 s); `dist/` removed after the runs |
| **green** - the narrowed spec, the whole file | `evidence-studio-room-occlude.spec.ts`, desktop + tablet + phone x levels 1-3, `--repeat-each=3` | **27 passed of 27** (20.2 min) |
| page units against the same build | `SW_UNIT_PAGES=1`: `unit-plan-3d-quality`, `unit-plan-3d-view`, `unit-plan-3d-walk`, `unit-plan3d-zoom` | **20 passed** |
| **red on the old rule** - `unit-studio-room-occlude.spec.ts` with `16ea8c3cf`'s `scene-frame.ts` plus the new helper only (the row's section 5, step 1) | node | **3 failed, 9 passed** - the row's two rule-pinned tests ("the orthographic view", "the overview cutaway judges each run ...") and the new perspective test (`desktop z-occl: full height in front`: `wall:s#1`), as expected; the rest pass |

So the narrowed assertion still catches the bug the row fixed (the node unit on the old rule; section 4 for the evidence floor),
and it holds on the three sizes, three times each, on the build that failed the row's centre check.

## 6. NOT_RUN

- The narrowed **evidence** spec against an old-rule build (the row's section 5, step 4): dropped from the job to finish before the
  2.73 gate; the node unit above and section 4's computation show the old rule fails it. Command, from `frontend/` with a build of
  `16ea8c3cf` served on a free port: `SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-studio-room-occlude.spec.ts -g "\(full\)" --workers=2`
  (expected: `overview iso z-occl` and `overview persp z-occl / z-closet` failures on all three sizes).
- `unit-plan-3d-frame.spec.ts` on the old rule (the row's step 1, second file): not run (it passed on this branch, 87 above).
- On the server: the targeted run after the 2.73 gate (the lead):
  `npx playwright test tests/evidence-studio-room-occlude.spec.ts --workers=2` (three projects) and
  `npx playwright test -c playwright.unit.config.ts tests/unit-studio-room-occlude.spec.ts tests/unit-plan-3d-frame.spec.ts`.
- From the row, still open: the live `evidence-plan-studio-4` (live backend) and a GPU run.

## 7. Pixel baselines

None changes: `frontend/src` is not changed, and neither changed spec takes a picture.

## 8. Open questions (recommendation first)

1. On a stage much squatter than the three test viewports (about 400 px high or less with a bar of 100 px or more) the perspective
   overview's eye slides so far down that the cut stub hides live map 2's whole room (no full-height run; section 2). Recommended:
   (a) leave it - the acceptance holds, the room is picked from the 2D or a list and the focus's sight cut shows it; (b) a follow-up
   row: the perspective fit shifts the picture (an off-axis projection) instead of moving the eye, so every stage keeps the preset's
   31 deg lines (changes the perspective framing on every size, the desktop too).
2. Should the evidence still demand the room's centre from the perspective preset on the desktop, where it holds? Recommended: (a)
   no - it holds by 2.7 cm, a coincidence of the desktop bar's height, and the acceptance does not ask for it; (b) keep it on the
   desktop only.
3. Registry: recommended (a) fold this branch into STUDIO-ISO-WALL-SEGMENT-2730 (it completes that row's evidence; one test id);
   (b) a row of its own.

## 9. Registry lines (for the lead; this branch does not edit management/*.json)

- tasks: STUDIO-ISO-WALL-SEGMENT-2730 - evidence: "2026-12-19: the level-2 overview assertion failed on the tablet and the phone from
  the perspective preset in the 2.73 train (RELEASE-2730-TRAIN section 5); narrowed to the acceptance on
  `pilot/STUDIO-ISO-SMALL-SCREENS-2730` (no full-height run in front of a sample point, the room in sight, the centre from iso;
  test-only, frontend/src unchanged) - docs/changes/STUDIO-ISO-SMALL-SCREENS-2730.md". Commit: the branch head in the report.
- test catalog: AT-STUDIO-ISO-WALL-SEGMENT-2730-1 gains `frontend/tests/unit-studio-room-occlude.spec.ts` ("the perspective overview
  on the desktop and the tablet ..."); its evidence entry stays `frontend/tests/evidence-studio-room-occlude.spec.ts` (three sizes).
- No migration, no backend change, no product change.
