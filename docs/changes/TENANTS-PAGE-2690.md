# TENANTS-PAGE-2690 - the residents' page (its own bundle, pairing, home frame, settings, offline, Hebrew and English)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PAGE-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550 with `pilot/TENANTS-CORE-2690` (6cabcee3a) merged in |
| Design | `docs/changes/CR-TENANTS-2690.md` 10.1 / 10.3 / 11, `docs/security/TENANTS_RESIDENT_GATE.md` (T1, T9, T15, T17, section 8), the gate's routes in `docs/changes/TENANTS-GATE-2690.md`; look ideas from branch `mockup/TENANTS-2690` (rebuilt, not copied) |
| Status | **Built.** Tests: see "Tests" (only what really ran is reported there) |
| Next step | 1. rows MSG / INBOX / PAY / LINK / ANDROID plug in through the interfaces below; 2. the add-on build commits `smplwise_vms/www-resident` at release (see "Merge notes") |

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
    the building link header on the two link routes only; the session in memory only, renewed once on a 401; every write carries a
    `client_request_id`. A section path that is not a plain relative gate path (`../`, `/api/v1`, a query) throws.
  * `bridge.ts` - the Android app contract (see "Interfaces").
  * `flow.ts` - digits of a pasted message, the phone check, refusal wording, what the session exchange means, the first screen.
  * `store.ts` - one localStorage record (`arx.resident.v1`), checked field by field on read, capped at about 200 KB (sections' saved
    parts go first), every storage error swallowed. Sign-out or an ended device keeps the building, its link and the language and
    forgets the person. Never stored: anything that opens the gate (the browser's device credential is the gate's HttpOnly cookie).
  * `registry.ts` - sections (tabs), home parts and entry pages (see "Interfaces"); `sections.ts` is the single import list.
  * `app.ts` - the frame: first opening (building name and one field), the code screen (6 digits, `autocomplete="one-time-code"`,
    `inputmode="numeric"`, paste of the whole WhatsApp message, goes on by itself, resend after the gate's `resend_in`, change number),
    approval waiting, dead link, no link, unavailable, offline, the version-too-old screen, and the app frame (header with building and
    unit, offline / updating banner with a retry button, the section, the bottom bar).
  * `section-home.ts` - greeting, the app's update card, the new-phone card ("I know it" / my phones), the WhatsApp consent question
    (asked once), and an empty state until a feed part exists.
  * `section-settings.ts` - details, consent switch, language, my phones (this phone marked; another phone is disconnected with a second
    press), sign out (second press).
  * `tokens.css` (the product's `--sw-*` token names with the public pages' neutral values, light and dark) and `styles.css` (phone
    first, `100dvh`, safe areas on all four edges, rem sizes, 44 px targets, logical properties, the document scrolls with a sticky
    header and bottom bar, a centred phone column on tablet and desktop).
* Offline: the boot always tries the session exchange first (the cookie may exist when localStorage was cleared); without a connection,
  or while the site updates (a 5xx), the saved home is shown under the banner "Offline - showing what was saved" / "Updating"; with
  nothing saved, a plain offline / unavailable screen. No service worker, no push, no background work.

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
  the gate refuses any; the request id is added), `ctx.saved.read/write(key)` (the section's offline copy), `ctx.online`, `ctx.lang`,
  `ctx.t({ he, en })`, `ctx.me`, `ctx.go(tab)`, `ctx.rerender()`, `ctx.refreshMe()`.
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
  commit it with `www/` and `www-public/`. `scripts/release_check.py` could add a `www-resident` row next to `www-public` (not edited here).
* No migration, no backend change, no new route. The gate's routes are used as they are on `pilot/TENANTS-GATE-2690` (46b7e8550).
* The tests after the red commit 18bb74767: the credential guard was narrowed to allow fetch's own `credentials: 'same-origin'` option
  (it refused the word itself), the `sections.ts` line rule accepts any `./<name>` module (row LINK's page is not a `section-`), the
  stylesheet test reads `tokens.css` too, the evidence spec opens `about:blank` before a fragment-only address change (a full load), and
  two tests were added (the page's home parts; the entry page and the sections' API).

## Decisions and open points (recommendation first)

1. Consent editing when the gate answers 404 (the setting is not "after the first sign-in"): the page shows "managed by the building"
   after the first refusal. Recommendation: the gate adds `consent.editable` to `/api/me` so the switch is never offered when it cannot
   work. Alternative: keep the current behaviour.
2. The app bridge above is defined by this row. Recommendation: row ANDROID adopts it as is. Alternative: ANDROID proposes another shape
   and this row adapts `bridge.ts`.
3. The page's name "הבניין שלי" / "My Building" (title and fallback heading). Recommendation: keep it until the owner names the product
   for residents. Alternative: another name.
4. The building link stays in the address fragment (never sent to a server log) and in localStorage for the next sign-in.
   Recommendation: keep. Alternative: forget it after pairing (a resident who signs out then needs the link again).
5. Evidence pictures are written to `docs/design/evidence/resident-2690/`. Recommendation: commit the phone set for review and keep the
   rest local. Alternative: commit all three sizes.
