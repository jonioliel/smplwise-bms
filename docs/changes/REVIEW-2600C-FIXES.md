# REVIEW-2600C-FIXES - the medium and low findings of the 2.60 review (part c)

Branch `pilot/REVIEW-2600C-FIXES`, cut from `origin/release/2600-all` at `34f43b0fc`. Target version: 2.60.
Source: `private/planning/review_2600c.md` (critical 0, high 0, medium 4, low 8). Fixed here: M1-M4 and L1, L2, L5, L6, L7.
L3, L4 and L8 are follow-ups (section 9).

## 1. M1 - the camera-page trim of one area carried over to the next area (the no-scroll rule)

`frontend/src/screens/area-cam-pages.ts`, `frontend/src/screens/devices-area.ts`

- The slot page's height budget and the trim's progress (the visible page area it was measured from, the scroll height after the last
  shrink, the stop flag) are one state machine now: `CamTrim` (`rebase(base)`, `step(scrollHeight, clientHeight, slotsPx, rowPx)`,
  `reset()`), pure and unit-tested. The rules are unchanged (REVIEW-2600B finding 3: only what the slots can give up, never under one
  full row; a shrink that did not lower the scroll height stops the trim; a new page size starts over).
- `resetAreaState()` (another area in the same `<devices-area>`: the area selector, a crumb, a plan neighbour) calls `camTrim.reset()`:
  `base = 0` (the next update's `rebase` starts over from the whole visible area), the budget back to its first value, `last = 0`,
  `stop = false`. Before, area A's stop flag, last scroll height and shrunk budget survived the move when the viewport did not change,
  so area B's slot page was never trimmed and the area screen scrolled.
- `camAvail` stays the `@state` the render reads; it mirrors `camTrim.avail` after a `rebase`, a `step` or a `reset`.

## 2. M2 - "איך מגדירים?" did nothing when its chunk could not load

`frontend/src/components/chunk-loader.ts` (new), `frontend/src/components/recorder-push-help-lazy.ts` (new),
`recorder-health-panel.ts`, `nvr-push-setup.ts`, `nvr-connection-form.ts`

- `chunkLoader(load, what)`: one memoised loader that SETTLES - `true` when the chunk landed, `false` when it did not - and never
  rejects. A failed load is forgotten, so the next ask tries again. `state()` says where it stands. `reloadPage()` is the failed
  states' action.
- The three hosts share `loadPushHelp()` (instead of three bare `import('./recorder-push-help')` calls with no `.catch`). On `false`
  each host draws `pushHelpFailedPanel()`: a compact error `sw-state-panel` "ההסבר לא נטען" / "רעננו את הדף ונסו שוב" with the action
  "רענן את הדף" (`data-push-help-failed`) - on the health card under its button, in the push target panel, in the events field's
  message slot. No unhandled rejection.

## 3. M3 - the notification detail could render blank (the alarm path)

`frontend/src/components/notify-center.ts`

- Measured first (`vite build` + `scripts/bundle-budget.mjs`, this workstation): the base entry is **669,105 B gzip**; with
  `notify-detail` back in the entry it is **672,548 B gzip** (+3,443 B), over the 670,000 B budget. So the detail stays lazy and gets a
  visible failed state, the review's second option.
- The center tracks the chunk (`detailChunk`: `idle | loading | ok | failed`). It is asked for once when the center opens (in
  `willUpdate`, no longer from `render()`). The detail pane shows a compact loading panel until it lands, the detail once it did, and on
  a failure "לא ניתן להציג את הפרטים" / "רעננו את הדף ונסו שוב" with "רענן את הדף" (`data-detail-chunk-failed`) instead of an empty,
  unupgraded element. A failed chunk is not asked for again while the center stays open (no render loop of failed fetches); the next
  open tries once more. The list, its row actions, the back key and the close key are untouched.

## 4. M4 - the wall toolbar keys were 38 px hit targets

`frontend/src/screens/live-wall.ts`, `frontend/src/components/sw-page.ts`

- At 768 px and up the full-wall key, the kiosk key and the toolbar pager's arrows are drawn 38 px (`--_key`, on a `::before`: the
  key's frame, surface and shadow; the hover fill) inside a hit box of `--_hit = max(var(--sw-touch-desktop), --_key)` - 44 px by
  default, and always `--sw-check-touch` (44 px) under a coarse pointer. The same technique as the small capsules (pill drawn inside a
  44 px select).
- A negative margin of `(--_key - --_hit) / 2` keeps each key's layout footprint at 38 px, so the one-row toolbar and its height do not
  change. Two neighbours' hit boxes still do not meet (the actions' gap is wider than the 2 x 3 px they grow).
- The keyboard ring moved to the drawn key (`:focus-visible::before`, the same `--sw-focus-w` / `--sw-focus` / `--sw-focus-offset`).
- `sw-page`'s row/stack fit measures an action by its margin box (border box + inline margins), which is what the flex row lays out.

## 5. L1 and L2 - sw-page's ResizeObserver

`frontend/src/components/sw-page.ts`

- L1: the observer only schedules `fitActions()` for the next frame (one `requestAnimationFrame`, coalesced; cancelled on unwatch),
  following the `sw-fold-cards.ts` rule. The first fit in `watchActions()` stays synchronous.
- L2: `connectedCallback()` watches the actions again when an already rendered `actions-inline` page is connected again.

## 6. L5 - the camera picker's dialog could be blank

`frontend/src/screens/camera-picker-lazy.ts`, `frontend/src/screens/devices-layout.ts`

`loadCameraPicker` is a `chunkLoader`. When it settles `false` while the layout editor's camera dialog is open, the dialog shows
"בחירת המצלמות לא נטענה" with "רענן את הדף" (`data-layout-camera-pick-failed`) instead of an unupgraded picker, and is not asked again
until the dialog is opened again.

## 7. L6 and L7 - targets and focus

- L6: `.linkbtn` in `recorder-health-panel.ts`, `recorder-push-help.ts` and `nvr-push-setup.ts` ("איך מגדירים?", "הצג" / "הסתר",
  "העתק") gets `min-block-size: var(--sw-check-touch)` (44 px) under `(pointer: coarse)`; the mouse keeps the compact link.
- L7: `sw-field.ts`: under `(forced-colors: active)` the small capsule's drawn pill gets a real outline on `:focus-within`
  (`var(--sw-focus-w) solid Highlight`), since box-shadows are not painted there and the select itself has no outline.

## 8. i18n

English in `i18n/lang/en/i18n/msg/components.ts` ("ההסבר לא נטען", "רעננו את הדף ונסו שוב", "רענן את הדף", "לא ניתן להציג את הפרטים")
and `i18n/lang/en/i18n/msg/devices.ts` ("בחירת המצלמות לא נטענה", "רעננו את הדף ונסו שוב", "רענן את הדף").

## 9. Follow-ups (not fixed here)

- **L3** - header dropdown placement 3 ("after the title") is not counted in the wall's row fit: `fitActions` reserves only
  `--sw-float-reserve` and `--sw-lead-reserve`. With `ui.dd_place = 3` and a full title row, `header-fit` may fall back to the chips'
  own row. Fix: the shell publishes the chips' extent for placement 3 and `fitActions` subtracts it from `roomRow`; a 1440 evidence shot
  with `dd_place=3`. A reasoned risk, not reproduced.
- **L4** - a no-op "שמור" in the phone layout editor stores the generated cameras-first layout as hand-arranged, so
  `camerasFirstView()` turns false for that area and the setting no longer applies there. Fix: do not store a phone record equal to the
  generated layout, or mark a stored layout as generated cameras-first; at least say so in the editor's note.
- **L8** - the desktop wall toolbar always uses the small dropdown size (`DESK_DD_SIZE = 'sm'`, owner decision 09.12) and ignores the
  installation's dropdown-size dial. Fix: mention it in the dial's hint ("מסך הקיר בשולחן העבודה משתמש תמיד בגודל הקטן"), or let `lg`
  win there.

## 10. Tests

- New `frontend/tests/unit-review-2600c-fixes.spec.ts` (node): `CamTrim` (area A stops, the stale path shows the bug, `reset()` lets
  area B trim), `chunkLoader` (settles false, retries, memoises true), and the wiring of M1-M4, L1, L2, L5, L6, L7.
- New `frontend/tests/evidence-review-2600c-fixes.spec.ts` (preview build): the wall keys' hit box >= 44 px around a 38 px drawn key
  at 1440 and on a 1024 touch tablet (coarse pointer), the edge of the hit box hits the key, no overlap, the pager still turns, no
  page scroll; a notification detail whose chunk 404s shows the failed state with "רענן את הדף", the back key still works, no page
  error.
- `frontend/tests/evidence-recorder-push-help-2600.spec.ts`: a help chunk that 404s shows the failed line on the health card, twice,
  with no page error.
- Updated wiring checks: `unit-area-phone-cams-first-2600.spec.ts` (the trim lives in `CamTrim`), `unit-recorder-push-help-2600.spec.ts`
  (the hosts use the shared loader).

Results: see the branch report (commands, exit codes, NOT_RUN).

## Rollback

Revert the branch's commit(s). No backend, wire, setting or migration change.
