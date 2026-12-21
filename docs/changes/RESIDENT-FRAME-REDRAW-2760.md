# RESIDENT-FRAME-REDRAW-2760 - the residents' page: the frame and the tabs draw only what changed

## State and next step

| | |
|---|---|
| Branch | `pilot/RESIDENT-FRAME-REDRAW-2760`, from `origin/pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750` `b18311f36`, with `origin/pilot/TRAIN-2750` `d91ffac59` merged in (`41087d26b`, see "Base") |
| Commits | merge `41087d26b`; tests first `50c82e096` (red on the base); test fixes `738557864` (the mini DOM, case 1); merge fix `04abb2fd9` (tsc of REDRAW's spec); code `57010bdfa`; tests `41ad1351f`, `4c3362132`, `9ba9427d4`, `fbb58dfbb` (after job 2 and its mutations); pictures `765ad5318`; this note `d705aac3d` and the commit that completes it |
| Status | **Built and green on the PC except one check: the page's entry is 323 B over its ceiling** (`unit-resident-2690.spec.ts`; question 1 - the ceiling is the owner's). REVIEW proposed (section "Registry lines") |
| Card | `management/tasks/RESIDENT-FRAME-REDRAW-2760.md` (acceptance `R/AT-RESIDENT-FRAME-REDRAW-2760-1`), dependency `TENANTS-COMMITTEE-MODE-REDRAW-2750` |
| Design | no new screen, no new word, no style change: every screen looks as before (pictures: `docs/design/evidence/RESIDENT-FRAME-REDRAW-2760/`) |
| Next step | the owner's answer to question 1; then the 2.76 train merges it after the 2.75 train (section "Merge points") |

## Base

The card names the head of `pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750` (`b18311f36`) as the base, and asks to build on a later branch
of section 1 of the train document that touches the same files. Row 4 of the 2.75 train, `TENANTS-RESIDENT-LANG-AR-RU-2750`, is in
`origin/pilot/TRAIN-2750` and edits `app.ts`, `dom.ts`, `text.ts` and `store.ts`, so the train head `d91ffac59` was merged in first
(`41087d26b`, no conflict; `git merge-tree` showed none). The base of every measurement below is `41087d26b`.

## The analysis: what drew the whole page again

1. **`app.ts` `render()` builds a new page and puts it in with `root.replaceChildren(screen)`.** The frame (header, the banner, the
   open tab, the bottom bar) is new after every call: every node, every listener.
2. **It is called for everything:** an answer of `me` (`refreshMe`: after the consent switch, "I saw it" on a new phone, a phone
   ended), a language (`setLang`), a tab (`go`), the return of the connection (`back` -> `retry` -> `boot` -> `show('app')`), and every
   `ctx.rerender()` of a tab (an answer of the tab's own reads and writes, its outbox, a timer).
3. **What that broke:**
   * **A press that spans a drawing is lost.** The finger goes down on a bottom-bar button and up on the new one drawn meanwhile; the
     browser sends the click to their common ancestor, not to a button. The same for the banner's "Try again".
   * **The focus is lost** (the focused node leaves the page): the reply box of an inquiry closes the phone's keyboard when the outbox
     or the list answers; a language button, a tab, a settings button lose it on the next answer.
   * **An open confirm step closes.** `dom.ts` `twoStep` kept its second step only in the drawn nodes (`box.replaceChildren(...)`
     inside a closure): sign-out, "End this phone", "Erase my data", "I did not ask for this" closed on any answer.
   * **The messages card reads the feed again on every drawing** (a new `FeedState` per drawing of home): an answer of `me` emptied the
     card to "Loading..." and asked the gate again; a message opened by the resident closed.
   * **The open conversation empties while it is read again** (`loadConversation` set it to `null`): after a reply is sent the reply
     box left the screen and came back as a new node.
   * **Writes from a home card acted on the drawing they were drawn in** (`act(ctx, box, ...)` closed over the card): with a drawing in
     place they would disable the buttons of a card that is no longer on the page.
4. **Committee mode** already draws into its own section (`TENANTS-COMMITTEE-MODE-REDRAW-2750`); the frame moved that section into
   its new `main` on every drawing and committee mode gave the focus back. It is outside this row and keeps working the same way.

## What changed

* **`frontend/src/resident/patch.ts` (new, in the page's entry)** - the keyed in-place patch of `TENANTS-COMMITTEE-MODE-REDRAW-2750`,
  moved here from `committee-patch.ts` so the frame can use it (`committee-patch.ts` is now `export { patch } from './patch'`;
  `committee-mode.ts` is not touched). It makes a drawn tree look like a fresh drawing and touches only what differs; a node that
  stays keeps its identity and takes the listeners of the node it is drawn as now (`dom.ts` `takeListeners`). Children match by
  `data-key` anywhere, else in order by tag. One addition: a text box (`input`, `textarea`) shows the value of the fresh drawing when
  it differs - every text box of the page keeps what is typed in its state on `input`, so a box being typed in is not touched and a box
  emptied by a send is emptied (REDRAW's patch left the typed text, which a drawing in place would keep after a send).
* **`app.ts`** - `render()` patches the app's frame on the page in place (`v === 'app'` and the root holds the frame); every other
  screen (first, code, loading, approval, ...) is drawn anew as before. The frame's `main` carries the open tab's id as `data-key`: a
  tab change draws the new tab anew in its place, the header and the bottom bar stay; a drawing of the same tab patches it. `show()`
  gives the screen's title the focus only when the focus is not already on the page (the banner's "Try again" draws the frame again
  through `show('app')`; the pressed button keeps the focus).
* **`dom.ts` `twoStep`** - the open step is state, not nodes: a map of the steps open now (by `key`, else the action) and the box each
  is open in; a step whose box is on the page is drawn open, so a drawing in place keeps it open, the same nodes and the focus. A press
  acts on the box on the page (the pressed button's parent), not on the drawing it was built in. A new optional `key` names one of
  several steps with the same action: a phone's "End this phone" (`key: d.id`, `section-settings.ts`) and "I did not ask for this"
  (`key: req.id`, `section-privacy.ts`, it can be shown for a copy and an erasure at once).
* **`section-messages.ts` / `section-messages-feed.ts`** - the feed and the card on the page are kept from one drawing of home to the
  next, for the person on the page (`generation` and the device id; `MessagesCtx` gains both as optional fields, `FeedState.ctx` is
  public so the latest drawing's context is used). A change of the feed patches the card on the page; a drawing of home in place reads
  nothing again; home opened again reads the feed again and shows the messages it had meanwhile. Its buttons are built with `h`'s
  `on` (they were raw listeners). The contract lines pinned by `unit-tenants-messages-2690.spec.ts` are unchanged.
* **`section-inquiries.ts`** - the two forms submit through `h`'s `on` (they used `addEventListener`, which a patch does not carry);
  the list's rows carry `data-key` (the inquiry's id, the outbox item's id); reading the open conversation again keeps it on the screen
  (it was emptied first, so the reply box left the page after every send).
* **`section-home.ts`** - a card carries `data-key` (its name), so a card that goes (the new-phone card after "I saw it") never turns
  into the next one; a write from a card acts on the card on the page (`closest('[data-card]')` of the pressed button).
* **`section-payments.ts`** - a charge card carries `data-key` (its id). **`section-settings.ts`** - a phone's row carries `data-key`.
* **`section-committee.ts`** - the waiting placeholder of the committee tab carries `data-key: 'wait'`, so the patch never turns it
  into committee mode's own section (that section must be the node on the page: committee mode draws into it only while it is).
* **Tests** - `tests/unit-resident-frame-redraw-2760.spec.ts`, `tests/evidence-resident-frame-redraw-2760.spec.ts` with
  `playwright.resident-frame-redraw.config.ts`; `tests/helpers/mini-dom.ts` gains `closest()` and `childElementCount`.

## Tests

All runs on the PC through the heavy-job limiter (`run_heavy.sh`), Playwright with one worker. The test server is closed: nothing ran
there (section "NOT_RUN").

**The specs.**

* `tests/unit-resident-frame-redraw-2760.spec.ts` - the real `ResidentApp` and every section (`import '../src/resident/sections'`) on
  the mini DOM, against a gate that holds every request until the spec answers it. Eleven cases:
  1. an answer of `me` (after the consent switch) patches the frame: the header's title and units and every bottom-bar button are the
     nodes drawn before, the settings tab is the same node, the focus stays on the control that had it, nothing changes in the header
     or the bottom bar, the switch shows the new answer; pressed again, the switch asks for the answer of the drawing it is now;
  2. a press on the bottom bar that spans a drawing (down before the answer of `me`, up after it) lands once (one listener);
  3. a press on the banner's "Try again" that spans a drawing (the return of the connection draws the frame) lands once: one request
     for the drawing, one for the press; the pressed button keeps the focus;
  4. a tab change draws only the tab: the header and the bottom bar stay, the new tab is a new node (never made out of the one
     before), the pressed tab keeps the focus and `aria-current`;
  5. a language change (Hebrew to English) keeps the nodes, in the new words; the pressed language button keeps the focus;
  6. the sign-out confirm step stays open, the same node and focused, across an answer of `me`; its press sends one sign-out;
  7. the reply box of an inquiry keeps its node, the focus and the typed text while the outbox, the list and the conversation answer;
     a sent reply empties it; the conversation stays on the screen while it is read again;
  8. the messages card: its own answer changes nothing in the frame; a pressed message opens in place (the same node, focused); an
     answer of `me` reads the feed no more; home opened again reads it again with the messages still shown;
  9. committee mode still draws into the section on the page (a guard: it passes on the base);
  10. a form kept by a drawing in place sends with the drawing it is now: the conversation is open, the gate stops answering, the
      frame is drawn again with the banner (the form and its box are the same nodes); a reply sent then waits in the outbox;
  11. `patch.ts` directly: a node without a key is matched in order (old `p a, span, p b`, new `span, p b`: the `p` after the
      `span` is the node kept).
* `tests/evidence-resident-frame-redraw-2760.spec.ts` (`playwright.resident-frame-redraw.config.ts`) - the BUILT page on an invented
  https origin with the public listener's headers, phone 360 x 640, tablet 1024 x 768, desktop 1440 x 900, Hebrew and English:
  1. a real press (mouse down, the held answer of `me` released and drawn, mouse up) on the bottom bar lands: settings opens, the
     frame's nodes are the ones marked before;
  2. an open sign-out step keeps its node and focus while the answer of `me` lands, and nothing in the frame changes; then the reply
     box keeps its node, focus and text while the held reply and the held read again of the conversation land; a sent reply empties
     the box. Every picture checks no sideways scroll and no CSP refusal.

**Red** (the tests commit `50c82e096` alone, on the base code):

| Run | Result |
|---|---|
| base build (`vite build -c vite.resident.config.ts` at `41087d26b`) | passed; entry 42,700 B gzip (js 39,101 + css 3,599; headroom 308 of 43,008); committee part 8,310 B |
| the row's unit spec, run 1 | stopped by me after 15 minutes on case 1: a failing `toEqual` of two lists of mini-DOM nodes walks the whole page. The node checks became identity checks (`===`, the spec's `same()`); no check changed what it checks |
| the row's unit spec, run 2 | **8 failed of 9**, the committee guard (case 9) passed; case 7 failed at its first press - the mini DOM had no `childElementCount`, so the inquiries list never showed: a harness failure |
| the row's unit spec, run 3 (`738557864`'s mini DOM, the base code) | **8 failed of 9 by assertion**, the guard passed: "the header and the bottom bar are the nodes drawn before" (1, 4, 5), "the press goes down and up on the same button" (2, 3), "the step is open, the same node" (6), "the same box" (7), "the pressed message is the same node" (8) |
| the row's evidence, 3 sizes x 2 languages, on the base build | **12 failed of 12 by assertion**: "the press landed" (6: settings did not open), "the confirm step stays open" (6) |

Case 1's last check (the switch pressed again, for mutation M6) was added in `738557864` after run 3; on the base case 1 fails
before it. Cases 10 and 11 and the new checks of cases 3 and 4 were added after the mutations of job 2 (see "Mutations") and were
not run on the base code: case 11 imports `patch.ts`, which the base does not have; case 10 first checks that the form is the node
drawn before, which the base does not keep. The stop of run 1 ended only that run's own processes (by their process ids).

**Green:**

Job 1 ran on the code of `57010bdfa` before it was committed (the tests at `50c82e096`); job 2 at `57010bdfa`; job 3 at
`d705aac3d` (the final specs, those of `fbb58dfbb`). The bundle of jobs 1 and 2 is byte for byte the same (the same asset names).

| Run | Job 1 | Job 2 | Job 3 |
|---|---|---|---|
| tsc - the residents' page with the specs (the options of `tsconfig.json`, `src/resident`, `tests/helpers` and 8 specs) | failed: TS2322 in `unit-resident-committee-redraw-2750.spec.ts` (`setLang`'s type after the 2.75 train; fixed in `04abb2fd9`) | **passed** | **passed** |
| eslint - the 12 changed source files, the two specs, the mini DOM, the config | **0 errors** (1 warning: the Playwright config is on eslint's ignore list) | - | **passed** (the row's spec, the mini DOM, REDRAW's spec) |
| build (`vite build -c vite.resident.config.ts`) | passed; entry 43,331 B (see the size table) | passed, the same | - |
| unit - every unit spec that imports `src/resident` (12 files, 119 cases; the built bundle measured) | 117 passed, 2 failed: the bundle's size (`unit-resident-2690.spec.ts`, question 1) and case 7 (the mini DOM's missing `childElementCount`, fixed in `738557864`) | 117 passed, 2 failed: the bundle's size, and case 6 (case 1 left its second consent write running and `section-settings.ts` keeps `busy` for the page; fixed in `41ad1351f`) | the row's spec and REDRAW's: **16 passed** (the row's 11, REDRAW's 5) |
| evidence - the row's spec, 360 x 640, 1024 x 768, 1440 x 900, Hebrew and English | **12 passed** | **12 passed** (the pictures are from this run) | - |
| evidence - the residents' page (`playwright.resident.config.ts`: 2690, answers-a, the notice's link) | 57 passed, 3 failed: `evidence-resident-notice-link-2730.spec.ts` presses `lang-en` on the first screen (question 3) | that spec on the BASE build: the same 3 failed, 3 passed | - |
| evidence - committee mode 2740 / committee mode's redraw 2750 | 18 passed / 6 passed | - | - |
| evidence - the inquiries tab (`playwright.resident-inbox.config.ts`) / the languages (`playwright.resident-lang.config.ts`) | 12 passed / 18 passed | - | - |
| `npm run build:addon` (tsc of all of `src`, the operator app, the public pages, the residents' page, the source maps moved to a scratch folder, the build stamp) | - | **passed**; the three add-on folders put back (`git checkout`, the new files removed) | - |

The neighbours' evidence rewrote tracked pictures (`answers-a-2690`, `notice-link-2730`, `resident-2690`, `resident-lang-2750`) and
added untracked ones; they were put back and removed: this branch changes no picture but its own.

**Mutations** (each one alone, made in the source, the row's unit spec run, the file put back with `git checkout`; job 2 with the specs
of `57010bdfa`, job 3 with the final specs). **All 11 are caught by the final specs.**

| Mutation | Where | Job 2 | Job 3 (the final specs) |
|---|---|---|---|
| M1 the frame drawn anew (`render()` never patches) | `app.ts` | caught - 8 failed | caught - 9 failed |
| M2 `main` without the tab's `data-key` | `app.ts` | **survived** -> case 4 checks the new tab is a new node (`4c3362132`) | caught - 1 failed |
| M3 `show()` always focuses the title | `app.ts` | **survived** -> case 3 checks the pressed "Try again" keeps the focus (`4c3362132`) | caught - 1 failed |
| M4 `twoStep` forgets the open step | `dom.ts` | caught - 1 failed | caught - 1 failed |
| M5 a text box keeps a stale value (no value sync) | `patch.ts` | caught - 1 failed | caught - 1 failed |
| M6 a kept node keeps its old listeners (`takeListeners` removed) | `patch.ts` | caught - 1 failed (case 1's last check) | caught - 2 failed |
| M7 the messages card reads the feed on every drawing | `section-messages.ts` | caught - 1 failed | caught - 1 failed |
| M8 the open conversation emptied while read again | `section-inquiries.ts` | caught - 1 failed | caught - 1 failed |
| M9 committee's waiting placeholder without its key | `section-committee.ts` | caught - 1 failed | caught - 1 failed |
| M10 a node without a key matched anywhere, not in order | `patch.ts` | **survived** -> case 11 (`fbb58dfbb`) | caught - 1 failed |
| M11 the reply form's raw `submit` listener (as on the base) | `section-inquiries.ts` | **survived** -> case 10 (`9ba9427d4`) | caught - 1 failed |

**The size of the page** (`unit-resident-2690.spec.ts` measures the built bundle: the entry is what `index.html` loads, gzip):

| | Base `41087d26b` | This branch | Ceiling |
|---|---|---|---|
| Entry js | 39,101 | 39,732 (+631) | |
| Entry css | 3,599 | 3,599 | |
| **Entry** | **42,700** (headroom 308) | **43,331 (over by 323)** | **43,008** |
| Committee mode's part | 8,310 | 7,905 (-405) | 12,288 each, 16,384 together |
| Language packs (ar / ru) | 8,987 / 9,724 | 8,987 / 9,724 | their own (unit-resident-lang-2750) |

**Over by 323 B.** The entry js grew by 631 B: the patch moved into the entry (committee mode's part shrank by 405 B, so a committee
member's phone loads 226 B more in all), plus `twoStep`, the frame, the messages part and the keys. Before the build the row's code was
cut to what the acceptance needs, measured with esbuild on a copy (the stand-in that kept committee mode's section in place, about 60 B,
was left out; the patch, `twoStep` and the messages part were written smaller). The ceiling is not raised here (question 1).

**NOT_RUN** (the test server is closed; none of these ran):

* The branch's entry check on the test server (it starts by itself after the push) and the 2.76 train's full gate there (the full
  `npm run typecheck`, `npm run lint`, every unit, evidence and pixel suite).
* The pixel suites of the residents' page on the test server (`npx playwright test -c playwright.resident.config.ts`,
  `-c playwright.resident-committee.config.ts`); no baseline of this branch changed (the pictures the neighbour runs rewrote were put
  back with `git checkout`, the ones they added were removed).
* On the PC: the full `npm run typecheck` and `npm run lint` (tsc ran on the residents' page with the specs; `build:addon` runs
  `tsc --noEmit` on all of `src`; eslint ran on the changed files), and the operator-app evidence that also opens the residents' page
  (`evidence-tenants-privacy-behalf.spec.ts`, `evidence-tenants-messages-2690.spec.ts`: they need the operator app's preview server).

## Known limits

* **Committee mode is moved, not patched.** The frame's patch keeps the committee tab's `main`; committee mode hands back its kept
  section, which the new drawing takes for a moment and the patch puts back (one move, as on the base: committee mode gives the focus
  back, `focusBack`). A press in flight on a committee button during a frame drawing is as on the base. Committee mode is outside the
  row; keeping the section in place needs a stand-in in `dom.ts` `append` (built and measured: about 60 B of the entry, left out).
* **Matching by order.** Two siblings of the same kind without a key are matched in order; the parts that come and go (home's cards,
  a list's rows, a charge, a phone, the tab itself) have keys. A list that reorders keeps every row's node; a row without a key of a
  part added later would be patched in order (the rule for later rows: give a list's items `data-key`).
* **Writes still disable their buttons only until the next drawing** (home's cards, as before: the drawing shows the state).
* **A drawn text box shows the drawing's value.** Every text box of the page keeps what is typed in its state on `input` (inquiries,
  the paid note, committee mode's boxes); a later box that does not would be emptied by a drawing in place (the rule: keep the typed
  text in the part's state, as these do).
* **The first and code screens** are drawn anew as before (`keepTyped` keeps the typed number across a language change); they are not
  the app's frame.

## Merge points

* **`app.ts`** - the 2.75 rehearsal (`scratch/train2750-rehearsal`, local) changes `render()` and `appFrame()` (`leave()`,
  `newGeneration()`, `heading()`, `drawn`; the body is drawn before the header). This row changes the last line of `render()` (the
  patch or `replaceChildren`), the condition of `show()`'s focus, and `main`'s `data-key` in `appFrame()`. Rule for the merge: keep
  the rehearsal's structure; the frame's last line patches when the frame is on the page; `main` keeps `data-key: current?.id`.
* **`section-committee.ts`** - the rehearsal edits it; this row only adds `'data-key': 'wait'` to the waiting placeholder. Keep it:
  without it the patch turns the placeholder into committee mode's section and committee mode stops drawing (it draws only into the
  node on the page).
* **`committee-patch.ts`** - now a re-export of `patch.ts`. A later row that edits the patch edits `patch.ts`; the rehearsal does not
  touch `committee-patch.ts`.
* **`dom.ts`** - the rehearsal edits comments; this row replaces `twoStep` (one function) and a comment of the relay.
* **Tests** - the rehearsal rebuilt three committee specs' fakes on `tests/helpers/mini-dom.ts` (`fake-document.ts` extends
  `MiniElement`); this row adds `closest()` and `childElementCount` to `MiniElement` (no change of what exists).
  The rehearsal's `bbc59900b` fixes `unit-resident-committee-redraw-2750.spec.ts` for tsc (`setLang`'s type, the photos api's `image`);
  this branch makes the same `setLang` change in that line (`04abb2fd9`), so the two merge cleanly.
* **The entry's size** - see "Tests" and question 1: the rehearsal raised the entry ceiling to 44 KiB locally (its question 6a);
  this row needs a raise too.

## Questions (built as recommended; the owner may change them)

1. **The page's entry is over its ceiling** (43,331 of 43,008 B gzip: 323 B over; on the base `41087d26b` 42,700, headroom 308).
   The patch (about 400 B of the entry) moved out of committee mode's part into the entry, because the frame uses it on every tab;
   committee mode's part shrank by 405 B. The row's own code was cut to what the
   acceptance needs (the stand-ins for committee mode's section were left out; the patch, `twoStep` and the messages part were made
   smaller), and no part of the entry could be cut without changing another row's screen. **Not built: the ceiling is unchanged**, so
   `unit-resident-2690.spec.ts` "a built resident bundle" fails on this branch until the answer.
   a) **Raise the entry's ceiling to 44 KiB (45,056 B)**, with the 2.75 train's own question 6a (the rehearsal raised it the same
      way); about 1.7 KiB stays free after this row. (recommended)
   b) Move the download page (`/d`, about 4 KB of the entry's gzip) into a part of its own, loaded only on `/d` - a row of its own;
      the size test's rule for parts changes (a part is a committee part, a language pack or the download page).
   c) Keep the ceiling and take this row out of 2.76.
2. **Committee mode's section during a frame drawing.** a) **As on the base** - the frame moves the section for a moment and committee
   mode gives the focus back (built; committee mode is outside this row). (recommended) b) Keep it in place with a stand-in
   (`dom.ts` `append`; about 60 B of the entry; with question 1a).
3. **A stale evidence spec on the base.** `tests/evidence-resident-notice-link-2730.spec.ts` presses `[data-action="lang-en"]` on the
   first screen, which shows a language list (a select) since `TENANTS-RESIDENT-LANG-AR-RU-2750`: 3 of 3 fail, on this branch and
   on the base build alike (job 2).
   a) **A small fix row in the 2.75 train** (pick English in the list). (recommended) b) Leave it to the train's gate.

## Registry lines (management/*.json not edited)

`management/tasks.json`, row `RESIDENT-FRAME-REDRAW-2760`:

* `status`: `REVIEW` (built; one check waits for the owner: the entry's ceiling, question 1)
* `branch`: `pilot/RESIDENT-FRAME-REDRAW-2760`, base `41087d26b` (`pilot/TENANTS-COMMITTEE-MODE-REDRAW-2750` `b18311f36` +
  `pilot/TRAIN-2750` `d91ffac59`)
* `evidence` (one line): `2026-12-20: branch pilot/RESIDENT-FRAME-REDRAW-2760 from b18311f36 + TRAIN-2750 d91ffac59 (41087d26b);
  tests 50c82e096 first (red on the base: unit 8 of 9 and evidence 12 of 12 failed by assertion), code 57010bdfa, change note
  docs/changes/RESIDENT-FRAME-REDRAW-2760.md. PC through run_heavy: tsc (the residents' page with the specs) and eslint clean;
  build:addon passed; unit - every spec of the residents' page 117 passed, 2 failed (the entry's size 43,331 of 43,008 B gzip,
  question 1; a spec fix since), the row's spec and REDRAW's 16 passed at the final specs; evidence - the row's 12 passed at 360x640, 1024x768 and
  1440x900 in Hebrew and English, the residents' page 57 passed (3 failed as on the base: notice-link presses lang-en), committee
  mode 18, its redraw 6, the inquiries tab 12, the languages 18 passed; mutations M1-M11 all caught at the final specs (4 survived the first specs, each answered by a new check). Not run: the test server's entry check
  and the full gate (server off), the full typecheck and lint, the pixel suites.`

`management/test_catalog.json`, row `AT-RESIDENT-FRAME-REDRAW-2760-1` (new):

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.76 release gate is the proof)
* `commit`: `57010bdfa` (code; the final specs at `fbb58dfbb`)
* `evidence`: `["docs/changes/RESIDENT-FRAME-REDRAW-2760.md", "docs/design/evidence/RESIDENT-FRAME-REDRAW-2760/"]`
* test files: `frontend/tests/unit-resident-frame-redraw-2760.spec.ts` (with `frontend/tests/helpers/mini-dom.ts`),
  `frontend/tests/evidence-resident-frame-redraw-2760.spec.ts` (config `frontend/playwright.resident-frame-redraw.config.ts`; it
  needs the built page, `npm run build:resident`)
