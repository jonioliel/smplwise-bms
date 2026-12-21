# TENANTS-RESIDENT-LANG-AR-RU-2750 - the residents' page in Arabic and Russian, as languages a resident picks, loaded on demand

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-RESIDENT-LANG-AR-RU-2750`, from `origin/pilot/TENANTS-COMMITTEE-MODE-2740` `8dfdf414e` |
| Card | `management/tasks/TENANTS-RESIDENT-LANG-AR-RU-2750.md` (registered BACKLOG in `69bbf9aaf` on `pilot/TRAIN-2740-REGISTRY`) |
| Owner decision 2026-12-20 | **Option b, approved: open both languages now, marked "preliminary translation", and correct them from residents' remarks** (section "Owner decision 2026-12-20"). Tests `3095be223` (red), code `ce75bc6e0` (green); test `649017981` (red), fix `70ae95a6a` (green; 9 of 9 mutations killed). First load 42,504 of 43,008 B gzip |
| Status | **Built; the translations are NOT yet reviewed by a native speaker, and the page says so in each language** (sections "Owner decision 2026-12-20" and "Native review"). Tests before the code: `f321d802a` (red); code `9cc3c3cfc`; fixes from the green runs `364fe6042` + `22e77a1e7`, `aa95492b5` + `a7d56c449` (test first, then the fix); the base's links setting merged in `1c3dd54d6` and its two words translated in `e1bdfc385`. Head of the code: `a7d56c449`; of the tests: `ba559e03c`. Every number under "Tests" is from a real run: the red and three green runs on the **test server** (slot B), the last on the **PC** (through the heavy-job limiter) |
| Migration | None. Front end only; the gate is unchanged |
| Owner questions | Section "Questions": built on the recommendation (the first option) of each |
| Next step | 1. a native speaker of each language reads its pack (`frontend/src/resident/lang-ar.ts`, `lang-ru.ts`); the languages may ship before that, marked "preliminary translation" (owner decision 2026-12-20), and an approved language's flag is set to false (`PRELIMINARY` in `text.ts`); 2. the train merges the row after COMMITTEE-MODE (merge notes); 3. the registry lines at the end go into `management/*.json` (this row does not edit them); 4. committee mode's row looks at finding 1 (a press lost to a redraw) |

## Owner decision 2026-12-20

**The question:** the two packs are machine-written and no native speaker has read them; how do the languages reach residents?
**The answer (option b, "approved"):** open both languages now, marked "preliminary translation", and correct them from residents'
remarks. A native reader's approval later turns a language's mark off.

### What was built (`text.ts`, `app.ts`, `section-settings.ts`, `styles.css`, `lang-ar.ts`, `lang-ru.ts`)

* **One flag per language** - `PRELIMINARY` in `frontend/src/resident/text.ts`:
  `ar: { preliminary: true, mark: 'ترجمة أولية' }`, `ru: { preliminary: true, mark: 'предварительный перевод' }`. Hebrew and English have
  no entry and never a mark. **To turn a language's mark off** once a native reader approves its pack: set its `preliminary` to `false`.
  Its mark leaves both pickers and its note leaves the page; nothing else changes (the unit test checks a flag set to false). The marks
  are in the language itself, so its speaker reads them.
* **The pickers' list** (`langLabel`, `markOf`):
  * First screen: the phone's own list names the two languages "العربية · ترجمة أولية" and "Русский · предварительный перевод".
    The closed picker shows the name alone. The select now lies unseen over the pill (opacity 0, the whole pill its target, 16 px so a
    phone does not zoom on focus; the focus ring is drawn on the pill). A native select is as wide as its longest option, and the Russian
    mark would have pushed the logos out of a 360 px row.
  * Settings: each of the two language buttons carries its mark in small type under the name. The buttons are now two to a row at
    every size: in one row of four (tablet, desktop) the Russian mark's long word spilled out of its button. The pictures of green 1
    showed it; test `649017981`, fix `70ae95a6a`. A word that still cannot fit breaks rather than spills.
  * The list marks the two languages in every language of the page, Hebrew and English included, so a speaker sees the mark before
    picking (question 6).
* **The note on the page** (`preliminaryNote`), in the language itself:
  * Arabic: "هذه ترجمة أولية. إذا كان هناك شيء غير واضح، يُرجى إبلاغ إدارة المبنى."
  * Russian: "Это предварительный перевод. Если что-то непонятно, сообщите управляющей компании."
  * Both say: "This is a preliminary translation. If something is unclear, tell the building management."
  * Where: one quiet line (0.8125rem, the faintest text colour, no icon) at the foot of the first screen and under the language buttons
    in settings. It is shown only while the words on the screen are a flagged language's. A saved Russian whose pack has not loaded
    reads in English and shows no note. **No banner**: the owner's rule (no permanent top banner for a non-blocking notice).
  * **No scroll**: the note sits in the screen's own flow (not fixed, not in the header, at most three lines). The evidence checks that
    it never causes a scroll: a screen that fits the window without it must fit with it. The first screen fits the window with it at
    all three sizes. Settings scrolls in every language (the document scrolls), so there the check only confirms that the note is not
    what makes it scroll.
* **The note is a line of the pack, not of the first load**: the packs' one line with no `{ he, en }` pair, key `'#preliminary'`
  (`text.ts` `NOTE`). Hebrew and English never show it, and its words, in any language, are not in the entry. The ratchet
  (`unit-resident-lang-2750`, test 2) accepts exactly this pack-only key; every other key is still the English of a word of the page.
* **The first load holds only the marks and the flags.** The entry's own Arabic and Cyrillic words are the two names and the two
  marks; the bundle test checks this. The code that draws the marks and the note is in the entry too; its words are not.

### Size (PC, `node` gzip level 6 as the bundle test measures; ceiling 43,008 B)

| Commit | Entry gzip (JS + CSS) | Change | Headroom | `lang-ar` / `lang-ru` gzip |
|---|---|---|---|---|
| `681b77b0a` (before; measured in red 1) | 42,132 (38,567 + 3,565) | - | 876 | 8,887 / 9,591 |
| `ce75bc6e0` (`build:addon`, `www-resident`) | 42,511 (38,897 + 3,614) | +379 | 497 | 8,934 / 9,634 |
| `70ae95a6a` (the two-to-a-row fix; `build:resident`) | **42,504** (38,897 + 3,607) | +372 (-7 against `ce75bc6e0`) | **504** | 8,934 / 9,634 |

The ceiling was not raised. The growth (+379 B, then +372 B after the fix) is the two marks (the build writes each Arabic and
Cyrillic letter as a `\uXXXX` escape), `markOf` / `langLabel` / `preliminaryNote`, the picker's name over the select, the note's
paragraph in two places, and their styles.

### Tests (PC, through the heavy-job limiter, Playwright `--workers=1`; times UTC)

| Run | Commit | What | Result |
|---|---|---|---|
| Red 1 | `3095be223` (tests only), 20.12 19:14-19:37 | `tsc --noEmit -p tsconfig.tests.json` | exit 2, **15 errors**, all in `unit-resident-lang-2750.spec.ts` (`PRELIMINARY`, `markOf`, `langLabel`, `NOTE`, `preliminaryNote`) |
| | | `npm run build:resident` | passed (the page as it was) |
| | | unit: `unit-resident-lang-2750` + `unit-resident-2690` | **3 failed**, 42 passed: the new test, test 4's "no note before the pack", and the entry's words |
| | | evidence: the row's, 3 sizes | **12 failed**, 6 passed (the 6: committee mode in both languages at the three sizes, not changed) |
| Green 1 | `ce75bc6e0`, 19:41-20:04 | eslint `src/resident` (the two spec files are outside the lint configuration) | exit 0, 0 errors |
| | | `tsc --noEmit -p tsconfig.tests.json` (the sources and the tests) | exit 0 |
| | | `npm run build:addon` (tsc, the operator app, the public pages, the residents' page, the source maps to a private folder, the stamp) | exit 0; the `www*` folders were restored afterwards (the train rebuilds them) |
| | | unit: `unit-resident-*` + `unit-tenants-*` (`SW_RESIDENT_BUNDLE` = that build) | **175 passed** |
| | | evidence: the row's, 3 sizes | **18 passed**; the pictures showed the Russian mark spilling out of its button at 1024 and 1440 (the four in one row) |
| | | evidence: the residents' page (`playwright.resident.config.ts`, 2690, 3 sizes) | **54 passed** |
| Red 2 | `649017981` (the test "every mark inside its button"), 20:36-20:38 | the row's evidence, 3 sizes, on a build of `ce75bc6e0`'s styles | **6 failed**, 12 passed: the three tests that open settings, at 1024 and 1440 (the mark `предварительный перевод` needs 103 px, its button gives it 80); 360 passed |
| Green 2 | `70ae95a6a` (the fix), 20:38-20:43 | `npm run build:resident`, sizes | exit 0; the table above |
| | | unit: `unit-resident-lang-2750` + `unit-resident-2690` (the sizes and the entry's words) | **45 passed** |
| | | evidence: the row's, 3 sizes | **18 passed**; the pictures in `docs/design/evidence/resident-lang-2750/` are from this run |
| Mutations | `70ae95a6a`, 20:43-20:50 | each applied to the committed code, its tests run, the file restored from git; unit ones with `unit-resident-lang-2750`, evidence ones with a fresh build and the row's evidence at 360 | **9 of 9 killed**, none survived (below) |

| # | Mutation | Caught by |
|---|---|---|
| U1 | Arabic's flag `preliminary: false` | unit, the owner-decision test (1 failed, 8 passed) |
| U2 | `markOf` ignores the flag | unit, the same test (a flag set to false still marked) |
| U3 | `preliminaryNote` ignores the flags it is given | unit, the same test (the approved Russian still had its note) |
| U4 | the Russian pack loses its `'#preliminary'` line | unit, the same test ("ru: the pack-only lines") |
| U5 | `langLabel` without the mark | unit, the same test |
| E1 | settings without the note | evidence, 3 failed ("the note in the language part") |
| E2 | the note `position: sticky` | evidence, 2 failed ("first screen: a line in the flow") |
| E3 | the closed picker shows the name with its mark | evidence, 2 failed ("the closed picker shows the name; the mark is in its list") |
| E4 | the select back in the flow, not over the pill | evidence, 2 failed ("1-first: nothing wider than the screen") |

The mutations' evidence runs wrote pictures at 360; the pictures of green 2 were put back afterwards, and the code was rebuilt
(entry 42,504 B, the same bytes).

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
* **Settings** shows the four languages as buttons, two to a row (one row where they fit until 2026-12-20; the preliminary marks need
  the room, section "Owner decision 2026-12-20").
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

**The two packs are machine-written translations and are NOT reviewed by a native speaker.** Since the owner decision of 2026-12-20
(option b), a release may offer them before that review, marked "preliminary translation" in each language. Residents' remarks correct
them. A native reader's approval of a pack sets its language's `preliminary` flag to false (`PRELIMINARY` in
`frontend/src/resident/text.ts`), and the mark and the note disappear. The note itself is a pack line (`'#preliminary'`); the reader checks
it too. What the reviewer should know:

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

Owner decision 2026-12-20: the entry grew by 379 B to 42,511 B (headroom 497) and the packs by about 45 B each; the table under
"Owner decision 2026-12-20" > "Size" has the measurements of `ce75bc6e0` and `70ae95a6a`. The numbers below are those before it.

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

The runs of the owner decision 2026-12-20 (red 1-2, green 1-2, the mutations) are under "Owner decision 2026-12-20" > "Tests".

The red run and green runs 1-3 on the **test server** (slot B, `~/work/slotb.sh`; Chromium of Playwright with the server's Noto fonts),
each in a worktree of its own commit; green 4 on the **PC** through the heavy-job limiter (Windows fonts). Times are UTC (Israel is
UTC+2). The pictures in `docs/design/evidence/resident-lang-2750/` (66: at each size 10 screens in Arabic, 10 in Russian and
Hebrew's settings twice) are from green 2 of the owner decision 2026-12-20 (`70ae95a6a`); 57 of them were green 4's before.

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
* **Owner decision 2026-12-20, not run** (the test server was not connected for this work; its runs, in its own section, were on the PC):
  * committee mode's evidence and the residents' inquiries evidence, at `70ae95a6a`. Neither opens the first screen's picker or the
    settings' language part. From `frontend`: `npm run build:resident`, then
    `SW_RESIDENT_BUNDLE=$PWD/dist-resident npx playwright test -c playwright.resident-committee.config.ts --workers=4` and the same with
    `playwright.resident-inbox.config.ts`;
  * at `70ae95a6a` (a style-only fix after green 1): `npm run build:addon` and the residents' page evidence
    (`playwright.resident.config.ts`). Both ran green at `ce75bc6e0`;
  * a real phone's own list (the Android and iPhone pickers showing "العربية · ترجمة أولية") and a screen reader reading the marks;
  * the full gate (the train's job).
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
* Owner decision 2026-12-20 (`ce75bc6e0`): `text.ts` (`PRELIMINARY`, `markOf`, `langLabel`, `NOTE`, `preliminaryNote`), `app.ts` (the
  first screen's picker and note), `section-settings.ts` (the language part), `styles.css` (`.lang-pick`, `.lang-select`,
  `.seg.langs small`, `.prelim`), and one line at the end of each pack. A later row that restyles the first screen's picker keeps the
  select over the pill (the list's Russian mark is long). The ratchet accepts exactly one pack-only key, `'#preliminary'`.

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
   release that offers them; (b) a paid translator. *Owner decision 2026-12-20 (option b): the release may offer the languages before
   the review, marked "preliminary translation"; who reads them is still open.*
6. **Where the "preliminary translation" mark shows** (2026-12-20): (a) recommended, built - beside Arabic and Russian in the language
   list in every language of the page, Hebrew and English included, so a speaker sees it before picking; the note only while the page
   speaks a flagged language; (b) the list's marks too only while Arabic or Russian is the page's language.
7. **The note's place** (2026-12-20): (a) recommended, built - the foot of the first screen and under the language buttons in settings;
   (b) also at the foot of every tab (it would take room on the committee screens, which must not scroll).
8. **The download page** (`/d`, which follows a saved Arabic or Russian) (2026-12-20): (a) recommended, built - no note there (a page
   of one button, and its words would have to enter the first load); (b) the note there too.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-RESIDENT-LANG-AR-RU-2750`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-RESIDENT-LANG-AR-RU-2750 from TENANTS-COMMITTEE-MODE-2740 8dfdf414e (its
  links setting merged in 1c3dd54d6); tests f321d802a first (red on the test server: tsc 43 errors, unit 9 failed, evidence 15 failed
  of 18), code 9cc3c3cfc, fixes 364fe6042/22e77a1e7, aa95492b5/a7d56c449, ba559e03c, packs e1bdfc385 (300 lines each, NOT yet read
  by a native speaker). Test server at a7d56c449: eslint, tsc and build clean; unit 174 passed; residents' page evidence 54, inquiries
  12, committee mode 17 passed and 1 lost press (finding 1); the row's evidence 16 passed and 2 lost presses, fixed in the test
  ba559e03c. PC at ba559e03c: tsc clean, the row's evidence 18 passed, committee mode 18 passed. Bundle: entry 42,132 B gzip of 43,008 (headroom 876; +1,288), lang-ar 8,887, lang-ru 9,591 B gzip (loaded only
  when picked). Owner decision 2026-12-20 (option b, open both marked "preliminary translation"; one flag per language,
  PRELIMINARY in text.ts): tests 3095be223 red on the PC (tsc 15 errors, unit 3 failed, evidence 12 failed of 18), code ce75bc6e0
  green on the PC (eslint, tsc, build:addon clean; unit 175 passed; the row's evidence 18, residents' page 54 passed); test
  649017981 (red: 6 failed of 18) + fix 70ae95a6a (the Russian mark spilled out of its button at 1024/1440), green on the PC:
  build, unit 45 passed, the row's evidence 18 passed; mutations 9 of 9 killed. Entry 42,504 B gzip of 43,008 (headroom 504; +372).
  No migration. Change note
  docs/changes/TENANTS-RESIDENT-LANG-AR-RU-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-RESIDENT-LANG-AR-RU-2750-1` (covers `R-TENANTS-RESIDENT-LANG-AR-RU-2750-1`):

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `70ae95a6a` (the last code change, owner decision 2026-12-20; the tests' last change `649017981`)
* `evidence`: `["docs/changes/TENANTS-RESIDENT-LANG-AR-RU-2750.md", "docs/design/evidence/resident-lang-2750/"]`
* test files: `frontend/tests/unit-resident-lang-2750.spec.ts`, `frontend/tests/evidence-resident-lang-2750.spec.ts` (config
  `frontend/playwright.resident-lang.config.ts`), and the bundle and language tests in `frontend/tests/unit-resident-2690.spec.ts`
