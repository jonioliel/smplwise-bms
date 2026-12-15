# TENANTS-LINK-2690 - the residents' app link: one link per building, sending it, the download page (phase 1A, wave 3)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-LINK-2690`, from `pilot/TENANTS-GATE-2690` (`46b7e8550`), with `pilot/TENANTS-CORE-2690` and `pilot/TENANTS-RESIDENTS-2690` (`445d099ab`) merged in (`e1378cc22`) |
| Design | `docs/changes/CR-TENANTS-2690.md` 5.6, 8.1, 8.2, 10.3, 10.4, 13 "App link"; `docs/security/TENANTS_RESIDENT_GATE.md` section 9, T15, T16, T18; owner decisions 15.12 (direct download link in phase 1, iPhone in the browser, no data inside the APK) |
| Migration | `0255_tenants_link.sql` |
| Status | **Built; tests see below.** |
| Next step | 1. the lead registers the row and reviews; 2. the PAGE row mounts `src/resident/download-page.ts` on `/d`; 3. the ANDROID row registers the hand-off address; 4. the owner's release key fingerprint goes into `app_release.RESIDENT_CERT_SHA256` |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

- `migrations/0255_tenants_link.sql`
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

## Interfaces other rows use

- PAGE: `mountDownloadPage(host, {location, navigator, fetch, root})` from `src/resident/download-page.ts`. It reads `GET /api/building`
  and `GET /api/app/release` with `X-Gate-Building`.
- ANDROID: the hand-off address `intent://open#Intent;scheme=smplwise-resident;package=com.smplwise.resident;S.site=<site>;S.building=<link>;...`.
  The update check is `GET /api/app/update` (a session) and `POST /api/app/seen {version_code, version_name, client_request_id}`.
  The package must be release-signed with application id `com.smplwise.resident`, and the sidecar must list exactly the fields above.
- PRIVACY: `link_send.retention(conn)` in its retention pass. `tenant_link_sends` is in the backup's PROJECT list.
- GATE: `gate_download` uses the edge as it is.

## Tests

(see the result section below - filled with real runs only)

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

Requests to other rows (not done here):
- GATE: the edge drops `Content-Disposition` and buffers the whole body. The page uses `<a download="SmplWiseResident-<version>.apk">`
  (same origin), so the file name is right. A package of tens of MB is still held in memory once per download. Recommended: stream
  for kind `download`.
- GATE has its own `gate-link` operator routes. This row's `/tenants/buildings/{id}/link` routes add the counts and the release.
  Recommended: keep one pair (this row's).
- CORE: replacing the link is not behind step-up, because `tenants.configure` is not in `step_up.GATED_PERMISSIONS`.

## Decisions and open questions (the recommended option was built)

1. The release key fingerprint: `RESIDENT_CERT_SHA256` stays empty until the owner's residents' release key exists. Until then, any
   non-debug certificate that matches the sidecar is accepted. Recommended: set it in the ANDROID row's first release.
2. One message a day at most per card (`sent_recently`, 24 hours). Recommended: keep it.
3. "Got it and did not install" are sent the link again by default. The API has `again: false` to only list them; the screen always
   sends again. Recommended: keep it.
4. The download address is a short-lived ticket, kept in memory only. A restart means the page asks again. Recommended: keep it.
