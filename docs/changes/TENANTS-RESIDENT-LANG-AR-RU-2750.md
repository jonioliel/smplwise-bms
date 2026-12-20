# TENANTS-RESIDENT-LANG-AR-RU-2750 - the residents' page in Arabic and Russian, as languages a resident picks, loaded on demand

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-RESIDENT-LANG-AR-RU-2750`, from `origin/pilot/TENANTS-COMMITTEE-MODE-2740` `8dfdf414e` |
| Card | `management/tasks/TENANTS-RESIDENT-LANG-AR-RU-2750.md` (registered BACKLOG in `69bbf9aaf` on `pilot/TRAIN-2740-REGISTRY`) |
| Status | **Built; the translations are NOT yet reviewed by a native speaker** (section "Native review"). Tests before the code: `f321d802a` (red); code `9cc3c3cfc`; fixes from the green runs `364fe6042` + `22e77a1e7`, `aa95492b5` + `a7d56c449` (test first, then the fix); the base's links setting merged in `1c3dd54d6` and its two words translated in `e1bdfc385`. Head of the code: `a7d56c449`; of the tests: `ba559e03c`. Every number under "Tests" is from a real run: the red and three green runs on the **test server** (slot B), the last on the **PC** (through the heavy-job limiter) |
| Migration | None. Front end only; the gate is unchanged |
| Owner questions | Section "Questions": built on the recommendation (the first option) of each |
| Next step | 1. a native speaker of each language reads its pack (`frontend/src/resident/lang-ar.ts`, `lang-ru.ts`) before a release offers the two languages to residents; 2. the train merges the row after COMMITTEE-MODE (merge notes); 3. the registry lines at the end go into `management/*.json` (this row does not edit them); 4. committee mode's row looks at finding 1 (a press lost to a redraw) |

## What changed

### The languages and their packs (`frontend/src/resident/text.ts`, `lang-ar.ts`, `lang-ru.ts`)

* `Lang` is now `'he' | 'en' | 'ar' | 'ru'`; `LANGS`, `RTL` (Arabic right to left, Russian left to right) and `LANG_SELF` (each
  language named in its own script: עברית, English, العربية, Русский) hold the four.
* **The words of Arabic and Russian are two packs of their own**, `lang-ar.ts` and `lang-ru.ts`: one line per English text of the
  page's `{ he, en }` pairs, the key the English and the value its translation with the same `{places}`. 300 lines each: every pair of
  `text.ts`, `section-messages-text.ts`, `inquiries-logic.ts`, `section-payments.ts`, `section-privacy.ts`, `section-committee.ts`,
  `committee-mode.ts` (committee mode) and `download-page.ts` (the download page). A pack is plain data (no import, no function).
* Every table of the page keeps its `{ he, en }` pair (nothing in the other rows' tables was edited); `pick(lang, words)` looks the
  English up in the loaded pack (an own key only - `constructor` or `__proto__` read nothing through the prototype). A word without a
  line (the pack not loaded yet, or a word newer than the pack) reads in the language of the same direction: Arabic in Hebrew, Russian
  in English. `spoken(lang)` says which language the words on the screen are, and `html lang` follows it.
* **A pack is a part loaded only when picked**: `loadPack` is the only way to it (a dynamic `import('./lang-ar')` /
  `import('./lang-ru')` in `text.ts`), so `index.html` never names it and Hebrew and English never request it. When the request fails
  (offline) the language stays as it was; a browser may keep a failed module for the page's life, so the next attempt asks for the same
  file under a fresh address fragment (the fragment never reaches the gate, which refuses any query; only a file of the page's own origin
  with a pack's name is ever asked for). The page tries again when the browser comes back online.
* **Dates and numbers** follow the language through `localeOf`: `he`, `en-GB`, `ar-u-nu-latn` (Arabic with the Western digits the page
  uses everywhere else - codes, amounts, apartment numbers), `ru`. The building's messages (`whenText`), the payments' amounts
  (`moneyOf`), every `dateText` and the download page's file size (`sizeText`) use it. A pack language whose pack is not here formats
  as the language its words are shown in.

### Picking a language (`app.ts`, `section-settings.ts`, `store.ts`, `flow.ts`, `registry.ts`, `download-page.ts`)

* **The first screen** shows a compact picker instead of the two buttons: the phone's own list (a native `<select>`, 44 px tall, a globe
  and a chevron), each language named in its own script. Four buttons did not fit beside the logos on a 360 px phone.
* **Settings** shows the four languages as buttons, two to a row on a phone and one row where they fit.
* A pick loads the pack first; only then the page switches, keeps the pick on the device (`SavedState.lang` accepts the four; a sign-out
  keeps it, as before) and draws again. When the pack cannot load, the page stays in its language and says so ("The language did not
  load. Check the connection and try again.", new key `langFailed`). A later pick wins over an earlier one still loading. The number
  typed on the first screen stays in its field when the screen redraws in another language.
* **Only the resident's own pick opens Arabic or Russian**: a card, a building or a phone set to them keeps the he / en rule
  (`chooseLang`; question 3).
* **The download page** (`/d`) follows the device's pick when it is Arabic or Russian (the entry slot's language), else its own rule (the
  browser's he / en, then the building's) as before.
* Fonts: the page keeps the phone's own faces (no download, no `@font-face` - the CSP); `"Noto Sans Arabic"` joins the stack beside
  `"Noto Sans Hebrew"` for Android phones whose system face lacks it. Cyrillic is in every system face listed.

### Longer words on a phone (`styles.css`)

Russian is the longest of the four; the first green run found two places where it did not fit a 360 px phone:

* **The tab bar** (five tabs for a committee member): a tab never grows past its share of the bar (`grid-auto-columns: minmax(0, 1fr)`);
  a Russian label shrinks with its tab (container units, at most its normal size), and any label that still does not fit ends in an
  ellipsis (clipped inline only, so the marks above and below an Arabic line stay).
* **Buttons** (`.two-step`, `.card .actions`): they kept one line at any length, and "Запросить удаление моих данных" made the
  settings page 389 px wide. A label now wraps only when its button alone is wider than its row; buttons that fit keep one line and
  stand side by side as before (a flex item's basis is still its one-line width), so the Hebrew and English screens do not change.
* The new-messages count is short in both packs ("Новых: {n}", "جديدة: {n}"): the long form pushed the card's title to wrap.

### Tests

* **New** `frontend/tests/unit-resident-lang-2750.spec.ts` (the ratchet and the rules), **new** `evidence-resident-lang-2750.spec.ts`
  with its config `playwright.resident-lang.config.ts` (three sizes: 360x640 phone, 1024x768 tablet, 1440x900 desktop).
* `unit-resident-2690.spec.ts`: the four languages; the T1 neutral-words loop over Hebrew and English (the new languages have their
  own T1 test); the bundle test tells the two packs apart from the committee parts (a part outside the entry is a committee part or a
  language pack; the committee's 16 KiB sum counts committee parts only).

**The ratchet** (`unit-resident-lang-2750.spec.ts`, test 2): every `{ he, en }` pair in `src/resident` (read from the sources and checked
against the runtime tables) must have its Arabic and Russian line, with the same places, no Hebrew, no Arabic-Indic digit, in the
language's script (a name kept in every language, "SmplWise Resident", stays as it is), and a pack line whose English is no longer on
the page fails too. **A row that adds a word to the residents' page adds its two lines to the packs**, or this test fails.

## Native review

**The two packs are machine-written translations and are NOT reviewed by a native speaker.** They must be read by one before a release
offers the languages to residents. What the reviewer should know:

* Arabic: Modern Standard Arabic; requests as "يُرجى ..." and buttons as verbal nouns, so no line assumes the reader's gender; a count
  after a colon ("المحاولات المتبقية: 3"), so no number agreement is needed; month names as in `ar` (ديسمبر, not كانون الأول -
  question 1); Western digits (question 2). Inquiries are "طلب"; WhatsApp is "واتساب".
* Russian: the polite "вы"; buttons in the infinitive; no line assumes the reader's gender (no past tense of "I": "Сообщить об оплате"
  for "I paid", "Это не мой запрос" for "I did not ask for this"); a count after a colon or as an abbreviation ("Осталось попыток: 3",
  "кв. 12"), so no plural agreement is needed. The building's management is "управляющая компания", its messages "объявления",
  inquiries "обращения".
* The T1 rule (no line says whether a phone number is known) holds in both: "إذا كان الرقم ... مسجّلًا" / "Если номер ... есть в
  списке дома"; the unit test refuses the words for "not registered" / "unknown" / "not found" in either pack.
* A reviewer's change is a change of the value only (the key is the English of the page); the unit test keeps the places and the script.

## Bundle measurements

Measured on the test server at `a7d56c449` (`npm run build:resident`, gzip level 6 as the bundle test does; the entry is what
`index.html` names - the script and the style - and its ceiling is 42 KiB = 43,008 B):

| File | Raw (B) | Gzip (B) | Ceiling | Before this row |
|---|---|---|---|---|
| Entry: `resident-*.js` + `style-*.css` | 109,645 + 14,464 | **42,132** (38,567 + 3,565) | 43,008 | 40,817 at `8dfdf414e`; 40,844 after the base's links setting |
| `lang-ar-*.js` (loaded when Arabic is picked) | 28,245 | **8,887** | 16,384 (`unit-resident-lang-2750`) | - |
| `lang-ru-*.js` (loaded when Russian is picked) | 31,936 | **9,591** | 16,384 | - |
| `committee-mode-*.js` (the base row's part; its source is not changed here) | 20,675 | 7,492 | 12,288 | 7,494 |

* The row adds **1,288 B gzip to the entry** (the loader, the four language names, the picker, one key, the styles); **the headroom is
  now 876 B**. The packs themselves add nothing to the first load: Hebrew and English never request them (the evidence checks it at
  every size).
* The icon (225 B) and `index.html` (413 B) are outside the bundle test's sum; with them the first load is 42,770 B.

## Tests

The red run and green runs 1-3 on the **test server** (slot B, `~/work/slotb.sh`; Chromium of Playwright with the server's Noto fonts),
each in a worktree of its own commit; green 4 on the **PC** through the heavy-job limiter (Windows fonts). Times are UTC (Israel is
UTC+2). The pictures in `docs/design/evidence/resident-lang-2750/` (57: at each size 9 screens in Arabic, 9 in Russian and
Hebrew's settings) are from green 4.

| Run | Commit | What | Result |
|---|---|---|---|
| Red | `f321d802a` (tests only), 19.12 23:25 | `tsc --noEmit -p tsconfig.tests.json` | exit 2, 43 errors, all in `unit-resident-lang-2750.spec.ts` (the names the code did not have yet) |
| | | `npm run build:resident` | passed (the page as it was) |
| | | unit: `unit-resident-lang-2750` + `unit-resident-2690` | **9 failed**, 35 passed: the 8 new tests, and 2690's "every text exists in Hebrew and in English" (it now expects four languages) |
| | | evidence: `playwright.resident-lang.config.ts`, 3 sizes | **15 failed**, 3 passed (the 3: "Hebrew and English never request a pack", true before the code as well) |
| Green 1 | `9cc3c3cfc`, 19.12 23:29 | eslint (the 13 files), tsc, build | all passed |
| | | unit: `unit-resident-*` + `unit-tenants-*` (`SW_RESIDENT_BUNDLE` = this build) | 172 passed, **1 failed**: the ratchet named "Not loaded. Try again" (a pair handed over in place in `section-committee.ts`, which the pack generator missed) - fixed in `22e77a1e7` |
| | | evidence: the row's, 3 sizes, `--workers=2` | 16 passed, **2 failed**: Russian at 360x640, the committee tab could not be pressed (five Russian tab labels wider than the bar) - fixed in `364fe6042` (the bar must fit) + `22e77a1e7`; Arabic at 1024x768, the preview did not open (a lost press; finding 1) - the test waits for the home (`364fe6042`) |
| | | evidence: the residents' page (`playwright.resident.config.ts`, 2690) / committee mode (`playwright.resident-committee.config.ts`, 2740) | 54 passed / 15 passed |
| Green 2 | `e1bdfc385` (after the merge), 19.12 23:49 | eslint, tsc, build | all passed |
| | | unit (as above) | **174 passed** |
| | | evidence: the row's | 17 passed, **1 failed**: Russian at 360x640, the committee tab again - a diagnostic run (20.12 00:03 and 00:11, skipped tests that only measure) found the settings page 389 px wide ("Запросить удаление моих данных" kept one line); "no sideways scroll" had not seen it (finding 2). Test `aa95492b5`, fix `a7d56c449` |
| | | the residents' page / committee mode | 54 passed / 18 passed |
| Green 3 | `a7d56c449`, 20.12 01:01 | eslint, tsc, build | all passed; sizes in "Bundle measurements" |
| | | unit (as above) | **174 passed** |
| | | evidence: the row's | 16 passed, **2 failed**: Arabic at 360x640 and 1024x768, the press of "see who gets it" was lost (finding 1); Russian at 360x640 passed (the page keeps 360 px, the committee tab pressed). Test `ba559e03c` |
| | | the residents' page / committee mode / the residents' inquiries (`playwright.resident-inbox.config.ts`) | 54 passed / 17 passed and **1 failed** (committee mode's own links test at 360x640, the same lost press; finding 1) / 12 passed |
| Green 4 (PC) | `ba559e03c`, 20.12 01:24 | build, sizes | passed; the sizes are the same bytes as at `a7d56c449` |
| | | evidence: the row's, 3 sizes, `--workers=2` | **18 passed** |
| | | evidence: committee mode (`playwright.resident-committee.config.ts`) | **18 passed** (its links test included) |
| | | `tsc --noEmit -p tsconfig.tests.json` (01:35) | passed (exit 0) |

## Not run

* **The native review** of both packs (section "Native review"): not done; it is a person's reading, not a test.
* **Real phones and the app's web view** (Android Chrome with an Arabic system face, iPhone Safari, the SmplWise app): not available
  here; the evidence uses Chromium at three sizes, with the server's fonts (Noto Sans, Noto Sans Arabic, Noto Sans Hebrew) in the red
  run and green 1-3, and Windows fonts in green 4.
* **A screen reader in Arabic and Russian** (TalkBack, VoiceOver): not run; `html lang` and each option's `lang` are set for it.
* **The full gate**: the train's job (`frontend` full Playwright suite and the backend); not run by this row. The backend is not
  touched.
* **`smplwise_vms/www-resident`**: not rebuilt (the train rebuilds the UI at release); the bundle tests ran against a fresh build
  (`SW_RESIDENT_BUNDLE`).
* **On the PC, only green 4** (build, the row's and committee mode's evidence, tsc). The first two PC jobs were stopped before they
  ran anything of this row (another agent's scripts had replaced files in a shared scratch folder - this row moved to a private
  folder), and the third waited eleventh in the PC queue; on the lead's word the runs moved to the test server. Not run at
  `ba559e03c` (a test-only change after green 3): eslint, unit, the residents' page and inquiries evidence. To repeat on the PC (from
  `frontend`, through the heavy-job limiter):
  `npx tsc --noEmit -p tsconfig.tests.json`, `npm run build:resident`, `SW_RESIDENT_BUNDLE=$PWD/dist-resident npx playwright test -c
  playwright.unit.config.ts tests/unit-resident-*.spec.ts tests/unit-tenants-*.spec.ts`, `npx playwright test -c
  playwright.resident-lang.config.ts --workers=2`, and the same for `playwright.resident.config.ts`,
  `playwright.resident-committee.config.ts`, `playwright.resident-inbox.config.ts`.
* **The ratchet on the merge commit alone** (`1c3dd54d6`): not run. The merge's two new words were found in its diff and translated in
  the next commit, before any run; the runs below are on the heads after it.

## Merge notes

* Shared files touched: `frontend/src/resident/text.ts` (the languages, `pick`, the loader; one new key), `app.ts` (the first screen's
  picker, `setLang`), `section-settings.ts` (the language part), `store.ts` (one line), `flow.ts` (`chooseLang`), `registry.ts` (the
  `setLang` type), `download-page.ts`, `section-messages-feed.ts`, `section-messages-text.ts` (`ResidentLang`), `section-payments.ts`
  (`moneyOf`), `dom.ts` (one icon), `styles.css`, `tokens.css` (the font stack), and `frontend/tests/unit-resident-2690.spec.ts`.
* **The ratchet affects every later row that adds a word to the residents' page** (a `{ he, en }` pair under `src/resident`): it adds
  the Arabic and Russian lines keyed by its English to `lang-ar.ts` and `lang-ru.ts`, or `unit-resident-lang-2750` fails and names the
  missing key. A row that changes an English text changes the key in both packs. On a merge conflict, keep both sides' lines.
* Row SCHEDULES (a committee part of its own) is unaffected by the bundle test's split: committee parts are still `committee-*`, the
  packs are `lang-ar-*` / `lang-ru-*` with their own 16 KiB ceiling each.
* `smplwise_vms/www-resident` is not rebuilt here (the train rebuilds the UI at release, as before); until then the tracked add-on build
  has neither the committee part nor the packs, and the bundle tests read it first unless `SW_RESIDENT_BUNDLE` points at a fresh build.
* The links-settings commits of `pilot/TENANTS-COMMITTEE-MODE-2740` (up to `9f64f0a3a`) are merged in (`1c3dd54d6`, no conflict); its
  two new words (`again`, `links` in `committee-mode.ts`) have their lines in both packs (`e1bdfc385`). Its next three commits (up to
  `db08eeb55`: the gate's links check after its re-check, one operator word, documents) are merged in `71f61aa1b` (no conflict,
  nothing under `frontend/src/resident`); no run of this row after that merge (the test server is closed for the 2.74 gate). The row
  therefore merges after COMMITTEE-MODE, or together with it.
* **The entry's headroom is now small** (section "Bundle measurements"): the next row that adds to the entry (not to a part) should
  measure it.

## Findings for other rows

1. **COMMITTEE-MODE (`committee-mode.ts`) - a press can be lost**: every answer of the gate draws the whole page again
   (`ctx.rerender()`), so a button pressed just as an answer lands is replaced between the press and the release, and no click
   happens. The message screen loads the day's count (`c/messages`) as it opens; a press of "see who gets it" right then did nothing
   (the likely cause: the failures show the message screen with no preview and no refusal, and the runs that waited for the count
   passed - the press itself was not traced).
   Seen three times on the test server: Arabic at 1024x768 (green 1), Arabic at 360x640 and 1024x768 (green 3), and once in committee
   mode's own evidence, the links test at 360x640 in Hebrew (green 3; it passed in green 2 on the same code). The typing is kept (the
   draft follows every keystroke). This row's evidence now waits for each screen's answer before pressing (`364fe6042`, `ba559e03c`);
   committee mode's own test (`evidence-resident-committee-2740.spec.ts`, "a building that keeps links out") is not changed here.
   Recommended for that row: wait for the message screen's count in that test; in the code, keep the pressed button across a redraw
   (patch the screen instead of replacing it) or redraw only the part that changed. For a person the window is short (a tap lasts
   about a tenth of a second), but a slow connection widens it.
2. **"No sideways scroll" checks on a phone**: a phone (and Playwright's mobile emulation) widens its page to fit an element wider
   than the screen and draws everything smaller, so `scrollWidth - innerWidth` stays 0. This row's evidence also checks that the
   page's width is the window's (`innerWidth` equals the viewport); the evidence of the 2690 and 2740 rows uses the first check only.

## Questions (built on the recommendation, first option)

1. **Arabic month names**: (a) recommended - the standard names (ديسمبر, يناير), as Intl's `ar`; (b) the Levantine names (كانون الأول,
   كانون الثاني), common among Arabic speakers in Israel.
2. **Digits in Arabic**: (a) recommended - Western digits (1, 2, 3), as the codes, amounts and apartment numbers; (b) Arabic-Indic
   digits (١، ٢، ٣) in dates and amounts.
3. **Opening Arabic or Russian by itself** (a phone, a card or a building set to them): (a) recommended - no, only by the resident's own
   pick, at least until the native review; (b) yes, from the phone's language as well.
4. **The download page**: (a) recommended - it follows the device's saved pick (Arabic or Russian); (b) Hebrew and English only.
5. **The native review**: (a) recommended - the owner names a native reader for each language (a resident or a staff member) before the
   release that offers them; (b) a paid translator.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-RESIDENT-LANG-AR-RU-2750`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-RESIDENT-LANG-AR-RU-2750 from TENANTS-COMMITTEE-MODE-2740 8dfdf414e (its
  links setting merged in 1c3dd54d6); tests f321d802a first (red on the test server: tsc 43 errors, unit 9 failed, evidence 15 failed
  of 18), code 9cc3c3cfc, fixes 364fe6042/22e77a1e7, aa95492b5/a7d56c449, ba559e03c, packs e1bdfc385 (300 lines each, NOT yet read
  by a native speaker). Test server at a7d56c449: eslint, tsc and build clean; unit 174 passed; residents' page evidence 54, inquiries
  12, committee mode 17 passed and 1 lost press (finding 1); the row's evidence 16 passed and 2 lost presses, fixed in the test
  ba559e03c. PC at ba559e03c: tsc clean, the row's evidence 18 passed, committee mode 18 passed. Bundle: entry 42,132 B gzip of 43,008 (headroom 876; +1,288), lang-ar 8,887, lang-ru 9,591 B gzip (loaded only
  when picked). No migration. Change note docs/changes/TENANTS-RESIDENT-LANG-AR-RU-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-RESIDENT-LANG-AR-RU-2750-1` (covers `R-TENANTS-RESIDENT-LANG-AR-RU-2750-1`):

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `a7d56c449` (the last code change; the tests' last change `ba559e03c`)
* `evidence`: `["docs/changes/TENANTS-RESIDENT-LANG-AR-RU-2750.md", "docs/design/evidence/resident-lang-2750/"]`
* test files: `frontend/tests/unit-resident-lang-2750.spec.ts`, `frontend/tests/evidence-resident-lang-2750.spec.ts` (config
  `frontend/playwright.resident-lang.config.ts`), and the bundle and language tests in `frontend/tests/unit-resident-2690.spec.ts`
