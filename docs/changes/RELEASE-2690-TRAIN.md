# RELEASE-2690-TRAIN - Tenant Relations, phase 1A, on one integration branch

Prepared on 2026-12-16. Branch `release/2690-all` (local `train/2690-all`, worktree `C:\cloude\wt-train-2690`; `frontend\node_modules`
is a junction to the main checkout, removed only with `cmd /c rmdir`), cut from `release/2670-all` (the 2.67 train) at `5b6464cdf`.
Twelve rows of `CR-TENANTS-2690` merged with `--no-ff`, in the change request's waves; GATE, LINK and ANDROID merged twice and PAGE three
times (each moved after its first merge), BOARD twice; then `release/2670-all` again at `b0310cbcc` (`0154339cd`), at `bb09d3ad7`
(`2413ea8b8`) and at `6696a14fd` (`e6d53d586`: 2.66.0 merged into 2.67). No install, no site or device contact. Rows FILE and PRIVACY are built on top of this branch later.

## State and next step

**State (17.12 evening, section 9.4): released as v2.69.0 under the owner's standing approval - tag `v2.69.0`, `main` and `addon`
in one atomic push. The full gate's run 3 (`tr2690r3` at `399bc5b1c`) was red only by 32 test failures, all fixed on the train
(section 6); the targeted re-run `tr2690r4` at `2fb02bfd9` was red only by the shipped UI's build stamp, closed by the release
rebuild; the targeted gate `tr2690r5` at the release head `f9160b3de`, anchored to run 3, was green (section 9.4). No install, no
restart.** The states below are kept for the record.

**State (17.12, section 9): the release prep is done - version 2.69.0, its CHANGELOG section, the API inventory, the registry of the
train's rows, and `smplwise_vms/www` rebuilt on the PC and committed (`www-public` and `www-resident` came out of the build
byte-identical to the committed ones). The PC's `release_check.py` on the pushed tree: ready but for the tag. Next: the targeted re-run `tr2690r4`
ran at `2fb02bfd9`, before the release commits - read it, then the last check on the release head (the release check with the
rebuilt UI runs there); green -> tag `v2.69.0`, main, addon, INBOX line (standing approval); no install, no restart.** The state below is kept for the record.

**State on 2026-12-17 (before the release prep): the full gate's run 3 (`tr2690r3` at `399bc5b1c`, no hard failure) left 32 test failures and 3 flakes; all
32 are fixed on the train (section 6, "The full gate, run 3, and its fixes") and the targeted re-run (`tr2690r4`,
`release_gate2.sh release/2690-all --after ...399bc5b1c.json`) was started on the runner. The shipped UI (`www`) is NOT rebuilt
for the two frontend fixes (`npm run build:addon` belongs to the release), so that run's release check fails on the build stamp
until the release rebuild.**

Next step: read `~/smplwise-results/gate2_2690_tr2690r4.log`; then rebuild the shipped UI at the release and run
`scripts/release_check.py` on the runner. The text below is the state before run 3.

**State: every Tenant Relations row is merged, the module's migrations are renumbered to follow 2.67 (0243-0248, contiguous), the
merged tree's static gates are clean, and the PC lanes ran on the final tree (section 5): what they found - in the merge and the
rows' own defects - is fixed on the train, and so is every item of the runner's results on the rows' heads (section 5, the last
table); what was red on the 2.67 base itself is listed in section 7 (gone after the merge at `6696a14fd`, but the release-time rows). The runner job ran once, at `81a3503ce`: its one red of the
train (a race in the messages spec) is fixed, the rest is the 2.67 base or made at the release (section 6). Not tagged, not
published; this is not a release.**

Next step:
1. Read the runner job's second result (queued at the new head, section 6) and fix on the train what it finds.
2. Merge the rows' next rounds when they land (fetch, merge with `--no-ff`, push fast-forward only). Still open on LINK's side: L3's
   route side - the download count at the stream start is placed by the gate's rule, but its own refusal is not yet honoured.
3. FILE and PRIVACY build on this branch; PRIVACY's migration takes the next free number (0249 today).
4. If 2.67 gains a migration before this module ships, the module's six migrations move up again (section 3).

## 1. Contents

| wave | row | head merged (checked after a fetch) | merge | what | migration |
|---|---|---|---|---|---|
| 1 | `TENANTS-CORE-2690` | `1ffc073bf` | `7171c8c08` | the module's foundation: apartments on the floors, resident cards, the activity log, settings, backup lists, export cells | 0250 -> **0243** |
| 2 | `TENANTS-WA-2690` (`pilot/TENANTS-WAFIX-2690`) | `473df2473` | `1b724c296` | the residents' two WhatsApp uses on the shared number, with the review fixes (contains `pilot/TENANTS-WA-2690` at `82296bf5a`). **The review-fix branch has not been approved on the test server** | - |
| 2 | `TENANTS-STRUCT-2690` | `9b460792a` | `6784b116a` | the building structure editor and the file import | - |
| 2 | `TENANTS-RESIDENTS-2690` | `77bc38565` | `7204fd743` | the residents screen | - |
| 2 | `TENANTS-GATE-2690` | `204f78092`, then `bbbfba9d4` | `e2fc14d2d`, `b83902540` | the residents' gate: building links, pairing, paired phones, the limiter; rounds 1-4 of review fixes | 0251 -> **0244** |
| 2 | `TENANTS-BOARD-2690` | `fbaea35c5`, then `27e5df530` | `34d06213a`, `66e6072a8` | the notice board as the category's tab, the site kind and its vocabulary | - |
| 3 | `TENANTS-PAGE-2690` | `a6eafa210`, then `217b32591`, then `b1315fbe2` | `1cd2fe134`, `e3821f8e3`, `5b2521d11` | the residents' page: its own bundle, pairing, home, settings, offline | - |
| 3 | `TENANTS-MSG-2690` | `b345660e6` | `0f2e879b9` | messages to residents: audience, preview, delivery, receipts, reminder | 0252 -> **0245** |
| 3 | `TENANTS-LINK-2690` | `be2c3d972`, then `a772394de` | `d3498d4e8` (+ `3e3f7b662`), `5763466e6` (+ `c82bb3396`) | the building's app link, sending it, the download page and the release offer | 0255 -> **0248** |
| 4 | `TENANTS-INBOX-2690` | `616bbd7ba` | `ba757c70a` | residents' inquiries: the inbox, replies, canned replies, "open a service ticket" | 0253 -> **0246** |
| 4 | `TENANTS-PAY-2690` | `6ddc13afa` | `718d07272` | payment demands, per-apartment state, "I paid", approval, reminders, export | 0254 -> **0247** |
| 4 | `TENANTS-ANDROID-2690` | `31f10b0a6`, then `d1161aacb` | `5bae05013`, `aa3f82070` | the residents' Android app (rounds 1-4; round 4 the live site switch) | - |
| 5 | `TENANTS-FILE-2690` | `6625ec899` (built on the train at `872f55cd5`) | `25697fb79` | the resident's file and the apartment's file: six parts, paged; the logged reveal and export, one per-user window | - |
| 5 | `TENANTS-PRIVACY-2690` | `aa5c3f36a` (built on the train at `872f55cd5`) | `fe7bf1016` (+ FILE's merge notes M1-M4) | privacy requests ("my data" copy, erasure), the retention pass, the backup lists | **0249** (made on the train) |
| 6 | `TENANTS-ANSWERS-A-2690` | `30794b704` (built on the train at `872f55cd5`) | `82874cd87` | the owner's answers, part A: settings, the join limits' defaults, the administrator's one-time join code | **0250** |
| 6 | `TENANTS-ANSWERS-B-2690` | `d7d919fb7` (built on the train at `872f55cd5`) | `3ca056fa0` (+ `c43a069ee`, `c1785102f`) | the owner's answers, part B: the note of "I paid", structure editors and merging, the import's consents, the resident on a ticket, the alarm statistics' thresholds, canned-answer editing, the names before sending | **0251** (0250 on the branch) |

Every row head matched the expected one after a fetch before its wave and again before the renumbering. GATE moved once, to
`bbbfba9d4` (round 4: G1, G2/G4 and the limiter's side of LINK's L3 through one placement rule `_place`, G5), and was merged again.
ANDROID moved once, to `d1161aacb` (round 4: a pending site move honoured at every entry, the mark first, failed deletes fail, the
isolated host, every release build guarded), and was merged again; its branch also merges LINK at `be2c3d972` (`52d513f47`), the same
commit the train already holds, so nothing came twice. LINK moved once, to `a772394de` (round 3: L1 `static_net` on the file route, L2
six slots / two per building link / IPv6 by /48, the byte cap, reader, deadline, replacement). PAGE moved twice, to `217b32591` (the
follow-up review P-L1 to P-L3 and the gate's G3: a short 429 is waited out and sent once more) and to `b1315fbe2` (P-I4: the
settings state starts empty for the next person after a sign-out; `ctx.generation` for later rows). BOARD moved once, a fast-forward
to `27e5df530` (its change note and the two Linux baselines of the switched-off board). Each was merged again.

Train commits after the merges: `666704767` (migration numbers), `36421a553` (the merged tree's static gates), `64cf5f5b8` (the API
inventory re-made, 2128 routes under `/api/v1`); ANDROID's round 4, LINK's round 3, the download probe and PAGE's follow-up after them (`aa3f82070`, `5763466e6`, `c82bb3396`,
`e3821f8e3`), PAGE's P-I4 (`5b2521d11`) and what the PC lanes found (`f3ee1e053`, section 2); `release/2670-all` at `b0310cbcc`
(`0154339cd`: no common file, no migration; the generated types, the wire ratchet 892, request-strict and route coverage unchanged, so
nothing was generated again); the second round of the PC lanes (`5ab4313a8`, `362501bf1`, `df8fc5d1f`, `2e2a11ad9`, `f19d15e2b`,
section 2); `release/2670-all` at `bb09d3ad7` (`2413ea8b8`: SUPPORT-WINDOW-READCONN-2670 - one common file, `main.py`, merged by
itself: the 2.67 shutdown step beside the train's; the generated types, the wire ratchet 892, request-strict and route coverage
unchanged); BOARD at `27e5df530` (`66e6072a8`); the runner's results on the rows' heads (`2106bb00d`, section 5); the runner's first run (`9c41909a3`, section 6);
`release/2670-all` at `6696a14fd` (`e6d53d586`, after the 2.66 merge into it was pushed - the lead's word): 2.66.0, READCONN rounds 1
and 2, DEVICES-LIVE-REDS, F401, the handover card and the tab lists. No conflict; four common files merged by themselves - `main.py`
(the 2.67 shutdown step's new name), `gate_always_run.json` (2.67 now lists its four package-walking files; the train's tenants lines
kept), `test_mfa_stepup_gates_2490.py` (2.67's `recording_proof._answer` line beside the rows' lines), `count_forms_check.mjs`. The base
adds no migration: the module keeps 0243-0248 (248 files, no number twice). `gen_wire_types --check`, the wire ratchet 892,
request-strict and route coverage unchanged; `migration_downgrade_check --from v2.66.0 --to HEAD` PASS; `count_forms_check` 0 findings.
`test_count_forms_2660` (2.66's server guard, first run on the train here) was red on one STRUCT text - fixed in `16b924f1b`
(section 2).

## 2. Conflicts and decisions

Every conflict was read on both sides with both change notes; no side was taken blindly. The generated files were re-made on the merged
tree instead of being resolved by hand: `frontend/src/i18n/lang/en.ts` (`frontend/scripts/i18n-split-langs.mjs`) after every merge that
touched it, `contracts/API_INVENTORY.md` (`scripts/api_inventory.py`) after CORE and once at the end.

| merge | file | decision |
|---|---|---|
| CORE | `services/backup.py` | the 2.67 lists (support windows, evidence links) kept; the module's `NEVER` and `SETTINGS_KEEP_PREFIXES` appended as unions |
| CORE | `shell/nav.ts` | the 2.66 `NO_DEMO_HREFS` set kept; the module's settings address joins it |
| WA | `tests/messaging_registry_isolation.py` | `LAZY_MODULES` / `LAZY_MODULE_KEYS`: the shift summary (2.67) and the residents' module, both |
| STRUCT, RESIDENTS, GATE, MSG, LINK, INBOX, PAY | `routers/__init__.py`, `scripts/gen_wire_types.py`, `tenants/shell.ts` `TENANTS_SCREENS`, `resident/sections.ts` | every row's line once, in wave order (a branch's older copy of another row's line dropped) |
| GATE, PAGE, LINK, INBOX | `tests/gate_always_run.json` | the union, one line per file (LINK's core line joins both reasons) |
| BOARD | `i18n/tenants.ts` + English pack, `unit-tenants-core-2690` "the tabs" | both sides (BOARD's mixed column, STRUCT's structure words; STRUCT's lists with BOARD's two address lines) |
| BOARD | one reader of the site kind | `routers/tenants.py` summary, `routers/tenants_structure.py` (two reads), `services/tenants/wa.py`, `gate_links.public_face` all read `vocabulary.site_kind` (held by `test_no_other_server_module_reads_the_site_kind`); the server table gains "structure"; the residents screen takes its unit word, its count and its "no residents" from `tenantsWordFor` with the building's kind |
| MSG with PAGE | the page's sections | `sections.ts` takes side-effect imports only, so the messages feed registers itself at import; its stylesheet moves to the page's entry `main.ts` (the node unit run imports the sections and cannot load a `.css`); the pinned home parts gain `['messages', 10]` |
| LINK with GATE | `gate_app.py`, `gate_limits.py` | no text conflict; checked against the reviews' "What to keep" (the lead's six points): the download rule only reads `download_net` and counts it when the file streams; the rest of `_handle` is GATE's; `_forward` is LINK's, called inside GATE's `try/finally` with `outer_receive=receive`; `_feature` keeps LINK's module stamp with GATE's closed list; `gate_limits.py` is GATE's file plus `download_net` 30 an hour |
| LINK | `wire/` | LINK's rename to `wire/tenants_devices.py` (closes the four `test_wire_routers_e_2480` failures) with GATE's `wire/tenants_resident.py`; LINK's removal of the gate-link route (closes `test_get_routes_read_conn`) |
| LINK | `test_tenants_gate_2690` health test | GATE's version (`prefix_ignored`) |
| LINK | English ratchet | LINK's operator screen had 26 Hebrew literals outside `tr()`: its reason / blocker / package-problem tables are read through `tr()` when drawn, and `formatBytes` uses the shared `format/bytes.ts` formatter |
| LINK (approved small change) | download page | a "slow down" (429) or "busy" (503) answer of the release offer reads "נסו שוב בעוד רגע." / "Try again in a moment." with a retry key, not "no app"; unit and page tests in both languages |
| INBOX with PAGE | `resident/dom.ts` | the lead's directive: the page's attribute allow-list gains `value`, `selected` and `rows` (the inquiries tab's apartment picker and text boxes) and the page's unit spec checks the three; nothing else widened |
| INBOX with PAGE | `resident/api.ts` | the request-id lines (`REQUEST_ID_RE`, `write()`) are byte for byte the same on both rows; the train has PAGE's file |
| PAY | pins | `test_the_registries_exist_and_are_empty` checks the exact lists (file parts `inquiries, payments, messages`; gate routers `gate_messages, gate_inquiries, gate_payments, gate_download`); "the tabs" checks the five screens and six tabs; `test_me_names_the_payments_feature` loses its xfail (LINK's feature-name fix is merged) |
| LINK round 3 | `gate_app.py` | no text conflict; the `download` branch keeps both of LINK's lines, `checks = [("static_net", net)]` (counted) and `over = [("download_net", net)]` (read), as LINK's note and the lead ask; both go through the gate's round-4 placement |
| LINK round 3 | `docs/changes/TENANTS-LINK-2690.md` | the row's round-3 header with the train's migration number |
| PAGE follow-up | `unit-resident-2690` allow-list | the train's list (with `value`, `selected`, `rows`); the page's "they join at the INBOX merge" note dropped. `api.ts`: the 429 hunks only, the request-id lines still byte for byte INBOX's |
| LINK (the lead's extension, `c82bb3396`) | download page + gate | the press asks the file address with `HEAD` first; "slow down" (429) or "busy" (503) shows "נסו שוב בעוד רגע." / "Try again in a moment." instead of the browser's failed download. A GET with `Range: bytes=0-0` would be a 206 that opens the address and counts the hour budget, so the gate got `HEAD /app/file/{ticket}`: the download's checks (`_checked`, shared) and whether a slot is free (`_Downloads.free`, the rule `enter` uses) - 200 / 429 / 404, no slot taken, no open, delivery or byte counted; the edge streams and counts `download_net` only for the GET. Tests in `test_tenants_link_2690`, `unit-tenants-link-2690`, `evidence-tenants-invite-2690` |
| ANDROID round 4 | all | no conflict; the merged tree differs from the train only in `mobile/android-shell`, `tests/test_tenants_android_2690.py` and two documents |
| ANDROID | gate page policy | no conflict; `img-src 'self'` (with the base's `blob:`, unchanged since 2.67), no gate answer redirects off its own origin |
| GATE round 4 | `gate_app.py`, `gate_limits.py` | no conflict; LINK's `download_net` read goes through `admit(also_over=...)` and so through `_place` like every other key; its count when the file streams is placed by the same rule (one new key). Honouring that count's own refusal is LINK's L3 route side, in LINK's next round |
| PAGE P-I4 (`b1315fbe2`) | all | no conflict (the page's `app.ts`, `registry.ts`, `section-settings.ts` and its page spec). Every section, the inquiries tab included, calls the gate through the page's one `resident/api.ts`, so G3's retry covers the inquiries too; the train's file is byte for byte PAGE's, and its request-id lines are INBOX's |
| PAGE | release check | the residents' page row (`www-resident`) of `scripts/release_check.py`, its `.dockerignore` line and build-stamp inputs came in; the page bundle is built and committed at the release, so `test_release_check` and `release_check.py` stay red on that row until then - intended, the page is not built here |

The English ratchet `docs/i18n/EN_RATCHET.json` `keptTotal` is **953**: 2.67's 951, CORE's one and RESIDENTS' one (each an
`i18n-keep` word list); `scripts/i18n_missing_keys.mjs` reads `keptLiterals` 953, hard-coded Hebrew 0, after every later merge.

### The merged tree's static gates (`36421a553`)

On the 2.67 base each is clean; the rows were cut before them or did not run them, so the train met them first. Fixed in the code, no
baseline raised:

* **Count forms** (`scripts/count_forms_check.mjs`, read by `unit-count-forms-2660`): 24 findings, now 0. New count words (דייר, עסק,
  טלפון, מצומד; resident, business, phone, number; `count_words.json` re-synced for the server); the inbox's "{failed} תמונות לא נמחקו"
  writes its feminine noun; structure `plan.removed` / `plan.blocked` and the mixed site's `residentsCount.m` read as totals
  ("יוסרו: {n}", "נשארות (יש בהן {cards}): {n}", "דיירים ועסקים: {n}", in the client, in `vocabulary.py` and in the two tests that name
  the mixed word); four texts reviewed in `contracts/count_bare_reviewed.json` (a name, the site's unit word, message recipients); the
  checker's lists name "takes" (a verb), two arc radii of `map/sw-plan-canvas.ts` and the unit word before a unit's label - the module
  keys its words by site kind (`unit.r`), so the key `r` now holds counted words.
* **Unused exports** (`unused-exports.mjs --enforce`): 16 outside the baseline, now none. The payments screen's reference field uses
  `REFERENCE_MAX` (it wrote 40 by hand); fifteen declarations used only in their own file lose `export`.
* **Design ratchet** (`design_ratchet.py`): scroll-container 14 against 13 - the payments screen's capped floors / units / kinds choice
  inside the new-demand dialog is a "picker" on the reviewed allow-list.

### Found by the PC lanes (`f3ee1e053`)

* **Export cells** (`test_every_tenants_file_that_writes_an_export_goes_through_the_cell_guard`, row CORE): STRUCT and PAY were cut
  before CORE added the test. PAY's CSV export called the tickets helper `csv_cell` directly - the same guard, not through the module's
  `export_cells`; it now writes `export_cells.row(line)` (byte for byte the same file). STRUCT's import reads a CSV (`csv.reader`) and
  writes no file: it is named in `EXPORT_READERS`, and the test checks that every listed reader still reads a CSV and holds no writer,
  no spreadsheet library and no CSV answer - a reader that starts writing is named again. Every other module keeps the full rule.
* **tsc** (app): PAY's screen had a private `lang()` method, which shadows `HTMLElement.lang` (a string property): tsc refused the
  class (TS1238 / TS2345 / TS2416) and the element's `lang` read as a function at run time. Renamed `textLang()`. The same error is on
  PAY's branch.

### Found by the PC lanes, second round

The backend lane ran every tenants file and the neighbours one file at a time; the frontend lane ran tsc, eslint, the whole unit suite,
the builds and the tenants / residents' page specs on three projects. What it found in the merge:

* **The import's "card rights without numbers" test** (`5ab4313a8`, STRUCT after CORE's review M3: a holder of `tenants.manage` is never
  bound by the committee's settings). The test gave the manager role and expected the committee rule; it now binds a custom role with
  `tenants.view`, `tenants.manage` and `tenants.structure` - the rule it means (the phones refused, the row without a phone created, the
  audit names the cards) - and checks the administrator's preview is not refused.
* **The messages estimate test** (`362501bf1`, MSG after WAFIX: the residents' ceiling, default 70 %, at most 75 %, binds the urgent
  messages too). The test sets the ceiling to 75 % and expects the urgent estimate inside it.
* **The operator app's global unit guards** (`df8fc5d1f`). The rows were tested alone; eleven unit failures on the merged tree, each fixed
  where the guard points, none relaxed: date inputs carry `lang=${dateInputLang()}`; `sw-state-panel` takes `icon` first (the inbox's
  "no right" panel gets `lock`); money, periods and the inbox times use `localeFor` / `uiLocale` (no `he-IL` literal, no
  `documentElement.lang`); the residents' panels slide in by transform only (OVERLAY-FADE-2520); the structure editor's two inline
  confirmation boxes are listed in the modal-stack guard with their reason; the tenants area joins `TAB_SECTIONS` (TABSET-293) and the
  tabs list; the residents list reads GATE's generated `TenantCardDevices` (FE2-14). Pins follow the merged behaviour (the area's first
  tab per right, "לוח אחד", the chairperson's tabs).
* **The residents' page, the lead's three decisions** (`2e2a11ad9`):
  1. Hebrew in `src/resident` lives only in `text.ts` or in a `{ he, en }` pair whose English is not empty and has no Hebrew; the test
     finds every pair (more than 100), checks it, and checks that no Hebrew is left anywhere else (templates, `innerHTML`, template
     literals). The rule and its reason head the test; the download page's table is rewritten as pairs.
  2. One `publicFetch` in `api.ts` sends `credentials: 'omit'`; the credentials rule allows `'same-origin'` and `'omit'`, in `api.ts`
     only. The download page's `HEAD` probe and its three calls go through it, and a page test sets a cookie for the site and checks
     that `/home/d` carries it while the download page's requests carry none. The request-id lines of `api.ts` stay byte for byte
     INBOX's; the four retry parts after a 429 stay.
  3. The page takes generated types only as `import type` from `../api/generated/wire-tenants-resident`, in `api.ts` only; `Me` is
     defined from `ResidentMe`; the build test keeps the isolation. `update_available` (CR 8.1's `TenantDevice`) is not in GATE's model:
     the residents' screen shows `false` until it arrives - a follow-up for GATE.
  The download page was never mounted: LINK wrote it and PAGE's registry has the entry-page slot, each row left the mount to the other.
  It registers itself as the entry page of `/<prefix>/d` and `sections.ts` imports it.
* **The page specs** (`f19d15e2b`, `2106bb00d`). Most of these were red at the rows' own heads too (checked by
  building PAY's head `6ddc13afa` on the PC and running its own specs; STRUCT's code is the same as at its head `9b460792a`), not
  made by the merge:
  * structure: "merge" was disabled for every unit - the floor panel looked for the selected unit with `indexOf` in a list that
    `this.floor` builds afresh on every read, so it never found it. It looks by key now (a product bug, not only a test);
  * payments: a long demand title pushed the period picker out of the building panel (the residents' headings are unshrinkable by
    design; the payments screen's title now gives way with an ellipsis, its whole text is its `title`, and the picker keeps its width);
  * payments, the unit card on a tablet and a phone (no scrolling in a control screen - the screen is fixed, not the test): with the
    treasurer's decision the card was 50 px (tablet) and 63 px (phone) taller than its panel. Its hints were `<p>` elements with the
    default margins, the closing mode line sat after a spacer element (one more gap), and on a tablet or a phone the decision has the
    room of the building's mode line: that line is said in the list of rows that wait and stays on a view-only card;
  * payments spec: it measured "nothing scrolls" while the panels were still sliding in (the residents' spec waits with `settle()`, now
    this one too), and opened the same address twice, which is only a hash change - the second answers were never asked (it starts
    from a blank page now);
  * residents' payments spec: after a reload the page opens on the tab it was left on (PAGE keeps the tab); the test waited for home.
    It now checks that the payments tab is in front and says the building turned it off, then that with no feature the page opens on
    home with no payments tab.
  * The residents' page spec (made red by the train's mount of the download page, not by a row): PAGE's spec opened the page at
    `/home/d#<link>`, which showed the page only while nothing was mounted on the entry slot. `/home/d` is LINK's download page now; the
    spec opens the page at its own address `/home/#<link>`, and a new test follows the real way in: the link opens the download page
    (with the building's name, no first screen yet), and its "continue in the browser" key (`/home/#<link>`) opens the first screen.
  * messages spec, "who, what, who gets it" (red at MSG's own head on the runner too, three sizes): it expected two WhatsApp
    recipients for an audience of a WhatsApp user, an app user and a unit without a phone. The 2 was left from the spec's first audience
    (two WhatsApp users) when the audience became a floor and a unit; under `unpaired_or_urgent` the app user gets WhatsApp only for an
    urgent message, and the template is not urgent - its own mock answers 1. It expects 1 now, and with it the estimate line showed a
    text defect: the count form for one read "הודעה אחת וואטסאפ". The line reads "{n} הודעות בוואטסאפ" now ("הודעה אחת בוואטסאפ");
    the English line is keyed and unchanged; `count_forms_check` 0 findings, `i18n_missing_keys` as before;
  * payments spec, the deletion: it measured at the notice, while the deletion's reload was still under way (4 px for that moment on a
    busy PC); it waits for the next demand to open first;
  * structure spec, the quick start: it read the request list right after the press, before the dry run was sent (the runner's
    `wiz.body` of undefined); it waits for exactly one dry run first.
* **The server's count form for one** (`16b924f1b`, found by 2.66's `test_count_forms_2660`, run on the train after the 2.67 merge):
  STRUCT's refusal "ביחידה {n} כרטיסים" - a number right after a noun reads as its label ("ביחידה 1"), so the count form never applied
  and one card read "ביחידה 1 כרטיסים". It reads "ליחידה יש {n} כרטיסים. יש להעביר כל כרטיס ליחידה אחרת לפני ההסרה." now ("ליחידה יש
  כרטיס אחד"). Red: 88 passed, 1 failed; green: 89 passed; `test_tenants_structure_2690` 33 passed.
* **gate_always_run** (`f19d15e2b`): ANDROID, BOARD and LINK each brought a test that walks the package or the repository
  (`test_tenants_android_2690.py`, `test_tenants_board_2690.py`, `test_tenants_link_2690.py`); each is listed with what it pins.

Recorded, not changed: the kind-specific unit word of some row texts (`'{n} {units} נבחרו'`, `'{n} {units} חדשות'`) does not take the
count form for one (the word is a value, not part of the text) - a follow-up for MSG / STRUCT, not caught by any check.

## 3. Migration numbering

The change request reserved 0250-0259; 2.67 ends at 0242 and the release check and `test_migrations_263_upgrade` require a contiguous
sequence. In the block's order (`666704767`):

| row | branch file | train file |
|---|---|---|
| CORE | `0250_tenants_core.sql` | `0243_tenants_core.sql` |
| GATE | `0251_tenants_gate.sql` | `0244_tenants_gate.sql` |
| MSG | `0252_tenants_messages.sql` | `0245_tenants_messages.sql` |
| INBOX | `0253_tenants_inquiries.sql` | `0246_tenants_inquiries.sql` |
| PAY | `0254_tenants_payments.sql` | `0247_tenants_payments.sql` |
| LINK | `0255_tenants_link.sql` | `0248_tenants_link.sql` |

Every reference follows: the files' headers, the code comments, the tests that read a file by name or check the applied number, the row
notes and section 16 of the change request. PRIVACY joined as `0249_tenants_privacy.sql` (written on the train's numbering, no renumbering needed); 2.67.0 as published adds no
migration, so the module is 0243-0249. **If 2.67 gains a migration before
this module ships, the six move up again.** A development or test database that ran a row build keeps the old numbers: delete it (every
statement is `IF NOT EXISTS`, so a renumbered copy runs harmlessly, but the recorded numbers differ).
`migration_downgrade_check.py --from origin/release/2670-all`: PASS (0244's triggers on settings are "not compatible" and carry their
rollback note).

## 4. Checks without the heavy queue

On the merged tree, after the last merge: `gen_wire_types.py --check` 0; `wire_ratchet.py` 892 = baseline; `request_strict_ratchet.py` 0;
`wire_route_coverage.py` 0; `i18n_missing_keys.mjs` kept 953, hard-coded 0, gap 4, placeholder 1 (as 2.67); `count_forms_check.mjs` 0
findings (51,676 texts); `unused-exports.mjs --enforce` OK; `lazy-tags-check.mjs` OK; `api-client-check.mjs` 0; `design_ratchet.py` no
count above the baseline (run with `PYTHONUTF8=1` on Windows - without it one file is read in the system code page and a count moves);
`migration_downgrade_check.py` PASS.
`ruff check` (the blocking F lane) on the 97 changed backend Python files: 30 findings, all F811 in `tests/test_mfa_stepup_gates_2490.py`
- the same 30 on the 2.67 base (pytest fixtures imported by name; ruff 0.17.5 on the PC); the rows' change adds two dictionary lines
there. Everything else passes, the changed scripts included.

## 5. The PC lanes

Every heavy step went through the PC's heavy-command queue (`run_heavy.sh`), one file at a time, Playwright with `--workers=2`. Backend
counts are read from pytest's progress lines (the lane's `-q` with the project's `-q` hides the summary line).

**Backend** (`.venv` Python 3.12, one file at a time; first round on `e3821f8e3` + `f3ee1e053`, the files the second round touched run
again on the final tree):

| file | result |
|---|---|
| `test_tenants_core_2690.py` | 45 passed (first round 44 passed, 1 failed: the export cell guard, fixed in `f3ee1e053`) |
| `test_tenants_gate_2690.py` | 46 passed |
| `test_tenants_gate_attacks_2690.py` | 76 passed (the opt-out test runs here) |
| `test_tenants_link_2690.py` | 107 passed, 1 skipped (a symbolic link cannot be made on this Windows account) |
| `test_tenants_wa_2690.py`, `test_tenants_wa_budget_2690.py` | 32 passed; 13 passed |
| `test_tenants_structure_2690.py`, `test_tenants_import_2690.py` | 33 passed; 31 passed (first round 30 passed, 1 failed, fixed in `5ab4313a8`) |
| `test_tenants_residents_2690.py`, `test_tenants_board_2690.py` | 23 passed; 9 passed |
| `test_tenants_messages_2690.py`, `test_tenants_inquiries_2690.py` | 40 passed (first round 39 passed, 1 failed, fixed in `362501bf1`); 42 passed |
| `test_tenants_payments_2690.py`, `test_tenants_android_2690.py` | 37 passed; 21 passed |
| neighbours: `test_wire_routers_e_2480`, `test_tickets_s4_wiring`, `test_janitor`, `test_backup`, `test_backup_sensitive`, `test_error_contract_inventory_2490`, `test_singletons_registered`, `test_build_guards_2438`, `test_count_nouns_2670`, `test_messaging_accounts_runtime`, `test_wa_policy_295`, `test_routers_table_2440`, `test_wire_drift_2550` | 134, 39, 12, 8, 32, 7, 4, 12, 12, 10, 11, 10, 15 passed |
| migrations: `test_migrations`, `test_migrations_263_upgrade`, `test_migration_downgrade_check`, `test_water_meters_s1` (the migration-number test) | 7, 2, 29, 1 passed |
| `test_get_routes_read_conn.py` | 811 passed, 2 failed on `b0310cbcc` (the 2.67 base's support-window routes); after the base merge at `bb09d3ad7` (SUPPORT-WINDOW-READCONN-2670): **813 passed** |
| after the base merge: `test_support_window_2670`, `test_singletons_registered`, `test_migrations` | 61, 4, 7 passed |
| `test_mfa_stepup_gates_2490.py` | 20 passed, **1 failed - the 2.67 base** (section 7), the same after the base merge |
| `test_gate_always_run.py` | 18 passed, **1 failed - the 2.67 base's four files** (section 7), the same after the base merge; the train's three are listed |
| after the base merge at `6696a14fd` (`e6d53d586`, `16b924f1b`), one file at a time: `test_gate_always_run`, `test_mfa_stepup_gates_2490`, `test_get_routes_read_conn`, `test_migrations`, `test_migrations_263_upgrade`, `test_migration_downgrade_check`, `test_water_meters_s1`, `test_support_window_2670`, `test_singletons_registered`, `test_tenants_core_2690`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_count_nouns_2670` | **19, 21, 813**, 7, 2, 29, 19, 70, 4, 45, 46, 76, 12 passed - **0 failed**: the base's mfa and gate_always_run failures are gone with 2.67's own fixes |
| `test_count_forms_2660` (first run on the train) | red 88 passed, 1 failed (STRUCT's refusal text) -> green **89 passed** after `16b924f1b`; `test_tenants_structure_2690` 33 passed |
| `test_pdf_ligatures_2660` | skipped on the PC (no `fpdf` in its Python) - NOT_RUN here |
| `test_release_check.py` | 2 passed, 1 failed: three rows red - `www-resident` (intended), the shipped UI's build stamp and the version tag (both made at the release) |

**Frontend** (the final tree, `f19d15e2b`, lane 4): tsc app / tests / scripts 0 (tests again on `2106bb00d`: 0); eslint 0; the whole unit suite **6858 passed,
34 skipped, 0 failed** (first round: 11 failed - section 2); `vite build` and the bundle budget pass (the entry 662.6 KB gzip, within
the 699,000-byte budget); the residents' page build passes; the tenants and residents' page specs (11 files) on desktop, tablet and
mobile without pixels (`--ignore-snapshots --retries=0`): **273 runs - 266 passed, 3 skipped, 4 failed**: MSG's "who, what, who
gets it" on the three sizes and the payments deletion on desktop (measured at the notice, during the deletion's reload: 4 px for that
moment; 4 of 4 alone). Both fixed in the specs (section 2), with the structure quick start's wait and the estimate's text; after a
rebuild: the messages, shell, payments and structure specs on the three sizes **81 passed, 0 failed**, `unit-tenants-messages-2690`
7 passed, `count_forms_check` 0 findings, `i18n_missing_keys` kept 953 / hard-coded 0. Earlier: lane 2 (before the unit card and the
page-entry fix) 256 passed, 11 failed; the residents' page spec after its fix 45 passed. So on the last tree every one of the 273
runs passed in lane 4 or in the run after it, which took every spec file changed after lane 4 whole.

**Static checks on the final tree** (no heavy queue): `i18n_missing_keys.mjs` kept 953, hard-coded 0; `count_forms_check.mjs` 0 findings
(51,676 texts); `unused-exports.mjs --enforce` OK; `lazy-tags-check.mjs` OK; `design_ratchet.py` no count above the baseline (scroll
containers 13). The backend did not change after the base merge except `tests/gate_always_run.json`, so the wire checks of section 4
stand.

### The runner's results on the rows' heads, closed on the train

The lead's list of the runner's runs on the row heads (some of them older heads), each checked on the train before the train's own
runner job:

| on the heads | on the train |
|---|---|
| `smplwise.wire.tenants_devices` missing (4 wire tests on GATE, LINK, INBOX) | closed: LINK's rename is merged (`wire/tenants_devices.py`); `test_wire_routers_e_2480` 134 passed |
| `GET` gate-link not on the read-connection allow-list | closed: LINK's removal of that route is merged; `test_get_routes_read_conn` 813 passed after the base merge (its two earlier failures were the 2.67 base's support-window routes, fixed there) |
| migrations not contiguous | closed: 0243-0248 (section 3); `test_migrations`, `test_migrations_263_upgrade`, the release check's "migrations contiguous" pass |
| the residents' spec red on scrolling (LINK 17/33, PAY 17/48) | the residents' screen on the train is RESIDENTS' final head with the train's fixes; `evidence-tenants-residents-2690` passes all 36 runs (12 tests on desktop, tablet and phone) on the PC with nothing scrolling. Those heads carried an older copy of the screen. The Linux run with pixels is in the train's runner job |
| LINK `2357b9f7f`: tsc in `download-page.ts`, 13 unused exports, px-literal 25506 -> 25508, two i18n ratchet failures | closed: tsc app / tests / scripts 0; `unused-exports.mjs --enforce` OK; `design_ratchet.py` px-literal 25506 (the baseline); the whole unit suite, the English ratchet included, passes |
| STRUCT `9b460792a`: 4 unused exports; evidence 5/24 red (`wiz.body` undefined) | the exports closed in `36421a553`; "merge" disabled for every unit fixed in the screen (section 2); `wiz.body`: the quick-start test read the request list right after the press, before the dry run was sent - a race a slower machine loses; it now waits for exactly one dry run. `evidence-tenants-structure-2690` passes all 24 runs on the PC; the runner job runs it on Linux |
| PAY: evidence 15/33 red | closed on the PC: the building panel (a long title), the measuring before the slide-in ended, the repeated address, and the unit card on a tablet and a phone (section 2) |
| PAGE: the runner tested nothing (no `node_modules`) | the train is its test: the page's unit spec and its three browser specs on three sizes (section 5) |
| GATE `9ff6b3c34` has no `test_tenants_wa_budget_2690.py` | it comes with WA, merged: 13 passed |
| MSG (`~/work/TENANTS-MSG-2690-result.txt`): read connection red on `GET /tenants/units/{unit_id}/cards` and `GET /tenants/cards/{card_id}` | closed: both routes are on the read connection at MSG's head and on the train; on the train both answer while the write lock is held (`test_converted_get_answers_while_the_write_lock_is_held`, PASSED for both and for `/tenants/cards/{card_id}/devices`; the whole file 813 passed). MSG's branch holds neither CORE's final head `1ffc073bf` nor GATE's, so its run was not of the final code - nothing is added to the allow-list |
| MSG: `test_gate_always_run` (`test_every_package_scanner_is_listed_or_reviewed`) | the tenants files are listed on the train (`f19d15e2b`); what is still red there is the 2.67 base's four files (section 7) |
| MSG: unit 1 of 85 red; INBOX result2: unit 1 of 44 red | on the train the whole unit suite passes on the PC (6858 passed, 0 failed), `unit-tenants-messages-2690` and `unit-tenants-inbox-2690` included; the first round's unit failures of these rows under the merged tree's global guards were fixed in the merge (section 2). The runner job runs them on Linux |
| MSG: evidence (messages and shell, three sizes) 3 red, 30 passed | the same three as on the PC: "who, what, who gets it" - a row defect, fixed on the train (section 2) |

## 6. The runner

Not used: the runner is closed to new work while the 2.66 release runs. The job is written to `~/work/tr2690_job.sh` and **not
started**. It runs, in its own worktree `~/work/RELEASE-2690-TRAIN` (removed at the end, logs in `~/work/tr2690-out`, result
`~/work/RELEASE-2690-TRAIN-result.txt`): the builds (app and residents' page), tsc app / tests / scripts, eslint src, the rows' unit
specs, the tenants and residents' page specs on desktop, tablet and mobile **with their pixel baselines** (`--retries=0 --workers=2`),
the bundle budget, ruff on the changed Python files, every `tests/test_tenants_*.py`, the neighbour files and the release check. Queue:

    cd ~/work && setsid nohup ~/work/slotc.sh bash ~/work/tr2690_job.sh <head sha> > ~/work/tr2690_job.out 2>&1 < /dev/null &

### Wave 5: FILE and PRIVACY, then 2.67.0 (16.12, evening)

* **FILE** at `6625ec899` (`25697fb79`, no conflict) and **PRIVACY** at `aa5c3f36a` (`fe7bf1016`), both built on the train at
  `872f55cd5`. Conflicts at PRIVACY's merge, each a line both rows added at the same place: `routers/__init__.py` (both mounts),
  `scripts/gen_wire_types.py` (both families), `tests/test_tenants_core_2690.py` (the registries: FILE's six parts; the five gate routers
  with `gate_privacy` - PRIVACY adds no part, its copy is made without a file section, lead decision a); `contracts/API_INVENTORY.md` and
  `frontend/src/i18n/lang/en.ts` generated, made again.
* FILE's merge notes, in the merge commit: **M1** `test_tenants_file_2690` - with PRIVACY's P3 a live card's name change is logged as
  `{"changed": true}` with no values (`test_details_history_says_who_when_and_from_to`, `test_f3_...`; the export no longer carries
  "from -> to" for a name); **M2** `privacy.withdrawn` - "בקשה בוטלה" / "Request withdrawn" in `services/tenants/file.py` `ACTION_WORDS`,
  `frontend/src/tenants/file-words.ts` and the English pack; **M3** the management's hand-over of the copy
  (`POST /tenants/privacy/requests/{id}/copy`) calls `routers.tenants_file.take_window(request, v, building, "export")` after the step-up
  and right before its log rows; **M4** `gen_wire_types.py`, `i18n-split-langs.mjs`, `api_inventory.py` run again.
* `fb4100242`: ruff F401 - an unused import in each row's own test file (`PHONE_B`, `PHONE_C`; at the rows' heads too).
* **2.67.0** as published (`release/2670-all` at `c75a1f33e`, the tag `v2.67.0` at `137fa9ffc`; `5f86f9804`): the release commits and
  the 2.67 tests updated since (evidence-alarm's tab list, public-ui5's 14 KB ceiling, pixel-wiskey-messaging's baselines) came in as
  2.67 has them - no conflict in them; `Dockerfile` merged by itself (2.67's version label beside the train's `www-resident` copy);
  `API_INVENTORY.md` made again (2141 routes). The module's migrations: 0243-0249.
* **ANSWERS-A** at `30794b704` (`82874cd87`), built on `872f55cd5`. Conflicts, each a line both rows added (both kept):
  `services/tenants/backup_lists.py` (PRIVACY's photo-refusal counts, A's join codes), `services/tenants/gate_app.py` (A's
  `GateLimits` import beside PRIVACY's notice version), the English pack of the residents' texts (FILE's file titles, A's join-code
  texts). A's merge notes: the opt-out word - PRIVACY withdraws the consent in its own inbound hook (`privacy.on_ha_event` from
  `ha_sync`), not in `intake.accept`; A's intake hook stops only on `off` and `wa.resident_inbound` answers `opt_out` first, so nothing
  moves. The join code now passes FILE's one per-user window of reveals (`take_window(request, v, building, "reveal")`; A's own copy
  of the store and its limit sentence removed - FILE's sentence names numbers and codes), with a new test that a number shown and a
  join code count in one window. The join limits' new defaults (20 / ten minutes, 100 / day): no test of FILE, PRIVACY or 2.67 loops
  over pairing starts (the gate tests read `limits.start_net` already). `0250_tenants_join_codes.sql` follows 0249 as it is; row
  ANSWERS-B takes the next free number. Generated files made again (2142 routes); ruff F401 in A's test file (at its head too).
* **ANSWERS-B** at `d7d919fb7` (`3ca056fa0`), built on `872f55cd5`. No textual conflict: the files B shares with A (`settings_doc.py`,
  `SETTING_GROUPS` in `tenants/logic.ts`, the groups test in `unit-tenants-core-2690.spec.ts`, `i18n/tenants-screens.ts` and its English)
  merged with both blocks side by side; B's removal of `structure.editors` and its two new keys stand beside A's keys, and no other
  branch reads `structure.editors`. **Migration** `0250_tenants_answers_b.sql` became `0251_tenants_answers_b.sql` (A joined first with
  0250; PRIVACY holds 0249): its header, the comment in `gate_payments.py` and B's change note follow; the sequence is 0001-0251 without
  a gap. Generated files made again: no change beyond the row's own.
* `c43a069ee` - the privacy row with rows A and B. A's join codes (red at `82874cd87`: 3 of PRIVACY's tests - the migration-number
  test, the retention registry, the export registry): `tenant_join_codes` is a gate credential (`NOT_ABOUT_A_PERSON`, retention rule
  `gate`), deleted at a card's purge and with the number; the migration test finds 0249 by its number. B's note of "I paid" (lead
  decision: kept like the payment report, deleted with the card): in "my data" with the report (`OWN_TEXT` - "note" stays in
  `NEVER_IN_A_COPY` for the management's note on a card); deleted with the card at erasure / purge (PRIVACY's purge already deleted
  the report row: that test was green before the change; a mutation run without that delete turned it red); the payment reports'
  retention rule names the note (red before the change) and the rows go with their demand - also by `ON DELETE CASCADE` from the
  payment row, so a mutation run without the payments' retention step (not just its delete) turned that part red. Four new tests:
  red first (5 failed in the file), green after (55 of 55); the mutations were never committed.
* `c1785102f` - release_check's design-debt ratchet was up on the train: FILE's long-lists `scroll` fallback rule in
  `tenants-file.ts` (scroll-container 13 -> 14) is on the reviewed allow-list beside the residents' screen's rule; B's tablet media
  query (px-literal +2) moved into the existing breakpoints - the same layout. `design_ratchet.py`: no count above the baseline.
* Checks on the PC, one at a time through the heavy queue (the train worktree moved forward while lanes ran: each result names its tree).
  - `82874cd87` (FILE, PRIVACY, 2.67.0, A): `gen_wire_types --check` 0 (at `5f86f9804`), `wire_ratchet` = baseline (892),
    `request_strict_ratchet` 0, `wire_route_coverage` 0, `migration_downgrade_check --from v2.67.0` PASS; `release_check`: the expected
    `www-resident` placeholder and build stamp, and the design-debt ratchet (fixed in `c1785102f`). Backend: `test_tenants_file_2690`,
    `test_tenants_core_2690`, `test_backup`, `test_backup_sensitive`, `test_restore_safety`, `test_backup_drill` passed;
    `test_tenants_privacy_2690` 3 failed (the A x PRIVACY joins, fixed in `c43a069ee`). Frontend: tsc app 0 (at `5f86f9804`), tsc tests 0,
    eslint 0, unit (the tenants specs) 123 passed, ANSWERS-A's unit spec 7 passed, `vite build` and the budget OK, the residents' page
    build OK, the tenants and residents evidence specs (with A's two) 297 passed, 3 skipped.
  - `c1785102f` (final): `test_tenants_privacy_2690` 55 of 55 (red first, see above), `test_offbox_restore` (the tree moved during it),
    `test_wire_routers_e_2480`, `test_wire_drift_2550` passed; tsc app 0, tsc tests 0; `scripts/gate/lint_backend.py --strict` 0;
    `count_forms_check` 0 findings; `i18n_missing_keys` 20 missing, none in the tenants modules, hard-coded 0; `design_ratchet.py` no
    count above the baseline; ruff on the changed files: 42 F811 in B's five test files (the fixture-import pattern, as the base's 30).
  - NOT_RUN on the PC (stopped by the lead's decision - the runner's full gate `tr2690r1` covers them): the remaining files of the
    list (migrations, gate_always_run, singletons, count forms, janitor, the read connection), A's files (among them the new test of the
    join code's shared window), B's files and the frontend lane on the final tree.
* Pushed `c1785102f` to `release/2690-all` (fast-forward; the secret scan of the range found UI words, the Supervisor's network
  constant already in `main` and a date). The runner's full gate: `~/smplwise-results/gate2_2690_tr2690r1.log`, started 16.12 22:20 UTC
  (gate_clean, then `release_gate2.sh release/2690-all --full`; ends with `==== <date> tr2690r1 exit=N`). `pilot/AKUVOX-MEDIA-2700` is
  not merged (it waits for its security review).

### The first run, at `81a3503ce` (2026-12-16; `~/work/RELEASE-2690-TRAIN-result.txt`, logs in `~/work/tr2690-out/`)

Green: both builds, tsc app / tests / scripts, eslint `src`, the rows' unit specs (141 passed), the residents' page specs (66 passed),
the bundle budget, every `test_tenants_*.py` (core and the rows). Red, each read:

| red | what it is | on the train |
|---|---|---|
| tenants page specs: 205 passed, 1 skipped, **1 failed** - messages "who, what, who gets it", desktop, `expect(sent.token).toBe(...)` | a race in the spec, not the screen. The two tokens decode (the mock's token is a hash of the preview input) to the same audience with the text **without** the template (`ללא כותרת`, empty body; the spec's `last`) and **with** it (what was sent). The preview counts do not depend on the text, so they already showed from the preview asked before the template, and the spec took that one as the last; the screen sent - correctly - the token of the preview that matches what is written | fixed (`9c41909a3`): the spec waits until the send key is enabled (the screen enables it only for a preview that matches the input) before taking the last preview, and checks that it carries the template's text. **Red, then green, on the PC:** the old spec with the template's preview held back 2.5 s - the same two tokens as the runner (`tok1943ed8b` expected, `tokebf1b56f` sent); the new spec under the same delay passes; without the delay the messages spec passes on the three sizes (18 passed) |
| `be neighbours` rc=1 | `test_mfa_stepup_gates_2490` (`POST /recording-proof/check`) and `test_gate_always_run` (the four 2.66 / 2.67 files) - nothing else | the 2.67 base (section 7) |
| ruff on the changed files | 30 findings, all F811 in `test_mfa_stepup_gates_2490.py` (`Found 30 errors`). The 90 "F401" are the text `# noqa: F401` inside the code lines ruff quotes with each F811 (`test_alarm` / `test_mfa_stepup_2490` imports), not findings | the 2.67 base (section 4) |
| `be release-check` rc=1 | the test's own checks pass - one version, **bridge integration copies identical**, bridge version, **migrations contiguous**, `www`, `www-public`, the release documents; only the final "every required check" is red. On the train's tree `release_check.py` lists two FAIL rows: `www-resident` (intended until the release builds the page) and the shipped UI's build stamp (`www` is rebuilt at the release); the green-gate row is NOT_CHECKED off the runner | expected until the release (section 7) |

`release/2670-all` was merged again at `6696a14fd` after the 2.66 merge into it was pushed (section 1); the job was queued again at
the new head.

### The full gate, run 3, and its fixes (17.12; `~/smplwise-results/gate_release-2690-all_399bc5b1c.gate2.md`)

`tr2690r3` (`--full --resume`, 3 backend shards, 10 Playwright slots) at `399bc5b1c`, ended 12:21 UTC: no hard failure, 32 test
failures (each failed again alone), 3 flakes. Every failure was a 2.69 change the older specs did not know, or a 2.69 screen that
missed a rule:

| failure | cause | fix |
|---|---|---|
| `unit-empty-state-icons.spec.ts:30` x3 projects | `tenants/tenants-file.ts`: the shared part list's empty panel (`:463`) and the committee's "history is the management's" notice (`:527`) had no `icon=` (the neutral tray) | product (`2ae1683e0`): each part's empty list names its own icon (`EMPTY_ICON`: history, ticket, list, mail, activity; door for access); the notice the lock |
| `unit-uxfix-rtl.spec.ts:60` x3 projects | `i18n/tenants-screens.ts:219`, the developer-logo hint, joined the Hebrew path with U+203A | product (`2ae1683e0`): the shared left-pointing U+2039 (`CRUMB_SEP`); the English text keeps its separator |
| `test_wiskey_door_path.py::test_d3_grant_card_switches_users_groups_and_custom_roles` | the door-grant card lists the three new built-in roles as `per_user`; they hold `tenants.*` and `notices.view` only | spec (`76c86ab87`): the expected map lists them as `per_user` |
| `test_wiskey_managed_install_2382.py::test_no_code_path_writes_the_managed_switches_except_the_owners_writer` | the static scan matched `services/tenants/settings_doc.py`'s own `SWITCH_KEYS` (the module's switches) | spec (`76c86ab87`): the closed-list names count only in the WisKey module and the files that import it (the scoping the spec already uses for `set_switch`); the key constants and the literal keys are still matched everywhere |
| 24 desktop pixel tests in 9 files (`evidence-wiskey-installer` x4, `pixel-access-s12`, `pixel-wiskey-messaging` x3, `evidence-audit30c-tickets`, `evidence-wiskey-live-validation-2390` x2, `pixel-access-status` x5, `pixel-access-wiskey-status-2520` x3, `pixel-settings-intercom-cards-2401` x2, `pixel-skin-qa-2403` x3) | TENANTS-CORE's new Settings tab "קשרי דיירים" (`screens/system-index.ts`), after "לוח הודעות" in the Settings section strip | baselines (`f76638545`), below |

The pixel diffs, read before any refresh: every diff image and every re-taken PNG compared with HEAD by a script (pixels that differ by
more than 16 levels). In all 35 the change is inside the strip's text line only (y 25-38 of 1440x900); the side column and the page
did not move. 29 baselines show the strip at its start: the item under the scroll key's fade was "תחבורה ציבורית", now "קשרי דיירים"
(288-350 px). 6 show the strip scrolled to its end (the installer x4, the tickets settings light / dark): the tabs before the new one
move one tab towards the scroll key (665 and 2112-2148 px). No clipped text, overlap or colour change beyond the strip's existing
overflow. Re-taken on the runner in `~/work/fix2690` (this tree; build, vite preview with no API, desktop, one worker):

| run | result |
|---|---|
| the 9 files, without `-u` (the diffs above) | 13 passed, 3 skipped, **24 failed** - the gate's 24 |
| `--update-snapshots=changed`, the 9 files | 37 passed, 3 skipped; **35 PNG written** (the 24, and 11 later screenshots of the same tests that the first failure had hidden) |
| the 9 files, without `-u`, after the update | **37 passed, 3 skipped, 0 failed** |
| backend: `test_wiskey_door_path`, `test_wiskey_managed_install_2382`, `test_tenants_core_2690`, `test_rbac_matrix` | **138 passed** |

On the PC (`run_heavy`, at `76c86ab87`): tsc app exit 0; eslint `src` exit 0; `unused-exports.mjs --enforce` OK (46 / 51 = the
baseline); `npm run build` exit 0; `unit-empty-state-icons` + `unit-uxfix-rtl` on desktop, tablet and mobile **51 passed**;
the same two and `unit-tenants-file-2690` under `playwright.unit.config.ts` **21 passed**.

`scripts/release_check.py` on this tree: one FAIL, the shipped UI's build stamp (`tenants-file.ts` and `tenants-screens.ts` changed after
the rebuild at `8487e9207`). Not rebuilt here (`npm run build:addon` belongs to the release). The three flakes are recorded, not
fixed: `layout-alarm-pill-2641.spec.ts:231` on tablet and on mobile, and
`test_adoptr6_295.py::test_wr6_01_a_previous_receipt_is_never_the_receipt_of_a_later_local_mismatch[first0-result]`.

## 7. Red, and not made by this train

Each was checked on the 2.67 base (a worktree at `b0310cbcc`) or at the row's own head; none is fixed here, so the owner of each can
take it without a conflict with the train. The base's support-window read routes (`test_get_routes_read_conn.py`, 2 failed) were
fixed on the 2.67 train (`bb09d3ad7`, merged here: 813 passed).

* **2.67 base** (`release/2670-all`, red at `b0310cbcc` and at `bb09d3ad7`; told to the lead for the 2.67 train) - **both test
  failures fixed on 2.67 and gone on the train after the merge at `6696a14fd`** (19 and 21 passed):
  * `test_mfa_stepup_gates_2490.py`: `POST /recording-proof/check` with `system.configure` (`routers/recording_proof._answer`);
  * `test_gate_always_run.py`: four package-walking test files of 2.66 / 2.67 are not on `gate_always_run.json`
    (`test_count_forms_2660.py`, `test_count_nouns_2670.py`, `test_pdf_ligatures_2660.py`, `test_support_window_2670.py`);
  * ruff F811 in `test_mfa_stepup_gates_2490.py` (section 4).
* `test_release_check.py` / `scripts/release_check.py`: `www-resident` (intended until the release builds the page), the shipped UI's
  build stamp (`www` is rebuilt at the release) and the version tag (made after the owner's approval).

## 8. NOT_RUN

* Run 3's fixes (17.12): the re-taken pixel files on tablet and mobile (the 24 failures and the strip are desktop only; the gate ran
  the files on their projects and only desktop failed); the shipped UI rebuild and the release check after it; the targeted re-run
  `tr2690r4` was started, its result is not read here.
* The runner: ran once at `81a3503ce` (section 6, the first run); the messages spec's fix is not yet run there.
* WisKey: nothing of this train touches it; no WisKey run.
* The whole backend suite and the whole browser suite: the release gate's job.
* A real phone, the residents' Android app on a device, a real WhatsApp send, a real tunnel.

## 9. Release prep: 2.69.0, the registry, the UI rebuild (17.12)

Made by the release agent in this worktree on `train/2690-all` at `2fb02bfd9` (= `origin/release/2690-all`), on the PC only; the
runner was not used (`tr2690r4` was running there).

### 9.1 Version, CHANGELOG, API inventory (`ffeab463a`)
2.69.0 in `config.yaml`, the Dockerfile label and the backend `__version__`; `contracts/API_INVENTORY.md` regenerated (2142 routes;
only the version line changed - 76 routes more than 2.67.0's 2066, all under `/api/v1/tenants`, none removed). The CHANGELOG section is
written from the change notes of every row (CR-TENANTS-2690, the sixteen TENANTS notes, AKUVOX-MEDIA-2700) and this note, Hebrew and
English, row names left out, security items in neutral words. Said to be off by default: the module, the residents' gate (it also needs
the add-on option `tickets_public` with a public address), residents' inquiries by WhatsApp, WhatsApp reminders, the names in the
message preview; how the module is turned on (Settings > Tenant Relations, by a system administrator) and that the residents' Android
app is not offered yet; the station source order (WisKey's published route, the station's address with the maker's default path, the
station's camera in the home system through bridge 0.3.1+) and the link-local behaviour change (also under Install); rollback to 2.67.0
by the auto-pre-upgrade backup. AKUVOX-MEDIA-NOMEDIA-2700's limit (contract rows only) is not in the public text; it is in the owner's
notes. The What's new card (`services/whats_new.py` on the section): **17 items (14 new, 2 improved, 1 fixed), none cut** (the longest
half 879 characters of 900; summary 708 / 1013 characters); no row-id token.

### 9.2 Registry (`c431a0a11`)
None of the train's rows was in `management/tasks.json`. Registered, each with one requirement and one catalog record (NOT_RUN as a
record; the branch runs are in the task evidence; the test files of the row named in the procedure):
* REVIEW, commit = the row head merged: the sixteen `TENANTS-*-2690` rows (the fourteen of the change request's draft
  `ROWS_DRAFT_2690.json`, their migration numbers moved to the train's 0243-0249, and ANSWERS-A / ANSWERS-B) and AKUVOX-MEDIA-2700.
  They stay REVIEW until the 2.69 release gate.
* RELEASE-2690-TRAIN: IN_PROGRESS (sections 1-6 and this section in its evidence).
* FLAKES-2700: REVIEW; merged into the 2.70 train (`ab25bf5c7`), not into 2.69.
* TICKETS-NOSCROLL-FLAKE-2670: DONE as not reproduced, its acceptance PASS with FLAKES-2700's recorded runs (40 passed with the unchanged
  spec under load, 40 with the hardened settle, at `83f2ad264`); the hardened spec rides the 2.70 train; reopen on the next failure.
* BACKLOG: TENANTS-PRIVACY-ON-BEHALF (an operator screen for a privacy request on behalf of a resident), AKUVOX-MEDIA-NOMEDIA-2700
  (for the 2.70 train; branch head `990d966e7`), TENANTS-WA-AUDIT-FLAKE ('database is locked' in run 1).

`scripts/project_status.py --write`: PASS, 1007 tasks, 1123 requirements; the views back to LF.

### 9.3 UI rebuild on the PC (`run_heavy.sh npm run build:addon`, Node 24.21.0)

| check | result |
|---|---|
| `npm run build:addon` (tsc app, the app, public and residents' builds, source maps archived, build stamp) | rc 0; stamp version 2.69.0, 2449 input files, sha256 `d71379b34e95`, source commit `c431a0a11`; shell cache `arx-shell-2.69.0`; 442 source maps moved to `frontend/.sourcemaps/2.69.0` (ignored), none shipped |
| the tree after the build | changes only under `smplwise_vms/www` (399 files replaced, 3 changed); `www-public` and `www-resident` byte-identical to the committed builds (their sources did not change after `399bc5b1c`) |
| `release_check.py` | ready but for the tag (one version everywhere; migrations contiguous to 0251; the shipped bundle built for 2.69.0 and from these sources; no source map in `www`, `www-public`, `www-resident`; the green-gate row NOT_CHECKED off the runner) |
| `bundle-budget.mjs --enforce` (on `www`) | OK: entry gzip 662.7 KB of 682.6 KB (699000 B), raw within budget; 0 `.map` |
| `unused-exports.mjs --enforce` | OK (46 / 51 = the baseline) |
| eslint `src` / tsc app / tsc tests and scripts | 0 / 0 / 0 |
| `unit-resident-2690.spec.ts` with `SW_RESIDENT_BUNDLE=smplwise_vms/www-resident`, three projects, two workers | 105 passed |
| `test_release_check`, `test_version`, `test_whats_new_2640`, `test_release_notes_marker`, `test_build_guards_2438` | 81 passed (twice: in the run above and again to read the count) |

NOT_RUN here: the runner (no gate, no targeted run on the release head yet); the pixel specs; the whole backend and browser suites;
everything of section 8.

### 9.4 The targeted gates on the runner and the publish (17.12)

Both runs are `~/gate2/release_gate2.sh release/2690-all --after ~/smplwise-results/gate_release-2690-all_399bc5b1c.json` (run 3, a
completed full run: CD5-01), 3 backend shards, 10 Playwright slots; selection against `399bc5b1c`: backend 179 of 1,361 files,
frontend 138 of 1,600 specs, pixel 12 of 77 spec files.

| Run | Commit | Started / ended (UTC) | Result |
|---|---|---|---|
| tr2690r4 | `2fb02bfd9` (run 3's fixes, before the release commits; anchor 4 commits and 2 product source files behind) | 13:04:07 / 13:17:07 (13 min) | FAIL, as expected: 2 hard failures - `release_check` (the shipped UI's build stamp `87d293489`: `www` not yet rebuilt for the two frontend fixes) and the release-check floor from the same failure; 1 test failure from the same cause (`test_release_check.py::test_repository_is_release_consistent`); everything else passed (backend 4,973, preview 3,045, pixel 79), 0 flaky. Closed by the release rebuild (`f9160b3de`, section 9.3) |
| tr2690r5 | `f9160b3de` (the release head; anchor 7 commits and 3 product source files behind) | 14:01:25 / 14:14:13 (12 min 47 s) | **PASS**: 0 hard failures, 0 test failures, 0 flaky, 0 quarantined. Backend 4,974 passed (9 skipped); preview 3,045 (1,024 skipped, environment-gated); visual 72 (0 changed); pixel 79 (9 skipped); dev 18 (2 skipped); fixture 1; requirements, tsc, build, static checks (3), backend lint (ruff F, 0 findings), release_check (ready but for the tag; the shipped UI built for 2.69.0 and from these sources; TR-03 warns that no full tier-L report is green at an ancestor - required at `--tag` only), add-on build as the Supervisor builds it: all passed. Report `~/smplwise-results/gate_release-2690-all_f9160b3de.gate2.md` |

Published from the release commit (docs and registry only after `f9160b3de`): tag `v2.69.0`, `main` and `addon` in one atomic push
(`publish_2690.sh`, the 2.67 script with the version, the worktree and the gated commit changed; after the push it starts the runner's
auto-clean, RUNNER-AUTO-CLEAN). INBOX line `arx-2.69.0-released`; release notes in the private planning folder. The sixteen `TENANTS-*-2690` rows and
AKUVOX-MEDIA-2700 stay REVIEW in the registry (section 9.2). No install, no restart.
