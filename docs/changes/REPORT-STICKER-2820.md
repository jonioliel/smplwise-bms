# REPORT-STICKER-2820 - a fault-report sticker anybody may scan: contract and threat model

**Status:** stage 2 (server half; the screens are on `pilot/STICKER-SCREENS-2820`). Branch `pilot/REPORT-STICKER-2820`, base `origin/release/2800-all` (2.80.0).
**Approval:** the owner approved the mockup on 2026-12-23, with the recommendation: the sticker is open to everyone, and every report
waits for a person. This supersedes, for stickers only, two earlier answers of CR-INTAKE99 (requests only from numbers on the managed
list; no public form). WhatsApp intake keeps both rules unchanged.
**Ships OFF.** `intake.stickers` defaults to `false`. It must not be turned on at a site before the separate security review (plan row 7).

## 1. What it is

A manager makes a sticker for a piece of equipment or a place on the existing tags page, prints it and puts it on the wall. A person scans
it with a phone, without an account, and says what happened. The report becomes a **draft** in the existing approval queue
(`ticket_intake_drafts`). A request exists only after a handler approves the draft, through the queue's existing `approve()`.

Reused, not copied: the public listener with its edge, route table, token header, rate gate, uniform 404 and security headers
(`public_http`, `public_app`, `ratelimit`); the photo pipeline (`image_intake`); the queue and its permissions, scope, edit, approve,
merge, reject and block (`intake.py`); the one creation path (`create.create_ticket`).

Two kinds of tag stay strictly apart:

| | Team tag (today) | Report sticker (new) |
|---|---|---|
| Table | `maint_tags` | `report_stickers` |
| Address | main app, `#/m/<token>` | public listener, `/<prefix>/#s.<code>` |
| Who | signed-in person who may see the target | anyone |
| Opens | the task or device | the report page only |

A team tag's token is never looked up by the public listener, and a sticker's code is never looked up by the main app. A tag does not
change kind: the printed address differs, so a new sticker is made.

## 2. The code

- 24 random bytes (`secrets.token_urlsafe(24)`, 192 bits, 32 characters). Not derived from the equipment, a number or a key.
- It sits in the URL **fragment**, so no server, proxy or access log receives it with the page. The page
  sends it only in the `X-Ticket-Token` header, as the other links do. It is kept in memory only.
- The lookup is by SHA-256 (`code_hash`, unique index). The code itself is stored too, because a sticker must be printable again. This is
  acceptable: the code is printed on a wall, and it grants nothing but "suggest a draft". It is never written to an audit row or a log.
- **Replace:** a new code in the same row, at once. The old code is dead from that moment, and no old codes are kept.
- **Turn off / on:** `disabled_at`. The same printed sticker works again when turned back on.
- **Remove:** `removed_at`. Final; the code is erased from the row.
- Managing stickers needs `maintenance.manage` on the whole installation (stricter than a team tag, because the result is public). A
  sticker on a device also needs that device to be readable by the manager.

A sticker works only while ALL of these hold: the public listener runs, `tickets.enabled`, `maintenance.enabled` (otherwise nobody could
turn a sticker off), `intake.enabled`, `intake.stickers`, the sticker is on and not removed, and its department is active.

## 3. Public routes

All under the public prefix; `POST` bodies are strict (an unknown field is 422, input is never echoed).

| Route | Body | Answer |
|---|---|---|
| `GET /t/api/sticker` | - | 200, the card below |
| `POST /t/api/sticker/check` | JSON `{problem}` | 200 `{"first_at": <UTC time> or null}` |
| `POST /t/api/sticker/report` | multipart, 8 MiB photo + framing | 200 `{"state": "received"}` |

`report` fields: `problem` (required, from the sticker's own list), `mode` (`join` or `separate`), `details` (300 characters), `phone`,
`lang` (`he`, `en`, `ar`, `ru`), `client_request_id` (UUID, required), `website` (a trap no person sees), `file` (one photo, optional).

**Returned by the card, and nothing else:** the organisation's public name, logo and look (as on the existing public pages); the name and
place **as the manager typed them for the sticker**; the equipment type; the list of problem keys; the installation's emergency number
if one is set. The words are in the page, in Hebrew, English, Arabic and Russian.

**Never returned, by any route:** a person's name or number; a request or its number, status, text or handler; how many reports exist;
other equipment; the internal device name, entity id, task, department, category or location id; the sticker's id; who made it; whether a
phone number is known, blocked or over its limit; whether a code ever existed.

`first_at` is one deliberate disclosure from the approved mockup: "already reported, today at 13:40". It is given only to somebody
holding a live code, only for one problem of that sticker, and only as a time.

## 4. Dead and guessed codes look the same

Unknown, replaced, turned off, removed, feature off, a module off, inactive department: the uniform 404 with the same bytes and headers
(`{"code":"link_unavailable"}`), after the same single indexed lookup, and each is charged as a failed code. The code is resolved
**before** the body is read, so a body never tells a live code from a dead one. The page shows one screen for all of them: "This sticker
is no longer active". It names no equipment, no organisation and no number.

*Deviation from the mockup:* its "not active" screen had a "Call the desk" button. Showing the desk's number there would require telling
a dead sticker apart from a guess, so the button is dropped on that screen only.

## 5. Limits

A refusal is 429 `rate_limited` (or `busy`, when bodies travel at the same time) with `retry_after_s`, the same whichever limit was met. Numbers
are constants, like the existing public limits. **Each client network has its own part** of every limit
that a sticker's visitors share.

Every refusal of a **live** sticker also carries what the page needs to help without a card:
`{"code": "rate_limited", "retry_after_s": 42, "help": {"kind": "elevator", "emergency_phone": "031234567"}}` (an empty string: no number is
set). A 429 without `help` was given before the code was looked up; the page then shows its fixed sentence. A dead code never gets `help`.
A 429 of `report` means that nothing was kept.

| By | Limit |
|---|---|
| Phone (network + browser string, keyed hash, in memory only), per sticker | 6 reports an hour |
| Client network (/24 or /64), reading (the card and `check`), all stickers | 240 a minute |
| All networks together, reading | 2,400 a minute; a network that is refused adds nothing to it |
| Client network, reports, all stickers | 30 in 10 minutes, 90 an hour |
| Client network, its part of the caps below | 20 new drafts an hour and 40 a day over all stickers, serious ones too; at one sticker 10 new drafts, 40 joined reports kept (60 of danger) a day; 10 places for words or a number in one draft a day |
| Site with IPv6 (/48), beside each of its /64 networks | twice what one network may, in every line above but the bodies |
| Client network, photos on their way | 4 at once, 12 MiB; all networks: 10 at once. Since 2.85 with places apart for words: [REPORT-PAGE-PLACES-2850.md](REPORT-PAGE-PLACES-2850.md) |
| Sticker | 300 attempts an hour; 20 new drafts a day; 5 open drafts; 100 joined reports kept a day |
| Installation, stickers only, ordinary drafts | 60 new an hour, 200 a day, 200 open |
| Installation, stickers only, serious drafts | counted apart: 40 new an hour, 120 a day, 120 open |
| Danger only, above the sticker's caps | 2 open drafts, 5 new drafts and 20 joins a day |
| Rings of dangers | since 2.83 by [STICKER-RING-CAP-2830.md](STICKER-RING-CAP-2830.md): a quarter of an hour between two rings of a sticker, 4 in 12 hours |
| Typed phone number (keyed hash) | 1 message a day |
| Messages to typed numbers | 50 a day in all; by the setting: 3 numbers a draft in the send hours only (default), or every number at any hour |
| Danger past the limits of attempts, phone and network | its body is still read: 60 a minute per network, 600 in total |
| Failed codes | the existing caps: 20 a minute per network, 300 a minute in total; under them a sticker's code is still looked up 60 times a minute per network, 600 in total |

- An attempt is paid when its body starts, so a trickled or broken upload is not free. A body that is read past the windows is paid by its network
  only, never by the sticker's 300, which are shared.
- Reading and reporting are counted apart: a network that read too much can still report.
- A network is a building's Wi-Fi or a part of a mobile operator, so its windows are wide. Its address is the TCP peer's, or the one the
  trusted proxy wrote; a header from anybody else is ignored, and a missing, repeated or broken one counts as the proxy's own network.
  **Setup:** `CF-Connecting-IP` is for Cloudflare's tunnel. Behind another proxy (nginx, for example) choose `x-forwarded-for`
  (`tickets.settings.public.client_ip_header`): its last hop is the address the proxy saw.
- Without room for a new draft a report **joins** an open draft of the sticker (the same problem first), and past the joined reports of a day
  it is only counted, without its words. An ordinary report is refused by these caps only when the sticker has no open draft.
- **Danger** is a serious problem (stopped between floors, sparks, dangerous) or words of danger in the text. Both are **urgent**, the first report
  too and also without words, as long as their kind is on in the list of urgent requests (Settings, DANGER-SETTINGS-2820): "stopped between floors"
  goes by "a trapped person", "sparks or a burnt smell" by "electric shock and sparks" and by "fire and smoke" (urgent while one of the two is on), and "dangerous" by a switch of its own (`U-marked`). A serious problem whose
  kinds are all off is `high` and does not ring again; the limits below treat it as before. When its reserve, or its
  network's part of new drafts, is used up, it joins the open draft of the same problem, or else any open draft of the sticker; with none open it opens one whatever the caps say.
  Past the attempts, phone and network limits the text is read first, and a danger is kept, without its photo (`photo_saved: false`). Past the
  joined reports of a day it is counted, and keeps its words once in a quarter of an hour. A danger is
  **still refused** (429) past the "still read" windows of the table; since 2.85 a full moment only costs it its photo. An ordinary report with a photo
  is refused at such a moment (`busy`, seconds). The refusal carries the emergency number.
- While a network, or the whole installation, waits after failed codes, a live sticker still answers (last row of the table). A code that is
  not live gets the same 429 as a guess then, and adds nothing to the failures.
- Sticker drafts are counted **apart** from WhatsApp drafts. A flood of stickers cannot close the queue to known people.
- "The same phone" is an estimate: a page without cookies cannot recognise a phone. People behind one mobile network with the same
  browser share it, which is why it counts per sticker and is not lower. The network, sticker and installation limits do not depend on it.
- The windows of a sticker, its phones and its network are judged **after** the code proved live. Otherwise a code that ran out and was then
  replaced would answer 429 where a guess answers 404. For the same reason a dead code is never treated as "known good" by the edge.
- The typed number never refuses a report. Otherwise anyone could lock out another person's number, or learn that it had reported.
- A filled trap field gets the ordinary "received" answer and nothing is stored.
- A handler cannot block a number from a sticker's report. The number was typed at a wall and proves nothing; blocking it would let anyone
  shut another person out of WhatsApp intake. Against abuse: turn the sticker off or replace it.

## 6. Joining duplicates

The key is sticker + problem. `other` never matches by itself.

1. `check` finds an open draft with that key, or a request approved from one in the last 7 days and still open. The page shows "already
   reported" with "me too" and "a different fault".
2. `join` adds the report to the open draft: count, time, details, photo and phone. The server also joins when the page did not ask
   (two people at once), so joining never depends on the browser.
3. If only an open request exists, `join` creates one draft that names the request to the handler as a likely duplicate, and later
   reports join that draft. Nothing a person wrote is lost, and the request is not changed until the handler merges it.
4. `separate` makes a new draft, within the sticker's limits.

A draft keeps up to 20 ordinary reports that brought words or a number (one network fills 10 of them; a report with neither takes no place) and up to
5 photos (`photo_saved: false` when a photo was sent and is not kept). Beyond that only the count and the time move - except that **words of danger
are always checked, always kept and always alert the team**: the shared list in the page's four languages (`DANGER-WORDS-2820.md`), also when
the classifier is off, and the installation's own urgent words. A joined danger rings by its own alert, again after 15 minutes or at once for another problem, so a false danger does not silence
a true one. It has the severity of a new urgent draft (INTAKE-URGENT-RINGS-2811): it rings in the quiet hours too, where urgent requests are
critical, and whoever it rang is not rung again by an approval within the hour. At most 80 such texts are kept, in places of their own; past them the report still counts and rings,
and the draft says how many (`danger_more`). Its words
come first in the internal note of the request. In doubt it is a danger: a false alarm costs one look. A join never changes the
draft's revision or text, so a flood of joins cannot invalidate a decision a handler is making; words that read as a danger raise the
draft's urgency. After an approval the further reports' words become one internal note of the request.

## 7. Photos

One per report, JPEG or PNG, at most 8 MiB, through `image_intake.reencode` unchanged: type by content, structure walk, pixel and scan
limits, one decode at a time, and a **fresh** JPEG. The original is never stored. Location, camera, time and every other metadata field
are gone, and so is anything appended to the file. Stored under a random name in the tickets folder, inside the existing storage cap.

The public listener has **no** route that serves a sticker photo. A handler sees it through the signed-in API, under the draft's own
scope check, as an image that cannot be sniffed as anything else. On approval the photos are copied to the request, as internal photos. On rejection or expiry they
are deleted with the text.

## 8. Text

Plain text everywhere: control and direction characters removed by the existing hygiene step, length capped, never rendered as HTML and
never turned into links. The handler sees it marked as written by an unidentified person. A notification carries no text from a report.

## 9. Phone number: privacy and retention

Optional. The page says what it is for: one message.

- Stored on the report only, for that message. The queue shows the last digits only. It never enters the request, the contact directory,
  the list of known numbers, an audit row, a log or a notification.
- One message, only after a handler **approved**, when `intake.approval_reply` is on: the existing fixed text. Nothing the reporter wrote
  is in it. At most one a day per number, because the number may belong to somebody else, and 50 a day in all - in both choices of the next line.
- `intake.sticker_reply_to` (`system.configure`, the choice is written in the audit log): `first3` (default) - the first 3 numbers of a draft,
  only in the installation's send hours; `all` - every number left, at any hour. The numbers are never verified, so `all` means that strangers may
  be written to, also at night; the settings page says so.
- While a message waits for the send hours the number waits in memory only, so a restart in the night drops the message.
- The full number is erased when the draft is decided or expires.
- Erasing a resident also erases his number, with its last digits, from every report that carries it. The words of the report stay.

| Data | Kept |
|---|---|
| Full phone number | until the decision, at most `draft_ttl_days` (14) |
| Text, photo, last digits | rejected or expired: `rejected_keep_days` (7); approved or merged: 30 days |
| The row (times and counts) | 90 days |
| Network address, browser | never stored; only a keyed hash in memory, for the limits |

Reports are outside the project backup, like all drafts. The stickers are inside it, like the team tags, because they are on the walls.
A restore only **adds** stickers that are missing today. One that exists stays as it is, so an old archive never revives a code that was
replaced, turned off or removed. (Putting back a copy of the whole machine or database file is outside this rule.)

On a new computer the printed codes work again once an administrator has turned the modules and the stickers on and set the same public address:
those settings are the installation's own and are not carried. The departments are not carried either. A sticker of the department every
installation starts with works; one of a department somebody made stays dead, the manager's page says its department is off, and a new one has to be
printed. The reports are named with the service requests in what a backup leaves out (`services/backup_left_out.py`, `tickets`).

## 10. When a module is off

| Off | Result |
|---|---|
| Requests module | No sticker for everyone: the choice disappears from the tags page, the API refuses, every code is the uniform 404. Team tags work as today. Existing stickers are kept and work again when the module returns. |
| Maintenance module | Every code is the uniform 404 |
| `intake.enabled` or `intake.stickers` | The same as the requests module |
| Public listener | The page does not load; the tags page says why a sticker cannot be made |

## 11. Threats

| Threat | Answer |
|---|---|
| Guessing codes | 192 bits; failed-code caps; one answer for every dead or unknown code |
| Opening a request without a person | The public code has no path to `create_ticket`; only `approve()` with a signed-in handler who may create there. A test proves it for every route and mode. |
| Flooding | Section 5; joining; the handler can turn a sticker off or replace it in one click |
| Filling one sticker's quota so real people cannot report | Each network has a part of every shared cap (section 5). Without room a report joins an open draft or is counted, and a danger is kept. A refusal carries the emergency number, and the tags page shows refused reports. |
| Choosing one's own address by a header | Only the trusted proxy's header is believed. |
| A person in danger waits for a report | An elevator page starts with "press the bell inside" and the emergency number |
| Hostile picture | Section 7 |
| Script, link or direction tricks in text | Section 8 and the page's strict content policy |
| Using us to message a stranger | One fixed message, after approval, one a day per number, 50 a day; by default 3 per draft and only in the send hours |
| Hiding a danger behind many ordinary reports | Danger passes the cap on kept words and has room of its own above the caps; its own alert |
| An old backup revives a stolen code | A restore never changes a sticker that exists |
| Another website sending reports from a visitor's phone | The code travels in a header; no cookies; no cross-origin permission |
| Learning about the building | Section 3 |
| A photographed or forged sticker | A photographed code can be used from afar: the same limits apply, then replace it. A forged sticker leading elsewhere is outside the system; the printed label carries the equipment's name so staff can notice. Accepted. |
| Exhausting memory, workers or disk | The listener's existing upload budget, worker slots, one decode, storage cap checked before the body |

## 12. Data (migrations 0276-0278)

- **0276** `report_stickers`: id, code, code_hash, name, place, kind, entity_id, location_id, department_id, category_id, created / replaced
  / disabled / removed stamps, last_scan_at, refused counter by day.
- **0277** `ticket_intake_drafts` rebuilt with the same columns and indexes plus channel `sticker`, `sticker_id`, `problem_key`,
  `report_count` and `related_ticket_id`.
- **0278** `report_sticker_reports` (one row a report, with its one photo).

## 13. Tests that must exist

Dead, off, replaced, removed and guessed codes byte-identical, with and without a body, for each route; every switch of section 10; the
card's exact set of keys; hostile text and pictures (location data gone, polyglot, bomb, wrong type); each limit and that WhatsApp drafts
are not affected; `test_sticker_flood_2820.py`: the part of each network, reading apart from reporting, the address
header, danger past the limits, `help` in every refusal of a live sticker and in none of a dead one; joining, including two at once; a repeated request id; no route or mode creates a request; phone erasure and retention;
handler scope on drafts and photos; the migration on a database with existing drafts; backup and restore of stickers.

## 14. Decisions for the owner

None blocks development. Decided by the owner (24.12.2026): the message to reporters goes to 3 numbers a draft in the send hours, and a
setting may widen it (section 9). Proposed: the emergency number is one setting for the installation (empty by default, so no button). Any site
needs the separate security review before `intake.stickers` is turned on.

## 15. Verification

Run 27.12.2026 on the code of 81f8324fa8 with the tests of 6528cefbcc:

| Tests | Result |
| --- | --- |
| `test_sticker_flood_2820`, `test_report_sticker_erase_2820`, `test_intake_urgent_rings_2811` | 70 passed |
| `test_danger_words_2820` | 1541 passed, 1 failed: the test's own lexicon lacks a table; corrected in the 2.82 train |
| `test_danger_settings_2820` | 23 passed, 7 failed: the test reads an older shape of the refusal; corrected in the 2.82 train (eec5b03f6c) |

On 26.12, before 81f8324fa8: `test_intake_service_098`, `test_intake_rules_098`, `test_tickets_image_intake` 156 passed, 3 skipped.

`test_report_sticker_2820` and `test_sticker_rings_2820`: 70 passed; the test of the approval read an older urgency and the rings did not turn the
maintenance module on. With both corrected, these two and the cases of joined and held reports: 8 passed, 1 failed. The failure is
`test_a_serious_report_that_joins_an_open_draft_rings_in_the_quiet_hours[between-]`: on this base the second WhatsApp message to one person within a
minute waits (`rate_limited`, tried again); the critical alerts have an allowance of their own from WA-DANGER-LIMIT-2820 on. To be run again there.

NOT_RUN on this head: the screens and the rest of the server suite.
