# DEEP-REVIEW-2572 - area 3 `WISKEY-ACCESS`, fourth pass (id prefix `WA4`)

Reviewed source: `57e454601` (`origin/release/2570-train`, newest head at the start and at the end of the pass), read-only detached
worktree. Brief: `review4_brief_2571.md` - (1) the "still not covered" list of `DEEP-REVIEW-2571-WISKEY-ACCESS.md`, first its two
groups (a) pairing / event resume / live join / the rest of live validation and (b) schedule writes / door technical writes / profiles /
peers, then the view and status files; (2) the third-review fix row of the area. Findings of the 2.56, 2.57 and 2.57.1 passes
(WA-01..03, WA2-01..06, WA3-01..16) are not repeated.

Method: reading on the PC, no product code edited, no sub-reviewer (the session is at its agent limit). No test was run: nothing here
needed more than the source to be decided, and the runner was left to the release gate. WisKey's own `event_resume.py` is in the
repository (`smplwise_vms/integration/hikvision_intercom/`) and was read as the other side of the event cursor. Nothing was run against
WisKey, Home Assistant, a station, go2rtc or the lab; `secrets/` and `private-evidence/` were not read.

`B` = `smplwise_vms/backend/smplwise`.

## 1. Summary

| id | severity | status | title | file:line |
|---|---|---|---|---|
| WA4-01 | medium (latent) | CONFIRMED (reading) | A fleet alert snooze / restore reads WisKey's alert list while the request holds SQLite's single write lock: a slow WisKey stalls every writer for up to 25 s (others fail after 10 s) | `B/routers/access_control_triage.py:388-389, 405-407, 428-437` |
| WA4-02 | medium | CONFIRMED (reading) | The pairing verdict rests on the last probe, which has no age and is not bound to the key it probed: after any key change outside the repair route the card says "paired / talk ready" for a key WisKey never saw, and the repair is refused `repair_not_needed` | `B/services/wiskey_pairing.py:187, 290-296, 469-483, 602-603`, `B/routers/wiskey_pairing.py:77-82, 98`, `B/routers/ha.py:739`, `B/services/bridge_key_revocation.py:97`, `B/services/wiskey_feature_status.py:245-249` |
| WA4-03 | low | CONFIRMED (reading) | Access-review decision (a write): every `success: false` code, also the storage / unclear ones, and a malformed frame are reported `refused` ("not saved") | `B/services/wiskey_access_diag.py:101-107, 179-180`, `B/routers/access_control_diag.py:328-341` |
| WA4-04 | low | CONFIRMED (reading) | Acceptance door pulse: a pulse run cut by a restart or an unexpected error stays `running` for ever - never reconciled, no result audit row, no witness verdict possible, and it blocks another pulse of that station in the check run | `B/services/wiskey_live_validation.py:296-313, 955-1005`, `B/routers/wiskey_validation.py:207-217` |
| WA4-05 | low | CONFIRMED (reading) | Acceptance door pulse: "at most once per station per check run" is skipped when `parent_run_id` is left out, and no cool-down exists - unlimited pulses of a door through this route | `B/routers/wiskey_validation.py:164, 193-198` |
| WA4-06 | low | CONFIRMED (reading) | The bulk-job cancel (a write: the job's unsaved rows are dropped) is gated by the READ permission `access.admin.read` only | `B/routers/access_control_ops.py:66-72, 224-227` |
| WA4-07 | low | PLAUSIBLE (reading) | Live join: `request_reevaluate` ("never blocks") takes the lock that `evaluate` holds across the whole stop / start, and it is called inside the settings save's write transaction: writers stall 10-20 s, the stop's audit row is lost, the restart fails and waits 60 s | `B/services/wiskey_join_live.py:166-175, 195-230, 233-275, 298-308`, `B/routers/settings_patch/effects.py:51-55` |
| WA4-08 | low | CONFIRMED (reading) | Schedule deployment progress: `done: true` while polled jobs are missing from WisKey's list; the screen shows "finished" over rows still drawn as active | `B/routers/access_control_schedule_writes.py:680-683`, `frontend/src/components/wk-schedule-library.ts:683-702` |
| WA4-09 | low (latent) | PLAUSIBLE (reading) | Profiles editor: Arx's lossy projection of the current policy is both the baseline of the confirmed diff and the source of the values written back - a property the projection normalises is rewritten on any unrelated save and is absent from the diff | `B/services/wiskey_profiles.py:132-145, 158-177`, `B/routers/access_control_profiles.py:187-212, 274-286` |
| WA4-10 | low | CONFIRMED (reading, both sides) | Event resume: the "re-read from the beginning" after an unverifiable cursor or a first start is always answered with a jump to the head once WisKey pruned anything; retained events in between are skipped (a gap is recorded). The stored events have no reader | `B/services/wiskey_event_resume.py:224-227, 256-261`, `smplwise_vms/integration/hikvision_intercom/event_resume.py:81, 97-120` |
| WA4-11 | low | PLAUSIBLE (reading) | Public door code write: the result is `acknowledged` / `ok` whatever WisKey's read-back and `acknowledged` flag say | `B/routers/access_control_door_tech.py:262-268`, `B/services/wiskey_door_tech.py:366-378` |

Counts: critical 0, high 0, medium 2, low 9. Nothing found fails open on authority: every write route of the two groups checks the
permission before the body, demands `confirmed: true`, commits its attempt row before the send, sends once and separates
`not_sent` / `refused` / `unknown` - with the exceptions listed (WA4-03, WA4-06).

## 2. Findings

### WA4-01 (medium, latent) - an alert snooze / restore holds the write lock across a WisKey read

`alert_action` (`access_control_triage.py:388`) runs on `get_conn`, i.e. a write connection whose `BEGIN IMMEDIATE` took the single
write lock when the request started (`db.connection`, `auth.read_gate`'s own note). At `:407`, before `act.attempt()` hands the lock
on, it calls `_fresh_alerts` (`:428-437`): `intercom_sync.SYNC.command(... "fleet/alerts" ...)`, a round trip to WisKey that waits up
to `COMMAND_TIMEOUT_S` = 25 s. Every other route of the area keeps its WisKey traffic after the attempt row's commit (door technical:
the relay read rides the send; conflict review / resolve: only the served copy is read before the attempt).

Scenario: WisKey or Home Assistant is slow (start-up, a backup, a busy device transaction). An administrator presses "snooze" on an
alert. For up to 25 s the request holds the write lock; every other writer waits `BUSY_TIMEOUT_S` = 10 s and fails "database is
locked" - door-event mirroring, audit rows of other requests, the capture-lease worker, notification reconciles. A slow WisKey is
exactly when alerts are raised and snoozed.

Fix: wrap the read in `db.unlocked(conn)` (as the discovery announce does), or do the fresh read before the write connection is taken
(a read-mode dependency plus `write_aside` rows, as the schedule writes do).

### WA4-02 (medium) - the pairing verdict outlives the key it was measured for

`PROBE["last"]` (`wiskey_pairing.py:187`) is process memory with a time stamp only. `status()` (`:469-483`) says `paired = True`
whenever the CURRENT key can sign and the LAST probe was accepted; `talk_ready` and the header badge follow, and
`wiskey_feature_status._listen_offer` (`:245-249`) reads the same probe's capabilities for the "listen" row. The probe is forgotten in
exactly one place, the repair route (`routers/wiskey_pairing.py:98`). It is not forgotten, aged or compared with a key fingerprint when:

- the code is regenerated on the bridge-key screen (`routers/ha.py:739`, `ensure_pairing(regenerate=True)`),
- the key is revoked in an emergency and re-paired (`bridge_key_revocation.py:97`),
- a backup is restored, the key set is adopted, or simply days pass.

Scenario: the owner regenerates the pairing code on the bridge-key screen and the bridge takes it. WisKey reads the code from the
bridge only when it loads (the module's own `restart_infra` step), so it still verifies against the old code and refuses everything Arx
signs. "חיבור Arx ל-WisKey" shows a green "paired", "talk through WisKey: ready", acceptance "WisKey accepted Arx's signature
(<old time>)". Pressing "re-pair" answers 409 `repair_not_needed` ("the pairing is fine") because `repair.available` is computed from
the same stale line (`routers/wiskey_pairing.py:77-82`). The card exists to diagnose precisely this state.

Fix: keep the fingerprint of the key the probe signed with (`key_facts` already computes one) and the probe's monotonic time; treat a
probe of another fingerprint, or older than a bound (e.g. 15 minutes), as `probe_not_run` (verdict `unknown`). Call `forget_probe()`
from every path that changes the key (`ensure_pairing(regenerate=True)` itself is the one place).

### WA4-03 (low) - a failed access-review decision is always "refused"

`wiskey_access_diag._result` (`:101-107`) raises `IntercomError` for every `success: false` and for a frame that is neither success nor
failure; the feed classifies `IntercomError` as `refused` (`intercom_sync.py:826-829`, "only a pre-effect code gets here"). The module
uses that reader for its one write too (`review_decide`, `:179-180`). So `storage_write_failed`, `action_failed`, an empty code or a
malformed answer to `users/access_review_decide` produce the audit outcome `refused` and the feed's "refused" message, although WisKey
may have stored the receipt; the route's honest 504 `diag_decide_unknown` (`access_control_diag.py:338-340`) is reachable only for a
timeout. Every sibling write reads its answer through a closed pre-effect list (`wiskey_write_limits.result_of`,
`wiskey_ops_views.send`, `wiskey_visits.record_answer`).

Scenario: WisKey answers `storage_write_failed` after it appended the receipt to its in-memory list. Arx tells the reviewer "refused",
the reviewer decides again, WisKey holds two receipts (or refuses `access_review_stale`), and the audit trail says the first was
refused. No access or device changes (a receipt only) - hence low.

Fix: a decide-specific reader: the closed refusal list (`access_review_stale`, `unauthorized`, `field_access_denied`,
`access_review_limit`, `access_reviews_unavailable`, `station_not_found`, `user_not_found` + `intercom_client.PRE_DISPATCH`) is
`IntercomError`, everything else `UnclearAnswer`.

### WA4-04 (low) - an interrupted acceptance pulse stays `running` for ever

`reconcile_db` (`wiskey_live_validation.py:299-313`) closes runs `WHERE state='running' AND kind='checks'`. A pulse is `kind='pulse'`
(`run_pulse`, `:981`), marked `running` and committed (`:987`) before `run_native` waits up to 60 s for WisKey's receipt. If the add-on
restarts in that window, or `run_native` / `save_outcome` raises something other than the handled types (a busy database at `:1000`),
the run and its one result stay `running`: `pulse()` answers 500 without its `wiskey.validation.pulse.result` audit row
(`routers/wiskey_validation.py:207-217`), `record_witness` refuses (`status != 'pending'`), `pulse_done_for` blocks another pulse of
that station in the same check run, and the acceptance CSV shows "בבדיקה" for a door that may have opened.

Fix: reconcile pulse runs too - a `running` pulse that no live `_ACTIVE` entry owns becomes `fail / result_unknown` (never
`not_run`: the command may have been sent), with an audit row; catch the unexpected error in `run_pulse` the same way.

### WA4-05 (low) - the once-per-run rule of the pulse is optional

`PulseBody.parent_run_id` is optional (`routers/wiskey_validation.py:164`), and `pulse_done_for` is consulted only when it is given
(`:193-198`). A request without it creates a parentless pulse run every time; nothing else limits the route (no cool-down per door,
no window per operator). The route's own description says "at most once per station per check run". The other gates hold (system
administrator, local session, typed station name, `access.doors.open`, step-up, audit before the send), so this is the missing limit
on a physical action, not a missing authority.

Fix: require `parent_run_id` (a finished check run of that station), or add a per-station cool-down for parentless pulses.

### WA4-06 (low) - a write behind a read permission

`cancel_job` (`access_control_ops.py:224-227`) is gated by `admin_gate` = `access.admin.read` unrestricted (`:66-72`). The cancel
drops the unsaved rows of a bulk people job (`wiskey_ops_views.py:19-20`). In the built-in roles `access.admin.read` comes with
`access.people.manage` (site_admin, system_admin), but a binding of the read permission alone - an auditor - can cancel another
administrator's running bulk change.

Fix: the cancel also needs `access.people.manage` unrestricted (the permission that may start such a job).

### WA4-07 (low, plausible) - the live join's "never blocks" trigger can block inside a write transaction

`JoinManager.evaluate` holds `self._lock` for the whole transition (`:198-230`): `_release_leases` (2 s), `wdj.shutdown(drain_s=8)`,
`wdj.startup`, and `_audit` (`:298-308`), which opens a WRITE connection. `request_reevaluate` (`:166-175`) takes the same lock, and
its caller is the settings save effect (`effects.py:51-55`), which runs inside the save's open write transaction.

Scenario: an administrator switches the media provider and, while the join is draining in-flight requests, switches it back. The
second save holds the write lock and waits for the manager's lock; the manager finishes the stop and waits for the write lock to
write its audit row. Nothing moves until the busy timeout (10 s): the `wiskey.direct_join.stop` audit row is lost (logged only), the
following `startup` needs the database too and fails (`start_failed`, next attempt in 60 s), and every other writer was locked out
meanwhile. `snapshot()` (the status page) waits on the same lock.

Fix: `request_reevaluate` records the kick under a small lock of its own (or lock-free: the fields are overwritten whole); `evaluate`
keeps the transition lock. Write the audit row after the lock is released.

### WA4-08 (low) - "deployment finished" while jobs are missing

`schedule_jobs` (`access_control_schedule_writes.py:680-683`) answers `done = all(status not active for the jobs FOUND)` and lists the
others under `missing`. A polled id that WisKey's list no longer carries (its list is cut at 200 per kind in `_operations`, or the job
was archived elsewhere) makes `done` true - with every id missing, `all([])`. The screen (`wk-schedule-library.ts:683-702`) copies
`done`, stops polling and draws the "finished" header, while the row keeps its last known `queued` / `checking` state. In rc.10 no
deployment writes to a station, so the damage is a wrong header.

Fix: `done` is false while `missing` is not empty (or answer a third state, "unknown"); the screen says "not found any more".

### WA4-09 (low, latent) - the profiles editor writes back what its projection made of the policy

`project_policy` / `project_field` (`wiskey_profiles.py:132-177`) reduce WisKey's policy to closed values: an unknown field `type`
becomes `text`, a label or option outside Arx's limits is replaced or dropped, a `depends_on` of another shape becomes none, lists are
cut at Arx's maxima. The editor's draft starts from that projection, and the preview route computes BOTH the removal check and the
diff the operator confirms against the same projection (`access_control_profiles.py:187-212`), then sends the draft as the full
`values`. A property the projection changed is therefore written back changed on any unrelated save, and the diff does not show it;
the readback (`:274-286`) compares projections and says `matches`. Today WisKey rc.10's limits equal Arx's, so nothing differs; a
WisKey that adds a field type or raises a limit turns every Arx save into a silent rewrite of those definitions (WisKey's own
`field_changes` would list the field, without saying why).

Fix: have the projection count what it could not carry (`lossy: [...]`) and refuse the preview (`profiles_policy_not_editable`) while
that list is not empty.

### WA4-10 (low) - "re-read from the beginning" never happens against the shipped WisKey

On `invalid_cursor` `_apply` clears the cursor to re-read the source "from its beginning (the retained history comes again and is
de-duplicated)" (`wiskey_event_resume.py:224-227`, and the module note). WisKey's `resume` (`event_resume.py:81, 97-120`) treats a
missing cursor as position 0 and answers `reset_required / retention_gap` with `reset_cursor = cursor(high)` as soon as any of the
first 500 sequences is no longer retained - which is every installation after its first prune. Arx adopts that cursor (`:256-261`), so
the events between the old position and the head are skipped although WisKey still holds them. The same on a first start. The
discontinuity IS recorded (a gap row and a `coverage_gap` event), so the status stays honest; the claim in the note and in
`events_failed` ("an event is not lost while WisKey keeps it") is what is wrong. Also: `wiskey_door_events` has no reader in the
product (only its count on the status line), so today the pump's only visible product is the gap rows.

Fix: either ask WisKey for a reset cursor at its OLDEST retained sequence for a `None` cursor (then the note is true), or correct the
texts; decide whether the stored events should feed the entry log before more is built on them.

### WA4-11 (low, plausible) - a code write is "acknowledged" whatever the read-back says

`_perform` (`access_control_door_tech.py:262-268`) answers `status: "acknowledged"` and writes the outcome `ok` for every
`success: true`. `project_code_write` (`wiskey_door_tech.py:366-378`) carries WisKey's `acknowledged` flag and the slot's presence
after the write, but nothing compares them with the action: a `set` whose read-back says "not configured", or a success with
`acknowledged: false`, is recorded and shown as acknowledged. The drawer does redraw the slot's badge from the read-back, so the
operator sees the contradiction next to a success message; the audit row does not.

Fix: when `acknowledged` is not true, or `configured` contradicts the action, answer `status: "unverified"` and the audit outcome
`unknown` with the reason `readback_mismatch`.

## 3. The fix rows of the area

`pilot/FIX-WA3-2572` is not on origin (checked at the start and at the end of the pass); no `pilot/FIX-*-2571` row of this area
exists either. Nothing to review; WA3-01..16 are open as the third pass left them.

## 4. Tests run and real results

NOT_RUN - no test, probe or build was run in this pass (PC: reading only; the runner was not used). Every status above is from
reading the cited lines; the two PLAUSIBLE findings with timing (WA4-07) or a WisKey answer Arx cannot produce itself (WA4-11) would
need a fake-driven probe on the runner to become CONFIRMED.

## 5. Checked and fine

- `wiskey_pairing.py`: no key material, signature, nonce, host or entry id in a status line, an audit row or a log (the fingerprint is
  an HMAC of a fixed label); the probe is one signed read, never retried, at most one per 5 s; the repair is system-administrator
  only, confirmed, refused while a rotation runs or the key is revoked, commits the new code before the Supervisor call
  (`db.unlocked`), revokes every capture lease and returns the code only when it could not be announced.
- `bridge_discovery.py`: the stale-announcement invariant (post new, then delete old; records keep a one-way tag, never the code).
- `wiskey_event_resume.py`: events and cursor move in one transaction; the cursor is compare-and-set against the request that was
  sent; one pull per process; a foreign source's page is never stored; source flips are bounded (`source_loop`); every request is
  signed afresh; with the shipped WisKey `has_more` and `all_delivered` are complements, so the pump's "next pass right away" cannot
  spin; the gap reasons match the table's CHECK list.
- `wiskey_join_live.py`: a key change restarts the join (fingerprint in memory only); an unreadable state changes nothing; a failed
  start is retried after 60 s, not in a loop; leases are revoked before the stop.
- `wiskey_live_validation.py`: the native steps are read-only; the durable intent is committed before any I/O and no write lock is
  held while waiting for WisKey; an unknown step is a fail; a receipt that claims a physical result is refused; the WisKey still's
  lease is released only when no viewer holds the station; the pulse route's gates (system administrator, local session, typed name,
  door permission, step-up, audit before the send).
- `wiskey_schedule_writes.py` + router: WisKey's tokens never leave the server; a preview is bound to the user, kind and subject and
  is single use; create / update need a check of the same draft; attempt row before each send; a deploy records one row pair per
  plan and never hides one plan's result behind another; identical concurrent requests are stopped by the consumed preview or
  WisKey's revision check.
- `wiskey_door_tech.py` + router: explicit deny on the station wins over `system.configure`; wall accounts never; the code value is
  in no error, audit row or log; the relay read that fails means `not_sent`; pre-effect codes are a closed list per command;
  `station_unloaded` is not pre-effect; code writes are windowed per operator and per station.
- `wiskey_profiles.py` + router: `profiles/settings_update` is on no channel; the operation id stays server-side and is bound to the
  Arx user; an apply whose answer is unclear blocks the review until a readback (`check`), which never sends.
- `wiskey_triage.py` + router (review / resolve): the review token is stored server-side, single use (compare-and-set), bound to the
  operator; a foreign review answers like a missing one; WisKey's `allowed` per direction is enforced before the send.
- `wiskey_peer.py`, `wiskey_peer_query.py`, `wiskey_peer_registry.py`, `wiskey_intents.py`: read-only, sealed types, owner pin
  checked before any byte, an unknown never licenses a replay; default off.
- `wiskey_relay_map_native.py` (`publish`, `publish_selected`), `wiskey_core_runtime_gate.py`, `wiskey_channels.py` (closed lists,
  reserved frame keys refused), `wiskey_ops_views.send` and `wiskey_visits.record_answer` (closed refusal lists for their writes).

## 6. Still not covered (honest)

- Read only for their exception handling and their writes, not line by line: `wiskey_access_state.py`, `wiskey_access_diag.py`
  (beyond the decide), `wiskey_ops_views.py` (beyond the cancel), `wiskey_system_status.py`, `wiskey_feature_status.py` (beyond the
  listen row), `wiskey_installed_features.py`, `wiskey_direct_discovery.py`, `wiskey_direct_catalog.py`, `wiskey_schedule_reads.py`,
  `wiskey_relay_map_export.py`, `wiskey_install_generation.py`, and the dormant `maintain` path of `wiskey_relay_map_native.py`.
- Not read: `wiskey_schedule_execution.py`, `wiskey_station_ops.py`, `wiskey_installer*.py` and their routers (not on the third
  pass's list; their answer readers were only grepped), `intercom_media.py` beyond the lease release, the unattended path of
  `wiskey_auto_install.py`.
- `bridge_keys.py`, `bridge_rotation.py`, `bridge_key_revocation.py` beyond the calls named in WA4-02 (SECURITY-ADMIN's files).
- The frontend of these screens beyond the lines cited (pairing card, door technical drawer, schedule library, profiles editor);
  phone / RTL rendering.
- WisKey's side beyond `event_resume.py` (the semantics of `acknowledged` in a code write, the preflight of a deployment job, what
  a conflict resolve queues) - Arx's readers were checked against their own notes only.
- Nothing was exercised: no fake-driven probe of WA4-01 (lock hold time), WA4-04 (restart mid-pulse) or WA4-07 (the lock order).
