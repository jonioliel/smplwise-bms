# TENANT-DOCUMENTS-2820 - documents for residents (server)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANT-DOCUMENTS-2820`, from `release/2800-all` (`647109dc5`); target version 2.82 |
| Approved | the owner approved the mockup on 23.12.2026 (`pilot/MOCKUP-2820`, pictures 7 and 8); "I have read it" is a dated reading confirmation, not a signature |
| Status | the server is written on this branch; what ran is in "Tests" below |
| Migrations | 0275 (0276 and 0277 are reserved for this row) |
| Decided by the owner, 24.12.2026 | the committee sees only what is for the whole building or for it, and what it published; one version may be deleted, by the setting `documents.delete_scope` (default: yes), which the system administrator alone changes and the audit log keeps with its new value |
| Next step | the merge into 2.82; the management screen (row 9) and the residents' app (row 10) may start from this file |

Every example below is invented. Paths of the management are under `/api/v1`, paths of the residents under the gate's own prefix.

## The rules

1. A document belongs to **one building** and has versions. Residents see the **current version only**; the earlier ones stay for the management.
2. **Who sees it** is the audience rule of a message (`services/tenants/audience.py`: `rule`, `floors`, `units`, `roles`), with one difference: a
   message fixes its recipients when it is sent, a document is judged **again on every request**. A new resident sees the house rules; a resident
   who moved out, was removed, or no longer has the role stops seeing it on the next request. The rule `without_app` is refused: a document is
   read in the app. A person with several units is one person.
3. **Opening is not reading.** `opened_at` is written when the resident opens the document, `read_at` only when the resident presses "I have read it".
   A confirmation belongs to a version and to a resident card, and its date never changes.
4. **A new version** says what changed. With `ask_again`, whoever read an earlier version is asked to read again; without it, the earlier
   confirmations still count. An **opening** is counted for its own version alone: every new version starts at nobody, the resident sees it marked as new
   (`unseen`), and no message goes unless the publisher asked for one.
5. **A reminder goes only to whoever did not read** (for a document that asks for no confirmation: did not open the current version), through the messages module.
6. **An id proves nothing.** A document outside the resident's audience, a hidden, deleted or unknown one, and an old version all give the same
   uniform 404. The same holds in the management for a document of a building the caller may not see.
7. **A resident never receives the uploaded file.** The server turns the pages into JPEG pictures at the upload, in a separate limited process,
   and the app shows the pictures. Nothing in the file can run in a browser, and a resident's request never starts a parser.
8. While the module or `documents.enabled` is off, every route gives the uniform 404 (the residents' list is empty, `enabled: false`).

## Permissions

No new permission: a document is judged like a message to the same building.

| Who | May |
|---|---|
| may send messages to the building (`tenants.messages.send` there; the committee only while `committee.messages` is on) | everything below, on that building |
| `tenants.receipts` on the building | read the list, a document and its counts |
| a committee member who does not manage the building | see: published documents for the whole building (`all` without floors, units and roles) or for the committee, their current version only, and everything the committee published; any other document is the 404, and is not in the list, its `total` or its `kinds`. Publish; change, hide, delete and remind only for documents the committee published (else 403 `tenants_document_not_yours`; `may_change: false` in the answers); never delete a single version |
| anybody else, and any other building | 404 |

Who has read follows `messages.receipts`, exactly as in messages. `receipts` in the answers: `names` (people by name), `counts`, `small` (an
audience under three people, numbers hidden: `opened`, `read` and `done` are null), `none` (null too). The names need `names`; a reminder needs `names` or `counts`.
After the audience of a document was edited, a reader of `counts` gets `small` until a version asks everybody again: two counts around a change of one
apartment would tell whether it read. A reader of names is not affected.

## Settings (`tenants.settings`)

| Key | Default | Range | Who | Per building |
|---|---|---|---|---|
| `documents.enabled` | true | - | management | yes |
| `documents.ask_read` | true | - | management | yes: the first position of the switch "ask for a confirmation" |
| `documents.notify` | true | - | management | yes: the first position of the switch "send a message" |
| `documents.reminders_max` | 3 | 1-10, 0 = none | management | no: reminders per request to read |
| `documents.delete_scope` | `version` | `version`, `document` | system administrator | no: "deleting a published document": one version may be deleted, or the whole document only |
| `documents.max_mb` | 10 | 1-10 | system administrator | no |
| `documents.max_pages` | 40 | 1-100 | system administrator | no |
| `documents.deleted_days` | 30 | 1-365 | management | no: days a deleted document can be brought back; then it and its files are gone |

## Tables (migration 0275)

* `tenant_documents`: `id, building_id, title, kind (rules | minutes | guide), audience_json, ask_read, state (published | hidden | deleted), version`
  (the current number), `audience_changed`, `read_from` (the earliest version whose confirmation still counts), `reminders, reminded_at` (since `read_from`),
  `send_key` (one-time), `author_id, author_kind (management | committee), created_at, updated_at, deleted_at, deleted_by, revision`.
* `tenant_document_versions`: `id, document_id, n, file_id, what_changed, ask_again, send_key, published_by, published_at, deleted_at, deleted_by`; unique `(document_id, n)`.
* `tenant_document_files`: `id, building_id, name` (shown only, never a path), `kind (pdf | image), path, bytes, sha256, pages, pages_bytes, tries, state (ready | waiting | failed),
  uploaded_by, created_at`. No version refers to it yet = pending: its uploader only, 24 hours.
* `tenant_document_reads`: `document_id, version, card_id, unit_id, building_id, opened_at, read_at`; unique `(document_id, version, card_id)`.
* Files: `<data>/tenants/documents/<file id>/source.pdf|.jpg` and `p-001.jpg`...

A document or a version that was deleted, purged too, is still inside the backups made before that, until those backups are deleted; the deletion
dialog should say so in one sentence.

Backup: the tables and the original files travel; the page pictures do not. After a restore a file is `waiting` until the server has checked the
original again and made its pages (minutes); a page asked meanwhile gives 409 `document_preparing`. A preparation that runs out of time goes on from its last page in the next round. A pending file travels too and still expires
a day after its upload.
Pages that fail for a passing reason (out of time or memory) are tried in five rounds; a file that cannot be shown
is `failed`, and asking for it gives 409 `document_unreadable`.
The rows of `tenant_document_reads` of a resident go when his card is purged or erased; the resident's own copy of data has a section `documents`.

## The management

### `GET /tenants/documents/compose?building_id=`

```json
{"buildings": [{"id": "b1", "name": "Oak Tower", "site_name": "Oak"}], "building_id": "b1", "may_publish": true, "may_delete_version": true,
 "rules": ["all", "owners", "tenants", "committee", "business"], "kinds": ["rules", "minutes", "guide"],
 "floors": [{"id": "f3", "name": "3", "level": 3, "units": [{"id": "u21", "label": "21", "kind": "apartment", "cards": 2}]}],
 "limits": {"title": 80, "what_changed": 160, "max_bytes": 10485760, "max_pages": 40, "types": ["application/pdf", "image/jpeg", "image/png"]},
 "defaults": {"ask_read": true, "notify": true}, "author": "management"}
```

Whoever may only read (`tenants.receipts`) gets the buildings it may read; `may_publish` and
`may_delete_version` (the setting, and the management alone) are about the chosen building. Without `building_id` the first
building the caller may publish in is chosen, else the first it may read. `floors` is the picture of `GET /tenants/messages/compose` (units there carry the same extra name fields).

### `POST /tenants/documents/files?building_id=` (multipart, one field `file`) -> 201

```json
{"file": {"id": "9f0c...", "name": "garden-rules.pdf", "kind": "pdf", "bytes": 182044, "pages": 4, "expires_at": "2026-12-25T10:00:00Z"}}
```

The type is what the content says, never the name or the header. Refusals: 413 `too_large`, 415 `unsupported_format`, 422 `pdf_invalid`,
`pdf_refused` (active content, attachments or encryption), `too_many_pages` (`details.max`), `image_invalid`, `render_failed`;
`pages_too_large` (the pictures of all pages over 120 MiB);
409 `document_storage_full` (originals and pages over 5 GiB together, or under 1 GiB free on the disk); 503 `renderer_unavailable`; 429 `busy` when another file is being read
(the upload waits four seconds for it first). When the caller closes the connection the check stops, nothing is kept and the place is free at once.
Every page is drawn once, at the upload, at 1800 px, and written again smaller (down to 1200 px) until it is at most about 400 KB: a few seconds on a slow phone line.
A person has at most 10 pending files: an eleventh takes the place of the oldest.

### `POST /tenants/documents/preview`

`{"building_id": "b1", "title": "Garden rules", "audience": {"rule": "all", "floors": [], "units": []}, "notify": true}` ->

```json
{"building_id": "b1", "people": 52, "units": 27, "in_app": 41,
 "message": {"title": "New document: Garden rules", "body": "...", "in_app": 41, "by_whatsapp": 9, "not_reached": [{"reason": "no_phone", "n": 2}],
             "whatsapp": {"count": 9, "mapped": true, "minutes": 4, "share_pct": 50, "urgent": false, "late": false}},
 "token": "<plan>.<nonce>"}
```

`message` is null without `notify`, for an audience of nobody and for the next version of a hidden document. The `token` always comes, and
publishing asks for it with `notify: false` too. `in_app` = people with the app: only they can open it. No names and no numbers. For a new version, send
`{"document_id": "...", "notify": true}` alone: building, title and audience are the document's.

### `POST /tenants/documents` -> 201

`{"building_id", "file_id", "title", "kind", "audience", "ask_read": true, "notify": true, "token"}`. The token is one-time: the same request again gives
the document it made. 409 `tenants_preview_changed` (`details.preview`) when the audience or the channels changed since the preview,
409 `document_file_gone` (used, expired or another person's file). A floor or an apartment that is not in the building, here and in the preview and the
`PATCH`: 422 `tenants_audience_gone`, the same for a deleted, a foreign and an unknown one.
An audience of nobody is not refused (a new building): the document waits for its residents and no message is sent. The answer is that of
`GET /tenants/documents/{id}`.

### `GET /tenants/documents?building_id=&kind=&state=published|hidden|deleted&offset=&limit=`

Without `state`: published and hidden. The newest version first. `limit` 1-100, 50 by default.

```json
{"documents": [{"id": "d1", "building_id": "b1", "title": "House rules", "kind": "rules", "audience": {"rule": "all", "floors": [], "units": [], "roles": []}, "audience_gone": 0,
  "floor_names": [], "unit_labels": [], "state": "published", "version": 3, "pages": 12, "published_at": "2026-12-14T09:00:00Z", "ask_read": true,
  "author": "management", "receipts": "names", "people": 52, "opened": 45, "read": 41, "counted": "read", "counted_from": 2, "done": 41, "reminders": 1,
  "reminded_at": "2026-12-18T08:00:00Z", "deleted_at": null, "purge_at": null, "may_change": true, "revision": 4}],
 "total": 8, "offset": 0, "limit": 50, "kinds": {"rules": 2, "minutes": 3, "guide": 3}}
```

`people` is today's audience: whoever may open the document now. A resident, or an extra unit, whose first day has not come is not in it, gets no message
and no reminder, and joins on that day. `counted` says what `done` counts: `read` for a document that asks for a confirmation, else `opened`. Only people in
today's audience are counted, so `done` never passes `people`.
`counted_from` is the version `done` counts from: the current one when `counted` is `opened`, and the last one that asked to read again when it is `read`.
`opened` is always of the current version, so `read` 30 beside `opened` 4 is right after an update that did not ask again. In a document that asks for no
confirmation a new version also resets the reminders.

### `GET /tenants/documents/{id}`

`{"document": {...as above}, "versions": [{"n": 3, "published_at": "...", "what_changed": "Guest parking added", "ask_again": true, "pages": 12, "file_name": "house-rules.pdf", "bytes": 240112, "state": "ready", "deleted_at": null, "purge_at": null}], "may_remind": true, "reminders_left": 2}`

### `GET /tenants/documents/{id}/missing?offset=&limit=`

Who is still missing, in the building's order: `{"people": [{"card_id": "c1", "name": "Alon", "unit": "3", "unit_name": null, "state": "not_opened"}], "total": 11, "offset": 0, "limit": 50, "receipts": "names"}`.
`state`: `not_opened`, `opened` (opened, not confirmed), `no_app`. Without `names`: `people` is empty, and `total` is null unless `counts`.

### Changes (each with `revision`; an old one gives 409 `tenants_document_moved`)

| Route | Body | What |
|---|---|---|
| `PATCH /tenants/documents/{id}` | `{revision, title?, kind?, audience?, whole_building?, ask_read?}` | corrects the document; no message is sent |
| `POST /tenants/documents/{id}/versions` | `{revision, file_id, what_changed, ask_again, notify, token}` | a new version; `what_changed` is required |
| `POST /tenants/documents/{id}/remind/preview` | - | `{"missing": 11, "in_app": 8, "by_whatsapp": 0, "not_reached": [...], "whatsapp": {...}, "reminders_left": 2, "token": "..."}` |
| `POST /tenants/documents/{id}/remind` | `{revision, token}` | the reminder |
| `POST /tenants/documents/{id}/hide`, `/show` | `{revision}` | takes it from the residents, brings it back; confirmations stay |
| `DELETE /tenants/documents/{id}?revision=` | - | deleted; can be brought back for `documents.deleted_days` |
| `POST /tenants/documents/{id}/restore` | `{revision}` | brings a deleted one back, **hidden** |
| `DELETE /tenants/documents/{id}/versions/{n}?revision=&confirm={n}` | - | deletes one **earlier** version (the management alone). The screen asks twice, and `confirm` repeats the number: missing or different is 422. The current version: 409 `tenants_document_current_version`. While `documents.delete_scope` is `document`: 409 `tenants_document_version_kept` |
| `POST /tenants/documents/{id}/versions/{n}/restore` | `{revision}` | brings that version back, under both values of `documents.delete_scope` |

**A floor or an apartment that was deleted** stays in the audience of the document, where it reaches nobody; `audience_gone` counts them. The `PATCH` takes them
back as they are, so any edit goes through. When the new audience names no floor and no apartment while one was lost, it would open the document to
everybody: 409 `tenants_audience_widens`, unless `whole_building: true` comes with it.

Wording (26.12.2026): the owner approved "קומה או יחידה" in the text of `tenants_audience_gone`. The text of `tenants_audience_widens` says "הקומה או היחידה" with
the same word (it said "הדירה"); that sentence has no approval of its own.

A deleted version stays in `versions` with `deleted_at` and `purge_at`, its pages and file give 404, and after `documents.deleted_days` it is gone with
its file. Its number is not used again, and confirmations given to it still count.

All, the DELETE too, answer 200 with the body of `GET /tenants/documents/{id}`. The state of a file is in `versions[].state` only. Reminder refusals: 409 `tenants_receipts_off`, `tenants_receipts_small`, `tenants_remind_limit`,
`tenants_nobody_missing`, `tenants_document_moved` (hidden or deleted), `document_unreadable` (the file cannot be shown, so nobody can read it), `document_preparing` (its pages are not ready yet after a restore). WhatsApp in a reminder follows `messages.whatsapp_reminders`, and
only the first reminder may use it, as in messages.

### Files

* `GET /tenants/documents/{id}/versions/{n}/pages/{p}` - `image/jpeg`, for "open" in the screen. 409 `document_preparing` after a restore, 409 `document_unreadable` when the file cannot be shown.
* `GET /tenants/documents/{id}/versions/{n}/file` - the original, always as a download (`attachment`, `nosniff`, `Content-Security-Policy: sandbox`, `no-store`).

Any version the caller sees in `versions` that is not deleted.

## The residents' app (gate)

The feature word in `/api/me` is `documents`. Session as in messages. No query strings.

### `GET /api/documents`

```json
{"enabled": true, "waiting": 1, "documents": [
  {"id": "d1", "title": "House rules", "kind": "rules", "building": "Oak Tower", "version": 3, "published_at": "2026-12-14T09:00:00Z", "pages": 12,
   "what_changed": "Guest parking added", "ask_read": true, "state": "new", "read_at": null, "waiting": true, "unseen": true, "reminded_at": null}]}
```

* `state`: `new`, `opened`, `read`. `waiting`: asks for a confirmation that was not given - the card on the home screen. Waiting ones come first, then the newest.
* `what_changed` is empty for a first version. After a new version without `ask_again`, `state` stays `read` with the earlier date.
* `unseen`: the resident did not open the current version yet, also when `state` is `read`. Reading the document (`GET /r/api/documents/{id}`) ends it.
  `opened` is of the current version: whoever opened an earlier one and did not confirm is `new` again.
* `ask_read: false`: there is no button; `state` is `new` or `opened`, never waiting.

### `GET /api/documents/{id}`

`{"document": {...as above}}`; marks the current version opened. Listing does not.

### `GET /api/documents/{id}/versions/{n}/pages/{p}`

`image/jpeg`, the longer side at most 1800 px, `p` from 1. Only the current version. 409 `document_preparing` after a restore: try again later; 409 `document_unreadable`: the file cannot be shown, do not ask again. Ask for one page at a time.

### `POST /api/documents/{id}/read`

`{"client_request_id": "...", "version": 3}` -> `{"ok": true, "id": "d1", "version": 3, "read_at": "2026-12-24T12:05:00Z"}`. Again: the first date.
409 `document_changed` when a newer version was published meanwhile (load the document again); 409 `not_asked` when it asks for no confirmation;
404 as everywhere. Two people of one apartment confirm separately; one person with two cards confirms once.

A confirmation belongs to a person, not to a card. After the management wrote a new number on a card, what was opened and confirmed before does not
count for the new holder: not on the phone, not in `opened`, `read` and `done`, not for a reminder, and with no end - unless the management said it
is the same person. The earlier rows are kept beside the new holder's. Two cards of one phone are one person: a card added after the phone confirmed counts as
confirmed too. A document whose file cannot be shown (`document_unreadable`) is never `waiting`.

## The log

* Resident activity (ids only, never a title): `document.opened` (first time for a version), `document.read` - `{"doc", "version"}`.
* Audit: `tenants.document.published`, `.version_published`, `.changed` (field names), `.reminded`, `.hidden`, `.shown`, `.deleted`, `.restored`,
  `.purged`, `.version_deleted`, `.version_restored`, `.version_purged`, `.file_uploaded`, `.file_refused` (the code), `.downloaded` - ids, counts and closed words, never the title or the file name.
* The message of a publication and of a reminder is an ordinary message of the messages module, in its list, its log and its limits.
* **Whoever's first day comes later.** Whoever was already registered when the message of a publication went out, with a first day still ahead, gets "a new
  document" when the day comes: once, between 9:00 and 20:00 by the site's clock, by the channels of any message, for a document that is published
  then (`services/tenants/document_arrivals.py`, every ten minutes; a server that was off catches up for 7 days; audit `tenants.document.told_later`). Whoever was
  registered after the publication, or opened the document alone, is not told.
* **The committee and the title.** A committee member who does not manage the building does not get, in the list of messages, in one message, and
  in a resident's file, a message about a document that member may not open: it is not in the list or its total, and its id is not found. The message is tied to
  its document by its send key (`document:<id>:<version>`), so there is no new column.
* A new version of a hidden document tells nobody, and showing it again does not either.
