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
* **On the screen** the person goes at once, before the gate is asked anything more: by a sign-out, when the gate says the device was
  ended, and when `me` names another device (another tab of the browser signed another person in). The page starts a new generation, no
  section keeps what it held, the number typed at the sign-in is cleared, and the next person's page is drawn anew, never patched over
  the previous one's (RELEASE-2760-TRAIN, `frontend/tests/unit-resident-person-change-2760.spec.ts`).
* **One request, one person** (RESIDENT-SAME-PERSON-2780, `frontend/tests/unit-resident-same-person-2780.spec.ts`). Every request of
  the page names the device it is made for and goes only with a session of that device, the repeat after a renewed session too; when
  the session is another device's by now, nothing is sent and the page says that there was a new sign-in. An answer reaches only the
  person it was asked for. What the page keeps in the browser names its device, and is read, changed and sent only for that device. A
  new request, or a new section that keeps something of a person, must follow both rules: the spec's last part fails until it does.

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
| T1 | **Enumeration of residents or phone numbers**: an outsider tries numbers to learn who lives in a building | `pair/start` answers the **same body, status and timing** for a number on a card and for any other number; the WhatsApp send happens after the answer, off the request; the dispatcher's own work after the answer (the repeated-hold rows, TENANTS-GATE-PAIR-HOLD-ALERT-2750) is one write connection with the same statements for every number - a number on a card in any building and a number on no card - and writes only when a number on a card enters the hold; an unknown number gets a decoy attempt that behaves like a real one in `pair/verify`; rate limits count known and unknown numbers alike; no route lists or searches cards; the download page and the first screen show the building's public name only | someone who controls a number can test **that** number (they receive a code or not) - this is inherent |
| T2 | **Guessing the code** | 6 digits from a cryptographic source; 5 minutes; single use; **5 wrong tries end the attempt for good**; at most 1 code a minute, 3 an hour, 6 a day per number; three dead attempts in a day pause pairing for that number for 24 hours; constant-time compare; the count is written in the same transaction as the compare | at the caps: about 30 guesses a day per number, a chance of 3 in 100,000 a day, visible to the management as failed pairings |
| T3 | **Using a code that was seen elsewhere** (a glance at a notification, a forwarded message) | the code works only together with the **attempt value** that `pair/start` handed to the device that asked; another device with only the code cannot use it | a person who is talked into reading the code to a caller who started the attempt (T4) |
| T4 | **Social engineering of the code**: an attacker types a resident's number and asks the resident for the code | the message text says the code is for signing in to the building's app on the reader's own phone and that nobody will ever ask for it; a completed pairing is shown at once to the card's other paired phones and on the card in the management's screen; optional setting "a new phone needs the management's approval when the card already has one"; the management ends the pairing in one press | cannot be removed in a code-by-message design; kept visible and reversible |
| T5 | **Number moved to another person** (a recycled or transferred number) | a code goes only to a number that is on a live card; removing the card or changing its number ends its pairings; `lives_until` and the purge take a resident who left off the list; idle pairings are ended after 180 days; a quarterly reminder asks the management to go over the cards; every new pairing is visible (T4) | until the management updates the card, the new holder of the number can pair as the old resident. With phase 1B this reaches door data, so 1B must add its own control (section 12) |
| T6 | **Stolen or lost phone** | the device credential sits in hardware-backed storage; the app lock (the phone's biometric or screen lock) can be required by the site; the resident can end their other devices from any of their devices; the management ends any device at once; the session is 15 minutes | an unlocked stolen phone works until someone presses revoke |
| T7 | **Copy of the device credential** (malware, a backup of app data, a rooted phone) | the credential **rotates on every exchange** and each value works once; using an old value ends the device and is logged; on Android each exchange is also **signed by a key that cannot leave the phone's secure hardware**; app data is excluded from phone backups and transfers | a compromised phone is a compromised resident, bounded to that resident's own data |
| T8 | **Replay** of a captured request | transport encryption end to end to the site's address; session values are random 256-bit and short-lived; every write carries a `client_request_id` and is stored once; a pairing code and a credential value are single-use; the signed exchange carries a timestamp accepted for two minutes | - |
| T9 | **A resident reaches operator routes** | separate listener and route table: operator routes do not exist on the gate; the operator application has **no** code that accepts a device credential or a gate session; different cookie name and path; gate handlers cannot import operator routers; the Android app opens one origin and path only | a flaw in the shared listener edge would affect both public families - hence the shared review checklist |
| T10 | **A resident reads another resident's data** | no gate route decides "whose data" from a client-supplied id: the session resolves the cards, and an id only selects among them; unknown and foreign ids give the same "not found"; payment rows show the apartment's state, never which co-resident reported, and only from the card's move-in month (section 11: a new or moved card never sees the previous occupant's months); no route returns another person's name or number | co-residents of one apartment see that apartment's demands from each one's move-in month, by design; a "lives from" date the management sets earlier by hand opens those months |
| T11 | **Committee abuse** | committee users are ordinary users with a building scope; what they see beyond that is a setting the management turns off in one press; they never see another building; reveals, exports and sends are logged with the actor; the log cannot be edited | a committee member who may see phone numbers (owner decision, default on) can copy them |
| T12 | **Insider at the management company** | masked numbers with logged "show"; file exports logged; the activity log is append-only and mirrored to the installation audit log; step-up confirmation is available for the sensitive actions when the administrator switched it on | a manager is trusted with the list they maintain |
| T13 | **Flooding**: burning the WhatsApp budget or the site by pairing requests | rate limits per client network, per number, per building link and for the whole installation, all before any database read; pairing codes have their own small allowance on the number; a code that cannot leave in two minutes is dropped; the listener's connection and in-flight budgets | a determined flood can delay pairing for real residents; it cannot starve tickets and notifications of the number |
| T14 | **Locking a resident out** by failing their pairing on purpose | the 24-hour pause affects new pairings only; existing paired phones keep working; the management sees the pause (and a per-number cap that lasts) on the resident card, with its end time, and lifts it there with one confirmed, logged action (TENANTS-GATE-PAIR-RESUME-2730); a live one-time join code that the system administrator handed over lets the number's next attempt through the hold (section 6); a card held again and again - by default three times in 24 hours without a resume, a new number or a removed number after the latest - is an orange line of the system health (the system administrator's) naming the building and the unit, never the number, and nothing is sent to the resident (TENANTS-GATE-PAIR-HOLD-ALERT-2750) | a nuisance, visible and reversible |
| T15 | **A leaked building link** - since TENANTS-LOBBY-QR-2750 also a link made public **on purpose**, as the QR code of a lobby poster (5.5) | the link grants nothing; it can be replaced at once (old value dead); it travels in the address fragment and then in a request header, never in a path or query, so it is not in a server or proxy log | the building's public name is visible to whoever has the link; with a poster in the lobby that is everybody who walks in, and a replacement means new paper at every entrance |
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

**The first day of a card** (RESIDENT-FIRST-DAY-2800). A card with a first day (`lives_from`) that has not come, by the site's calendar
and the gate's clock, reaches nothing: `gate_devices.cards_of_number` leaves it out for the start of a pairing, for the check of a code
and for every request with a session, and `gate_card_units.units_of_cards` leaves out an extra unit in the same way. A card without a
first day, or whose day has come, is as it was. To the start of a pairing such a number is a number that nobody has: the same answer and
the same reads (T1), and no message is sent. The phone of a number that has only cards that wait is not ended: its exchange answers 403
`not_yet` with `first_day`, only to whoever holds the valid credential and without using it up, and the phone opens by itself on that
day. No join code is made before the day (409 `tenants_join_code_early`). The management sees these cards and phones as before, and can
end them. What does not wait for the day: messages of the building to its residents, the link to the app, and the copy of the person's
own data, which names an extra unit that waits.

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

### 5.5 The lobby poster (TENANTS-LOBBY-QR-2750)

A printable A4 poster per building - a PDF, and a print view of the management screen - with the building's join QR code, so residents
join without a message. It changes nothing in the gate; what it adds is that the building link is meant to hang in the lobby.

* **What the QR carries.** The building's page address, `https://<site>/<gate prefix>/d#<link>` - the same public link the management
  already shows, copies, sends and printed before (`link_send.page_url`), byte for byte the same code as the link dialog's. No card, unit,
  number, one-time join code (section 6) or key. The link is never printed in words and never in the PDF's properties (title, subject,
  keywords, author, creator, producer): the document title is the poster code. The site's host is printed in words under the code
  (row LINK's review L7: a resident can compare it with the address the code opens; a sticker over the code would lead elsewhere).
* **The poster code.** Six capital letters printed in the poster's foot and shown on the link screen, derived from a hash of the stored
  link hash and key id (`link_send.link_ref`) - it cannot be turned back into the link. A new link (a replacement or a new module key)
  gives a new code.
* **Who makes it.** `GET /tenants/buildings/{id}/link/poster` (the print view's model) and `GET .../link/poster.pdf`: `tenants.manage` on
  that building, the link view's own check - a committee member gets the audited 403, a building the caller cannot see the uniform 404,
  the module off 404; 409 without a public https address.
* **The PDF.** Rendered in the isolated render child of the report PDFs (`bill_pdf.run_report_child`: scrubbed environment, no network,
  own process group, timeout, memory / page / size caps), fpdf2 only, the bundled fonts; no database connection is held while it renders.
  One render at a time; a request that finds the renderer busy answers `pdf_busy` after at most one second (it does not hold a worker
  thread waiting). Each manager has a window of PDFs (section 7); past it, 429 `rate_limited` before anything is rendered or recorded.
  The answer is `attachment`, `private, no-store`, an ASCII file name with the poster code only (never the building's name).
* **What is logged.** One activity row `link.poster` per poster made: the poster code and `pdf` / `print`, the acting user - never the
  link (section 10). Not audited: the link screen itself shows the same link to the same managers without a row. A refused or failed
  render writes nothing. The "posters replaced" mark (below) is audited.
* **After a replacement.** The old link answers the uniform 404 on the gate at once (5.3, T15), so every poster made before opens
  nothing. The link view carries `poster.stale` and the link screen warns that the posters with an earlier code open nothing; the
  replace confirmation names posters.
* **The warning stays until the posters are marked replaced** (TENANTS-LOBBY-POSTER-WARNING-2750; review L1-3, owner answer 2a). A new
  poster does not clear it - opening the print view records a poster even when nothing is printed, and the old sheets may still hang.
  `stale` is true while a poster made since the building's last mark (since ever, without one) carries another code than the live one,
  or the last mark itself was for another code (the link was replaced, or the module key changed, after it). The mark is
  `POST /tenants/buildings/{id}/link/posters-replaced` with the poster code the screen shows: the building's managers only (`tenants.manage`
  on that building, as the poster; a committee member gets the audited 403, a building the caller cannot see the uniform 404, the
  module off 404); a code that is not the live one - the link was replaced again since the screen was read - is 409
  `tenants_poster_code_changed` and nothing is written; without a warning nothing is written. One activity row `link.posters_replaced`
  with the poster code only (never the link), audited (`tenants.link.posters_replaced`): it ends a warning for every manager of the
  building, so who ended it is on record. The screen asks first ("mark only once a poster with this code hangs at every entrance"). A
  mark needs no poster made here with the live code (security review P-3, owner answer 1a): the paper may have been printed from a copy
  of the PDF or elsewhere, so the mark is the manager's statement that every entrance carries the live code, and the audit row is what
  holds it to account. After a successful mark the focus moves to the print key (the mark key is gone with the warning); a 409 makes
  the dialog read the link again, so it shows the new live code beside the reason. No migration: the mark lives in the activity log
  beside `link.poster`. Known limits: the server cannot know the paper was really
  replaced - the mark is the manager's statement; the state reads the activity log, so after the log's retention removes the rows there
  is no warning (a missing mark with no `link.poster` row left reads as "nothing printed"); and sheets printed before 2.75 (the old
  "printable sheet") wrote no row, so a replacement after the upgrade and before the first poster shows none.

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

**A join code through the hold** (TENANTS-GATE-PAIR-RESUME-2730). For a number that refused WhatsApp the only way in is the one-time
join code that the system administrator hands over in person (TENANTS-ANSWERS-A-2690). While that number's pairing is held - its pause
or a cap - a live join code lets the number's next attempt through: the attempt holds a random code hash and nothing is sent, so only
the join code completes it. The join code keeps its 30 minutes and its single use. Its tries through the hold are bounded: an attempt
goes through only while the attempts that went through since the code was made spent fewer than five tries, and each such attempt ends
the previous one, so fewer than ten guesses reach one code. An attempt without a live join code stays held exactly as before. The start
performs the same reads and writes for every number, with or without a code (T1). The attempt row marks such an attempt with its own
value of `card_found` (2), counted only for this bound. The administrator is told (GATE-JOIN-CODE-EDGES): while the resident card
shows the hold, the dialog that makes the code says until when, that the code gets past it, and that the resident starts over on the
page - an attempt begun while the number was held and before the code was made is a decoy and stays one; the answer that shows the
code says until when the number is held (`held_until`), and a card read before the hold began is read again so its hold row appears.
A refusal after the code matched (browser pairing off, the device limit) never spends the code, through the hold as on the usual path.
The administrator is also told when the code's tries are spent (GATE-JOIN-CODE-EXHAUSTED-HINT-2750; the review of GATE-JOIN-CODE-EDGES,
L2-2): a stranger who knows the number and holds the building's link can spend the tries through the hold with wrong codes, and from
then on the resident who types the right code is answered "wrong code". That public answer stays exactly as it is - the same as for a
decoy and for any wrong code (T1), so nothing tells the stranger that a code exists or that its tries are spent. On the management side
only, the card's devices view (`GET /tenants/cards/{id}/devices`, and the answers of approve and resume) carries a closed reason
`pairing.join_code`: `spent` while the number is held and the attempts through the hold since the live code was made spent their five
tries - the same statement the start reads (`gate_join_codes.passes`), and "held" is the start's own test (a cap or the pause, to its
very end; not the card's hold row, which hides a hold in its last two minutes - security review J-1), so the card says what the
resident meets - else null. It is null for every caller without `system.configure` (the join code's own permission); it is read with
the module key never created (no key file: null, and still no file - review J-2), and the read writes nothing. The card's join-code
row then says "the tries are used up, make a new code" beside its existing key. After a new code the card reads the devices view
again rather than clearing the reason itself (review J-3): a new code has its own tries, except that an attempt in the code's own
second counts against it, and then the server still says `spent`. The end of the hold clears it too (the usual attempt takes the code
again).

Consent: a pairing code is sent at the person's own request to the number the management wrote on their card. Whether that needs a
stored consent is a point for the legal review; the design does not depend on the answer (a setting can require the management to
record consent on the card before the first code).

## 7. Rate limits

All checked before any database read, by the listener's scoped limiter; all answer the same generic "slow down" body. The installation's and a
building link's windows (and a network's share of a link's) are only read before the database; they are counted once the link was found, so
an unknown link spends none of them (round-3 review G5; GATE-PUBLIC-HARDEN-2730 for the link reads). The settings and the gate check the join
windows for consistency (a network at most two thirds of a building's window, a building at most a fifth of the installation's), and the health
page tells when a building's or the installation's join window was full in the last day, and in how many buildings one network reached its share
(GATE-JOIN-LIMITS-2730).

| Limit | Start value |
|---|---|
| Unknown or dead building links, per client network | 20 a minute; installation-wide 300 a minute (the listener's existing values) |
| `pair/start`, per client network | 5 in 10 minutes, 20 a day (since TENANTS-ANSWERS-A-2690: the settings `gate.join_per_10min` / `gate.join_per_day`, default 20 and 100); an IPv6 client counts by its /48, as the shared reading pool does (GATE-JOIN-LIMITS-2730; a /56 since GATE-PUBLIC-HARDEN-2730) |
| `pair/start`, per building link | 60 an hour; one client network takes at most two thirds of it, 40 an hour at the default settings, besides its own ten-minute limit (GATE-JOIN-LIMITS-2730; a third since GATE-PUBLIC-HARDEN-2730). Follows the per-network setting: three times its ten-minute value, at least 60 |
| `pair/start`, whole installation | 300 an hour; follows the building window: five times it, at least 300 (GATE-PUBLIC-HARDEN-2730) |
| `pair/start`, per number | 1 a minute, 3 an hour, 6 a day (section 6) |
| Page and every unmatched path, per client network | 120 a minute |
| Building-link read, per client network | 60 a minute; installation-wide 300 a minute |
| `pair/verify`, per client network | 10 a minute |
| Session exchange, per client network | 30 a minute |
| Requests with a session, per client network | 240 a minute |
| Request bodies, per client network | 60 a minute; slow or timed-out bodies 6 in ten minutes (the network's read deadline shortens, nothing is refused) |
| Session exchange, per device | 12 an hour |
| Writes (inquiry, reply, "I paid", consent), per device | 20 an hour; photos 10 an hour |
| Reads, per device | 120 a minute |
| Files of the resident's bills (section 16) | 10 a minute per number, on all its phones, 60 a minute for the installation; two drawn at the same moment, one for each number |
| Consumption by month (section 16) | 20 a minute per number, on all its phones, 60 a minute for the installation |
| App package download, per client network | 30 an hour (the value in `GateLimits.download_net`; each file address serves 3 fetches) |
| Decoy and real attempt rows kept | 24 hours; a hard cap on open rows, the oldest expired first |
| Lobby poster PDF (operator side, 5.5), per manager | 6 a minute, the same per-user window as the reveals and exports (`NumberSearches`); one render at a time installation-wide, a busy renderer answers `pdf_busy` at once (TENANTS-LOBBY-QR-2750) |

The client network is taken as the listener already takes it (the configured header from a trusted peer only). Every window counted per client network counts an IPv4 client by its /24 and an IPv6 client by a prefix, so one host with a /48 cannot make 65,536 series in a window and fill the limiter's table: **joining (`pair/start`, per network) by the /48** (one carrier = one network, owner answer Q5), **every other per-network window by the /56** (a household's usual assignment; neighbours of one provider share a /48, so a /48 would put them in one window - review M3-1 of GATE-WINDOWS-V6-48-2750). The other per-network windows are the page and unmatched paths, the building-link read, unknown links, `pair/verify`, the session exchange, session requests, bodies, slow bodies and the app package download. Known limit (L3-1): an IPv6 address that embeds an IPv4 one (6to4 `2002::/16`, Teredo `2001:0::/32`) is not folded to the embedded IPv4 /24, so such a client is counted by its own /48 or /56; both are rare, and the key only bounds the table.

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
| The number's new pairings entered the hold - the pause or a cap that lasts (after the answer, once per hold however it grows) | `pair.held` with `kind` (`pause` / `cap`), `since` and `until` (the system as the actor) | A |
| Pairing completed; pending approval; approved; refused | `pair.completed` ... | A |
| Device released by the limit; ended by reuse; idle; number changed; card removed | `device.revoked` with the reason | A |
| Device ended by the management or by the resident; sign-out | `device.revoked` / `device.signed_out` with the actor | A |
| Building link replaced | `link.replaced` | A |
| A lobby poster made (PDF, or the print view opened) - 5.5 | `link.poster` with the poster code and `pdf` / `print` (never the link) | |
| The lobby posters marked replaced by a manager (only while the warning is up) - 5.5 | `link.posters_replaced` with the live poster code (never the link) | A |
| Gate or module switched on or off; a gate setting changed | settings audit "from -> to" | A |
| Phone number shown; hidden value shown; file or log exported | `reveal.*`, `file.exported` | A |
| Consent given or withdrawn, and through which way | `consent.changed` | |
| Privacy request asked, made ready, declined, withdrawn (number changed, card purged), copy handed over, erased (also by the retention pass at the purge, the pass as the actor - section 11) | `privacy.*` | A |
| A former resident's request recorded by the management (section 11) | `privacy.requested` as below, with `former: true` | A |
| Privacy request recorded by the management on the resident's behalf (section 11): who (the acting user), for whom (the card), when, and the manager's word | `privacy.requested` with `via: management`, `on_behalf: true`, `attested: true`, `channel` (`in_person` / `phone` / `written`) | A |
| How the resident was told of it (section 11) | `privacy.notice` with `kind` and `notice` (`page`, `whatsapp_queued`, `whatsapp_limited`, `page_` + either, `none`, `off`); the WhatsApp outcome as a second row with `outcome` (the system as the actor) | A |
| An attempt to carry out an erasure before its wait ended (section 11) | `privacy.erase_held` with `kind` and `hold_until` (the refused principal as the actor); once a day per person and request | A |
| A record on the resident's behalf refused by a limit, or a request refused to the manager who recorded it (section 11) | `privacy.refused` with `kind` and `why` (`behalf_limit`, `resident_cancelled`, `second_manager` - then also `request`, and `hold_until` while the wait runs); once a day per person, card and refusal | A |
| The resident said they did not ask for it (section 11) | `privacy.withdrawn` with `kind` and `why: not_requested` (the resident's device as the actor) | A |
| A copy handed over with the full number in it | `reveal.phone` (beside `privacy.export`) | A |
| A restore: phones ended, residents erased, purged or removed again; requests given the legacy wait (`held`) or withdrawn again (`withdrawn`) | audit `tenants.restore.after` with the counts; a card removed again also writes `card.removed` with `why: restore` (the restore as the actor) | A |
| An open inquiry of a purged card closed (section 11) | `inquiry.closed` with `why: resident_left` (the system as the actor) | |
| A resident opened a bill, or its file (section 16) | `bill.opened` / `bill.file` with the kind and the bill's id; once a day per person and bill | A |
| A resident reported a bill paid; the management declined the report (section 16) | `bill.reported` with the means when given / `bill.report_declined` | A |
| Rate limit closed a network or the surface | one row per window and kind | A |

Decoy attempts (unknown numbers) write no activity row - there is no card to write about - and are counted only in the rate-limit row.

## 11. Retention, export and erasure

* Pairing attempts: 24 hours. Ended devices: the row is kept 30 days for the card's history, then deleted; its activity rows follow
  the activity retention.
* A person's request for **a copy** (from the app or through the management): built from an allow-list of columns per table - their
  cards, their messages and read marks, their inquiries with photos, their apartment's payment rows **from their move-in month**
  without the treasurer's means, reference or decision, their own payment reports, their devices in words, their consent history,
  and the activity rows where they are the subject (without the acting user's name). Never another person's data, never a hash, key
  or credential.
* **The move-in month is one rule** (`gate_payments.first_period`) for the residents' payments tab, "I paid", the copy, the
  management's resident file and the audience of a payment reminder: the month of the card's "lives from" date; a card without one
  starts at the site's month it was created, an extra unit at the month it was added (2.73, TENANTS-PAY-NO-DATE-START-2730 - before
  it the tab showed such a card every period of the apartment). A card **moved** to another unit - by hand, or with its unit by a
  merge or a removal with a target - gets the day of the move as its "lives from" when that day is later; an extra unit that follows
  its unit gets the same (2.73, TENANTS-MOVE-START-DATE-2730). So the rows of the people who lived in a unit before never reach the
  next one there. The management may set an earlier date by hand, on purpose (the card editor says from which month the resident
  sees payments).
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
  same answer as a card that does not exist; a former resident - a removed card, or one of a deleted apartment, floor or building -
  only a manager of the card's building, anyone else the uniform 404: see "A former resident" below). The body is the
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
* **The watch week after a number change** (2.73, TENANTS-PRIVACY-PHONE-SWAP-2730; the review's recommendations, fixed in code -
  `WATCH_DAYS` in `services/tenants/gate_number_watch.py`, not a setting). A person with `tenants.manage` decides which number a card
  holds, and the app's session is the number; without this rule a request from the app needed one manager and no wait, so whoever wrote
  a number on a card could ask in the app for that card's copy or erasure and carry it out at once. Now:
  * When the management writes a **new** number on an existing card (a change, or a number added to a card without one), the card
    records when and by whom (`phone_changed_at`, `phone_changed_by`; the same number again, a removed number, a new card do not). A
    copy or erasure request recorded for the card in the **7 days** that follow - from the app or on the resident's behalf - waits until
    the week ends (`hold_until`; 409 `tenants_privacy_on_hold` with `why: number_changed` before it, a copy included, logged as
    `privacy.erase_held` / `privacy.copy_held`), and **the person who wrote the number does not carry it out** (409
    `tenants_privacy_second_manager` with `why: number_changed`, logged as `privacy.refused`); another manager or the system
    administrator does. Like the recorder rule it fails closed: a caller or a writer without a user id is never "another manager". The
    management's list shows that the number was changed and when (`number_changed_at`, also after the week); the resident's page shows
    the day before which the request is not handled, never who changed the number. The resident's copy carries the change's date
    (`phone_changed_at`) and never who made it.
  * **The previous number is told** when it agreed to WhatsApp on this card: one fixed message (no name, no building, no link: "the
    number on your card was updated; if you did not ask for it, contact the management"), after the change committed, at most one per
    card in 24 hours (`whatsapp_limited`), logged as `privacy.notice` with `kind: number` and the transport's outcome, never the number.
    The digits are held in the process's memory for the send only. Just before the send the module checks that the card still holds
    another number (an undone change sends nothing: `withdrawn`) and that no live card of the previous number opted out. Review fixes
    of 19.12: a **removed** number is told the same way (a removal, then a new number in a second edit, no longer keeps the previous
    number from being told); a change that tells nobody is logged too (`notice: none`); a notice that could not be queued is logged
    (`outcome: not_queued`) and does not count against the day's limit; this is a security notice, so a consent that the management or
    the import switched off in the 7 days before the change still counts for it (the resident's own "no" always holds); and the
    management's list shows, for a request inside the week, whether the previous number was told (`number_notice`: sent, pending, not
    sent - the notices of the week before the change count, so a removal's notice is seen).
  * **The new number's phone does not see the card's earlier history** during the week: an inquiry opened before the change (to the
    committee or to the management), a message sent to the card before it (review fix 2 of 19.12: title, body, read marks) and a privacy
    request asked before it or withdrawn by it (kind, dates, a decline's reason) are not listed, not counted (the home screen, the limits of new
    inquiries) and their ids answer like unknown ones (an inquiry's conversation, reply and photo; a message's paging cursor and
    "read") - the rule is applied in the reading itself (`gate_number_watch.hidden_sql`), so a hidden row never takes a place in a list.
    **The change's own second** (TENANTS-NUMBER-CHANGE-CLOCK-2750): the times are whole seconds, so the change and the holder's own
    rows the rule compares - privacy requests, inquiries, payment reports - also carry an order stamp (microseconds, taken inside the
    write lock; inside the process each one is above every stamp before it, also when the clock is stepped back). Inside the change's
    second the stamps decide; a row or a change without one (written before the stamps, a change filled from the log, or a stamp that
    is not an integer) counts as before the change there - hidden, and left out of a limited copy (a new number's phone cannot pair in
    that second). So do the rows that carry no stamp at all - messages, link sends, the card's marketing answer and link send - in that
    second (the activity rows and the consent answers keep "strictly after the change"). Every other second is decided by the whole
    seconds, and no older row is given a stamp. **A clock stepped back** (the review of 20.12): the stamps order one second only, so a
    change is never dated before a row the card already has - its time is the newest of now and those rows' times (requests,
    inquiries, payment reports, messages, link sends, activity, the card's own dates), its stamp above theirs. Such a change can be
    dated ahead of the clock (by the size of the step); its watch week runs from the change all the same, and a request written after
    it by the stamps is inside the week (it waits, and the manager who wrote the number may not carry it out). Residual: while the
    clock has not caught up, the new number's own rows are dated before the change and are hidden from its phone for the week (fails
    closed); the watch's other times (`until`, the hold) follow the change's date.
    Until another manager than the one who wrote the number confirms on the card that it is the same person
    (`POST /tenants/cards/{card_id}/same-person` {revision}, `tenants.manage` on the card's building; the writer gets 409
    `tenants_same_person_changer`; no running week or a second confirmation 409 `tenants_same_person_none`; logged and audited as
    `privacy.same_person`). The confirmation does not shorten the requests' wait. After the week the history is the card's again. The same
    word may be said after the week and taken back for the bills (section 16; `privacy.same_person_undone`); it is one word for both.
  * **The copy after a number change** (TENANTS-NUMBER-CHANGE-HISTORY-2730): a copy asked inside the week (from the app or on the
    resident's behalf) and not confirmed as the same person holds only what was recorded on the card since the change - in the app and
    in the management's hand-over alike. The card itself stays (the app shows its name and apartment to the new number anyway) without
    the earlier marketing answer and link sends; the apartment's payment rows, the extra units and the number's own phones stay; every
    other section keeps only its rows dated since the change, and the rows the change itself wrote (the reset of the consent, the
    withdrawal of the earlier requests) are left out. The copy names the time (`limited_from`), the resident's page says what is left
    out, the management's list says it before the copy is prepared (`copy_from`), and the hand-over's log row says `limited`. The limit
    is decided by when the request was asked: such a copy waits for the end of the week anyway, and a copy asked after the week is the
    whole copy (like the inquiry list then).
  * Storage: migration 0255 adds `phone_changed_at`, `phone_changed_by`, `same_person_at`, `same_person_by` to `tenant_cards` (times and
    staff ids; an erasure clears them). The row's branch numbered it 0254; the 2.73 train gave it 0255. The card form says beside the
    number that a change opens the week. **A change from before the columns** (2.73, TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730, review
    19.12 finding 7): a number changed shortly before the upgrade, or a card an archive from before 0255 brings back, has empty
    columns; every start and every restore fill them from the activity log - the newest `card.updated` row of the last 7 days that
    wrote the number the card holds now (its last two digits, as the log keeps them) sets when and who. A watch already set is never
    moved; a removed number or a number the change did not write (an archive from before the change) opens nothing. No migration;
    the restore's audit row counts them (`watched`). Such a change has no order stamp. The order stamps of the change's own second
    (TENANTS-NUMBER-CHANGE-CLOCK-2750, migration 0259, the 2.75 train's number for the branch's provisional 0271): `tenant_cards.phone_changed_us`,
    `tenant_privacy_requests.created_us`, `tenant_inquiries.created_us`, `tenant_payment_reports.reported_us` - numbers, never in a
    copy, empty for the rows written before them.
* **A request's log rows follow the card** (2.73, TENANTS-PRIVACY-LOG-BUILDING-2730): every activity row about a privacy request (made
  ready, declined, withdrawn, held, refused, the notice's outcome) is written under the card's building **now**, the building whose
  managers see and handle the request - not the building where it was asked, for a card that moved since.
* **The management's hand-over** of a ready copy needs `tenants.file.export`, the step-up hook, and carries a part only when the
  caller may see it on the card's building: the full number (`tenants.phones`, or the committee rule), the inquiries to the
  management (`tenants.inbox`) and to the committee (`tenants.inbox.committee`), the payments (`tenants.payments.view` / the
  committee rule), the messages with their read marks (`tenants.receipts`). A part left out is named in the file (`omitted`) and in
  the export's log row; a full number in the file also writes a `reveal.phone` row. Only inside the request's window, never for a
  purged card. The app reads its ready copy at most 5 times an hour.
* **Requests close with the card**: a new number on the card (it may now be the next tenant) withdraws its open and ready requests;
  the purge withdraws its copies (nothing is left to copy). **An open erasure survives the purge (2.73, review 18.12 M1, owner rule
  1a):** the resident asked in time, so the purge of a resident who left does not drop it. The resident's own request from the app
  that needs no second person (not asked inside the watch week of a number change) and has no wait running is carried out by the
  retention pass right after the purge - the same steps as the management's erasure (the inquiries with their conversation and photos,
  the delivery rows, the link sends), the request closed `done`, logged and audited with the pass as the actor. An erasure that needs a
  second person - recorded on the resident's behalf, or asked inside the watch week - is never carried out by the system: it stays open
  on the purged card, waits out its wait, and another manager carries out the erasure of what is left. While such a request is open the
  purged card keeps the time and the writer of its last number change (a time and a staff id, never the resident's data), so the
  writer is still refused; they go when the request is handled. Such an erasure open for more than 30 days (typically a site with a
  single manager) is an orange warning on the health screen, a count only (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730, finding 11).
  Closing a request checks that its row changed: when another writer moved it meanwhile the erasure beside it is rolled back (the
  pass counts it failed and tries again; a manager gets 409 `tenants_privacy_moved`), never counted done while the request stays
  open (finding 10). **An open inquiry of a purged card** is closed as "resident left" at
  the purge (`closed_by` system, `inquiry.closed` with `why: resident_left`; the pass also closes those of cards purged by an earlier
  version) and then follows the inquiries' clock - an open inquiry has no clock, so before this it was kept for ever.
* **A former resident (2.73, review 18.12 M2 and L3, owner rule 2a).** The app ends with the card (its phones end at the removal), so
  the management records a copy or erasure request for a former resident on their behalf - a removed card, or one of a deleted
  apartment, floor or building - on the same route, with the manager's word and the channel, and the same limits. Only a holder of
  `tenants.manage` on the card's building records it (a viewer, a committee member or a manager of another building: the uniform 404 -
  former residents are the management's). Another manager carries it out, as for any request recorded in the management. There is no
  wait and no notice (`notice: none`): the wait protects a resident who can cancel on their page, and a former resident has none; the
  watch week of a number change still applies. **A card that left within the wait** (TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730, review
  19.12 finding 4): one manager could remove a live card and record at once, and both of the resident's protections were gone. A
  card removed - or of an apartment, floor or building deleted - less than the wait ago (the setting, 7 days by default) and not
  purged keeps them: an erasure waits until the wait counted from the removal (or the deletion, the earliest) ends, and the resident
  is told as for a live card where there is a way - the page went with the card, so a WhatsApp notice to the number still on the
  card when the card agreed to WhatsApp and no live card of that number said no (`wa.send_left`, checked again just before the
  send; the text says to contact the management, there is no page to cancel on); a copy does not wait but is told the same way. A
  card that left longer ago is as above; with the wait set to 0 no removal counts as recent. The opt-out word reaches live cards
  only: a former resident who says it after leaving is still told through the removed card unless a live card of the number said
  no (residual, accepted). Until the purge both kinds can be recorded (a ready copy is handed over by the management
  - the former resident has no app); after the purge only an erasure of what is left (a copy answers 409
  `tenants_privacy_card_purged`, nothing to copy). The activity row says `former: true`. A request recorded on the resident's behalf
  whose card is removed during its wait keeps its wait and is held for another manager - the purge never carries it out; the
  resident's "I did not ask for this" ends with the phone, which is why the second manager stays.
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
  deleted apartment, floor, building or site counts as removed at that deletion. Right after the purges, the pass carries out the
  open erasures still owed on purged cards (`erased_owed`, above) and closes the open inquiries of purged cards (`inquiries_left`).
  A period is never shorter than the system
  administrator's floor, also when a broken stored set reads as the defaults.
* Backups: section 5.9 of the change request; pairings are never in an archive. A restore ends every phone pairing and **erases again**
  whoever the log (merged, never replaced) says was erased or purged after the archive was made; the restore's answer (`tenants`) and
  one audit row carry the counts (phones ended, erased, purged, failed). A card whose re-erasure failed is not left behind: every
  hourly retention pass runs the same reconciliation - a card the log says was erased or purged that still holds data is erased again
  (`erased_again`, `purged_again`; a failure counted in `failed`) - so it is tried again by itself. **A resident who only left after
  the archive (2.73, review 18.12 M4)**: a `replace` restore brought their card back live (a `merge` restore keeps the removal). The
  restore now also removes again every live card the log says was removed, at the time of its first `card.removed` row - so the phones
  stay ended, the number gets no code, and the purge clock runs from the real removal - and counts it (`removed` in the answer and the
  audit row; `removed_again` in the hourly pass, which runs the same reconciliation). Nothing in the module puts a removed card back,
  so a live card with a removal row in the log is only ever a restore's. A card created after the archive (the next tenant's) is not
  in a `replace` restore, like any other row written after it.

## 12. Notes for phase 1B (doors)

Door data raises the stakes of T4 and T5: a paired phone will show a door code. Phase 1B must decide, in its own review: whether the
door card needs a hardware-keyed device (Android app) and is absent in a plain browser; whether showing the code needs the phone's
lock; whether a **new** pairing must wait a period or an approval before door data appears; and that the code is fetched one at a
time with a log row and never travels with the file.

## 13. How each threat maps to a test

Planned tests; none exists yet. Names are the functions of `tests/test_tenants_gate_attacks_2690.py` unless another file is given.

| Threat | Test |
|---|---|
| T1 | `test_start_same_answer_known_and_unknown` (bytes, status, headers); `test_start_same_database_work` (statement count for both paths); `test_the_work_after_the_answer_is_the_same_for_a_number_on_a_card_anywhere_and_a_number_on_no_card` (the dispatcher); `test_start_never_waits_for_send`; `test_verify_decoy_behaves_as_wrong_code`; `test_no_route_lists_cards`; `test_first_screen_shows_only_public_names` |
| T2 | `test_code_five_wrong_ends_attempt`; `test_parallel_guesses_get_no_extra_try`; `test_code_single_use`; `test_code_expires`; `test_send_caps_per_number_survive_restart`; `test_three_dead_attempts_pause_number`; `test_compare_is_constant_time_call` |
| T3 | `test_code_without_attempt_value_refused`; `test_code_of_one_attempt_refused_on_another` |
| T4 | `test_new_pairing_visible_to_other_devices_and_card`; `test_approval_mode_holds_new_device`; `test_code_text_has_no_link` |
| T5 | `test_number_change_ends_pairings`; `test_card_removed_ends_pairings`; `test_no_live_card_ends_device_at_exchange`; `test_idle_device_expires` |
| T6 | `test_management_revoke_ends_next_request`; `test_resident_ends_own_other_device`; `test_resident_cannot_end_foreign_device` |
| T7 | `test_credential_rotates_each_exchange`; `test_old_credential_reuse_ends_device`; `test_retry_grace_only_for_unused_child`; `test_android_exchange_needs_valid_signature`; Android JVM test of the credential store |
| T8 | `test_write_replayed_once`; `test_stale_signed_exchange_refused`; `test_session_expires` |
| T9 | `test_gate_values_rejected_by_operator_routes`; `test_operator_inventory_not_found_on_gate`; `test_gate_modules_import_allow_list`; the bundle-separation repository test; Android JVM test of the single-origin rule |
| T10 | `test_foreign_ids_not_found_everywhere` (messages, inquiries, charges, devices); `test_payment_row_hides_reporter`; `test_me_returns_only_own_cards`; `test_tenants_move_pay_dates_2730.py` (a moved card, a card without a date) |
| T11 | `tests/test_tenants_core_2690.py::test_committee_visibility_matrix`; `::test_building_scope_never_crosses` |
| T12 | `tests/test_tenants_core_2690.py::test_reveal_logs_before_answer`; `::test_activity_cannot_be_updated`; `tests/test_tenants_file_2690.py::test_export_logged` |
| T13 | `test_rate_gate_before_database`; `test_start_caps_network_link_installation`; `tests/test_tenants_wa_2690.py::test_codes_cannot_starve_other_uses`; `::test_undelivered_code_cancelled` |
| T14 | `test_pause_keeps_existing_devices`; `test_management_lifts_pause`; `tests/test_tenants_gate_pair_hold_alert_2750.py` (the repeated-hold warning) |
| T15 | `test_link_replaced_dead_at_once`; `test_link_never_in_path_or_query`; `test_unknown_link_uniform_not_found`; the lobby poster (5.5): `tests/test_tenants_lobby_poster_2750.py` - `::test_the_poster_carries_the_public_join_link_and_nothing_else`, `::test_the_drawn_poster_never_carries_the_link_in_words_or_metadata`, `::test_replacing_the_link_stops_the_old_posters_and_the_screen_says_so`, `::test_a_poster_in_another_building_does_not_touch_the_warning`, `::test_only_the_building_managers_make_a_poster`, `::test_the_pdf_route_has_a_per_manager_window`, `::test_the_real_poster_is_one_a4_page_with_both_languages` (fpdf2: the runner) |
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
   when name and number change together on a card with history ("remove this resident and add a new one"). Since 2.73 the new
   number's phone does not see the card's earlier inquiries, messages and privacy requests for 7 days unless another manager confirms
   it is the same person, and a copy it asks in that week holds only what came after the change (section 11, the watch week); after
   the week it sees them, and a copy asked then holds them.
9. **A restore outside the product** (an add-on snapshot, a copy of the database file, the local safety copy) brings pairings and
   erased residents back and never reaches the product's restore code; only the product's own restore ends the phones and erases
   again. Archives made before an erasure keep the person until they are rotated. **The product's own restore erases again only whom
   the log still names** - there is no separate list of erased people:
   * an archive **older than the activity log's period** (`retention.activity_months`, 24 months by default, 6 at the floor): the
     erasure's log row has expired, so an erased resident comes back in full (a purged former resident is caught by the next pass
     anyway, its removal date being old; an erased **live** resident is not); the same for a resident who only left (2.73): their
     removal is replayed from the log's `card.removed` row, so past the log's period they come back as a live resident;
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
12. **The watch week delays a number swap; it does not stop a patient one** (2.73, section 11). Whoever writes a number on a card
    can wait the 7 days and then carry out a request asked after the week alone, and a second person with `tenants.manage` can carry
    out one asked inside it. What the week adds is time and visibility: the previous number is told at once (when it agreed to
    WhatsApp, also when its number was only removed), the management's list marks the request and says whether the previous number was
    told, the resident's page shows the date, and every attempt is logged. A previous number that never agreed to WhatsApp is not told
    (no new channel was built). A pairing with the system administrator's one-time join code (a number that refused WhatsApp) does not
    change the number and opens no week: it is the administrator's tool, logged as `pair.join_code`. The week is measured from the management's last
    change (the residents' import never changes the number of an existing card: it matches cards by their number).
13. **A lobby poster makes the building link public on purpose** (TENANTS-LOBBY-QR-2750, 5.5). The link still grants nothing (a pairing
    needs a number on a card and the one-time code sent to it), but everyone who walks into the lobby has it, and a replacement only
    helps once the paper is replaced at every entrance. The link screen warns after a replacement until a manager of the building marks
    the posters replaced (TENANTS-LOBBY-POSTER-WARNING-2750, 5.5); a new poster alone does not end the warning. The mark is the
    manager's statement - the server cannot see the paper - and it is audited (`link.posters_replaced`), so who ended the warning, and
    when, is on record.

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
  What the token is not, so that nothing leans on it for more: it has **no age** (the re-check's question 1, answer (a): kept without
  one, recorded here) - a token is good until its plan changes, the module key changes or the membership is replaced, and the seat,
  the messages power, the day's cap and the plan are all read again at the send, so nothing stale reaches an audience that changed;
  its signature is **32 bits**, sized for a one-message key behind a seated session and the gate's write limiter, not for a
  credential (a wrong guess is one write of a seated phone and answers 422); and a **409 `preview_changed` hands out a valid token
  too**, by design (it carries the fresh preview the page shows). A refused token (422, field `token`) sends the page back to the
  text to preview again, as after `preview_changed`.
* Links in a message (the owner's answer, 2026-12-19): kept by default, as before; a building's `committee.app_links` (the
  management's, per building) off keeps them out. Then a web address in the title or the body - a scheme (`https://`, `ftp://`),
  `www.`, a bare domain name under any ending of 2 to 24 letters or a punycode ending (`example.dev`, `forms.gle/x`; an e-mail
  address's domain too, because a phone shows it as a link), ended by anything but a letter or a digit (a hyphen ends it, as on a
  phone), or an IPv4 address with or without a port or a path - is refused with 422 `links_not_allowed` (the fields named) at the
  preview, before the send, and at the send itself. The check reads the text the message would keep (control and format characters
  already removed), with the direction marks the cleaning keeps and the invisible marks a browser drops from an address (variation
  selectors, the grapheme joiner: categories Mn and Me) removed too - for the check only, the message keeps its text - NFKC-folded
  (full-width letters and dots, the ideographic full stop) and case-blind, and it comes before the day's cap: a refused message is not
  counted and writes no `committee.limited` row. A second press of a message already sent answers that message, also after the setting
  was turned off. A change of the setting is audited like every settings change (`tenants.settings`, who and from -> to); only a holder
  of `tenants.configure` on the building may make it.
  The price of "any ending" (the re-check's LK1, accepted): text that only looks like an address is refused too - a file name
  (`node.js`, `report.pdf`), a missing space after a full stop (`hello.World`, `8.am`), a four-part version number (`1.2.3.4`). The
  phone's notice tells the member to remove the address and try again; numbers with a dot (`9.30`, `3.5`, `v2.74.0`), short
  abbreviations (`e.g.`, `U.S`) and Hebrew around a dot go.
  The setting covers the message to the whole building only: the committee's answer to one resident's inquiry from the phone
  (`POST /api/c/inquiries/{id}/reply`) keeps its links, as an answer from the computer does - it reaches only the resident who wrote.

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

The committee's schedule values (`/api/c/items...`, `gate_committee_items.py`) follow the same rule since row
TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760; before it they walked every card of the number, so the list held the values of all its
buildings (each item was still checked against the member's seat in the item's own building). The four routes take the seat from the
same function (`gate_committee.open_seat`), so the powers are that seat's: a member of two buildings who may change schedules in one of
them only is the uniform not-found in the other (`test_a_member_of_two_buildings_changes_schedules_only_where_the_seat_may`). An item of
another building is the uniform not-found, the same bytes as an item that does not exist, and nothing is recorded; the seat is asked
before the body is read, and the write-once key names the building. The page sends the header on every request of that screen, starts it
again for another building, and drops an answer of the previous one that lands late.

**The page part.** Committee mode is a separate script loaded by a dynamic import only when a member opens the committee tab; a
resident's phone never downloads it. It is static, public code with no data, served from the same assets path under the same name rule
and the same CSP (its few style rules are a constructed sheet, not an inline style). The main bundle keeps its ceiling; the part has its
own (12 KiB gzip for one part, 16 KiB for all committee parts), checked by `frontend/tests/unit-resident-2690.spec.ts` on the build.

**Residual risks.** (1) A member's phone that is lost stays a committee phone until the management revokes its approval or the
resident's devices are ended; the approval step is the control. (2) A member reads the names and unit labels of the residents who wrote
to the committee, as the committee does on the computer (never a stored phone number; free text as typed). (3) The day's message cap
counts the building, not the member: two members share it. (4) A message from a committee phone is sent to the whole building signed by
the committee. By default a link in it is kept as written (control and format characters are removed), as the owner decided: the
cap, the activity row and the management's withdraw are the controls. A building that does not want links from a phone has
`committee.app_links` turned off by its management, and the server then refuses a web address at the preview and at the send.
What still goes with the setting off, as text a phone may show as a link: a domain whose last label is in another script, Hebrew
included (`אתר.com`, `пример.рф`; the re-check's LK5 - a label must be ASCII letters and digits, so Hebrew around a dot is never
refused); `tel:` and `sms:` forms and plain phone numbers (a phone links them, and they are not web addresses); a host name without a
dot (`localhost:8080`); an address spelled out in words or defanged (`example dot com`, `example[.]com`); an address cut by a line
break or by a character that is neither format nor mark (a Hangul filler, a braille blank - a browser does not fold these away
either). The pattern's repeats are bounded: the search stays linear in the text (the worst 850-character body measured: a few
milliseconds). (5) The payments power is the
membership's capacity at that moment: a capacity changed on the operator's screen is honoured by the next request of an already approved
phone, so a change of capacity is guarded where the operator makes it (row TENANTS-COMMITTEE-STEPUP-2740).

## 16. The resident's bills (row RESIDENT-BILLS-2790)

Electricity and water bills reach the gate through one module, `gate_bills.py`, and one question, `stays`: which billing customers may this
session see, and on which days. It is answered from the database on every request and nothing of it is kept.

* **Off by default**, for the whole installation, by the system administrator; both this switch and the customer card's must be on.
* **The person**: a live card of this session's number that is marked "receives bills" at the customer. Setting the mark asks for the bills
  permission, as it opens the customer's bills to that person. The mark belongs to the number it was given for: a new number on the card ends
  it, in the transaction of the change, whoever made the change and also while the gate is off.
* **The days**: only those on which the person belonged to the customer, whatever the mark still says: the card is of a place the customer held
  (its home unit or an extra unit), from the later of the customer's entry and the person's own, to the earliest of the two exits and the mark's
  own last day (`bills_until`, written when the customer is replaced). A bill is seen only when its whole period is inside; a place without an
  entry date opens nothing. The days until a new number was written on the card stay closed until the same person is confirmed, at any time:
  unlike the other history of the card (section 11) they do not open when the watch week ends, unless the system administrator set
  `bills.new_number` to `after_week`. After the week it is confirmed, and at any time taken back, on
  `/resident-bills/new-number/{card_id}` by whoever manages the residents of the building and keeps every kind of bills; never confirmed by
  who wrote the number, nor when that is not known. Taken back, the days stay closed under both settings. It is said of one number: the next
  one and an erasure begin again; a number that a restore brings back stays closed until it is confirmed, and a restore does not bring a
  confirmation that was taken back (docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md).
* **The hours** (RESIDENT-BILLS-TURNOVER-HOUR-2810): a place that passed on inside a day is the customer's from, or until, the instant that is kept with his
  stay (`customer_holdings.starts_at` / `ends_at`). A bill is inside the stay by the hours it was sealed with, and consumption is read between the same
  instants, whatever the account says: only the hours of the stay are in any answer. An account that a turnover closed counts nothing
  after it, also when its customer comes back. A bill of the whole day, from an account that the turnover did not divide, opens to neither of the two.
* **The unit**: every bill that is sent says its unit, and the unit is the one of the bill's days. On days with one unit of the customer it is that
  one. On days with several, each meter has to have a place in a unit that was this person's on all of them; otherwise the bill is closed
  here and told to whoever keeps the bills (`GET /resident-bills/hidden`), who may correct the meter.
* **After leaving** a unit nothing of it is seen from the day after, old links included, unless the installation allows up to 180 days more; then
  only bills of his own days, and nothing of a later one. It is counted for each unit by itself.
* **One refusal.** A bill of another customer, of other days, a draft, a cancelled one, an id that does not exist, the other kind, and an
  installation that keeps it off are the uniform not-found, the same bytes and the same headers. The list and the consumption answer it too
  when the person has no bills here at all.
* **How to pay** (a bank account and a link) is where residents are told to send money, so it is written only by whoever manages the billing
  settings, a change has its own row in the audit log (never the whole account number), the link is one https address of a named host, and
  what is stored is checked again when it is sent. It is only in a bill of his that is to pay.
* **What is sent** is copied field by field from the sealed bill. No note, no payment reference, no identity number of anybody and no id of the
  customer, the account or a meter is in any answer. The chart of the file shows periods of the stay only, and the snapshot it is
  drawn from carries no identity number, telephone or e-mail address.
* **What is told beside a bill** is of this customer too: that a bill was corrected after it was paid (only a payment of his own), and which of his
  first days wait for a bill (whole periods inside the stay). Neither says why, and neither mentions another customer.
* **Consumption** is a number of the stay's days only. Readings are used only while the meters surely stand in his unit, or while the customer
  never held another place; otherwise only a sealed bill of his counts.
* **An account that changed hands.** An account may move to another customer, or begin to count other meters. Its readings are used only from
  the day after that edit (kept by `services/account_span.py`, else read from the audit log) and only after the last period that was sealed on it for
  another customer. A sealed bill counts, in the consumption and in the chart of the file, only when it is in this customer's name.
* **A correction** stays of the customer the first bill was made for, also after the account moved. A bill whose paper names another customer
  than its row is seen by nobody.
* **The log**: rows of bills in a resident's file are read by whoever keeps the bills of that kind.
* **A restore** that keeps the customers and brings back older cards ends the mark of every card whose number is another one after it.
  A merge adds a contact to a card of today without the mark.
* **"I paid"** is written once per request id as an event of the bill, by the system as the actor, with the card's id; it changes
  no state. The answer does not say who of the household reported. Only the holder of `energy.bills` / `water.bills` approves (the bill's own paid mark) or declines.
* **The file in English** (`/api/bills/{kind}/{bill_id}/file/en`, BILL-PDF-ENGLISH-2810) goes through the same function as the file: the same
  question, the same refusal to the byte, the same limits counted together, and the same snapshot without the identity number, telephone and
  e-mail address. The address is one of its own because the gate takes no query.
* **Failures** of the file are refusals (409 with a closed code), so the edge's blanket for server errors is never needed for them.

`gate_bills.py` imports the application's bills through `services/resident_bills.py` alone, a module without operator identity; the
import test names it for that file only.

**Residual risks.** (1) A wrong entry date on a card or a customer moves the first day seen: the dates are the control. (2) A person marked by mistake sees the customer's bills until the mark is taken away; every opening is in the
log. (3) An account that moved before this version, was never billed to the former customer, and whose edit the audit log no longer keeps
(`audit.retention_days`) is taken for his own on the days of his stay.

## 17. The building's documents (row TENANT-DOCUMENTS-2820)

House rules, minutes and guides reach the gate through `gate_documents.py` and one question, `gate_document_store.visible`: which published
documents are these live cards in the audience of, now. A list, one document, a page and a confirmation all begin there.

* **An id proves nothing.** Another audience's or another building's document, a hidden, deleted or unknown one, an old version and a page that
  does not exist are the uniform not-found. The audience is the rule of messages (`audience.resolve`), judged on every request and never
  kept: whoever moved out, was removed or lost the role gets the not-found on the next request, with an address he kept as well.
* **The uploaded file never leaves through the gate.** The type is what the bytes say. A picture is encoded again; a PDF passes the check of the
  tickets' invoice files (no active content, attachments or encryption) and its pages become JPEG pictures at the upload, by poppler in a child process
  with a limit on time, processor, memory and output size, one at a time. A resident receives only these pictures (`image/jpeg`, `nosniff`,
  `no-store`), so nothing in the file can run in a browser, and no request of a resident starts a parser.
* **The original** is for the management alone, as a download (`attachment`, `nosniff`, `Content-Security-Policy: sandbox`), each one in the audit log.
* **Paths** come from the server's own ids. The file's name is cleaned, is shown and never used as a path; a stored path is confined to
  the folder of its own row (`safe_paths.COLUMN_ROOTS`), in serving and in a restore.
* **A restore** proves nothing about a file: each original is checked again and its pages are made again before anything of it is served.
* **"I have read it"** is written once, with the time of the server, and is apart from the opening. It belongs to a person: after a
  new number was written on a card, what was opened and confirmed before never counts for the new holder, on the phone or in the management's counts, unless the
  management said it is the same person. The earlier rows stay, and are not in the copy of the new holder's data.
* **Who read** is shown to the management by the rule of read receipts (`messages.receipts`): no names, and no numbers for an audience under three.
  The audience can be edited, so a reader of numbers gets none after an edit until everybody is asked again: the difference between two audiences would
  tell what one apartment did.
* **The committee** (without the management of the building) sees the published documents for the whole building or for the committee, their current
  version, and what the committee published. Any other id is the not-found. The message about any other document, whose title is the document's, is left out of
  the messages this member reads (`document_rules.MESSAGE_SEEN`). On the management's screens the member is known by the role of the user: whoever leaves
  the committee has to lose that role too, changing the resident's card is not enough.
* **A version published by mistake**, with somebody's details in it, is replaced by a new one (residents never see an earlier version) and then deleted by the
  management: nobody opens it any more, and after `documents.deleted_days` the file is gone. The system administrator may allow deleting the whole document only
  (`documents.delete_scope`); the change is in the audit log with its new value. A backup made before the deletion still holds the file until that backup itself
  is deleted.
* **The disk**: the originals and the page pictures are counted together against one ceiling, the pictures of one file have their own, and nothing is
  taken or drawn when less than 1 GiB is free.
* **The log** (`document.opened`, `document.read`) carries the document's id and version, never a title. Purging a former resident and erasing
  one delete his rows of who read; the copy of his data has a section `documents`.

**Residual risks.** (1) A picture can be photographed or kept by whoever may see it, like a printed page. (2) The pages are pictures: a screen
reader does not read them. (3) Poppler reads a file of the management at the upload; the limits above and the check before it are the control. The process is not
isolated from the files of the add-on's user or from the network, and the limit on the number of processes does not hold when the add-on runs as root
(`services/docread/pdftext.enforcement`): a flaw in poppler that runs code would run it as the add-on. (4) Whoever sees names of readers sees them also
after an edit of the audience, as in messages.
