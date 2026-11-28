# DEEP-REVIEW-2571-SECURITY-ADMIN - third deep review pass, area 1 (identity, second factor, phone key, admin screens)

Night 28-29.11. Area `SECURITY-ADMIN` (id prefix `SA3`). Reviewed source: `39135709a` (the 2.57 train with all rows), read-only
detached worktree. Two jobs: (1) the 2.57 changes of the area (`git diff 6ea807b2e..39135709a`): FIX-SECURITY2-2570, FIX-PHONEKEY-2570,
the `audited_refusal` train fix of RELEASE-2570-TRAIN; (2) the "still not covered" list of `DEEP-REVIEW-2570-SECURITY-ADMIN.md`.
Findings of the 2.56 pass (SA-01, SA-02) and of the 2.57 pass (SA2-01..06) are not repeated.

Method note: sections SA3-06..SA3-12 come from two helper readers that read 19 admin screens end to end; SA3-06, SA3-07 and SA3-08 were
re-read by the reviewer at the lines given, the rest are reported as the helper confirmed them (marked "helper"). No lab, no device, no
product host, no secrets read. **No test was run in this pass** (section 4).

## 1. Summary

| Id | Severity | Status | Title | Where (at `39135709a`) |
|---|---|---|---|---|
| SA3-01 | medium | CONFIRMED (read) | Phone-key registration is not atomic between the phone and the server: the app deletes the phone's key before the server accepted the new one, and every server refusal comes after the phone's irreversible step. Three paths leave the server counting a key no phone holds (failed key-list read offers the add; a lost answer of the registration; the app's key id not yet read). With step-up on and the phone key as the only method the person can then neither add nor revoke a key from the remote channel | `frontend/src/components/sw-device-keys.ts:58-66`, `:140-162`; `frontend/src/api/factor-screens.ts:136-163`; `mobile/android-shell/.../DeviceKey.kt:176-178`; `services/step_up.py:581-596`; `routers/device_keys.py:66-74`, `:171-180` |
| SA3-02 | low | CONFIRMED (read) | SA2-02 is fixed for the signed bytes but not for the effect: the action shown on the phone is chosen by the page and, for every action that is not a once-action, the proof is the general window (any gated change for N minutes). The prompt names one action ("change settings") while the confirmation unlocks all of them; some lines are also wrong (`backup.manage` shows "restore a backup", every `access.*` shows "open a door") | `routers/device_keys.py:231-266`; `services/step_up.py:629-637`; `mobile/android-shell/.../DeviceKey.kt:95-114`; `frontend/src/api/device-key-prompt.ts:30-47` |
| SA3-03 | low | CONFIRMED (read) | First phone key under the default settings (step-up off): the server asks for a sign-in within 5 minutes (`reauth_required`) only at the last request, after the tap, the key creation and the fingerprint prompt; the phone is left with an unregistered key | `routers/device_keys.py:171-180`; `services/step_up.py:555-596`; `frontend/src/api/factor-screens.ts:136-155` |
| SA3-04 | low | CONFIRMED (read) | `audited_refusal`: answers are unchanged (verified at all 29 raise sites in `routers/`), but the device-token refusal on the remote channel now opens a full write transaction per refused request (the default lock wait), with no rate limit for a valid token: a 403 can become a 5xx under write load, and one row is written per phone retry for a year. The ratchet test accepts any `audit(` within six lines (an "allowed" row counts) and sees neither `services/` nor a multi-line `ApiError(` | `routers/presence.py:108-114`; `rbac.py:584-597`; `tests/test_audited_refusals_sa2_04.py:102-103`, `:129-137` |
| SA3-05 | low | CONFIRMED (read) | Android: deleting a server from the list removes only the list entry; its web sign-in (cookies, local storage) and its phone key stay on the phone, and the server keeps counting the key. Adding the same address again opens it signed in | `mobile/android-shell/.../ServersActivity.kt:289-301`; `ServerStore.kt:49`; `res/values/strings.xml:35` |
| SA3-06 | medium | CONFIRMED (read) | WisKey validation: a door pulse sent while no matching checks run is open is sent and audited, the door opens, but its run id is dropped; the witness buttons never appear, the pulse stays "awaiting witness", and the once-per-station limit does not apply | `frontend/src/screens/system-wiskey-validation.ts:241-256`, `:333-337`, `:366`; `routers/wiskey_validation.py:193-197`, `:209-217` |
| SA3-07 | medium | CONFIRMED (read) | Tickets settings, personal permissions: the pressed state of a permission chip ignores the chosen scope; pressing "manage" for building B when the person holds it at site A REVOKES the site-A grant, and a second scope can never be added. Sensitive grants are one click | `frontend/src/screens/system-tickets.ts:977-979`, `:981-996`, `:1066-1068` |
| SA3-08 | medium | CONFIRMED (client; server apply route not read) | Privacy masks: the draft stays editable while the read-only preview is in flight; "write to recorder" then sends the CURRENT draft with the previewed etag, so the recorder gets a mask the administrator did not review | `frontend/src/screens/system-security-privacy-masks.ts:1136-1145`, `:1309-1322`, `:1342-1344` |
| SA3-09 | medium | helper | Automations settings: closing the trash drawer reloads everything and silently discards unsaved settings edits | `frontend/src/screens/system-automations.ts:365-366`, `:645` |
| SA3-10 | medium | helper | Intercom operations: no "newest wins" guard on four loads; a slow answer for station A is shown under filter B | `frontend/src/screens/system-intercom-ops.ts:479-534` |
| SA3-11 | medium | helper | Wall settings: a failed profile save (the 409 `stale_version` included) is shown behind the open drawer, the version is never refreshed, every retry fails | `frontend/src/screens/system-wall.ts:252-253`, `:538`, `:171` |
| SA3-12 | low | helper | Smaller items of the admin screens, one line each in section 2 (whole-document saves without a revision in tabs and board display; controls that keep an unsaved value after a failed save; retention shortened on one click; UTC day as "today"; double sends; late answers in the validation screen; the vendor-portal switch stuck after a 409) | section 2 |

Counts: 0 critical, 0 high, 6 medium, 6 low (SA3-12 groups nine small items).

## 2. Findings

### SA3-01 (medium) - the phone loses its key before the server accepted the new one

`registerDeviceKey` (`factor-screens.ts:136-163`): challenge -> `deviceKey.create` -> `sign` -> `POST auth/device-keys` -> `setKeyId`.
`DeviceKey.create` starts with `delete(context, alias)` (`DeviceKey.kt:177`): the Keystore key AND the stored key id are gone before
anything reached the server. The change note settles this "on the page side - the add is offered only when this phone's key is not
active on the account". That rule does not hold in three cases:

1. **Failed list read.** `load()` (`sw-device-keys.ts:58-66`) answers a failed `GET auth/device-keys` with
   `{keys: [], max: 0}`. `renderAdd` then finds no `mine` (`:152`), skips the maximum (`d.max > 0`, `:156`) and shows the add
   form next to the error. A press deletes the phone's active key. This is the SA2-03 pattern (a failed read leaves a usable form)
   in the new code.
2. **Lost answer.** The server commits the registration and the answer does not arrive (mobile network, the client's request
   timeout). The page has no id to give `setKeyId`; the list shows a key, the app holds none, so the add is offered again and the
   next `create` deletes the key the server just registered. `DeviceKeyNotKept` covers only a failed `setKeyId`.
3. **Key id not yet read.** `load()` calls `void this.readApp()` without waiting (`:59`); until it answers `this.app` is null and the
   form is offered although this phone's key is active.

Result: the server holds an active key that no phone can use. It counts towards the maximum of 5 and as a step-up method
(`step_up.methods_of`). With `security.step_up` on, on the remote channel, and the phone key as the person's only method:
the new registration is refused `step_up_required` (`step_up.py:590-594`), the dialog cannot offer the phone key (the app holds no
key id), and the revoke of the dead key needs the same proof (`device_keys.py:66-74`). The way out is the local channel or an
administrator's reset. With step-up off the person signs in again and adds a second key; the dead row stays until revoked.

Fix: (a) in `sw-device-keys`, no add while the list read failed or `this.app` is unknown (await `readApp`, keep `data` null on error);
(b) in the app, create the new key under a temporary alias and replace the old one only in `setKeyId` (after the server's answer);
(c) after a registration whose answer was lost, let the page adopt the newest row (the route could accept a repeated request with the
same public key and answer the existing row instead of 409 `device_key_exists`).

### SA3-02 (low) - the phone names an action the confirmation is not limited to

`verify_step_up` (`device_keys.py:231-266`): only `ANY_ONCE_ACTIONS` give an action-bound proof (`mark_once`). Every other action ends in
`step_up.mark(...)` - the session's general window (`step_up.py:629-637`), valid for every gated permission and physical action for
`security.step_up_minutes`. The action inside the signed payload comes from the page's challenge request
(`ChallengeBody.action`, any name matching the pattern). So a script in the page - the threat SA2-02 names - asks for
`action: "calendar.configure"`, the phone shows "שינוי הגדרות", and the same script then changes permissions or disarms within the
window. The change note's sentence "a script in the page cannot have the person confirm 'open the door' while the key signs a
permission change" is true for the bytes only. Not a new hole (the window is the design for every method); the new, specific text
makes the person believe in a limit that does not exist.

Wrong lines for real action names (`DeviceKey.kt:103-113`, same table in `device-key-prompt.ts`): `backup.manage` (a gated settings
permission: backup settings, a manual backup) shows "שחזור גיבוי"; every `access.*` shows "פתיחת דלת"; `system.update` shows
"שינוי הגדרות"; `partner.manage` shows the raw name.

Fix: for a `step_up` payload that is not a once-action show what is true: "אישור זהות לפעולות רגישות למשך N דקות" (or bind the
phone-key proof to its action with `mark_action`, as push approval does); `backup.restore` exact, `backup.*` = "גיבוי".

### SA3-03 (low) - the default path of a first phone key ends in "sign in again"

Step-up is off by default and a first factor needs `recent_sign_in` on the remote channel (5 minutes, `step_up.py:536`, `:555-561`).
The check runs in `POST auth/device-keys` only (`device_keys.py:175-176`); the `register` challenge route does not check it. A person
who opened the app more than five minutes after signing in taps, waits for the key, confirms with a fingerprint and is then told to
sign out and in. The phone keeps an unregistered key ("בטלפון שמור מפתח קודם" on the next visit). Fix: run
`require_first_factor_freshness` (read-only form) when the `register` challenge is issued, so the refusal comes before the phone acts.

### SA3-04 (low) - `audited_refusal`: answers equal, two side effects, a weak ratchet

Read at all call sites of `routers/` (FIX-SECURITY2-2570 and the train fix): the helper returns the caller's own error object
(`rbac.py:597`), so status, code, text and details are unchanged everywhere; no refusal gained a detail (the audit `details` are not
returned). A read-mode request writes through `write_aside`, as `rbac.require` does. The client gates the polled reads
(`home/presence` by `features.presence.can`), so no audit row per poll was found in the normal screens.

- `routers/presence.py:108-114`: the refusal of a device token on the remote channel now runs `db.connection()` (BEGIN IMMEDIATE,
  default wait) for every refused request. Before: an immediate 403. Now the 403 waits for the write lock and becomes a 5xx when the
  lock stays busy; a phone that keeps retrying its event batch writes one durable row per try (retention 365 days). A valid token is
  not rate limited here (only failed lookups are). Fix: `write_aside(wait_s=SIDE_WAIT_S)` through the file's own `_side_write`, and
  one row per (device, reason) per hour.
- `audited_refusal` does not pass `under=` (the decision), so its rows lack the binding / scope fields `require` records. Cosmetic.
- Ratchet (`test_audited_refusals_sa2_04.py:102-103`): `_AUDITED = audit\w*\(|refus\w*\(|\bdenied\(` in the six lines before the raise.
  An `audit(... decision="allowed")` of the previous statement, or a function named `_refuse_media_managed`, hides an un-audited 403;
  a raise split as `ApiError(` + newline + `403` is not seen per line; 403s raised in `services/` are not counted at all.

### SA3-05 (low) - a deleted server keeps its sign-in and its phone key on the phone

`confirmDelete` (`ServersActivity.kt:289-301`) calls `store.delete(id)` only. No cookie, WebView storage or Keystore entry of that
origin is removed (no `CookieManager` / `WebStorage` / `DeviceKey.delete` call in the file). A person who "removes" a site from a phone
before handing it on leaves a signed-in session and a registered second factor behind; the server shows the key as active. The
dialog says only "delete from the list". Fix: on delete (when no other entry shares the origin) remove the origin's cookies and
storage and the phone key, and say so; or say in the dialog that the sign-in stays and how to remove it.

### SA3-06 (medium) - a validation door pulse without an open checks run cannot be witnessed

`sendPulse` (`system-wiskey-validation.ts:241-256`): `parent` is the open run only when it is a checks run that contains the station;
`await sendPulse(...)` drops the returned `run_id`; `if (parent) await this.openRun(parent)`. The witness buttons render from
`this.run.pulses` only. The server sends the pulse with `parent_run_id = null` (`routers/wiskey_validation.py:193-217`); its
"one attempt per station per run" rule runs only when a parent is given. Scenario: the administrator opens the screen (no run, or a
run of another station), types the station name and the witness, presses "open the door". The door opens, the note says "record
what the witness saw", no verdict control exists, the row stays `awaiting_witness`, and the same button opens the door again.
Fix: without a parent open the returned run and render the verdict for a run of kind `pulse`; or require a parent on both sides.

### SA3-07 (medium) - a personal ticket permission is revoked at another scope

`grantOf` (`system-tickets.ts:977-979`) finds any personal grant of the role, whatever its scope; the chip's pressed state and the
click (`:1066-1068`, `toggleGrant(p, !g)`) follow it. With scope "building B" chosen and a grant held at site A the click calls
`revokeBinding(grant.binding_id)` of site A (`:992-993`). The message is "saved". Fix: match `scope_type` / `scope_id` of the chosen
scope; confirm `configure`, `all_departments`, `external`.

### SA3-08 (medium) - the mask written is not the mask reviewed

`review()` (`system-security-privacy-masks.ts:1309-1322`) awaits the preview; only the review button is closed by `previewing`.
`edit()` (`:1136-1145`) checks `lock` only. `write()` sends `this.drafts.get(camera)` with the previewed etag (`:1342-1344`). A region
deleted or moved while the preview is in flight is written although the before / after shown did not contain the change. Whether the
server compares the body with its preview was not read (video area). Fix: close editing while `previewing`, or send the previewed items.

### SA3-09..SA3-11 (medium, helper)

- SA3-09 `system-automations.ts:645`: `@drawer-close` calls `load()`, which resets `draft` from the server (`:365-366`); edits behind the
  save bar vanish without a word. Fix: reload only the trash, or keep a dirty draft.
- SA3-10 `system-intercom-ops.ts:479-534`: `loadOps`, `loadTimeline`, `loadCapacity`, `loadReport` apply whatever answers last. Fix: the
  `Latest` token `system-notices.ts` uses.
- SA3-11 `system-wall.ts:252-253`: the save error goes to the page toolbar (`:538`) behind the modal drawer; `editing.version` stays old
  and the poll is paused while editing (`:171`). Fix: the error inside the drawer; on 409 offer a reload.

### SA3-12 (low, helper) - small items

1. `system-tabs.ts:451` (`ui.tabs`) and `system-notices.ts:893-897` (board display): whole-document saves, no revision
   (`routers/settings.py:426-431`, `routers/notices.py:504-505`); the later save reverts the other administrator's change.
2. Controls keep the unsaved value after a failed save: `system-tickets.ts:743-746`, `system-calendars.ts:651-658`,
   `system-wall.ts:279-281`, `system-tabs-mode.ts:837`, `:925`, `:936`.
3. `system-notices.ts:233`, `:304-306`: a failed board load is shown only when there is no overview.
4. `system-wall.ts:379-390`: "add" stays enabled for a picked user the search no longer shows; `:287-289` enable / disable sends no version.
5. Retention shortened on one click: `system-notifications.ts:1234`, `system-notices.ts:388-389` (calendars confirms the same change).
6. Time: `system-tickets.ts:1051` uses the UTC day as `min` of a date input; `:989` ends a grant at the browser's 23:59:59, not the
   site's; `system-notices.ts:617-618` shows the UTC date.
7. Double sends: `system-notices.ts:541-560`, `:927-930` (no busy guard); `system-readiness.ts:257` un-records the hand-over on one click.
8. `system-wiskey-validation.ts:145-169`: `openRun` / `poll` have no sequence guard (feeds SA3-06); `:253-254` a network failure after the
   pulse was sent leaves the dialog armed with the typed confirmation (PLAUSIBLE second pulse).
9. `system-security-public.ts:141-149`: after 409 `settings_stale` the stored revision is not refreshed; the vendor-portal switch
   fails until a reload. `system-look.ts:283-290`, `system-design.ts:317-331`: a failed load is silent (read-only screen, no retry).

## 3. The 2.57 rows of the area

| Row | Verdict |
|---|---|
| FIX-SECURITY2-2570, SA2-03 (branding cards) | fix verified by reading (editable only after a successful read; partial save) |
| FIX-SECURITY2-2570, SA2-04 (`audited_refusal`) | fix verified for the answers; side effects and weak ratchet: SA3-04 |
| FIX-SECURITY2-2570, SA2-05 b / c (passkey ceremonies, fixture flags) | not re-run; the change read only at the change-note level |
| RELEASE-2570-TRAIN, `audited_refusal` in playback / views / ha / presence / tickets x3 | answers verified equal; `presence.py` device token: SA3-04 |
| FIX-PHONEKEY-2570, SA2-01 (registration) | **incomplete**: SA3-01, SA3-03. Never run on a phone (the row says so) |
| FIX-PHONEKEY-2570, SA2-02 (signed prompt) | **incomplete**: SA3-02 (the page's text is gone; the shown action does not limit the proof; wrong lines) |
| FIX-GATE-2570 (requirements check, as far as auth tests) | not reviewed in this pass |

## 4. Tests run and real results

None. Every finding is from reading the code at `39135709a`. NOT_RUN: a confirming unit test for SA3-01 (failed list read still
renders `data-device-key-add`), SA3-06, SA3-07; Android unit tests and any phone run (no toolchain). No runner job was started.

## 5. Checked and fine

- Phone-key challenges (`services/device_keys.py`, read end to end): single use (spent also on refusal), 60 s, bound to purpose, origin,
  user, session, key and action; register verifies possession before anything is stored; the fingerprint is unique also against
  revoked rows; lockout per user; revoke clears the user's step-up marks. Registration order: the step-up / freshness check runs
  before the challenge is spent, so the dialog's one retry still has a live challenge.
- Attestation (`device_key_attestation.py`, read end to end): pinned roots, CA path, validity, revocation snapshot, challenge =
  SHA-256 of the register payload. Documented limits stand (application id and boot state not judged); also not judged: the key's
  own user-authentication requirement - the declared `auth_kind` is the client's word in every mode.
- Android bridge (`BridgeScript.kt`, `DeviceKey.kt`, `WebActivity.kt:300-420`): `sign` takes the payload only; a payload for another
  origin, another key or an unknown purpose is refused; `create` and `remove` need a recent touch; one prompt at a time.
  `ServerCheck.kt`, `ServerStore.kt`, the download path (`WebActivity.kt:797-905`): https only, bounded read, no redirect outside the
  server, cookies never handed to the system downloader, half files removed.
- Push approval after the row: the prompt carries the signed number; watcher restart on enrolment converges to one poll chain.
- Partner webhooks target check (`services/partner/ssrf.py`, read end to end): syntax, names, every resolved address, connect to the
  checked address, no redirects.
- Admin screens with no finding: `system-security-cameras`, `system-security-wiskey`, `system-security-wiskey-managed`,
  `system-access-wiskey`, `system-access-status`, `system-access-display`, `system-notifications`, `system-calendars`,
  `system-readiness` (except item 7), `system-tabs-mode` (permission from the server).

## 6. Still not covered

- Admin screens not read: `system-access-messaging`, `-groups`, `-parity`, `-health`, `-audit`, `-control`, `-policy`, `system-devices`,
  `system-schedules`, `system-mapping`, `system-multimedia`, `system-multimedia-players`, `system-fleet-report`, `system-plan-view`,
  `system-presence`, `system-presence-places`, `system-building-presence` (pattern scan only); `system-look`, `system-design` (load /
  save paths only); the child components of the screens that were read.
- Listeners: the partner API listener (`services/partner/api_app.py`, `core.py`, `reads.py`, `webhooks.py` beyond the target check), the
  public tickets server, the cast relay.
- Android: `ServersActivity.kt` beyond delete and the intent entry, `DeepLinks.kt`, `AppLock.kt`, the Kotlin unit tests; nothing built
  or run on a phone.
- FIX-GATE-2570, the SA2-05 spec changes, and the object-level depth of the routers outside this area.
- SA3-08's server side (the privacy-mask apply route) and SA3-06's `run_pulse` were not read in full.
- The lab carry-overs of the 2.56 pass stay open.
