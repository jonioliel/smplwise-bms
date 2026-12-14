# EVIDENCE-LINK-2680 - hand an investigation file over by a temporary, protected link

## State and next step

| | |
|---|---|
| Branch | `pilot/EVIDENCE-LINK-2680`, base `origin/release/2641-all` (`b7f874d92`). For a January version (2.68), **not** 2.64.1. Never push to `release/*` |
| Migration | 0243 (reserved for this row; 0240-0242 belong to other rows) |
| Stage 1 - design | **done** (this note) |
| Stage 2 - server and tests | **written, pushed and tested**, except for what section 15 lists as NOT_RUN |
| Stage 3 - sender's card and recipient's page | not started |
| Owner's decision | recommended, **not confirmed**. Everything is off until an administrator switches it on |
| Must happen before it boards a version | an independent security review of the public routes |
| Next step | 1. once on the head: the two test files of the row (about 8 minutes on the PC); 2. stage 3 (section 13): the sender's card, the administrator's switch, the recipient's page `#e.<token>` in `frontend/src/public-ticket/evidence/`; 3. the security review |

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
blocked, opened with the stated name, attempt from a second device, transfer started, transfer completed, "received and matches" reported by
the page, withdrawn (and why), expired. Each also goes to the audit log. Never recorded: token, code, session value, network address, the
full browser string. The device is recorded as a family ("Android phone", "Windows computer").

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

Tables (migration 0243): `evidence_links` (one row per link with its token hash, state, limits, package digest), `evidence_link_files` (place,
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
* switching the feature off, a new module key, deleting the case and a deactivated sender **end** the links; switching it on again revives nothing;
* at most four parts are sent at once for the whole installation, and the parts have a rate window of their own, so a download cannot starve
  the other public pages;
* a link never outlives the right to make it: every request asks again whether the sender is an active account (on both sides, the one system
  rule) and still holds `cases.share`. Found on re-reading: the first version looked at one of the two account tables only;
* a **new code** opens the package too, so it needs `video.export` on every camera inside (the link remembers which, also after the item left the
  case). Found on re-reading: without it, somebody denied one camera could reach its footage through a colleague's link;
* **for the security review**: `cases.share` is not in the list of actions that ask for a second factor again (that option is off by default);
  recommended: add it. Withdrawing needs only `cases.share`, on purpose.

## 13. Stage 3: the screens

* **Sender**: a card in the investigation file. Off or not reachable: one quiet line with the reason and the hand-delivery button. On: the
  list of links with their state, "new link", and per link: the log, new code, withdraw. No scrolling inside the card.
* **Recipient**: a page in the public bundle (`#e.<token>`), Hebrew and English, light and dark, phone, tablet, desktop. A lazy chunk like the
  document page.
* **Administrator**: the switch and the three values in the settings screen of the investigation area.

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

Nothing of this row is left running on the runner; the output of the wide set is in `~/work/evl2680-out`, its start script is `~/work/evl2680-be.sh`.
