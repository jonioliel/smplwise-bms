# TENANTS-PAGE-2690 - the residents' page (its own bundle, pairing, home frame, settings, offline, Hebrew and English)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PAGE-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550 with `pilot/TENANTS-CORE-2690` (6cabcee3a) merged in; at the end both merged again (GATE 97ce2e429, CORE 87b301a5b) |
| Design | `docs/changes/CR-TENANTS-2690.md` 10.1 / 10.3 / 11, `docs/security/TENANTS_RESIDENT_GATE.md` (T1, T9, T15, T17, section 8), the gate's routes in `docs/changes/TENANTS-GATE-2690.md`; look ideas from branch `mockup/TENANTS-2690` (rebuilt, not copied) |
| Status | **Built; security review of 16.12 fixed (M1, M2, L1-L5 and most info points), and its follow-up review's three lows plus the gate review's G3 (a short 429 is sent once more) - red first, then green on the PC** (see "Security review fixes" and "Follow-up review fixes"); one English-ratchet count is over its baseline on the base branch already |
| Next step | 1. row GATE adds `consent_editable` to `/api/me` (another agent; the page already reads it); 2. rows MSG / INBOX / PAY / LINK / ANDROID plug in through the interfaces below (INBOX's own copy of the request-id fix is identical, and the 429 repeat applies to INBOX's `api.ts` as it is, see "Merge notes"); 3. the train adds `value`, `selected` and `rows` to the `dom.ts` allow list after the merge with row INBOX (not done here); 4. the add-on build commits `smplwise_vms/www-resident` at release - `release_check.py` is red until it does |

## What changed

### The bundle (`frontend/`)

* `resident.html` -> `src/resident/main.ts`: a separate Vite build, `vite.resident.config.ts` (`base: './'`, entry renamed to
  `index.html`, flat `assets/<name>-<hash>.<ext>` that pass the gate's asset name rule, no module-preload polyfill, no inline asset, no
  source map, CSS in one file). Output: `dist-resident/` locally (`npm run build:resident`), `../smplwise_vms/www-resident/` for the add-on
  (`npm run build:resident:addon`, also a step of `build:addon`). The operator configs (`vite.config.ts`, `vite.public.config.ts`) are
  untouched and never name the page.
* The page imports nothing outside `src/resident/`, and nothing outside imports it (unit spec: import scan plus an esbuild metafile of
  both entries). Plain DOM with text nodes only (no lit, no HTML strings, no inline style: the gate's CSP is `script-src 'self';
  style-src 'self'`), about 14 KB gzip (JS + CSS).
* `src/resident/`:
  * `text.ts` - every word in Hebrew and English side by side (one entry per key, same placeholders), dates through `Intl` ('he' /
    'en-GB'). No refusal tells whether a number is known: the code screen says "if the number is on file, a code was sent".
  * `base.ts` - where the page is: the gate's prefix from the address, `/<prefix>/` or the entry page `/<prefix>/d`, the building link
    from the fragment (32 base64url characters).
  * `api.ts` - the only door to the network: the gate's routes relative to `/<prefix>/api/` (building, pair/start, pair/verify, session,
    me, consent, devices, devices/seen, devices/{id}, signout), `credentials: 'same-origin'`, `cache: 'no-store'`, `redirect: 'error'`;
    the building link header on the two link routes only; the session in memory only, renewed once on a 401, one exchange at a time
    (parallel callers share it); every write carries a `client_request_id` - a section that may send again passes its own and reuses
    it (kept when it has the gate's shape). A section path that is not a plain relative gate path (`../`, `/api/v1`, a query) throws.
  * `bridge.ts` - the Android app contract (see "Interfaces").
  * `flow.ts` - digits of a pasted message, the phone check, refusal wording, what the session exchange means, the first screen.
  * `store.ts` - one localStorage record under the page's own prefix (`arx-resident:state.v1`; the public ticket pages on the same
    origin use `arx.t.` / `sw-` keys), checked field by field on read (`me` is rebuilt field by field), capped at about 200 KB (sections'
    saved parts go first) and 50 000 characters per part, what was saved for offline reading dropped after 30 days, every storage error
    swallowed. Sign-out or an ended device keeps the building, its link and the language and forgets the person. Never stored: anything
    that opens the gate (the browser's device credential is the gate's HttpOnly cookie).
  * `registry.ts` - sections (tabs), home parts and entry pages (see "Interfaces"); `sections.ts` is the single import list.
  * `app.ts` - the frame: first opening (building name and one field), the code screen (6 digits, `autocomplete="one-time-code"`,
    `inputmode="numeric"`, paste of the whole WhatsApp message, goes on by itself, resend after the gate's `resend_in`, change number),
    approval waiting, dead link, no link, unavailable, offline, the version-too-old screen, and the app frame (header with building and
    unit, offline / updating banner with a retry button, the section, the bottom bar).
  * `section-home.ts` - greeting, the app's update card, the new-phone card ("I know it" / my phones), the WhatsApp consent question
    (asked once), and an empty state until a feed part exists.
  * `section-settings.ts` - details, WhatsApp consent (a switch only where the gate's `consent_editable` allows it; "not chosen" and mixed
    answers are two plain choices; a refused change is said), language, my phones (this phone marked; another phone is disconnected with
    a second press), sign out (second press, also without a connection).
  * `tokens.css` (the product's `--sw-*` token names with the public pages' neutral values, light and dark) and `styles.css` (phone
    first, `100dvh`, safe areas on all four edges, rem sizes, 44 px targets, logical properties, the document scrolls with a sticky
    header and bottom bar, a centred phone column on tablet and desktop).
* Offline: the boot always tries the session exchange first (the cookie may exist when localStorage was cleared); without a connection,
  or while the site updates (a 5xx), the saved home is shown under the banner "Offline - showing what was saved" / "Updating"; with
  nothing saved, a plain offline / unavailable screen. No service worker, no push, no background work. Sign-out forgets the person in the
  browser at once, with or without a connection; the gate is told then, or at the next start, return of the connection or pairing, and
  home never opens again before it has heard it.

### Build wiring (shared files, one line each)

* `frontend/package.json`: `build:resident`, `build:resident:addon`; `build:addon` gains the resident step.
* `frontend/tsconfig.json`, `frontend/tsconfig.tests.json`: `vite.resident.config.ts` in `include`.
* `.gitignore`: `dist-resident/`.
* `smplwise_vms/Dockerfile`: `COPY www-resident /app/www-resident` (the gate reads `www-resident` beside `www-public`,
  `public_runtime.resident_shell()`); `smplwise_vms/www-resident/README.txt` keeps the folder tracked so the COPY always finds it (the
  gate serves its short fallback page until a build is committed there).
* `scripts/design_ratchet.py`: `resident/tokens.css` counts as a token definitions file, like `src/design/` (the page cannot import
  `src/design/`). With it every ratchet count stays exactly at the baseline.

### Tests

* `frontend/tests/unit-resident-2690.spec.ts` (Node): texts, address parsing, the gate client against a fake fetch (exact calls, headers,
  bodies, renewal, refusals, no path outside the gate), the app bridge, the saved state, the registry (feature filter, per-building
  switch, at most five, settings last, home parts, entry page), the page's own registrations, and the repository guards (two bundles,
  one fetch door, no cookie / credential / worker / push / raw HTML / inline style, `resident.html` and the stylesheet rules, the build
  configs and the add-on image, the built bundle's asset names and size, the operator build carries nothing of the page).
* `frontend/tests/evidence-resident-2690.spec.ts` with `frontend/playwright.resident.config.ts` (desktop 1440x900, tablet 1024x768,
  phone 390x844): the built bundle served by route interception on an invented https origin with the public listener's headers, and an
  in-memory gate that follows `gate_app.py`. Pictures: `docs/design/evidence/resident-2690/`.

### Test results (only what ran; PC, through run_heavy.sh, 16.12 night)

| Check | Where / commit | Result |
|---|---|---|
| Red: `unit-resident-2690` against the empty stubs | snapshot of 18bb74767 | 21 failed, 2 passed (guards the stubs did not break), 1 skipped |
| Red: `evidence-resident-2690`, desktop, a blank page as the bundle | snapshot of 18bb74767 | 7 of 7 failed |
| `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | d9aa345f0 | both exit 0 |
| `eslint src/resident` | d9aa345f0 | exit 0 |
| `node scripts/unused-exports.mjs --enforce` | d9aa345f0 | exit 0 |
| `npm run build:resident` | d9aa345f0 | exit 0; `index.html`, one JS, one CSS (3.0 KB gzip), the icon - every name passes the gate's rule |
| Unit: the row's spec + 15 src-wide guards + the English ratchet (153 tests) | d9aa345f0 | 151 passed, 2 failed: (a) the row's import guard caught `calendars/cal-page.ts` importing its own `./resident` module - a false positive, fixed in 0260d13ea; (b) `unit-i18n-en-ratchet-2490` "Hebrew kept on purpose": 877 > 876 - **the same 877 on the base 57d2ea671 before any change of this row** (measured with `scripts/i18n_missing_keys.mjs --json` on both), so it does not come from this row |
| Evidence `evidence-resident-2690`, desktop + tablet + phone | d9aa345f0 | 21 of 21 passed (7 tests x 3 sizes) |
| `python scripts/design_ratchet.py` | worktree | every count exactly at its baseline |
| `scripts/gate/lint_spec_waits.py` on both specs | worktree | 0 findings |
| Rerun after 0260d13ea (tests type check, the row's unit spec, the English ratchet, build, evidence x 3) | 0260d13ea | tests type check exit 0; build exit 0; unit 30 passed (all 25 of the row), 1 failed (the same pre-existing kept count, 877 > 876); evidence 21 of 21 passed |
| After merging GATE 97ce2e429 and CORE 87b301a5b: `design_ratchet.py`, `i18n_missing_keys.mjs --json` | merge commit | every design count at its baseline; English report the same as before the merge (missing 20, kept 877, hard-coded 0; 7 more keys, from CORE). The page's files are unchanged by the merge |

NOT_RUN: the operator build and `bundle-budget` (the operator bundle is untouched; the source-graph test covers the separation, and the
committed `smplwise_vms/www` build was checked for the page's root id); the full unit lane and the gate (not this row's to start);
the type checks, unit and evidence on the final merge commit (the merge brought backend and operator-screen changes only).
The same job also waits in the test server's second queue (`~/work/page2690_job.sh`, resubmitted by the lead); its results land in
`~/work/TENANTS-PAGE-2690-result.txt` and it removes its own worktree at the end.

### Security review fixes (16.12; review `REVIEW_TENANTS_PAGE_SECURITY_2026-12-16`, kept outside the repository)

| Item | What changed |
|---|---|
| M1 request id overwritten | `GateClient.write` keeps a section's own `client_request_id` when it has the gate's shape (`^[A-Za-z0-9-]{8,64}$`), else a fresh one - the same lines as row INBOX's copy; the two comments that said "the id is added" are corrected (`api.ts`, this note) |
| M2 parallel exchanges | `openSession()` is one shared promise while an exchange runs; on a 401 `authed` drops the session only if it is still the refused value |
| L1 link from the fragment | the constructor no longer writes the fragment's link over the saved one; `toFirst()` keeps it after `GET building` answered |
| L2 saved data | sign-out forgets the person at once and works offline: a `signoutPending` mark is sent at the next start, return of the connection (`online`) or pairing, and home never opens while it is set; what was saved for offline reading expires after 30 days (owner's suggestion; the review suggested 7); one part is capped at 50 000 characters; `me` is rebuilt field by field; a 404 from the exchange forgets the person; the key is `arx-resident:state.v1` (own prefix; the page was never shipped, so no move of the old key) |
| L3 consent switch | owner option a: the gate's `me.consent_editable` decides (`flow.consentMode`); `false` -> "handled by the building management"; an older gate keeps the earlier 404 guess (its 404 is the uniform one - no distinct answer exists, recorded under "Decisions"); "not chosen" and mixed answers are two plain choices, with "applies to all your units" when there are several cards; every refused change is said - a refused withdrawal says that WhatsApp messages are still allowed, with the reason (no connection, the hourly limit and its minutes, a server fault); the home question is not asked when `consent_editable` is `false` |
| L4 app bridge | `version()` is shown only with a version's shape (`appVersionOf`, the update offer's pattern) |
| L5 release checks | `release_check.py`: "residents' page bundle present in the add-on (www-resident)" (index.html + `assets/resident-*.js`), `www-resident` in the source-map check; `.dockerignore`: `www-resident/**/*.map`; `build-stamp-inputs.json`: `frontend/resident.html`, `frontend/vite.resident.config.ts` |
| I2 attribute rule | `dom.h()` sets only attributes of an allow list (`attrAllowed`) |
| I5 | the resident Vite config no longer takes its output folder from `SW_RESIDENT_OUT` (the add-on copy uses `--outDir`); a unit guard keeps every Hebrew word of `src/resident` in `text.ts` |
| I6 | a refused phone disconnect (also an id `send()` refuses) is said instead of an unhandled rejection; home cards word the hourly limit and server faults too (`flow.writeRefusal`) |

Not changed here (recorded): L4 items 4-5 - `verify()` / `session()` are synchronous and freeze the page while the app works, and "the
object is offered to the gate's origin only, no navigation away" are row ANDROID's (short time-out or an asynchronous contract; an
acceptance test there). I3 - an optional `require-trusted-types-for 'script'` / `worker-src 'none'` in the public listener's CSP is
the tickets / GATE rows' file. I6 - removing the fragment with `history.replaceState` after the link was saved (design T15 accepts
the link in the address); the cookie path list `COOKIE_IN` naming `/r/api/signout` is row GATE's. L2 item 5 - localStorage is per
origin, shared with the public ticket pages: a property of the shared listener, for the design owner. A paired device opened from a
link while its localStorage was empty does not keep that link until a first screen confirms it (the price of L1).

| Check (PC, through run_heavy.sh, 16.12 night) | Commit | Result |
|---|---|---|
| Red: `unit-resident-2690` with stubs that keep today's behaviour | 749cbe463 | 8 failed, 24 passed, 1 skipped (the 8 new / changed tests) |
| Red: `evidence-resident-2690`, desktop, the 3 new tests on a build of 749cbe463 | 749cbe463 | 3 of 3 failed (link overwritten; sign-out button disabled offline; switch drawn where the gate says managed) |
| Red: `test_build_guards_2438.py` | 749cbe463 | 1 failed (no `resident_bundle_present`), 11 passed |
| `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | 118116448 | both exit 0 |
| `eslint src/resident` | 118116448 | exit 0 (the specs and the Vite config are outside the lint config) |
| `node scripts/unused-exports.mjs --enforce` | 118116448 | exit 0 |
| Unit `unit-resident-2690` | 118116448 | 33 passed; the two built-bundle tests again after the rebuild: 2 passed |
| `npm run build:resident` | 118116448 | exit 0; JS 14.98 KB + CSS 3.01 KB gzip; every asset name passes the gate's rule |
| Evidence `evidence-resident-2690`, desktop + tablet + phone | 118116448 | 30 of 30 passed (10 tests x 3 sizes); new phone pictures `mobile-he-10/11/12` |
| `test_build_guards_2438.py` | 118116448 | 12 passed |
| `python scripts/design_ratchet.py`; `scripts/gate/lint_spec_waits.py` on both specs | worktree | every count at its baseline; 0 findings |
| `scripts/i18n_missing_keys.mjs --json` | worktree | kept 877, missing 20, hard-coded 0 - the same as before these fixes (877 > 876 comes from the base; the threshold is not changed here) |

NOT_RUN: the full unit lane and the gate (not this row's to start); `test_release_check.py` (its `run_checks` on the repository is
red on every pilot branch already - the build stamp differs and the tenants migrations are not contiguous - and now also on the
missing `www-resident` build until the release rebuild); the runner (busy with the 2.66 release check; nothing queued there).

### Follow-up review fixes (16.12; review `REVIEW_TENANTS_PAGE_FIXES_2026-12-16`, and G3 of the gate's review; kept outside the repository)

| Item | What changed |
|---|---|
| P-L1 sign-out without storage | `ResidentApp.signout()` sends the sign-out request first, before any storage write, and keeps the "not heard yet" mark in memory as well as in the storage (`signoutOwed`); `flushSignout()` runs when either is set, so a browser that keeps no site storage (or a full one) still ends the device at the gate |
| P-L2 late answers | every sign-out raises `generation`; `boot()`, `enter()`, `refreshMe()` and `afterPaired()` drop an answer of an older generation; a section's frame (`sectionCtx`) belongs to the generation it was drawn in - after a sign-out its `saved.write`, `rerender`, `go` and `refreshMe` do nothing; the next start forgets a saved person also without the paired mark (another tab of the page could have written one after the sign-out), and a start that still cannot tell the gate forgets it too |
| P-L3 expired data | `SavedState.read()` writes the cleaned record back when it finds the person or the saved parts past the 30-day limit (a refused storage still reads as nothing); a read with nothing expired writes nothing |
| G3 (gate review) short 429 | `GateClient.call()`: a 429 whose `Retry-After` header (whole seconds; else the body's `retry_after_s`) is 2 seconds or less is waited out and sent once more - the same body, so the same request id and session; a second 429, a longer wait or a 429 that names no wait is the answer as before (`SHORT_RETRY_S`, `retryAfterOf`, the `sleep` option for tests) |
| P-M1 attribute list | not here: the train adds `value`, `selected` and `rows` to `dom.ts` after the merge with row INBOX; the unit test no longer names `value` among the refused attributes, so neither side's test blocks that |
| P-I4 settings state (asked by the lead after the round) | the section frame carries the page's `generation` (`SectionCtx.generation`; raised by every sign-out and now also when the gate says the device is ended); the settings section keeps its state per generation (`startFor`): the view, the phones list, a refused consent change and a running write start empty for the next person on the same page load, and a late answer for the previous person is dropped (`live`); `consentManaged` stays - it describes the gate, not the person |

Not changed here (recorded): P-I7 - the earlier key `arx.resident.v1` is not removed (never shipped).

| Check (PC, through run_heavy.sh, 16.12) | Commit | Result |
|---|---|---|
| Red: `unit-resident-2690` on a6eafa210 | e8e7c90c0 | 2 failed (the 429 repeat; expired data still stored), 32 passed, 1 skipped |
| Red: `evidence-resident-2690`, the 3 new tests, desktop + tablet + phone, build of a6eafa210 | e8e7c90c0 | 9 of 9 failed (the gate never heard the sign-out and a reload opened home; `GET /me` after sign-out; the stray copy kept) |
| `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | 969eaf177 | both exit 0 |
| `eslint src/resident`; `node scripts/unused-exports.mjs --enforce` | 969eaf177 | exit 0; exit 0 (its note about `src/announce/model.ts#ID_RE` comes from the base) |
| `npm run build:resident` | 969eaf177 | exit 0; JS 15.32 KB + CSS 3.01 KB gzip |
| Unit `unit-resident-2690` | 969eaf177 | 35 passed |
| Evidence `evidence-resident-2690`, desktop + tablet + phone | 969eaf177 | 39 of 39 passed (13 tests x 3 sizes); no new pictures (the phone picture `mobile-he-6-offline` changed only by its time stamp and was kept as it was) |
| `git apply --check` of the `api.ts` diff on row INBOX's `api.ts` (616bbd7ba) | 969eaf177 | applies, line offsets only |
| `scripts/gate/lint_spec_waits.py` on both specs; `scripts/i18n_missing_keys.mjs --json` | worktree | 0 findings; kept 877, missing 20, hard-coded 0 (unchanged) |

| P-I4 red: `evidence-resident-2690`, the new test, desktop + tablet + phone, build of 217b32591 | ae60992df | 3 of 3 failed (the second person's settings still said the first person's refused change) |
| P-I4 green: `tsc` app + tests, `eslint src/resident`, unused exports, `build:resident` | 9f2b754ea | all exit 0; JS 15.39 KB + CSS 3.01 KB gzip |
| P-I4 green: unit `unit-resident-2690`; evidence, desktop + tablet + phone | 9f2b754ea | 35 passed; 42 of 42 passed (14 tests x 3 sizes) |

NOT_RUN (follow-up round): the full unit lane, the gate and the runner (the runner is blocked now); `test_release_check.py` (as above).

## Interfaces later rows use

* **A tab (rows INBOX, PAY):** a module `src/resident/section-<name>.ts` that calls `registerSection({ id, order, feature, label: { he,
  en }, icon, available?, render(ctx) })` and ONE line `import './section-<name>';` in `sections.ts`. `feature` is the gate router's name
  without `gate_` as listed in `/api/me` `features` (a router the installation does not carry gives no tab); `available(me)` may hide it
  per building. Order: home 0, settings 1000 (always last); at most five tabs.
* **A home part (row MSG: the messages feed):** `registerHomePart({ id, order, feature, render(ctx) })`; orders below 10 are the page's
  own cards, a part from 10 on is content and replaces the empty state.
* **An entry page (row LINK: the download page at `/<prefix>/d`):** `registerEntryPage({ route: 'd', render({ lang, link, face,
  continueToApp }) })`; returning `null` continues to the page.
* **The section context:** `ctx.api.get(path)` / `ctx.api.send(method, path, body)` (paths relative to `/<prefix>/api/`, no query string -
  the gate refuses any). A section that may send again (an outbox item, a retry after a lost answer) passes its own `client_request_id`
  (8-64 letters, digits or dashes) and reuses it for that item, so the gate stores it once; otherwise a fresh id is added. A 409
  `request_reused` means "already stored with another body": do not retry it. `ctx.saved.read/write(key)` is the section's offline copy:
  at most 50 000 characters per part (a bigger part is not kept), dropped after 30 days; never put photos, payment references, whole
  inquiry threads or anything that opens the gate there. Also `ctx.online`, `ctx.lang`, `ctx.t({ he, en })`, `ctx.me`, `ctx.go(tab)`,
  `ctx.rerender()`, `ctx.refreshMe()`. `ctx.generation` changes with every sign-out (or ended device): a section that keeps state in its
  module starts it again when it changes and drops an answer that arrives for an older one (settings does; row INBOX's `forgetIfOther`
  compares the device id and may switch to this). After a sign-out the frame of an older generation saves, draws and refreshes nothing.
* **The Android app (row ANDROID)** sets `window.ArxResidentApp` before the page runs, with `version(): string`, `verify(attempt, code):
  string`, `session(): string`, `forget(): void`, and optionally `update(): string` / `installUpdate(): void`. `verify` and `session` return
  the gate's JSON answer with its HTTP status inside (`{"status": 200, "session": ..., "expires_in": ...}`; `status: 0` = no connection);
  `update` returns `{"version": "x.y.z", "required": bool}` or an empty string. The page never sees the device key or credential; inside
  the app it never exchanges a cookie.

## Merge notes

* Shared one-line edits: `frontend/package.json` (two scripts, one step of `build:addon`), `frontend/tsconfig.json`,
  `frontend/tsconfig.tests.json`, `.gitignore`, `smplwise_vms/Dockerfile`, `scripts/design_ratchet.py`; the new folder
  `smplwise_vms/www-resident/`.
* Release: `npm run build:addon` now also writes `smplwise_vms/www-resident/` (index.html + assets; the README placeholder is replaced);
  commit it with `www/` and `www-public/`. Since the security fixes `scripts/release_check.py` has the row "residents' page bundle present
  in the add-on (www-resident)" (red while only the placeholder is there) and checks `www-resident` for source maps; the build stamp's
  inputs list `frontend/resident.html` and `frontend/vite.resident.config.ts` (the page's sources are under `frontend/src` already), so a
  page changed after the release rebuild is red like any other UI change. `smplwise_vms/.dockerignore` drops `www-resident/**/*.map`.
* No migration, no backend change, no new route. The gate's routes are used as they were on `pilot/TENANTS-GATE-2690` (46b7e8550);
  its round-2 fixes (97ce2e429, merged) keep the page's contract: `/api/me` feature names keep the same form, and an app version that
  is not plain digits and dots is stored empty (the page sends the bridge's version as it is).
* `smplwise_vms/backend/tests/gate_always_run.json` conflicts between rows GATE and CORE (both describe `test_tenants_core_2690.py`);
  this branch keeps row CORE's wording of its own test and row GATE's line for its attack tests (git's recorded resolution).
* The tests after the red commit 18bb74767: the credential guard was narrowed to allow fetch's own `credentials: 'same-origin'` option
  (it refused the word itself), the `sections.ts` line rule accepts any `./<name>` module (row LINK's page is not a `section-`), the
  stylesheet test reads `tokens.css` too, the evidence spec opens `about:blank` before a fragment-only address change (a full load), the
  "nothing outside imports the page" guard resolves import paths (it matched a calendars module named `resident`), and two tests were
  added (the page's home parts; the entry page and the sections' API).
* Security fixes and other rows: `frontend/src/resident/api.ts` carries row INBOX's request-id lines byte for byte (`REQUEST_ID_RE` after
  `ID_RE`, the `write()` comment and body, the `send()` comment), so merging INBOX (c5d2feed6) adds nothing there; the single-flight
  change sits in `openSession` / `authed`, apart from those lines. Rows PAY, MSG, LINK and ANDROID carry `api.ts` as it was here, so they take
  the fix with this branch. Shared files touched by the fixes: `scripts/release_check.py` (one helper, one row, the source-map folder
  list), `smplwise_vms/.dockerignore` (one line), `frontend/scripts/build-stamp-inputs.json` (two paths: the stamp digest changes, so
  the release rebuild writes a new `www/build-stamp.json` as it always does), `smplwise_vms/backend/tests/test_build_guards_2438.py`
  (one test). The resident page's saved record moved to `arx-resident:state.v1`; nothing shipped used the old key.
* Follow-up review, `frontend/src/resident/api.ts`: the 429 repeat is four self-contained hunks - `SHORT_RETRY_S` and `retryAfterOf()`
  after `const fail`, the `sleep` option in `ClientOptions`, a private `sleep()` and the `again` parameter of `call()`, and the repeat
  just before `call()`'s last line. They touch none of the request-id lines (still byte for byte row INBOX's) and none of the
  single-flight lines; `git apply --check` of this diff on row INBOX's `api.ts` (616bbd7ba) passes with line offsets only, so INBOX can
  take it as it is. The `dom.ts` allow-list additions of INBOX (`value`, `selected`, `rows`) are the train's step after that merge.
* `scripts/i18n_missing_keys.mjs`: `src/resident/` is listed with the public pages (its own Hebrew and English), like `src/public-ticket/`.
* The English ratchet's "kept" count is 877 against 876 in `docs/i18n/EN_RATCHET.json` on the base of this branch (57d2ea671) already;
  whoever merges the tenants branches settles it (not changed here).

## Decisions and open points (recommendation first)

1. Consent editing - DECIDED (owner: option a; field name by the lead): row GATE adds `consent_editable` (boolean) at the top level of
   `/api/me`. The page draws a control only when it is `true` and otherwise says "handled by the building management". Against an older
   gate without the field the page keeps the earlier behaviour: a 404 to `POST consent` is read as "managed by the building". That gate
   has no answer of its own for the case (its 404 is the uniform one, also for a gate switched off), so the guess stays for that gate
   only; with the field nothing is guessed and a 404 is said as a failure.
2. The app bridge above is defined by this row. Recommendation: row ANDROID adopts it as is. Alternative: ANDROID proposes another shape
   and this row adapts `bridge.ts`.
3. The page's name "הבניין שלי" / "My Building" (title and fallback heading). Recommendation: keep it until the owner names the product
   for residents. Alternative: another name.
4. The building link stays in the address fragment (never sent to a server log) and in localStorage for the next sign-in.
   Recommendation: keep. Alternative: forget it after pairing (a resident who signs out then needs the link again).
5. Evidence pictures are written to `docs/design/evidence/resident-2690/`. The phone set (12 pictures, invented data only) is committed;
   desktop and tablet are produced by the same spec. Recommendation: keep it so. Alternative: commit all three sizes.
