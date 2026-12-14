# TEXTS-FLAKES-2660 - counted texts, Latin ligatures in the PDFs, and tests that failed once

## State and next step (14.12, 23:40; stopped for the account quota)

**Stands:** all four parts are written, committed and pushed; nothing is half done in the code. The base is `7f07ba70e`; 2.64.1 was released
after it, so the branch must be brought up to `origin/main` (v2.64.1) first.

**Open:** the runs listed under "Not run" below. My queue on the runner goes on alone through `slotb.sh` (jobs 12, 10, 11, 5, 7, 8) and writes to
`~/work/tf2660-out/`. Nobody has read those results yet; they count only after somebody did.

**Next command** (on the runner):

    cd ~/work/tf2660-out && cat chain.txt && for f in f10-*.txt f11-*.txt f12-*.txt be5.txt st7.txt f8.txt; do echo "== $f"; grep -aE "^ +[0-9]+ (passed|failed|skipped)|exit [0-9]+$" $f; done

Missing files: start the rest with `setsid nohup bash ~/work/tf2660-chain3.sh 1 10 11 12 5 7 8 &` (the first number is a process to wait for).
Compare a red fixture spec with its base copy before changing anything; several are red on the base too (see Checks). Then merge `origin/main`,
run `node scripts/count_forms_check.mjs` (new texts of 2.64.1 may need a word in `count-words.ts`), and clean up: `git worktree remove` of
`~/work/pilot-TEXTS-FLAKES-2660` and `~/work/tf2660-*`.

**Later work, not started** (failed once in the 2.64.1 gate, passed alone): `evidence-fix-video-2570:173` (cause found and fixed here, see 3.3;
its repeats are open), `evidence-media-screens:490`, `layout-dd-first-paint:108` (tickets, placement 3), `evidence-local-user-create-2438:204`,
`test_f3a_doorwin_dw03_295::test_four_hung_doors_do_not_hold_back_the_other_four`.

---

Branch `pilot/TEXTS-FLAKES-2660` from `origin/release/2641-all` at `7f07ba70e`, for the version after the WisKey package (not for 2.64.1). Not
merged. Four independent parts. No device, no site, no installation was touched; every test uses fakes or a mocked contract.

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
compare with, marked `i18n-keep` with their reason. No other count rose.

**Left as it is.** "1 מתוך 5 אושרו" / "1 of 5 were approved": the verb follows the five.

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

It failed once here on the runner and once in the 2.64.1 gate. **Cause (read in the code, not yet proven by repeats).** The schedules screen shows
"הושבתו 1" when the answer comes and reads the list again after it (`bulk()` in `devices-schedules.ts`). The test read the card once, right after the
note. It now waits until the card shows the new state.

No retry, no skip and no longer timeout was added.

## 4. One-step answers in the evidence specs

`route.fetch()` followed by `route.fulfill()` can outlive its page: the test ends between the two, and the next one fails. The nine specs listed in
`REPORTS-FLAKES-2641.md` and a tenth with the same form (`evidence-plan-studio-4`) use the one-step form: `route.continue({ url })` where only the
target changes, or the answer read once beforehand where the body changes (`tests/helpers/one-step-route.ts`). `unit-one-step-route-2660.spec.ts`
keeps the two-step form out of the tests.

## Checks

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

- The whole backend suite (the lead left it to the next gate), and the 142 backend files that touch the changed modules (job 5). Six backend assertions were
  changed to the new wording and have not been run.
- The fixture-backed specs with changed wording: custom-roles, editor-move, area-nav, devices-tiles, area-card-library, devices (job 10).
- `evidence-remote-video` in the one-step form: my run had the wrong control port, so nothing of it was tested (job 11). The changed tests of plan studio 3
  and 4 on their own (job 11).
- 40 repeats of 3.3 before and after the change (job 12).
- The 62 KB check of the public bundle (the bundle builds; its size test did not run), the backend lint (no ruff on the PC) and the unit config on the
  runner (job 7). The pixel baselines, compare only (job 8).
- The release gate and the branch entry check (it takes the tests lock).

## Registry lines (for the lead; `management/*.json` was not edited)

- `TEXTS-FLAKES-2660` - counted texts for one and two in both languages with a guard; Latin ligatures in the fallback PDFs; the alarm checklist and the
  header measured only when they can be; ten evidence specs in the one-step form.
- New tests: `unit-count-forms-2660`, `unit-one-step-route-2660`, `test_count_forms_2660`, `test_pdf_ligatures_2660`; new cases in
  `evidence-header-order-2620` and `layout-alarm-procedure-worst-2660`.
