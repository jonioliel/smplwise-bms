# Tenant Relations - security design of the residents' gate and of device pairing

Status: **design, before any code.** Nothing here has been built, run or reviewed. It binds the rows of
`docs/changes/CR-TENANTS-2690.md` that touch the gate (GATE, PAGE, LINK, ANDROID and the gate routers of MSG, INBOX, PAY, PRIVACY). A
security review of the built code is a release condition; its findings go into a separate `SECURITY_REVIEW_*` document. Every number
below is a starting value that the review may tighten.

Scope: the outside-facing route family that serves residents (`/<gate prefix>/...` on the public listener), the pairing of a phone to
resident cards, the device credential, the download and update of the residents' app, and what the operator side must do so that the
residents' data stays private. Out of scope: door grants (phase 1B, with its own review), the WhatsApp integration itself (existing),
the operator application's own sign-in.

Related reading: `docs/security/HA_IDENTITY_RBAC_HE.md` (the identity rule, unchanged), `docs/security/TICKETS_PUBLIC_SURFACE_REVIEW_CHECKLIST.md`
(the listener this gate lives on, and its review checklist), `docs/security/CR021_SELF_UPDATE_SECURITY_NOTES.md` (style and the update
threat model of the add-on itself).

## 1. The model in one page

* A **resident is a card**, not a user. A card has a phone number.
* A **building link** (one per building) opens the gate's first screen. It identifies a building. It is not a secret that grants
  anything.
* **Pairing**: the person types a phone number; if a card holds that number, a **one-time code** goes to it by WhatsApp; typing the
  code back binds **this device** to the cards of that number. The result is a **device credential**.
* The device credential is exchanged for a short **gate session**. A gate session can call the residents' routes and nothing else.
* The management company sees the paired phones on the card and can end any of them at once. After sign-out or revoke the person
  pairs again the same way.

What a paired phone is **not**: it is not a principal of the product. It has no role, no scope, no binding, no platform account, no
operator session, and there is no code path that turns it into one.

## 2. Assets

| Asset | Why it matters |
|---|---|
| The residents' list (names, apartments, phone numbers) | personal data of every household; also a target for fraud and harassment |
| Who lives where, and whether a number belongs to a resident | membership itself is sensitive |
| Payment state per apartment | private between the apartment and the treasurer |
| Inquiry texts and photos | private conversation |
| The personal door code and door grants (from phase 1B) | physical access |
| The device credential and the gate session | whoever holds them reads and writes as that resident |
| The shared WhatsApp number | tickets and notifications depend on it; abuse of the gate must not burn it |
| The operator application | must stay unreachable from the gate |
| The app package and its update path | a forged package runs on hundreds of phones |

## 3. Trust boundaries

1. **Internet -> the public listener.** Everything that arrives is hostile until proven otherwise. The listener is the isolated one that
   already serves the public ticket pages: own port, own thread and event loop, own thread and connection budgets, a closed route table,
   one uniform "not found", strict response headers, no access to the operator API.
2. **The gate family -> the tenants services.** Gate handlers call only the gate service modules of the tenants package. They never
   import a router or a service of the operator application outside a short allow-list (ticket creation is **not** on it: a resident
   cannot open a ticket; only a manager turns an inquiry into one, on the operator side).
3. **The tenants services -> the messaging channel.** One-way: a send request with a use key. An inbound WhatsApp event is
   unauthenticated and can only withdraw consent.
4. **The Android app -> its page.** The page is content from the site; the app gives it one frozen object and a short session, never
   the device credential.

## 4. Threats and controls

| # | Threat | Control | Residual |
|---|---|---|---|
| T1 | **Enumeration of residents or phone numbers**: an outsider tries numbers to learn who lives in a building | `pair/start` answers the **same body, status and timing** for a number on a card and for any other number; the WhatsApp send happens after the answer, off the request; an unknown number gets a decoy attempt that behaves like a real one in `pair/verify`; rate limits count known and unknown numbers alike; no route lists or searches cards; the download page and the first screen show the building's public name only | someone who controls a number can test **that** number (they receive a code or not) - this is inherent |
| T2 | **Guessing the code** | 6 digits from a cryptographic source; 5 minutes; single use; **5 wrong tries end the attempt for good**; at most 1 code a minute, 3 an hour, 6 a day per number; three dead attempts in a day pause pairing for that number for 24 hours; constant-time compare; the count is written in the same transaction as the compare | at the caps: about 30 guesses a day per number, a chance of 3 in 100,000 a day, visible to the management as failed pairings |
| T3 | **Using a code that was seen elsewhere** (a glance at a notification, a forwarded message) | the code works only together with the **attempt value** that `pair/start` handed to the device that asked; another device with only the code cannot use it | a person who is talked into reading the code to a caller who started the attempt (T4) |
| T4 | **Social engineering of the code**: an attacker types a resident's number and asks the resident for the code | the message text says the code is for signing in to the building's app on the reader's own phone and that nobody will ever ask for it; a completed pairing is shown at once to the card's other paired phones and on the card in the management's screen; optional setting "a new phone needs the management's approval when the card already has one"; the management ends the pairing in one press | cannot be removed in a code-by-message design; kept visible and reversible |
| T5 | **Number moved to another person** (a recycled or transferred number) | a code goes only to a number that is on a live card; removing the card or changing its number ends its pairings; `lives_until` and the purge take a resident who left off the list; idle pairings are ended after 180 days; a quarterly reminder asks the management to go over the cards; every new pairing is visible (T4) | until the management updates the card, the new holder of the number can pair as the old resident. With phase 1B this reaches door data, so 1B must add its own control (section 12) |
| T6 | **Stolen or lost phone** | the device credential sits in hardware-backed storage; the app lock (the phone's biometric or screen lock) can be required by the site; the resident can end their other devices from any of their devices; the management ends any device at once; the session is 15 minutes | an unlocked stolen phone works until someone presses revoke |
| T7 | **Copy of the device credential** (malware, a backup of app data, a rooted phone) | the credential **rotates on every exchange** and each value works once; using an old value ends the device and is logged; on Android each exchange is also **signed by a key that cannot leave the phone's secure hardware**; app data is excluded from phone backups and transfers | a compromised phone is a compromised resident, bounded to that resident's own data |
| T8 | **Replay** of a captured request | transport encryption end to end to the site's address; session values are random 256-bit and short-lived; every write carries a `client_request_id` and is stored once; a pairing code and a credential value are single-use; the signed exchange carries a timestamp accepted for two minutes | - |
| T9 | **A resident reaches operator routes** | separate listener and route table: operator routes do not exist on the gate; the operator application has **no** code that accepts a device credential or a gate session; different cookie name and path; gate handlers cannot import operator routers; the Android app opens one origin and path only | a flaw in the shared listener edge would affect both public families - hence the shared review checklist |
| T10 | **A resident reads another resident's data** | no gate route decides "whose data" from a client-supplied id: the session resolves the cards, and an id only selects among them; unknown and foreign ids give the same "not found"; payment rows show the apartment's state, never which co-resident reported; no route returns another person's name or number | co-residents of one apartment see that apartment's demands, by design |
| T11 | **Committee abuse** | committee users are ordinary users with a building scope; what they see beyond that is a setting the management turns off in one press; they never see another building; reveals, exports and sends are logged with the actor; the log cannot be edited | a committee member who may see phone numbers (owner decision, default on) can copy them |
| T12 | **Insider at the management company** | masked numbers with logged "show"; file exports logged; the activity log is append-only and mirrored to the installation audit log; step-up confirmation is available for the sensitive actions when the administrator switched it on | a manager is trusted with the list they maintain |
| T13 | **Flooding**: burning the WhatsApp budget or the site by pairing requests | rate limits per client network, per number, per building link and for the whole installation, all before any database read; pairing codes have their own small allowance on the number; a code that cannot leave in two minutes is dropped; the listener's connection and in-flight budgets | a determined flood can delay pairing for real residents; it cannot starve tickets and notifications of the number |
| T14 | **Locking a resident out** by failing their pairing on purpose | the 24-hour pause affects new pairings only; existing paired phones keep working; the management sees the pause on the card and can lift it | a nuisance, visible and reversible |
| T15 | **A leaked building link** | the link grants nothing; it can be replaced at once (old value dead); it travels in the address fragment and then in a request header, never in a path or query, so it is not in a server or proxy log | the building's public name is visible to whoever has the link |
| T16 | **A forged app package or a look-alike download page** | section 9 | a person who installs a package from another address was not protected by anything we control |
| T17 | **Cross-site request forgery and script injection on the page** | no CORS headers; writes need a session value in a custom header that a foreign page cannot set; the browser cookie is `HttpOnly`, `Secure`, `SameSite=Strict` and limited to the gate's API path; strict content security policy without inline script; every text from a resident or a manager is rendered as text | - |
| T18 | **Secrets or personal data in logs** | the gate writes no access log; no log line, audit row or activity row ever carries a number, a code, a link, a credential, a session or a message text; numbers appear as their last two digits at most | - |
| T19 | **Restore of an old backup revives access** | devices, tokens, attempts and link generations are never in a backup; after a restore every phone pairs again | - |
| T20 | **A malicious import file or photo** | the import is parsed with size, row and cell caps, treats every cell as text, and stores nothing before the preview is applied; photos pass the existing image intake (decode, re-encode, strip metadata, size cap) | - |

## 5. The device credential

### 5.1 Values and storage

| Value | Form | Where it lives on the client | What the server stores |
|---|---|---|---|
| Building link | 192 bits derived from the module key, the building id and a generation number | in the link and the printed code; in the app's settings after the first opening | the SHA-256 of the current value and the generation. Deriving lets the management re-display and re-print the same link; raising the generation replaces it |
| Attempt value | 256 random bits, returned by `pair/start` | memory of the page or app, for minutes | SHA-256 |
| Pairing code | 6 decimal digits | the WhatsApp message | a keyed hash over the attempt id and the code, under the module key |
| Device credential | a marked prefix plus 256 random bits; a new value at every exchange | **Android**: encrypted under a key in the phone's secure hardware, never given to the page. **Browser**: an `HttpOnly` `Secure` `SameSite=Strict` cookie limited to the gate's API path | SHA-256 of the current value and of the one before it (for the retry grace) |
| Device key (Android) | an ES256 key generated in secure hardware, not exportable | the phone's key store | the public key |
| Gate session | 256 random bits, 15 minutes | memory of the page | SHA-256 |

The module key is a key of this module in the installation's secret store, separate from the tickets and messaging keys; every
derivation names its purpose so that a value of one kind can never be accepted as another. Replacing the module key ends every link,
attempt and pairing.

### 5.2 Tables (migration 0251)

* `tenant_building_links` - building id, generation, hash of the current value, created by, created at, replaced at.
* `tenant_pair_attempts` - id, hash of the attempt value, building id, the keyed phone hash, `card_found` (0 for a decoy), the code's
  keyed hash, wrong tries, state (`open` / `used` / `dead` / `expired` / `undelivered`), the client kind in words, times. No number.
* `tenant_devices` - id, the keyed phone hash it was paired for, kind (`android` / `browser`), a label in words ("Android · Chrome";
  anything unknown is "other"), the public key if any, state (`active` / `pending_approval` / `revoked` / `signed_out` / `expired`),
  why it ended, paired at, last seen at (rounded to the hour), app version.
* `tenant_device_tokens` - device id, hash of the current credential, hash of the previous one, rotated at, the grace deadline.
* `tenant_gate_requests` - the idempotency rows of gate writes (scope: device id; only successful answers are replayed).

A device is bound to a **phone number's keyed hash**, and its cards are resolved at every session exchange: the live cards that hold
that number. So a card that was removed, or whose number was changed, drops out by itself; a number with cards in two apartments or two
buildings gets both in one app; and a device whose number no longer matches any live card is ended at its next exchange.

### 5.3 Life cycle

1. **Pair.** `pair/verify` with the attempt value and the right code, inside one write transaction: mark the attempt used, apply the
   limits (5.4), create the device and its first credential, set the card's "number confirmed", write the activity and audit rows.
   The credential is returned exactly once.
2. **Exchange.** `POST /r/api/session` presents the credential (Android: plus a signature by the device key over a fixed label, the
   device id, a timestamp and the credential's hash). The server checks state and signature, issues a session and a **new** credential,
   and keeps the old one valid for a 20-second retry grace only if the new one was never used.
3. **Reuse.** A credential that was already replaced and is past the grace: the device is ended (`reuse`), logged, and shown on the
   card. The legitimate phone pairs again by number and code.
4. **Revoke.** By the management on the card, by the resident from another of their devices, by sign-out, by a change of the card's
   number, by removing the card, by the idle limit, by switching the gate or the module off, by replacing the module key. Every gate
   request checks the device's state in the database, so access ends on the **next request**; there is no cached "still valid".
5. **Browser pairings** additionally end after 30 idle days or 90 days in all, because a browser has no hardware-held key.

### 5.4 The limits X and Y

* **X - phone numbers per apartment** (default 4): enforced when a card is created, edited or imported - the server refuses the card
  that would exceed it.
* **Y - devices per phone number** (default 2): enforced inside the pairing transaction, counted over active devices of that number.
  At the limit, by setting: the device that was seen longest ago is released (default), or the pairing is refused with a clear answer.
  A clear answer is safe here: the caller has already proven the number by the code.

Both are settings of the management company with a per-building override; two parallel pairings can never both pass (the count and the
insert share one write transaction).

## 6. The one-time code by WhatsApp

| Property | Value |
|---|---|
| Entropy | 6 decimal digits, uniform, from the operating system's cryptographic source |
| Lifetime | 5 minutes (setting, 2-10) |
| Use | once (compare-and-set) |
| Wrong tries | 5, then the attempt is dead; there is no pause to wait out |
| Sending caps per number | 1 a minute, 3 an hour, 6 a day - counted over attempts, so a restart does not reset them |
| Pause | three dead attempts in 24 hours pause new pairings for that number for 24 hours |
| Delivery deadline | a code that did not leave within 2 minutes is cancelled (`undelivered`); it is never delivered late |
| Channel | the use `tenants.codes` on the shared number, with its own small allowance, ahead of queued broadcasts |
| Text | the code, its lifetime, one sentence that it is for signing in on the reader's own phone and is never to be given to anyone; **no link**, no building address, no name. Hebrew or English by the card's language |
| What is never sent | the personal door code; a credential; a link together with a code |

**Uniform answers.** `pair/start` always answers `{attempt, expires_in, resend_in}` with status 200. For a number that is on no live
card, that reached a cap, that is paused, or whose card has no WhatsApp delivery, the server still creates an attempt - a decoy with a
random code hash - and sends nothing. `pair/verify` treats a decoy exactly like a real attempt with a wrong code: the same answers, the
same counting, the same end after five tries. The caps and the pause are keyed by the number's keyed hash, so they apply to unknown
numbers in the same way and give the same answers. The request path performs the same reads and writes in both cases and never waits
for the send.

The one deliberate difference: after a **correct** code, the answer may be `pending_approval` or `device_limit`. Both are given only to
a caller who has proven the number.

Consent: a pairing code is sent at the person's own request to the number the management wrote on their card. Whether that needs a
stored consent is a point for the legal review; the design does not depend on the answer (a setting can require the management to
record consent on the card before the first code).

## 7. Rate limits

All checked before any database read, by the listener's scoped limiter; all answer the same generic "slow down" body.

| Limit | Start value |
|---|---|
| Unknown or dead building links, per client network | 20 a minute; installation-wide 300 a minute (the listener's existing values) |
| `pair/start`, per client network | 5 in 10 minutes, 20 a day |
| `pair/start`, per building link | 60 an hour |
| `pair/start`, whole installation | 300 an hour |
| `pair/start`, per number | 1 a minute, 3 an hour, 6 a day (section 6) |
| `pair/verify`, per client network | 10 a minute |
| Session exchange, per device | 12 an hour |
| Writes (inquiry, reply, "I paid", consent), per device | 20 an hour; photos 10 an hour |
| Reads, per device | 120 a minute |
| App package download, per client network | 6 an hour |
| Decoy and real attempt rows kept | 24 hours; a hard cap on open rows, the oldest expired first |

The client network is taken as the listener already takes it (the configured header from a trusted peer only).

## 8. Separation from the operator identity

| Rule | How it is held |
|---|---|
| No platform user is created, read or changed for a resident | the tenants package has no call into the user or identity services; a repository test fails on such an import |
| No operator session | the gate issues only gate sessions; the operator application's authentication accepts none of the gate's values (prefix, cookie name and path differ; a test presents each gate value to operator routes and expects the normal "not signed in") |
| Only the residents' surface | the gate's route table is closed and listed in one place; anything else on the prefix is the uniform "not found"; a test walks the operator route inventory against the gate and expects "not found" for every one |
| No authority from the client | role, building, apartment and "committee" are read from the card on the server at each exchange; a client flag changes nothing |
| Committee members at a computer | are ordinary users (platform or Arx-only remote users) with the delegated roles of the change request, signed in through the existing remote sign-in with its own protections. Their card and their user are **not linked automatically**: binding a role is an administrator's act |
| The operator bundle never reaches a resident's phone | separate build output; a repository test checks that neither bundle contains the other's modules; the Android resident flavor has no operator source set |

## 9. The app package: download and update chain of trust

**Root of trust: the release signing certificate of the residents' app.** The key is the owner's, separate from the operator app's
key, kept in the owner's vault with two offline copies. It is never in the repository, a build log, the add-on image or a test machine.
The repository holds only a signing configuration that reads the key's location and passwords from the environment.

| Step | Check |
|---|---|
| Build | a release build without the owner's key is not possible; a debug-signed package is refused by the download offer |
| Publish to a site | the package ships in the add-on's downloads folder with a sidecar (version code and name, application id, SHA-256, size). The server validates the sidecar on every read, computes the hash and size itself, and offers the file only when the application id is the residents' one |
| First download | from the site's own address over an encrypted connection, linked only from the download page. The page shows the version and the SHA-256, and states honestly why the phone warns about installing from outside the store |
| Install | the phone's own installer verifies the package signature |
| Update offer | the app asks **its own origin** only; the address cannot be changed by the page |
| Before installing an update | the app checks: size and SHA-256 match the offer; the application id is its own; the version code is **higher** (no downgrade); the package is signed by the **same certificate** as the running app. Then the phone's installer enforces the same-signer rule again |
| Building link hand-off | the link reaches the app from the download page or by a scan; the app accepts only a well-formed link for an https origin and shows the building's public name before the person types a number |

A site that was taken over could offer a package, but not one that passes the same-certificate check; it could only withhold updates.
A look-alike page on another address can offer a different app; residents are told that the link always arrives from the building's
own WhatsApp number, and the management can replace a link.

The rule of the phone platform for apps installed outside its store (developer verification) is an open check in the change request;
if it applies, the owner registers the application id and the certificate.

## 10. Audit and activity rows

Written to the module's activity log; the rows marked **A** also go to the installation's audit log. Details are content-free: ids,
closed vocabularies, counts - never a number, code, link, credential, session, message text or network address.

| Event | Row | A |
|---|---|---|
| Pairing asked (known number only), code left / not left | `pair.started` with the outcome | |
| Wrong code; attempt dead; number paused | `pair.failed` with the reason | A (dead and paused) |
| Pairing completed; pending approval; approved; refused | `pair.completed` ... | A |
| Device released by the limit; ended by reuse; idle; number changed; card removed | `device.revoked` with the reason | A |
| Device ended by the management or by the resident; sign-out | `device.revoked` / `device.signed_out` with the actor | A |
| Building link replaced | `link.replaced` | A |
| Gate or module switched on or off; a gate setting changed | settings audit "from -> to" | A |
| Phone number shown; hidden value shown; file or log exported | `reveal.*`, `file.exported` | A |
| Consent given or withdrawn, and through which way | `consent.changed` | |
| Privacy request asked, made ready, declined, withdrawn (number changed, card purged), copy handed over, erased | `privacy.*` | A |
| Privacy request recorded by the management on the resident's behalf (section 11): who (the acting user), for whom (the card), when, and the manager's word | `privacy.requested` with `via: management`, `on_behalf: true`, `attested: true`, `channel` (`in_person` / `phone` / `written`) | A |
| How the resident was told of it (section 11) | `privacy.notice` with `kind` and `notice` (`page`, `whatsapp_queued`, `whatsapp_limited`, `page_` + either, `none`, `off`); the WhatsApp outcome as a second row with `outcome` (the system as the actor) | A |
| An attempt to carry out an erasure before its wait ended (section 11) | `privacy.erase_held` with `kind` and `hold_until` (the refused principal as the actor); once a day per person and request | A |
| A record on the resident's behalf refused by a limit, or a request refused to the manager who recorded it (section 11) | `privacy.refused` with `kind` and `why` (`behalf_limit`, `resident_cancelled`, `second_manager` - then also `request`, and `hold_until` while the wait runs); once a day per person, card and refusal | A |
| The resident said they did not ask for it (section 11) | `privacy.withdrawn` with `kind` and `why: not_requested` (the resident's device as the actor) | A |
| A copy handed over with the full number in it | `reveal.phone` (beside `privacy.export`) | A |
| A restore: phones ended, residents erased or purged again; requests given the legacy wait (`held`) or withdrawn again (`withdrawn`) | audit `tenants.restore.after` with the counts | A |
| Rate limit closed a network or the surface | one row per window and kind | A |

Decoy attempts (unknown numbers) write no activity row - there is no card to write about - and are counted only in the rate-limit row.

## 11. Retention, export and erasure

* Pairing attempts: 24 hours. Ended devices: the row is kept 30 days for the card's history, then deleted; its activity rows follow
  the activity retention.
* A person's request for **a copy** (from the app or through the management): built from an allow-list of columns per table - their
  cards, their messages and read marks, their inquiries with photos, their apartment's payment rows **from their move-in month**
  (the payments tab's own rule; a card without "lives from" starts at the month it was created) without the treasurer's means,
  reference or decision, their own payment reports, their devices in words, their consent history, and the activity rows where they
  are the subject (without the acting user's name). Never another person's data, never a hash, key or credential.
* **Who carries a request out (review 16.12, P1).** A request the resident made in the app needs one manager (`tenants.manage` on
  the card's building **now** - a card that moved goes with its request). A request the management **recorded** (at the office, by
  phone) is carried out - a copy made ready, an erasure done - by **another** manager than the one who recorded it: no single person
  produces a copy of a resident's data, or erases a resident, without the resident. Chosen over a separate "approve" permission because
  the built-in management role holds every permission of the module, so a permission would be held by the same people and separate
  nobody; there is no four-eyes mechanism elsewhere to reuse. The waiting row and the refusal say who can do it ("another manager or
  the system administrator"). An installation with one manager: the resident asks in the app, or a
  second user (the system administrator) carries it out. There is no "erase now" route.
* **A request recorded on the resident's behalf (TENANTS-PRIVACY-ON-BEHALF, 2.71).** For a resident without the app, or who asked for
  help, a manager records the copy or erasure request in the privacy tab. Only a holder of `tenants.manage` on the card's building
  records one (a viewer or a committee member of the building: the audited 403; a manager of another building: the uniform 404, the
  same answer as a card that does not exist; a removed card or one of a deleted apartment, floor or building: 404). The body is the
  card, the kind, the manager's word that the resident asked (`attested: true`, required) and how it reached the management
  (`channel`: `in_person`, `phone` or `written`); anything else - `via`, `on_behalf`, `asked_by` - is refused (422): the server takes
  who and when from the signed-in identity. The activity row and the audit row say who recorded it, for whom, when, `on_behalf`, the
  word and the channel. It is the app's request in every other way: one open request per card and kind (an open one - from the app or
  recorded earlier - is the answer, and `existing` is decided by the write itself), it never closes by itself, and **another** manager
  carries it out (above). The rule fails closed: a recorder without a user id records nothing, and a request of the management whose
  recorder is unknown, or a caller without a user id, never counts as "another manager". The recorder may decline what they recorded
  (declining carries nothing out). A new number on the card withdraws it like any other request.
  **Transparency without naming staff.** The management's list names the recorder (the display name, with the username beside it when
  they differ; nothing once that account was purged or is unknown - the screen then reads "by the management"). The gate's answer to
  the resident carries only `via` (`app` / `management`) and the erasure's `hold_until` - never the staff member's name or id, neither
  in the request list nor in the copy - and the resident's page marks an open, ready or declined request made on their behalf.
  **The resident's protection (the owner's decision on review M1, 17.12 - option a, with settings):**
  * *A wait before an erasure.* An erasure recorded on the resident's behalf is not carried out before `hold_until` = the time it was
    recorded + `privacy.behalf_erase_wait_days` (default 7, 0-30; fixed when it is recorded - a later change of the setting does not
    move it). The server enforces it at the one hold every erasure passes just before it runs (`services/tenants/privacy.before_erase`):
    409 `tenants_privacy_on_hold` with a Hebrew and English text and `hold_until` in its details; nothing is erased or logged. Nothing
    runs by itself when the wait ends: another manager carries it out, after typing ERASE, as before. A copy, and an erasure the
    resident asked in the app, never wait. 0 days = no wait (the settings screen warns).
  * *A notice when it is recorded,* through the module's existing ways only: the residents' page (the card's number has a paired phone:
    the home screen shows "the management made a request on your behalf", from the gate's `/api/me` `privacy_behalf` count) and the
    module's WhatsApp interface (only when the card may receive WhatsApp - a number and the resident's consent - and a WhatsApp number
    is mapped to the residents' messages). The WhatsApp text names no staff member and carries no link, no building and no name; it
    says what was asked, the day before which an erasure is not carried out, and that the resident can cancel it on their page or
    contact the management. It leaves after the request's transaction committed. How the resident was told is kept on the request
    (`notice`), logged and audited (`privacy.notice`) and shown to the management, in words that claim no more than is known
    (re-review L1, L2): `page` = posted on the resident's page (not that they read it - there is no push); a WhatsApp notice is
    `whatsapp_queued` until the transport confirms it (`whatsapp_sent`) or refuses it (`whatsapp_failed`) - an unknown outcome, or a
    stop between the commit and the send, leaves it queued; `none` = no way to reach them ("no notice was sent: the resident has no
    channel"); `off` = the setting. Recording the same request again sends nothing new. `privacy.behalf_notice` (default on) switches
    the notice off (the settings screen warns).
  * *Fixed limits (re-review M2, lead's decision 18.12; constants in `services/tenants/privacy.py`, not settings):* at most **3**
    records on the resident's behalf per card and kind in **30** days (`BEHALF_RECORDS_MAX`, `BEHALF_RECORDS_DAYS`; the next one:
    409 `tenants_privacy_behalf_limit`, nothing written); after the resident said "I did not ask for this", no record of that kind on
    their behalf for **30** days (`NOT_REQUESTED_DAYS`; 409 `tenants_privacy_resident_cancelled`) - the resident may still ask in the
    app; at most **one** WhatsApp notice on the resident's behalf per card in **24** hours (`WHATSAPP_NOTICE_HOURS`; a held one is
    `whatsapp_limited`, logged and shown to the management). Recording again while a request of that kind is open is not limited: the
    open request is the answer and nothing is written. The wording of the notice is fixed, so the limits are against harassment and
    wearing the notice out, not against content.
  * *The limits are the person's (2.72, TENANTS-PRIVACY-BEHALF-HARDEN-2720):* all three count over every card that holds the
    number - a removed card too, until it is purged and its number cleared - so removing a card and adding it again, or a second card
    on the same number, starts nothing afresh; a card without a number counts alone. The block and the cap are read from the activity
    log (the resident's own "I did not ask for this" rows and the management's records), which a restore merges and never replaces,
    so restoring an older archive resets neither.
  * *An early attempt is a trace (re-review L3):* carrying out an erasure before its wait ended is refused (409) and logged and
    audited (`privacy.erase_held` with `hold_until`). Since 2.72 every refusal of these protections leaves a trace: a record refused
    by the block or the cap, and the recorder's own attempt to carry out what they recorded (`privacy.refused`). A trace is written
    once a day (UTC) per person, card and refusal: pressing again is refused as before but does not fill the log or the resident's copy.
  * *Requests from before 0253 (re-review M1, lead's decision 18.12):* 2.69 and 2.70 already let the management record an erasure on
    a resident's behalf. Migration 0253 gives such a request still open the default wait (7 days, `LEGACY_WAIT_DAYS`) from the
    upgrade and `notice: none`; a restore of an archive made before 0253 does the same at the restore (`privacy.hold_legacy`, run by
    `after_restore`). A copy, the resident's own request and a handled one are left as they were. A database that ran an earlier
    text of 0253 (a pilot build) gets the current table at start-up (`services/tenants/privacy_schema.py`).
  * *A restore keeps the resident's answer (2.72):* an open request recorded on the resident's behalf that the log says the resident
    answered "I did not ask for this" after it was recorded is withdrawn again by the restore, with the time and the device of that
    answer (`privacy.after_restore`; a `privacy.withdrawn` row with the restore as the actor).
  * *"I did not ask for this"* on the residents' page, beside an open request made on the resident's behalf (a two-step control: the
    first press asks "yes, I did not ask for it" - re-review L4)
    (`POST /<prefix>/api/privacy/not-requested` {request_id, client_request_id}): it withdraws the request (`withdrawn_why:
    not_requested`), logged and audited with the resident's device as the actor; the management sees "the resident cancelled it: did
    not ask for it". Only the session's own cards, only a request the management recorded, only while it is open: another person's
    request, the resident's own request from the app, one made ready, declined or carried out - and a staff session (the operator's
    API has no such route) - get the uniform 404 or 401, and nothing changes.
  * Both settings are **system** settings (`system.configure`): the protection is against the management itself, so a management role
    cannot shorten the wait or silence the notice. Every change is audited (`tenants.settings` with each key's `from` and `to`).
  * Storage: migration 0253 adds `hold_until`, `notice`, `withdrawn_why` and `whatsapp_at` to `tenant_privacy_requests` (closed
    values and times, no personal data; the resident's copy carries the four columns) and fills the requests from before it (above).
    The number is re-checked when the train merges this branch.
  What stays open is section 14 item 11.
* **The management's hand-over** of a ready copy needs `tenants.file.export`, the step-up hook, and carries a part only when the
  caller may see it on the card's building: the full number (`tenants.phones`, or the committee rule), the inquiries to the
  management (`tenants.inbox`) and to the committee (`tenants.inbox.committee`), the payments (`tenants.payments.view` / the
  committee rule), the messages with their read marks (`tenants.receipts`). A part left out is named in the file (`omitted`) and in
  the export's log row; a full number in the file also writes a `reveal.phone` row. Only inside the request's window, never for a
  purged card. The app reads its ready copy at most 5 times an hour.
* **Requests close with the card**: a new number on the card (it may now be the next tenant) withdraws its open and ready requests;
  the purge withdraws them too.
* **Erasure**: the card is removed and purged ahead of the period; the tombstone keeps old rows readable as "former resident"; rows
  that must stay for the building's records stay without the person's details (the list below). The card's activity rows keep **what**
  changed but never a value: a rename writes "the name changed", and the purge rewrites the card's older rows that still hold a value
  (a name of an earlier version, the number's last two digits, a date) to "changed" inside the log's one delete window - the row's id,
  time and action stay. The installation audit log is never edited. An erased card is never used again (it cannot be edited, moved
  or given a number); the next tenant gets a new card.
* **What stays after an erasure** (the screens' "what stays" texts say the same): the tombstone (card id, apartment, created and
  removed dates); the apartment's payment rows, with the treasurer's own short note; a service ticket opened from an inquiry (its title
  and description were written by staff and may quote the person); the activity rows without values; photos uploaded but never
  attached to an inquiry, until the inquiries janitor removes them; the shared send ledger's keyed hash of the number (its own
  retention) and the tickets module's inbound store when it took the same WhatsApp event (the opt-out word and its sender, 30 days);
  a photo file removed before a later file of the same erasure failed (the transaction rolls back, the file does not - the retry
  tolerates it); every archive made before the erasure, until it is rotated.
* **Retention pass**: hourly, one transaction, each step and each card in a savepoint of its own (one failure is counted and logged
  without a value; the rest runs). A card whose "lives until" passed is removed; every removed card is purged
  `retention.former_resident_days` after its removal (so a mistyped date leaves the same grace as a removal by hand). A card of a
  deleted apartment, floor, building or site counts as removed at that deletion. A period is never shorter than the system
  administrator's floor, also when a broken stored set reads as the defaults.
* Backups: section 5.9 of the change request; pairings are never in an archive. A restore ends every phone pairing and **erases again**
  whoever the log (merged, never replaced) says was erased or purged after the archive was made; the restore's answer (`tenants`) and
  one audit row carry the counts (phones ended, erased, purged, failed). A card whose re-erasure failed is not left behind: every
  hourly retention pass runs the same reconciliation - a card the log says was erased or purged that still holds data is erased again
  (`erased_again`, `purged_again`; a failure counted in `failed`) - so it is tried again by itself.

## 12. Notes for phase 1B (doors)

Door data raises the stakes of T4 and T5: a paired phone will show a door code. Phase 1B must decide, in its own review: whether the
door card needs a hardware-keyed device (Android app) and is absent in a plain browser; whether showing the code needs the phone's
lock; whether a **new** pairing must wait a period or an approval before door data appears; and that the code is fetched one at a
time with a log row and never travels with the file.

## 13. How each threat maps to a test

Planned tests; none exists yet. Names are the functions of `tests/test_tenants_gate_attacks_2690.py` unless another file is given.

| Threat | Test |
|---|---|
| T1 | `test_start_same_answer_known_and_unknown` (bytes, status, headers); `test_start_same_database_work` (statement count for both paths); `test_start_never_waits_for_send`; `test_verify_decoy_behaves_as_wrong_code`; `test_no_route_lists_cards`; `test_first_screen_shows_only_public_names` |
| T2 | `test_code_five_wrong_ends_attempt`; `test_parallel_guesses_get_no_extra_try`; `test_code_single_use`; `test_code_expires`; `test_send_caps_per_number_survive_restart`; `test_three_dead_attempts_pause_number`; `test_compare_is_constant_time_call` |
| T3 | `test_code_without_attempt_value_refused`; `test_code_of_one_attempt_refused_on_another` |
| T4 | `test_new_pairing_visible_to_other_devices_and_card`; `test_approval_mode_holds_new_device`; `test_code_text_has_no_link` |
| T5 | `test_number_change_ends_pairings`; `test_card_removed_ends_pairings`; `test_no_live_card_ends_device_at_exchange`; `test_idle_device_expires` |
| T6 | `test_management_revoke_ends_next_request`; `test_resident_ends_own_other_device`; `test_resident_cannot_end_foreign_device` |
| T7 | `test_credential_rotates_each_exchange`; `test_old_credential_reuse_ends_device`; `test_retry_grace_only_for_unused_child`; `test_android_exchange_needs_valid_signature`; Android JVM test of the credential store |
| T8 | `test_write_replayed_once`; `test_stale_signed_exchange_refused`; `test_session_expires` |
| T9 | `test_gate_values_rejected_by_operator_routes`; `test_operator_inventory_not_found_on_gate`; `test_gate_modules_import_allow_list`; the bundle-separation repository test; Android JVM test of the single-origin rule |
| T10 | `test_foreign_ids_not_found_everywhere` (messages, inquiries, charges, devices); `test_payment_row_hides_reporter`; `test_me_returns_only_own_cards` |
| T11 | `tests/test_tenants_core_2690.py::test_committee_visibility_matrix`; `::test_building_scope_never_crosses` |
| T12 | `tests/test_tenants_core_2690.py::test_reveal_logs_before_answer`; `::test_activity_cannot_be_updated`; `tests/test_tenants_file_2690.py::test_export_logged` |
| T13 | `test_rate_gate_before_database`; `test_start_caps_network_link_installation`; `tests/test_tenants_wa_2690.py::test_codes_cannot_starve_other_uses`; `::test_undelivered_code_cancelled` |
| T14 | `test_pause_keeps_existing_devices`; `test_management_lifts_pause` |
| T15 | `test_link_replaced_dead_at_once`; `test_link_never_in_path_or_query`; `test_unknown_link_uniform_not_found` |
| T16 | `tests/test_tenants_link_2690.py::test_offer_refuses_wrong_id_or_debug_package`; `::test_sidecar_validated_each_read`; Android JVM tests: hash mismatch, lower version, other signer, other origin |
| T17 | `test_no_cors_headers`; `test_write_needs_session_header`; `test_cookie_attributes_and_path`; the page's content-security-policy test |
| T18 | `test_no_secret_in_logs_audit_activity` (a run of the whole pairing flow, then a search of every log sink and table for the number, code, link and credential) |
| T19 | `tests/test_tenants_privacy_2690.py::test_backup_never_carries_pairings` |
| T20 | `tests/test_tenants_import_2690.py::test_caps_and_text_cells`; `tests/test_tenants_inquiries_2690.py::test_photo_through_intake` |

The review of the built gate also runs the listener's existing checklist (isolation, request hardening, headers, limits) against the
new route family, and records what was **not** run.

## 14. Residual risks, stated plainly

1. A code sent by message can be talked out of a person (T4). The design keeps this visible and reversible; it does not prevent it.
2. A recycled number pairs as the previous resident until the card is corrected (T5).
3. The shared WhatsApp number is a single point: if it is restricted, pairing stops for new phones (paired phones keep working).
4. A browser pairing is weaker than an app pairing (no hardware key); it is shorter-lived and, from phase 1B, should not show door data.
5. The gate shares a listener with the public ticket pages; a flaw in the shared edge affects both.
6. Committee members may see residents' phone numbers by default (owner decision); the setting turns it off.
7. **A number is one identity.** The gate's session is the number: a number on several cards (a parent's number on a child's card)
   reaches every one of them - their copy, an erasure request for each, and the `devices` section lists every phone of the number.
   Consistent with the pairing model; the management decides which number a card holds.
8. **A card given to the next tenant by editing it** (name and number instead of remove + add) hands the card's history to the new
   number in the app (its inquiries, deliveries). The new number withdraws the card's open and ready privacy requests, ends the old
   number's phones and clears consent; the history itself stays with the card. Recommended follow-up (row CORE): the card editor warns
   when name and number change together on a card with history ("remove this resident and add a new one").
9. **A restore outside the product** (an add-on snapshot, a copy of the database file, the local safety copy) brings pairings and
   erased residents back and never reaches the product's restore code; only the product's own restore ends the phones and erases
   again. Archives made before an erasure keep the person until they are rotated. **The product's own restore erases again only whom
   the log still names** - there is no separate list of erased people:
   * an archive **older than the activity log's period** (`retention.activity_months`, 24 months by default, 6 at the floor): the
     erasure's log row has expired, so an erased resident comes back in full (a purged former resident is caught by the next pass
     anyway, its removal date being old; an erased **live** resident is not);
   * a restore on a **new installation** (an empty log): everybody the archive holds comes back.
   **What the management does then:** right after such a restore, go over the erasures carried out since the archive's date - its own
   record of the residents' requests and, on the same installation while still kept, the installation audit log's
   `tenants.privacy.erase` rows (the card id) - and record an erasure request for each returned resident; another manager (or the
   system administrator) carries it out. To avoid the case: keep project archives no longer than the activity log's period.
   Also by design: a resident removed **after** the archive and purged since is purged at once by the restore, without the grace
   period (the log wins; a restore cannot bring a purged person back).
10. **An opt-out word that matches no card** (WhatsApp delivers the sender as a non-phone id) or meets a full queue (a flood) changes
    nothing; it is counted (`unchanged`, `dropped`) in the management's retention view, never logged with the number. A job that
    fails is tried again three times (30 s, 2 min, 10 min) before it is counted as `failed`.
11. **A resident with neither a paired phone nor WhatsApp is not told of a request recorded on their behalf** (review 17.12, M1; the
    owner decided 17.12 - section 11). The wait, the notice and "I did not ask for this" are built; for a resident the module cannot
    reach, the request records `notice: none` and the management sees "no notice was sent: the resident has no channel". What protects
    that resident is the wait itself, two different managers (one records, another carries out after typing ERASE) and the log and
    audit rows - who recorded it, the manager's word that the resident asked, how it came, and that no notice could be sent. A system
    administrator may also set the wait to 0 or switch the notice off (both warned on the screen and audited). No new channel was
    built for this (the owner's decision). The page notice has no push: a resident who does not open the page during the wait does
    not see it - the management's row says "posted on the page", never "read" (re-review L1).

## 15. Committee mode (row TENANTS-COMMITTEE-MODE-2740, phase 1B)

Committee mode lets a committee member act from the residents' page: inquiries addressed to the committee, "I paid" reports, and a
message to the whole building. Design: `docs/changes/CR-TENANTS-1B-2740.md` sections 4, 5.2 and 8. Code: the gate router
`services/tenants/gate_committee.py` (14 routes under `/r/api/c/`, no SQL) and its store `gate_committee_store.py`; the page part
`frontend/src/resident/committee-mode.ts`, loaded by `section-committee.ts`. Tests: `tests/test_tenants_committee_mode_2740.py`,
`frontend/tests/unit-resident-committee-2740.spec.ts`, `frontend/tests/evidence-resident-committee-2740.spec.ts` (and, for a photo,
`frontend/tests/unit-resident-committee-photos-2750.spec.ts`; for the picked building, `tests/test_tenants_committee_building_picker_2750.py`
and `frontend/tests/unit-resident-committee-picker-2750.spec.ts`).

**The seat is read again on every request.** A route of committee mode answers only when all of these hold at that moment: the module
is on, the gate is on, the building's `committee.app` is on, the session's card (a live card of the session's number) has a membership
of the card's own building whose state is `active` (a membership has no dates: it is active, suspended or ended), and this device is
approved for committee mode (or the system setting `committee.app_devices` is `any`). A role label on a card is never authority; the
powers come from the membership's capacity and the building's settings, read on the same request. Nothing of the seat is cached: a membership ended, a device revoked or the setting turned off closes
the next request.

**One answer for "no".** When any condition is missing, every committee route answers the gate's uniform not-found - byte for byte the
answer of a route that does not exist (`test_every_committee_route_is_the_uniform_not_found_until_every_condition_holds`). The seat
is checked before the body is read, so a non-member learns nothing from a 422 either. What a stranger can still tell, by the gate's
design and stated plainly: a request without a session is refused with 401 before any route runs, and an oversized body with 413, the
same as on every gate route; the code is public, so the route names are not a secret.

**Outside the Origin rule, on purpose.** The committee routes are session routes: the session travels in the `X-Gate-Session` header,
the edge strips every `Cookie` header before the inner app, and no cookie reaches them. The gate's Origin rule guards the routes that
read or set the gate's cookie (row ORIGIN-HTTPS-ONLY-2730), so these routes are outside it by design: no ambient credential reaches them,
a page of another origin cannot set the header without a preflight, and the listener answers no CORS and no `OPTIONS`.

**What a member may do.**
* Inquiries: only those addressed to the committee in the member's own building; never one opened from the member's own unit or card
  (409 `own_item`, the item is shown without actions). The resident reads "the committee", never the member's name (the reply's author
  name is empty; the member is recorded by an internal reference only).
* Payments: only where the member's capacity and the building's `committee.payments` allow it and payments are on; only a row that is
  `reported`; never the member's own unit. Approving needs how it was paid and a reference, as on the computer; a card-like or
  account-like reference is refused (the operator's rule) and never stored.
* A message: the whole building only, never urgent, never on the board, the building's WhatsApp rule; within the building's daily cap
  (`committee.app_messages_per_day`, default 2, counted inside the send's own transaction); a second press (`confirm: true`); a cap
  reached writes one `committee.limited` row per building and day. The send needs a token that a preview of this member handed out and
  whose plan still matches the audience and the text of this moment: the token's nonce carries an HMAC under the gate's module key over
  the plan, the membership and its random part, so a made-up nonce or another member's token is refused (422), and the whole token is
  the message's one-time send key - each message needs a preview of its own, and the same token twice is the same message. A changed
  audience or text answers 409 `preview_changed` with a fresh preview (counts and a new token), which the page shows before the member
  presses again.

**Writes.** Every write carries a client request id and is stored once (a replay answers the same and says so); the same id with
another body is 409. A stale revision is 409 (`inquiry_moved`, `row_moved`). The gate's per-device write limiter (20 an hour) applies to
committee writes like any other. Every committee action writes the module's activity row (`inquiry.replied` / `inquiry.closed` with
`by: member`, `payment.approved` / `payment.reset` with `via: app`, `committee.message_sent`, `committee.device_asked`,
`committee.limited`); a payment decision also writes the installation audit row `tenants.payments.mark` (actor kind resident).

**No phone number, nothing offline.** No committee answer carries a stored phone number, a number key or another person's device
(`test_no_committee_answer_carries_a_phone_number`): every answer is built field by field and no number column is read. Free text is the
exception: an inquiry's subject and messages, a resident's name and a message the committee received are what a resident typed, and
may hold a number that resident chose to write.
The page part keeps nothing on the phone: no saved copy, no queued write (a decision sent late would act on stale state); the page's
store drops `committee` from what it saves and saves the committee tab as home, so a page opened offline has no committee tab.

**A photo of an inquiry (row TENANTS-COMMITTEE-PHOTOS-PHONE-2750).** A photo a resident attached to an inquiry to the committee is shown
in the member's conversation: a thumbnail beside its message, larger on a press. It is read only through the committee photo route of
that conversation (`GET /r/api/c/inquiries/{id}/photos/{photo_id}`; the gate selects the inquiry inside the seat's building and addressed
to the committee, then the photo through that inquiry - `test_a_photo_only_of_a_committee_inquiry_of_the_members_building`), only while
its message is on the screen, and never through the resident's own photo route. The page builds the address from the conversation's own
ids and only from ids of the gate's shape (`photoPath`). An `<img>` cannot carry the session header, so the gate client reads the bytes
(`image`: the same door as a read - a plain relative gate path, the session header, no cookie, `cache: no-store`, no redirect) and the
part draws them from an object URL it made itself (`blob:`, already in the listener's `img-src`); no address of an answer is ever an
image's source. The object URLs live in the page's memory only, and only while their conversation is on the screen (the photo shown
large is part of it): the committee tab revokes them as soon as it draws anything else - the list, another conversation, the seat's
not-found, the approval screens, the offline note; the page tells the tab when it stops drawing it - another tab, the tab taken away
after `me`, a screen that is not the app - and the photos go; a sign-out or a device the gate ended forgets everything of committee
mode, the photos first. A photo's answer that arrives for a conversation no longer on the screen is dropped before an object URL is
made. Nothing of a photo is saved on the phone. A photo's not-found asks for `me` again, as any committee not-found does: a closed
seat takes the tab away (and the photos with it), a withdrawn approval draws the approval screen (the photos go); while the seat is
open the conversation stays and the thumbnail offers to try again. Pinned by `frontend/tests/unit-resident-committee-photos-revoke-2750.spec.ts`
(the object URLs counted on each of these paths) and the committee evidence (the page's live object URLs after "back", another tab and a
seat closed through a photo's not-found).

**The picked building (row TENANTS-COMMITTEE-BUILDING-PICKER-2750).** A number may hold memberships in several buildings. `/api/me`
lists, in `committee.buildings`, every building where the phone has a place now (its id and name, and the state, capacity and powers
there); the page shows a picker for two or more and names the picked building on every committee request in the `X-Gate-Committee`
header. The edge reads the header into the request's own context, like the link header (it is never passed on as a header), and every
committee route reads the seat in that building only, on every request, under all the conditions above: only the session's cards of
that building count. A building without a live membership of the session's cards - another building of the same number, a made-up id, an
id of another shape, more than one value - is the same uniform not-found as every other "no" of committee mode
(`test_a_building_without_a_membership_is_the_uniform_not_found`); it never falls back to another building's seat. A membership that
ends or is suspended, or committee mode turned off for that building, drops the building from the list and closes its seat at the next
request, and the other building's seat stays (`test_a_membership_that_ends_drops_its_building_at_the_next_request`). Each building needs
its own approval of the phone; asking for one is that building's request. A request that names no building (an older page) is served as
before, by the first seat in the gate's order. The pick lives in the page's memory only. The write-once key of every committee write
(`gate_committee._once`: the phone's approval request, an answer or a decision of an inquiry, a payment decision, a message to the
building) names the seat's building, so a request id is never shared across buildings: the same id sent under another building is the
gate's `request_reused` - never the other building's stored answer, also after that membership ended, and never a request of the second
building skipped as a replay of the first (`test_a_replay_names_its_building_another_building_is_request_reused`,
`test_the_same_request_id_under_another_building_is_not_a_replay`). A write-once row stored before this rule (another key) answers
`request_reused` to a retry of the same request within its 24 hours, never a second write. The page says which building every screen
acts in: the page's header names the picked building, the picker shows every name whole (it wraps; four or more buildings are a list of
the full names to open, not a list box that cuts them), and the confirmation of a message to the whole building, an answer to an inquiry
and a payment decision name the building in full for a member of two or more buildings (two names may differ only at their end). A
picked building that leaves the gate's list takes its screens with it: the next drawing is the first building's home. The building's
internal id now reaches a member's phone, only for buildings where the phone has a place: it is not a capability (the gate compares it
with the session's own cards only) and the page keeps it in memory only. `/api/me` reads the place once per building of the cards; the
cost is bounded by the cards of one number.

**The page part.** Committee mode is a separate script loaded by a dynamic import only when a member opens the committee tab; a
resident's phone never downloads it. It is static, public code with no data, served from the same assets path under the same name rule
and the same CSP (its few style rules are a constructed sheet, not an inline style). The main bundle keeps its ceiling; the part has its
own (12 KiB gzip for one part, 16 KiB for all committee parts), checked by `frontend/tests/unit-resident-2690.spec.ts` on the build.

**Residual risks.** (1) A member's phone that is lost stays a committee phone until the management revokes its approval or the
resident's devices are ended; the approval step is the control. (2) A member reads the names and unit labels of the residents who wrote
to the committee, as the committee does on the computer (never a stored phone number; free text as typed). (3) The day's message cap
counts the building, not the member: two members share it. (4) A message from a committee phone is sent to the whole building signed by
the committee, and a link in it is kept as written (control and format characters are removed): the cap, the activity row and the
management's withdraw are the controls (owner question open; the recommendation keeps links). (5) The payments power is the
membership's capacity at that moment: a capacity changed on the operator's screen is honoured by the next request of an already approved
phone, so a change of capacity is guarded where the operator makes it (row TENANTS-COMMITTEE-STEPUP-2740).
