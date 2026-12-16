# COUNT-NOUNS-2670 - a counted text names what it counts; numbers beside table words take the count form

## State and next step (15.12)

**Stands:** Built and pushed (`e57bf2592`). Guard, the touched unit specs and the server tests that read the word lists are green on the branch head; the type checks, lint, the 23 page specs on three widths and the bundle budget are NOT_RUN (the runner went off at about 18:09 during the page specs; see Checks).

**Next step:** When the runner is back: the static checks (tsc app/tests/scripts, eslint src, unused exports, lazy tags), the 23 page specs on desktop/tablet/mobile and the bundle budget on `e57bf2592` (the commands are in Checks); then the row waits for a train, after or with TEXTS-FLAKES-2660.

---

Branch `pilot/COUNT-NOUNS-2670` from `origin/pilot/TEXTS-FLAKES-2660` at `760979bc5` (15.12), for the version after the WisKey package. Not
merged to main. It answers the two open questions TEXTS-FLAKES-2660 left, both as recommended. No device, no site, no installation was
touched; every test uses fakes or a mocked contract.

## 1. A count of one with no noun after it

**What was wrong.** TEXTS-FLAKES-2660 writes the words after a count of one in the form of one. When nothing after the number tells the
gender (`{n} נסגרו`, `{n} חזרו`), the form is the masculine: "1 נסגר". That reads right for incidents or devices, and wrong for requests,
cameras, pictures, alerts, doors and stations ("1 נסגר" for a request, "1 חזר" for a camera).

**The rule (no engine change).** The text writes its noun, as the recording proof line does since TEXTS-FLAKES ("מצלמה אחת נבדקה חלקית"). A
line that counts several outcomes of one thing reads as "label: number" instead ("הצליחו: 1 · נכשלו: 0"), which needs no agreement at all.
English is unchanged: its texts already read right for one.

| where | before (one) | now (one) | now (many) |
|---|---|---|---|
| monthly report, tickets line (server) | 1 נפתח · 1 נסגר · 1 פתוחה | בקשה אחת נפתחה · בקשה אחת נסגרה · בקשה אחת פתוחה | 12 בקשות נפתחו · 2 בקשות נסגרו · 0 בקשות פתוחות |
| health report, automatic camera restart (server) | … · 1 חזר · … / · 1 לא חזר אחרי אתחול | … · מצלמה אחת חזרה · … / · מצלמה אחת לא חזרה אחרי אתחול | 2 מצלמות חזרו / 4 מצלמות לא חזרו אחרי אתחול |
| health report, event pictures (server) | 1 נוצר · 1 נכשל · 1 בתור | תמונה אחת נוצרה · תמונה אחת נכשלה · 1 בתור | 40 תמונות נוצרו · 2 תמונות נכשלו |
| health report, vendor portal intake (server) | 1 התקבל · 1 נפלו | בקשה אחת התקבלה · בקשה אחת נפלה | 7 בקשות התקבלו · 2 בקשות נפלו |
| self-heal card summary | 1 הועברו לטיפול; ב־24 שעות: … · 1 חזר · … | מצלמה אחת הועברה לטיפול; … · מצלמה אחת חזרה · מצלמה אחת הועברה לטיפול | 2 מצלמות חזרו |
| recorder reboot, hidden sent rows | 1 נשלח | נשלח למצלמה אחת | נשלח ל־5 מצלמות |
| diagnostics, rule alert counters | 1 נזרק כשהתור היה מלא | label style: `נזרקו כשהתור היה מלא: 1` | |
| storage, NVR alert intake / portal intake | 1 אוחד … · 1 נזרק / 1 נזרק | התראה אחת אוחדה … · התראה אחת נזרקה / בקשה אחת נזרקה | |
| notifications, failure cards | 1 לא נשלח | התראה אחת לא נשלחה | |
| WisKey people message result | · 1 לא נשלח | · הודעה אחת לא נשלחה | · 3 הודעות לא נשלחו |
| camera discovery footer | 1 לא זוהה | 1 לא מזוהה (feminine from "ומוכנות") | 3 לא מזוהות |
| door emergency result | 1 מתוך 1 אושר | אושרו 1 מתוך דלת אחת | אושרו 3 מתוך 5 דלתות |
| generator alerts | 1 אושר | התראה אחת אושרה | |
| insights, service requests KPI (new key `closedOfTickets`; incidents keep `closedOf`) | 1 נסגר | בקשה אחת נסגרה | |
| WisKey stations bulk: selected / result | 1 נבחר / 1 הצליח · 1 נכשל … | עמדה אחת נבחרה / label style `הצליחו: 1 · נכשלו: 1 …` | |
| WisKey package acceptance | בדיקות: 1 עבר, 1 לא הורץ | בדיקה אחת עברה, בדיקה אחת לא הורצה | 12 בדיקות עברו |
| mapping assistant progress | 1 הוחלט · 3 בסך הכל | הוחלטו 1 מתוך 3 | |
| plan editor import changes | 1 נוסף · 1 שונה · 1 הוסר | label style `נוספו: 1 · שונו: 1 · הוסרו: 1` | |
| notification digest, hidden items | ועוד 1 שאינו גלוי לך | ועוד פריט אחד שאינו גלוי לך | |
| RFQ selection sum (no caller today) | 1 נבחר | הצעה אחת נבחרה | |

20 frontend texts (18 Hebrew texts rewritten, the stations `selected` that had the same words as a people text, and one new key) and 4
server texts. A msg text changed its Hebrew key, so its English entry moved to the new key with the same English.

**Kept as they are, each read where it is shown:** 56 frontend texts and 7 server texts still have a bare count that takes the masculine. Each
counts something masculine (people, devices, events, items, steps, streams, channels, changes ...), or is not a count at all (a name, a port,
a list of fields, sums of money), or is drawn only for three and more. `contracts/count_bare_reviewed.json` lists every one of them with what
it counts; two of them are English entries without a Hebrew call site (`msg/screens`).

**The guard.** `scripts/count_forms_check.mjs` (frontend; run by `unit-count-forms-2660`) and `tests/test_count_nouns_2670.py` (server) find a
text whose count of one has no noun and takes the masculine only by default: they fill the text with 1, and again with a feminine and a
masculine noun inserted after the slot; when the plain text equals the masculine one and differs from the feminine one, the gender came from
nowhere. Such a text must write its noun or be listed in the reviewed file; a reviewed text that no longer exists is an error too.

## 2. Numbers beside a word that the guard did not see

**What was wrong.** The guard found a number next to a table word only by the variable name of the number (`count`, `length`, `total`, ...).
It missed a number written as an expression, a number looked up by key, and plural helpers of their own:

| place | before (one / two) | now |
|---|---|---|
| Frigate settings, "action classes on" tag | 1 סוגי פעולה פעילים / 1 action classes on | סוג פעולה אחד פעיל / 1 action class on |
| reviews, the "new" hint of a layer tab | 1 חדש | per layer: התראה אחת חדשה, זיהוי אחד חדש, פריט תנועה אחד חדש (3 התראות חדשות) |
| WisKey day chart tooltip | 1 אושרו / 1 נדחו | כניסה אחת אושרה / כניסה אחת נדחתה (1 entry granted) |
| WisKey user trend tooltip | 1 משתמשים | משתמש אחד |
| four plural helpers: home (`plural`), home p3 (`plural`), multimedia groups (`plural`), plan studio (`countLabel`) | 2 שעות | שעתיים - they call the new shared `oneOr(n, one, many)` in `i18n/core.ts` |

**The guard now also finds** (red first: 121 findings on the base sources):
- a number written as an expression ending in `count`/`length`/`total`/`size` beside a looked-up word;
- any value beside a word looked up by key (`T.granted`, `xt('colDoors')`, `this.label`) whose catalogue text takes a count form - unless the
  value is surely a text (`T.x`, `KIND[...]`, `dayLabel(...)`, `this.fmt(...)`, a name), the word is a value or a name (`value`, `unit`,
  `*name*`, `title`, `time`, `due`), or the number is the second half of a ratio (`3/8 דולקות`);
- a plural helper of its own: `=== 1 ? one : `${n} ${many}``.

**The other places it found, fixed the same way** (`counted` / `countHtml`): the insights report preview (door openings, camera events,
water alerts, payment claims), the area quick sheet (devices), the synoptic doors chip, the notices board (rotation seconds, active chip),
the generator starts, the WhatsApp de-duplication choices, the elevators summary and the KPI tile's accessible name and tooltip (`sw-kpi`:
"מצלמה אחת מנותקת" for a tile of value 1).

**Allowed, with the reason in the guard:** the abbreviations `דק׳`, `ש׳` (generator log), `שנ׳` (camera tile), the unit symbol `B`, and the
generator run hours, which are always written with one decimal ("2.0 שעות").

**Words added to the count forms** (and `count_words.json` synced): זיהוי, התנעה, נפל, נדחה, the constructs התראת מים and דרישת תשלום, and the
English detection and class.

## Red first

Commit `505ae3f10` holds only the tests and the guard (the sources of the base):

| check | result on `505ae3f10` (PC, 15.12) |
|---|---|
| `node scripts/count_forms_check.mjs` (extended guard, empty reviewed list) | 49,728 texts, **121 findings**: 73 bare counts and 48 numbers beside a looked-up word or own plural helpers - among them every target of part 2 (Frigate tag, review hint, the three WisKey tooltip lines, the four helpers) |
| `tests/test_count_nouns_2670.py` | **5 failed**, 7 passed: monthly tickets "1 נפתח · 1 נסגר · 1 פתוחה", self-heal "1 חזר", pictures "1 נוצר · 1 נכשל", portal "1 התקבל · 1 נפלו", and 13 server texts with a bare count not yet reviewed |
| `tests/unit-count-nouns-2670.spec.ts` | **fails to load**: `src/i18n/core` has no export `oneOr` on the base, so none of its 5 tests runs (rc 1; PC, 15.12, same worktree switched to `505ae3f10` and back) |

Of the 48 source findings of the first run, 26 were not counts (a day name, a date or a name before a value, a value or a unit of the data, a
ratio); the guard was narrowed to skip them (rules above) rather than listing each one. The rest were fixed or allowed with a reason.

## Checks

Times are local (Israel). "PC" runs went through `run_heavy.sh`, in the row's own worktree.

| check | where, head | result |
|---|---|---|
| `node scripts/count_forms_check.mjs` | runner, `86cb84518` | rc 1: 0 findings, `count_words.json` out of date - synced in `9fb64fa7d` |
| same | PC, `e57bf2592` | **rc 0**, 49,741 texts, 0 findings |
| `node scripts/i18n_missing_keys.mjs --json` | runner, `86cb84518` | rc 0 |
| `scripts/gate/lint_backend.py --gate` | runner, `86cb84518` | rc 0 |
| unit config, whole (`playwright.unit.config.ts`) | runner, `86cb84518` | 6,662 passed, **2 failed**: `unit-count-forms-2660` (the word list sync, fixed in `9fb64fa7d`) and `unit-self-heal-2660` (expected the old "1 הועבר לטיפול", fixed in `e57bf2592`) |
| unit: `unit-count-nouns-2670`, `unit-count-forms-2660`, `unit-self-heal-2660`, `unit-door-windows` | PC, `e57bf2592` | **36 passed** |
| backend, the touched and related files (incl. `test_count_nouns_2670.py`, `test_count_forms_2660.py`, `test_health_report_char_2450.py`) | runner, `86cb84518` | **1,843 passed**, 2 skipped |
| backend, the files that read `count_words.json` or changed after it: `test_count_nouns_2670`, `test_count_forms_2660`, `test_health_report_char_2450`, `test_recording_certificate_2650`, `test_recording_proof_review_2641` | PC, `e57bf2592` | **237 passed**, 10 skipped |
| tsc app / tests / scripts, `eslint src`, `unused-exports --enforce`, `lazy-tags-check` | runner, `86cb84518` | **NOT_RUN** as a result: they ran before the guard, but their lines were not read before the runner went off; to repeat |
| 23 page specs: the 5 changed (`evidence-frigate-review`, `evidence-doorwin-295`, `ha-feed-counters-2570`, `evidence-bulk-reboot-2631`, `evidence-wiskey-messaging`) and 18 that show rewritten texts (Frigate control, intercom, self-heal, ONVIF, storage, notifications, insights, home, synoptic x2, notices, generator, elevators, WisKey stations and package, media players, MH4 fix, mapping assistant); desktop + tablet + mobile, `--retries=0` | runner, `e57bf2592` | **NOT_RUN**: cut off when the runner went off (about 18:09) |
| `scripts/bundle-budget.mjs --dir dist --enforce` | - | **NOT_RUN** (needs the build of the page step) |

A PC run of the static checks and of the page step was queued behind about ten other heavy jobs and withdrawn so as not to hold a slot
nobody would read; the scripts are ready (`vite build`, then the 23 specs with `SW_BASE_URL` on a free port, then the budget).

## Registry lines (for the lead; `management/*.json` not edited here)

- `management/tasks.json`, row `COUNT-NOUNS-2670`: state "done on its branch, waiting for a train"; branch `pilot/COUNT-NOUNS-2670`
  (from `pilot/TEXTS-FLAKES-2660` `760979bc5`); commits `505ae3f10` (red first), `86cb84518` (fixes), `9fb64fa7d` (word list sync),
  `e57bf2592` (self-heal spec), plus the commit of this note; change note `docs/changes/COUNT-NOUNS-2670.md`. Depends on TEXTS-FLAKES-2660
  (train together or after it).
- `management/test_catalog.json`, new: `frontend/tests/unit-count-nouns-2670.spec.ts` (unit, 5 tests: shared `oneOr` and the four helpers
  with the dual, the words the guard found, the rewritten texts, their English); `smplwise_vms/backend/tests/test_count_nouns_2670.py`
  (12 tests: the four server lines, the bare-count guard of the server texts, every reviewed entry says what it counts). Changed:
  `unit-count-forms-2660` (runs the extended guard), `unit-self-heal-2660`, `unit-door-windows`, `evidence-frigate-review`,
  `evidence-bulk-reboot-2631`, `evidence-doorwin-295`, `ha-feed-counters-2570`, `evidence-wiskey-messaging` (new words),
  `tests/fixtures/health_report_char_2450.json` (re-recorded).
- New contract file `contracts/count_bare_reviewed.json` (read by the guard and the server test).

## Open questions (built as recommended)

1. A line that counts several outcomes of one thing (rule alert counters, WisKey bulk result, plan editor changes): **built** as
   "label: number" (`נזרקו כשהתור היה מלא: 1`), which needs no gender; the alternative is a noun in every part, which makes long lines longer.
2. The door emergency result with one door reads "אושרו 1 מתוך דלת אחת": **kept** as one text; a separate text for a single door is possible.
3. The KPI tile (`sw-kpi`, shared) now reads its accessible name and tooltip in the count form ("מצלמה אחת מנותקת"). A tile whose label is a
   verb ("אושרו") reads "1 אושר" for one, as any text without a noun. **Kept** for every tile.
4. Two English entries in `msg/screens` have no Hebrew call site (`{ok} מתוך {total} אושרו`, `בוצע חלקית: {n} לא אושרו`): **listed** as
   reviewed; removing dead entries is a separate cleanup.
5. The health report characterisation of the base was stale (TEXTS-FLAKES-2660 changed "# גיבויים" to "גיבוי אחד" and "# קריסות" to
   "קריסה אחת" without re-recording it), so `test_health_report_char_2450` was red on the base; **re-recorded** here together with this
   row's lines.
