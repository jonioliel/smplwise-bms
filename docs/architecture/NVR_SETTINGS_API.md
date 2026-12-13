# NVR settings API (CR-020)

**Status:** contract proposal, 2026-10-01. Nothing implemented. Change request: `docs/changes/CR-020-NVR-CAMERA-SETTINGS.md`.
Adapter layer and migration: `NVR_VENDOR_ADAPTERS.md` ("ADP §n"). Client: `frontend/src/api/nvr-settings.ts`.

All routes are under `/api/v1`, JSON, the error model of `smplwise/errors.py` (`code`, `user_message` in Hebrew,
`retryable`, `correlation_id`, `details`). Identifiers in paths: `recorder_id` (`nvr-1`), `camera_id` (the Arx camera id,
random, stable), `stream_ref` (the vendor's own stream key; Hikvision: the streaming id `101`, `102`, `103`). No route
returns a device address, a device user name, a password, a serial number or a MAC.

## 1. Vocabulary

| Term | Meaning |
|---|---|
| recorder | One NVR (or later a Frigate instance), row of `recorders`. Phase 1: exactly `nvr-1`, the add-on's NVR |
| channel / `source_ref` | The recorder's own camera key: Hikvision InputProxy channel id (`"1"`), Frigate camera name later |
| stream | One encoder output of a channel. `role`: `main` (Hikvision N01), `sub` (N02), `third` (N03), `other` (N04+) |
| encoding | The normalized fields of §3.3 |
| options | What the device accepts for one stream, read from its capability document (§5.1) |
| etag | `sha256` (first 16 hex) of the whitespace-normalized device document of that stream at read time |

## 2. Permissions

| Permission | Holder | Guards |
|---|---|---|
| `system.configure` (existing) | system administrators | every read route of this document (owner Q6 may widen to the NVR-permission holders of `_require_read`) |
| `nvr.configure` (**new**) | `system_admin` only; added to `SYSTEM_PERMISSIONS` in `routers/access.py`, so no custom role can carry it | every write: encoding PUT, undo of a `stream_encoding` / `channel_*` change, add / remove channel |

Both are checked at installation scope **and** on the camera's chain (`services.access.require_camera(conn, principal,
camera_id, perm)`, T055): an explicit deny on the camera, its floor or site removes the camera from lists (filtered) and
answers 403 on its routes (403 before 404). `nvr.config.stream` (formerly sensitive, unused) was removed in S2 (owner
decision 2026-10-03; migration 0050 strips it from custom roles). S2 deviations from this contract: CR-020 §9.

## 3. Routes

### 3.1 `GET /nvr/recorders`

```json
{
  "recorders": [{
    "recorder_id": "nvr-1", "name": "NVR ראשי", "vendor": "hikvision", "model": "DS-7616NI-FAKE", "firmware": "V4.84.000 fake",
    "enabled": true, "online": true, "checked_at": "2026-10-01T09:12:03Z",
    "capabilities": {
      "read_encodings": true, "write_encodings": true, "add_channel": true, "remove_channel": true,
      "max_channels": 16, "used_channels": 10, "encoding_fields": ["codec", "profile", "resolution", "fps", "bitrate_mode", "bitrate_kbps", "quality", "gop", "svc", "smart_codec"]
    },
    "error": null
  }],
  "can_write": true
}
```

`online` / `error` come from the adapter's `health()` (one `deviceInfo` GET, 4 s timeout). NVR-less mode: 409
`nvr_not_configured` (as every NVR route).

### 3.2 `GET /nvr/cameras?recorder_id=nvr-1`

Every channel of the recorder(s) - offline ones and those disabled in Arx included - with every stream. One device read
per recorder: `GET /ISAPI/Streaming/channels` + `InputProxy/channels` (+ `/status`). `recorder_id` omitted = every
recorder (one in phase 1).

```json
{
  "cameras": [{
    "camera_id": "c7f3...", "recorder_id": "nvr-1", "source_ref": "1", "channel": 1,
    "name": "כניסה", "online": true, "enabled_in_arx": true,
    "streams": [{
      "stream_ref": "101", "role": "main", "enabled": true,
      "codec": "H.264", "codec_raw": "H.264", "profile": null,
      "resolution": "2560x1440", "fps": null, "fps_full": true,
      "bitrate_mode": "VBR", "bitrate_kbps": 3072, "quality": 60, "gop": 50,
      "svc": true, "smart_codec": false, "b_frames": null,
      "webrtc": "no", "webrtc_reason": "svc",
      "fields": {"b_frames": {"supported": false, "editable": false}, "profile": {"supported": false, "editable": false}},
      "writable": true, "not_writable_reason": null,
      "etag": "9b1e4c0a77d2f1e3"
    }],
    "error": null
  }],
  "recorders_failed": [],
  "stale": false,
  "can_write": true
}
```

Rules:
- A field the device document does not carry is `null`, and `fields.<name>.supported:false`. `fields` lists only the
  exceptions; an absent key means `{supported:true, editable:can_write}`. Never a default value.
- `fps`: frames per second (`maxFrameRate / 100`); `fps_full:true` when the device says `0` (the camera's full rate).
- `bitrate_kbps`: `constantBitRate` under CBR, `vbrUpperCap` under VBR. `quality`: `fixedQuality` (VBR only).
- `webrtc` / `webrtc_reason`: `nvr.webrtc_verdict` on the normalized encoding, unchanged logic.
- `writable` is always `null` in this list (frozen 2026-10-03, CR-020 section 9.2): only §3.3 and the options route discover it.
- The streaming document fails: the cameras come from the registry (`cameras.capabilities_json.encoding`: main and sub
  only), `stale:true`, `error` = the adapter's code, `etag:null`, nothing editable. Never a 5xx for a device failure.

### 3.3 `GET /nvr/cameras/{camera_id}`

The one camera as in §3.2, plus per stream `options` (read now, cached per process by recorder + stream + codec; see §5.1):

```json
{
  "camera": { "...": "as §3.2" },
  "options": {
    "101": {
      "codec": ["H.264", "H.265"],
      "profile": {"H.264": ["Baseline", "Main", "High"], "H.265": ["Main"]},
      "resolution": {"H.264": ["2560x1440", "1920x1080", "1280x720"], "H.265": ["2560x1440", "1920x1080"]},
      "fps": [25, 22, 20, 18, 16, 15, 12, 10, 8, 6, 4, 2, 1, 0.5], "fps_full": true,
      "bitrate_mode": ["CBR", "VBR"], "bitrate_kbps": {"min": 32, "max": 16384}, "quality": [10, 30, 45, 60, 75, 90],
      "gop": {"min": 1, "max": 400}, "svc": true, "smart_codec": true, "b_frames": false,
      "locks": {"smart_codec": ["gop", "bitrate_mode", "quality"]},
      "source": "capabilities"
    }
  }
}
```

PROVISION-H265-PROFILES-2640: a device that names smart codec per codec (Provision-ISR's `h265plus` / `h264plus` tokens) adds
`"smart_codec_by_codec": {"H.264": false, "H.265": true}` - smart codec ("+") exists only under a codec marked true; without the
member `smart_codec` holds for every codec (Hikvision's one `SmartCodec` block). Provision-ISR lists `encodeLevel` once per stream,
so `profile` carries that list under EVERY H.26x codec the device offers (before 2.64 it was listed for H.265 only when the stream was
already H.265, and every H.264 -> H.265 switch was skipped as `profile_unavailable`).

H265PLUS-HIK-2640 (Hikvision): two more members say where the smart codec offer comes from.
`"smart_codec_cap"` is what the capability document says: `listed` (a `<SmartCodec>` block in `<Video>`, with no `opt` (or an empty one) on its
OWN `<enabled>`, or one that contains `true`), `refused` (an explicit `opt` without `true`, or an `isSupport...SmartCodec` element that
says `false`), `silent` (no element named smart codec anywhere) or `unclear` (named in a shape Arx does not read). Only `silent`
lets the stream's own document speak: when the stream document (`GET /ISAPI/Streaming/channels`) carries a `SmartCodec` block,
the stream is offered smart codec under the codec it runs NOW only: `"smart_codec": true`,
`"smart_codec_by_codec": {"H.264": true, "H.265": false}` on an H.264 stream (H.264+), the same locks as a listed block, and
`"smart_codec_source": "stream"`. The block's presence under H.264 does not prove the encoder takes H.265+; that is offered once the
stream runs H.265 and its own document shows the block there (two writes, each proven by the device). `"smart_codec_source"` is
`"capabilities"` for a listed block, `"stream"` for the inferred offer, `"device_refused"` when the recorder answered OK to an
inferred ON and did not take it (§3.4: the offer is withdrawn for that recorder, stream and codec for 24 h, or until the stream shows
it on), and `null` otherwise. The lab recorder of 2026-12-13 (DS-7616NXI-K2(D), V4.84.101) is `silent` on all 32 streams and carries
the block in the 24 camera streams (none in the door-station streams). Provision-ISR options carry neither member and pass unchanged.

`GET /nvr/cameras/{camera_id}/streams/{stream_ref}/options?codec=H.265` answers one stream's options for a codec the
stream is not on yet (Hikvision `dynamicCap` when the firmware has it, else the static capability document). A stream
whose capability documents cannot be read has `options: null` and `writable:false, not_writable_reason:"capabilities_unreadable"`.

### 3.4 `PUT /nvr/cameras/{camera_id}/streams/{stream_ref}` (S2)

```json
{ "if_match": "9b1e4c0a77d2f1e3", "confirm": true, "changes": { "svc": false } }
```

Only the fields being changed; at least one. Answer 200:

```json
{
  "change": {"id": "ch_01J...", "status": "applied", "kind": "stream_encoding", "created_at": "2026-10-01T09:14:20Z"},
  "stream": { "...": "the stream re-read from the device, §3.2 shape, new etag" },
  "applied_fields": ["svc"], "unchanged_fields": [], "device_changed": {}, "reboot_required": false
}
```

`device_changed` (PROVISION-H265-PROFILES-2640): the encoding fields the DEVICE changed although the request did not name them,
`{field: [before, after]}` from the etag-checked reading before the write and the verified one after it (e.g. a recorder that pulls
the bitrate into the new codec's range on a codec switch). They join the change's `fields` (so the change log shows them and the undo
writes them back), the row's note says so (`nvr.device_changed`), and the outcome audit row names them (`device_fields`).
Window (safety review 2026-12-13, finding 5; re-review R11): a foreign change made between the pre-write read and the verify read
cannot be told apart and is recorded the same way. That window is the duration of the write itself: usually a few seconds, at most
the write timeout (25 s for the Provision-ISR `SetVideoStreamConfig` and for the Hikvision PUT) plus the verify read. It is never
reverted silently - the change-log row lists it and only the operator's undo of that change writes it back. A write whose outcome is
unknown has no such bound: see the unconfirmed entries (§3.5).

Validation, in this order, all **before** any device write:

| Field | Type | Rule | Device element (inside `<Video>`) |
|---|---|---|---|
| `codec` | string | in `options.codec` | `videoCodecType` |
| `profile` | string | in `options.profile[codec]`; dropped silently when the codec has no profile element | `H264Profile` / `H265Profile` |
| `resolution` | `"WxH"` | in `options.resolution[codec]` (the codec after this change) | `videoResolutionWidth` + `videoResolutionHeight` |
| `fps` | number or `"full"` | in `options.fps`; `"full"` only when `options.fps_full` | `maxFrameRate` (x100; `"full"` = 0) |
| `bitrate_mode` | `CBR` / `VBR` | in `options.bitrate_mode` | `videoQualityControlType` |
| `bitrate_kbps` | integer | `min..max`; applies to the mode after this change; the value the stream holds now (mode unchanged) is accepted as it is, even outside `min..max` | `constantBitRate` (CBR) / `vbrUpperCap` (VBR) |
| `quality` | integer | in `options.quality`; VBR only | `fixedQuality` |
| `gop` | integer | `min..max`; the value the stream holds now is accepted as it is | `GovLength` |
| `svc` | boolean | `options.svc` true | `SVC/enabled` (`SVCMode` kept as is) |
| `smart_codec` | boolean | `options.smart_codec` true; `true` only under a codec `smart_codec_by_codec` does not mark false | `SmartCodec/enabled` (Provision-ISR: the `h265plus` / `h264plus` token) |
| `b_frames` | boolean | `options.b_frames` true (false on the lab firmware: 422 `field_not_supported`) | the device's own B-frame element |

Codec change (2026-10-04): the profile and resolution lists are those of the NEW codec (the options of
`?codec=<new>`, so `dynamicCap` applies; the static capability lists when that read fails). A profile or a resolution the
stream keeps (not named in `changes`) that the new codec does not offer is 422 `value_not_allowed` with
`details: {field, codec, allowed}` and a Hebrew `user_message` naming the field and the codec; nothing is written. The same
holds for smart codec kept ON into a codec without its own "+" variant (`field: "smart_codec"`, `allowed: [false]`).
H265PLUS-HIK-2640: smart codec turned ON from the stream's own document (`options.smart_codec_source: "stream"`) is written alone:
the same request with any other field changed is 422 `smart_codec_alone` (`details.field: "smart_codec"`, `codec`; a Hebrew
`user_message` naming H.264+ / H.265+), nothing is written. So a device that answers OK and ignores the block leaves nothing half
changed. Turning it OFF is not limited, and is allowed on every stream whose document carries the block, whatever the capability
document says (review M2b: a camera put on "+" in its own web page can always be switched back). When the verify read after a
write whose ONLY field is smart codec (on a Hikvision stream whose options come from a capability document or a stream document)
still shows the old value, the answer is 409
`nvr_smart_codec_not_accepted` (not `nvr_no_effect`), with `details: {change_id, fields: ["smart_codec"], field, codec,
requested}` and the Hebrew line "המקליט לא קיבל את השינוי: H.265+ לא הופעל, וההגדרות נשארו כפי שהיו." (or "לא כובה"). The
change row stays `no_effect` with `error: "nvr_smart_codec_not_accepted"`; an audit row (`phase: "answer"`) records it; Arx does not
retry; an inferred ON that was not taken withdraws the offer (`smart_codec_source: "device_refused"`, §3.3).
PROVISION-H265-PROFILES-2640: the 2026-12-12 site capture holds main streams at 4096 kbps under a published maximum of 3072 - the
Provision adapter's own range check (the last line behind this validation) checks only the values a write INTRODUCES, so such a value
never blocks a codec change, and an undo may put it back (`restore`, §3.5).
The screen reads `GET .../options?codec=` as the envelope of §3.3 and uses its `options` member.

Cross-field: a field locked by another field's value after this change (`options.locks`) is 422 `field_locked`. Only
elements present in the current document are written; the one insertion is `constantBitRate` right after
`videoQualityControlType` when switching to CBR on a document that has none (ISAPI element order). Every other element
of the document is kept byte for byte (text-level edits, as `nvr_write.motion_document`; no XML re-serialization - a
namespace prefix rewrite is refused by Hikvision firmwares).

### 3.5 Undo

The existing `POST /nvr/changes/{change_id}/rollback` (the change's `permission` is `nvr.configure`, so the same
permission). For `kind = stream_encoding` it additionally: refuses 409 `stale` when the stream's current etag is not the
etag of the change's `after` document (someone changed it since); runs the same two-phase path as §4 (rollback is a
write); refreshes the registry (§5.3). `GET /nvr/changes?camera_id=` filters the existing change log (new query param).
The UI offers undo on the success toast (10 s) and in the change log.
Security review 2026-10-04 (finding 1): the undo document is the stream's CURRENT reading with only the fields the change
modified put back (`stream_document`), never the stored whole `before` document - a field someone else changed meanwhile is
kept. A change settled after an unknown outcome (§4, janitor) is `applied` only when its fields have the new values AND
every other encoding field still has its value from before the change; otherwise it is `diverged` (audit `phase:"settle"`
with `foreign_change: true`). Response shapes unchanged.
PROVISION-H265-PROFILES-2640 - the undo restores the EXACT old values, never clamped into today's published range: the values come
from the change's `fields` (the device's own side effects included, see `device_changed` in §3.4) and pass the adapter's range check
as `restore` (the device held them before; the device itself still decides). A device that refuses one answers the refusal
(e.g. 409 `nvr_rejected`, `details.device_code`) and the change stays `applied` (the undo can be tried again). An undo that switched
the codec back but finds a bitrate / GOP moved again by the codec switch completes with ONE more write of exactly those values
(no codec change; its own pending row, audit `phase:"attempt"` with `completes: <first row>`, note `nvr.rollback_rest`); applied,
the first row is `applied` too and the change `rolled_back`. A `diverged` answer names the fields the device did not take
(`details.not_applied`).

PROVISION-H265-PROFILES-2640, safety review 2026-12-13 - what the undo writes, and when it is done:
- A change's `fields` hold `[from, to]` entries (the fields asked for, and the device's own changes during a CONFIRMED write) and,
  from the janitor's settle of a write whose outcome was unknown (`diverged`), `{"from", "to", "unconfirmed": true}` entries: the
  other encoding fields that read differently than right before the write - "changed during an unclear write, not confirmed as ours"
  (note `nvr.unclear_changed`, settle audit `unconfirmed_fields`). The same holds for the bulk path (`unknown_diverged`, §3.7/3.8);
  undo-all never touches such an item (it undoes `applied` items only).
- Never written back: a value that was None before, `b_frames`, a field the stream's document no longer carries (the CBR bitrate
  excepted, inserted with the switch back to CBR). The undo writes the rest (codec and smart codec still go back) and is classified
  on what it wrote; the values it could not put back and that still differ are `not_restored` - in the answer
  (`{field: [now, before]}`), in the undo row's `fields` as `{"from", "to", "not_restored": true}`, its note (`nvr.not_restored`)
  and its outcome audit row.
- Unconfirmed values are not written back by the undo itself. While one of them (or a `[from, to]` value a completing write did not
  get back) still differs, the change is NOT `rolled_back`: it keeps its status, gets `error: "partially_restored"`, and the answer
  is 409 `nvr_partially_restored` with `details: {rollback_of, remaining: {field: [now, before]}, unconfirmed: [names],
  not_restored?, change_id?}`.
- "החזרת הערכים הנותרים": `POST .../rollback` with `{"confirm": true, "restore_remaining": true, "if_match": "<etag>", "fields":
  {field: value to write}}` - the operator's explicit, confirmed action - writes exactly the recorded before-values still missing
  (unconfirmed ones included) with `restore`; authorized, audited (`remaining: true`), behind the write switch and the batch lock like
  any write; note `nvr.rollback_remaining`. Re-review R1: the request is bound to its confirmation - `if_match` is the etag of the
  stream reading the dialog was built from, `fields` exactly the values it listed. A missing / malformed binding is 422 `validation`;
  another etag, or a set (names or values) other than the server's own from its fresh reading, is 409 `stale` (`details.remaining` is
  the server's set) and nothing is written. The 409 `nvr_partially_restored` carries `details.etag` (the reading its `remaining` was
  judged on) and `details.actions: ["restore_remaining", "leave_as_is"]`.
- "השארה כפי שהוא" (re-review R2): `POST .../rollback` with `{"confirm": true, "leave_as_is": true}` closes a change that is partially
  restored NOW: status `closed_partial`, `error` cleared, note `nvr.left_as_is`; NO device write (neither the NVR connection, the write
  switch nor the batch lock is involved); one audit row `phase: "leave"` with `left: {field: [shown, before]}` (judged on the newest
  reading Arx holds of the stream), `unconfirmed: [names]`, `written: false`. 201 `{change, left, written: false}`. Anything that is
  not partially restored now is 409 `not_partially_restored` (audited); both flags together are 422 `validation`. A `closed_partial`
  change is no longer undoable (409 `not_rollbackable`) and undo-all reports its item `unchanged` / `left_as_is`.
- Partially restored is derived on read (re-review R9): a change is partially restored NOW only while it carries the stored mark,
  is `applied` / `diverged`, and the newest row that left a reading of its stream (`applied`, `diverged`, `no_effect`, `rolled_back`)
  is the change itself or one of its own undo rows. An undo of that undo row clears the mark (its change is fully applied again); a
  newer change of the stream ends it (resume is refused then, R10). A fresh reading Arx takes of the stream (the undo's own pre-read,
  any write's verify, the janitor's settle) that shows every recorded before-value that can be written back closes it as
  `rolled_back` without a write (audit `phase: "closed"`, `reason: "values_shown"`); the undo then answers 201 with `written: false`.
  Every stream row of `GET /nvr/changes` and `GET /nvr/changes/{id}` carries `partially_restored` (boolean);
  `GET /nvr/changes?camera_id=&partially_restored=true` lists only those, whatever their age (re-review R5: the editor pins them
  above its last five rows).
- Resume (finding 3; re-review R10): when the stream's etag equals the `etag_after` of an earlier undo row of the same change (a
  completing write refused, a restart between the two writes, a deadline), the undo continues from there instead of answering
  `stale`: one write of the bitrate / GOP still missing (or, with `restore_remaining`, every remaining value); audit `resumes: <that
  row>`. Equal content is not enough: no other change row of the same stream (any row that is not one of this change's own undo
  rows, whatever its status) may exist after that undo row - a stream brought back to the same values by later changes (3072 -> 2048
  -> 3072) is someone else's now, and the answer is `stale`. Anything else missing is still `stale`.
- The completing write passes the batch lock, the permission and the pending check again (finding 4). When it applies, the earlier
  `diverged` undo row whose values the stream now shows becomes `applied`, with its own audit row (`phase: "complete"`, finding 7).
  Re-review R8: the janitor does the same when it settles a completing write `applied` (the `complete` row has no actor).
- Audit of a partial undo (re-review R3): the outcome (or settle) row of an undo that left values behind is `decision: "denied"`,
  `reason: "partially_restored"`, with `outcome: "partially_restored"`, `remaining: [names]`, `unconfirmed: [names]` (its `status`
  stays the row's own, e.g. `applied`); the 409 `nvr_partially_restored` that follows a write is audited too (`phase: "answer"`,
  `reason: "nvr_partially_restored"`, the same names, `change_id`).
- An undo that puts smart codec back writes the token the stream had (Provision-ISR `h265smart` stays `h265smart`, finding 6).

### 3.7 The same change on many cameras (S2 phase C, backend 2026-10-03)

Implemented in `routers/nvr_batch.py` and `services/nvr_batch.py` (record: CR-020 §9.4). The batch runs on the SERVER in
a background thread, one camera at a time; closing the page never stops it; every decision is read from the database.
All four routes need `nvr.configure` at installation scope (system_admin only). Batches are always on (owner 2026-10-03):
`GET /nvr/cameras` and `GET /nvr/cameras/{id}` carry `can_batch` (= `can_write`).

`POST /nvr/stream-batches` → **202**

```json
{ "confirm": true, "changes": { "svc": false }, "recorder_id": "nvr-1",
  "targets": [ { "camera_id": "a1b2…", "stream_ref": "101", "if_match": "<16 hex>" }, { "camera_id": "c3d4…", "stream_ref": "201", "if_match": "…" } ] }
```

Order: permission (read connection, before the body) → `confirm` literal `true` (422 `confirm_required`, audited, no
device read) → shape: `changes` must be exactly `{"svc": false}` (422 `batch_field_not_allowed`), 2 or more targets
(the input-size guard is 1024; there is NO product cap), no camera or stream twice, strict types (422 `validation`) →
`nvr.configure` on EVERY target camera's chain (the first deny is 403 for the whole batch, audited) → NVR-less mode →
all targets on one recorder (422) → 409 `batch_in_progress` when a batch already runs on that recorder → read-only
preflight: ONE LIST read for the recorder, then per target: the stream belongs to the camera (404), role `main`, codec
`H.264`, SVC on now (422 `batch_target_not_allowed`, `details.reason` `role|codec|svc`), etag = `if_match` (409 `stale`,
`details.index` + the current `stream`), a capability document (503 `capabilities_unreadable`), the §3.4 validation →
under the write lock: 409 `write_in_progress` when a single change is pending on a target stream; one `queued` placeholder
row per target (`batch_id`, `batch_index`), the batch record, the recorder lock, ONE audit row `nvr.stream.batch`
`phase:"attempt"` naming the actor - committed before the runner starts. Any refusal writes nothing but its audit row.
Every check of the preflight is repeated by the item at its own turn (devices change between items).

`GET /nvr/stream-batches/{batch_id}?offset=0&limit=200` (limit ≤ 500) and `GET /nvr/stream-batches[?active=1]`:

```json
{ "batch_id": "…", "kind": "write", "state": "running", "recorder_id": "nvr-1", "total": 3, "done": 1, "current_index": 1,
  "counts": { "applied": 1, "running": 1, "queued": 1 }, "hidden": 0, "offset": 0, "limit": 200, "next_offset": null,
  "items": [ { "index": 0, "camera_id": "…", "stream_ref": "101", "status": "applied", "change_id": "…", "rollback_of": null,
               "error_code": null, "user_message": "נשמר." } ],
  "created_at": "…", "started_by": "joni", "stopped_at": null, "stopped_reason": null, "source_batch_id": null, "can_rollback": false }
```

Item `status`: `queued | running | unknown | applied | unchanged | refused | failed | no_effect | diverged | not_attempted |
rolled_back`; `error_code` e.g. `nvr_busy`, `stale`, `forbidden`, `earlier_failure`, `earlier_unknown`, `stopped`,
`interrupted`. Batch `state`: `running | completed | stopped | failed | interrupted`; `stopped_reason`: `user_stop`,
`item_failed`, `item_refused`, `forbidden`, `unknown_not_applied`, `unknown_unverified`, `unknown_diverged` (2026-10-04),
`deadline` (2026-10-04), `interrupted` (restart / dead runner), `shutdown`, `error`. Each item also has `reboot_required`
(bool) and the status a `reboot_required` count (2026-10-04). Items of a camera outside the caller's `nvr.configure` camera scope are left out (`hidden`).
The list form answers `{batches: [summary…]}` (running ones with `active=1`, else the latest 20).

`POST /nvr/stream-batches/{batch_id}/stop` → 200 status. No confirmation (the safe direction), idempotent: the still
`queued` items become `not_attempted` (`stopped`); the camera in flight is never interrupted. Audited `phase:"stop"`.

`POST /nvr/stream-batches/{batch_id}/rollback` body `{"confirm": true}` → **202**: undo-all as a NEW batch (`kind:
"rollback"`) of single undos (§3.5) of the source batch's `applied` items in REVERSE index order, `nvr.configure` on every
camera. ONE confirmation for all (the toast press is that confirmation). Items not applied are skipped. 409
`not_rollbackable` when the source is a rollback batch, has nothing applied, or still has a `running` / `unknown` item;
409 `batch_in_progress` while a batch runs on the recorder.
PROVISION-H265-PROFILES-2640 (re-review R7) - undo-all carries on: an item the undo could not (fully) put back - refused for that
stream (`stale`, `nvr_rejected`, `not_rollbackable`, ...), `no_effect`, `failed`, or `diverged` (partly restored) - is stepped
over whatever the batch's refusal policy: it keeps its row, is listed (`skipped: true`, the status's `skipped` count, one audit row
`phase: "skip"`) and the run goes on. It still stops on a refusal of the whole recorder (`forbidden`, the write switch off,
`source_unavailable` / `source_timeout`, `nvr_busy`, `batch_in_progress`), on the item deadline and on an unknown outcome. A
second undo-all orders the streams no undo has tried yet first (reverse index order), then those an earlier undo stepped over or
left partly restored (reverse index order); queued, not attempted and refused-for-a-stop-code undo rows are not tries. Re-review
R6: a status item (of the source batch or of the undo-all) whose change is partially restored now says `error_code:
"partially_restored"` (`user_message` "בוטל חלקית."), whatever its status; the status carries `partially_restored` (their number).

Runner rules: per item, again `nvr.configure` + the camera (a deny added mid-batch stops it, item `refused/forbidden`);
then the unchanged §4 path through `write_stream(..., batch, adopt)` / `rollback_stream(...)` - the placeholder is claimed
`queued → pending` atomically (a stop that won the race leaves it `not_attempted`; no PUT). The first non-success stops
the batch; the rest `not_attempted` (`earlier_failure`). No retry, no re-order, no skip (undo-all: see R7 above). An item already set as asked
counts `unchanged` and the batch goes on. **Unknown outcome** (§5.2 timeout after the PUT): the batch stops, waits
`UNKNOWN_SETTLE_MIN_S` (45 s, the device may still be applying the PUT), makes ONE read-only check of that camera
(`_settle_one`) and continues by itself only when the reading PROVES the new value (`applied`); not applied, partial or
unreadable → state `interrupted` (`unknown_not_applied` / `unknown_unverified`), the rest `not_attempted`
(`earlier_unknown`); an unreadable item stays `unknown` until the janitor settles it, and undo-all waits for that.
While a batch runs on a recorder, a single `PUT` (§3.4) or single undo (§3.5) there is refused 409 `batch_in_progress`
("מתבצע שינוי מרובה"). **Restart**: at start-up every batch left `running` becomes `interrupted` (its one pending item
settled by a read when due, the queued items `not_attempted/interrupted`); the janitor does the same for a batch whose
heartbeat (`settings` key `nvr.batch.<id>.beat`, written before every item) is older than 180 s and whose runner is not in
this process. A write is never resumed. Shutdown: each runner ends after its current camera.

Storage (no migration): items are `nvr_changes` rows (0050's `batch_id`, `batch_index`); `queued` placeholders are outside
the partial unique index of pending rows and invisible to `settle_pending`. The batch record (`nvr.batch.<id>`), its
heartbeat and the device lock (`nvr.batch.active.<device_key>`) are `settings` keys, never returned by the settings API,
never written to a backup and never deleted or brought back by a restore.

**Security review fixes (2026-10-04, branch `pilot/CR020-s2c-fixes`) - contract changes, all backward compatible
(additive fields / values; no field removed or renamed):**
- Unknown outcome: the check counts `applied` only when SVC is off AND every other encoding field is unchanged from the
  reading before the PUT; otherwise the item is `diverged` and the batch ends `interrupted` with the NEW `stopped_reason`
  `unknown_diverged` (the rest `not_attempted/earlier_unknown`). Undo / undo-all restore only our field on the current
  reading (§3.5).
- Hard time limit: each item's device work runs under a wall-clock deadline (90 s; a trickling device cannot hold it).
  Past it before the PUT: item `refused`, NEW `error_code` `source_timeout`, batch `interrupted` with the NEW
  `stopped_reason` `deadline`; past it after the PUT: the existing unknown-outcome rule. A runner still inside one item
  150 s after it began is abandoned by `POST .../stop` or by the periodic recovery: batch `interrupted` / `deadline`, the
  device lock released at once, its queued items `not_attempted` (`interrupted`) and never sent; an item whose PUT was in
  flight stays `running` until the janitor settles it by a read.
- `GET /nvr/stream-batches[/{id}]` and `POST .../stop` answer on a READ connection; a GET never ends a dead batch and never
  reads the device. A batch whose runner is gone is ended by the periodic maintenance (every 30 s) or at once by a stop
  (`stopped_reason` `interrupted`). The UI therefore may see `state: "running"` for up to ~30 s after a crash.
- NEW fields: every item carries `reboot_required` (bool, the NVR answered "reboot required"); the status carries
  `reboot_required` (count of such items). The UI should show it (owner: "show the operator").
- The lock is per DEVICE (`adapter.device_key`; today every recorder row is the add-on's NVR, so all rows share one key):
  a batch through one recorder row refuses single writes through another row of the same NVR (409 `batch_in_progress`).
- The permission (`nvr.configure` at installation + the camera) is checked again under the write lock right before the
  item is claimed; a deny added during the item's device reads stops it (`refused/forbidden`, no PUT).
- `POST .../{id}/rollback` with an id that is not 16 lowercase hex: 404 `not_found` BEFORE the confirmation check (was
  422 `confirm_required` audited with the raw id); nothing about the id is audited.
- A body that is not JSON, or nested too deeply for the parser (inside the 1 MB cap), is refused 422 `confirm_required`
  (not a JSON object), audited - never a bare 500. Same for the single write (§3.4).
- Not changed (accepted, documented): `total`, `counts`, `current_index` and `hidden` still count items of cameras outside
  the caller's scope (only system_admin holds `nvr.configure`). The add-on runs ONE worker process: start-up recovery
  interrupts every running batch, and "is the runner alive" is this process's memory; a second worker needs a per-process
  id first.
- Open: an index on `nvr_changes(batch_id, batch_index)` needs a migration (0052 is the NVR connection feature, 0053 is
  reserved) - not added; the status queries scan `nvr_changes`, which is small (one row per change).

### 3.8 One encoding change on many streams (phase D, 2026-10-04)

Owner request 2026-10-04: change ALL the encodings of ALL the cameras in one operation (e.g. every stream to H.264). Implemented
in `services/nvr_encoding_batch.py` (plan, preview, start) on the §3.7 machinery (record: CR-020 §10). Same permission
(`nvr.configure` at installation, then on EVERY target camera), same audit family (`nvr.stream.batch`, details
`mode: "encoding"`), same runner, stop, undo-all and recovery. **Local channel only**: both routes are in
`remote_channel.BLOCKED_ON_REMOTE` (404 on `/arx/...`), and `POST /nvr/stream-batches/{id}/rollback` of an encoding batch is
404 on the remote channel.

Target settings (`settings`), a whitelist; an absent field is "leave as is"; at least one field:
`codec` (`"H.264"` | `"H.265"`), `resolution` (`"WxH"`), `fps` (number in (0, 1000] or `"full"`), `bitrate_mode` (`CBR` |
`VBR`), `bitrate_kbps` (int 1..1 000 000), `quality` (int 0..100), `gop` (int 1..10 000), `svc` (bool), `smart_codec` (bool).
`profile` and `b_frames` are refused 422 `batch_field_not_allowed` (the profile is never chosen by the person; see below).

`POST /nvr/encoding-batches/preview` → **200**, read-only (one audit row `nvr.stream.batch.preview` with counts only):

```json
{ "settings": { "codec": "H.264" }, "recorder_id": "nvr-1",
  "targets": [ { "camera_id": "a1b2…", "stream_ref": "101" }, { "camera_id": "a1b2…", "stream_ref": "102" } ] }
```

Order: permission (read connection, before the body) → shape (422 `validation` / `batch_field_not_allowed`, audited) →
`nvr.configure` on every camera (403, audited) → NVR-less mode → one recorder (422) → ONE LIST read + one channel list for
the recorder (a LIST that cannot be read: 503, audited) → per stream its capability discovery **for the codec it will have**
(`stream_options(ref, codec)`: the device's dynamic resolution list of that codec; cached per process) → the plan. A whole
preview's device reads run under a 120 s deadline (a stream left over is a skip `source_timeout`). Answer:

```json
{ "recorder_id": "nvr-1", "settings": { "codec": "H.264" }, "batch_in_progress": false,
  "counts": { "change": 7, "unchanged": 2, "skip": 1 }, "changes_total": 15, "adjusted": 4,
  "items": [ { "index": 0, "camera_id": "a1b2…", "stream_ref": "101", "role": "main", "status": "change", "if_match": "<16 hex>",
               "before": { "codec": "H.265", "profile": "Main", "resolution": "2560x1440", "fps": 25.0, "…": "…" },
               "changes": { "codec": "H.264", "resolution": "1920x1080" },
               "fields": { "codec": ["H.265", "H.264"], "resolution": ["2560x1440", "1920x1080"] },
               "notes": [ { "kind": "adjusted", "field": "resolution", "reason": "codec_resolution", "message": "…", "requested": "2560x1440", "value": "1920x1080" } ],
               "reason": null, "message": null },
             { "index": 9, "status": "skip", "reason": "codec_not_offered", "message": "המצלמה אינה תומכת בקידוד הזה.", "changes": {}, "fields": {}, "notes": [] } ] }
```

The plan per stream (`plan_stream`, pure; every planned change then passes the §3.4 validation against the SAME options, so
an invalid write is never planned):
- codec not offered by the device, a codec the stream cannot change, a bitrate mode not offered, no profile valid for the new
  codec, no resolution list for the new codec, no capability document, not writable, offline, no fresh reading, a single change
  pending on the stream → `skip` with `reason` (`codec_not_offered`, `codec_not_supported`, `bitrate_mode_not_offered`,
  `profile_unavailable`, `resolution_unavailable`, `capabilities_unreadable`, `not_writable`, `offline`, `no_reading`, `pending`,
  `not_found`, `source_timeout`, `source_unavailable`, `invalid_for_device`) and a Hebrew `message`;
- a value the device does not offer → the closest valid one, `notes[].kind = "adjusted"`: resolution by pixel count (tie: the
  smaller), fps / quality nearest (tie: the lower; `"full"` without full rate: the device maximum), bitrate and GOP clamped into
  the device's range (`clamped`); a codec switch also moves a resolution the new codec lacks (`codec_resolution`) and picks the
  profile the new codec needs when the current one is not valid there (same name, else `Main`, else the first offered;
  `profile_codec`) - shown in the preview, never silent;
- a field the stream does not have (no SVC element on a sub, no smart codec), a field smart codec locks while on (GOP, bitrate
  mode, quality per the device's `locks`), quality under CBR, smart codec ON asked under a codec without a "+" variant
  (`not_offered`) → `notes[].kind = "kept"`: that field stays as it is and the rest of the change applies;
- H265PLUS-HIK-2640 (smart codec offered from the stream's own document, §3.3): the "H.265+" target on a stream that runs H.264
  plans the codec switch and keeps smart codec (`smart_codec_after_switch`: "run the same change again after the switch"); smart
  codec ON with other changed fields plans the other fields and keeps smart codec (`smart_codec_alone`); an offer the recorder
  did not take before keeps it (`smart_codec_refused`). An item the recorder answers OK and does not take ends `no_effect` with
  `error_code: "nvr_smart_codec_not_accepted"` and is skipped under `on_refusal: "skip"`;
- PROVISION-H265-PROFILES-2640: a stream on smart codec switched to a codec without its own "+" variant gets `smart_codec: false`
  (`notes[].kind = "adjusted"`, `smart_codec_codec`); a target bitrate / GOP equal to what the stream holds is not clamped down into
  the published range; a planned change that leaves a bitrate / GOP outside the published range adds
  `notes[].kind = "warn"`, `reason: "out_of_range"`, `requested: <the held value>`, `value: {min, max}` - the recorder may move it
  while the codec changes (recorded as `device_changed`, put back by the undo);
- every value already the device's → `unchanged` (no item).

`POST /nvr/encoding-batches` → **202** (the §3.7 status body, `mode: "encoding"`, `settings`):

```json
{ "confirm": true, "settings": { "codec": "H.264" }, "recorder_id": "nvr-1",
  "targets": [ { "camera_id": "a1b2…", "stream_ref": "101", "if_match": "<16 hex>", "changes": { "codec": "H.264", "resolution": "1920x1080" } } ] }
```

Order: permission → `confirm` literal `true` FIRST (422 `confirm_required`, audited, no device read) → shape (1..1024 targets;
a stream once - the main and the sub of one camera are two targets; `changes` keys from the plan fields, typed) → every camera
(403) → NVR-less mode → one recorder → 409 `batch_in_progress` → **re-plan from a fresh device read**: per target 404
`not_found`, 409 `stale` (`details.index`: the etag moved since the preview), 422 `batch_target_not_allowed` (the stream is no
longer a change), 409 **`plan_changed`** (NEW: the server's plan differs from the `changes` the person confirmed) → under the
write lock 409 `write_in_progress` → one `queued` placeholder per target with its planned `{field: [from, to]}`, the batch
record (`mode`, `settings`), ONE audit row `nvr.stream.batch` `phase:"attempt"` `mode:"encoding"` naming the actor, the
settings, the fields and the targets → the runner. Any refusal writes nothing but its audit row.

Runner (unchanged §3.7 rules): each item writes ITS planned change through `write_stream` (fresh read, own etag check, the
§3.4 validation, pending row committed before the PUT, the PUT outside the write lock, the outcome in one transaction); a
codec switch reads the options of the new codec (`write_stream(..., options_codec=)`, the reading the preview planned
against). Stop at the first failure, the unknown-outcome rule (the 45 s read-only check proves EVERY field of the change and
no foreign change), the 90 s item deadline, the permission again before each item, single writes refused while it runs,
start-up recovery, undo-all as a reversed batch restoring only the changed fields from a fresh reading. Status items carry
`fields` (`{field: [from, to]}`) for every batch; the status and the list carry `mode` (`svc` | `encoding`; older batches:
`svc`).

### 3.6 Add and remove a camera (S3)

Feasible on Hikvision NVR firmware 4.x over InputProxy; the lab probe shows `inputProxyNums=16` and ten used channels.
**UNVERIFIED on the lab NVR** until an approved write. PoE-port channels are plug-and-play on PoE models: the device may
refuse their removal (`nvr_not_supported`).

`POST /nvr/recorders/{recorder_id}/channels`

```json
{ "confirm": true, "name": "חניה", "address": "camera.host.or.ip", "port": 8000, "protocol": "HIKVISION",
  "username": "admin", "password": "••••", "src_input_port": 1 }
```

`protocol`: `HIKVISION` | `ONVIF` (from the capability document's options). The camera must already be activated.
Device call: `POST /ISAPI/ContentMgmt/InputProxy/channels` with an `InputProxyChannel` document. Answer 201
`{change, channel: {source_ref, name, online}, discovery: "queued"}`; the Arx camera row is created by the discovery run
the route triggers (one code path for camera rows). The password exists only in the request body and the outgoing
document: the stored `after` document has `<password>***</password>`, the audit has neither address nor user name.
Undo of an add = removal (a new change).

`DELETE /nvr/cameras/{camera_id}/channel` with body `{ "confirm_name": "חניה" }` (must equal the camera's display name).
Device call: `DELETE /ISAPI/ContentMgmt/InputProxy/channels/{source_ref}`. The Arx camera row is **kept**: `enabled=0`,
`removed_from_recorder_at` set; anchors, bindings, cases, saved views untouched; go2rtc streams of a disabled camera are
no longer ensured (existing `ensure_streams` behaviour). Not rollbackable (409 `not_rollbackable`: re-adding needs the
password). Recordings already on the NVR's disks are not touched by Arx.

## 4. Write path: two phases and the SQLite rule

Every device write (PUT encoding, rollback, add, remove) runs in `services/nvr_settings.py` like this:

1. `require(conn, principal, "nvr.configure", INSTALLATION)`, then `require_camera(..., "nvr.configure")` (T055).
2. Pydantic shape check; `confirm` true else 422 `confirm_required`.
3. `with unlocked(conn):` adapter reads the stream document and options (fresh). Etag ≠ `if_match` → 409 `stale`
   (details: the current stream). Field validation (§3.4) → 422. Nothing written yet.
4. Under the request's write lock: refuse 409 `write_in_progress` when a `pending` change exists for the same
   `(recorder_id, stream_ref)`; insert `nvr_changes` with `status='pending'`, `before_xml` = the document read in step 3
   (the undo snapshot), `after_xml` = the intended document, `fields_json` = `{field: [from, to]}`; write the audit row
   `phase:"attempt"`.
5. `with unlocked(conn):` (commits step 4 first) adapter `write_stream_encoding`: GET again and compare the etag (409
   `stale` if it moved in between), PUT, GET-verify. No SQLite access inside the block - adapters never receive `conn`.
6. Lock retaken (`_relock` waits out a busy database; the attempt is already committed, so a device action is never
   unrecorded): update the change to `applied` / `no_effect` / `refused` / `failed` with the verified `after_xml`, write
   the audit row `phase:"outcome"`, refresh the registry (§5.3) - one transaction.
7. Start-up janitor: a `pending` row older than 2 minutes is settled by reading the device - equals `after` → `applied`,
   equals `before` → `failed` (`error:"interrupted"`), anything else → `diverged`; audited with `actor:null`.

Never retried automatically (AGENTS: no blind retry of device commands). One write per stream at a time (step 4).

### 4.1 Audit rows (`audit_log`)

| action | resource | when | details (never secrets, addresses, user names, serials) |
|---|---|---|---|
| `nvr.stream.write` | `camera` / `camera_id` | attempt + outcome | `phase`, `recorder_id`, `stream_ref`, `role`, `fields` `{svc:[true,false]}`, `change_id`, outcome: `status`, `device_status`, `reboot_required` |
| `nvr.rollback` | `camera` / `camera_id` | attempt + outcome; `answer` (409 after a partial undo), `complete`, `closed`, `leave` (§3.5) | `phase`, `rollback_of`, `change_id`; a partial undo: `outcome`, `remaining`, `unconfirmed`; `leave`: `left`, `unconfirmed`, `written: false` |
| `nvr.channel.add` | `recorder` / `recorder_id` | attempt + outcome | `phase`, `protocol`, `src_input_port`, `name`, `change_id`, outcome `source_ref` |
| `nvr.channel.remove` | `camera` / `camera_id` | attempt + outcome | `phase`, `source_ref`, `change_id` |
| `cameras.replaced` | `camera` / `camera_id` | discovery sees a new fingerprint | `recorder_id`, `source_ref` |
| `nvr.configure` (denied) | as targeted | `require` refuses | the standard denied row |
| `nvr.stream.batch` | `recorder` / `recorder_id` | attempt (WHO started it), stop, check (after an unknown outcome), outcome; `settle` (recovery, no actor) | `phase`, `batch_id`, `total`, `fields`, `targets` [{camera_id, stream_ref}], outcome `state`, `stopped_reason`, `counts` |
| `nvr.stream.batch.rollback` | `recorder` / `recorder_id` | as above, for undo-all | plus `source_batch_id`, targets carry `rollback_of` |
| `nvr.stream.write` / `nvr.rollback` of a batch item | `camera` / `camera_id` | attempt + outcome per item | the rows above plus `batch_id`, `batch_index` |

## 5. Device behaviour (Hikvision adapter)

### 5.1 Capability discovery, never endpoint guesses

Per stream (cached per process by `recorder_id + stream_ref + codec`: a positive answer 10 min, a negative one 60 s, dropped after a
change the device applied; a cache hit makes no device call - CR-020 section 9.1, review L1):
1. `GET /ISAPI/Streaming/channels/{sid}/capabilities` → 200: options from the `opt` / `min` / `max` attributes, write
   path `/ISAPI/Streaming/channels/{sid}`.
2. else `GET /ISAPI/ContentMgmt/StreamingProxy/channels/{sid}/capabilities` → 200: write path
   `/ISAPI/ContentMgmt/StreamingProxy/channels/{sid}` (the proxy path some NVR firmwares use for IP channels).
3. else `writable:false`, `not_writable_reason` = the device's sub status (`notSupport`, `http_403`, ...).
Codec-dependent lists come from `GET /ISAPI/Streaming/channels/{sid}/dynamicCap` when it answers 200. Width and height
`opt` lists are paired by position. The lab firmware (V4.84) answered `GET /ISAPI/Streaming/channels` with the IP
channels' streams on 2026-09-14; whether its PUT on path 1 reaches the proxied camera is **not proven** (AT-020-16).

### 5.2 Device answers

| Device answer | Arx answer | change status |
|---|---|---|
| 200, `statusCode 1` | 200 | `applied` |
| 200, `statusCode 7` (Reboot Required) | 200 `reboot_required:true` | `applied` |
| `statusCode 2` (Device Busy) - incl. a refusal while the channel records or plays back, where the firmware says so | 409 `nvr_busy`, retryable, never retried by Arx | `refused` |
| 403 / `subStatusCode notSupport` | 409 `nvr_not_supported` | `refused` |
| `statusCode 4/5/6` (Invalid Operation / XML format / XML content) | 409 `nvr_rejected` (details: code, sub) | `refused` |
| 401 / 403 without notSupport | 503 `source_forbidden` | `failed` |
| timeout / connection error | 503 `source_unavailable` | `failed` (the janitor's re-read settles a write that did land) |
| verify GET shows the old values | 409 `nvr_no_effect` | `no_effect` |
| verify GET shows the old smart codec value (H265PLUS-HIK-2640) | 409 `nvr_smart_codec_not_accepted` | `no_effect` (`error` = the code) |

Arx does not add its own "in use" refusal: its live viewers reconnect by themselves (§5.3), and an encoding change does
not alter recordings already on disk.

### 5.3 After a write: the codec registry and the players

In the outcome transaction (step 6), for `role` `main` or `sub`: the verified document is parsed with
`nvr.parse_streaming_channel` and written into `cameras.capabilities_json["encoding"][role]` (`source:"isapi"`, fresh
`webrtc` verdict, `checked_at` now, `error` null) - the same entry the discovery builds (`stream_codecs.build`), so
`stream_codecs.summary` / `hints`, `/health`, the health report and the setup wizard show the new verdict at once. A
`third` / `other` stream is not in the registry (no player uses it). No go2rtc write: the RTSP URL
(`/Streaming/Channels/<ch>01|02`) does not change; go2rtc's producer reconnects when the camera restarts its encoder,
and the browser player re-reads the camera's verdict on its next camera list read (`frontend/src/api/video-policy.ts`).
The next discovery run (every 10 min) re-reads everything anyway.

## 6. Error codes

| HTTP | code | When |
|---|---|---|
| 403 | `forbidden` | permission or camera scope (audited) |
| 404 | `not_found` | camera, stream, recorder or change unknown |
| 409 | `nvr_not_configured` | NVR-less mode |
| 409 | `stale` | `if_match` / rollback etag does not match the device |
| 409 | `write_in_progress` | a pending change on the same stream |
| 409 | `batch_in_progress` | a multi-camera batch runs on the recorder (§3.7): a second batch, a single write or a single undo there |
| 422 | `batch_field_not_allowed` / `batch_target_not_allowed` | §3.7: a change other than `{"svc": false}` / a target that is not an H.264 main stream with SVC on |
| 409 | `nvr_busy` / `nvr_not_supported` / `nvr_rejected` / `nvr_no_effect` | §5.2 |
| 409 | `nvr_smart_codec_not_accepted` | §3.4: the recorder answered OK to a smart codec change and the verify read still shows the old value (H265PLUS-HIK-2640) |
| 409 | `not_rollbackable` | removal, or a change without a `before` document |
| 409 | `nvr_partially_restored` | §3.5: an undo left recorded before-values missing (`details.remaining`, `unconfirmed`, `etag`, `actions`); "החזרת הערכים הנותרים" writes them, "השארה כפי שהוא" closes the change without a write |
| 409 | `not_partially_restored` | §3.5: `leave_as_is` on a change that is not partially restored now |
| 409 | `channel_slots_full` | add: no free InputProxy slot |
| 422 | `validation` | body shape |
| 422 | `confirm_required` | `confirm` missing / false, or `confirm_name` mismatch |
| 422 | `value_not_allowed` | value outside the device's options (details: `field`, `allowed`) |
| 422 | `field_not_supported` / `field_locked` | §3.4 |
| 422 | `smart_codec_alone` | §3.4: smart codec ON offered from the stream's own document asked together with another change (H265PLUS-HIK-2640) |
| 503 | `source_unavailable` / `source_forbidden` / `capabilities_unreadable` | device unreachable / refuses the account / no capability document |

## 7. Implementation map

| Piece | Where |
|---|---|
| Routes | new `routers/nvr_settings.py` (prefix `/nvr`, no clash with `/nvr/notify`, `/nvr/system`, `/nvr/changes`) |
| Service (two-phase, registry refresh, janitor) | new `services/nvr_settings.py` |
| Adapter Protocol + registry + Hikvision adapter | new `services/recorders/` (ADP §2) |
| Parser additions (all streams, bitrate, quality, capability options) | `services/nvr.py` (new functions; `parse_streaming_channels` keeps its main/sub output) |
| Rollback hook for `stream_encoding` | `routers/nvr_write.py::rollback_change` |
| Permission | `roles.json` (`system_admin`), `routers/access.py` `SYSTEM_PERMISSIONS`, `PERMISSION_LABELS` |
| Fake device | `tests/fixtures/fake_devices.py`: PUT of streaming channels, capabilities, statusCode knobs, InputProxy POST/DELETE |
| Multi-camera batch (S2C) | `routers/nvr_batch.py`, `services/nvr_batch.py`; hooks `batch` / `adopt` in `write_stream` / `rollback_stream`, `batch_guard`; `main.py` start-up / janitor recovery and shutdown; tests `test_nvr_stream_batch*.py` (fake knob `put_unknown_at`) |
| Bulk encoding change (phase D) | `services/nvr_encoding_batch.py` (plan, preview, start), routes in `routers/nvr_batch.py`; the runner's per-item change (`nvr_batch.item_changes`), `write_stream(options_codec=)`; tests `test_nvr_encoding_plan.py`, `test_nvr_encoding_batch.py`; UI `nvr-encoding-batch.ts`, `nvr-encoding-logic.ts` |
