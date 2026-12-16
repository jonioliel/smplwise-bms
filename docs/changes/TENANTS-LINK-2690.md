# TENANTS-LINK-2690 - the residents' app link: one link per building, sending it, the download page (phase 1A, wave 3)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-LINK-2690`, from `pilot/TENANTS-GATE-2690` (`46b7e8550`), with `pilot/TENANTS-CORE-2690` and `pilot/TENANTS-RESIDENTS-2690` (`445d099ab`) merged in (`e1378cc22`); review fixes on top of the gate's, the residents' and the core's heads (last merged: gate `97ce2e429` in `782fde2dd`, residents `d86312701` with core `87b301a5b` in `5ac94c51d`) |
| Design | `docs/changes/CR-TENANTS-2690.md` 5.6, 8.1, 8.2, 10.3, 10.4, 13 "App link"; `docs/security/TENANTS_RESIDENT_GATE.md` section 9, T15, T16, T18; owner decisions 15.12 (direct download link in phase 1, iPhone in the browser, no data inside the APK) |
| Migration | `0248_tenants_link.sql` |
| Status | **Built; security review 2026-12-15 fixed (2 High, 7 Medium, 9 of 10 Low - see "Review fixes"); the review of the fixes 2026-12-16 fixed (1 High, 3 Medium, 6 of 7 Low, one note - see "Second review fixes"); its round-2 review 2026-12-16 fixed (2 Medium, 4 of 5 Low; L3 is the gate row's - see "Third review fixes"); tests see below.** |
| Next step | 1. the lead reviews the fixes and registers the row; 2. the PAGE row mounts `src/resident/download-page.ts` on `/d` (until its bundle `www-resident/index.html` is in the image, nothing is sent: blocker `no_page`); 3. the ANDROID row registers the hand-off address; 4. the ANDROID row's first release writes the owner's residents' key fingerprint into `app_release.RESIDENT_CERT_SHA256` - until then NO package is offered (`no_pin`); 5. the owner's counsel answers L9 (below) |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

- `migrations/0248_tenants_link.sql`
  - `tenant_link_sends`: one row per message of the link - card, building, channel (`whatsapp`), state (`queued` until the WhatsApp
    interface answers, then `sent` / `refused` / `not_sent` / `unknown` / `undelivered` / `cancelled`) and reason, the user who sent it,
    times. No number, no text, no link. No foreign key on the card (a restored backup keeps the card's history). 12 months.
  - `tenant_app_seen`: the installed app's version per paired device (the "update available" of the device list).
- `services/tenants/app_release.py` - the residents' package (`SmplWiseResident.apk` + `SmplWiseResident.apk.json` in the downloads
  folder). Offered only when ALL hold, else nothing is offered and the management sees why:
  - the sidecar is a small JSON object with exactly `applicationId`, `versionCode`, `versionName`, `sha256`, `signing`, `certSha256`;
  - `applicationId` is `com.smplwise.resident` in the sidecar AND in the APK manifest (binary XML), `versionCode` matches;
  - the file's SHA-256 is the sidecar's;
  - `signing` is `release`, the APK signing block (v2 / v3 / v3.1) holds a certificate, not the Android debug one, whose SHA-256 is the
    sidecar's `certSha256` and - once the owner's key exists - `RESIDENT_CERT_SHA256`;
  - both files are regular files in the folder (no link out), within the size caps.
  - The answer is cached on the two files' times and sizes, so a replaced package or sidecar is checked again on the next read.
  - The operator app mechanism `services/app_download.py` is reused for the file checks and the hash, and is not changed.
- `services/tenants/link_send.py` - sending the link:
  - the audience: one card, or the building, some of its floors, or some of its apartments (former residents never);
  - the preview: `gets` (never sent), `again` (sent before, still no paired phone - "got it and did not install"), `cannot` with the
    reason (`no_phone`, `no_consent`, `marketing_consent`, `sent_recently` = one message a day at most), `paired` (not in the audience),
    `blockers` (`gate_off`, `no_address`, `no_channel`), the WhatsApp estimate, and `plan` - the hash of the exact list;
  - the send must carry the preview's `plan` (a changed list answers 409 `plan_changed`); its rows are committed first, then each message
    goes through `wa.send_message` (consent and the residents' share of the shared number are enforced there);
  - the outcome settles the row; `sent` / `unknown` stamp the card (`link_sent_at`, `link_sent_count`) and write `link.sent`;
  - the message: the building's public name and the page address with the link in its fragment; Hebrew or English by the card's
    language; never a resident's name, apartment or number;
  - `retention(conn)` deletes rows older than 12 months (for row PRIVACY's retention pass).
- `services/tenants/gate_download.py` - the gate routes (module listed in `registry.GATE_ROUTER_MODULES`):
  - `GET /api/app/release` (a building link in `X-Gate-Building`; the page budget plus the link-read limits) - the offer or exactly
    `{"available": false}`;
  - `GET /api/app/update` and `POST /api/app/seen` (a gate session: the installed app);
  - `GET /app/file/{ticket}` (the download budget, 6 an hour per network) - the package. The ticket is random, 30 minutes, kept in memory
    (hashed), bound to the building link or the device and to the package's SHA-256, so the link never sits in a path, and replacing
    the link, ending the device or changing the package ends it at once.
- `routers/tenants_link.py` + `wire/tenants_link.py`:
  - `GET /tenants/buildings/{id}/link` (`tenants.manage`) - the url (null without a public https address), the gate switch, the app
    state counts, the release (`available` + version, size, SHA-256, or `problem`);
  - `POST /tenants/buildings/{id}/link/replace` (`tenants.configure`) - GATE's `operator_link(replace=True)`;
  - `POST /tenants/link/send/preview` and `POST /tenants/link/send` (`tenants.manage`).
  - All are 404 while the module is off; a building, floor, unit or card outside the caller's buildings is 404.
- `services/tenants/registry.py` + `gate_app.py` (bug fix, one line each): the gate's feature names were built with
  `zip(GATE_ROUTER_MODULES, gate_routers())`, so while an earlier row (MSG, INBOX, PAY) is missing, `gate_download` was announced as
  `messages`. `gate_routers()` now stamps each router with its module name and `build_inner` reads it.

### Frontend (`frontend/src`)

- `tenants/tenants-invite.ts`
  - `<tenants-invite-key>` on the residents bar (managers only) opens a dialog with two tabs:
    - "The link": the link, its QR code, copy, a printable sheet with the same QR code and short steps, replace (with a warning), the app
      state counts, and the release (version, size, SHA-256) or why Android gets no package;
    - "Send to residents": the building, a floor or an apartment, "who gets it?" - the three groups (paged inside the dialog; the
      dialog never scrolls), the paired count, the blockers, and one press to send, with a second confirmation for more than one person.
  - `<tenants-invite-card>` in a card's app row: "send the link" / "send again" with the same preview for that card.
  - Both fire `card-changed`, so the screen refreshes the building and the card as it already does.
- `tenants/invite-logic.ts` - the pure rules (audience body, preview reading, paging, QR path, sizes).
- `resident/download-page.ts` - the download page for the PAGE row to mount on `/d`. Plain DOM, one constructable style sheet (the
  strict CSP holds), its own Hebrew and English texts, no operator import. It sends the link only in the `X-Gate-Building` header.
  - Android: the download, version, size and SHA-256, the honest one-time steps (Chrome's "file can harm your device", allowing installs
    from Chrome once, Play Protect may offer a scan), and "open the app" (an Android intent with the site and the link, falling back to
    this page).
  - iPhone / iPad: the building and one key on to the residents' page in the browser, with the add-to-home-screen hint.
  - A computer: open it on the phone, or continue in the browser.
- `i18n/msg/tenants-link.ts` + `i18n/lang/en/i18n/msg/tenants-link.ts` (English pack).
- Hooks (one line each plus an import): `tenants/residents-card.ts` (the card key in the app row), `tenants/tenants-residents.ts`
  (the bar key), `i18n/lang/en.ts` (the pack, added by hand: a full regeneration renumbers every row and conflicts with every branch).

## Review fixes (security review 2026-12-15, `private/review/REVIEW_TENANTS_LINK_SECURITY_2026-12-15.md`)

Tests first (`261d694dc`, red on the merged base - numbers under "Tests"), then the fixes. Each item: what was wrong, what changed.

| # | Finding | State | What changed |
|---|---|---|---|
| H1 | A second route (`POST .../gate-link/replace`, `tenants.manage`) replaced the link | fixed | The gate row's pair is removed (`routers/tenants_devices.py`: `gate-link/replace` and `gate-link`, which also read on the write connection); the building link has one pair of routes, this row's - `GET .../link` and `link/replace` behind `tenants.configure`. The view says `can_replace`; the dialog draws the replace key only then (L10). |
| H2 | Without the owner's fingerprint any non-debug key was accepted | fixed | Fail closed: `RESIDENT_CERT_SHA256 = None` offers nothing and the management sees `no_pin`. The fingerprint goes into the code with the Android row's first release. Tests pin a test certificate. |
| M1 | No step-up on replace and on a send to many | fixed | Replace: `tenants.configure` is a settings permission now (CORE), so `require()` runs the step-up hook. A send to more than one person calls `step_up.guard` before anything is written. Nothing is asked while step-up is off (the owner's default). |
| M2 | A replacement left the old link's sends alive and blocked the new one | fixed | Every send row keeps `link_ref` (a short hash of the stored link hash and key id - never the link). Replacing cancels the building's waiting rows and their handles (`link_replaced`), clears the cards' "link sent", and a send of an older link never counts for "sent recently" or the ceiling. |
| M3 | The signer was read from one unverified block | fixed | A v2 block is required; every scheme block present names exactly one signer and the same certificate; a v3.1 block or a v3 proof-of-rotation is refused (`signer_mismatch`); `minSdkVersion` below 24 or missing is refused (`min_sdk`). The release process still verifies with the platform tool first. |
| M4 | The download budget and the whole-file buffer did not fit a building | fixed | One file address serves 3 fetches; one building link holds at most 400 live addresses and one device 10 (L4); the per-network budget is 30 an hour (was 6); at most 4 packages leave at once (then 429 with a wait); the package is hashed through one open handle and streamed from it in 256 KB parts, and the gate's edge passes a `download` route's 200 on in parts; the residents' package cap is 64 MB (was the operator app's 200 MB). |
| M5 | The link could be sent before its page exists | fixed | Blocker `no_page` while `www-resident/index.html` (beside the public pages, the listener's own rule) is absent; the view says `page_ready` and the dialog warns. |
| M6 | No test results; not run on the gate's head | fixed | The gate's head and the residents' / core heads are merged; real numbers under "Tests". |
| M7 | A send to many left no audit row | fixed | Each send request writes one audit row `tenants.link.batch` (the user, the building, the scope kind, the count, the batch id, `again`; no names, no link). |
| L1 | Rows stayed `queued` after a restart | fixed | `settle_stale` settles rows queued longer than the interface's longest hold (26 h + 1 h) as `unknown` / `lost` without marking a card - from the send, the replacement and the retention pass. |
| L2 | The link screen held the write lock while it checked the package | fixed | The package is checked before a connection opens; the view reads on a read connection and takes a write only to make a missing link. |
| L3 | A damaged package could answer 500 | fixed | Encrypted entries, unknown compression and broken streams are `unreadable`; any unforeseen error in the checks offers nothing. |
| L4 | File addresses could be pushed out | fixed | At most 400 live addresses per building link (its residents share it) and 10 per device; past that the holder's own oldest go first, never another holder's. |
| L5 | The download key died after 30 minutes on an open page | fixed | The page asks for a fresh offer every 20 minutes, when it comes back into view after that, and a moment after each press. |
| L6 | No ceiling on "send again" | fixed | After 3 sends of the live link a card leaves a send to many (`sent_enough`); from its own card it can still be sent. |
| L7 | The printed sheet showed no address; the page text contradicted it | fixed | The sheet prints the site's address under the code; the page's note says the link comes from the building's WhatsApp number OR a printed sheet, and asks to compare the address. |
| L8 | Building names were substituted twice | fixed | One formatting step. |
| L9 | `marketing_consent` can never appear | **not fixed** | A legal question (is an invitation to install a "publishing" message on a commercial or mixed site?). Left for the owner's counsel; the reason stays in the vocabulary. |
| L10 | The replace key was shown to people who cannot replace | fixed | See H1. |

Also checked (the payments row's report): the gate's `/api/me` feature names follow each router's own module name, never its place in
the list - `test_gate_feature_names_follow_each_router_not_its_place` covers exactly the case "only the payments router before this
one" (features `payments`, `download`; never `messages`). The fix itself was already in (`registry.gate_routers` stamps `gate_module`),
so this test was green before the review fixes too.

Known limits kept:
- A change of the gate's module key (all links change at once) does not clear the cards' "link sent"; the send rules (`link_ref`) are
  right after it. Rare (a lost key); a follow-up can clear the stamps where the key is replaced.
- The ticket book and the downloads counter are per listener, in memory (a restart ends the file addresses; the page asks again).

## Second review fixes (review of the fixes 2026-12-16, `private/review/REVIEW_TENANTS_LINK_FIXES_2026-12-16.md`)

The re-review closed H1, H2, M1, M5, M7 and the signer check, and found 1 High, 3 Medium and 7 Low (N1-N11) plus three notes
(N12-N14). Tests first (`498dadb0f`, the review's six probes adopted inverted, plus one test or more per item), then the fixes.

| # | Finding | State | What changed |
|---|---|---|---|
| N4 | Any request to the file route opened an hour-long `download_net` series (before merge) | fixed | The gate's edge reads `download_net` for a `download` route WITHOUT counting it and counts it only when the answer streams the file (200 or 206). A made-up file address, a refusal or a "slow down" answer touches no limit; the gate's overflow mechanism is unchanged (the gate row fixes its side, R4). |
| N1 | A client gone before the first part kept its download slot for ever | fixed | The slot is a lease with an idempotent `release()`: given back at the end of the streamed answer whatever ended it (sent, cut, the client gone before or during the stream, an error), by the answer's finaliser when it is never sent at all, and taken back by age (`DOWNLOAD_MAX_S` + `LEASE_GRACE_S`) when the next download asks. |
| N2 | Slow readers held every slot | fixed | At most 2 downloads at once per client network (`DOWNLOADS_PER_NET`), 4 in all; each part must be taken in time for an average of 16 KiB/s once 10 s have passed (`MIN_RATE_BPS`, `MIN_RATE_AFTER_S`) and within 10 minutes in all (`DOWNLOAD_MAX_S`) - else the stream stops (counted `download_cut`) and the connection closes. |
| N3 | The listener's age rule cut long downloads and nothing resumed | fixed (resume); measurement open | One byte range (`Range: bytes=a-b`, `a-`, `-n`) on the same address answers 206 with `content-range`; every answer says `accept-ranges: bytes` and carries the package's SHA-256 as `etag` (`if-range` with another value gets the whole file; past the end: 416). An attempt is counted only when the file is delivered to its end; at most 12 started downloads per address. The listener's own 420 s backstop is unchanged (the tickets module's); NOT measured on the owner's tunnel. |
| N6 | A busy answer used up the address and the network's budget | fixed | The address is looked up without counting; the checks run; the slot is taken; only then the start is counted - a busy answer (429, 20 s) uses up nothing (see N4 for the budget). |
| N5 | A replacement between a send's commit and its hand-over let the old link leave; a restart blocked a day | fixed | `on_replaced` bumps a per-building replacement count in this process; the hand-over checks it before each message (not handed) and after keeping its handle (withdrawn), and cancels the rows it held back. A message withdrawn too late (already inside the provider call) that left is recorded as it ended (`sent` / `unknown`, reason `link_replaced`), without marking the card; its row carries the old link's reference, so it counts for nothing of the new link. Rows still `queued` from before this process started count for nothing (`sent_recently`) and are settled `unknown` / `lost` by `settle_stale`. |
| N7 | The package was hashed again on every fetch | fixed | The digest is cached by the open file's identity (device, inode, size, both change times in ns); a rewritten file is hashed again. |
| N8 | Inside one building one holder could turn over the 400 addresses | fixed | A client network holds at most 40 live addresses on one building link (past that its OWN oldest go); an address younger than 2 minutes is never dropped to make room for another holder's - the offer is refused instead (429 with the wait). The review's stateless HMAC address was not built (the address must fit the 64-character path segment and still name the link). |
| N9 | The package reader was laxer than the platform | fixed | The end-of-central-directory record must be the last one in the tail (the one `zipfile` reads), its comment must reach the end of the file, and the central directory must end where it starts - else `unreadable`. The manifest's `versionCode` and `minSdkVersion` are taken by resource id (0x0101021b, 0x0101020c) from the resource map; an attribute named so with another id, a non-integer value or a second `<uses-sdk>` is refused. |
| N10 | Many sends to one card passed the step-up of a send to many | fixed | After 4 sends started by the same user within 10 minutes (any size, counted from the batch rows), a send even to one card asks the step-up hook (`SINGLE_SENDS_FREE`, `SINGLE_SENDS_WINDOW_S`). |
| N11 | A key change leaves "link sent" and waiting messages | **not fixed** | Rare (a lost or replaced key). Follow-up: run `on_replaced` for every building where the key is replaced. Recorded under "Known limits". |
| N12 | Guard the fingerprint constant | done | A test fails when `RESIDENT_CERT_SHA256` is neither `None` nor 64 lower-case hex, or is assigned, read from settings or the environment anywhere else; `no_pin` is now said before `cert_mismatch`. |
| N13 | The edge changes keep the gate's guarantees | note | The stream now also keeps `content-range`, `accept-ranges` and `etag` for a `download` route's 200 / 206, and passes `range` / `if-range` in for that kind only. |
| N14 | L9 still open | **not fixed** | Open question 8 (counsel). |

Known limits added: the page (`download-page.ts`, row PAGE) shows "no app yet" when an offer answers 429 (the N8 refusal or a
link-read limit); it should say "try again in a moment". The ANDROID row's release checklist should run the platform's verifier
(`apksigner verify`) beside recording the fingerprint (the server's check is the second line).

## Third review fixes (round-2 review 2026-12-16, `private/review/REVIEW_TENANTS_LINK_ROUND2_2026-12-16.md`)

The round-2 review found the second fixes ready to merge after L1, and asked for L2, L5 and L6 before the owner's fingerprint is
recorded (2 Medium, 5 Low, 4 notes). Tests first (`b1087ed8d`, one test or more per item, run red on the code of `be2c3d972`), then the
fixes, in the lead's order.

| # | Finding | State | What changed |
|---|---|---|---|
| L1 | The file route was the one public path that no window metered: made-up addresses, a range past the end and "slow down" answers were never told to slow down (before merge) | fixed | The edge charges every request of a `download` route the one-minute window that a page and every unmatched path pay (`static_net`, 120 a minute per network), beside the read of `download_net`. From the 121st request of a minute, one network gets 429 at the edge, before the route. The hour budget (30) is still counted only when a file streams, so it is left for real downloads. Decision 9 overturned (below). |
| L2 | Two networks with one building link held all four slots at about 64 KiB/s | fixed | The per-network share counts an IPv6 client by its /48 (an IPv4 client by its /24, as before). A new share per holder: at most 2 downloads at once on one building link (or one installed app). 6 slots in all instead of 4. Holding every slot now takes three building links and three networks. Decision 6 updated, with the reasoning. |
| L3 | Under pressure the 30 an hour do not apply to a new network | **the gate row's** | The gate's side (`gate_limits.py`, `admit` with `also_over`). The gate row fixes it with its G1 / G2; `gate_limits.py` is untouched here. |
| L4 | An address served 12 near-whole copies (a `Range` stopping one byte short) | fixed | Each address also has a byte cap: at most `BYTES_PER_TICKET` (4) times the file's size sent in all, which covers its 3 deliveries and one file's worth of cut or resumed parts. A started download reserves its bytes. What it did not send (cut, the client gone, never sent) is given back when it ends. This is in addition to the 12 opens. |
| L5 | A resource map after the first element was believed | fixed | The string pool and the resource map are read only before the first element, and only once each: a second one, or one after an element, makes the manifest unreadable. So does a second `<manifest>` element. A `versionCode` or `minSdkVersion` given twice is refused like two `<uses-sdk>`. |
| L6 | The row's 10 minutes were never reached behind the listener's 420 s | fixed | `DOWNLOAD_MAX_S` is 400 s, inside the listener's 300 + 120 s per connection. The listener belongs to the tickets module and is unchanged. A slow phone resumes with `Range` (12 opens per address; at the 16 KiB/s floor a part carries about 6 MB). The measurement on the owner's tunnel is still open (decision 11). |
| L7 | The replacement count rose before the replacement committed | fixed | Inside the replacement's transaction, `on_replaced` now does only the database work and returns what it cancelled. The route calls `replaced()` once the transaction committed (also after an expected API error, which commits). The hand-over compares link generations: the one its rows carry against the newest replacement committed in this process. So a replacement that rolls back stops nothing, and a send written right after a replacement is never taken for an old one. The count is in memory and covers one process (the add-on runs one); a comment next to it says so. |
| L8 | 31 an hour instead of 30 | the gate row's | Closed by the gate's fix of L3 (a count whose refusal is honoured). |
| L9 | `_Cut` inside a task group | not fixed | Follow-up: also catch a `BaseExceptionGroup` of `_Cut` if a later Starlette stops unwrapping it. Today the slow-reader test passes, and the slot comes back either way. |
| L10 | The step-up count reads the send table by actor | not fixed | Follow-up: an index on `(actor_ref, created_at)` when the table grows. |
| L11 | N11, N14, N3's measurement | open | As before. |

Known limit added (L2): inside one building at most two residents download at the same moment. A third gets "slow down, 20 s" on
the file address. The browser follows that address as a plain download, so it shows a failed download and the resident presses again.
Row PAGE could check the file address first and say "try again in a moment" (question 1 of this round's report).

## Interfaces other rows use

- PAGE: `mountDownloadPage(host, {location, navigator, fetch, root, now?})` from `src/resident/download-page.ts`. It reads
  `GET /api/building` and `GET /api/app/release` with `X-Gate-Building` (again every 20 minutes and after a press, for a fresh file
  address). The link is sent only once `www-resident/index.html` exists beside the public pages (the listener's `resident_shell` rule).
- ANDROID: the hand-off address `intent://open#Intent;scheme=smplwise-resident;package=com.smplwise.resident;S.site=<site>;S.building=<link>;...`.
  The update check is `GET /api/app/update` (a session) and `POST /api/app/seen {version_code, version_name, client_request_id}`.
  The package must be release-signed with application id `com.smplwise.resident`, and the sidecar must list exactly the fields above.
  Since the review fixes: `minSdkVersion` 24 or higher; a v2 signature block (apksigner's default); exactly one signer, the same one in
  every block; no key rotation (no v3.1 block, no proof-of-rotation); at most 64 MB. Since the second review: no ZIP comment that holds
  another end-of-central-directory record; `versionCode` and `minSdkVersion` as aapt2 writes them (in the resource map, integers, one
  `<uses-sdk>`). The first release writes the SHA-256 of the residents' release certificate (lower-case hex, the DER certificate) into
  `app_release.RESIDENT_CERT_SHA256` - without it nothing is offered - and runs `apksigner verify` on the package.
- PRIVACY: `link_send.retention(conn)` in its retention pass. `tenant_link_sends` is in the backup's PROJECT list.
- GATE: the edge streams a `download` route's 200 or 206 and keeps `content-range`, `accept-ranges` and `etag` for it; it charges every
  request of such a route the minute window `static_net` (round 3 L1), reads `download_net` before it without counting and counts it
  when the answer streams (any later row's download route gets the same per-network limits with no code of its own).

## Tests

(see the result section below - filled with real runs only)

### Review fixes 2026-12-15 (this branch; real runs only)

Red first - the review's tests (`261d694dc`, tests only) on the code before the fixes, on the workstation, one file:
- as committed: **10 failed, 36 errors, 17 passed, 1 skipped** (`tests/test_tenants_link_2690.py`). The 36 errors are the fixture
  setting `link_send.PAGE_DIR`, which the old code does not have, so most tests stopped at setup.
- the same file with only those three fixture lines told not to insist on the attribute (`raising=False`, a throw-away copy, not
  committed), so every test reaches its assertion: **26 failed, 37 passed, 1 skipped**. The 26 are exactly the review's new tests
  (H1, L10, H2 x2, M1, M2 x2, M5, M7, M3 x5, M3 min-SDK x2, L3, M4 x4, L4, L1, L2, L6, L8). The 37 are the row's earlier tests plus
  two new guards that must hold before and after: v2 and v3 by the same signer is offered, and the gate's feature names follow each
  router (the payments case). The 1 skipped needs symbolic links (Windows without the right).
- The original red proof of the row (before this review): 36 of 36 on `f38efe2a0`.

Green - after the fixes:
Workstation, one pytest process per file (`-o addopts=""`); the head each number belongs to is named. Files changed after a run were
run again; the last number of each file is on the final code.

| File | Result | Head |
|---|---|---|
| `tests/test_tenants_link_2690.py` (the row) | **64 passed, 1 skipped** (the symbolic-link test) | `0f5727ac9`, `707270c9c`, `15ce6551c` (each) |
| `tests/test_tenants_gate_2690.py` | 42 passed, 1 failed (the CORE clash below) -> **43 passed** after `b55cc2fe3` (at `707270c9c`); after the gate-link pair went, 42 passed, 1 failed (the test expected a page address this world has not) -> **43 passed** after `38f13bc04` | `0f5727ac9` -> `707270c9c` -> `15ce6551c` -> `38f13bc04` |
| `tests/test_tenants_gate_attacks_2690.py` | 58 passed, 1 failed (the CORE clash below) -> **59 passed** after `8f093990e` | `0f5727ac9` -> `707270c9c` |
| `tests/test_mfa_stepup_gates_2490.py` | 20 passed, 1 failed (the route scan found `tenants.configure` in the view the replace route returns) -> **21 passed** after `2eb28cc37` | `0f5727ac9` -> `707270c9c`, `15ce6551c` |
| `tests/test_wire_routers_e_2480.py` | red **4 failed, 115 passed** (the wire module named `tenants_gate`, not after its router) -> **119 passed** | `78306c3ee` -> `15ce6551c` |
| `tests/test_get_routes_read_conn.py` (the two inventory checks) | red **1 failed, 1 passed** (`GET .../gate-link` on the write connection) -> **2 passed** | `78306c3ee` -> `15ce6551c` |
| `tests/test_tenants_core_2690.py` | **43 passed** | `0f5727ac9` |
| `tests/test_tenants_residents_2690.py` | **23 passed** | `0f5727ac9` |
| `tests/test_tenants_wa_2690.py` | **30 passed** | `0f5727ac9` |
| `tests/test_mfa_stepup_2490.py` | **22 passed** | `0f5727ac9` |
| `tests/test_app_download.py` | **78 passed, 2 skipped** | `0f5727ac9` |
| `tests/test_wire_drift_2550.py` | **15 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_wire_ratchet_2480.py` | **7 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_wire_route_coverage_2460.py` | **5 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_routers_table_2440.py` | **10 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_error_contract_inventory_2490.py` | **7 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_wire_consumption_2450.py` | **13 passed** | `0f5727ac9`, `15ce6551c` |
| `tests/test_singletons_registered.py` | **4 passed** | `0f5727ac9` |
| `tests/test_audited_refusals_sa2_04.py` | **13 passed** | `0f5727ac9` |
| `tests/test_i18n_errors_en_2520.py` | **9 passed** | `0f5727ac9` |
| `tests/test_migrations.py` | **7 passed** | `0f5727ac9` |
| `tests/test_backup.py` | **8 passed** | `0f5727ac9` |
| `scripts/gen_wire_types.py --check` | **exit 0** | `0f5727ac9`, `707270c9c`, `15ce6551c` |

After merging the gate's `97ce2e429` and the residents' / core heads (`5ac94c51d`), the files those merges touch, run again:

| File | Result | Head |
|---|---|---|
| `tests/test_gate_always_run.py` | **19 passed** | `5ac94c51d` |
| `tests/test_tenants_link_2690.py` | **64 passed, 1 skipped** | `5ac94c51d` |
| `tests/test_tenants_gate_2690.py` | 43 passed, 1 failed (the gate's new health-clash test against CORE's reading of a stored reserved prefix, merge notes) -> **44 passed** | `5ac94c51d` -> `6c01dcaa6` |
| `tests/test_tenants_gate_attacks_2690.py` | **65 passed, 1 skipped** | `5ac94c51d` |
| `tests/test_tenants_core_2690.py` | **43 passed** | `5ac94c51d` |
| `tests/test_tenants_residents_2690.py` | 22 passed, 1 failed -> that test alone **1 passed**: `test_a_caller_without_tenants_view_and_an_unknown_building_get_404` asserts `"67" not in r.text`, and the answer's random correlation id held `67` by chance (a flaky check of the residents row, not changed here) | `5ac94c51d` |
| `tests/test_mfa_stepup_gates_2490.py` | **21 passed** | `5ac94c51d` |
| `tests/test_wire_routers_e_2480.py` | **119 passed** | `5ac94c51d` |
| `scripts/gen_wire_types.py --check` | **exit 0** | `5ac94c51d` |

Frontend, through the workstation's heavy-run queue:
- at `2eb28cc37`: `tsc --noEmit` (src) and `-p tsconfig.tests.json` **failed** - 3 errors TS2339 in `src/resident/download-page.ts`
  (the building answer narrowed to `never`; those lines are unchanged since `2357b9f7f`); eslint of the row's files 0 errors (2
  warnings: test files the config ignores); `unused-exports --enforce` **failed** - 13 names used only in their own file (12 from the
  row's earlier code, 1 new); unit spec `tests/unit-tenants-link-2690.spec.ts` **14 passed**; `vite build` OK; evidence spec
  `tests/evidence-tenants-invite-2690.spec.ts`, desktop project, own preview port: **11 passed**.
- at `15ce6551c`, after `707270c9c` (the answer's own type; the 13 names no longer exported): tsc src **exit 0**, tsc tests **exit 0**,
  eslint 0 errors (1 warning, an ignored test file), unused-exports **OK**, unit spec **14 passed**.

NOT_RUN: `vite build` and the evidence spec after `707270c9c` (type and export changes only, nothing the page runs changed); the
evidence spec's tablet and phone projects; the test server's lane on these fixes (my queued red job there was withdrawn while the
queue was long; the red proof above ran on the workstation); the whole backend suite (never on the workstation); an `apksigner` check
of a real residents' package (none exists yet).

### Second review fixes 2026-12-16 (this branch; real runs only, on the workstation, one pytest process per file)

Red first - the tests of `498dadb0f` (tests only; the review's six probes adopted inverted, plus tests for N2, N3, N5, N7, N8, N10, N12)
on the code of `160783290`: **25 failed, 66 passed, 1 skipped** (`tests/test_tenants_link_2690.py`; the 25 are exactly the new tests
and the reworked L4 test; the controls - a mid-stream disconnect gives the slot back, a manifest as the build writes it is offered, the
fingerprint guard - passed). `5c9a17814` (a message withdrawn too late), on a scratch copy of `498dadb0f`: **1 failed** (the new test),
the adjusted M2 test 1 passed.

On the way: a first run of the row file on a draft of the fixes (the route then counted the budget itself) gave 90 passed, 1
failed - the restart test: a row settled `lost` still counted as "sent recently"; fixed in the same commit (`lost` rows count for
nothing), and the budget moved to the edge (decision 9).

After the fixes (the tree of the fix commit; through the workstation's heavy-run queue):

| File | Result |
|---|---|
| `tests/test_tenants_link_2690.py` (the row) | **92 passed, 1 skipped** (the symbolic-link test) |
| `tests/test_tenants_gate_2690.py` | **44 passed** |
| `tests/test_tenants_gate_attacks_2690.py` | **65 passed, 1 skipped** |
| `tests/test_tenants_core_2690.py` | **43 passed** |
| `tests/test_backup.py` | **8 passed** |
| `tests/test_wire_routers_e_2480.py` | **119 passed** |
| `tests/test_wire_drift_2550.py` | **15 passed** |
| `tests/test_wire_ratchet_2480.py` | **7 passed** |
| `tests/test_wire_route_coverage_2460.py` | **5 passed** |
| `tests/test_wire_consumption_2450.py` | **13 passed** |
| `tests/test_singletons_registered.py` | **4 passed** (the two new per-process tables are registered for the per-test reset) |
| `tests/test_mfa_stepup_gates_2490.py` | **21 passed** |
| `tests/test_mfa_stepup_2490.py` | **22 passed** |
| `tests/test_tenants_wa_2690.py` | **30 passed** |
| `tests/test_tenants_residents_2690.py` | **23 passed** |
| `tests/test_error_contract_inventory_2490.py` | **7 passed** |
| `scripts/gen_wire_types.py --check` | **exit 0** |

Not merged in this round: the newer heads of CORE (`1ffc073bf`) and RESIDENTS (`77bc38565`) - no file of this row's fixes in them;
the next merge should run the core, residents and row files again and the frontend checks (`tenants-residents.ts` is touched on both
sides).

NOT_RUN in this round: the frontend (no frontend file changed); the test server's lane; the whole backend suite (never on the
workstation); a download through the owner's tunnel with a throttled phone (N3's measurement); `apksigner` on a real residents'
package (none exists yet).

### Third review fixes 2026-12-16 (round 3; real runs only, on the workstation, one pytest process per file)

Red first: the tests of `b1087ed8d` on the code of `be2c3d972`, `tests/test_tenants_link_2690.py`: **18 failed, 88 passed, 1
skipped**. The 18 are the 13 new tests (L1 two, L2 three, L4 one, L5 five cases, L6 one, L7 one) and 5 tests adjusted to the new
interfaces (the slot's holder, the post-commit `replaced`). The byte-cap control (what a cut download did not send is not counted)
passed, as it should on the old code.

After the fixes (the tree of `976159509`):

| File | Result |
|---|---|
| `tests/test_tenants_link_2690.py` (the row) | **106 passed, 1 skipped** (the symbolic-link test) |
| `tests/test_tenants_gate_2690.py` | **44 passed** |
| `tests/test_tenants_gate_attacks_2690.py` | **65 passed, 1 skipped** |
| `tests/test_tenants_core_2690.py` | **43 passed** |
| `tests/test_wire_routers_e_2480.py` | **119 passed** |
| `tests/test_wire_drift_2550.py` | **15 passed** |
| `tests/test_wire_ratchet_2480.py` | **7 passed** |
| `tests/test_wire_route_coverage_2460.py` | **5 passed** |
| `tests/test_wire_consumption_2450.py` | **13 passed** |
| `tests/test_singletons_registered.py` | **4 passed** |
| `tests/test_mfa_stepup_gates_2490.py` | **21 passed** |
| `scripts/gen_wire_types.py --check` | **exit 0** |

The row file ran directly; the others went through the workstation's heavy-run queue. Not merged in this round, as the lead asked:
the newer heads of CORE and RESIDENTS (the train merges them).

NOT_RUN in this round: the frontend (no frontend file changed); the test server's lane (blocked this round); the whole backend
suite; the backup, WhatsApp, residents, step-up (`test_mfa_stepup_2490.py`) and error-contract files that ran in round 2 (their
code did not change here; the replace route's step-up is covered by the step-up gates file); a download through the owner's tunnel
with a throttled phone; `apksigner`.

## Merge notes

One-line additions to shared files (keep both sides on a conflict):
- `smplwise_vms/backend/smplwise/routers/__init__.py`: `Mount("tenants_link", "tenants")` after `tenants_residents`.
- `scripts/gen_wire_types.py`: the `TenantsLink` family; regenerate `frontend/src/api/generated/wire-tenants-link.ts`.
- `smplwise_vms/backend/smplwise/services/tenants/backup_lists.py`: `"tenant_link_sends"` in PROJECT.
- `smplwise_vms/backend/tests/test_tenants_gate_attacks_2690.py`: `"app_release"` in the gate modules' import allow-list.
- `smplwise_vms/backend/tests/test_tenants_core_2690.py`: `gate_routers() == []` becomes "every router is a listed module".
- `smplwise_vms/backend/smplwise/services/tenants/registry.py` and `gate_app.py`: the feature-name fix (one line each).
- `frontend/src/i18n/lang/en.ts`: two lines for the pack.
- `frontend/src/tenants/residents-card.ts`, `tenants-residents.ts`: one line plus an import each.

Gate files changed by the review fixes (the lead placed them in this row; on a conflict with the GATE row keep the intent below):
- `smplwise_vms/backend/smplwise/routers/tenants_devices.py`: **the `gate-link` pair removed** (H1) - `POST .../gate-link/replace`
  (replaced under `tenants.manage`) and `GET .../gate-link` (made the link on the write connection, outside the GET allow-list; this
  row's `GET .../link` gives the same address, read first). Nothing in the frontend called them.
- `smplwise_vms/backend/smplwise/wire/tenants_gate.py` **renamed** `wire/tenants_devices.py` (`git mv`), after its router, as every wire
  module is named - `tests/test_wire_routers_e_2480.py` imports `smplwise.wire.<router>` and failed 4 tests on the old name.
  `TenantGateLink` is gone with its route; `frontend/src/api/generated/wire-tenants-gate.ts` regenerated (the family and file names
  stay).
- `smplwise_vms/backend/smplwise/services/tenants/gate_app.py` `_forward`: a `download` route's 200 is streamed (the start line through
  `final_headers` like every answer; content-type, content-length and cache-control kept); its inner `receive` waits for the client's
  real disconnect. Every other kind and every non-200 is buffered and judged exactly as before (M4).
- `smplwise_vms/backend/smplwise/services/tenants/gate_limits.py`: `download_net` 6 -> 30 an hour (M4; one line).
- `smplwise_vms/backend/tests/test_tenants_gate_2690.py`: the download budget read from `GateLimits` (was the literal 7); the operator
  link test replaces through `link/replace` and checks that `gate-link/replace` is gone.

Where GATE meets the newer CORE (`c9e71a42d`, merged here through RESIDENTS `54250b107`; this branch is the first with both): CORE now
refuses, when the settings are saved, a reserved residents' page path and the tickets prefix - what the gate row asked of it. Two gate
tests still saved those values through the settings and failed after the merge (1 each). Both now check CORE's refusal and then
store the value directly, keeping their edge checks (a stored clash still never makes the gate claim the path):
- `tests/test_tenants_gate_2690.py::test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone`
- `tests/test_tenants_gate_attacks_2690.py::test_gate_never_claims_a_reserved_prefix`
- `tests/test_tenants_gate_2690.py::test_health_warns_while_the_gate_prefix_clashes` (new in the gate's `97ce2e429`): CORE reads a
  stored reserved prefix as the default `home`, so the gate opens there and the health line says `open`; the test now expects that
  for `healthz` and keeps the clash for the tickets prefix. For the lead: the gate row's own branch has not got CORE `c9e71a42d`, so it
  does not see these three until it merges CORE.

Merging the gate's later head (`97ce2e429`, in `782fde2dd`) - two conflicts, both sides kept:
- `services/tenants/gate_app.py`: the gate's in-flight cap now wraps `_forward`, which still gets the outer `receive` (a download
  streams); the gate's `_feature()` names each `/api/me` feature and reads the registry's `gate_module` stamp right after a router's own
  `gate_feature` (a router whose route functions live in another module - the payments case of this row's test - keeps its own name).
- `tests/test_tenants_gate_attacks_2690.py`: the gate's per-file import allowances, plus `app_release` in the common tenants list.
Merging the residents' / core heads (`d86312701` / `87b301a5b`, in `5ac94c51d`): `tests/gate_always_run.json` keeps every entry (the
core entry's two reasons joined).

Gate file changed by the second review's fixes (`services/tenants/gate_app.py`; the gate's overflow mechanism and `gate_limits.py` are
untouched - the gate row fixes its side of R4 in parallel):
- the edge's checks table: a `download` rule counts no window before the route; `download_net` is read (`also_over`, no count) and
  counted when the route's answer starts streaming (N4, N6);
- `_forward`: `range` and `if-range` reach a `download` route (only that kind); its 206 streams like its 200; the stream's start line
  keeps `content-range` and adds `accept-ranges` / `etag` after `final_headers` (which drops those two for every other answer) (N3).

Gate file changed by the third review's fixes (`services/tenants/gate_app.py`, one line): the `download` branch of the edge's checks
table charges `static_net` (`checks = [("static_net", net)]`) beside the read of `download_net` (`over`). In the merge with the gate
row, keep LINK's branch with both lines, never the gate's `checks = [("download_net", net)]` (that would count every request again).

Earlier requests to other rows, now settled here: the edge streams downloads (above); one replace route (above); replacing the link is
behind step-up because CORE added `tenants.configure` to the settings permissions.

## Decisions and open questions (the recommended option was built)

1. The release key fingerprint (lead's decision after the review): `RESIDENT_CERT_SHA256` stays empty until the owner's residents'
   release key exists, and until then NO package is offered (`no_pin`; the download page says the app is not available yet and offers
   the browser). It is set in the ANDROID row's first release.
2. One message a day at most per card (`sent_recently`, 24 hours). Recommended: keep it.
3. "Got it and did not install" are sent the link again by default. The API has `again: false` to only list them; the screen always
   sends again. Recommended: keep it.
4. The download address is a short-lived ticket, kept in memory only. A restart means the page asks again. Recommended: keep it.
5. A card leaves a send to many after 3 sends of the live link (`SEND_CEILING`); its own card can still send. Recommended: keep 3.
6. Download budget: per file address, 3 downloads delivered to the end, 12 started (resumed parts included) and at most 4 files' worth
   of bytes sent. Per network, 30 downloads an hour (each started stream counts, a resumed part too). 6 at once in all, 2 of them per
   network (an IPv4 /24, an IPv6 /48) and 2 per building link or installed app. At least 16 KiB/s on average after 10 s, at most 400 s
   per download (then a resume), and a 64 MB cap for the residents' package.
   Why 6 slots and 2 per link (round 3 L2): with a share per link, one leaked link holds 2 slots whatever networks it uses, so the other
   buildings keep theirs. With 6 in all, holding every slot takes three links and three networks, and three buildings can download at
   once after a send. 8 was not chosen because every stream still holds one of the gate's 12 processing slots for its whole length; 6
   leaves half of them for every other request. A higher floor was not chosen either: 16 KiB/s with resuming serves a weak line. The
   floor and the maximum are set again from the tunnel measurement (decision 11). The cost: inside one building, two residents download
   at a time (known limit above). Recommended: keep these until a real building's numbers say otherwise.
7. Every send request is audited (also a send to one card), not only a send to many - who started a send is always worth one row.
   Recommended: keep it.
8. L9 (open, for the owner's counsel): is the app-link invitation a "publishing" message on a commercial or mixed site? If yes, pass
   `publishing=True` there (it then needs the marketing consent and carries the opt-out line); if no, drop `marketing_consent` from the
   reasons. Recommended: ask counsel; until then the current behaviour (not a publishing message) stays.
9. Where the network's download budget is counted (N4). **Overturned in round 3 (L1, the lead's decision).** Now, at the edge, every
   request of a download route pays the one-minute window that a page and every unmatched path pay (`static_net`, 120 a minute per
   network). The hour budget (`download_net`, 30) is read there without counting, and counted when the file starts to leave. This holds
   for every download route, also a later row's, without code in the route.
   Why: after the second fixes, the file route was the one path of the public listener that no window metered. A client that sent
   made-up addresses as fast as it could was never told to slow down; it filled the edge's 12 processing slots and the listener's
   worker threads. The in-flight cap is what such a flood fills, not what stops it. `static_net` lives one minute and opens the same
   series any unmatched path already opens, so N4's concern (strangers opening hour-long series) stays closed. An honest download pays
   one unit of 120. The text built in round 2 ("a made-up address has no window at all at the edge") no longer holds.
10. A full building link (N8) refuses the offer for up to 2 minutes instead of dropping a young address; the stateless signed address
   the review preferred does not fit the 64-character path segment with the link reference in it. Recommended: as built.
11. A cut download (slow, deadline, client gone) uses up no delivery of its address, only the bytes it sent (round 3 L4); a browser
   resumes it with `Range`. `DOWNLOAD_MAX_S` is 400 s, inside the listener's 420 s per connection (round 3 L6). The listener's backstop
   stays as it is (it belongs to the tickets module). One measurement through the owner's tunnel with a throttled phone is still needed
   before the first package (N3): does the phone's browser resume by itself after a cut, and do 400 s and 16 KiB/s fit the real package
   size? Recommended: measure with the ANDROID row's first release.
