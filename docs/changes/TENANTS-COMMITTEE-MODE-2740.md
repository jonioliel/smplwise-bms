# TENANTS-COMMITTEE-MODE-2740 - committee mode on the residents' page (Tenant Relations 1B, 2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-MODE-2740`, from `origin/pilot/TENANTS-COMMITTEE-SCREEN-2740` 5f65b409c, with `origin/release/2720-all` 8449ef1a9 merged in (`7d7bfcda4`) |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 4.3, 5.1, 5.2, 7, 8 and 10.3; the card `management/tasks/TENANTS-COMMITTEE-MODE-2740.md` |
| Status | **Built; security review: approved with fixes** (independent review of 2026-12-19 at `cc25139e5`; the fixes are `9468b6113` tests and `147dd955e` code, section "Security review" below). **The owner's answer to question 8** (links kept, a building setting) is built: tests `ddd489b98` and `1f2fec8ca` first, code `5a00b9a56` (section "Links in a phone message" below). **The re-check of the links setting** (2026-12-20, approved with fixes): LK1-LK4, LK6 and LK8-LK10 fixed before the merge, tests `5e4ea85df` first (section "Re-check of the links setting" below). The server tests were committed before the code (`14fcec0e5`, code `7c014bddc`); every number under "Tests" is from a real run on the PC through the heavy-job limiter, and the re-check's fixes (RM1-RM4, tests `33067b290`, code `10aecfb4a`) from a real run on the test server |
| Migration | **None.** The member is recorded by reference (`member:<id>`) in columns that exist; nothing new is stored. (The brief's provisional number 0257 is not used) |
| Owner questions | CR section 12: built on recommendation (a) of each (Q3: a separate part with its own ceiling; Q4: the whole building, not urgent, two a day, preview and confirmation; Q5: no phone numbers on the phone). New questions of this row: section "Questions" (question 8 answered by the owner on 2026-12-19: keep links, and a setting can turn them off) |
| Next step | 1. **merge condition**: this row enters a train only after STEPUP's S1 fix `faf3c9dc0` (review C1, re-check RM4; already so in `train/2740-all`); 2. the train merges it after SCREEN (merge points below); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## What changed

### Server

* **`services/tenants/gate_committee.py`** - a gate router of its own (feature `committee`, named by `registry.GATE_ROUTER_MODULES`
  since SCREEN), 14 routes under `/r/api/c/` (the table is at the top of the module): asking for the phone's approval, the home counts,
  the committee's inquiries (list, page, one conversation, reply, close, a photo), the payment demands (list, a page of rows, approve or
  send back a report), a message to the whole building (preview, send, the last ones). The router holds no SQL (the routers' SQL ratchet).
  Its request limits are the gate's own (`gate_rules`): 1 KiB for the device, close and decision bodies, 8 KiB for a message.
  The phone's preview token keeps the operator's shape (`<plan hash>.<16 hex>`), but its nonce is signed for the member and the plan
  (an HMAC under the gate's module key; review P1), so a send needs a token that this member's own preview handed out.
* **`services/tenants/gate_committee_store.py`** - every statement of the router: the **place** of a session (the first card with an
  active, live membership of its building whose `committee.seat()` is open; else, where the building's `committee.app` is on and
  approval is needed, `ask` or `pending`), asking for an approval (a `pending` row in `tenant_committee_devices`, once), the inquiry
  counts and pages (addressed to the committee, the seat's building, not closed, new first), the revision-guarded answer and close,
  the demands and their rows (reported first; the latest report's means, never its reporter or note), the revision-guarded approval
  (only from `reported`; paid via `approval`, decided by the member's reference) and reset, and the day's message count.
* **`gate_app.py`** - `/r/api/me` carries `committee` (`state` on / ask / pending, `capacity`, `can`) only when the committee router is
  merged and the session's place exists; read on the same request, like every committee route.
* **`wire/tenants_resident.py`** - `ResidentCommittee`, `ResidentCommitteeCan`, `ResidentMe.committee`; the generated
  `frontend/src/api/generated/wire-tenants-resident.ts` regenerated (`scripts/gen_wire_types.py`).
* **No migration.** A member is recorded as `member:<id>` in columns that exist (`author_ref` of an inquiry message, `opened_by` /
  `closed_by`, `decided_by` of a payment row, `author_id` of a message with `author_kind` `committee`). An answer's author name is empty,
  so the resident's page shows "the committee" and an erasure has no member name to reach.
* **Shared files are not edited**: `inquiries.py`, `payments.py`, `messages.py` and `routers/tenants_committee.py` are unchanged (the CR
  expected the shared services to accept a seat; the store reads and writes the same tables directly instead, through the gate's own
  helpers `gate_inquiry_store`, `gate_payments`, `messages.create` / `dispatch`, `delivery`, `audience`). The import allow-list test of
  the gate modules allows `gate_committee.py` exactly `committee`, `audience`, `delivery`, `messages` beyond the common list, and
  `gate_committee_store.py` exactly `committee`.

* **The owner's answer to question 8** (`5a00b9a56`): `settings_doc.py` declares `committee.app_links` (a switch, on by default, the
  management's, per building) and `committee.py` adds it to the committee screen's keys; `gate_committee.py` refuses a web address in
  the title or the body of a phone message while it is off (422 `links_not_allowed`, the fields named) at the preview and at the send,
  before the day's cap (section "Links in a phone message" below).

### Residents' page

* **`section-committee.ts`** (main bundle, one line in `sections.ts`) - the committee tab (order 40: home, inquiries, payments,
  committee, settings, the five-tab ceiling) only when `/me` carries `committee` and the router is merged. Its first draw loads
  `committee-mode.ts` by a dynamic import and shows "Loading…" (a failed load offers "Try again").
* **`committee-mode.ts`** (its own part) - the screens: home (three rows with counts); the inquiries five to a screen with pages (the
  member's own unit marked "yours" and without actions); a conversation two messages at a time, newest first, a pressed message opening
  alone; an answer (the hint says the resident sees "the committee"); closing with a second press; the demands and a period's rows five
  to a screen; a decision (how it was paid, a reference with the "no card or account numbers" hint, approve, or send back with a second
  press); a message (title, text, "see who gets it", the counts, "send to N"); "ask the management" / "waiting" for a phone not approved
  yet; "committee mode needs a connection" offline. Every answer is read from the gate when its screen opens; a 404 asks for `/me` again
  (the tab goes away when the seat closed). A new person or sign-in on the same page load starts from nothing (a late answer of the
  previous one is dropped). Its style rules are a constructed sheet adopted by the document, as the download page does (the CSP has no
  inline style; an imported `.css` would merge into the main sheet).
* **`store.ts`** - what the page saves never has a `committee` key (at any depth), and the committee tab is saved as home.
* **Links refused** (question 8): the message screen names the refusal - "this building keeps links out of a message from the phone;
  remove the web address and try again" - and a send refused for it goes back to the text (`committee-mode.ts`, word `links`).

### The management's screens

* The committee tab ("committee and permissions", row SCREEN) shows the new switch in its first group, under "messages", beside the
  day's cap: "links in a message from the phone" - "off: a message with a recognised web address is not sent" (the re-check's LK9:
  no more than the check does; `committee-logic.ts`,
  `committee-words.ts`, the English in `i18n/lang/en/i18n/msg/tenants-committee.ts`). The settings page shows it in its committee group
  by its label `k.committee.app_links` in Hebrew and English (`i18n/tenants-screens.ts` and its English pack).

### Documents

* `docs/security/TENANTS_RESIDENT_GATE.md` section 15, "Committee mode" (the seat, the one answer for "no", what a member may do,
  writes, no phone number and nothing offline, the page part, residual risks); the links setting is in "What a member may do" and
  residual risk (4).
* `docs/design/evidence/TENANTS-COMMITTEE-MODE-2740/` - the committee screens from the evidence run, each at 360x640 (`phone-360`),
  412x915 (`phone-412`) and 1024x768 (`tablet`): home, the inquiries, a conversation, the decision with a refused reference, the
  message preview, a phone that asks for approval, and offline (invented data only); `17-links-*` the phone's notice when the
  building keeps links out (the three sizes), `18-links-setting-*` the committee tab with the new switch (desktop, tablet, phone).

## Security

| Rule (the brief and the card) | How | Test |
|---|---|---|
| The seat is read from the database on every request: module, gate, `committee.app`, live membership, approved device | `gate_committee_store.place` -> `committee.seat` on the request's connection; inside the write's transaction for a write | `test_every_committee_route_is_the_uniform_not_found_until_every_condition_holds`, `test_the_module_or_the_gate_off_closes_every_committee_route` |
| Anything missing: the uniform not-found, the same as an unknown route | every route raises the gate's 404 (`UNIFORM_404` body); the seat is checked **before** the body is parsed, so no 422 leaks | the same tests compare status, headers and body with an unknown path, for 13 routes, with an empty and a full body |
| No session: 401 | the gate edge, before any route | `test_without_a_session_every_committee_route_answers_401` |
| Query string, oversized body, unknown keys, client flags | the gate edge (404, 413); closed key sets (422 `invalid_body`: `urgent`, `audience`, `board`, `publishing`, `member_id` refused) | `test_a_query_string_an_oversized_body_and_unknown_keys` |
| Only the committee's inquiries of the member's building; never an item of the member's own unit | the store selects by the seat's building and `addressed_to = committee`; own unit or card -> 409 `own_item`, shown without actions | `test_inquiries_of_the_building_only_never_the_members_own_and_written_once`, `test_a_row_of_another_building_is_unknown` |
| Payments per capacity and setting; never the own unit | `committee.capacity_can` + `committee.payments` + `payments.enabled` on the demands, the rows page and the decision, else 404; own unit -> 409 | `test_the_payment_matrix_by_capacity_and_setting` (every capacity without the power: the rows page, approve and reset are the uniform not-found and the row stays reported), `test_approve_and_reset_a_report_never_the_members_own_unit` |
| A photo only through a committee inquiry of the member's building | the inquiry is selected through the seat's building and `addressed_to = committee`, the photo through that inquiry | `test_a_photo_only_of_a_committee_inquiry_of_the_members_building` |
| Writes idempotent; a stale revision 409 | `gate_app.write_once` by client request id (a replay says so; another body 409 `request_reused`); revision-guarded updates (409 `inquiry_moved` / `row_moved`); approval only from `reported` (409 `not_reported`) | the inquiry and payment tests above |
| A phone message: the whole building only, never urgent, within the daily cap, after a preview | the content is fixed by the server (rule all, urgent false, board false); the send needs a token a preview of **this member** handed out (its nonce carries an HMAC under the gate's module key over the plan, the membership and its random part; else 422 `token`) whose plan still matches the audience and the text (409 `preview_changed`); the whole token is the one-time send key, so each message needs a preview of its own; `confirm: true` (409 `confirm_needed`); `committee.app_messages_per_day`, counted inside the send's transaction (409 `message_limit`, one `committee.limited` row a day); messages off -> those routes 404 | `test_a_message_goes_to_the_whole_building_never_urgent_within_the_days_cap`, `test_another_members_token_is_not_this_members_message`, `test_a_send_needs_a_token_this_members_preview_handed_out`, `test_messages_off_closes_the_message_routes_only` |
| Links in a phone message: kept by default (the owner's answer to question 8); the building's setting off keeps them out | `committee.app_links` (bool, default on, `mgmt`, per building); off -> a web address in the cleaned title or body (a scheme, `www.`, a bare domain name under any ending of 2 to 24 letters or a punycode ending, ended by anything but a letter or a digit, an e-mail address's domain, an IPv4 address with or without a port or a path; direction marks and invisible marks removed, NFKC-folded, the ideographic full stop folded, case-blind, bounded repeats) is 422 `links_not_allowed` with the fields named, at the preview and at the send, before the day's cap (nothing sent, nothing counted, no `committee.limited` row); a change is audited (`tenants.settings`); only `tenants.configure` on the building changes it | `test_links_off_a_web_address_is_refused_at_the_preview_and_the_send_and_nothing_is_sent_or_counted`, `test_links_off_the_refusal_comes_before_the_days_cap_and_writes_no_limit_row`, `test_links_on_by_default_and_per_building_a_web_address_goes_as_today`, `test_the_links_setting_is_a_building_setting_of_the_management_logged_and_changed_only_by_its_holder`, `test_links_each_rule_on_its_own_refuses_an_address_that_is_not_dot_com` (18 rows, one rule each), `test_links_text_that_is_not_an_address_goes` (5 rows), `test_links_off_after_a_send_the_same_press_again_is_the_first_message`; evidence `17-links` |
| No answer carries a phone number | the answers are built field by field; no number column is read (free text a resident typed - a subject, a message, a name - may hold a number that resident wrote) | `test_no_committee_answer_carries_a_phone_number` |
| Nothing of committee mode is kept offline | the part has no saved copy and no queued write; `store.ts` drops `committee` and the committee tab | unit `nothing of committee mode is saved on the phone`; evidence tests 1 and 5 |
| The gate modules reach no operator code | the import allow-list | `test_committee_gate_modules_reach_no_operator_code`, `test_gate_modules_import_allow_list` |
| Audit and activity | activity rows (`inquiry.replied` / `inquiry.closed` `by: member`, `payment.approved` / `payment.reset` `via: app`, `committee.message_sent`, `committee.device_asked`, `committee.limited`), content-free; a payment decision also writes `tenants.payments.mark` (actor kind resident) | the inquiry, payment and message tests |

Stated plainly (also in the security document): a 401 without a session and a 413 for an oversized body are the gate edge's answers for
every route, so they tell that a route is a gate route; the code is public. A lost phone of a member stays a committee phone until its
approval is revoked or its devices are ended. The day's cap is per building, not per member. Per-device limits are the gate's write
limiter (20 writes an hour per device) beside the building's message cap - no new limiter. The committee routes are session routes (a
header, no cookie) and are outside the gate's Origin rule on purpose (the rule guards the routes that read or set the gate's cookie).

## Security review (2026-12-19) and what was done

The independent review read the branch at `cc25139e5`, re-ran the row's file, seven probes and six source mutations, and found no way
for a resident, a suspended or ended member, a member of another building or a replaced phone to read or change anything. Verdict:
**approved with fixes**. Each finding and what this row did:

| Finding | What | Done |
|---|---|---|
| C1 (medium, merge condition) | The payments power is the membership's capacity at that moment: a capacity widened on the operator's screen is honoured by the next request of an already approved phone (the review's probe). With finding S1 of the STEPUP review open (member -> treasurer without a fresh second factor), that becomes reachable money authority when this row merges | **Merge condition** (merge notes): the S1 fix of row TENANTS-COMMITTEE-STEPUP-2740 lands before this row or in the same train. Optional follow-up, not in this row: a capacity or setting change that widens a seat revokes the membership's phone approvals |
| T1 (required) | The payments power on the rows page and on the decision was right but held by no test (mutations M2, M6 survived) | Test added (`9468b6113`): the payment matrix asks the rows page, approve and reset for every capacity without the power - the uniform not-found, the row still `reported` - and, with the power, the decision route open (409 `row_moved` on a stale revision); the same after `payments.enabled` is turned off |
| T2 (required) | A photo's scoping to the seat's building was right but held by no test (mutation M5 survived) | **The route stays** and a test holds it (`9468b6113`): a real photo of a committee inquiry of the building is served (the same bytes the resident gets); an inquiry addressed to the management, one of another building, and a real photo id under another inquiry's id are the uniform not-found. Kept because the conversation already says a photo is attached and the screen that shows it is the next step; removing a route only to add it back would move the risk to that later row |
| P1 (low) | The preview's nonce was checked for its shape only: after one preview the same text could be sent again with another nonce and no new preview (the day's cap held) | **Code fix** (`147dd955e`, red test first in `9468b6113`): the phone's nonce is 8 random hex digits and 8 of an HMAC under the gate's module key over the plan hash, the membership and those digits; the send refuses a nonce no preview of this member handed out (422 `token`) before the plan check. So "only after a preview" is now true per message: each message needs a token of its own preview, the same token twice is the same message, another member's token and a made-up nonce send nothing. The operator's token is unchanged |
| P2 (low, owner question) | A link in a phone message goes to the whole building, signed by the committee (control and format characters are removed; the URL is kept) | Asked as question 8. **The owner's answer (2026-12-19): keep links, and a setting can turn them off** - built: `committee.app_links` per building, on by default (`5a00b9a56`, tests first `ddd489b98`, `1f2fec8ca`); section 15 residual risk (4) says what the setting covers and what it does not |
| D1 (low) | Four sentences of section 15 of the security document | Corrected: a membership has no dates (active, suspended, ended); the message wording (the token as it now is); free text a resident typed may hold a number; the session routes are outside the Origin rule on purpose |
| N1 (note) | The home count and the decision cover every period of an open demand; the rows page shows the newest period, so a report of an older period is counted on the home screen but cannot be found on the phone | Recorded; a follow-up (no authority is widened) |
| N2 (note) | Two reads write (a new inquiry becomes `open`; due periods open) under the read window | Recorded; no change asked |
| N3 (note) | A number with memberships in two buildings serves one building on the phone (the first card in the gate's order); the other membership is unreachable from that phone | Recorded; question 4 below asks the owner to accept it until a building picker exists |
| N4 (note) | With `committee.app_devices = any`, every active paired device of the member's number - a paired browser too - holds the seat with the capacity's payments power | Recorded for the owner; the default stays `approved` |

## Re-check of the review fixes (2026-12-19) and what was done

The re-check read the fixes at `8dfdf414e` (`private/review/RECHECK_COMMITTEE_STEPUP_MODE_2740_2026-12-19.md`, not in the public
repository): T1, T2, P1 and D1 closed; verdict **approved with fixes**. Each finding and what this row did:

| Finding | What | Done |
|---|---|---|
| RM1 (low; before the merge, tests only) | Two of the token's three bindings were held by no test: mutations N6 (the signature without the plan hash) and N7 (the signature under a constant key) passed the row's whole file | Test `test_a_token_is_bound_to_its_plan_and_signed_under_the_gates_module_key`: two previews, the first one's nonce under the second plan part is 422 `token` (the first whole token with the second text is 409 `preview_changed`, by design); a nonce signed for this member and plan under a random key and under a constant key is 422 `token` and sends nothing; the same nonce signed under the gate's module key sends. N6 and N7 rerun against it: section "Tests" |
| RM2 (low; two documents) | Say what the token is not | Section 15 and this note: no age (the re-check's question 1, answer (a): kept without one, recorded), a 32-bit signature, and a 409 `preview_changed` hands out a valid token too |
| RM3 (note, UX) | A refused token left the member on the preview screen with the same token | `committee-mode.ts`: a 422 whose `fields` name the token takes the same "preview again" path as `preview_changed` (back to the text, word "check again who gets it"); the page's `Failure` keeps the `fields` of a 422 (`api.ts`, optional). Unit test: `a refused send that needs a new preview goes back to the text` |
| RM4 (note) | The merge order for C1 holds today: keep it | Merge notes: this row enters a train only after STEPUP's `faf3c9dc0` (already in `train/2740-all`) |

## Links in a phone message (the owner's answer to question 8)

The owner answered on 2026-12-19: keep links, and the settings may turn them off. `committee.app_links` (a switch, on by default, the
management's, per building) is on the committee tab under "messages" and on the settings page. While it is off, the gate refuses a
web address in the title or the body of a phone message with 422 `links_not_allowed` (the fields named), at the preview and at the
send:

* what counts: a scheme (`https://`, `ftp://`, any letters before `://`), `www.`, a bare domain name under any ending of 2 to 24
  letters or a punycode ending `xn--...` (`example.dev`, `example.co.il`, `forms.gle/x`), ended by anything but a letter or a digit (a
  hyphen ends it, as on a phone), or an IPv4 address with or without a port or a path (`192.0.2.10:8080/x`); an e-mail address's
  domain too, because a phone shows it as a link (the re-check of 2026-12-20, LK1, LK2 and LK4: before it the ending had to be one of
  35, a hyphen let the address through, and a bare IPv4 address went);
* where it is read: the text the message would keep (the cleaning removed control and format characters), with the direction marks the
  cleaning keeps and the invisible marks a browser drops from an address (variation selectors, the grapheme joiner: categories Mn and
  Me, LK3) removed as well - for the check only - NFKC-folded (full-width letters and dots, the ideographic full stop) and case-blind;
  the pattern has bounded repeats, so it stays linear in the text (the worst 850-character body measured on the PC: under 10 ms);
* when: before the day's cap - a refused message is not sent, not counted, and writes no `committee.limited` row; a second press of an
  already sent message answers the first message as before, also after the setting was turned off (held by a test since LK6);
* who changes it: a holder of `tenants.configure` on the building (the settings route's own rule); every change is audited as
  `tenants.settings` with who and from -> to;
* the price of any ending (LK1, accepted by the lead): text that only looks like an address is refused too - a file name (`node.js`,
  `report.pdf`), a missing space after a full stop (`hello.World`, `8.am`), a four-part version number (`1.2.3.4`); numbers with a dot,
  short abbreviations and Hebrew around a dot go;
* the scope (LK10): the message to the whole building only; the committee's answer to one resident's inquiry keeps its links;
* what it does not catch (section 15, residual risk 4, completed by LK8): a last label in another script, Hebrew included (LK5, left
  open), `tel:` and `sms:` forms and plain phone numbers, a host name without a dot, an address spelled out in words or defanged, and
  one cut by a line break or a filler character.

## Re-check of the links setting (2026-12-20) and what was done

The re-check read `8dfdf414e..f057fe381` (`private/review/RECHECK_MODE_LINKS_2740_2026-12-20.md`, not in the public repository):
**approved with fixes** - the setting's wiring is right, the check was easy to get around. The lead chose to fix before the merge into
the 2.74 train. Tests `5e4ea85df` first (red), then the code and the documents.

| Finding | What | Done |
|---|---|---|
| LK1 (medium) | The bare-domain rule knew 35 endings: `forms.gle`, `youtu.be`, `.dev` and the like went | Any ending of 2 to 24 letters, or a punycode ending `xn--...` (the explicit `xn--` alternative is covered by the letters today; it keeps a punycode ending off the hyphen boundary). The false refusals are accepted and written down (above and section 15) |
| LK2 (medium-low) | `example.com-` went (a hyphen in the closing condition) | The closing condition is "no letter or digit" |
| LK3 (low-medium) | Invisible marks of category Mn (a variation selector, the grapheme joiner) split an address for the check only | The check drops categories Mn and Me as well as Cf, for the check only. The fillers (Hangul, braille blank) are not dropped: a browser does not fold them away either (residual risk 4) |
| LK4 (low) | A bare IPv4 address went | A fourth rule: four numbers 0-255 joined by dots, not part of a longer run of numbers, with or without a port or a path |
| LK5 (low; recorded) | A label in another script | Left open by the lead's choice and recorded in residual risk 4 (a Hebrew label: Hebrew around a dot is never refused) |
| LK6 (low, tests) | Six mutations survived the links tests (the ideographic dots, the scheme rule, the `www.` rule, the replay order, `il`, the closing condition) | `test_links_each_rule_on_its_own_refuses_an_address_that_is_not_dot_com` - one row per rule, none of them `.com`; `test_links_text_that_is_not_an_address_goes` - the boundaries; `test_links_off_after_a_send_the_same_press_again_is_the_first_message` - the order against the replay. The mutations rerun: section "Tests" |
| LK7 (low, the record) | The note pointed at server results it did not hold | Done at `9f64f0a3a`: the table "The re-check's fixes" under "Tests" (checked again here) |
| LK8 (note) | Residual risk 4 incomplete | Section 15, residual risk 4: what still goes with the setting off |
| LK9 (note) | The switch's sub-line promised more than the check | "off: a message with a recognised web address is not sent" (Hebrew and English) |
| LK10 (note) | The scope | Section 15 and above: the answer to one resident's inquiry keeps its links |

## Bundle measurements

Measured by `npm run build:resident` (Vite 6.4.5, `modulePreload: false`) on the PC; gzip by Node's `zlib.gzipSync` of each file, the
same measure as the bundle test in `frontend/tests/unit-resident-2690.spec.ts`.

| File | Raw bytes | Gzip bytes | Ceiling (gzip) | Headroom |
|---|---|---|---|---|
| Entry before this row (the brief; row RESIDENT-BUNDLE-HEADROOM) | | 40,199 | 43,008 (42 KiB) | 2,809 |
| Entry with this row: `resident-*.js` + `style-*.css` | 106,877 + 13,351 | 37,526 + 3,291 = **40,817** | 43,008 | **2,191** |
| Committee part `committee-mode-*.js` | 20,070 | **7,264** | 12,288 a part; 16,384 all parts | 5,024; 9,120 |

* The row adds **618 bytes gzip** to the entry: the tab and its loader (`section-committee.ts`), the store's filter, and the dynamic
  import of the part. Everything else of committee mode (the screens, the words, the style rules) is in the part.
* The part imports only the entry (the page's `dom`, icons and helpers are shared, not copied). `index.html` names only the entry's
  script and style; the part is requested only when `/me` carries `committee` and the member opens the committee tab (unit test: the
  dynamic import is the only way to it; evidence test 1: a resident's phone never requests it, a member's phone not before the tab is
  opened, then once).
* The bundle test now holds both ceilings: the entry (the files `index.html` names) at most 42 KiB, and every `committee-*` part at most
  12 KiB, all of them at most 16 KiB (row SCHEDULES adds its own part under the same rule).
* The entry reaches the part through Vite's import helper with an empty list of dependencies (`modulePreload: false`, one style
  sheet), so no `<link rel="modulepreload">` is ever added: the part is one plain request, allowed by the page's CSP (`script-src 'self'`).
* Measured at `f575417eb`, the code head (earlier: `601652956` 40,817 / 7,221; `99875d07a` 40,818 / 7,256 - the entry moves by a byte
  with the part's file name).
* Later heads: `5a00b9a56` (the links setting, PC) entry 40,816 / part 7,383; `10aecfb4a` (RM3, the test server, same lock file)
  entry **40,844** (headroom **2,164**) / part **7,494** - the `fields` of a refused answer in `api.ts` are in the entry.

## Tests

Every run below is real and on the row's files only: on the PC through the heavy-job limiter (`run_heavy.sh`), except the last two
tables (the re-check's fixes and the links re-check's fixes), which ran on the test server.

| Check | Commit | Scope | Result |
|---|---|---|---|
| Server: the row's file | `99875d07a` | `tests/test_tenants_committee_mode_2740.py` (15 tests, 18 cases; 17 tests and 20 cases after the review, below) | **18 passed** |
| Server: the neighbours | `3b541e792` | `test_tenants_committee_2740`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_core_2690`, `test_tenants_inquiries_2690`, `test_tenants_payments_2690`, `test_tenants_messages_2690`, `test_tenants_privacy_2690`, `test_tenants_link_2690`, `test_tenants_residents_2690`, `test_router_sql_ratchet_2620`, `test_wire_consumption_2450` | **516 passed, 1 skipped** (517) |
| ruff | `3b541e792` | the four server modules and the three test files of the row | clean |
| tsc | `99875d07a` | `tsconfig.tests.json` (the app, the tests, the configs) | clean |
| eslint | `99875d07a` | `committee-mode.ts`, `section-committee.ts`, `store.ts`, `sections.ts` | clean |
| Build and sizes | `99875d07a` | `npm run build:resident`, then the measurements above | passed |
| Unit | `99875d07a` | `unit-resident-committee-2740` (5), `unit-resident-2690` (with the bundle test against the fresh build), `unit-resident-payments-2690`, `unit-resident-answers-a-2690` | **53 passed** |
| Evidence: committee mode | `99875d07a` | `evidence-resident-committee-2740` (5 tests) at 360x640, 412x915 and 1024x768, `--workers=2` | **15 passed** |
| Evidence: the residents' page | `99875d07a` | `playwright.resident.config.ts` (`evidence-resident-2690`, `evidence-resident-answers-a-2690`; a `/me` without `committee`: the tabs and the saved state of every resident) at 1440x900, 1024x768, 390x844 | **54 passed** (their tracked pictures restored, not committed) |
| Third page run | `f575417eb` | eslint (`committee-mode.ts`), build and sizes, unit (`unit-resident-committee-2740`, `unit-resident-2690`), evidence committee mode at the three sizes, ruff on the row's server test file (tsc not repeated: only a style-rule string changed after the clean tsc) | eslint clean, build passed, **unit 41 passed**, **evidence 15 passed**, ruff clean; the pictures in `docs/design/evidence/TENANTS-COMMITTEE-MODE-2740/` are from this run |

**After the security review** (one run through the limiter, head `7a76e6b4d`; code `147dd955e`, tests `9468b6113`):

| Step | What | Result |
|---|---|---|
| Red: P1 | the new token test on `gate_committee.py` as it was in `9468b6113` (before the fix) | **failed** - a made-up nonce sent a message (201, expected 422) |
| Red: mutation M2 | `r_decide` without the payments power check | **caught** - the payment matrix failed in all three cases (a plain member's approve, and the decision after payments were switched off) |
| Red: mutation M6 | `r_charge_rows` without the payments power check | **caught** - the payment matrix failed in all three cases (the rows page answered 200) |
| Red: mutation M5 | `r_photo` selecting the inquiry by id alone | **caught** - the photo test failed (the management's inquiry's photo answered 200) |
| Green | the row's file (17 tests, 20 cases), `test_tenants_gate_attacks_2690.py::test_gate_modules_import_allow_list` (the new `gate_crypto` import), `test_router_sql_ratchet_2620.py` (4) | **25 passed** |
| ruff | `gate_committee.py` and the row's test file | clean |

Each mutation was restored with `git checkout --` inside the run; the tree was clean after it.

**The links setting** (one run on the PC through the limiter, 2026-12-19 23:15 to 2026-12-20 01:01, head `5a00b9a56`; red = the tests at
`1f2fec8ca` with the nine code files put back as they were before `5a00b9a56`, then restored):

| Step | What | Result |
|---|---|---|
| Red: server | the row's file, `-k links` (the four new tests) | **4 failed** - `KeyError: 'committee.app_links'` (no such setting yet) |
| Red: neighbours | `test_the_settings_defaults_are_the_change_request`, `test_the_committee_settings_keep_bounds_owner_and_building` | **2 failed** |
| Red: unit | `unit-tenants-committee-2740` | **2 failed**, 7 passed (the committee tab's keys and the setting's label) |
| Red: evidence | the phone's links test at 360x640, 412x915, 1024x768 | **3 failed** - the page showed the general failure, not the links notice |
| Green: server | the row's file (21 tests, 24 cases) | **24 passed** |
| Green: neighbours | the twelve server files of the earlier neighbour run | **516 passed, 1 skipped** |
| ruff | `gate_committee.py`, `committee.py`, `settings_doc.py` and the three test files | clean |
| tsc | `tsconfig.tests.json` | clean |
| eslint | the changed page, screen and language files and specs | **no result on the PC**: stopped by its inner limit (600 s) on the loaded PC; run on the test server below |
| Build and sizes | `npm run build:resident` | passed; entry 40,816 B gzip (headroom 2,192), committee part 7,383 B gzip (+119 for the notice) |
| Unit | `unit-tenants-committee-2740`, `unit-tenants-core-2690`, `unit-resident-committee-2740`, `unit-resident-2690` against the fresh build | **60 passed, 1 failed** - the bundle test of `unit-resident-2690` ("built by esbuild from its entry") hit the test's 30 s limit on the loaded PC (a time-out, no assertion failed); run again on the test server below |
| Evidence: the phone | `evidence-resident-committee-2740` (6 tests) at the three sizes | **18 passed** (`17-links-*`: the notice above the text, nothing sent, the cap unchanged) |
| Build of the app | `npm run build` (tsc and vite) | passed |
| Evidence: the committee tab | `evidence-tenants-committee-2740` at 1440x900, 1024x768, 390x844 | **passed** (exit 0, all 23 pictures written; the count line fell outside the run's output filter). The new switch is in the first group under "messages" and the tab fits without scrolling (`18-links-setting-*` in this row's evidence folder; row SCREEN's own pictures were put back unchanged) |

**The re-check's fixes** (one job on the **test server**, not the PC: `~/work/slotb.sh`, slot B, Playwright `--workers=4`, 2026-12-19
23:26:50 to 23:29:14 UTC; a detached checkout of `10aecfb4a`, the RM3 code head - `f057fe381` after it changes documents and pictures
only; red = the page files `api.ts` and `committee-mode.ts` as they were at `33067b290`, then restored; each mutation restored with
`git checkout --`, `gate_committee.py` unchanged after them; the checkout was clean after the job and was removed):

| Step | What | Result |
|---|---|---|
| Red: RM3 | `unit-resident-committee-2740` against the page before the fix | **failed** - the spec does not load: the page has no `backToText` export yet (`limitOf` without the token path) |
| Red: mutation N6 | the signature without the plan hash, against the row's file `-k token` | **caught** - "the first preview's nonce under the second plan" sent a message (201, expected 422) |
| Red: mutation N7 | the signature under a constant key, against the row's file `-k token` | **caught** - "signed under another key" sent a message (201, expected 422) |
| Green: server | the row's file (22 tests, 25 cases) | **25 passed** |
| ruff | `gate_committee.py`, `committee.py`, `settings_doc.py` and the three test files | clean |
| tsc | `tsconfig.tests.json` | clean |
| eslint | the seven changed page, screen and language files (the four specs named with them are outside eslint's files: four "file ignored" warnings) | clean, 0 errors |
| Build and sizes | `npm run build:resident` | passed; entry 40,844 B gzip (headroom 2,164), committee part 7,494 B gzip (+111 for the token path) |
| Unit | `unit-resident-committee-2740`, `unit-resident-2690` (with the bundle test against the fresh build), `unit-resident-payments-2690`, `unit-resident-answers-a-2690`, `unit-tenants-committee-2740`, `unit-tenants-core-2690` | **74 passed** (the bundle test that timed out on the PC passed) |
| Evidence: the phone | `evidence-resident-committee-2740` (6 tests) at the three sizes | **18 passed** (the pictures in this row's folder stay those of the PC run at `5a00b9a56`) |

**The links re-check's fixes** (one job on the **test server**, `~/work/slotb.sh`, slot B, 2026-12-20 00:07:26 to 00:26:12 UTC; a
detached checkout of `d1489647a`; red = the row's links tests of the head against `gate_committee.py` as it was at `9f64f0a3a`, then
restored; each mutation an exact-text edit of `gate_committee.py` against the row's file `-k links`, restored with `git checkout --`,
the file unchanged after them; the checkout was clean after the job and was removed):

| Step | What | Result |
|---|---|---|
| Red | `-k links` (28 cases) against the check before the fixes | **13 failed, 15 passed** - failed: `end-at-hyphen` (LK2), `any-ending-gle`, `-be`, `-li`, `-icu`, `punycode-ending`, `file-name-js`, `file-name-pdf` (LK1), `variation-selector`, `grapheme-joiner` (LK3), `ipv4`, `ipv4-port`, `ipv4-path` (LK4); passed: the rows of the rules that were there (`scheme`, `www`, `ideographic-dot`, `two-letter-ending`, `direction-marks`), the five texts that go, the replay order and the four earlier links tests |
| Baseline | `-k links` at the head | passed (exit 0) |
| The re-check's 16 mutations | L1 the preview without the check; L2 the send without it; L3 and L4 the cap first; L5 format characters kept; L6 no NFKC; L7 not case-blind; L8 the installation's value; L9 the body only; L10 the ideographic dots not folded; L11 no scheme rule; L12 no `www.` rule; L14 the links check before the replay; L15 no two-letter ending; L16 no closing condition; L17 the refusal always names the body | **all 16 caught** (L1 4 failed, L2 2, L3 1, L4 2, L5 1, L6 1, L7 1, L8 4, L9 1, L10 1, L11 1, L12 1, L14 1, L15 5, L16 1, L17 1) - the six that survived the re-check (L10, L11, L12, L14, L15, L16) each by its own row |
| The fixes undone | R1 a list of eight endings (LK1); R2 a hyphen continues the ending (LK2); R3 only format characters removed (LK3); R4 no IPv4 rule (LK4); R5 the IPv4 rule without its closing condition | **all 5 caught** (R1 7 failed, R2 1, R3 2, R4 3, R5 1) |
| X1 | the explicit `xn--` alternative removed | **survived, as expected**: an equivalent change today (the letters rule matches `xn` before the hyphen); recorded |
| Green: server | the row's file (25 tests, 49 cases) | **49 passed** |
| ruff | `gate_committee.py` and the row's test file | clean |
| tsc | `tsconfig.tests.json` | clean |
| eslint | `committee-words.ts`, the English `msg/tenants-committee.ts`, `committee-logic.ts` | clean |
| Unit | `unit-tenants-committee-2740`, `unit-tenants-core-2690`, `unit-resident-committee-2740`, `--workers=4` | **26 passed** |

On the PC, before the job (light, not a test run): the check on the 18 rows, the 5 texts, the earlier addresses and texts, and 12 hostile
850-character bodies (worst under 10 ms).

How the runs got there (the code of the gate did not change after `7c014bddc` until the review's fix `147dd955e`; every fix below is in a
test or in the page's look):

1. First server run (`601652956`): 3 of the row's tests failed, then the run was cut by an outer time limit (the limiter's queue
   counted against it). The other building's resident paired through the first building's link (no code is sent to a number of
   another building), and the uniform-404 test swept 40 writes from one phone against the gate's 20 an hour per device. Fixed in the
   test (`d668e76c8`): she pairs through her own building, and each sweep moves the gate's clock an hour and takes a fresh session.
2. Second server run (`3b541e792`): 17 passed, 1 failed - the approved phone's session had lapsed after the other phone's sweep moved
   the clock. Fixed in the test (`99875d07a`). Third run: 18 passed.
3. First page run (`601652956`): unit 52 passed, 1 failed (the source guard matched the word "saved" in a sentence; it now looks for the
   code: `ctx.saved`, a saved read or write); evidence 14 passed, 1 failed (the decision screen with a refused reference ran 2 px past
   360x640). Fixed in `3b541e792`: a label sits 0.375rem from its field (was 0.625rem), and the text area and the select take the
   page's font (a text area defaulted to monospace).
4. The second run's pictures showed the conversation's messages with the browser's button border and centred text; fixed in
   `f575417eb` (full width, hairline border, start-aligned) and checked by the third page run above.

The design detector (`impeccable detect`) on `committee-mode.ts` and `section-committee.ts` found nothing; a review of the screens
added the focus move to each screen's title and `aria-expanded` on the messages (`601652956`).

## Not run

* **The first red run by this row**: the run of the server tests against the code-less tree (`14fcec0e5`) was cut by the time limit
  while it waited in the limiter's queue. The security review ran it later: **18 failed of 18** (the reasons of three were kept: the code
  is not there). The review fixes have their own red runs (section "Tests").
* **The test server's entry check** (push_watch: the server's tsc and the server tests mapped to the changed files): not read by this
  row (the re-check's job above ran on the test server by hand, on the row's files only). It runs by itself after the push; by hand, in a checkout of
  `pilot/TENANTS-COMMITTEE-MODE-2740`:
  `cd smplwise_vms/backend && python -m pytest tests/test_tenants_committee_mode_2740.py tests/test_tenants_committee_2740.py tests/test_tenants_gate_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_tenants_core_2690.py tests/test_tenants_inquiries_2690.py tests/test_tenants_payments_2690.py tests/test_tenants_messages_2690.py tests/test_tenants_privacy_2690.py tests/test_tenants_link_2690.py tests/test_tenants_residents_2690.py tests/test_router_sql_ratchet_2620.py tests/test_wire_consumption_2450.py -q`
  and `cd frontend && npx tsc --noEmit -p tsconfig.tests.json && npm run build:resident && SW_RESIDENT_BUNDLE=$PWD/dist-resident npx playwright test -c playwright.unit.config.ts tests/unit-resident-committee-2740.spec.ts tests/unit-resident-2690.spec.ts && npx playwright test -c playwright.resident-committee.config.ts --workers=2`.
* **The full gate** (the whole server suite and the whole browser suite): the train's gate runs it.
* **The security review's re-check** of the fixes: the links re-check read `8dfdf414e..f057fe381`; nobody has re-read its fixes
  (`5e4ea85df` and after).
* **The committee tab's pictures** `18-links-setting-*` show the switch's earlier sub-line ("a message with a web address"); the
  evidence run of the committee tab was not repeated after LK9 (only the words changed). **Updated by RELEASE-2740-TRAIN (20.12):** the evidence
  run of the committee tab was repeated on the test server at the train's head `2fec5f442` (`evidence-tenants-committee-2740`, three
  sizes, 18 passed) and the three pictures replaced from its `committee-desktop`, `committee-tablet` and `powers-mobile`: they show the
  LK9 sub-line ("a message with a recognised web address is not sent"). Row SCREEN's own pictures that the run rewrote were restored.
* **The residents' page evidence after RM3** (`playwright.resident.config.ts`; `api.ts` is shared by the whole page): last run at
  `99875d07a`. By hand: `cd frontend && npm run build:resident && SW_RESIDENT_BUNDLE=$PWD/dist-resident npx playwright test -c playwright.resident.config.ts --workers=2`.
* **After the review fixes**, only the server side was re-run (the row's file, the gate's import allow-list, the routers' SQL ratchet,
  ruff): the page did not change. The neighbour server files were last run at `3b541e792`; the token change touches
  `gate_committee.py` only.
* **The add-on's residents' bundle** (`smplwise_vms/www-resident`): not rebuilt here (see the merge notes); the bundle test above read
  a fresh build through `SW_RESIDENT_BUNDLE`.
* **Real phones and the residents' app**: committee mode was seen in Chromium only (Playwright's Pixel 7 at 360x640 and 412x915, and a
  1024x768 tablet). The app's web view and a real keyboard over the decision and message screens were not tried.

## Merge notes

* The branch already holds `origin/release/2720-all` (merge `7d7bfcda4`; conflicts in `backup_lists.py` - the committee restore hook
  beside the privacy-on-behalf audit - and the regenerated `contracts/API_INVENTORY.md`, 2151 routes; gate routes are not in it).
* Shared files touched: `services/tenants/gate_app.py` (the `committee` key of `/me`, a few lines), `wire/tenants_resident.py`, the
  generated `wire-tenants-resident.ts` (re-run `scripts/gen_wire_types.py` on a conflict), `frontend/src/resident/store.ts` (`write`),
  `frontend/src/resident/sections.ts` (one line), `frontend/tests/unit-resident-2690.spec.ts` (the bundle test), and two test files of
  the gate (`test_tenants_gate_attacks_2690.py` allow-list, `test_tenants_core_2690.py` router list).
* The links setting (question 8) touches row SCREEN's files too: `services/tenants/committee.py` (`SCREEN_KEYS`, one key),
  `services/tenants/settings_doc.py` (one key), `frontend/src/tenants/committee-logic.ts` and `committee-words.ts` (one row each), the
  two `tenants-screens.ts` packs and `msg/tenants-committee.ts` (labels), and the key lists of `test_tenants_core_2690.py`,
  `test_tenants_committee_2740.py`, `unit-tenants-committee-2740.spec.ts` and `evidence-tenants-committee-2740.spec.ts`. A conflict
  there is a list that gained one key on both sides: keep both.
* Recorded, not edited: the committee keys' table of `docs/changes/CR-TENANTS-1B-2740.md` (section 4.4) and the change note of
  row SCREEN do not list `committee.app_links` - it comes from the owner's later answer to this row's question 8 (this note).
* **Merge condition (security review C1, re-check RM4):** this row enters a train only after STEPUP's S1 fix `faf3c9dc0` (a capacity
  change to treasurer or chair needs a fresh second factor) - already the case in `train/2740-all`, which holds `faf3c9dc0` and not
  yet this row. Without it, an operator session without a fresh second
  factor can hand payment approval to an already approved committee phone, and this row is the first consumer of that power.
* Row SCHEDULES adds its own part beside this one: the bundle test allows parts named `committee-*`, each at most 12 KiB and all at most
  16 KiB; its tab content goes inside committee mode (no sixth tab).
* `smplwise_vms/www-resident` is not rebuilt here (the train rebuilds the UI at release, as before); until then the tracked add-on build
  has no committee part and the bundle test reads it first unless `SW_RESIDENT_BUNDLE` points at a fresh build.

## Questions (built on the recommendation, first option)

1. **The inquiries list**: (a) recommended - only inquiries that are not closed (a closed one is on the computer); (b) the closed ones too,
   on a second list.
2. **Approving a payment from the phone**: (a) recommended - how it was paid and a reference are required, as at the computer; (b) the
   reference optional on the phone.
3. **A phone message**: (a) recommended - always a preview of its own (a token handed out for this member and this text) and a second
   press, WhatsApp by the building's own rule; (b) a setting to send in the app only.
4. **A card in several buildings with memberships in more than one**: (a) recommended - one seat per phone, the first card in the gate's
   order (a choice of building is a follow-up; until then the second membership is unreachable from that phone - review N3); (b) a
   building picker on the committee home.
5. **What a member sees of the residents who wrote**: (a) recommended - the name and the unit label, as on the committee's computer
   screen, never a phone number; (b) the unit label only.
6. **The day's message cap**: (a) recommended - per building (two members share it); (b) per member.
7. **A long message in a conversation**: (a) recommended - two lines in the list, ten when pressed (the screen never scrolls; the whole
   text is on the computer); (b) a scroll inside the open message.
8. **A link in a message from a committee phone** (review P2) - **answered by the owner on 2026-12-19: keep links, and it can be
   changed in the settings.** Built: `committee.app_links`, per building, on by default (as before); the management turns it off for a
   building, and the phone's message with a web address is then refused at the preview and at the send (the computer keeps links).
   Built on the recommendation, for the reviewer: an e-mail address counts as a link while the setting is off (a phone shows it as
   one); the check knows the common top-level domains, not every one (section 15, residual risk 4).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-MODE-2740`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-19: branch pilot/TENANTS-COMMITTEE-MODE-2740, code 7c014bddc and fab830e84 (server tests 14fcec0e5
  first), code head f575417eb; PC through run_heavy: server - the row's file 18 passed, neighbours 516 passed and 1 skipped, ruff clean;
  tsc and eslint clean; build passed; unit 53 passed; evidence 15 passed at 360x640, 412x915 and 1024x768 (--workers=2) and the
  residents' page evidence 54 passed; at f575417eb unit 41 and evidence 15 passed again. Bundle: entry 40,817 B gzip of 43,008 (headroom
  2,191, was 2,809), committee part 7,264 B gzip (ceiling 12,288). No migration. Change note docs/changes/TENANTS-COMMITTEE-MODE-2740.md.`
* `evidence`, a second line: `2026-12-19: independent security review at cc25139e5 - approved with fixes (its red run at 14fcec0e5: 18
  failed of 18). Fixed: T1 and T2 tests 9468b6113 (the payments power on the rows page and the decision; a photo's building - the
  route kept), P1 code 147dd955e (the phone's preview token signed for the member and the plan; red first: a made-up nonce sent a
  message), D1 section 15 corrected. Through run_heavy: mutations M2, M6, M5 caught; the row's file, the import allow-list and the SQL
  ratchet 25 passed; ruff clean. Merge condition: STEPUP's S1 fix before or with this row. Not run: the reviewer's re-check, the test
  server's entry check (server off), the full gate.`

* `evidence`, a third line: `2026-12-20: the owner's answer to question 8 - committee.app_links per building, on by default (tests
  ddd489b98 and 1f2fec8ca first, code 5a00b9a56). PC through run_heavy: red - the row's 4 links tests, 2 neighbours, 2 unit and the
  phone's links evidence at 3 sizes failed; green - the row's file 24 passed, neighbours 516 passed and 1 skipped, ruff and tsc clean,
  unit 60 passed and 1 time-out (the bundle test under load), phone evidence 18 passed, committee tab evidence passed. Re-check fixes
  RM1 tests and RM3 unit test 33067b290, RM3 code 10aecfb4a, RM2 and RM4 in the documents. Test server (one job at 10aecfb4a): red - the
  RM3 unit spec failed against the page before the fix, mutations N6 and N7 caught by the new token test; green - the row's file 25
  passed, ruff, tsc and eslint clean, build passed (entry 40,844 B gzip, headroom 2,164; part 7,494), unit 74 passed, phone evidence 18
  passed (--workers=4). Not run: the residents' page evidence after RM3, a re-read of the new commits, the full gate.`
* `evidence`, a fourth line: `2026-12-20: the re-check of the links setting (approved with fixes): LK1 any ending of 2 to 24 letters
  or xn--, LK2 the hyphen ends the address, LK3 Mn and Me dropped for the check, LK4 IPv4 with or without a port or a path, LK6 one test
  row per rule (tests 5e4ea85df first), LK8-LK10 section 15 and the switch's words (code d1489647a). Test server (one job at d1489647a):
  red - 13 of the 28 links cases failed against the check before the fixes; the re-check's 16 mutations and the 5 fixes undone all
  caught, X1 (an equivalent change) survived as expected; green - the row's file 49 passed, ruff, tsc and eslint clean, unit 26 passed.
  Not run: the committee tab's pictures after LK9, a re-read of the fixes, the full gate.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-MODE-2740-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.74 release gate is the proof)
* `commit`: `d1489647a` (the links re-check's fixes, the last code change; the page's last change `10aecfb4a`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-MODE-2740.md", "docs/design/evidence/TENANTS-COMMITTEE-MODE-2740/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_mode_2740.py`, `frontend/tests/unit-resident-committee-2740.spec.ts`,
  `frontend/tests/evidence-resident-committee-2740.spec.ts` (config `frontend/playwright.resident-committee.config.ts`), and the bundle
  test in `frontend/tests/unit-resident-2690.spec.ts`
