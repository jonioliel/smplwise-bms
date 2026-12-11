# SETTLE-SHADOW-2630 - settlePage() waits for the animations inside shadow roots too

Row for 2.63. Base: `origin/release/2620-all` (470a427d1). Branch `pilot/SETTLE-SHADOW-2630`, worktree
`C:\cloude\smplwise-settleshadow-2630`. Source: gate 2620r1 triage (`evidence-sharedui-295` read 42-43 px targets during
sw-dialog's entrance; fix 66b9bd851 on `fix/2620r1-ui` for that one spec's `smallTargets()`).

## Finding

`frontend/tests/pixel-settle.ts` `settlePage()` counted running animations with `document.getAnimations()`. That list holds only
the animations of the document's own tree, never one inside a shadow root. sw-dialog's `@starting-style` entrance
(`scale(0.96)` to `scale(1)`) and every Lit component's own transitions live in shadow roots, so a page could count as "settled"
(quiet window passed, nothing counted as animating) while a dialog was still scaling in. A screenshot or a measurement taken
then reads the dialog mid-animation, which is how the 2620r1 failure looked.

## What changed (test helper only, no product change)

- The element walk `settlePage()` already did each frame (for `isUpdatePending` and image loading) now also collects every
  open shadow root on the way. The animation count is `document.getAnimations()` plus each shadow root's own
  `getAnimations()`, nested roots included. The same rule as before: only running animations with a finite iteration count
  count; an endless spinner never holds the page. No extra DOM walk: the roots come from the walk that ran already.
- The same approach as 66b9bd851 (`smallTargets()` in `evidence-sharedui-295.spec.ts`), now in the shared helper, so every
  spec that calls `settlePage()` (100 spec files) gets it. 66b9bd851 stays as it is.
- New `frontend/tests/unit-settle-shadow-2630.spec.ts` (node-only unit config, a `setContent` page, no server): a 1.5 s
  finite animation two shadow roots deep holds `settlePage()` until it has finished (and the premise: the document's own list
  does not see it); an endless animation there does not hold it.

## Tests run (PC, Windows, Node 24.21.0; the PC was shared - CPU at 100 % from other agents during every run)

| Run | Command | Result |
|---|---|---|
| Unit, after | `playwright test -c playwright.unit.config.ts tests/unit-settle-shadow-2630.spec.ts` | 2 passed |
| Unit, fail-before (the base `pixel-settle.ts`, restored after) | same | 1 failed ("nothing is still animating when settlePage returns": expected 0, received 1), 1 passed (the endless-animation test, as it should) |
| Types | `tsc --noEmit -p tsconfig.tests.json` | PASS (exit 0) |
| Lint | `eslint` ignores `tests/` (the `lint` script covers `src/` only, which this branch does not touch) | not applicable |

### Sample of settlePage specs, before and after

Preview build of the base (`vite preview`, port 4864), demo mode, `--project=desktop --project=mobile --workers=2 --retries=0
--ignore-snapshots` (the pixel baselines are linux-only: the screenshot comparisons themselves are NOT_RUN on the PC; every
`settlePage()` call, its timeout and every non-pixel assertion did run). 13 spec files: pixel-dialog-toplayer-2381,
pixel-mfa-screens-2510, pixel-onboarding-2530, pixel-access-status, pixel-physical-confirm-2540,
pixel-settings-cards-accordion-2402, pixel-skin-qa-2403, pixel-incoming-call, pixel-nvr-undo-force-2540,
pixel-wiskey-people-writes, layout-scroll-audit-2480, layout-header-logo-295, evidence-sharedui-295.
"Before" ran first with the base helper, "after" right after it with this branch's helper.

| | Before | After |
|---|---|---|
| Result | 142 passed, 28 skipped (project-bound), 0 failed | 142 passed, 28 skipped, 0 failed |
| Wall time | 1072.8 s | 1038.1 s |
| Sum of test durations | 1880.0 s | 1756.4 s |

Per file (sum of test durations, s): evidence-sharedui-295 616.5 / 634.7; pixel-access-status 257.6 / 217.7;
pixel-onboarding-2530 220.8 / 210.1; pixel-wiskey-people-writes 186.6 / 181.6; layout-scroll-audit-2480 159.8 / 189.5;
pixel-incoming-call 135.7 / 107.9; pixel-dialog-toplayer-2381 79.8 / 32.5; pixel-mfa-screens-2510 75.7 / 72.4;
pixel-nvr-undo-force-2540 72.4 / 53.9; pixel-physical-confirm-2540 63.2 / 45.4; pixel-settings-cards-accordion-2402 11.6 / 9.9;
layout-header-logo-295 0.2 / 0.6; pixel-skin-qa-2403 every test skipped on these projects.

No regression and no measurable slowdown: the differences either way are within the noise of a fully loaded PC (one run each).
The extra cost per frame is one `getAnimations()` call per shadow root that the walk already visits.

`evidence-sharedui-295` rewrites its tracked evidence screenshots (`docs/design/evidence/SHAREDUI-295/after/`) when it runs;
they were restored with `git checkout` and are not part of this branch.

## Not done here

The runner's pixel run (the linux baselines) is the real check that no baseline moved; it belongs to the next gate.
