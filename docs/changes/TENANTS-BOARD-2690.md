# TENANTS-BOARD-2690 - the notice board as a tab, notice-board-only mode, the site kind and its vocabulary (phase 1A, wave 2)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-BOARD-2690`, from `pilot/TENANTS-CORE-2690` (6cabcee3a) |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.10, 6 (`site.kind`), 11 (the vocabulary), 12, 13 ("Notice board") |
| Status | Built and pushed. Green on the PC and on the test server, including the pixel proof "module off = the same pixels" against the base `a7d31bcfc` (desktop and phone); its two Linux baselines are committed |
| Next step | Review and merge in the Tenant Relations train (merge notes) |

## What changed

### The notice board as the category's tab (frontend)

| Module | Address of the board | Rail | What opens |
|---|---|---|---|
| off (every installation until an administrator turns it on; the static demo) | `#/devices/notices`, as today | the notice board's own entry, as today | the board's screen, as today. A tab address saved while the module was on (`#/tenants/board`) lands on `#/devices/notices` once the session is known |
| on | `#/tenants/board`, the category's last tab | the category ("קשרי דיירים" / commercial "פרסום") in the board's place | the same board screen, drawn by the shell exactly as at its own address (not inside the category page, so its layout is unchanged); `#/devices/notices` (old links, notifications, the phone's pushes, the home widget) lands on the tab, query kept |

* `tenants/shell.ts` - `TENANTS_BOARD_HREF` is now `#/tenants/board` (it was the board's own address in the core); `tenantsHref()` is
  uniform; `tenantsSectionOf()` names the board for both addresses; `tenantsBoardRedirect(route, ready)` - the two redirects above (the
  "off" one waits for the session: while it loads the switch reads off for everyone, and a reload of `#/tenants/board` must not bounce).
* `shell/nav.ts` - `legacyRedirect()` asks `tenantsBoardRedirect()` first (3 lines); `applyNoticesHidden()` hides the board tab with the
  board's own entry while the notice board module is off (1 line) - the tab follows the board's switch exactly like the rail entry.
* `shell/sw-app.ts` - `#/tenants/board` draws `<devices-notices>` (1 line), the same element `#/devices/notices` draws.
* Permissions: none added. The board tab needs none (every signed-in user reads the notices of his audience; the server decides, as
  today). A user who holds only `notices.*` gets the category with the board tab alone; with one tab the shell draws no tab row, so the
  page looks as the board page does today. No notice route reads anything of Tenant Relations (pinned by a test).
* A building without units keeps its boards: nothing of the notice board depends on units (pinned by a test with the module on).

### The site kind: one reader, its vocabulary (backend and frontend)

* `services/tenants/vocabulary.py` (new) - `site_kind(conn, building_id=None, *, doc=None)`: THE reader of `site.kind` (the building's
  override, else the installation value; anything invalid reads residential). `/me` (`routers/me.py`, the core's helper, one line) and
  the summary (`routers/tenants.py`, two lines) read it. `word(word, kind, lang="he", **values)`: the server side of the vocabulary for
  the server's own texts (the WhatsApp templates of MSG / WA, the residents' page of GATE / LINK).
* `i18n/tenants.ts` and its English pack - the vocabulary of the operator interface, extended:
  * a mixed column `<word>.m` where a mixed site says it differently (the plan: both audiences in the same list) - messages
    "הודעות לדיירים ולעסקים", residents "דיירים ועסקים", unit / units "יחידה" / "יחידות"; every other word of a mixed site is the residential
    one, and the module keeps the name "קשרי דיירים";
  * resident / residents in the phrases the screens and messages repeat (owner 15.12: the commercial words cover them too):
    `residentsCount` ("{n} דיירים" / "{n} עסקים"), `noResidents`, `currentResidents`, `formerResident`, `formerResidents`, `residentCard`,
    `newResidentCard`, `residentsApp`, `committeeMember`; next to the core's `resident`, `residents`, `unit`, `units`, `committee`, `area`;
  * `tenantsWord(word, kind, lang?, vars?)` takes `{n}`-style values.
  The server table and the interface catalogue are the same words; `tests/test_tenants_board_2690.py` compares them key by key.
* `tenants/shell.ts` - `tenantsKindFor(buildingKind?)` / `tenantsWordFor(word, buildingKind?, vars?)`: the one reader on the interface
  side - a screen about one building passes the `kind` the server sent for that building (summary `buildings[].kind`), everything else
  (the rail, the tabs) reads the session's `/me` kind.
* The setting itself is the core's (`site.kind`, residential / commercial / mixed, default residential, system administrator, per
  building); no migration, no new setting key.

### Interface for the other rows

| Need | Use |
|---|---|
| the site kind on the server | `from smplwise.services.tenants import vocabulary; vocabulary.site_kind(conn, building_id)` (call it through the module, so a test can replace it) |
| a word in a server text | `vocabulary.word("residents", kind, lang, n=3)`; a new word: add `<word>.r` / `<word>.c` (and `.m` if mixed differs) to BOTH `services/tenants/vocabulary.py` and `frontend/src/i18n/tenants.ts` + its English pack |
| the kind on a screen | `tenantsKindFor(building.kind)` (summary row) or `tenantsKindFor()` (installation) |
| a word on a screen | `tenantsWordFor('formerResident', building.kind)`, `tenantsWordFor('residentsCount', building.kind, { n })` |
| a link to the board | keep `NOTICES_HREF` (`#/devices/notices`): it lands on the tab while the module is on |

## Tests

New: `smplwise_vms/backend/tests/test_tenants_board_2690.py` (9 tests), `frontend/tests/unit-tenants-board-2690.spec.ts` (6),
`frontend/tests/evidence-tenants-board-2690.spec.ts` (8, on desktop, tablet and phone; one of them is the pixel test). The core's
`unit-tenants-core-2690.spec.ts` and `evidence-tenants-shell-2690.spec.ts` follow the tab address (merge notes).

Red first (on the base `6cabcee3a` with only the tests added):

| What | Result on the base |
|---|---|
| backend, the new file (its first 8 tests) | 3 failed, 5 passed: the vocabulary and the one reader do not exist yet; the 5 that pass pin what must NOT change (the notice routes and their permissions with the module off and on, the links, the boards of a building without units, `/me` with the module off) |
| backend, `test_no_other_server_module_reads_the_site_kind` (added after) | red: `routers/me.py` and `routers/tenants.py` read `site.kind` themselves |
| unit spec | does not load: `tenants/shell` has no `tenantsBoardRedirect`; 0 tests ran, exit 1 |
| browser spec | NOT_RUN on the base (it needs a second build of the base); its pixel test is the base comparison itself (below) |

Green (PC, Windows; every heavy run through the PC limiter):

| What | Result |
|---|---|
| backend: this file, `test_tenants_core_2690`, `test_singletons_registered`, `test_wire_drift_2550`, `test_wire_route_coverage_2460`, `test_routers_table_2440`, `test_notices_106`, `test_notices_perm_295` | 122 passed (then this file alone, with its 9th test: 9 passed) |
| unit: `unit-tenants-board-2690`, `unit-tenants-core-2690`, `unit-noticeadd-295` | 21 passed |
| `tsc` app / tests | exit 0 / exit 0 (the tests again at `f59aed912`, after the last spec change) |
| eslint on the changed files | 0 errors |
| unused exports (enforced), lazy tags | OK, OK |
| browser: `evidence-tenants-board-2690.spec.ts`, 3 projects (spec at `f59aed912`, build of `26474ac57` - no source change since) | 21 passed, 3 skipped (the pixel test: no Windows baseline, by design) |
| browser: `evidence-tenants-shell-2690.spec.ts` (the core's), 3 projects | 15 passed |

### Test server (Linux, 16.12; one targeted job through the second queue, after the release check's turn)

| What | Result |
|---|---|
| base `a7d31bcfc` (v2.64.1, the merge base with main, before any Tenant Relations change), this row's spec file only: build | exit 0 |
| base: the pixel test, `-g pixel-stable --project=desktop --project=mobile --update-snapshots` | 2 passed - the baselines `board-off-desktop-linux.png`, `board-off-mobile-linux.png` taken |
| branch tip `fbaea35c5` with those images: build | exit 0 |
| **tip: the pixel test, the same command without `--update-snapshots`** | **2 passed - module off, the notice board page is the same pixels as before the module existed (desktop and phone)** |
| tip: `evidence-tenants-board-2690.spec.ts` + `evidence-tenants-shell-2690.spec.ts`, 3 projects | 38 passed, 1 skipped (the pixel test on the tablet: the release gate's pixel lane runs desktop and phone only, so no tablet baseline) |
| tip: unit (`unit-tenants-board-2690`, `unit-tenants-core-2690`, `unit-noticeadd-295`) | 21 passed |
| tip: `tsc` of the tests / eslint on `src` / bundle budget | exit 0 / exit 0 / OK |
| tip: backend - this file, `test_tenants_core_2690`, `test_notices_106`, `test_notices_perm_295`, `test_wire_drift_2550`, `test_wire_route_coverage_2460`, `test_routers_table_2440`, `test_singletons_registered`, `test_rbac_matrix` | 125 passed |

The two baselines were reviewed (the board with the module off: the rail's own notice board entry, no Tenant Relations entry, the
two fixture notices) and committed in `frontend/tests/evidence-tenants-board-2690.spec.ts-snapshots/`. The job's worktree and out
folder on the test server were removed after it.

## Merge notes

Shared files this row touches (one line each):

* `frontend/src/shell/nav.ts` (the core's registrations) - one import line; one line in `applyNoticesHidden()`; three lines at the top of
  `legacyRedirect()` (right after `if (!r?.mode) return null;`).
* `frontend/src/shell/sw-app.ts` - one line in `case 'tenants'` (the board tab); the core's comment there shortened.
* `frontend/src/tenants/shell.ts` (the core's) - the value of `TENANTS_BOARD_HREF`, `tenantsHref()`, `tenantsSectionOf()`; new
  `tenantsBoardRedirect()`, `tenantsKindFor()`, `tenantsWordFor()`. Merges cleanly with RESIDENTS and STRUCT.
* `frontend/src/tenants/tenants-index.ts` - its comment only.
* `frontend/src/i18n/tenants.ts` and `frontend/src/i18n/lang/en/i18n/tenants.ts` - the new words and the mixed column. CONFLICT with
  STRUCT (both add lines right after `residents.c`): keep both sides.
* `smplwise_vms/backend/smplwise/routers/me.py` - one import line and the `tenants_kind` line of the core's helper.
* `smplwise_vms/backend/smplwise/routers/tenants.py` - one import line and two lines of the summary.
* `frontend/tests/unit-tenants-core-2690.spec.ts` (the core's spec) - three expectations follow the tab address. CONFLICT with STRUCT in
  the test "the tabs": take STRUCT's lists (with `structure`) and this row's two lines (`TENANTS_BOARD_HREF` is `#/tenants/board`,
  `NOTICES_HREF` is `#/devices/notices`) in place of `expect(TENANTS_BOARD_HREF).toBe(NOTICES_HREF)`.
* `frontend/tests/evidence-tenants-shell-2690.spec.ts` (the core's spec) - two address expectations and one `href` follow the tab address;
  merges cleanly with RESIDENTS.

Lines the rows built beside this one need in the train - the site kind has ONE reader, and
`test_no_other_server_module_reads_the_site_kind` holds the train to it (it goes red until these lines are in):

* RESIDENTS - `frontend/src/tenants/tenants-residents.ts` (the unit word): `return tenantsWord('unit', b?.kind ?? this.summary?.kind ??
  'residential');` becomes `return tenantsWordFor('unit', b?.kind);` with `import { tenantsWordFor } from './shell';` (the same value:
  the building's kind, else the installation's). Follow-up, not needed for the merge: its `tr('{n} דיירים', ...)` / `tr('אין דיירים')`
  become `tenantsWordFor('residentsCount', <building kind>, { n })` / `tenantsWordFor('noResidents', <building kind>)`, so a commercial
  site reads "עסקים" there too.
* STRUCT - `routers/tenants_structure.py`: `v.setting("site.kind", bid)` becomes `vocabulary.site_kind(conn, bid, doc=v.doc)` and
  `v.setting("site.kind", b["id"])` becomes `vocabulary.site_kind(v.conn, b["id"], doc=v.doc)`, with
  `from ..services.tenants import vocabulary`. Its new word `structure` goes into `services/tenants/vocabulary.py` too
  (`"structure.r"` / `"structure.c"`: "מבנה הבניין" / "Building structure"), or the word-for-word test goes red.
* WA (and GATE, which carries it) - `services/tenants/wa.py`, `site_kind()`: `return str(sd.effective(conn, "site.kind", building_id))`
  becomes `return vocabulary.site_kind(conn, building_id)` with `from . import vocabulary`.
* GATE - `services/tenants/gate_links.py`: `sd.effective(conn, "site.kind", building["id"], doc=doc)` becomes
  `vocabulary.site_kind(conn, building["id"], doc=doc)` with `from . import vocabulary`.

No migration, no new setting key, no new permission, no new route.

## Decisions and open questions (the recommended option was built)

1. The board tab's address. Built: `#/tenants/board` while the module is on (the change request: "the old address redirects to the tab");
   `#/devices/notices` stays the address of every link the server writes and lands on the tab. The core had kept the board on its own
   address and left "its address, redirects" to this row. Option: keep `#/devices/notices` as the tab address (no redirect; the tab
   would point outside the category's addresses).
2. The mixed site's words. Built: the collective words name both audiences ("דיירים ועסקים", "הודעות לדיירים ולעסקים", "יחידה"); a single
   person stays "דייר"; the module keeps the name "קשרי דיירים". Options: (b) mixed reads exactly as residential (the core's first
   reading); (c) mixed reads as commercial.
3. The English word for a business's card. Built: "Business record" (residential "Resident card"). Option: "Business card" (reads as a
   printed visiting card).
4. Residents' phrases. Built: the words exist (`residentsCount`, `noResidents`, ...); RESIDENTS' screen moves to them in the train
   (merge notes). Option: leave RESIDENTS' fixed Hebrew phrases until a later row.
