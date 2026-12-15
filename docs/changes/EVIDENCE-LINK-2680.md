# EVIDENCE-LINK-2680 - hand an investigation file over by a temporary, protected link

## State and next step

| | |
|---|---|
| Branch | `pilot/EVIDENCE-LINK-2680`; `origin/main` (v2.64.1) merged in at `5f8cd0034`. For a January version (2.68), never `release/*` |
| Migration | **0240** (`migrations/0240_evidence_links.sql`), renumbered from 0243 on the 2.67 train (RELEASE-2670-ALL, docs/changes/RELEASE-2670-ALL.md): the lead's decision was a contiguous sequence without an empty migration, and the file depends on no table or column of 0241 (SUPPORT-WINDOW) or 0242 (SHIFT-AUTO), so only this file moved (0239, 0240 this row, 0241, 0242). The three migration-sequence tests that were red on the branch for the gap at 0240 pass on the train. On this branch alone the file is still 0243. **The table was edited in place before release, and renumbered**: any database that already ran this row's migration under 0243 - the runner's kept databases, a developer's copy, a lab that had this branch - must be recreated (it would try to create the tables again as 0240) |
| Stage 1 - design | **done** |
| Stage 2 - server and tests | **done**; the row's backend files pass on the head except the three sequence tests above (section 15); the five review findings are fixed in `030fbc30f` |
| Stage 3 - screens | **built and checked** (sections 13 and 15): the sender's card, the settings page, the recipient's page `#e.<token>`; browser spec 30/30 on the PC and on the runner; the live check against the real server (fixture data, loopback only) passed |
| Lanes | runner at `030fbc30f` (after the review fixes): the row's backend files with the step-up tests 163 passed / 0 failed; tsc, static checks, budget, builds all green; unit 14 + 50 passed; browser spec 30 passed. Before that, at `bcad00dc6`: whole unit lane 6665 passed / 1 failed (the public bundle cap: corrected in `6c5016eb3`); see section 15 |
| Security review | **done** by an independent reviewer at `e758a4d54`: merge after fixes, nothing blocking, nothing high. Five findings (one medium, four low), all fixed in `030fbc30f`, each with a test that failed first on the code before the fix (section 15); section 16 is updated |
| Owner's decision | recommended, **not confirmed**. Everything is off until an administrator switches it on |
| Next step | 1. done on the 2.67 train: 0243 became 0240; 2. the owner's answers to section 14; 3. done on the 2.67 train: `frontend/src/i18n/lang/en.ts` and `contracts/API_INVENTORY.md` regenerated, both sides taken in `services/backup.py` and `error_text_en.json`, `keptTotal` in `docs/i18n/EN_RATCHET.json` re-taken (951); 4. the release gate of the train |

Source: idea 9 of the ideas page of 12.12 and decision 6 of the versions plan of 14.12 (both private planning files).

## 1. The idea

An investigation file (clips, pictures, notes) goes to the police or an insurer by a temporary, protected link instead of a USB stick.
The sender picks what goes out, gets a **link** and a separate **access code**, sends the link and says the code by another channel. The
recipient opens the link, enters the code, sees that one package, downloads it, and can check that nothing was changed. The sender sees
every step and can stop it at once.

No cloud service and no third party: the site itself serves the page through the external access that already exists.

## 2. How things work today

**Investigation files** (`routers/cases.py`, `services/cases_store.py`). A case holds items: a recording range, a picture, an event, a note,
a bookmark. An item can be *preserved*: an export job writes the clip or picture and its SHA-256 is kept. Editing needs `cases.manage` on
the item's camera; acting on a whole case needs read and manage on **every** item (`_require_whole_case`). Deleting a case removes its
items and pictures.

**Exports** (`services/exports.py`). A worker writes the clip under the exports folder, one folder per job. The files are deleted after
`exports.retention_days` (7 by default). A file that should live as long as a link therefore cannot simply point at the export: it has to
be copied.

**The signed evidence bundle** (`services/bundle.py`, `signing.py`, `bundle_import.py`). One ZIP: files, `manifest.json` with a SHA-256 per
file, `MANIFEST.sha256`, a Hebrew report, and an Ed25519 signature (`manifest.sig.json`) by the site's own key. Schema
`smplwise-evidence-bundle/1`. Any Arx installation verifies it without the site. It is built in memory, and its manifest carries internal
data (camera ids, event ids, user names, job ids) - fine for a colleague, not for an outsider.

**Guests and external access.** There are two doors from outside:

1. the remote channel (`remote_channel.py`): the whole application behind a full sign-in. Not for an outsider;
2. the **public listener** (`services/tickets/public_*.py`): a separate small server in the same process with its own port, thread pool and a
   closed table of routes. It serves the pages a supplier, a guest or a document recipient opens. It has no access to the application's API,
   no cookies on these routes, strict security headers, size and time limits, rate limits per network, per link and for the whole
   installation, and one uniform 404 for everything it will not answer. It must be switched on by the installer and needs a public address.

**Temporary document links** (`services/tickets/out_documents.py`, used by the temperature report). A PDF of at most 2 MiB behind a link; the
token sits in the address fragment (never sent to a server, never in a proxy's log), only its SHA-256 is stored, the number of downloads and
the lifetime are limited. No second proof: whoever has the link has the file.

**The audit log** (`audit.py`). One append-only table with the actor, action, decision, resource and details, kept for a year by default and
readable with `audit.read`. Nothing in it may carry a token, a code or a file's content.

## 3. What is reused and what is new

| Need | Reused | New |
|---|---|---|
| The way in from outside | the public listener, its address, prefix, edge, headers, uniform 404 | five routes in its closed table |
| The link | `links.derive_token` with its own domain, only the hash stored, token in the fragment, header `X-Ticket-Token` | domain `evi`, mark `#e.` |
| Rate limits | the listener's rate gate | one kind for parts of a file |
| What the recipient proves | - | a single-use access code |
| Package and signature | bundle schema, the site's signing key, the existing Verify and Import screens | a builder that writes to disk, without internal data |
| Who may send | `cases.manage` on the whole case and `video.export` on every camera in the package | permission `cases.share` |
| Log | `audit()` | a per-link event list for the sender |
| Page | the public bundle's frame, language and theme code | one lazy page |

## 4. How the recipient proves who they are

**A link alone is never enough.** Two things are needed, and they travel by different roads:

1. the **link** (192-bit value, cannot be guessed), sent by message or e-mail;
2. the **access code** - 8 digits made by the server, shown to the sender **once**, kept only as a keyed hash. The sender says it by phone or
   in person. The card says so in one line and never puts the two in one text to copy.

Together with the code the recipient types their **name**. The site cannot verify it and does not
claim to: the log records it as *stated by the recipient*. What the two steps prove is that the person was handed the code by the sender.

**A second device.** The code works **once**. The browser that enters it gets a session value that only it holds (the server keeps a hash). A
second browser that has the link and even the code gets "this code was already used; ask the sender for a new one", and the sender sees the
attempt. A new code replaces the old session, so there is always exactly one open device.

## 5. What they see

**Before the code:** the site's public name and logo and the sentence "a file was shared with you; enter the access code". No title, no
names, no cameras, no number of files, no sender.

**After the code:** this package only - the title the sender wrote, the sender's note to the recipient, the list of files (kind, camera name,
time, size, SHA-256), downloads left, and when it closes. Files are addressed by their **place in this package** (0, 1, 2 ...), never by a
path, a case id or an item id, and the lookup starts from the link, so there is no identifier that could name something else. No part of the
product is reachable: the listener has no other route for this link.

**What goes into a package.** The sender ticks items. Preserved clips and pictures are ticked at the start; **notes are not** (they are often
internal). Items that were not preserved cannot be included - the card says so and offers to preserve them. Internal identifiers, user names
and job numbers never go into the package.

## 6. For how long

72 hours by default, chosen per link from 24 h / 72 h / 7 days; the administrator sets the default. 7 days is a hard ceiling. At the end the
link answers the uniform 404 and the package file is deleted by the housekeeping pass (checked every pass; the link itself is dead to the
second, because every request compares the clock). The log stays.

## 7. How it is withdrawn at once

One press on the card. The next request gets 404, **including the next part of a download or of a video that is already running**: files are
sent in parts of 4 MiB, and each part checks the link, the session and the clock in the database before a byte leaves. At most one part (4 MiB)
can still arrive. The package file is deleted right after.

The same happens by itself when: the case is deleted, the sender's account is deactivated or deleted, an administrator switches the feature
off, or the module's key is replaced. Nothing revives a withdrawn link - not a backup either: links are never written into an archive.

## 8. Downloads: limited and logged

Each file (and the whole package) can be downloaded a limited number of times: 5 by default, 1-20. Pressing download opens a **transfer** for
one file: the count goes up by compare-and-set (two parallel presses on the last one: one wins), and the transfer may send at most one and a
half times the file's size and only for 6 hours. Inside a transfer an interrupted part can be asked for again without using up a download;
the byte budget stops anybody from turning that into unlimited copies.

Why parts and not one long response: the listener ends every connection after about 7 minutes and drops `Range` headers - both are protections
worth keeping. Parts work inside them, resume after a break, and make the withdrawal immediate.

**The log of a link** (shown to the sender, newest first): created, code issued, page opened (once per device family and hour), wrong code, code
blocked, opened with the stated name, attempt from a second device, transfer started, transfer completed (every part handed out at least
once), the recipient's page reporting a match or a mismatch (its statement, not a check by the site), withdrawn (and why), expired. Never
recorded: token, code, session value, network address, the full browser string. The device is a known browser and system in words ("Chrome ·
Android"); anything else a client sends is the one word "other". The rows that need no code (page opened, a refusal after the code was used
or blocked) have a budget of 100 per link and per kind: at the budget the oldest row of that kind makes room, so the newest is always
there (and a refusal always reaches the audit log, once per device and hour); every other row is always written, and the sender's view shows
all of them with the newest 40 of those two kinds.

## 9. A site that cannot be reached from outside

Then there is no link, and the card says exactly what is missing (the public page is off, there is no public address, the listener is not
running ...) instead of making a link that opens nowhere. It offers the signed package as a file for hand delivery, as today. If the site goes
offline while a link is live, the page does not open until it is back; nothing is stored elsewhere and the lifetime is not extended.

The listener today belongs to the service-request module and answers only while that module is on. The first version keeps this (section 14,
question 2).

## 10. How guessing is stopped

* **The link**: 192 random-looking bits derived with a secret key. An unknown, malformed, expired or withdrawn link gets the same 404; the rate
  gate closes a network, and then the whole surface, on many unknown links.
* **The code**: **five wrong codes in total and the code is dead for good** - not a pause that can be waited out. Chance of a hit: 5 in
  100,000,000. The sender sees it and presses "new code". The count is written before the answer leaves, in the same transaction as the
  comparison, so parallel guesses do not get extra tries. Comparison is constant-time. Text that is not eight digits is refused without
  counting (a typing slip must not burn the link).
* Cost of this rule: somebody who has the link can lock the code on purpose. They gain nothing, the sender is told, and a new code takes one press.
* **The session**: 256 random bits; a wrong one opens nothing (the page shows the code step again, every other route refuses).
* **The file number**: any number outside the package is the uniform 404.

## 11. What a leaked link gives away, and checking that nothing changed

**A leaked link** (a forwarded message, a shared computer) shows that this organisation shared a file, and nothing else. A leaked link **and**
code give nothing once the recipient used the code. A leaked link and code **before** that give the package to whoever is first - the
recipient's own attempt then fails and tells them to call the sender, whose log shows the stranger's entry. That is why the two travel apart.
Files the recipient already downloaded cannot be called back; the card says so when withdrawing.

**Checking.** Three levels, all without a third party:

1. *While downloading* the page computes the SHA-256 of what arrived and compares it with the registered value; it then shows "the file you
   received is exactly the file that was sealed" or a clear failure. The result is reported to the sender's log.
2. *Later, or after passing it on*: "check a file" on the page computes the value of a file from the recipient's disk, in the browser; nothing
   is uploaded. The package also has the list of values as text (`MANIFEST.sha256`) that any standard tool checks.
3. *Against the site's signature*: the manifest is signed with the site's key. The card shows the sender the fingerprint of the key and the value of
   the package, to be read out or put in the covering letter; the existing "verify a bundle" screen of any Arx installation accepts the
   package.

The wording is honest: this proves that the files did not change **since the package was made** and that this site made it. It does not prove
what happened in front of the camera.

## 12. Stage 2: the server

Tables (migration 0240, numbered 0243 on the branch): `evidence_links` (one row per link with its token hash, state, limits, package digest), `evidence_link_files` (place,
name, kind, offset and length inside the ZIP, SHA-256, download count), `evidence_link_transfers` (one row per opened transfer: file, session,
bytes left, end), `evidence_link_events` (the log). No foreign key to `cases`: the log outlives the case.

The package is **one ZIP on disk**, media stored uncompressed, so a single file is a slice (offset, length) of it: one copy on disk, and no
file name from anywhere is ever joined to a path at download time.

Public routes (header only, no cookie, no query):

| Route | Answer |
|---|---|
| `GET /t/api/evidence` | without a live session: the site's name and logo and the state of the code (`code` waits, `used` by another device, `blocked` after five wrong ones). With one: the package |
| `POST /t/api/evidence/open` | the code and the stated name; gives the session value |
| `POST /t/api/evidence/start` | opens a transfer for one file or the whole package |
| `POST /t/api/evidence/part` | one part of an open transfer |
| `POST /t/api/evidence/receipt` | the page reports "complete and matches" / "does not match" |
| `POST /t/api/evidence/leave` | "I am done on this device": ends the session; only a new code opens the link again |

Application routes (signed in, `cases.share`): list, create, one link with its log, new code, withdraw; and the administrator's settings
(`system.configure`): the switch, default duration, default downloads, largest package.

Order of work: migration and service -> package builder -> application routes -> public routes and edge -> housekeeping, case deletion, key
rotation, backup exclusion -> attack tests.

Tests that try to break it: expired; withdrawn (also in the middle of a transfer); guessed code (also in parallel), guessed link, guessed session; a
second device; another link's session, transfer or file number; path tricks in every field; `Range` headers and out-of-range parts; more bytes than
the budget; switch off; deactivated sender; deleted case; what a response, the log and the audit rows contain.

Details decided while writing it:

* settings: duration 24 / 72 / 168 hours, downloads 1-20, largest package 50-1000 MB (500 by default; a signed bundle above 1 GB would not be
  accepted by the existing verifier). At most 30 open links, 200 items in a package, one package in preparation at a time;
* the original file is hashed while it is copied and compared with the value recorded when it was preserved: a copy that changed since then is refused;
* the byte budget of a transfer is the file's size plus the larger of half of it and (at most) one part, so small files can be retried too;
* switching the feature off, a new module key, deleting the case, a deactivated sender and a sender who lost a right **end** the links, each
  with its own reason (`user_inactive` for an account no longer active, `rights_changed` for an active sender who lost `cases.share` or the
  export right on a camera of the package - also when the camera left the floor or site that right came from); switching it on again revives nothing;
* at most four parts are sent at once for the whole installation, and the parts have a rate window of their own, so a download cannot starve
  the other public pages;
* a link never outlives the right to make it: every request asks again whether the sender is an active account (on both sides, the one system
  rule), still holds `cases.share` and may still export the footage of every camera in the package. Found on re-reading: the first version
  looked at one of the two account tables only;
* a **new code** opens the package too, so it needs `video.export` on every camera inside (the link remembers which, also after the item left the
  case). Found on re-reading: without it, somebody denied one camera could reach its footage through a colleague's link;
* the **second factor** (after the review): creating a link and issuing a new code ask for it when step-up is switched on (an explicit call in
  those two handlers; step-up stays off by default, and then nothing changes). Withdrawing needs only `cases.share`, on purpose, and never asks.

## 13. Stage 3: the screens

* **Sender** (`frontend/src/evidence-links/card.ts`, in the side column of the investigation file, above the bundle card). Shown only when the
  server says `can_share`. Off: one quiet line and the hand-delivery button (it makes the signed bundle of the bundle card, the way a file is
  handed over today). On but not reachable from outside: one line with the first missing part, and the same button. On: the open links first,
  at most four, then "show all" inline (the card never scrolls); per link its state badge, recipient, until / ended, files and size, and
  **log**, **new code**, **withdraw** (both ask first). "New link": recipient label, title, message, 24 h / 3 days / 7 days, downloads per
  file, the items of the file paged six at a time (preserved media ticked, notes never ticked at the start, an item without a preserved copy
  cannot be ticked and offers "preserve a copy" to a holder of `cases.manage`). The answer shows the **address and the code in two separate
  boxes with two copy buttons** (never one text), the code grouped 4+4, the proof line (package SHA-256 and signing key); the code is
  forgotten when the dialog closes. The log: the device that entered the code and the stated name, the files with downloads, the events paged
  eight at a time.
* **Administrator** (`frontend/src/evidence-links/settings-form.ts`): הגדרות › אבטחה › "מסירת תיק בקישור" (`#/system/security/evidence-links`,
  `system.configure`, installation only). There is no settings screen of the investigation area; the precedent is the live incident mode of
  the same area, whose settings page is in the same place. The switch, the default validity, downloads per file, the largest package, what is
  missing outside (listed in fix order) and how many links are open. Turning it off with open links asks first ("every open link ends now").
* **Recipient** (`frontend/src/public-ticket/evidence/`, a lazy chunk with its own CSS file, like the document page). The code (8 digits; spaces,
  dashes and Arabic-Indic digits accepted) and the stated name; a wrong code says how many tries are left; used / blocked say "ask the sender
  for a new code". Open: title, message, "opened for", until, the files paged six at a time with size, SHA-256 and downloads left, the whole
  package first. A download comes in parts; each part is hashed as it arrives (an incremental SHA-256 in the page, checked against node's in
  the unit spec); the whole is compared with the registered value, the receipt is sent, and **only a matching file is saved** (an opaque
  `application/octet-stream` blob under the server's checked name). A clip or picture that matched can be viewed in the page (a `blob:` URL,
  CSP `media-src blob:`). "Check a file": a saved file is hashed in the browser and compared with the package; nothing is sent. "Finish on this
  device" ends the session. The token and the session stay in memory only (a reload ends access on that device: the code is single use). Four
  languages (ar / ru written by the developer, dev-marked), light and dark from the site's setting.
* **Shared files touched** (each a one-line addition; expect simple conflicts at the train merge): `shell/nav.ts` (the tab, its permission,
  installation only), `screens/system-security.ts` (the sub-page), `screens/system-index.ts` (the search entry), `screens/investigate-cases.ts`
  (the card above the bundle card), `i18n/lang/en/i18n/msg/shell.ts` and `msg/system-b.ts` (two English texts), `i18n/lang/en.ts`
  (generated: run `node scripts/i18n-split-langs.mjs` after the merge rather than resolving it by hand), `public-ticket/state.ts` and
  `public-ticket/main.ts` (the `#e.` mode). Tests: the security tab list pinned in `tests/unit-nvr-cameras-logic.spec.ts` gains
  `evidence-links`.
* **Kept Hebrew count** (`docs/i18n/EN_RATCHET.json`, `keptTotal` 876 -> 877, raised with `--ratchet --allow-raise`): the one new settings
  search entry carries Hebrew search keywords, which are matched against the query and are kept Hebrew by the rule of that block
  (`i18n-keep-start` in `system-index.ts`); its English keywords are beside it. No other Hebrew literal was added outside the catalogues.
* **Design ratchet**: no count above the baseline (the item picks use the shared `sw-checkbox`; sizes are tokens, borders `thin`).

## 14. Open questions (the recommended option is what gets built)

1. **Is the access code told by phone (recommended), or sent by the site in a second message?** Recommended: by phone. It needs no third party
   and really is a second road. Sending it through the site's own messaging can be added later as an option.
2. **May the link work on a site where the service-request module is off?** Recommended: not in the first version; the card says what is missing.
   Separating the public page from that module is a change of its own and needs its own review.
3. **How many devices?** Recommended: one at a time; a new code moves the access to another device.
4. **Default duration and downloads?** Recommended: 72 hours, 5 downloads of each file, at most 7 days.
5. **A mark burned into the picture (site name and time)?** Recommended: not now. It means re-encoding the video: heavy on a small server, and the
   result is no longer the original file. If wanted later: a second copy next to the original, off by default.
6. **May the sender include notes?** Recommended: yes, but never ticked at the start.
7. **Who may send?** Recommended: a permission of its own (`cases.share`), given at first to administrators only.

## 15. Results

Stage 1: nothing was run (design only).

Stage 2 (WIP). `a5b04ea5d` = before the two corrections found on re-reading; `a94c7a798` = with them.

| Check | Commit | Result |
|---|---|---|
| `tests/test_evidence_link_2680.py` (27) | `74b77446e`, PC | 26 passed, 1 failed on a wrong attribute name in the test itself, corrected |
| `tests/test_evidence_link_attacks_2680.py` (33 then) | `74b77446e`, PC | 33 passed |
| both files again, with the 4 new tests | `a94c7a798`, PC | all 64 passed. After the SQL move (`a704f0d5d`) only a part of them ran again, next line but one |
| wide set: 212 touched test files (public listener, links, cases, bundle, backup, migrations, janitor, permissions, wire models, texts) | `a5b04ea5d`, runner | 6730 passed, 1 skipped, **5 failed**: the router SQL ratchet (corrected, `a704f0d5d`); the golden order of the housekeeping (corrected, `10b713b57`); and three that only say that the migration numbers jump from 239 to 243 (`test_release_check`, `test_water_meters_s1`, `test_migrations_263_upgrade`) - expected until 0240-0242 are in the same train, else 0243 must be renumbered |
| `test_janitor`, `test_router_sql_ratchet_2620` and the main way of the row's own tests (18) | `10b713b57`, PC | 18 passed |
| `scripts/gen_wire_types.py`, `scripts/wire_ratchet.py` | `a5b04ea5d` | written; 892 of 892, unchanged |
| `scripts/api_inventory.py` | `a5b04ea5d` | 2053 routes (7 new) |
| `request_strict_ratchet`, `error_contract_inventory`, `i18n_backend_errors` as scripts | | NOT_RUN (the result was not read) |
| the whole backend suite, frontend type check and build | | NOT_RUN |
| a real browser, a real external address, a large package (500 MB) | | NOT_RUN |

Stage 3 and the repeat on the head (15.12). `5f8cd0034` = the head after merging `origin/main` (v2.64.1); stage 3 is frontend only
(`a94f6ac82` and the two fixes after it), so the backend results on `5f8cd0034` hold for it.

| Check | Commit, where | Result |
|---|---|---|
| the row's backend files: `test_evidence_link_2680`, `test_evidence_link_attacks_2680`, `test_janitor`, `test_router_sql_ratchet_2620`, plus the three sequence tests (3 processes) | `5f8cd0034`, runner | **101 passed, 3 failed** - only `test_release_check::test_repository_is_release_consistent`, `test_water_meters_s1::test_migration_numbers_contiguous`, `test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final` (the gap before 0243) |
| the wide set: backup, bundle, bundle import, cases, the public listener (app, links, server, prefix), migrations, wire ratchet and route coverage, error inventory, backend texts, route uniqueness, singletons, custom roles, strict requests, sensitive backup (3 processes) | `5f8cd0034`, runner | exit 0 in all three; about 449 passed, 1 skipped (counted from the progress lines: that run printed no summary line) |
| the three sequence tests on a scratch merge of this row + SUPPORT-WINDOW-2670 + SHIFT-AUTO-2670 + ALARM-STATS-2670 (throwaway worktree, removed) | `224cd6baa`, runner | **3 failed, 21 passed**: the files are 0239, 0241, 0242, 0243 - 0240 is missing. Merge conflicts met on the way, all simple unions for the train: `services/backup.py` (the never-exported tables), `error_text_en.json`, `contracts/API_INVENTORY.md`, `frontend/src/i18n/lang/en.ts` (regenerate) |
| `tsc --noEmit -p tsconfig.json` | `a94f6ac82`, PC | 0 errors |
| eslint on the row's source files | `a071d2aed`, PC | 0 errors, 0 warnings |
| unit: `unit-evidence-links-2680` (14) + `unit-public-doc`, `unit-public-consent`, `unit-shift-handover-2640`, `unit-settings-index`, `unit-settings-search-en-2490`, `unit-i18n-lang-packs-2443` | `a94f6ac82`, PC | 61 passed |
| `vite build`, `vite build -c vite.public.config.ts` (to a scratch folder; `www-public` is the lead's at release) | `a94f6ac82`, PC | both built; the evidence page is its own lazy chunk (`evidence-page-*.js` 32 kB, `.css` 1.8 kB) |
| browser spec `evidence-evidence-links-2680` (desktop, tablet, phone; workers=2), first run | `a94f6ac82`, PC | 21 passed, 9 failed - all in the spec itself: an `sw-dialog` host has no box of its own (its content is fixed), and a second public page opened on the same path with only another fragment, which is no navigation. Both corrected in `a071d2aed`. The screenshots of that run showed two real faults on the recipient's page, also corrected there: on a phone the file description wrapped word by word beside the buttons, and the sealed line was forced left-to-right over Hebrew words |
| PC: whole unit lane (`playwright.unit.config.ts`, workers=2) | `25ff8983d` (working tree), PC | 6663 passed, 34 skipped, **3 failed**, all from this row and corrected in `bcad00dc6`: the pinned security tab list (`unit-nvr-cameras-logic`), a Hebrew text with the right-pointing path separator (`unit-uxfix-rtl`), the kept-Hebrew count (`unit-i18n-en-ratchet-2490`, see section 13). Rerun of those three files + the row's unit spec: **44 passed** |
| PC: static - lazy tags, eslint `src`, unused exports, design ratchet, `tsc -p tsconfig.tests.json` | `25ff8983d`..`bcad00dc6`, PC | lazy OK, eslint 0, tests typecheck 0; unused exports and the design ratchet first failed (an exported type nobody imports; 53 px values, one native check box) and pass after `25ff8983d` |
| PC: `tsc --noEmit`, `vite build`, public build, browser spec (desktop, tablet, phone) | `bcad00dc6`, PC | tsc 0 errors; both builds; spec **30 passed** (2.6 min) |
| Runner (`~/work/slotb.sh`, own worktree): tsc, typecheck tests + scripts, lazy tags, eslint, unused exports, design ratchet, speclint, the row's unit spec, build, public build, budget, browser spec, whole unit lane | `bcad00dc6`, runner | tsc 0; typecheck 0 / 0; lazy OK; eslint 0; unused OK; design: no count above the baseline; speclint 0 findings; unit row **14 passed**; build and public build OK (evidence chunk 32.13 kB js / 12.47 kB gzip, 2.18 kB css); budget OK; browser spec **30 passed** (32 s); whole unit lane **6665 passed, 34 skipped, 1 failed**: `unit-public-ticket` "a built bundle ... within the 62 KB gzip budget" - the runner checks the freshly built public bundle, and the new lazy evidence chunk was counted into the ticket page. Corrected in `6c5016eb3` (its own bucket, cap 14 KB; measured 13,205 B; the ticket page 56,123 B under its 63,488 B cap) |
| `unit-public-ticket` on the corrected test, against the row's own public build (the committed bundle folder moved aside and put back) | `6c5016eb3`, PC | **31 passed** (the budget test ran on the new bundle). The same run queued on the runner waited behind eight jobs and was withdrawn |
| **Live check** (scratch, not committed): the REAL application and public listener from the row's fixture world (`tests/evidence_link_world.py`: invented names and bytes) on the loopback address, the built `dist` + public bundle, a real headless Chromium; Hebrew and English, desktop / tablet 1024x768 / phone | `bcad00dc6`, PC | **passed**: the card loads the server's links (RTL / LTR, the page does not scroll at any size); a new link made through the real server (4 items offered, 1 without a preserved copy refused), the answer shows the address with `#e.` and the code 4+4 apart; the log reads the server's files and events; the settings page reads the server's state (switch, open count) at every size; the recipient's page: the code screen, a wrong code answers "4 tries left", the right code opens 4 files, the whole package downloads in parts, its hash matches the registered value, the receipt is accepted, "finish" ends the session; the token is removed from the address bar on load |

Pixel baselines: the row adds no pixel spec; its screenshots are evidence (`docs/evidence/EVIDENCE-LINK-2680/`), so there is no baseline to refresh.

NOT_RUN: the whole backend suite (never on the PC; the train's gate runs it); a real external address (the site was not touched - the
live check served the public listener on the loopback address only); a package near the 500 MB cap (the fixture packages are kilobytes;
the part-by-part path is covered by the attack tests and the live download); a real phone browser (Chromium with phone and tablet sizes
only); pixel baselines (none exist for this row).

Nothing of this row is left on the runner: its worktrees (`~/work/EVIDENCE-LINK-2680`, the scratch merge) and output folders are removed.

After the independent review (15.12). `e758a4d54` = the reviewed head; `030fbc30f` = the five fixes. Each fix has a test written first; the
new and changed tests were run against the reviewed code before any fix.

| Finding (neutral words) | Fix | Test (A = `tests/test_evidence_link_attacks_2680.py`) | Red first |
|---|---|---|---|
| the link log keeps every row after the code | only a page opened and a refusal (both need no code) have a budget: 100 per link and per kind (`KNOCKS_MAX`); the shared cap is gone; the sender's view shows every other row plus the newest 40 of those two kinds (`KNOCKS_SHOWN`) | A `test_page_opens_and_refusals_have_a_budget_of_their_own_and_never_crowd_out_the_rest`, `test_a_flood_after_the_download_leaves_the_real_rows_in_the_senders_view`; `test_a_flood_of_knocks_does_not_fill_the_log` now sets the new budget | PC on the reviewed code: after 120 knocks all six later rows (wrong code, download, completed, both reports, left) were dropped; the view showed only knocks, none of created / unlocked / download / completed |
| a transfer is complete when every part went out | one bit per part number (`parts_done`, migration 0240); a part asked for again spends budget and never completes the file; the receipt rows are `match_reported` / `mismatch_reported`, worded as the recipient's page reporting it; "transfer completed" reads "every part of the file was sent" | A `test_a_transfer_is_complete_only_when_every_part_went_out`; M `test_the_whole_way` and A `test_a_receipt_needs_every_byte_and_tells_the_sender_about_a_mismatch` take the new names | the first part asked for five times (as many bytes as the file) completed the transfer and the receipt was recorded |
| the device word is known words or one fixed word | `public_evidence.device_word`: a known browser and system, else `other` - in the log, the device key and the audit details; the card shows `other` as "Other browser" / "דפדפן אחר" | A `test_the_device_is_a_known_browser_and_system_or_one_fixed_word`; U `links: open ones first...` | a User-Agent with free text reached the log as written |
| a link never outlives the right to make it, camera by camera | every request and the housekeeping ask `video.export` on every camera kept on the link, next to the active-account and `cases.share` checks; the housekeeping ends it as `user_inactive` | A `test_a_link_ends_when_its_sender_may_no_longer_export_a_camera_in_it` | after the sender was denied the camera, the link still answered with its package |
| the second factor on create and new code | an explicit `step_up.guard(... "cases.share")` in the create and new-code handlers only; `cases.share` is not a gated permission, withdrawal never asks; step-up stays off by default | A `test_with_step_up_on_making_a_link_and_a_new_code_need_the_proof_and_withdrawing_never`, `test_with_step_up_off_making_a_link_and_a_new_code_ask_nothing_more` | with step-up on, a link was made (201); the "off" test passed before and after, on purpose: off changes nothing |

| Check | Commit, where | Result |
|---|---|---|
| the new and changed tests on the reviewed code (PC, before any fix) | `e758a4d54` + the tests | 6 failed, 1 passed (the "step-up off" test, which must pass in both) |
| A on the reviewed code with the committed tests (own worktree, `~/work/slotb.sh`) | `e758a4d54` + A of `030fbc30f`, runner | **8 failed, 36 passed**: the six new tests and the two changed ones (`mismatch` instead of `mismatch_reported`; no knock budget) |
| the same tests after the fixes | `030fbc30f`, PC | 9 passed |
| `test_evidence_link_2680`, `test_evidence_link_attacks_2680`, `test_janitor`, `test_router_sql_ratchet_2620`, `test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490`, `test_secfix_stepup_lockout_2520`, `test_wire_drift_2550`, `test_migrations`, `test_backup` (2 processes) | `030fbc30f`, runner | **163 passed, 0 failed** (71 + 92) |
| tsc; row unit spec; build; public build; browser spec (desktop, tablet, phone; workers=2) | `030fbc30f`, runner | tsc 0; unit 14 passed; both builds (evidence page 32.1 kB); spec **30 passed** |
| lazy tags, eslint `src`, unused exports, design ratchet, speclint, bundle budget; unit `unit-i18n-lang-packs-2443`, `unit-settings-search-en-2490`, `unit-public-ticket` | `030fbc30f`, runner | all OK, nothing above a baseline; 50 passed |
| `scripts/gen_wire_types.py` | `030fbc30f` | one line changed in `wire-evidence-links.ts` (the two receipt names) |

NOT_RUN after the fixes: the three sequence tests (unchanged cause: the 0240 gap); the whole unit lane; the live check. The runner worktrees
and output of this round are removed.

Left as it is, on purpose: `services/ha_user_auth.agent_family` keeps its free-text fallback for the other features that call it (the
session list, the client keys of the ticket page); this row now filters its result to known words before anything is written.


Delta review of the five fixes (15.12): merge; four small follow-ups done in `8203fd612`, each with a test written first and run red on
the PC against `8bba7c071` before the fix:

| Follow-up | Fix | Test (A) |
|---|---|---|
| the newest knock is kept | at the budget the oldest row of that kind makes room; the refusal audit row stays once per device per hour | A `test_at_the_budget_the_oldest_knock_makes_room_so_a_later_one_is_logged_and_audited` |
| the sender's rights are read once per request | one rights evaluator for `cases.share` and every camera on the link | A `test_the_senders_rights_are_read_once_per_request_whatever_the_number_of_cameras` |
| an end reason of its own | an active sender who lost `cases.share` or the export right on a camera (binding removed, camera denied, camera left the floor or site the right came from) ends the link as `rights_changed`; a deleted or disabled account stays `user_inactive`; card texts for both | A `test_a_camera_that_leaves_the_floor_the_right_came_from_ends_the_link_as_rights_changed`; the "may no longer share" and "may no longer export" tests now expect `rights_changed` |
| migration edited in place | one line in the state table | - |

| Check | Commit, where | Result |
|---|---|---|
| A of `8203fd612` on `8bba7c071` (own worktree, `~/work/slotb.sh`) | runner | **5 failed, 42 passed**: the five tests above |
| `test_evidence_link_2680`, `test_evidence_link_attacks_2680`, `test_janitor`, `test_migrations`, `test_router_sql_ratchet_2620`, `test_wire_drift_2550` (2 processes) | `8203fd612`, runner | **112 passed, 0 failed** (43 + 69) |
| tsc; row unit spec; lazy tags, eslint, unused exports, design ratchet, speclint | `8203fd612`, runner | tsc 0; unit 14 passed; all OK, nothing above a baseline |

NOT_RUN after the follow-ups: the browser spec (only card texts changed), the whole unit lane, the three sequence tests (the 0240 gap),
the live check. Not done: paging the detail view (not asked for).


## 16. Map for the independent security review

Written by the row's author as the reviewer's starting map; it is **not** the review. Every claim names the test that proves it
(`tests/test_evidence_link_2680.py` = M, `tests/test_evidence_link_attacks_2680.py` = A, `frontend/tests/unit-evidence-links-2680.spec.ts` = U).

**Application routes** (signed in; the session and CSRF rules of every application route apply):

| Route | Who may call | Notes and proof |
|---|---|---|
| `GET /evidence-links/settings` | `system.configure` at the installation | M `test_only_an_administrator_turns_it_on_and_it_is_audited` |
| `PUT /evidence-links/settings` | `system.configure` at the installation; audited `case.link.settings` | turning off ends every open link (A `test_switching_off_ends_every_link`); only an exact `true` is on (A `test_a_switch_that_is_not_exactly_on_is_off`); a restore never turns it on (M `test_a_backup_never_carries_a_link_and_a_restore_never_turns_the_feature_on`) |
| `GET /cases/{id}/links` | the case must be readable; the links only for `cases.share` at the installation (`can_share` says so; the card is hidden otherwise) | M `test_who_may_send` |
| `POST /cases/{id}/links` | `cases.share` + read and manage on **every** item of the file + `video.export` on every camera in the package + the second factor when step-up is switched on (off by default); audited `case.link.create` | M `test_who_may_send`, `test_the_whole_file_and_every_camera_decide`, `test_items_without_a_preserved_copy_or_of_another_case_are_refused`, `test_a_copy_that_changed_since_it_was_preserved_is_never_sent`, `test_size_room_and_one_build_at_a_time`, `test_a_site_that_cannot_be_reached_says_what_is_missing_and_makes_no_link`, `test_the_texts_are_checked` |
| `GET /cases/{id}/links/{link}` | `cases.share` | the log never carries the code, the token or the session (A `test_no_secret_is_stored_logged_or_audited`) |
| `POST /cases/{id}/links/{link}/code` | `cases.share` + `video.export` on every camera the link was made with (kept on the link, also after an item left the file) + the second factor when step-up is on; audited `case.link.code` | the old code and the device that used it end (A `test_a_new_code_needs_the_cameras_of_the_package`; M `test_the_code_is_in_one_answer_only`); step-up off: nothing more is asked (A `test_with_step_up_off_making_a_link_and_a_new_code_ask_nothing_more`); on: create and new code need the proof, nothing is made before it, withdrawal never asks (A `test_with_step_up_on_making_a_link_and_a_new_code_need_the_proof_and_withdrawing_never`) |
| `POST /cases/{id}/links/{link}/withdraw` | `cases.share` (on purpose: stopping is never harder than sending); audited `case.link.withdraw` | ends from the next request on, also mid-download (A `test_a_withdrawal_stops_a_running_video_at_its_next_part`, `test_a_withdrawal_holds_even_while_the_file_is_still_on_the_disk`) |

A link never outlives the right to make it: each public request checks that the sender is still an active account, still holds
`cases.share` and may still export every camera in the package (A `test_a_deactivated_sender_ends_the_link_at_once`,
`test_a_sender_who_may_no_longer_share_ends_the_link_at_once`, `test_a_link_ends_when_its_sender_may_no_longer_export_a_camera_in_it`); deleting the
file and a new module key end its links (A `test_deleting_the_investigation_file_ends_its_links`, `test_a_new_module_key_ends_every_link`).

**Public routes** (the public listener only; token in `X-Ticket-Token`, session in `X-Ticket-Session`; no cookie, no query, closed route table;
`Cache-Control: no-store`; strict CSP with `media-src blob:` as the one addition, A `test_the_page_may_play_a_received_clip_and_nothing_else`):

| Route | Needs | Refusals |
|---|---|---|
| `GET /t/api/evidence` | the token | without a live session only `{state: code / used / blocked}` and the site's public name, logo and theme - nothing about the file (A `test_before_the_code_nothing_about_the_file_is_shown`); with one, the package without internal names (A `test_the_recipient_never_sees_internal_names`) |
| `POST /t/api/evidence/open` | token + 8-digit code + stated name | 403 `evidence_code_wrong` with `attempts_left`; 5 wrong in all -> 409 `evidence_code_blocked` for good (A `test_guessing_the_code_kills_it_for_good_after_five`, `test_parallel_guesses_get_no_extra_tries`); a malformed code or name costs no attempt (A `test_what_is_not_a_code_costs_no_attempt`, `test_a_refused_body_is_not_a_free_guess`); one device: 409 `evidence_code_used` (A `test_a_second_device_is_turned_away_and_the_sender_sees_it`, `test_the_code_is_taken_once_when_devices_race`) |
| `POST /t/api/evidence/start` | token + session | 403 `evidence_session` (A `test_a_guessed_or_old_session_opens_nothing`); 409 `evidence_downloads_used` (A `test_downloads_are_counted_and_the_bytes_of_one_download_are_bounded`, `test_the_last_download_is_won_once`) |
| `POST /t/api/evidence/part` | token + session + a transfer of this session | 409 `evidence_transfer_spent` past the byte budget or the transfer's life (A `test_a_transfer_ends_by_itself`); another link's transfer, session or file number is worth nothing (A `test_another_links_transfer_session_and_file_numbers_are_worth_nothing`); `Range` / conditional headers change nothing (A `test_ranges_and_conditions_change_nothing`); a package changed on disk is not served (A `test_a_package_changed_on_the_disk_is_not_served`); 429 `busy` when four parts are in flight on the whole listener (A `test_at_most_four_parts_at_once_and_a_lost_place_comes_back`) |
| `POST /t/api/evidence/receipt` | token + session + transfer | accepted only after every part number was handed out at least once (a part asked for again never completes the file, A `test_a_transfer_is_complete_only_when_every_part_went_out`); logged as the page's report, a mismatch shown to the sender (A `test_a_receipt_needs_every_byte_and_tells_the_sender_about_a_mismatch`) |
| `POST /t/api/evidence/leave` | token + session | the link stays closed on every device until a new code (A `test_finishing_on_a_device_closes_the_link_until_a_new_code`) |

**What an outside holder of the link alone gets**: the site's public name and logo and whether a code can still be entered. Not the title, the
message, the file names, sizes or values. An unknown, expired, withdrawn or switched-off link is the same uniform 404 as any other unknown
address (A `test_an_expired_link_is_gone_to_the_second_and_its_file_is_deleted`, `test_a_guessed_link_is_the_same_404_and_locks_the_network`).
No path from the outside is joined to a file name (A `test_path_tricks_have_nothing_to_act_on`, `test_there_are_no_other_paths`).
**With the code** (one device): the package for the link's life, each file at most the set number of times.

**Expiry and revocation**: 24 h / 3 days / 7 days, ended to the second; the package is deleted at the end. Withdraw, switch off, new module
key, deleted file, deactivated sender (`user_inactive`), lost `cases.share` or lost `video.export` on a camera of the package
(`rights_changed`, A `test_a_camera_that_leaves_the_floor_the_right_came_from_ends_the_link_as_rights_changed`) end the link at the next
request; the sender's rights are read once per request for all the cameras (A `test_the_senders_rights_are_read_once_per_request_whatever_the_number_of_cameras`);
switching on again revives nothing.

**Audit rows** (append-only, never the code, token or session): `case.link.settings`, `case.link.create`, `case.link.code`,
`case.link.withdraw` / `case.link.end` (with the reason), `case.link.unlock` (allowed with the stated name and device; denied with
`code_wrong` / `code_blocked` / `code_used`), `case.link.download`, `case.link.receipt` (M `test_every_step_is_in_the_audit_log`). The device
in the log and in the audit details is a known browser and system or the word "other" (A `test_the_device_is_a_known_browser_and_system_or_one_fixed_word`).
Page opens and refusals have a budget of their own and never crowd out the other rows (A `test_a_flood_of_knocks_does_not_fill_the_log`,
`test_page_opens_and_refusals_have_a_budget_of_their_own_and_never_crowd_out_the_rest`); at the budget the oldest makes room, so a later page
opened or device turned away is logged and audited (A `test_at_the_budget_the_oldest_knock_makes_room_so_a_later_one_is_logged_and_audited`); the sender's view keeps every other row whatever
came after it (A `test_a_flood_after_the_download_leaves_the_real_rows_in_the_senders_view`).

**Rate limits** (`services/tickets/ratelimit.py`): per proved token 60 requests a minute (the reads and posts); parts have their own window, 240
a minute per link (A `test_the_parts_have_a_window_of_their_own`); failed lookups of well-formed tokens 20 a minute per client network and 300
a minute for the whole installation; at most four parts in flight on the whole listener, so other public pages always have room.

**The recipient's page** (U): DOM from text nodes only; no storage, cookie, `sendBeacon` or `window.open`; `credentials: 'omit'`,
`redirect: 'error'`, `referrerPolicy: 'no-referrer'`, `cache: 'no-store'`; the token and the session in headers only; one anchor whose
address is the page's own `blob:` URL of an `application/octet-stream` blob, under the server's name only when it is a plain
`[A-Za-z0-9._-]` name with a known extension; a file that does not match is never saved; a video or picture shows a `blob:` URL only.

**Open for the reviewer**: (1) settled after the review: creating a link and issuing a new code ask for the second factor when step-up
is switched on (an explicit call in those two handlers; `cases.share` is not a gated permission, so a withdrawal never asks). (2) The stated name is the recipient's own words, recorded as typed (shown to the sender as such, never as an
identity). (3) The code is told by another channel (section 14, question 1): the site never sends it.
