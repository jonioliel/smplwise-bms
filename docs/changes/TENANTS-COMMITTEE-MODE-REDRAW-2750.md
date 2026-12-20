# TENANTS-COMMITTEE-MODE-REDRAW-2750 - committee mode: a gate answer draws only what changed

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750`, from `origin/pilot/TRAIN-2750` `4638984da` (the 2.74 train `c96831794` with the 2.75 registry rows) |
| Commits | tests first `e9a8759ef` (red on the base), a tsc fix of the tests `32ac7b092`, code `f4c8785e2`, this note (the commit that adds it) |
| Status | **Built; the row's checks ran on the PC through the heavy-job limiter** (section "Tests"). REVIEW proposed (section "Registry lines") |
| Origin | registered from the TENANTS-COMMITTEE-MODE-2740 links-fix report: "in committee mode every gate answer redraws the whole page, and presses get lost" |
| Design | no new screen, no new word, no style change; the look of every committee screen is the same (pictures: `docs/design/evidence/TENANTS-COMMITTEE-MODE-REDRAW-2750/`) |
| Next step | the 2.75 train merges it; three 2.75 branches edit `committee-mode.ts` too (section "Merge points") |

## The analysis: what drew the whole page again, and why

1. **The frame draws everything.** `app.ts` `render()` builds a new frame - header, banner, the open section, the bottom bar - and
   puts it in with `root.replaceChildren(...)`. Every node of the page is new after every call.
2. **A section's `ctx.rerender` is that call.** `sectionCtx()` hands every section `rerender: () => this.render()`.
3. **Committee mode called it for every gate answer.** `committee-mode.ts` called `ctx.rerender()` when a screen's read answered
   (`load`), when a write started and when it answered (`write`), after the read again of `me` (`lost`), for every notice, for every
   press that changes the screen (a message opened, a confirm step), and on every move between screens (`go`).
4. **What that broke:**
   * **A press that spans an answer is lost.** A press goes down on one button and up on the button that is there then. When an answer
     lands between the two, the button under the finger is a new node; the browser sends the click to the nearest common ancestor,
     not to a button, and nothing happens. Seen on the message screen: its "messages left today" line is read after the screen opens.
   * **The focus is lost.** The focused node leaves the document and the focus goes to the page's body: on a phone the keyboard
     closes, and the next letters typed go nowhere (the message title, the answer to an inquiry, the payment reference).
   * **An open confirm step closes.** "Close the inquiry" and "Send back to unpaid" kept their second step only in the drawn nodes
     (`box.replaceChildren(...)` inside a closure); any drawing - an answer, opening a message - drew the first step again.
   * **A refused write empties the screen.** A 409 `inquiry_moved` / `row_moved` threw the screen's answer away (`cache = null`): the
     screen showed "Loading..." until the read again answered, and nothing could be pressed meanwhile.
5. **There is no poll and no push in committee mode on this base** (`main.ts`: no service worker and no push in this phase). The gate
   answers are the screen's read when it opens, a write's answer, the read again after a 409, and `me`. The 2.75 parts in other
   branches add answers that land at any moment and call `ctx.rerender()` inside committee mode: the schedules part polls every 4 s
   while a request is carried out (`TENANTS-COMMITTEE-SCHEDULES-UI-2750`, `committee-schedules.ts`), the photos part draws a picture
   when its bytes arrive (`TENANTS-COMMITTEE-PHOTOS-PHONE-2750`). With this row, that call patches the committee section in place.

## What changed

* **`frontend/src/resident/dom.ts`** - `h` gives an element's listeners to one relay per event type that stays with the element (a
  `WeakMap`); `takeListeners(old, next)` hands an element the listeners of the element it is drawn as now. Every other screen of the
  page behaves as before: the same handler runs for the same event; nothing else in `dom.ts` changed.
* **`frontend/src/resident/committee-patch.ts`** (new; imported by `committee-mode.ts` only, so it is inside the committee part and
  never in the page's entry) - `patch(old, next)` makes a drawn tree look like a fresh drawing of the same screen and touches only what
  differs: an attribute, a text, a child that came or went. Children are matched by `data-key` (a list's items by their id, a
  screen's parts by name), else in order by kind. A node that stays keeps its identity - the focus, the press under the finger, the
  caret and the value typed into a text box - and takes the new drawing's listeners, so a press runs the current handler, once.
* **`frontend/src/resident/committee-mode.ts`**
  * **One section, kept.** `renderCommittee` draws into a section it keeps from one drawing to the next (`host`; a new person or a
    new sign-in gets a new one). `paint()` hands the screens a context whose `rerender` patches that section - never the page's frame.
    The same screen (the same view key; turning the page of one conversation is the same screen) is patched; another screen is drawn
    anew, and its title takes the focus as before. A section that is not on the page (another tab is open) is not drawn; the tab shows
    the state as it is the next time it is drawn.
  * **The frame's own drawings** (an answer of `me`, the language) still draw the page; committee mode then patches the same section
    (an identical state touches nothing in it), and the focus goes back to the control that had it when the frame moved the section.
  * **`data-key`** on the parts of every screen (`bar`, `notice`, `meta`, `msgs`, `pager`, `acts`, `list`, `wait`, `lead`,
    `recent`, `handled`, `empty`), on every list row (the item's id; a home row by its action) and on every message (its id).
  * **The confirm steps are state** (`confirming`: `close` or `reset`): an answer or a frame drawing that lands while one is open
    leaves it open. It closes when its own action starts (as before), on "Cancel", and when the screen changes.
  * **A read again in place**: after a 409 `inquiry_moved` / `row_moved` the screen keeps the answer it shows (with the notice "It
    changed meanwhile. The data was reloaded.") until the gate answers again; the new answer then patches only what changed, and a
    press uses the new answer (its revision).
  * `go()` finds the new title inside the section (the same element as before).
* **Unchanged:** every word (no catalogue change), the style (no CSS change), the routes and their bodies, nothing kept offline, the
  part's two doors to the gate (`load`, `write`), every screen's fit at 360 x 640.

### Behaviour a reviewer should know

1. After a refused write with a stale revision, the screen keeps its data and shows the notice while it is read again (before:
   "Loading...").
2. Pressing "Close the inquiry" keeps the focus on that button, which is now "Yes, close it" (before: the focus fell to the page's body);
   "Send back to unpaid" moves the focus to "Yes, send it back" (as before).
3. After "Cancel" on sending a report back, a refusal of the reference shown before the step is shown again (before: it stayed hidden
   until the next drawing).
4. A message pressed to open alone is the same node, and keeps the focus.

## Tests

All runs on the PC through the heavy-job limiter (`run_heavy.sh`), Playwright `--workers=1` or `--workers=2`. The PC was heavily
loaded (every other job of the 2.75 train beside it): the residents' unit run took 1.8 hours.

**New tests** (in `e9a8759ef`, alone, before any code):

* `frontend/tests/unit-resident-committee-redraw-2750.spec.ts` - 5 tests on a small DOM of their own
  (`frontend/tests/helpers/mini-dom.ts`: node identity, focus, listeners, a change log; no new package). The frame is drawn like
  `app.ts` draws it (a new header, main and bottom bar each time), and the gate holds every request until the spec answers it:
  1. an identical answer touches nothing - after a refused close (409) the conversation stays on the screen, the confirm step opened
     again keeps its focus while the read again lands, nothing inside the section changes, the frame is not drawn, and the next press
     sends the new revision;
  2. an answer that changes one item updates only that item - closing changes the state line and the actions; the messages and the
     bar are the same nodes, untouched;
  3. a press that lands between two answers is applied once - a press on "Preview" goes down before the "messages left" answer and
     comes up after it: one preview request; a message pressed while the frame draws twice opens once; every button has one listener;
  4. the focus and the typed text stay in the title while an answer lands and while the frame draws again;
  5. the open "Send back to unpaid" step stays open with its focus when the frame draws again, and its press sends the new revision.
* `frontend/tests/evidence-resident-committee-redraw-2750.spec.ts` (config `frontend/playwright.resident-committee-redraw.config.ts`,
  projects `phone-360` 360 x 640, `tablet` 1024 x 768, `desktop` 1440 x 900) - the built page on a fake gate that can hold an answer
  back; a `MutationObserver` counts the changes:
  1. a read again lands while the confirm step is open: the step, its focus and the marked message nodes stay; 0 changes on the page;
  2. an answer lands while the member types and while a press is down: the focus and the text stay; the press lands once (one preview
     request; "It will reach 41 people in 24 flats").

**Red** (the tests commit exported alone, on the base code; job 1):

| Run | Result |
|---|---|
| base build (`vite build -c vite.resident.config.ts`) | passed; entry 38,000 B gzip + style 3,323 B; committee part 7,492 B |
| the row's unit spec | **5 failed of 5** (by assertion: "the same text box", "still asking", ...) |
| the row's evidence, 3 sizes | **6 failed of 6** ("Loading..." instead of the notice; the focus on the page's body) |

**Green** (job 1 at `e9a8759ef` + the code; job 2 at `f4c8785e2`, the final code):

| Run | Job 1 (the code before the focus fix-up) | Job 2 at `f4c8785e2` (the final code) |
|---|---|---|
| tsc - the residents' page with the row's specs (the options of `tsconfig.tests.json`, these files only) | failed: TS2367 in the mini DOM (fixed in `32ac7b092`) | **passed** |
| eslint - `committee-mode.ts`, `committee-patch.ts`, `dom.ts` | passed | **passed** |
| build (`vite build -c vite.resident.config.ts`) | passed; entry 38,120 B gzip, committee part 8,287 B | **passed; entry 38,120 B gzip (+120 B against the base; headroom 4,888 of 43,008), style 3,323 B; committee part 8,311 B (+819 B; ceiling 12,288)** |
| unit - the row's spec | 4 passed, 1 failed (test 5: fixed in the code commit, see below) | **5 passed of 5** |
| unit - every residents' page unit spec (`tests/unit-resident*`, the built bundle measured) | 60 passed, 2 failed: the row's test 5, and the bundle graph test of `unit-resident-2690.spec.ts` (esbuild; its 30 s time-out ran out on the loaded PC, the run took 1.8 hours) | committee mode 2740 and the residents' page 2690 (the bundle tests included), time-out 120 s: **42 passed** |
| evidence - the row's spec, 360 x 640, 1024 x 768, 1440 x 900 | 6 passed | **6 passed** (the pictures are from this run) |
| evidence - committee mode 2740 (`playwright.resident-committee.config.ts`) | 18 passed | not run again |
| evidence - the residents' page (`playwright.resident.config.ts`: 2690, answers-a, the notice's link) | 60 passed | not run again |
| evidence - the inquiries tab (`playwright.resident-inbox.config.ts`) | 12 passed | not run again |

The fix-up between the two jobs touches only where `paint()` gives the focus back (`refocus`, `focusBack`); the neighbours' evidence
ran on the code before it. The page specs rewrite tracked pictures of `resident-2690`; they were put back (`git checkout`) and the
pictures those runs added were removed, so this branch changes no picture but its own.

**Mutations** (the row's unit spec; each one made in the source, run, put back; the source clean after them):

| # | Mutation | Result |
|---|---|---|
| M1 | the same screen drawn anew on every answer (no patch) | killed - 5 failed of 5; on the built page (evidence, phone-360) 2 failed of 2 |
| M2 | no focus back after the frame moved the section | killed - 2 failed |
| M3 | a patch adds another relay to a node that has one (a press runs twice) | killed - 2 failed |
| M4 | the confirm step closes on every answer and every frame drawing | killed - 2 failed |
| M5 | the read again after a 409 empties the screen | killed - 1 failed |
| M6 | a patched node keeps the listener of an older drawing | killed - 3 failed |
| M7 | no keys: children matched by order only | killed - 1 failed |
| M8 | the first drawing decides where the focus goes back | killed - 1 failed (test 5; job 2) |

M1-M7 ran in job 1 on the final code; M2 ran again in job 2 (2 failed) (the focus fix-up below was made before the mutation step).

**Fixed on the way** (at most 2 repair attempts; one used):

* `32ac7b092` - tsc: the mini DOM compared the focused element with a child of a wider type (TS2367); a test-file fix, no change of
  what the tests check.
* In the code commit: job 1's unit run failed test 5 - a drawing queued its own "focus back" for the control it saw; when two drawings
  came in one turn (a press drew, then the frame drew), the older one gave the focus back to the screen's title and the confirm step
  lost it. Now one "focus back" is queued and the latest drawing decides the control (`refocus`). M8 puts the old behaviour back.

**NOT_RUN** (the test server is closed; none of these ran):

* The 2.75 train's full gate on the test server (it also runs the full `npm run typecheck`, `npm run lint`, every unit spec and every
  evidence and pixel suite).
* The pixel suites of the residents' page on the test server: `npx playwright test -c playwright.resident.config.ts` and
  `npx playwright test -c playwright.resident-committee.config.ts` there (on the PC they ran green, job 1).
* The branch's entry check on the test server (it starts by itself after the push).
* The full frontend `npm run typecheck` and `npm run lint` (on the PC: tsc on the residents' page with the row's specs, and eslint on
  the three changed files).

## Known limits

* **The frame itself.** `app.ts` still draws the whole page on its own events: an answer of `me` (the approval check, a closed seat), a
  language, a sign-out, a tab change, and every answer of the OTHER tabs. Committee mode keeps its section's nodes then and puts the
  focus back; a press in flight on the header or the bottom bar during such a drawing would still be lost. The other tabs are not this
  row (question 2).
* **Matching by order.** Two siblings of the same kind without a key are matched in order; every part that comes and goes has a key.
* **A pressed button that becomes disabled during a write** may lose the focus to the browser's focus fix-up (as before).
* **No re-read of its own.** Committee mode still reads a screen when it opens and after a refused write, and nothing more (question 1).

## Merge points

* **`committee-mode.ts`** is edited by `TENANTS-COMMITTEE-PHOTOS-PHONE-2750`, `TENANTS-COMMITTEE-BUILDING-PICKER-2750` and
  `TENANTS-COMMITTEE-SCHEDULES-UI-2750`. Expected textual conflicts: `closer`, `decisionView`, `conversationView`, `renderCommittee`.
  The rule for the train: keep `paint()` and the kept section; a new list gets `data-key` on its items; a new confirm step is state,
  not nodes; every element of those parts is built with `dom.ts` `h`, so it takes its listeners in a patch by itself. Their
  `ctx.rerender()` calls (the schedules poll, a photo that arrives) then patch the committee section.
* **`dom.ts`**: those branches and `TENANTS-RESIDENT-LANG-AR-RU-2750` change a comment or add an icon; `h` itself is changed only here.
* **The entry's size**: `dom.ts` is in the page's entry (numbers in section "Tests"); `TENANTS-RESIDENT-LANG-AR-RU-2750` reported the
  entry close to its 42 KiB cap, so the train measures the entry once both are in.

## Questions (built as recommended; the owner may change them)

1. **Should committee mode read the open screen again by itself?** Built: **a) not in this row** - the drawing is ready for it (a poll
   or a push that lands patches only what changed), and how often the phone asks is a decision of its own (the gate's load, the
   battery). b) Read again when the phone comes back to the app. c) Read again every 30 seconds while a committee screen is open.
2. **The rest of the residents' page.** Built: **a) a row of its own** for the frame and the other tabs (the same patch at the frame:
   header, bottom bar and every tab), proposed `RESIDENT-FRAME-REDRAW-2760`. b) Leave the other tabs as they are.

## Registry lines (management/*.json not edited)

`management/tasks.json`, row `TENANTS-COMMITTEE-MODE-REDRAW-2750`:

* `status`: `REVIEW`
* `branch`: `pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750`, base `4638984da`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750 from 4638984da; tests e9a8759ef first (red on
  the base: unit 5 of 5 and evidence 6 of 6 failed), test fix 32ac7b092 (tsc), code f4c8785e2, change note docs/changes/TENANTS-COMMITTEE-MODE-REDRAW-2750.md. PC through run_heavy:
  tsc (the residents' page with the row's specs) and eslint (the 3 changed files) clean; build passed - entry 38,120 B gzip (+120,
  headroom 4,888 of 43,008), committee part 8,311 B (ceiling 12,288); unit - the row's 5 passed, committee mode 2740 and the residents'
  page 2690 42 passed; evidence - the row's 6 passed at 360x640, 1024x768 and 1440x900 (--workers=2); before the last focus fix-up the
  committee mode 2740 evidence 18, the residents' page 60 and the inquiries tab 12 passed. Mutations M1-M8 all caught (M1 also on the
  built page). Not run: the test server's entry check and the full gate (server off), the full typecheck and lint.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-MODE-REDRAW-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.75 release gate is the proof)
* `commit`: `f4c8785e2`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-MODE-REDRAW-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-MODE-REDRAW-2750/"]`
* test files: `frontend/tests/unit-resident-committee-redraw-2750.spec.ts` (with `frontend/tests/helpers/mini-dom.ts`),
  `frontend/tests/evidence-resident-committee-redraw-2750.spec.ts` (config `frontend/playwright.resident-committee-redraw.config.ts`;
  like the 2740 evidence it needs the built page, `npm run build:resident`)
