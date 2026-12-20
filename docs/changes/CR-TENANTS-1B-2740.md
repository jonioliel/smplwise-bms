# CR-TENANTS-1B-2740 - Tenant Relations phase 1B without doors: the committee (2.74)

Change request for version 2.74. English, general wording; the detailed security analysis stays outside the public repository, and
this document keeps only the rules and the tests that enforce them. Precedence as in `AGENTS.md`; the security chapter for the residents'
gate (`docs/security/TENANTS_RESIDENT_GATE.md`) gains a "committee mode" section with the MODE row.

## State and next step

| | |
|---|---|
| Base | `origin/release/2710-all` 6e65fd33c |
| Status | Design approved by the owner on 15.12 (phase 1B right after the core; schedule changes immediate within a bound, with undo; sensitive items wait for approval). Section 12 lists the open questions; an unanswered question takes the recommended answer (a) |
| Rows | `TENANTS-COMMITTEE-SCREEN-2740` (this row's code, built), `TENANTS-COMMITTEE-MODE-2740`, `TENANTS-COMMITTEE-SCHEDULES-2740`, `TENANTS-WISKEY-GRANTS-CONTRACT-2740` |
| Next step | MODE and the operator half of SCHEDULES start from the SCREEN branch; each code row needs the security review before its merge; the public-surface review compares the gate's surface with 2.71 |

## 1. What and why

**Today (2.69 to 2.71).** A committee works from a computer: a remote user with the `tenants_committee` or `tenants_treasurer` role,
bound to one building, sees what the existing settings `committee.phones`, `committee.payments`, `committee.file` and
`committee.messages` allow (a second condition, never a replacement for the permission). A card may carry the committee labels
(`committee`, `committee_chair`, `committee_treasurer`); today the label grants nothing in the residents' gate. The 1B switches
(`phase1b.door`, `phase1b.guests`, `phase1b.committee_schedules`) have been reserved in the settings since 2.69 and do nothing.

**In 2.74.**
1. The **"committee and permissions" screen** in the operator UI: who is a member (an explicit membership per card), which phones are
   approved for committee mode, what the committee may do in the building, what was done recently, and stopping committee mode in a
   building with one switch.
2. **Committee mode in the residents' page**: inquiries addressed to the committee (read, reply, close), approving "I paid" reports,
   and a message to the whole building. A separate part of the page, loaded only for a member.
3. **Schedule values exposed to the committee**: the administrator exposes one value of a schedule with a bound; a member changes it
   within the bound, with undo. A sensitive item waits for a manager's approval.
4. **A contract with the access-control vendor** for granting and revoking door access and guest codes: a document, schemas and
   examples. No code that reaches a door.

**Not in 2.74.** The door card in the app, granting access from the unit card, guest invitations and remote opening (they wait for the
contract and the vendor's package); opening a payment demand, editing residents, urgent messages and messages to floors or units from
the phone (they stay on the computer); exposing days of a schedule, sun-relative times or automations (2.74: a time of day and a
duration only); a committee changing schedule values from the computer.

**Why.** A committee that runs the building from a phone is what sells the module to house committees and small management companies.
The doors are deferred only because of the vendor dependency, so they are split out.

## 2. Design principles

1. **A label is not authority.** The committee role on a card stays a label. Authority in committee mode comes only from a membership
   row a manager enabled on the screen, for one card in one building. Without this, the upgrade would silently grant power to every card
   that was ever labelled.
2. **A phone paired by a messaging code is not enough for a committee action.** Each device is approved once for committee mode by the
   management. By default a schedule change is accepted only from the Android app, where the device signs with a hardware-backed key.
3. **The gate does not reach operator code.** A committee route in the gate writes a row in the module's tables and nothing more. A
   schedule change is carried out later by an operator-side executor that checks everything again. The gate modules' allowed-import list
   does not grow towards schedules, identity services or routers.
4. **Nothing is cached between requests.** Membership, device approval, the building's setting and the bound are read from the database
   on every request; turning something off takes effect on the next request.
5. **Fail closed.** A schedule that changed since it was exposed, an exposer who lost a permission, a bridge that did not answer, a
   step-up that is required: the change is not carried out and the item is flagged.
6. **Physical actions are tested against simulators only.** No write to a real building without the owner's explicit, task-specific
   approval.
7. **Control screens do not scroll.** Lists page. This also applies to the committee screens on the phone.
8. **No file shared by two rows.** Small registries (screen panels, parts of the gate's `/me`, gate router modules) let each row add a file
   of its own and one import line.

## 3. Security approach (summary)

The analysis covers three relationships: a committee against the management, a resident against the committee, and an anonymous client
against the public gate. The rules that follow from it are the principles above and the route protections in section 5: authority is
re-read on every request, every committee route answers the same uniform "not found" to anyone without a live seat, a member never handles
an item of their own unit, phone numbers never leave the computer in committee mode, and every committee action is in the module's activity
log and, where marked, in the installation's audit log. Remaining risks are listed in section 11.

## 4. Permissions and settings

### 4.1 New permissions (three; the module goes from 16 to 19)

| Permission | Allows | Given to | Row |
|---|---|---|---|
| `tenants.committee.manage` | Enable, suspend and end a card's membership; approve and revoke a device for committee mode; read "recently done" | `tenants_manager`, `system_admin` | SCREEN |
| `tenants.committee.expose` | Expose a schedule value to the committee, change a bound, withdraw an exposure | `system_admin` only | SCHEDULES |
| `tenants.committee.approve` | Approve or decline a waiting change; undo an applied change | `tenants_manager`, `system_admin` | SCHEDULES |

All three are checked on the building, like the module's other permissions, and all three are sensitive (never implied by a broader
grant). `expose` and `approve` **also** require the existing schedule permission on the devices of that schedule (`schedule.manage`, and
`schedule.sensitive` for a sensitive item): whoever may not edit the schedule cannot expose it or approve a change to it. No other existing
role receives a new permission; the committee's computer roles (`tenants_committee`, `tenants_treasurer`) are unchanged.

### 4.2 Reused permissions

`tenants.view`, `tenants.committee`, `tenants.inbox.committee`, `tenants.messages.send`, `tenants.payments.view`,
`tenants.payments.manage`, `tenants.configure`, `system.configure`, `schedule.view`, `schedule.manage`, `schedule.sensitive`,
`audit.read`. Their meaning is unchanged.

### 4.3 The gate has no permissions: it has a "committee seat"

A resident is not a user, so committee mode in the gate does not rest on the permission system. The authority is a **seat**: a live
membership, an approved device and the building's settings, re-read on every request. The seat answers the same questions the operator
side's viewer answers for a user at a computer, from the same settings.

| Capacity | Committee inquiries | Message to the building | Approve a payment | Change a schedule value |
|---|---|---|---|---|
| Member | yes | if `committee.messages` is on | only when `committee.payments` = the whole committee | only when `committee.schedules_by` = the whole committee |
| Treasurer | yes | as above | yes, unless `committee.payments` = nobody | as above |
| Chair | yes | as above | yes, unless `committee.payments` = nobody | yes |

### 4.4 Settings

New keys in the `tenants.settings` document:

| Key | Default | Changed by | Per building |
|---|---|---|---|
| `committee.app` committee mode in the app | off | management | yes |
| `committee.app_devices` which devices | `approved` (each device approved once); alternative `any` | administrator | no |
| `committee.app_messages_per_day` building messages from the phone per day | 2 (1 to 10) | management | yes |
| `committee.app_links` web addresses in a building message from the phone (added with TENANTS-COMMITTEE-MODE-2740, the owner's answer to its question 8, 2026-12-19) | on (kept, as before); off refuses a message whose title or body holds a web address (422 `links_not_allowed`) | management | yes |
| `committee.schedules` committee schedule changes | `off`; `immediate` (within the bound, sensitive waits); `approval` (everything waits) | administrator | yes |
| `committee.schedules_by` who in the committee changes | `chair`; alternative `committee` | management | yes |
| `committee.schedules_devices` from which device | `app`; alternative `app_and_browser` | administrator | no |
| `committee.schedules_per_day` changes per item per day | 4 (1 to 20) | administrator | no |
| `committee.undo_hours` the undo window | 24 (1 to 168) | management | no |

Reused unchanged: `committee.messages`, `committee.payments`, `committee.phones`, `committee.file`, `inquiries.address`,
`payments.paid_mark`, `messages.confirm_over`.

The old key `phase1b.committee_schedules` (boolean, management) is replaced by `committee.schedules`. A stored "on" is read once as
`approval`, a stored "off" as `off`, including a building's own value. The old key was a management key and the new one is the
administrator's, so the upgrade never produces `immediate`, the one value without a manager in the loop (security review F5, F2). `phase1b.door` and `phase1b.guests` are untouched.

"Stopping committee mode in a building" is not a new mechanism: it writes `committee.app = off` for that building through the existing
settings route, and is recorded like any settings change.

## 5. New API routes and their protections

### 5.1 Protections on every committee route of the gate

1. The closed route table, the request shape, the limiter before the body is read, a body of at most 16 KiB, no query string, answers
   `{"code": ...}`. All exist in the gate today.
2. The session in its header; the device and the cards are read again on every request.
3. **The committee seat**, re-read on every request: the module and the gate are on, `committee.app` is on for the building, the card has
   an active membership, the device is approved (per `committee.app_devices`). Any of them missing: the uniform 404.
4. Every write goes through the gate's write-once path with a client request id.
5. An id from the client only selects among the rows of the seat's building.
6. Additional limits per device and per building.
7. A member does not handle an item of their own unit (an inquiry they opened, a payment of their unit): 409 `own_item`.
8. No queued offline write: a committee action sent late would act on stale state.

### 5.2 Gate: committee mode (row MODE, 14 routes)

Under `/r/api/c/`: register the device for committee mode; the home counts; the committee's inquiries (list, page, one conversation,
reply, close, a photo); payment demands (list, per unit, approve or reset a report); a building message (preview, send, list). The gate's
`/r/api/me` gains a `committee` field only for a card with a membership. No answer carries a phone number; the resident sees "the
committee", never a member's name.

### 5.3 Gate: schedule values (row SCHEDULES, 4 routes)

Under `/r/api/c/items`: list the building's exposed items; set a value (`{from, to}`, `from` must be the current value, `to` within the
bound and on the step; the answer is 202 with a state, never "done" before the executor finished); undo the last change within the window
and only if it is still the current value; withdraw a waiting request. These routes write a change row and nothing more.

### 5.4 Operator UI: committee and permissions (row SCREEN, 7 routes under `/api/v1`)

| Route | What | Permission and protection |
|---|---|---|
| `GET /tenants/committee` | Members, devices, what is allowed (the effective settings), counts | `tenants.committee.manage` on the building, or `expose` / `approve` to read only; the module switch comes first (404) |
| `POST /tenants/committee/members` | Enable a membership for a card | `manage`; the card is live and in the same building; one live membership per card; the existing step-up hook (off by default; TENANTS-COMMITTEE-STEPUP-2740) |
| `PATCH /tenants/committee/members/{member_id}` | Capacity, suspend, resume | `manage`; the row's revision; a resume or a rise in rank (member < treasurer < chair): the existing step-up hook (off by default; TENANTS-COMMITTEE-STEPUP-2740) |
| `DELETE /tenants/committee/members/{member_id}` | End | `manage`; also revokes the device approvals |
| `POST /tenants/committee/devices/{device_id}/approve` | Approve a device for committee mode | `manage`; the device is active and belongs to the card's number; the existing step-up hook (off by default) |
| `POST /tenants/committee/devices/{device_id}/revoke` | Revoke | `manage` |
| `GET /tenants/committee/activity` | "Recently done", paged | `manage`; the building's log rows, content-free |

The switches in the screen's middle column are written through the existing settings route, with its existing "who changes" rule.

### 5.5 Operator UI: schedule values (row SCHEDULES, 10 routes)

Under `/api/v1/tenants/committee/`: the building's exposed items; candidates to expose (only schedules the caller may manage, fully
understood by the system and not in a forbidden class); an exposure preview; expose; change a bound, name or pause; withdraw; the changes
list; approve, decline (a reason from a closed list) and undo. Exposing, approving and undoing also require `schedule.manage` (and
`schedule.sensitive` for a sensitive item) on every device of the schedule.

In total: 17 operator routes and 18 gate routes. The route inventory (`scripts/api_inventory.py`) is refreshed by every row.

### 5.6 How a schedule change is carried out

1. The gate records a change row as `queued` (or `waiting_approval` when the item is sensitive or the setting is `approval`).
2. The executor - an operator-side module outside the gate's import list - takes a `queued` row right after its transaction closes and
   checks everything again: membership, device, setting, live item, the slot's fingerprint, the bound, the limits, sensitivity.
3. An immediate change runs on the standing authority of the manager who exposed the item. The executor checks that this user is still
   active and still holds `tenants.committee.expose` and `schedule.manage` on the devices; if not, the item becomes "needs re-exposure" and
   the change fails. An approved change runs on the approver's authority.
4. The edit itself goes through the existing schedule update path with all its checks. A required step-up or alarm code cannot be typed by
   anyone, so an immediate change fails closed and moves to approval.
5. An unknown result from the bridge is never retried blindly: the schedule is read again and the decision follows what is found.
6. The page polls the item and shows "saved" only after `applied`.

## 6. Data model and migrations

Numbers are provisional; the final numbers are set at merge time by the train's order.

| Provisional | Row | Content |
|---|---|---|
| 0254 | SCREEN | `tenant_committee_members` (card, building, capacity member / chair / treasurer, state active / suspended / ended, who enabled it and when, end reason, revision; one live membership per card). `tenant_committee_devices` (device, membership, state pending / approved / revoked, who decided and when, end reason). |
| 0255 | MODE | Added columns only: the authoring membership of an inquiry reply, the channel of a building message, the channel of a payment decision. No table rebuild. |
| 0256 | SCHEDULES | `tenant_committee_items` (an exposed value with its bound, step, names, sensitivity, state and revision) and `tenant_committee_changes` (requests and changes, forward-only states, a trigger refuses deletion outside retention). |
| none | CONTRACT | No migration. |

Final numbers (RELEASE-2740-TRAIN, `docs/changes/RELEASE-2740-TRAIN.md` section 3): 2.73 took 0254 and 0255, so SCREEN's
migration is **0256** (`0256_tenants_committee.sql`); TENANTS-UNIT-KIND-PARKING-2740 (outside this request) merged next and took
**0257**; SCHEDULES keeps its branch's **0258** (`0258_tenants_committee_items.sql`); MODE, if it adds its migration, takes the next free
number when it joins the train.

* **Retention**: changes and requests follow `retention.activity_months`. A membership is deleted with its card's purge; device approvals
  go with their membership.
* **Backup and restore**: memberships are carried. Device approvals never are (like the pairings). After a restore every live
  membership is suspended (one whose card is gone or now in another building ends), with its log row, so a membership ended after the
  archive cannot come back by itself and no seat opens before a manager resumes it; `committee.app` returns with the settings document.
  Exposed items are carried, but after a restore they all need re-exposure and open requests expire: a schedule id from one installation
  proves nothing in another (security review F5, F1).
* **The card hook**: `phone_changed` revokes the device approvals and suspends the membership (a new number may be another person; a
  manager resumes it - F3); `moved` and `removed` end the membership; all in the card's transaction. A floor moved to another building
  ends the memberships of its cards in the move's transaction (F4). A device that leaves its live state loses its approval in the same
  statement (a trigger); the device's end path writes the committee log row for it (F5).

## 7. Audit and activity log

New words in the module's closed activity vocabulary. **A** = also written to the installation's audit log, in the same transaction.

| Event | Word | A |
|---|---|---|
| Membership enabled, changed, suspended, ended (with its reason) | `committee.member_added` / `member_changed` / `member_ended` | A |
| A device asked for committee mode, was approved, revoked | `committee.device_asked` / `device_approved` / `device_revoked` | A |
| A building message from the phone (id and counts) | `committee.message_sent` | A |
| An inquiry reply or close in committee mode | `inquiry.replied` / `inquiry.closed` with `by: member` | |
| A payment report approved or reset in committee mode | `payment.approved` / `payment.reset` with `via: app` | |
| A value exposed, bound changed, exposure withdrawn, item broken | `committee.item_exposed` / `item_changed` / `item_withdrawn` / `item_broken` | A |
| A change requested | `committee.change_requested` | |
| A change applied, declined, failed, undone, expired | `committee.change_applied` / `change_declined` / `change_failed` / `change_undone` / `change_expired` | A |
| Attempts outside the bound or above a limit | one row per window and kind (`committee.limited`), like the limiter's rows | A |

* Details carry ids, closed words, counts and a "from -> to" of a time. Never a name, a number, or the text of a message or reply.
* The existing audit row of a schedule edit is written as usual and gains `via: tenants.committee` with the item, change and membership
  ids, so a reader of the schedule log sees that the manager it is recorded under did not perform it personally.
* Permission refusals on the operator routes are recorded as usual (the audited 403).
* In the resident file's activity section, the committee actions of that card appear.
* Settings changes: the existing audit, "from -> to".

## 8. The residents' page: a separate part with its own ceiling

* The main bundle of the residents' page has very little headroom left, so committee mode is a part loaded by a dynamic import, only when
  `/me` carries `committee`. The main bundle keeps a short registration only. The MODE row depends on the row that frees room in the main
  bundle first.
* Ceilings: the main bundle keeps its ceiling, measured on the files `index.html` references. The committee part gets a ceiling of its
  own (proposed 16 KiB gzip for all its files, MODE alone 12 KiB), confirmed by a first measurement.
* Owner decision 2026-12-20: the committee part's ceiling is raised to 18 KiB gzip (measured 17,183 B in the 2.75 train); MODE alone stays 12 KiB.
* To be measured, not assumed: whether a dynamic import with a stylesheet pulls the bundler's preload helper into the main bundle.
* The part is served from the same assets path and naming rule; it is static, public code with no data.
* Tabs: home, inquiries, payments, committee, settings (five, exactly the ceiling).
* No scrolling: every committee screen fits 360x640; lists of five rows with paging; one schedule item per view.
* The Android app loads the page from the gate, so the app package does not change.

## 9. The "committee and permissions" screen

* A new tab in the category, `#/tenants/committee`, shown to whoever holds `manage`, `expose` or `approve` on some building. Not shown to a
  committee member who signs in at a computer. On a commercial site the tab and the words say "representatives" instead of "committee",
  through the existing vocabulary.
* Three columns with no scrolling at 1440x900 and 1024x768; three steps on a phone.
  1. **The committee**: members with their capacity and the state of their phones, adding a member from the building's cards, and
     "recently done" (paged; five rows where the window holds them, three on a 1024x768 window or a phone; `manage` only).
  2. **What the committee may do**: the switches are the building's settings, one group at a time (on the phone / residents / schedules /
     access). Next to each switch, who may change it; a switch this user
     may not change is locked and says who may. The door rows are locked, with an explanation.
  3. **Items the committee may change**: a panel the SCHEDULES row adds; until then, "no exposed items".
* Two capabilities shown in the mockup ("adding and updating residents", "opening payment demands") are permissions of a computer role,
  not settings, so they are shown read-only with a link to the roles screen, not as switches.
* Hebrew and English.

## 10. The rows

### 10.1 Order and dependencies

```
wave 1:  SCREEN                 CONTRACT (documents, independent)
wave 2:  MODE (after SCREEN and after the main-bundle headroom row)
         SCHEDULES, the operator half (after SCREEN)
wave 3:  SCHEDULES, the gate and page half (after MODE)
```

A late row moves to 2.75; the train does not wait. SCHEDULES is the likely candidate.

### 10.2 TENANTS-COMMITTEE-SCREEN-2740

New files: the migration, `services/tenants/committee.py` (membership, device approval, the committee seat and its rules),
`routers/tenants_committee.py`, `wire/tenants_committee.py`, the screen (`frontend/src/tenants/tenants-committee.ts`,
`committee-logic.ts`, `committee-api.ts`, `committee-words.ts`, `committee-panels.ts` - the panel registry) and its texts in both
languages. Small edits: the three permissions, roles and permission texts, the settings keys, the activity words, the gate router module
names `gate_committee` and `gate_committee_items` (so the next rows do not edit the registry), backup lists, retention, the tab, the
settings labels. Acceptance: after an upgrade no card is a member and no device is approved; a manager enables, approves, suspends and
ends, each step logged; the screen does not scroll at the three sizes, also with worst-case data; a switch the user may not change is
locked and names who may; the door rows are locked; the module's existing tests stay green. Details and results:
`docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md`.

### 10.3 TENANTS-COMMITTEE-MODE-2740

The gate router and seat, the committee part of the residents' page, the column-only migration. Shared files (`inquiries.py`,
`payments.py`, `messages.py`) learn to accept a committee seat beside the operator viewer - a merge point with the 2.73 rows. Tests: the
uniform 404 for every missing seat condition; `/me` carries `committee` only for a member; the payment matrix by setting and capacity;
`own_item`; idempotent approval; the message rules; no phone number in any answer; an attack file for the gate's import list, query
strings, oversized bodies, client flags and guessed ids; the page's bundle ceilings; evidence at 360x640 and 412x915.

### 10.4 TENANTS-COMMITTEE-SCHEDULES-2740

Exposure, bound, fingerprint and sensitivity (`committee_items.py`, as pure as possible), the executor (deliberately outside the
`tenants` package so gate modules cannot import it), the operator routes, the four gate routes, the third panel and the phone control.
Every test runs against the scheduler and bridge simulators; a lab trial is NOT_RUN and waits for the owner's explicit approval.

### 10.5 TENANTS-WISKEY-GRANTS-CONTRACT-2740

A contract only: no runtime module, no call to the vendor, no route. The document, the schemas (grant request, grant state, revoke, guest
code, refusal codes) and fixtures; a test that every valid example passes its schema and every refusal example fails on exactly the field
it shows; that no shape Arx stores carries a code field; and that no module under `services/tenants` imports the vendor's modules.

### 10.6 Expected merge points

* `registry.py`, `model.py`, `settings_doc.py`, `activity.py`: only SCREEN edits them.
* The gate application: only MODE.
* `inquiries.py`, `payments.py`, `messages.py`: MODE, against the 2.73 rows.
* The residents' page unit spec: MODE, against the headroom row.

## 11. Risks

| Risk | Severity | Handling |
|---|---|---|
| A schedule change is a physical action | high | simulators only; fail closed; forbidden classes; sensitive always waits; security review required |
| An exposer's standing authority behind an immediate change | high | re-checked on every execution; fallback ready: everything waits for approval in 2.74 (question 6) |
| A new public surface with consequential writes | high | the seat on every request; approved devices; uniform 404; public-surface review |
| The residents' page bundle ceiling | medium | a separate part; dependency on the headroom row; measure before building |
| Schedule: four rows in one train | medium | SCHEDULES moves to 2.75 if needed; SCREEN and MODE stand without it |
| `payments.py` conflict with 2.73 | medium | MODE is cut after the rebase, or agrees the signature in advance |
| Parallel migration numbers | low | provisional; set at merge |
| No fixed package from the access-control vendor | medium | the row is a contract only; nothing in 2.74 depends on the vendor |
| A chair without an Android phone cannot change a schedule | medium | a setting the administrator may open (question 2) |
| Many settings and combinations | medium | a test per setting and for the main combinations; closed defaults |

## 12. Questions for the owner

The recommendation is always (a); an unanswered question takes the recommendation. Until the owner answers, the rows are built on (a).

1. **Who is a committee member in the app?** (a) only a card a manager enabled on the screen; the label alone grants nothing. (b) every
   card whose role is a committee role, automatically.
2. **From which phone?** (a) each phone approved once by the management; schedule changes only from the Android app. (b) as (a), and also
   from a browser. (c) any paired phone, no approval.
3. **The residents' page weight.** (a) committee mode as a separate part loaded only for a member, with its own ceiling, after freeing room
   in the main bundle. (b) raise the whole page's ceiling.
4. **A building message from the phone.** (a) the whole building only, not urgent, at most two a day, with a preview and confirmation.
   (b) also floors and units and urgent, as on the computer.
5. **Residents' phone numbers in committee mode on the phone.** (a) not shown on the phone in this version; only on the computer, per the
   existing setting. (b) masked with a logged "show".
6. **On whose authority does an immediate change run?** (a) the exposing manager's, re-checked on every change; if lost, the item stops.
   (b) in 2.74 every change waits for approval.
7. **Which values can be exposed now?** (a) time of day and duration; days in the next version. (b) days too.
8. **Who in the committee changes a schedule?** (a) the chair only, with a setting that widens it to the whole committee. (b) every member.
9. **What may never be exposed?** (a) alarm, siren and locks: never; door, gate and garage: only with a manager's approval for each
   change. (b) the administrator decides per item.
10. **A member and their own unit.** (a) does not approve their unit's payment or answer their own inquiry; it goes to another member or
    the management. (b) allowed.
11. **Limits.** (a) up to 4 changes per item per day; undo within 24 hours. (b) other numbers.
12. **The vendor contract.** (a) use the existing grants channel and hand the vendor one complete instruction. (b) a new channel for
    tenants.
13. **Does a committee change schedule values from the computer?** (a) not in this version; only from the app. (b) yes.
14. **A real trial.** (a) 2.74 is tested against simulators only; after the security review, one lab trial on one lighting schedule with
    the owner's explicit approval. (b) no lab trial before the first site.

## 13. Not verified by this document

* Bundler behaviour for a dynamic import with a stylesheet, and the real weight of the registration in the main bundle.
* Whether the schedule update path accepts an identity built without a live request in all its branches (limits, step-up): checked at
  the start of SCHEDULES.
* The vendor's ability to read back a personal code and to issue guest codes.
* The mockups were drawn before these decisions and do not match everywhere (for example the switches of section 9).
