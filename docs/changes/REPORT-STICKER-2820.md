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

A refusal is 429 `rate_limited` with `retry_after_s`, the same whichever limit was met. Numbers are constants, like the existing public limits.

| By | Limit |
|---|---|
| Phone (network + browser string, keyed hash, in memory only), per sticker | 3 reports an hour |
| Client network (/24 or /64), all stickers | 10 in 10 minutes, 30 an hour |
| Sticker | 30 attempts an hour; 20 new drafts a day; 5 open drafts; 100 joined reports a day |
| Installation, stickers only | 60 new drafts an hour, 200 a day, 200 open |
| Danger only, above the four caps | sticker: 2 open drafts, 5 new drafts and 20 joins a day; installation: 20 |
| Typed phone number (keyed hash) | 1 message a day |
| Messages to typed numbers | 50 a day in all; by the setting: 3 numbers a draft in the send hours only (default), or every number at any hour |
| Failed codes | the existing caps: 20 a minute per network, 300 a minute in total |

- An attempt is paid when its body starts, so a trickled or broken upload is not free.
- **Danger** is a serious problem (stopped between floors, sparks, dangerous) or words of danger in the text. When its reserve is used up as
  well, it joins the open draft of the same problem, or else any open draft of the sticker. A danger is
  **still refused** (429) after 120 joined reports of one sticker in a day; when the caps of the installation and its reserve are full and this
  sticker has no open draft; and by the limits of attempts, phone and network, which are judged before the text is read. The refusal screen
  offers the emergency number.
- Sticker drafts are counted **apart** from WhatsApp drafts. A flood of stickers cannot close the queue to known people.
- "The same phone" is an estimate: a page without cookies cannot recognise a phone. People behind one mobile network with the same
  browser share it, which is why it counts per sticker. The network, sticker and installation limits do not depend on it.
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

A draft keeps up to 20 reports with their text and up to 5 photos. Beyond that only the count and the time move - except that **words of danger
are always checked, always kept and always alert the team**: the shared list in the page's four languages (`DANGER-WORDS-2820.md`), also when
the classifier is off, and the installation's own urgent words. A joined danger rings by its own alert, again after 15 minutes or at once for another problem, so a false danger does not silence
a true one. At most 60 such texts are kept beyond the 20; past them the report still counts and rings,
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

| Data | Kept |
|---|---|
| Full phone number | until the decision, at most `draft_ttl_days` (14) |
| Text, photo, last digits | rejected or expired: `rejected_keep_days` (7); approved or merged: 30 days |
| The row (times and counts) | 90 days |
| Network address, browser | never stored; only a keyed hash in memory, for the limits |

Reports are outside the project backup, like all drafts. The stickers are inside it, like the team tags, because they are on the walls.
A restore only **adds** stickers that are missing today. One that exists stays as it is, so an old archive never revives a code that was
replaced, turned off or removed. (Putting back a copy of the whole machine or database file is outside this rule.)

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
| Filling one sticker's quota so real people cannot report | Possible for somebody at the wall, limited per network and phone. The refusal screen offers the emergency number, and the tags page shows refused reports. Accepted. |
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

## 12. Data (migrations 0278-0280)

- **0278** `report_stickers`: id, code, code_hash, name, place, kind, entity_id, location_id, department_id, category_id, created / replaced
  / disabled / removed stamps, last_scan_at, refused counter by day.
- **0279** `ticket_intake_drafts` rebuilt with the same columns and indexes plus channel `sticker`, `sticker_id`, `problem_key`,
  `report_count` and `related_ticket_id`.
- **0280** `report_sticker_reports` (one row a report, with its one photo).

## 13. Tests that must exist

Dead, off, replaced, removed and guessed codes byte-identical, with and without a body, for each route; every switch of section 10; the
card's exact set of keys; hostile text and pictures (location data gone, polyglot, bomb, wrong type); each limit and that WhatsApp drafts
are not affected; joining, including two at once; a repeated request id; no route or mode creates a request; phone erasure and retention;
handler scope on drafts and photos; the migration on a database with existing drafts; backup and restore of stickers.

## 14. Decisions for the owner

None blocks development. Decided by the owner (24.12.2026): the message to reporters goes to 3 numbers a draft in the send hours, and a
setting may widen it (section 9). Proposed: the emergency number is one setting for the installation (empty by default, so no button). Any site
needs the separate security review before `intake.stickers` is turned on.
