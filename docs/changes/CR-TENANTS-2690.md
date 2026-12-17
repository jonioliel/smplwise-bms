# CR-TENANTS-2690 - Tenant Relations: the module, the residents' gate and the residents' app (phase 1A)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-CR-2690` from `origin/main` (v2.64.1). Documents only: no product code, no migration, no registry edit |
| Status | **Change request, approved in principle by the owner on 2026-12-15** (build phase 1A: the core and a separate residents' Android app). The texts below are the design the rows build from |
| Companion | `docs/security/TENANTS_RESIDENT_GATE.md` - the security design of the residents' gate and of device pairing. It binds every row that touches the gate |
| Migrations | block **0250-0259 reserved** for this module (section 16). 0240-0249 stay with the trains in flight |
| Rows | 14 rows, ids `TENANTS-*-2690` (section 15). The registry lines are drafted for the lead in a private planning file; the lead edits `management/*.json` |
| Not done here | no code, no test run, no lab or phone check, no legal review, no security review of code (there is none yet) |
| Next step | 1. the owner's answers to section 18; 2. the lead registers the rows; 3. `TENANTS-CORE-2690` starts, the rest follow the graph of section 15 |

Sources: the plan page and the questions page of 2026-12-15 (private planning files, Hebrew), the owner's answers of the same day, and a
mockup built in the real frontend with invented data (branch `mockup/TENANTS-2690`, never merged). The mockup is a source of ideas and
screen layouts; its in-browser data layer is not reused.

Precedence: this change request, once the lead marks it approved, sits above `MASTER_SPEC_HE.md` for the matters it names
(`AGENTS.md`). It does **not** amend the identity rule of the master specification - see section 3.

## 1. What the module is

Tenant Relations ("קשרי דיירים"; on a commercial site "פרסום") connects a building to the people who live or work in it:

* the management company keeps a **card** for every resident, arranged by building, floor and apartment;
* it sends **messages** to a chosen part of the building - to the residents' app, to the lobby notice boards and, measured, to WhatsApp;
* residents send **inquiries**; one press turns an inquiry into a service ticket;
* **payment demands** are tracked (who paid, who reported, who is late). No money moves through the product;
* every resident has a **file**: details, inquiries and tickets, access, payments, messages and a full activity log;
* residents use a **separate residents' app** (Android) or the same page in a browser (iPhone), paired to their card by their phone
  number and a one-time code.

Everything stays on the site's own installation. There is no central service that holds residents of several sites.

## 2. Scope

### 2.1 Phase 1A (this change request)

| Area | In phase 1A |
|---|---|
| Structure | apartments ("units") per floor on top of the existing sites / buildings / floors tree; quick wizard; per-floor edit; rename, merge, remove with a move of the cards; import from CSV / Excel with a preview |
| Cards | create, edit, move, remove; role (owner, tenant, committee member, business, other); phone; consent; the paired phones of a card with revoke |
| Resident file | six parts (details with history, inquiries and tickets, access, payments, messages, activity log), the apartment file, export, the logged reveal mechanism |
| Gate and pairing | the residents' gate on the public listener; pairing by phone number and a one-time WhatsApp code; device credential; limits X / Y; revoke; sign-out |
| App link | one link per building; sending it from a card or to many; a printed sheet with a code to scan; the download page (Android steps, iPhone opens the page) |
| Messages | audience cut on the building picture, preview "who gets it and how", delivery to the app, to the notice board and to WhatsApp (measured), read receipts, reminder to those who did not read |
| Inquiries | inbox addressed to the committee or to the management, replies, canned replies, photo, "open a service ticket" |
| Payments | demands (one-off or monthly), state per apartment, "I paid" from the resident, approval by the treasurer, reminders in the app, export |
| Residents' app | the residents' page (its own bundle), the Android app as a separate flavor of the existing shell (own name, icon, package id and signing key), direct download, self-update with a signature check |
| Privacy | consent to WhatsApp (asked once after the first sign-in), opt-out, retention, export of "everything about me", erasure, purge of a resident who left |
| Notice board | the existing notice-board screen becomes a tab of the new category; a site with notice boards and no residents keeps working exactly as today |
| Site kind | a new setting: residential, commercial or mixed; it changes the words (residents / businesses, committee / representatives) |
| Languages | Hebrew and English, in the operator screens and in the residents' app |

### 2.2 Later phases (not built by these rows)

| Phase | Content |
|---|---|
| **1B** | door access through WisKey from the apartment card (grant, revoke, expiry), the door card in the app, guest invitation, committee mode **in the app** (message the building, approve payments, change exposed schedules inside limits with undo), the "committee and permissions" screen for exposed schedules. Needs a written interface contract with WisKey |
| **2** | real push to the phone (an empty wake-up through the platform push service; the content is fetched from the site), the official WhatsApp business interface or SMS as another channel behind the same use mapping, polls and votes, documents for residents, Arabic and Russian |
| **3** | a payment link of an outside provider, a management company with several separate sites through the management centre, an iPhone app, distribution through the app store as well, advanced "publishing" features for commercial sites, branding per management company |

What phase 1A prepares for the later phases without building them: the role "committee member" on a card, the committee visibility
settings, the access part of the resident file (empty state "door access arrives with the next phase"), the reveal mechanism, the
"payment link" field of a demand (stored, shown as text only), and the app name as a build-time value.

### 2.3 Never, in any phase, on the residents' side

Cameras and recordings, operator screens, control of devices that were not exposed one by one, disarming an alarm, silencing an alert,
opening a door that was not granted, changing another person's access. These are not "forbidden" on the gate: they do not exist there.

## 3. The identity rule is not changed

`AGENTS.md` and `docs/security/HA_IDENTITY_RBAC_HE.md` say that the platform is the only source of human identity. This change request
keeps that rule as it is:

* a **resident is not a user and not an identity**. A resident is a record in the residents' list. A paired phone is a **device
  credential bound to cards**, good for the residents' gate only. It never becomes a principal: no role binding, no scope, no session of
  the operator application, no platform account;
* **operators, the management company and committee members who work at a computer** are ordinary users of the product (a platform user
  or an Arx-only remote user), with roles and scopes, exactly as today.

What is new and security-relevant is therefore not an identity but (a) a new kind of credential and (b) a new outside-facing surface that
serves it. Both are specified in `docs/security/TENANTS_RESIDENT_GATE.md` and get a dedicated security review before the first release.

## 4. Owner decisions

All dated **2026-12-15** unless marked. "rec." = the recommended option of the questions page was taken.

| # | Subject | Decision |
|---|---|---|
| D-1 | What a resident is | a card (building, floor, apartment, name, role, phone, personal code, consent, paired phones), not a user |
| D-2 | Signing in | phone number that matches a card, then a one-time code by WhatsApp; the same again after sign-out or revoke |
| D-3 | The app | separate residents' app: own name, icon, package id; never the operator app |
| D-4 | Distribution, phase 1 | direct download link from the site, one link per building; iPhone opens the residents' page in the browser; self-update from the site with a signature check |
| D-5 | WhatsApp | through the platform messaging channel that already serves tickets and notifications; never through WisKey. WisKey is for door grants only |
| D-6 | Structure | buildings and floors from the existing tree; apartments new, with a count per floor; wizard, per-floor edit, file import |
| D-7 | Resident file | everything about one resident in one place, including a full activity log in both directions and an export |
| D-8 | Overriding principle | nearly everything is a setting: door features, guests, retention, who sees the file, read receipts, code visibility |
| D-9 | Notice-board-only sites | sites that have only notice boards and no residents must keep working |
| Q1 | Committee members | rec. (a card with the role "committee member"; committee mode in the app is phase 1B) **plus**: a committee member may also sign in from a computer with a user name and password, as a regular remote user |
| Q2 | WhatsApp number | **not rec.**: the **same** number as tickets and notifications, with a **limited share** of its budget |
| Q3 | WhatsApp in broadcasts | rec.: only to those without a paired phone; to everybody only for an urgent message. Changeable in the settings, for the whole installation |
| Q4 | WisKey timing | rec.: phase 1B |
| Q5 | Door in the app | rec. (access card and personal code; remote opening off). Setting: off / chosen residents / committee only (phase 1B) |
| Q6 | Guest invitation | rec.: off; the management company may switch it on (phase 1B) |
| Q7 | Committee schedule changes | rec.: at once inside the limit, with undo; a sensitive item waits for approval (phase 1B) |
| Q8 | "Paid" mark | rec.: the resident reports, the treasurer approves |
| Q9 | Who sees who paid | rec.: management, chairperson and treasurer; a resident sees only their own |
| Q10 | Residents' phones and the committee | **not rec.**: visible to the whole committee; a setting |
| Q11 | Retention | rec.: messages 12 months, inquiries and payments 24; a setting |
| Q12 | Push | rec.: none in phase 1; empty wake-up in phase 2 |
| Q13 | App name | **not rec.**: branding per management company **later**; a neutral name now |
| Q14 | Place in the rail | rec.: a new category that replaces "notice board" and holds it as a tab - with D-9 |
| Q15 | Site kind | rec.: a new setting (residential, commercial, mixed) |
| Q16 | Several separate sites | rec.: phase 3 |
| Q17 | Languages | rec.: Hebrew and English; Arabic and Russian in phase 2 |
| Q18 | Phones per card | **owner's own answer**: a setting of the management company - X phone numbers per apartment, Y devices per phone number |
| Q19 | Pricing | rec.: decided after a trial on one site |
| Q20 | Signing key | rec.: a separate, new key, kept like the operator app's key (vault and two copies) |
| Q21 | Who sees the full file | rec.: the management company and the system administrator. Setting, for example to let the committee see payments |
| Q22 | Codes in the file | rec.: hidden; "show" reveals for seconds and is logged. A setting |
| Q23 | Read receipts | rec.: per resident for the management only; the committee sees counts. A setting |
| Q24 | Activity log retention | rec.: 24 months; reveals and exports 36. A setting |
| Q25 | Who edits the structure | rec. (unanswered = rec.): the management company and the system administrator |
| Q26 | Consent timing | rec. (unanswered = rec.): one yes / no question after the first sign-in |

Earlier standing rules that apply here: step-up confirmation is opt-in and **off by default** (2026-11-24); the product never names
the platform in its screens (2026-09-29); control screens do not scroll (2026-10-24); a ticket action is not offered while the tickets
module is off (2026-10-20); mockups and screens keep each module's own look.

## 5. Data model

All times are UTC ISO-8601 text. Ids are opaque text ids like the rest of the schema. "Personal" marks columns that count as personal
data for retention, export and erasure.

### 5.1 Structure and cards (migration 0250, row CORE)

**`tenant_units`** - an apartment, shop, office, storeroom or an empty unit on a floor.

| Column | Notes |
|---|---|
| `id` | primary key |
| `floor_id` | references `floors(id)`; the building follows from the floor |
| `label` | the number or name as shown ("23", "23א", "Penthouse 2"); unique per building among live rows |
| `kind` | `apartment` / `shop` / `office` / `storage` / `vacant` |
| `entrance` | optional, for a building with more than one entrance |
| `sort_order`, `created_at`, `updated_at`, `deleted_at` | a unit with live cards cannot be deleted (the server refuses; the screen offers to move the cards) |
| `merged_into` | set on a unit that was merged; its cards moved to the target in the same transaction |

**`tenant_cards`** - one resident (or one business contact).

| Column | Notes |
|---|---|
| `id` | primary key |
| `unit_id` | references `tenant_units(id)` |
| `name` | personal |
| `role` | `owner` / `tenant` / `committee` / `committee_chair` / `committee_treasurer` / `business` / `other` |
| `phone` | personal; digits in international form; empty allowed (a resident without a phone gets the notice board only) |
| `phone_key` | keyed hash of the number under the messaging key (the same recipient key the shared send ledger uses); the only column the gate looks a number up by |
| `phone_confirmed_at` | set by a successful pairing (the code reached that number) |
| `wa_consent`, `wa_consent_at`, `wa_consent_via`, `wa_consent_notice` | `unknown` / `yes` / `no`; via `app` / `management` / `import` / `inbound`; the notice version the person saw |
| `marketing_consent`, `marketing_consent_at` | commercial and mixed sites only |
| `lives_from`, `lives_until` | optional; `lives_until` in the past starts the purge clock |
| `lang` | `he` / `en`; the language of messages to this card |
| `link_sent_at`, `link_sent_count` | the state "link not sent / link sent" of the card |
| `note` | internal note of the management; never served to the gate |
| `created_at`, `updated_at`, `removed_at`, `purged_at` | a removed card is a tombstone until the purge; a purged card keeps only its id and the label "former resident" |

Constraints: unique `(unit_id, phone_key)` among live cards (one number once per apartment; the same number may hold cards in several
apartments or buildings). Index on `phone_key` among live cards.

The **personal code** (the door keypad code of the card) is named by D-1 as a card field. It is a door credential, so it is handled by
the door phase: see section 18, question 1 (recommended: Arx does not store it in phase 1A).

**`tenant_activity`** - the activity log behind the resident file. Append-only.

| Column | Notes |
|---|---|
| `id` | autoincrement |
| `at` | UTC |
| `card_id`, `unit_id`, `building_id` | whom the row is about (any may be null for a building-wide row) |
| `actor_kind` | `resident` / `user` / `system` |
| `actor_ref` | a device id for a resident, a user id for a user; never a phone number |
| `action` | closed vocabulary (`card.created`, `card.updated`, `card.moved`, `card.removed`, `pair.started`, `pair.completed`, `pair.failed`, `device.revoked`, `device.signed_out`, `consent.changed`, `message.delivered`, `message.read`, `inquiry.opened`, `inquiry.replied`, `inquiry.to_ticket`, `payment.reported`, `payment.approved`, `reveal.phone`, `reveal.code`, `file.exported`, `privacy.export`, `privacy.erase`, ...) |
| `detail_json` | field names with "from -> to" for an edit; **never** a code, a token, a message text, or a full phone number (a changed number is recorded as its last two digits) |
| `class` | `normal` / `sensitive` (reveals and exports: the longer retention) |

No `UPDATE` ever (a trigger refuses it). `DELETE` only by the retention pass (a repository test fails when any other statement deletes
from the table). Every row of the classes `reveal.*`, `file.exported`, `device.revoked` and `pair.*` is written **also** to the
installation's audit log (`audit()`), with the same content-free details.

### 5.2 Gate and pairing (migration 0251, row GATE)

Specified in the security document, section 5. Tables: `tenant_building_links` (one link generation per building),
`tenant_pair_attempts`, `tenant_devices`, `tenant_device_tokens`, `tenant_gate_requests` (idempotency of writes). None of them stores a
code, a token or a credential in clear: only keyed hashes.

### 5.3 Messages (migration 0252, row MSG)

* `tenant_messages` - title, body, urgency (`normal` / `urgent`), the audience rule (building, floors, units, roles) as stored JSON, the
  channels asked for (`app` always; `board`, `whatsapp` optional), the author, the notice-board item it created (if any), state
  (`draft` / `sent` / `withdrawn`).
* `tenant_message_recipients` - one row per card that was in the audience **when the message was sent**: per channel the outcome
  (`app`: delivered / read with times; `whatsapp`: queued / sent / refused / not_sent / unknown, never the number). A later change of
  the audience rule or of the building never rewrites who received a sent message.
* `tenant_message_templates` - canned messages of the installation.

### 5.4 Inquiries (migration 0253, row INBOX)

* `tenant_inquiries` - card, unit, addressed to (`committee` / `management`), subject, state (`new` / `open` / `answered` / `closed`),
  the ticket it became (ticket id, nullable), times.
* `tenant_inquiry_messages` - the conversation: who (`resident` / `user`), text, time.
* `tenant_inquiry_files` - at most one photo per message, stored through the existing image intake (re-encoded, size-capped, metadata
  stripped); deleted with the inquiry.

### 5.5 Payments (migration 0254, row PAY)

* `tenant_charges` - title, amount (integer minor units and a currency), due date, recurrence (`once` / `monthly`), the audience rule,
  the payee text the committee wrote, an optional payment-link text (shown as text; phase 3 makes it a link), state.
* `tenant_charge_units` - one row per unit: `unpaid` / `reported` / `paid` / `late` (derived from the due date) / `exempt`, the means and
  reference the treasurer typed, who approved and when.
* `tenant_payment_reports` - a resident's "I paid" with time and the reporting card.

No card number, bank account or standing order is ever stored. There is no field for them.

### 5.6 App link and releases (migration 0255, row LINK)

* `tenant_link_sends` - who was sent the app link, when, by which channel, with the outcome (for the screen "sent and not installed").
* `tenant_app_seen` - per device the app version last seen (shown on the card; "update available").

The app package itself is a file in the add-on's downloads folder with a validated sidecar, as the operator app is today; it is not a
database row.

### 5.7 Privacy requests (migration 0256, row PRIVACY)

* `tenant_privacy_requests` - a resident's request for a copy or for erasure: card, kind, state, who handled it, when.

### 5.8 Retention

Defaults; every number is a setting (section 6), with a floor so that a typing mistake cannot erase a building.

| Data | Default | Clock starts |
|---|---|---|
| Messages and their recipient rows | 12 months | the send |
| Inquiries with their photos | 24 months | the close |
| Payment demands and their rows | 24 months | the demand's close |
| Activity log, normal | 24 months | the row |
| Activity log, sensitive (reveals, exports) | 36 months | the row |
| A resident who left (card removed, or `lives_until` passed) | purged after 30 days | the removal |
| Pairing attempts | 24 hours | the attempt |
| A paired phone that was not seen | revoked after 180 days | last seen |
| Link-send rows | 12 months | the send |

The purge of a card clears every personal column, deletes its devices, attempts and reports, and leaves the tombstone so that an old
activity row, an inquiry that became a ticket and a payment row still resolve to "former resident". The installation's audit log
follows its own retention and is never edited by this module.

### 5.9 Backup and restore

| Data | Project backup | Restore |
|---|---|---|
| Units, cards, messages, inquiries (with photos), payments, activity log, privacy requests, templates | exported; they are personal data, so the archive is as sensitive as the residents' list - the backup screen says so | restored |
| Paired devices, device tokens, pairing attempts, gate idempotency rows, building link generations | **never exported** | a restored site has no paired phone: every resident pairs again by number and code. A link printed before the restore keeps working only when the module key was restored with the installation; otherwise the management sends a new link |
| The gate switches and gate limits (`tenants.gate.*`) | never carried (they describe **this** installation's exposure) | kept as they are on the target |
| Other module settings (`tenants.*`) | exported | restored |
| The app package file | not part of a backup (it ships with the add-on) | - |

A restore never revives a revoked pairing, because pairings are never in an archive.

### 5.10 Notice-board-only mode

The module switch `tenants.enabled` is **off** on every installation until an administrator turns it on. While it is off:

* nothing of sections 5.1-5.7 is written or read; the gate answers the uniform "not found" for every path;
* the rail shows "notice board" exactly as today, with today's permissions (`notices.*`), screens and addresses.

While it is on, the notice board is a tab of the new category and keeps its permissions and addresses (the old address redirects to
the tab). A user who holds only `notices.*` sees the category with that single tab. A building without units simply has no residents'
tab content (the screen offers to define the structure); its notice boards work. A site may therefore have the module on for one
building and boards only in another.

## 6. Settings

Stored as one revision-checked settings document `tenants.settings` (the pattern of the tickets settings document) plus the separate
switches named below. "Mgmt" = a holder of `tenants.configure` (the management company's administrator); "Sys" = a holder of
`system.configure` (the system administrator). A per-building override is offered only where the table says so.

| Setting | Default | Who | Per building |
|---|---|---|---|
| `tenants.enabled` - the module | off | Sys | - |
| `site.kind` - residential / commercial / mixed | residential | Sys | yes |
| `tenants.gate.enabled` - the residents' gate (outside-facing) | off | Sys | - |
| `tenants.gate.prefix` - the path segment of the gate | `home` | Sys | - |
| `tenants.gate.browser` - allow the residents' page in a plain browser (iPhone) | on | Sys | - |
| Pairing: phone numbers per apartment (X) | 4 (1-20) | Mgmt | yes |
| Pairing: devices per phone number (Y) | 2 (1-10) | Mgmt | yes |
| Pairing: at the limit | the oldest device is released (alternative: refuse) | Mgmt | - |
| Pairing: a new device needs the management's approval when the card already has one | off | Mgmt | - |
| Pairing code: lifetime | 5 minutes (2-10) | Sys | - |
| Paired phone not seen: revoke after | 180 days (30-730; never = off) | Mgmt | - |
| Browser pairing: lifetime | 30 days idle, 90 absolute | Sys | - |
| Messages: WhatsApp in broadcasts | only to cards without a paired phone; everybody for urgent (alternatives: always everybody / never) | Mgmt | - |
| Messages: WhatsApp share of the number's budget | 50 % (10-80) | Sys | - |
| Messages: who may mark a message urgent | management only (alternative: also the committee) | Mgmt | - |
| Messages: read receipts | per resident for the management, counts for the committee (alternatives: counts for everybody / none) | Mgmt | - |
| Messages: confirm before sending to more than N people | 1 (always confirm) | Mgmt | - |
| Inquiries: residents may address | committee and management (alternatives: management only / committee only) | Mgmt | yes |
| Inquiries: photo allowed | on | Mgmt | - |
| Payments: the tab | on (off is usual on a commercial site) | Mgmt | yes |
| Payments: "paid" mark | the resident reports, the treasurer approves (alternatives: treasurer only / report is enough) | Mgmt | - |
| Payments: reminders in the app | 3 days before, on the day, weekly after | Mgmt | - |
| Committee sees residents' phone numbers | on | Mgmt | yes |
| Committee sees who paid | chairperson and treasurer (alternatives: whole committee / nobody) | Mgmt | yes |
| Committee sees the resident file | name, apartment, inquiries addressed to the committee (alternatives: add payments / the full file of its building) | Mgmt | yes |
| Committee may send messages to the building | on | Mgmt | yes |
| Who edits the structure | management and system administrator (alternative: also the chairperson, own building) | Sys | - |
| Phone numbers in the management's screens | masked, "show" is logged (alternative: shown) | Mgmt | - |
| Codes in the file | hidden, "show" for 20 seconds, logged (alternatives: never shown) - applies from phase 1B | Sys | - |
| Consent question | once after the first sign-in (alternatives: recorded by the management only) | Mgmt | - |
| Retention values of section 5.8 | as listed | Mgmt, inside floors set by Sys | - |
| App: the name shown (build-time default, neutral) and the support line on the download page | neutral name | Sys | - |
| App: oldest version allowed to work | none | Sys | - |
| Door features in the app, guests, committee schedule changes | off (phase 1B switches) | Mgmt / Sys | yes |

Rules for every setting: a change is audited with "from -> to"; a change that widens what the committee sees takes effect on the next
request (no cached page keeps the old answer); `tenants.gate.*` is never exported or restored (section 5.9). No setting can make the
gate serve an operator route, show a code without a log row, or send a pairing code to a number that is not on a card.

## 7. Roles and permissions

### 7.1 New permissions

| Permission | Allows |
|---|---|
| `tenants.view` | the category, the building picture, units, cards (name, apartment, role, app state) - **without** phone numbers |
| `tenants.manage` | create, edit, move and remove cards; import; send the app link; see and revoke paired phones |
| `tenants.structure` | edit units: wizard, per-floor edit, rename, merge, remove |
| `tenants.phones` | see residents' phone numbers (masked or shown per the setting; every unmasking is logged) |
| `tenants.file` | the full resident file and the apartment file |
| `tenants.file.export` | export a file or the activity log (logged) |
| `tenants.reveal` | the logged "show" of a hidden value in the file (from phase 1B: the personal code) |
| `tenants.messages.send` | write and send a message to an audience inside the holder's scope |
| `tenants.messages.urgent` | mark a message urgent (WhatsApp to everybody, outside the share) |
| `tenants.receipts` | see who read a message, by name |
| `tenants.inbox` | read and answer inquiries addressed to the management |
| `tenants.inbox.committee` | read and answer inquiries addressed to the committee |
| `tenants.payments.view` | see demands and who paid |
| `tenants.payments.manage` | open and close demands, approve "paid", mark exempt |
| `tenants.committee` | marks a committee holder: the committee visibility settings of section 6 decide what this holder sees beyond its other permissions |
| `tenants.configure` | the module's settings marked "Mgmt"; the app link of a building (replace it) |

Existing permissions that keep their meaning: `notices.*` (the notice-board tab), `tickets.create` (needed, together with
`tenants.inbox` or `tenants.inbox.committee`, to turn an inquiry into a ticket, and only while the tickets module is on),
`messaging.accounts.manage` (mapping the two new WhatsApp uses to a number), `audit.read`, `system.configure`.

### 7.2 Scope

Every permission above is evaluated on the **building** (the scope chain building -> site -> installation that the product already
has). A binding on one building reaches that building's floors, units, cards, messages, inquiries and payments and nothing of another
building. An audience, a file, an export or a list never contains a row outside the caller's buildings; an id of another building
answers "not found", not "forbidden".

### 7.3 Built-in delegated roles

| Role | Permissions | Meant for |
|---|---|---|
| `tenants_manager` | all of 7.1 except `tenants.committee` | the management company |
| `tenants_committee` | `tenants.view`, `tenants.committee`, `tenants.inbox.committee`, `tenants.messages.send`, `notices.view` | a committee member who signs in from a computer (a regular remote user), bound to **one building** |
| `tenants_treasurer` | the committee role plus `tenants.payments.view`, `tenants.payments.manage` | chairperson and treasurer |
| `system_admin` | gets every `tenants.*` permission | the system administrator |

No existing role gains a `tenants.*` permission: an operator, a viewer, an editor or a site administrator sees nothing of the residents'
list until a role above is bound to them. An operator still sees an inquiry **after** it became a ticket, as any ticket, with the text
the management chose to carry over.

The committee visibility settings are a second condition on top of the permission, never a replacement: a committee holder sees phone
numbers when (`tenants.phones`) **or** (`tenants.committee` **and** the setting "committee sees phone numbers" is on for that building).
The same form holds for payments and the file. Turning a setting off takes the data away from every committee holder at once.

Step-up confirmation: the sensitive actions (reveal, export, bulk send to a whole building, replacing a building link, structure
removal) call the existing step-up hook, which does nothing unless the administrator switched step-up on (off by default).

## 8. API surface

Two separate surfaces. They share no route, no session and no middleware.

### 8.1 Operator routes (the main application, under the existing `/api/v1`)

Authorised per request by the permissions of section 7 on the building of the addressed row; every write is audited. Wire types live
in `wire/tenants*.py` and are generated to the frontend like every other wire module.

| Group | Routes (outline) | Row |
|---|---|---|
| Module | `GET /tenants/summary` (what the caller may see: buildings, counts, switches), `GET/PUT /tenants/settings` | CORE |
| Structure | `GET /tenants/buildings/{id}/structure`; `POST .../structure/wizard` (dry run and apply); `POST/PATCH/DELETE /tenants/units...`; `POST /tenants/units/{id}/merge`; `POST /tenants/units/copy-floor` | STRUCT |
| Import | `POST /tenants/import/preview` (file in, a plan out: floors, units, cards, bad rows), `POST /tenants/import/apply` (the stored plan id, revision-checked) | STRUCT |
| Cards | `GET /tenants/units/{id}/cards`, `POST /tenants/cards`, `GET/PATCH/DELETE /tenants/cards/{id}`, `POST /tenants/cards/{id}/move`, `POST /tenants/cards/{id}/phone/reveal` | CORE |
| Devices | `GET /tenants/cards/{id}/devices`, `DELETE /tenants/devices/{id}` (revoke), `POST /tenants/cards/{id}/devices/approve` | GATE |
| App link | `GET /tenants/buildings/{id}/link` (the link and the code to print), `POST .../link/replace`, `POST /tenants/link/send/preview`, `POST /tenants/link/send` | LINK |
| Messages | `POST /tenants/messages/preview` (audience in; people, channels, "who will not get it", WhatsApp count and the estimated time out), `POST /tenants/messages`, `GET /tenants/messages`, `GET /tenants/messages/{id}` (counts; names with `tenants.receipts`), `POST .../{id}/remind`, `POST .../{id}/withdraw`, templates | MSG |
| Inquiries | `GET /tenants/inquiries`, `GET /tenants/inquiries/{id}`, `POST .../{id}/reply`, `POST .../{id}/close`, `POST .../{id}/ticket` | INBOX |
| Payments | `GET/POST /tenants/charges`, `GET /tenants/charges/{id}`, `POST .../{id}/units/{unit}/mark`, `POST .../{id}/close`, `GET .../{id}/export` | PAY |
| File | `GET /tenants/cards/{id}/file` (the header and per-part counts), `GET .../file/{part}` (paged), `GET /tenants/units/{id}/file`, `POST .../file/export`, `GET /tenants/activity` | FILE |
| Privacy | `GET /tenants/privacy/requests`, `POST .../{id}/fulfil`, `POST /tenants/cards/{id}/erase` | PRIVACY |

Wire shapes in outline:

* `TenantUnit {id, floor_id, label, kind, entrance, cards: n, state}`; `TenantStructure {building, floors: [{floor, units: [...]}], revision}`.
* `TenantCard {id, unit_id, name, role, phone_masked | null, phone_shown?: never in a list, wa_consent, app: {state: none | link_sent | paired, link_sent_at, devices: n}, lives_from, lives_until, lang, revision}`. A list never carries a full number; the reveal route answers one number and writes the log row first.
* `TenantDevice {id, kind: android | browser, label ("Android · Chrome" in words), paired_at, last_seen_at, app_version, update_available, state}` - never a credential, a key or a network address.
* `AudienceRule {building_id, floors?: [...], units?: [...], roles?: [...]}`; `AudiencePreview {people, in_app, by_whatsapp, on_board, not_reached: [{reason, n}], whatsapp_minutes_estimate}`.
* `TenantMessage`, `TenantInquiry`, `TenantCharge`, `TenantChargeUnit`, `TenantFilePart {part, rows: [...], next}`, `TenantActivityRow {at, actor_kind, actor_label, action, summary}`.

Every write carries the row's `revision` (optimistic concurrency, HTTP 409 on a stale one), as the tickets administration does.

### 8.2 The residents' gate routes (the public listener, under the gate prefix)

A closed table of routes on the public listener (the same isolated listener that serves the public ticket pages: its own port, thread,
loop, thread budget, connection budget, uniform "not found", strict headers). Inside the listener the gate is its own route family
`/t/r/...`; from outside it is `/<gate prefix>/...`. The listener starts when **either** the tickets public surface **or** the
residents' gate is switched on, and each family answers the uniform "not found" while its own module is off.

| Route | Purpose | Needs |
|---|---|---|
| `GET /r/` | the residents' page shell (static, from its own bundle) | - |
| `GET /r/api/building` | the public name of the building and of the organisation, look and language - nothing else | a live building link |
| `POST /r/api/pair/start` | `{phone}` -> always the same answer shape `{attempt, expires_in, resend_in}` | a live building link |
| `POST /r/api/pair/verify` | `{attempt, code, device: {kind, label, key?}}` -> the device credential, once | the attempt |
| `POST /r/api/session` | exchange the device credential for a short session (rotates the credential) | device credential |
| `POST /r/api/signout` | end this device's pairing | session |
| `GET /r/api/me` | my cards (name, building, apartment, role), consent state, what the building switched on | session |
| `POST /r/api/consent` | answer the WhatsApp consent question; change it later | session |
| `GET /r/api/devices`, `DELETE /r/api/devices/{id}` | the phones paired for my number, in words; end one of them | session |
| `GET /r/api/messages`, `POST /r/api/messages/{id}/read` | my messages (since a cursor); mark read | session - row MSG |
| `GET/POST /r/api/inquiries`, `GET /r/api/inquiries/{id}`, `POST .../{id}/reply`, `POST /r/api/inquiries/photo` | my inquiries | session - row INBOX |
| `GET /r/api/charges`, `POST /r/api/charges/{id}/report` | my apartment's demands; "I paid" | session - row PAY |
| `GET /r/api/app/release` | the newest app version: version code and name, size, SHA-256 | a live building link or a session - row LINK |
| `GET /r/app/file` | the app package | a live building link or a session - row LINK |
| `GET /r/d` | the download page (Android steps / iPhone continues to the page) | a live building link - row LINK |
| `POST /r/api/privacy` | ask for a copy of my data or for erasure | session - row PRIVACY |

Rules that hold for every gate route (details and numbers in the security document): the rate gate runs before any database read;
bodies are read by the listener's own strict reader, never by the framework's parsers; every write carries a `client_request_id` and is
idempotent; answers are `{"code": ...}` JSON and the page owns the words; no route takes an id of a card, a unit or a building from the
client to decide **whose** data to return - the session decides, the id only picks among the session's own rows.

GATE defines the family and a registry (`GateDeps.extra_routers`); MSG, INBOX, PAY, LINK and PRIVACY each add their own router module,
so no two rows edit one route file.

## 9. WhatsApp on the shared number

Decision Q2: the residents' messages use the **same** number as tickets and notifications, with a limited share. The module adds two
**uses** to the installation's use mapping (Settings › messaging channel), nothing else:

| Use | Kind | What it sends |
|---|---|---|
| `tenants.codes` | code | pairing codes. Inherits the number of `tenants.messages` |
| `tenants.messages` | message | broadcasts to cards without a paired phone (or to everybody when urgent), reminders the treasurer starts, and the app link |

When a use is not mapped, it resolves to the number of `notifications.whatsapp`, then of `tickets.messages` (the owner's "same number"
without an extra step). An administrator may still map the two uses to another number later; nothing in the module changes then.

**Budget and pacing.** One number has one budget for all its uses (the shared send ledger; today's defaults: a 5-second gap, 100 an
hour, 600 a day, 4 an hour to one recipient). On top of it:

* `tenants.messages` may take at most its **share** of the hourly and of the daily budget (default 50 %), counted from the ledger by
  use. At the share the remaining messages wait; tickets and notifications are never queued behind residents' broadcasts;
* an **urgent** message ignores the share, never the number's own ceiling;
* **pairing codes** have a small reserved allowance (default 20 an hour) and go ahead of queued broadcasts. They do not count against
  the per-recipient message cap; they have their own caps (security document, section 6). A code that could not leave within two
  minutes is cancelled and the resident asks for a new one - a late code is never delivered;
* the preview of a message always shows how many WhatsApp messages will leave and the estimated time, computed from the share and the
  ledger at that moment.

**Who may receive.** A WhatsApp message other than a pairing code goes only to a card with `wa_consent = yes` whose number was not
changed since. A pairing code is sent at the resident's own request to the number on the card and needs no stored consent (to be
confirmed by the legal review, section 17). The installation's recipient allow-list for handlers and providers does not apply to these
two uses: their basis is the card and its consent; the settings screen says so beside the allow-list.

**Opt-out.** In the app (the consent switch), by the management on the card, or by answering the agreed word on WhatsApp. An inbound
WhatsApp event is not authenticated, so it can only **withdraw** consent, never give it. An opt-out is one activity row and takes
effect before the next send. On a commercial or mixed site, publishing messages need the separate marketing consent and carry an
opt-out line.

**Audit.** Every send has a ledger row (account, use, keyed recipient, kind, time) and an outcome on the recipient row
(sent / refused / not_sent / unknown). Nothing logs, audits or stores a message text or a number outside the card.

**Risk that stays.** The channel is a linked personal-number session, not the official business interface: a number that sends a lot
may be restricted, and with Q2 that number is also the one tickets and notifications use. The share, the "app first" rule and the
preview are the controls; the official interface or SMS behind the same two uses is phase 2.

## 10. The residents' app

### 10.1 The residents' page

A separate frontend entry (`frontend/resident.html`, `frontend/src/resident/`), built to its **own output folder** and served only by
the gate - never into the operator application's folder, and the operator bundle never into the gate's (a repository test checks both
directions, as for the public ticket bundle). No operator code is imported by it; a size budget keeps it small.

Screens in phase 1A: first opening (the building's name, one field: the phone number), the code, home (my messages), an inquiry (new,
list, conversation), payments (my apartment's demands, "I paid"), settings (consent, language, sign out, "my data"), the update card,
and "offline - showing what was saved". Bottom bar of at most five tabs; tabs of features the building switched off are absent. The
door card and committee mode are phase 1B.

Offline: the last messages are readable; an inquiry written offline waits and is sent once; a failed site shows "updating" with the
saved content, not an error page.

### 10.2 The Android app

A second **product flavor** of the existing shell project (`mobile/android-shell`): flavor `operator` (unchanged, today's app) and
flavor `resident`. The resident flavor:

* has its own application id, name, icon and signing configuration, and installs beside the operator app with no relation to it;
* contains **no server list**, no operator screen and no operator-only source set; it opens exactly one origin and path - the gate of
  the site its link named - and refuses to navigate anywhere else;
* holds the device credential in hardware-backed storage and exchanges it for a session itself; the page receives only the short
  session through one frozen bridge object, offered to that origin only;
* reuses from the shell what is generic: the app lock, the origin check, the error screen, the WebView hardening, incoming links.

The neutral name (decision Q13) is a build-time value, so a later branded build is a configuration change, not a fork.

### 10.3 The download page and the first opening

The link the management sends is one per building: `https://<site>/<gate prefix>/d#<building link>`. The value sits in the fragment,
so it reaches no server log and no proxy. The page detects the phone:

* **Android**: one large button to download, and three drawn steps for the one-time "allow installing from this source" permission,
  with an honest sentence on why the phone warns. After the install, the button "open the app" hands the building link to the app.
* **iPhone**: continues to the residents' page in the browser, with a mild hint to add it to the home screen.

How the app learns its building: (1) the "open the app" link from the download page (the supported path); (2) pressing the WhatsApp
link again or scanning the lobby code when the app was opened without a building. Writing the building into the package file without
breaking its signature (the plan's preferred idea) is a **one-day experiment inside the Android row**: it is adopted only if it proves
sound on our build, and the app must work without it.

The page shows no resident name and no apartment number. A link is not a key: without a phone number that is on a card it opens
nothing and reveals nobody.

### 10.4 Self-update

The app asks the gate for the newest release (`GET /r/api/app/release`). When it is newer, home shows one card with "update". The app
downloads the package from the **same origin**, checks the size and the SHA-256, checks that the package's application id is its own,
that its version code is higher, and that it is signed by the **same certificate** as the running app; only then does it hand it to the
system installer (which enforces the same-signer rule again). A site-configured "oldest allowed version" turns the card into a
blocking screen.

### 10.5 The signing key

The release key of the residents' app is **new and separate** from the operator app's key (decision Q20). It belongs to the owner: it
lives in the owner's vault with two offline copies and is **never** in the repository, in a build log, in the add-on image or on the
test server. The repository holds only the signing **configuration** that reads the key's location and passwords from the
environment; a build without them produces an unsigned or debug-signed package that the download offer refuses. The certificate's
fingerprint is recorded in the app's operations guide so that a site administrator can compare it.

## 11. Texts and languages

Hebrew and English for every operator screen, every gate answer the page words, the download page and the WhatsApp texts (code-owned
templates in both languages; a card's `lang` picks one). The site kind swaps a small vocabulary (residents / businesses, apartment /
unit, committee / representatives, "Tenant Relations" / "Publishing") through the catalogue, not through separate screens. No screen
names the platform. The English catalogue ratchet and the generated English file are refreshed at the train merge, as for every row.

## 12. Screens

The category has six tabs: messages, residents, inquiries, payments, committee (phase 1B; absent in 1A), notice board. The mockup's
layouts are the starting point: three columns that read in order (whom, what, who gets it), the building picture as the module's
signature, colour only on data. Rules: no scrolling in a control screen (long lists page inside the panel); desktop, tablet 1024x768
and phone; right-to-left and left-to-right; loading, empty, error and ready states; visible labels on every field; a second press
before any send to many. Each UI row refreshes only its own pixel baselines, on the test server.

## 13. Acceptance criteria per area

| Area | Accepted when |
|---|---|
| Foundation | with the module off nothing changes for any existing role, route, screen or backup; with it on, a user without a `tenants.*` permission sees nothing of the list; a building-scoped holder never receives a row of another building (list, file, export, audience, id probe) |
| Structure | a wizard run on a 10-floor building produces exactly the units of its dry run; floors come from the tree and a missing floor can be added; a unit with cards cannot be removed without a move; rename keeps cards and pairings; merge moves the cards in one transaction; an import shows what will be created and which rows are wrong before anything is stored, and applying a stale preview is refused |
| Cards | a number is stored once per apartment; a list never carries a full number; "show" writes its log row before the number leaves; a change of the number revokes the card's pairings and clears its confirmation and consent |
| Gate and pairing | every test of the security document's test map passes; an unknown number and a known number are indistinguishable from outside; the limits X / Y hold under parallel pairing; revoke and sign-out end access on the next request |
| App link | a link names a building and nothing else; replacing it kills the old one at once; the bulk send shows who will get it, who got it and did not install, and who cannot get it; the printed sheet carries the same link |
| Messages | the preview equals what is sent; a message reaches the app of every card in the audience and nobody else; WhatsApp goes only where the setting and the consent allow, inside the share; the notice-board item appears on the boards of that building only; a withdrawn message disappears from the app; receipts follow the setting |
| Inquiries | an inquiry appears only for those it was addressed to; a reply reaches the resident's app; "open a ticket" creates one ticket through the single ticket-creation path and is absent while the tickets module is off; the resident sees "in handling" and the close |
| Payments | a demand creates one row per unit of its audience; "I paid" moves the unit to "reported" and only an approval moves it to "paid"; a resident sees only their own apartment; the committee sees per the setting; the export matches the screen |
| Resident file | the six parts show the same facts as their source screens; every edit appears in the history with "from -> to"; every reveal and export appears in the log and in the audit log; the committee sees exactly what the settings allow; long lists page without scrolling |
| Residents' page | pairing, home, inquiry and payments work in Hebrew and English on a phone-sized screen; a switched-off feature has no tab; offline shows saved content; the bundle contains no operator module |
| Android app | installs beside the operator app; opens only its gate; keeps the credential out of the page; refuses an update that fails any check of 10.4; a release build is impossible without the owner's key |
| Privacy | the consent question appears once; an opt-out stops WhatsApp before the next send; the retention pass deletes exactly what is due; a resident who left is purged after the period and old rows show "former resident"; an export contains only that person's data |
| Notice board | with the module off the rail and the notice board are byte-for-byte today's; with it on, a `notices.*`-only user works as before inside the tab; old addresses still open |

Every row also carries: backend tests for its rules, unit and browser specs for its screens, both languages, the three screen sizes,
and a change note with real results (`NOT_RUN` where a check did not run).

## 14. Risks

| Risk | Severity | Control |
|---|---|---|
| A new surface open to the internet, with hundreds of paired phones | high | a separate route family with no operator route; denied by default; rate limits before any read; a dedicated security review before every release that touches it; off until switched on |
| The shared WhatsApp number is restricted because of residents' broadcasts, and tickets and notifications lose it too (a consequence of decision Q2) | high | app first; the share; the preview with counts and time; urgent is a separate permission; the two uses can be moved to another number or, in phase 2, to another channel without a code change |
| A phone number moved to another person, or a resident left and was not removed | medium | the code goes only to the number on the card; changing the number or removing the card ends pairings; a new pairing is shown to the management and to the card's other phones; expiry for tenants; idle revoke; a quarterly reminder to go over the cards |
| The resident file gathers sensitive data in one place | medium | full file for the management only; reveals fetched one at a time and logged; exports logged; the log cannot be edited |
| Committee abuse | medium | building scope; settings that the management turns off in one press; the committee never sees another building; every action logged |
| The install warning scares residents; more taps than counted | medium | the download page with honest steps; measured on three real phones in the first week of the Android row; the store remains an option |
| A forged package or a look-alike link | medium | separate key; same-origin download with hash and same-signer checks; the link always comes from the building's own number; a link can be replaced |
| Platform rules for apps installed outside the store (developer verification) | to check | one hour of checking before the Android row starts; if needed, the owner registers as a developer without a store listing (section 18) |
| Privacy law | medium | minimum data; everything on site; a legal review before the first real building (controller, notice text, the status of WhatsApp messages) - not legal advice |
| Half the residents use an iPhone | medium | the same page in the browser from the first version, with a shorter pairing lifetime and no door card later |
| Support load: "I did not get a code" | low | the card shows when a code was asked for and whether it left; a new code in one press |
| Drift toward bookkeeping | low | written boundary: tracking only |
| Many rows touching shared files (rail, wire generator, backup lists, text catalogues) | medium | CORE owns the shared registrations and leaves one line per later row; the list of expected merge points is in section 15.4 |

## 15. The rows of phase 1A

### 15.1 Graph

```
CORE -> WA, STRUCT, RESIDENTS, BOARD
CORE, WA -> GATE
GATE -> PAGE
CORE, WA, GATE -> MSG
GATE, WA, RESIDENTS -> LINK
GATE, PAGE -> INBOX, PAY
GATE, PAGE, LINK -> ANDROID
RESIDENTS, MSG, INBOX, PAY -> FILE
GATE, PAGE, MSG, INBOX, PAY -> PRIVACY
```

| Wave | Rows that can run in parallel |
|---|---|
| 1 | CORE |
| 2 | WA, STRUCT, RESIDENTS, GATE, BOARD |
| 3 | PAGE, MSG, LINK |
| 4 | INBOX, PAY, ANDROID |
| 5 | FILE, PRIVACY |

GATE depends on WA only for sending the code: WA fixes the interface first (`services/tenants/wa.py`: `send_code(...)` and
`send_message(...)`, each returning a queued handle with an outcome callback), GATE builds against it with a fake and merges after WA.
PAGE may start in wave 2 against the wire contract of section 8.2 with fixtures and finishes after GATE. The security review of the
gate (GATE, PAGE, LINK, ANDROID and the gate routers of MSG, INBOX, PAY, PRIVACY) is a release condition, not a row.

### 15.2 Rows

| Id | Title | Depends on | Migration |
|---|---|---|---|
| `TENANTS-CORE-2690` | Foundation: units and cards model, activity log, settings, permissions and roles, module switch, category shell | - | 0250 |
| `TENANTS-WA-2690` | The two WhatsApp uses on the shared number: share, code allowance, consent basis | CORE | - |
| `TENANTS-STRUCT-2690` | Structure editor: wizard, per-floor edit, rename / merge / remove with a move, file import with a preview | CORE | - |
| `TENANTS-RESIDENTS-2690` | The residents screen: tree, building picture, card panel, card editing, paired phones | CORE | - |
| `TENANTS-GATE-2690` | The residents' gate and device pairing (server): building links, one-time code, device credential, sessions, limits, revoke | CORE, WA | 0251 |
| `TENANTS-BOARD-2690` | Notice board as a tab, notice-board-only mode, site kind and its vocabulary | CORE | - |
| `TENANTS-PAGE-2690` | The residents' page: own bundle, pairing screens, home frame, settings, offline, both languages | GATE | - |
| `TENANTS-MSG-2690` | Messages: audience, preview, delivery to app / board / WhatsApp, receipts, reminder | CORE, WA, GATE | 0252 |
| `TENANTS-LINK-2690` | The app link: per-building link, send to one or many, printed sheet, download page, release offer | GATE, WA, RESIDENTS | 0255 |
| `TENANTS-INBOX-2690` | Inquiries: resident side, inbox, replies, turn into a ticket | GATE, PAGE | 0253 |
| `TENANTS-PAY-2690` | Payment tracking: demands, per-apartment state, "I paid", approval, reminders, export | GATE, PAGE | 0254 |
| `TENANTS-ANDROID-2690` | The residents' Android app: flavor, credential storage, single origin, self-update checks, signing configuration | GATE, PAGE, LINK | - |
| `TENANTS-FILE-2690` | The resident file and the apartment file: six parts, history, logged reveal, export | RESIDENTS, MSG, INBOX, PAY | - |
| `TENANTS-PRIVACY-2690` | Consent question, opt-out, retention pass, purge, "my data" export and erasure, backup rules | GATE, PAGE, MSG, INBOX, PAY | 0256 |

0257-0259 stay spare inside the block (a follow-up of any row asks the lead for one).

### 15.3 Files, acceptance and tests per row

**`TENANTS-CORE-2690`** - *files:* `migrations/0243_tenants_core.sql`; `services/tenants/` (new package: `model.py`, `store.py`,
`settings_doc.py`, `access.py`, `activity.py`, `scope.py`); `routers/tenants.py`; `wire/tenants.py`; `roles.json`,
`services/rbac_admin.py` texts; `services/backup.py` lists; the wire generator's module list; frontend `src/tenants/` shell
(`tenants-index`, the shared building-picture component, styles), the rail entry behind the switch, the settings page.
*Acceptance:* section 13 "Foundation" and "Cards" (server side). The activity writer is the single function every later row calls; the
file-part registry and the gate-router registry exist as empty interfaces. *Tests:* `tests/test_tenants_core_2690.py` (model,
constraints, scope, settings bounds, permissions matrix, module-off silence, backup lists), `frontend/tests/unit-tenants-core-2690.spec.ts`.

**`TENANTS-WA-2690`** - *files:* `services/tenants/wa.py` (the two uses, registration through `messaging_runtime.register_uses`, the
share check, the code allowance), the smallest possible change in `services/messaging_accounts.py` for a per-use share (single owner
of that file for this module), the messaging-channel settings card texts. *Acceptance:* the share holds under parallel senders; a
code overtakes queued broadcasts and expires after two minutes; unmapped uses resolve to the notifications / tickets number; the
handlers' allow-list does not block a card with consent and does block nothing else differently than today. *Tests:*
`tests/test_tenants_wa_2690.py`; the existing pacing tests stay green.

**`TENANTS-STRUCT-2690`** - *files:* `services/tenants/structure.py`, `services/tenants/importer.py`, `routers/tenants_structure.py`,
`wire/tenants_structure.py`, frontend `src/tenants/tenants-structure.ts` and the import dialog. *Acceptance:* section 13 "Structure".
*Tests:* `tests/test_tenants_structure_2690.py`, `tests/test_tenants_import_2690.py` (encodings, bad rows, formula-like cells stored
as text, size caps, stale preview), `frontend/tests/evidence-tenants-structure-2690.spec.ts`.

**`TENANTS-RESIDENTS-2690`** - *files:* frontend `src/tenants/tenants-residents.ts`, the card panel and editor; server only where a
card route needs a field for the screen. *Acceptance:* section 13 "Cards" (screen side); the paired-phones list renders the GATE
route's answer and is empty-state safe before GATE merges. *Tests:* `frontend/tests/evidence-tenants-residents-2690.spec.ts`, unit spec.

**`TENANTS-GATE-2690`** - *files:* `migrations/0244_tenants_gate.sql`; `services/tenants/gate_*.py` (`gate_app`, `gate_links`,
`gate_pairing`, `gate_devices`, `gate_session`, `gate_limits`); the listener start condition and the gate route family in the public
listener's edge and runtime (smallest change, with the uniform "not found" per family); `routers/tenants_devices.py`;
`wire/tenants_gate.py`. *Acceptance:* the security document in full for the server. *Tests:* `tests/test_tenants_gate_2690.py`,
`tests/test_tenants_gate_attacks_2690.py` (the test map), and the public listener's existing isolation tests stay green.

**`TENANTS-BOARD-2690`** - *files:* the rail and router entries for the category and the notice-board tab, redirects of the old
address, `site.kind` setting and the vocabulary keys. *Acceptance:* section 13 "Notice board"; commercial and mixed wording.
*Tests:* `frontend/tests/evidence-tenants-board-2690.spec.ts` (module off = unchanged pixels of the notice board; `notices.*`-only user),
`tests/test_tenants_board_2690.py`.

**`TENANTS-PAGE-2690`** - *files:* `frontend/resident.html`, `frontend/src/resident/` (frame, pairing, home frame, settings, offline
store, text catalogue he / en, the section registry), the build entry and output folder, the bundle-separation test. *Acceptance:*
section 13 "Residents' page". *Tests:* `frontend/tests/unit-resident-2690.spec.ts`, `frontend/tests/evidence-resident-2690.spec.ts`,
the repository test that neither bundle contains the other's modules.

**`TENANTS-MSG-2690`** - *files:* `migrations/0245_tenants_messages.sql`; `services/tenants/messages.py`, `audience.py`,
`delivery.py`; `routers/tenants_messages.py`; `services/tenants/gate_messages.py` (its gate router); `wire/tenants_messages.py`;
frontend `src/tenants/tenants-messages.ts`; `src/resident/section-messages.ts`. *Acceptance:* section 13 "Messages". *Tests:*
`tests/test_tenants_messages_2690.py`, `frontend/tests/evidence-tenants-messages-2690.spec.ts`.

**`TENANTS-LINK-2690`** - *files:* `migrations/0248_tenants_link.sql`; `services/tenants/link_send.py`, `app_release.py`;
`services/tenants/gate_download.py` (download page, release offer, package file); `routers/tenants_link.py`; frontend
`src/tenants/tenants-invite.ts`, `src/resident/download-page.ts`, the printable sheet. *Acceptance:* section 13 "App link"; the package
is served only when its sidecar validates and it is release-signed. *Tests:* `tests/test_tenants_link_2690.py`,
`frontend/tests/evidence-tenants-invite-2690.spec.ts`.

**`TENANTS-INBOX-2690`** - *files:* `migrations/0246_tenants_inquiries.sql`; `services/tenants/inquiries.py`, `gate_inquiries.py`;
`routers/tenants_inquiries.py`; `wire/tenants_inquiries.py`; frontend `src/tenants/tenants-inbox.ts`, `src/resident/section-inquiries.ts`.
*Acceptance:* section 13 "Inquiries". *Tests:* `tests/test_tenants_inquiries_2690.py` (addressing, photo intake, ticket creation
through the single path, tickets module off), browser spec.

**`TENANTS-PAY-2690`** - *files:* `migrations/0247_tenants_payments.sql`; `services/tenants/payments.py`, `gate_payments.py`;
`routers/tenants_payments.py`; `wire/tenants_payments.py`; frontend `src/tenants/tenants-payments.ts`, `src/resident/section-payments.ts`.
*Acceptance:* section 13 "Payments". *Tests:* `tests/test_tenants_payments_2690.py` (states, money as integers, visibility), browser spec.

**`TENANTS-ANDROID-2690`** - *files:* `mobile/android-shell/` (the two flavors, a `resident` source set, the signing configuration
that reads from the environment), `docs/operations/` guide for the residents' app, the building hand-off experiment's result in the
change note. *Acceptance:* section 13 "Android app". *Tests:* JVM unit tests of the origin rule, the update checks and the credential
store; the build of both flavors on the test server; the phone matrix (three phones) is a recorded manual check and stays `NOT_RUN`
until the owner provides the phones.

**`TENANTS-FILE-2690`** - *files:* `services/tenants/file.py` (the parts through the registry), `routers/tenants_file.py`,
`wire/tenants_file.py`, frontend `src/tenants/tenants-file.ts`. *Acceptance:* section 13 "Resident file". *Tests:*
`tests/test_tenants_file_2690.py` (visibility matrix management / committee per setting, reveal ordering, export content, paging),
browser spec.

**`TENANTS-PRIVACY-2690`** - *files:* `migrations/0256_tenants_privacy.sql`; `services/tenants/privacy.py`, `retention.py`,
`gate_privacy.py`; the janitor registration; `routers/tenants_privacy.py`; the consent screen of the page; the inbound opt-out hook.
*Acceptance:* section 13 "Privacy". *Tests:* `tests/test_tenants_privacy_2690.py` (each retention clock, purge tombstone, export
allow-list, inbound can only withdraw, backup never carries pairings).

### 15.4 Expected merge points

Rail and router registrations, the wire generator's module list, `roles.json` and the permission texts, the backup lists, the English
error-text catalogues, the generated English language file, the API inventory and the janitor list. CORE adds the module's entry to
each; a later row adds one line. Migration numbers are contiguous only on the integrated train (the sequence tests are expected red
on a row branch, as for other rows in flight).

## 16. Migration block

**0250-0259 are reserved for this module.** At the time of writing the released schema ends at 0239; 0240 is free and 0241-0243 are
taken or reserved by rows of the 2.67 / 2.68 trains. 0244-0249 are left for those trains and for anything that ships before this
module. Assignment inside the block: 0250 CORE, 0251 GATE, 0252 MSG, 0253 INBOX, 0254 PAY, 0255 LINK, 0256 PRIVACY, 0257-0259 spare.
All migrations are additive (new tables and indexes only; no existing table is rebuilt). If the released sequence has not reached 0249
when this module ships, the lead renumbers the block at train time, as is done for other rows; the row notes must therefore not be
installed on a database that is meant to be kept.

**Train numbering (RELEASE-2690-TRAIN, 2026-12-16):** the 2.67 train ends at 0242 and the release check requires a contiguous
sequence, so the train renumbered the block in its order: CORE 0243, GATE 0244, MSG 0245, INBOX 0246, PAY 0247, LINK 0248 (file names
above follow). PRIVACY takes the next free number when it joins. If 2.67 gains a migration first, the block moves again.

## 17. Open checks that are not rows

* **Legal review** before the first real building: who the controller of the residents' list is (the management company or the
  building's representatives), the notice text shown when the data is collected, whether a pairing code needs stored consent, the
  status of residents' WhatsApp messages under the direct-marketing rules, and the retention defaults. Nothing here is legal advice.
* **Security review** of the gate before the first release (section 15.1).
* **Phone check** of the install path on three different Android phones and one iPhone.
* **The platform's rule for apps installed outside the store** - to be read from its official page before the Android row starts.

## 18. Questions for the owner

Only what blocks building. Recommendation first; an unanswered question takes the recommendation.

1. **The personal code in phase 1A.** (a) *Recommended:* phase 1A builds the hidden-value mechanism (show for seconds, logged) but
   stores **no** door code; the code arrives in phase 1B from the door system, which stays its single source. (b) The card gets a
   manually typed code field already in 1A, encrypted, with the logged reveal. Reason for (a): a door code kept in two places can
   disagree, and a code at rest in a second system is a second place to protect.
2. **The package id and the neutral name of the residents' app.** The package id can never change once phones have it.
   (a) *Recommended:* id `com.smplwise.resident`, name "הבניין שלי" / "My Building". (b) Another id or name the owner gives now.
3. **Default limits.** (a) *Recommended:* X = 4 phone numbers per apartment, Y = 2 devices per number, at the limit the oldest device
   is released. (b) Other numbers. (c) At the limit: refuse and ask the management.
4. **"Per management company".** One installation serves one management company today. (a) *Recommended:* the limits and the other
   "management" settings are per installation, with a per-building override where section 6 says so. (b) A management-company object
   between the installation and its buildings already in 1A (larger; it belongs to phase 3 with several sites).
5. **The developer registration for apps installed outside the store**, if the check of section 17 shows it is or will be required:
   (a) *Recommended:* the owner registers now (it takes identity verification and may take days). (b) Wait until it is enforced.
6. **The legal review** (section 17): who orders it and when. (a) *Recommended:* in parallel with wave 2, so that the consent text is
   final before PRIVACY starts.
