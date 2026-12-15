# TEXTS-FLAKES-2660 - counted texts, Latin ligatures in the PDFs, and tests that failed once

## State and next step (15.12)

**Stands:** the branch is merged with `origin/main` (v2.64.1, `a7d31bcfc`) and every check that was open on 14.12 has run on the runner, in a
fresh worktree of the pushed head `4a6a217ed` (see "Checks on 15.12"). The runs found four more things, fixed after it: the storage time left of
the Frigate health (`d30a513f4`), the six `security-alarm` baselines (`ecaf09b60`), a stale backend expectation (`78e46b060`) and the recording
proof lines of the health report (`f739d33f7`); the checks of those commits are listed separately. Ready for the train of the version after the
WisKey package; the release gate and the branch entry check did not run (they take the tests lock).

**At the merge with REPORTS-ACCESS-2660:** both rows raise the i18n keep ratchet (`docs/i18n/EN_RATCHET.json` `keptTotal`): this row
876 -> 949, REPORTS-ACCESS 876 -> 877. The file conflicts; the combined number is **950**, counted on 15.12 (a merge of both branch heads on the
runner, `node scripts/i18n_missing_keys.mjs --json` -> `keptLiterals` 950; the sources merged without a conflict).

**Next step:** none inside this row. Later work, not started (failed once in the 2.64.1 gate, passed alone): `evidence-media-screens:490`,
`layout-dd-first-paint:108` (tickets, placement 3), `evidence-local-user-create-2438:204`,
`test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four`. Specs that are red on v2.64.1 itself are listed under
"Red on the base too"; they are not this row's.

---

Branch `pilot/TEXTS-FLAKES-2660` from `origin/release/2641-all` at `7f07ba70e`, merged with `origin/main` (v2.64.1) on 15.12, for the version
after the WisKey package. Not merged to main. Four independent parts. No device, no site, no installation was touched; every test uses fakes or
a mocked contract.

## 1. A counted text reads right for one, and for two in Hebrew

**What was wrong.** The catalogues write one text per count (`{n} אירועים פעילים`, `{n} active incidents`) and `fill` put the number in, so one
read "1 אירועים פעילים" / "1 active incidents", "(1 gaps)". The same in the server's texts (notifications, errors, PDF and CSV labels).

**The rule.** The shared fillers write the words right after a count of one in the form of one, and a count of two where Hebrew has a dual:

| text | 1 | 2 |
|---|---|---|
| `{n} אירועים פעילים` | אירוע אחד פעיל | 2 אירועים פעילים |
| `ב־{n} קומות` | בקומה אחת | ב־2 קומות |
| `כל {n} ימים` | כל יום | כל יומיים |
| `{n} devices are off` | 1 device is off | 2 devices are off |

Only words of the lists change, and only right after a placeholder whose value is 1 (or 2). Every other text is filled as before. A number after
a name ("עמדה 1", "floor 1") is not a count.

- `frontend/src/i18n/count-words.ts`: the one home of the words. `count-form.ts`: the rules. `core.ts` `fill` calls them; `counted(n, words)` is
  for words that come from a table, `count-html.ts` for a count whose number has a markup of its own.
- A number with a direction mark (`ltrNum`, about 140 call sites on the device and building screens) is counted too.
- `smplwise_vms/backend/smplwise/count_form.py`: the server's twin, called by `i18n.fill`. `fmt(...)` for label tables that used `str.format`,
  `counted(n, words)` for f-strings. Its words are `count_words.json`, written from the frontend list by `node scripts/count_forms_check.mjs --sync`.
- `contracts/count_forms_cases.json`: the cases both sides must answer alike.
- `frontend/src/format/count-one.ts`: a few words only, for the board screen and the public pages. Their bundles may not import the app.
- The name of the tickets module is configurable, so its singular is taken from the name in use (`nav-labels.ts`).
- About 50 sentences were reworded (both languages and their call sites) because a later half kept a plural verb or pronoun: "{n} מצלמות של
  המקליט יקבלו פקודת אתחול" is now "פקודת אתחול תישלח ל־{n} מצלמות של המקליט".

**The check that stops new ones.** `scripts/count_forms_check.mjs` fills every catalogue text in both languages with 1 in each placeholder; a
plural that still stands after the 1 is a finding. It also reads the sources for a count written beside a translated plural or beside a word from a
table (`${list.length} ${t('devices')}`). Two tests run it:
`unit-count-forms-2660.spec.ts` (frontend) and `test_count_forms_2660.py` (catalogue, error texts, the label tables and f-strings of every module).
An exception needs a reason in the allow list.

**The i18n ratchet.** `keptTotal` goes from 876 to 949 (`--ratchet --allow-raise`): the Hebrew word lists, endings and prefixes are data the rules
compare with, marked `i18n-keep` with their reason. No other count rose. It is still 949 after the merge with v2.64.1 (counted on 15.12).
REPORTS-ACCESS-2660 raises the same count by one; together they are 950 (see "State and next step").

**Left as it is.** "1 מתוך 5 אושרו" / "1 of 5 were approved": the verb follows the five (owner decision, kept).

**The merge with v2.64.1 (15.12).** Two conflicts, both in the reports: `building_report.py` (the recording line of the summary and the plain
text) and `recording_certificate_engine.py` (the day numbers of a camera). The new code of 2.64.1 is kept and its counted lines are filled with
`fmt` like the rest of the label tables: `recording_text`, `recording_notes`, the weaker-day numbers, and in the certificate the events and
filling notes and the weaker line ("בלילה אחד לא נבדקו חורים בתוך היום", "On 1 night ..."). The new English text "On {n} camera-days gaps within
the day were not checked" was the one finding of `count_forms_check.mjs` after the merge: `camera-day` joins the English list
(`count_words.json` synced).

**Found on 15.12 by the runner results and a search of the specs.**

- Eight spec expectations still had the plural after a 1 that the product now writes for one: the floor lights chip ("1 דולקת מתוך 2"), the
  switches panel ("3 מתגים · 1 פעיל"), the self-heal summary, the door-blocks summary, the generator widget, the camera batch search
  ("תוצאה אחת"), the zone bulk note of the plan editor ("1 מתוך אזור אחד לא עודכן") and the DXF render note ("משכבה אחת"); and
  `evidence-insights` (new in 2.64.1): "מצלמה אחת". The product was right; the specs were not.
- The guard knows a count beside a word from a table only by the count's name (`count`, `length`, `total`, `active`, `unavailable`). The Frigate
  summary (`api/frigate.ts`: enabled / disabled / live cameras, retention days, the storage time left) and the reconnects of the recorder health
  card wrote "1 כבויות", "1 חיבורים מחדש", "1 שעות", "2 ימים"; they now use `counted()`: "1 כבויה", "חיבור אחד מחדש בשעה האחרונה",
  "יום אחד" / "יומיים", "שעה אחת" / "שעתיים".
- The backend files that touch the changed modules (168, on the runner) found three stale expectations and one wrong form. Two tests built
  their expected texts with `.format` or looked for a "1": `test_insight215_slice3` (the generator line reads "הפעלה אחת · 2.5 שעות עבודה")
  and `test_recording_proof_review_2641` (2.64.1; "...: מצלמה אחת." / "1 camera."); both now expect the counted form. The third showed a real
  fault: the recording proof lines of the health report (2.64.1) have no noun, "{n} נבדקו חלקית", "{n} עוד לא הגיעו ליעד", and with no noun
  the rule takes the masculine, "1 נבדק חלקית", for cameras. The lines now name them: "מצלמה אחת נבדקה חלקית", "12 מצלמות עוד לא הגיעו
  ליעד", "1 camera partly checked".
- **Not changed here (open question to the lead):** the same default reaches other server texts that count with no noun. A read-only scan of
  every Hebrew server text filled with 1 found 17 such places; most read right (events, alerts, approvals), but four have a feminine subject and
  now read the masculine: the tickets line of the monthly report ("1 נפתח · 1 נסגר · 3 פתוחות"), the self-heal line of the health report
  ("1 חזר", "1 לא חזר אחרי אתחול", for cameras) and the event pictures line ("1 נוצר", "1 נכשל"). Before this row they read "1 נפתחו". The
  frontend catalogue was not scanned this way. The recommendation is to write the noun into such texts, as done for the recording proof.
- **Not changed here (open question to the lead):** a search of `${number} ${word}` in `src` found more places the guard cannot see: the chip
  "{n} סוגי פעולה פעילים" of the Frigate control settings, the tip "{n} חדש" of the review layers, the chart tips of the WisKey operations card
  (`<b>{n}</b> {granted}`), and four local `plural(n, one, many)` helpers (home, multimedia groups, plan studio panel) that know one but not the
  Hebrew dual. The recommendation is a follow-up row that teaches the guard this form and moves these to `counted()`.
- The zone counts line of the alarm screen reads "6 חיישנים · 1 פתוח · 1 עקוף". With it the dark desktop pixel baseline of `security-alarm` went
  over its tolerance (2,602 of 2,592 pixels): that baseline also still had the larger toggle thumb (22 px against 18 px drawn today), which v2.64.1
  passes just under the limit. The six `security-alarm` baselines are re-taken on the runner.

## 2. "Lfit" for "Lift" inside Hebrew PDF lines

**Cause (proven).** The fallback engine (fpdf2 with HarfBuzz) was told `script="hebr"` for every run. HarfBuzz then turns a left-to-right Latin
run into the script's own direction, joins the ligature there, and turns the glyphs back: L, fi, t. The same for fl, ff, ffi, ffl.

**Fix.** `services/pdf_shaping.py` holds the one setting all six engines use (monthly report, bill, recording proof, site handover, temperature,
viewing report): shaping on, right to left, Hebrew as the language, and no forced script, so each run is shaped in its own. Arabic names on a Hebrew
page are now joined too; the forced script kept their letters apart.

## 3. Tests that failed once and passed alone

### 3.1 `layout-alarm-procedure-worst-2660.spec.ts:134`

**Cause (proven).** Below 1200 px the checklist stands behind its tab. The panel measured it there, found no size, and marked it settled
(`data-measuring="false"`). After the tab opened the test read that mark before the real measure, which came with the next frame; under load the
frame came late and was counted as "a measure that triggers another". The new test "a checklist shown for the first time is not settled before it was
measured" reads the mark before any frame and fails on the old build (3 of 3 runs).

**What an operator saw.** Every painted frame was recorded on the released code. The closed tab itself is never seen, and with the fonts in, the
first painted frame was right. With a font still on its way it was not: 8 rows, the last ones cut, the pager at "1-8/8", and then a jump to the
right page (16-120 ms with the fonts at hand, about 830 ms when the fonts were delayed by 700 ms). The lead asked for both to be fixed here.

**Fix (`incidents/procedure-panel.ts`).**

- A list that is not laid out stays "measuring" until it is shown and measured.
- Until the first page is measured, the list and the pager keep their place but are not shown. They wait for the fonts of their own texts, at most
  250 ms. After that the page is measured and shown with the fallback font, and measured again when the fonts are in. A font that never comes
  does not leave the panel empty.
- A list squeezed to no height steps the density down like any other list without room for one row. It used to count as "everything fits".

### 3.2 `evidence-header-order-2620.spec.ts:432`

**Cause (proven).** The header waits for web fonts before it decides that the title does not fit beside the chips. It asked `document.fonts.status`,
which is "loading" also while a font that only other texts need is fetched. The wrapped title then stayed for 2-4 frames and moved.

**Fix.** `design/fonts-in.ts` `textFontsIn(elements)` asks only for the fonts these texts need. The header and the checklist use it.

### 3.3 `evidence-fix-video-2570.spec.ts:173`

It failed once here on the runner and once in the 2.64.1 gate. **Cause (proven by repeats).** The schedules screen shows "הושבתו 1" when the
answer comes and reads the list again after it (`bulk()` in `devices-schedules.ts`). The test read the card once, right after the note. It now
waits until the card shows the new state. The test as it was: 3 of 40 failed (8 workers, 14.12); with the wait: 40 of 40 (14.12) and 40 of 40
on the merged build (4 workers, 15.12).

No retry, no skip and no longer timeout was added.

## 4. One-step answers in the evidence specs

`route.fetch()` followed by `route.fulfill()` can outlive its page: the test ends between the two, and the next one fails. The nine specs listed in
`REPORTS-FLAKES-2641.md` and a tenth with the same form (`evidence-plan-studio-4`) use the one-step form: `route.continue({ url })` where only the
target changes, or the answer read once beforehand where the body changes (`tests/helpers/one-step-route.ts`). `unit-one-step-route-2660.spec.ts`
keeps the two-step form out of the tests.

## Checks on 15.12 (merged with v2.64.1)

On the runner, in a fresh worktree of the pushed head (`~/work/TEXTS-FLAKES-2660`) and one of `origin/main` for the base, each with its own build;
everything through `slotb.sh`. Results in `~/work/tf2660b-out/`.

**The reds of 14.12 and why.**

| red on 14.12 | cause | now |
|---|---|---|
| unit config: `unit-nav-labels-2436:62` (1 failed, 6656 passed) | the runner copy, not the code: the sources were copied over `7f07ba70e`, and an early `tickets/naming.ts` (it imported `count-form`) stayed there after the call moved to `nav-labels.ts` and the file went back to the base | fresh git worktree: 6661 passed, 34 skipped, 0 failed |
| backend job: exit 4, nothing ran | `-n 3` given, but the runner venv has no pytest-xdist | three plain shards: see below |
| `evidence-devices:1132`, `evidence-devices-tiles:84` | the spec still wanted "1 דולקות", "1 פעילים" (this row writes the form of one) | corrected; both pass |
| `evidence-remote-video`: nothing of it was tested | the control address of the setup fake was the LAN address; the fake listens on 127.0.0.1 only | 24 passed, 16 skipped; 2 red, red on the base too |
| `evidence-devices:1402`, `evidence-editor-move:739`, `evidence-devices-tiles:452` and `:513` (x3), `evidence-remote-video:430` (x2) | red on v2.64.1 itself, the same tests and lines (see "Red on the base too") | not this row's |
| pixel: `security-alarm` ready dark desktop | this row's zone counts line, on top of a baseline that v2.64.1 passes just under the limit (see part 1) | six baselines re-taken |
| `test(...)` of 3.3 before the fix: 3 of 40 | the cause of 3.3 | 40 of 40 after it, twice |

**Static checks and lanes.**

| check | result |
|---|---|
| type check: app, tests, scripts | clean (3 of 3) |
| eslint `src`, unused exports, lazy tags, backend lint (`lint_backend.py --gate`) | clean |
| bundle budget | entry 671,689 bytes gzip, OK |
| `count_forms_check.mjs` | 49,728 texts, 0 findings; `count_words.json` in sync |
| i18n totals | `keptLiterals` 949, hard-coded 0 (combined with REPORTS-ACCESS-2660: 950) |
| public bundle build + unit config (with the 62 KB size test of the public page) | 6661 passed, 34 skipped, 0 failed |
| public specs (`playwright.public.config.ts`, desktop + mobile) | 162 passed, 58 skipped, 0 failed |
| 32 browser specs this row touched or whose counts it changed, three projects, 2 workers, preview build | 941 passed, 571 skipped; 33 failed = every test of `evidence-protected-switches`, which needs the Vite dev server (it imports `/src/...`) |
| `evidence-protected-switches` on the dev server, three projects | 33 passed |
| fixture specs: custom-roles 1, area-nav 6 (12 skipped), area-card-library 5 (10 skipped), arx group (5 specs) 12 | all passed |
| fixture specs: `evidence-devices` (desktop) 41 passed, 1 failed; `evidence-devices-tiles` 33 passed, 4 failed; `evidence-editor-move` 11 passed, 1 failed; `evidence-remote-video` 24 passed, 2 failed; `evidence-presence-2280-layout` 28 passed, 2 failed (tablet); plan studio 3 and 4 fail in their first test | every red is red on the base too (below) |
| pixel matrix, all 72 cases, compare | 71 passed, 1 differed (`security-alarm` ready dark desktop); `origin/main`: `security-alarm` 6 of 6 |
| `security-alarm` ready baselines re-taken (three projects), then compared again | 6 of 6 |
| the 168 backend test files that import a module changed against `origin/main`, three shards (one after another beside a WisKey run) | 4,404 passed, 2 skipped, 3 xfailed, 4 failed: `test_insight215_slice3` (1) and `test_recording_proof_review_2641` (3), see part 1; both files corrected, on the PC 38 of 38 and 99 passed, 4 skipped |

**The tests this row changed in plan studio 3 and 4, each on its own** (desktop; the files are serial and their first test fails on v2.64.1):

| test | this row | v2.64.1 |
|---|---|---|
| plan studio 4 "live map: a card never floats over the 3D ..." (one-step `connectedHa`) | passed | passed |
| plan studio 4 "2D coverage: an offline camera ..." (one-step map answer) | passed | passed |
| plan studio 4 "state layer (CR-006 1b) ..." (`connectedHa`) | failed: the room's temperature is not a chip | the same failure |
| plan studio 3 "a bad scan ..." (one-step hold) | failed: "an end of the wall on screen" | the same failure |

**The last head `f739d33f7`** (after the four fixes; same runner worktree, the pixel and plan studio runs above used the build of `4a6a217ed`,
which differs only in the storage time left):

| check | result |
|---|---|
| type check app and tests, eslint `src`, backend lint | clean |
| `count_forms_check.mjs` | 49,728 texts, 0 findings |
| unit config | 6661 passed, 34 skipped, 0 failed |
| backend: `test_insight215_slice3`, `test_recording_proof_review_2641`, `test_recording_proof_fix_2641`, `test_recording_proof_2640`, `test_health_report`, `test_i18n_backend_2490b`, `test_count_forms_2660` | 336 passed |

**The flaky tests, repeated on the merged build (4 workers).**

| test | repeats | result |
|---|---|---|
| 3.3 `evidence-fix-video-2570` "a schedule picked on another page" (desktop) | 40 | 40 passed (and 40 of 40 on 14.12; the old test 3 of 40 failed) |
| 3.2 `evidence-header-order-2620` "wall /live/wall 1100 ltr: no jump" and "a font only other texts need" (desktop) | 40 each | 80 passed (and 40 of 40 on 14.12) |
| 3.1 `layout-alarm-procedure-worst-2660` "paged, never clipped" default/worst x en 360x740 / he 412x915, "not settled before measured", "fonts that come late" x 3 sizes; desktop and mobile | 20 each | 320 passed (and 160 of 160 on 14.12) |

**Red on the base too** (`origin/main` v2.64.1, its own build and specs, the same backend fakes; none of these specs is in the gate's fixture
list):

| spec | v2.64.1 | why (as far as read) |
|---|---|---|
| `evidence-devices:1402` glass style | same failure | the surface token reads `color-mix(in srgb, #fbfcfe 64%, transparent)`, the spec wants `rgba(255, 255, 255, 0.64)` |
| `evidence-editor-move:739` tags on a multi-selection | same failure | the multi-selection panel is not found after four clicks |
| `evidence-devices-tiles:451` review G, `:512` bulk-safe search (x3) | same 4 failures | the tree of a large site scrolls by 75 px at 2000x990; the bulk-safe search field is not on the diagnostics page |
| `evidence-remote-video:436` B-frames (desktop, mobile) | same 2 failures | the settings hint text the spec wants is no longer in `src` |
| `evidence-plan-studio-3:112` first test (x3) | same 3 failures (lines 55, 125, 174 by project) | the candidate score or the canvas is not found |
| `evidence-plan-studio-4:152` first test (x3) | same 3 failures | the camera's 3D height is 7, the spec wants the stored 3 |
| `evidence-presence-2280-layout:77` tablet (light, dark) | same 2 failures | 3 room chips on the tablet, the spec wants 4 |

## Checks of 14.12 (before the merge)

On the runner, beside the running 2.64.1 gate (load average 15 to 23, 16 cores):

| check | result |
|---|---|
| header font test, old build | 2 of 2 failed, as it should (52 and 54 frames with the wrapped title) |
| panel tests (not settled before measured, late fonts at 3 sizes), old build | 4 of 4 failed, as they should; with the fonts out the old panel never settles |
| the same tests, new build | header 2 passed; panel 24 passed (three projects, twice) |
| `evidence-header-order-2620` "wall 1100 ltr: no jump", 40 repeats, 5 workers | 40 passed |
| `layout-alarm-procedure-worst-2660` at 360x740 en and 412x915 he, 40 repeats on two projects, 5 workers | 160 passed |
| 22 specs with changed wording, three projects | 391 passed, 448 skipped, 1 failed (3.3; fixed after it) |
| `evidence-protected-switches` (dev server), three projects | 32 passed, 1 failed: the dev server reloaded the page. I copied sources into that worktree in the same minute, the likely reason, not proven. 11 passed on the PC |
| one-step specs, arx group (5 specs), three projects | 24 passed, 9 skipped |
| `evidence-presence-2280-layout`, three projects | 28 passed, 2 failed on tablet (3 room chips, 4 expected); the same 2 fail on the base build with the base spec |
| `evidence-plan-studio-3`, `-4` | fail in their first test, at the same line on the base spec and the new one (with the new build); both are outside the gate. The changed tests after it did not run |
| one-step guard | 3 passed; it also names the old form in the base copies of three specs |
| PDF ligatures | 7 failed before, 8 passed after |
| type check of the app | clean |

On the PC:

| check | result |
|---|---|
| whole unit config | 6655 passed, 2 failed (outdated texts of the lock dialog and the plan summary; corrected, both specs 8 passed), 34 skipped |
| `layout-alarm-procedure-worst-2660` and `evidence-header-order-2620` in full, three projects | 261 passed, 282 skipped, 0 failed |
| `test_count_forms_2660.py` | 80 passed |
| `count_forms_check.mjs` | 49,690 texts, 0 findings |
| type check of app and tests | one error, in the app; corrected, the app is clean. The tests were not checked again |
| eslint on the changed sources, design ratchet, unused exports, lazy tags, i18n ratchet | clean |
| bundle budget | entry 671,616 of 699,000 bytes gzip |
| `evidence-insights:211` | failed once on the loaded PC (the English words were still loading after 5 s), then 6 of 6, and passed on the runner; cause not looked into |

## Not run

- The release gate, the whole backend suite and the branch entry check (they take the tests lock; the lead runs them with the train).
- `evidence-dxf` (its expectation "משכבה אחת" changed): it needs `SW_LIVE=1` with a running backend and is in no fixture group.
- The tests of plan studio 3 and 4 after their first one, in a whole-file run: the first test fails on v2.64.1 too, and the file is serial.
  The tests this row changed in them were run on their own (see "Checks on 15.12"): two pass; "state layer" and "a bad scan" fail at the same
  line on v2.64.1, so their one-step form is not proven by a pass.
- The pixel matrix and the browser specs on the last head: the commits after `4a6a217ed` change no screen except the storage time left of the
  Frigate health (covered by `unit-frigate`).
- The tests of `evidence-remote-video` after the B-frames one on desktop and phone (serial file; 6 tests), as on the base.
- The flaky tests of the 2.64.1 gate this row did not take (see "State and next step").

## Registry lines (for the lead; `management/*.json` was not edited)

- `TEXTS-FLAKES-2660` - counted texts for one and two in both languages with a guard (also the Frigate summary and the counted lines of 2.64.1's
  reports); Latin ligatures in the fallback PDFs; the alarm checklist and the header measured only when they can be; the schedules bulk test
  waits for the card; ten evidence specs in the one-step form. Merged with v2.64.1; i18n keep ratchet 876 -> 949 (950 with REPORTS-ACCESS-2660).
- New tests: `unit-count-forms-2660`, `unit-one-step-route-2660`, `test_count_forms_2660`, `test_pdf_ligatures_2660`; new cases in
  `evidence-header-order-2620`, `layout-alarm-procedure-worst-2660` and `unit-frigate`.
- Changed expectations (the form of one): `evidence-devices`, `evidence-devices-tiles`, `evidence-self-heal-2660`, `evidence-wxunblk`,
  `evidence-generator-home`, `evidence-nvr-cameras-batch`, `evidence-editor-move`, `evidence-dxf`, `evidence-insights`, `evidence-frigate-settings`.
- Pixel: the six `security-alarm` ready baselines (dark / light x desktop / tablet / mobile), re-taken on the runner.
- Red on v2.64.1 itself, for whoever owns them: `evidence-devices:1402`, `evidence-editor-move:739`, `evidence-devices-tiles:451` and `:512`,
  `evidence-remote-video:436` (B-frames hint), `evidence-plan-studio-3` and `-4` (their first test), `evidence-presence-2280-layout` (tablet).
