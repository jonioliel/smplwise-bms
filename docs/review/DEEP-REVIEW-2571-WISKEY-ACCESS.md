# DEEP-REVIEW-2571 - area 3 `WISKEY-ACCESS`, third pass (id prefix `WA3`)

Reviewed source: `39135709a` (`release/2570-train` with every 2.57 row), read-only detached worktree. Brief:
`review3_brief_2571.md` - (1) the 2.57 changes of the area (`git diff 6ea807b2e..39135709a`, rows FIX-WISKEY-2570 and FIX-WISKEY2-2570),
(2) the "still not covered" list of `DEEP-REVIEW-2570-WISKEY-ACCESS.md`. Findings of the 2.56 and 2.57 passes (WA-01..03, WA2-01..06)
are not repeated.

Method: reading on the PC (no product code edited); one confirmation probe on the runner (slot B, job `p2571r_wa_probe.sh`, fakes
only, not committed). Three sub-reviewers read parts of the not-covered list (intercom adapter / client; messaging; capture and
listen); I re-read the cited lines of every finding of theirs that is listed here. Two more parts (pairing / event resume / live
validation / join; schedule writes / door tech / profiles / peers) could not be handed out (the session's agent limit was reached)
and are in section 6, apart from the validation door pulse, which I read myself. Nothing was run against WisKey, Home Assistant, a
station, go2rtc or the lab; `secrets/` and `private-evidence/` were not read.

`B` = `smplwise_vms/backend/smplwise`.

## 1. Summary

| id | severity | status | title | file:line |
|---|---|---|---|---|
| WA3-01 | medium | CONFIRMED (probe P1) | Emergency OPEN new attempt (`retry-open` by another administrator, and the worker's bounded retry) is still authorized for, and attributed to, the STARTER; since 2.57 a deactivated starter makes every new OPEN attempt `Unauthorized` | `B/services/wiskey_emergency_direct.py:108-114`, `B/services/door_emergency.py:545-592, 687` |
| WA3-02 | medium | CONFIRMED (reading) | A release that WisKey-side authority refuses (`Unauthorized` / `permission_missing`) is final: the incident ends `released_partial`, the doors stay held, and Arx has no way to send a release again | `B/services/door_emergency.py:511, 763-773, 804-808`, `B/services/wiskey_emergency_direct.py:110-114, 261-263` |
| WA3-03 | low | CONFIRMED (probe P2) | The release context is resolved by a client-chosen `release_request_id` that is neither unique nor checked: a reused id resolves the OLDER incident's releaser | `B/services/wiskey_emergency_direct.py:104`, `B/routers/door_windows.py:651-653`, `B/migrations/0137_door_windows_emergency.sql:137` |
| WA3-04 | medium | CONFIRMED (probe P3) | Managed install (WA2-02 incomplete): a stop the Supervisor accepted but that was not confirmed within 90 s ends the run `aborted / core_did_not_stop` with NO start request, and the start-up recovery skips it | `B/services/wiskey_managed_install.py:836-840, 1076-1079, 1197` |
| WA3-05 | low | CONFIRMED (probe P4) | Managed install (WA2-02 incomplete): a crash after the swap starts Core on the NEW, never verified tree; the run is `run_crashed`, the tree is not recorded as Arx-managed and no rollback is offered although the previous tree is in the stage | `B/services/wiskey_managed_install.py:1017-1029, 1034-1035, 1106, 397` |
| WA3-06 | low | CONFIRMED (reading) | Managed install: a failure moving the config marker AFTER the swap succeeded is reported `aborted / swap_failed` and Core is started on the new tree (no verify, no rollback, not recorded) | `B/services/wiskey_managed_install.py:905-908, 1102-1105` |
| WA3-07 | low | CONFIRMED (reading) | Card capture (classic, live path): the poller thread exits while the only session is `applying`; a confirm that falls back to `captured` is then followed by nobody - user and station stay busy | `B/services/intercom_capture.py:229-234, 263-267, 164` |
| WA3-08 | medium (latent) | CONFIRMED (reading) | Capture lease worker: `wake()` takes the round lock that `step()` holds across transport calls and database writes; a request that holds the write gate (permission change, emergency OPEN / LOCK) can stall every writer for 10-30 s | `B/services/lease_events.py:208-218, 264-286`, `B/services/capture_lease.py:459-460, 736`, `B/services/door_emergency.py:917-921` |
| WA3-09 | low (latent) | CONFIRMED (reading) | Capture lease: an emergency LOCK revokes live leases once but does not refuse new ones (`emergency_open_in_effect` reads `kind = 'open'` only) | `B/services/capture_lease.py:206-216, 474-508` |
| WA3-10 | low (latent) | CONFIRMED (reading) | Capture lease abandon is recorded `cancelled / ok` before the station was told anything | `B/services/capture_lease_route.py:146-153` |
| WA3-11 | medium | CONFIRMED (reading) | A WhatsApp account whose state is learnt from sends latches "disconnected" after two failures until the add-on restarts (every caller skips the send, so no success can reset it) | `B/services/messaging_accounts.py:370-374, 386-396, 404-405` |
| WA3-12 | medium | CONFIRMED (reading) | A held consent message left in `releasing` (restart or an exception during the release) is never sent, dropped or reported | `B/services/intercom_consent.py:419-441` |
| WA3-13 | low | CONFIRMED (reading) | Template queue: another user's `client_request_id` reused in queue mode records "sent" for a message that was never queued | `B/services/wiskey_wa_queue.py:316-317`, `B/services/wiskey_installed_features.py:131-133` |
| WA3-14 | low | CONFIRMED (reading) | Template queue: the message record is settled only when a browser polls the job; closing the dialog leaves it `pending` / "unknown" for ever, with no outcome audit row | `B/routers/access_control_wa_queue.py:201-206, 252-267` |
| WA3-15 | low | CONFIRMED (reading) | Technical reads: a follower of a single-flight read waits 30 s while the read may take 50 s, then answers a false `busy` | `B/services/intercom_adapter.py:1375-1381, 1345-1351, 84` |
| WA3-16 | low | CONFIRMED (reading) | `event_portrait`: an extreme `at` raises `OverflowError` -> 500 | `B/services/intercom_adapter.py:1846`, `B/routers/access_control_reads.py:348-357` |

Counts: critical 0, high 0, medium 6 (one latent), low 10 (two latent).

## 2. Findings

### WA3-01 (medium, CONFIRMED by probe) A new OPEN attempt still runs as the starter

FIX-WISKEY2-2570 made the RELEASE act for `released_by`. The APPLY side still resolves `requested_by` only
(`wiskey_emergency_direct.py:108-109`), and there are two apply calls that are NOT the starter's own first press:

- `door_emergency.retry_open` (`door_emergency.py:545-592`): the explicit new attempt for one door after UNKNOWN. Arx authorizes the
  person who presses it (system administrator, or an emergency-open holder), audits `door.emergency.retry_open` with that person, sets
  the door `pending` and `submit`s the apply phase. The dispatcher then calls
  `engine.apply(..., f"{row['request_id']}:{station}:{relay}")` (`:687`) - the incident's request id - so `incident_context` returns the
  STARTER. The incident table has no column for the person who retried.
- the worker's bounded retry of an UNKNOWN OPEN (`retry_tick`), minutes after the start.

Consequences, the same class as WA2-01:
- WisKey's ledger records the starter as the actor of an attempt another person made on purpose;
- the policy snapshot judges the starter: if the starter's emergency permission was removed, or (new in 2.57: `has_active_account`,
  `:113`) the starter's account was deactivated, every new OPEN attempt answers `refused / Unauthorized` or `permission_missing` and
  nothing is sent - although the administrator who pressed retry is fully entitled. Before 2.57 a deactivated (not deleted) starter
  still resolved; the new check is right for the starter's own action but turns somebody else's retry into a refusal.

Scenario: an evacuation OPEN by guard A; two doors answer UNKNOWN. A's account is disabled (shift ended, or the administrator
reacts to a mistaken press). Administrator B presses "try again" on the door, types the door's name - Arx accepts, audits B, and the
door answers refused. The owner's rule for this direction is "in an emergency we always open".

Probe P1 (runner): starter deactivated, a second entitled user exists, `eng.apply("open", "st-a", 1, "inc-1:st-a:1", "")` ->
`refused / Unauthorized`, zero `features/start` frames.

Fix: record the person of an explicit retry on the door row (or the incident: `retry_by`, `retry_at`) and let the context resolver
use that person for the attempt that follows it; for the worker's own bounded retry keep the starter but decide (owner) whether a
starter who was deactivated in the meantime should block it. Test: retry-open by B while A is inactive is sent with actor B.

### WA3-02 (medium, CONFIRMED by reading) A refused release is the end of the road

`door_emergency.release` (`:504-523`) authorizes the releaser on the incident's SCOPE (`authorize(PERMISSION[kind], scope_target)`)
and moves the incident to `releasing`. The engine then judges each door by the releaser's permission on that door's STATION
(`resolve_policy`, station scoped, deny wins; `wiskey_emergency_direct.py:261-263`), and by the releaser's account (`:110-114`). A
refusal is a settled door (`_settle`, `:763-773`: only `unknown` is retried), the incident becomes `released_partial` (`:807`), the
"released" notice is sent and the window programs of ALL its doors are re-activated (`:781-788`). `release` accepts only
`in_effect / in_effect_partial / applying` (`:511`), so nobody can release again; `retry_open` covers the apply phase only. The hold at
WisKey stays ("release is the only close", `wiskey_emergency_direct.py:43`).

When it happens after 2.57 (the release is now judged by the releaser):
- the releaser holds the emergency permission on the incident's scope but is denied on one station (a station-level deny, or a
  station moved to another building since the start): that door answers `permission_missing`. The starter's door list was filtered
  by exactly that rule (`doors_in_scope`), the releaser's is not;
- the releaser's account or grant ends between the press and a bounded retry of an UNKNOWN release (the role has an expiry,
  EMROLE-295): the retry answers `Unauthorized`;
- an incident whose `released_by` is empty or names a deleted account: `Unauthorized` for every door (cannot be written by today's
  code - both writers set it - but a restored backup or a deleted user row gives it).

The operator sees "released, partially" and a door that stays open, with no button that sends a release again; the only way out is
WisKey's own screen. Before 2.57 the same dead end existed for a starter without permission (that was WA2-01); the fix moved it, it
did not remove it.

Fix: (a) let a release be asked again for the doors of a `released_partial` incident whose release row is `refused` or `unknown`
(a new confirmation, a new release id, the new person recorded) - the engine side already handles it (`_run_budgeted`: after a
refused release whose code is `not_sent` a new attempt is made; other refusals need the attempts filter to let a new release id
through); (b) check the releaser per station in `door_emergency.release` (as `doors_in_scope` does for the start) and say so before
the confirmation instead of after; (c) do not re-activate the programs of a door whose release was refused.

### WA3-03 (low, CONFIRMED by probe) Release id reuse resolves the wrong incident

`incident_context` finds the release by `release_request_id = ?` and takes the first row (`wiskey_emergency_direct.py:104`). The id is
the client's `client_request_id` (`routers/door_windows.py:651-653`, pattern `[A-Za-z0-9-]{8,64}`); the column has no unique index
(`0137:137`) and, unlike the start (`incident_by_request_id` + the UNIQUE `request_id`), the release route does not refuse a reused
id. With two incidents carrying the same release id the first one in the table - the OLDER - answers, so the release of today's
incident is sent in the name of, and judged by the permissions of, the person who released the old one.

Needs a client that repeats an id (the shipped screen draws a fresh one), or a releaser who does it on purpose - the old id is in the
audit details of `door.emergency.released`. Probe P2: two incidents, same release id, releasers A (old) and B (new) -> the context is A.

Fix: resolve by the incident (pass the incident id to the engine, or `ORDER BY released_at DESC` restricted to `state = 'releasing'`),
and refuse a release id that already exists (409 `duplicate_request`), as the start does.

Also noted (no finding): `release_id_of` splits `<release id>:r:<station>:<relay>` from the right, so a station id containing `:`
would turn every release into `Unauthorized`. Station ids are Home Assistant config-entry ids today (no colon); nothing validates
that. A one-line guard or passing the parts separately would remove the assumption.

### WA3-04 (medium, CONFIRMED by probe) A stop that was accepted but not confirmed is never followed by a start

`_Run.stop_core` (`wiskey_managed_install.py:829-841`): the Supervisor's answer `ok` or `dropped` sets `core_down = True`; if the core
API still answers after `STOP_CONFIRM_S` (90 s) the step fails `core_did_not_stop` and raises `StepFailed`. `_run` (`:1076-1079`)
answers `finish("aborted", ...)` - "Core was not (verifiably) stopped: nothing else is done". `StepFailed` is handled, so the new
rescue in `run` (`:1034`, only for an exception that escapes) does not run, and `recover_interrupted` acts only on `running` or
`failed / run_crashed` (`:1197`).

`dropped` is by definition an unknown outcome of a POST ("the request may have been received and acted upon",
`self_update.py:167-169`); the stop call itself waits up to 300 s for the container to go down, the confirmation only 90 s. A slow
shutdown (a large recorder database, a hung integration) therefore ends as: run aborted at 90 s, Core down a little later, nobody
asks for a start. Core stays down until someone starts it from the Supervisor; Arx is not reachable through ingress meanwhile. The
start-up reconcile will not retry either (`_retry_allowed`: a `stop_core` step exists) - correct, but it also means nothing else
touches Core.

Probe P3 (runner, the fake platform's `stop_mode = "ignore"`): job `aborted / core_did_not_stop`, calls contain `stop` and no
`start`; after the fake Core then goes down, `recover_interrupted` returns None and still asks for no start.

Fix: when `core_down` is true at the abort, ask for ONE start (a start of a running Core is a no-op at the Supervisor) and record
it; let `_crashed_with_core_stopped` / the recovery also cover an `aborted` run whose `stop_core` step was accepted. Test: the P3
sequence must end with one `start`.

### WA3-05 (low, CONFIRMED by probe) A crash after the swap leaves the new tree running, unverified and unowned

`_rescue_core` (`:1017-1029`) puts the previous tree back only when the target is MISSING, then starts Core. If the unexpected
error comes after `_swap` finished - the first one is the bookkeeping write `r.done()` at `:1106` - the target is the new tree: Core
is started on it, `verify` never runs, the automatic rollback never runs, `K_INSTALLED` is not written. Afterwards the installed
digest equals the bundle (plan `up_to_date`), `ownership()` no longer says `arx_managed` (the record still names the old digest),
and `rollback_target` (`:397`) offers nothing because the job is `failed / run_crashed` - although the previous tree is still in the
stage. If the new integration does not load, the owner has a broken WisKey integration, a job that says "crashed", and no rollback
button. The change note calls the rescue "the safe end"; it is safe for Core, not for the tree.

Probe P4 (runner): `_job_update` fails once right after the swap step -> job `failed / run_crashed`, one rescue start, installed
digest == the bundle's, ownership `legacy` (not `arx_managed`), plan `up_to_date`, `rollback_available` false.

Fix: in the rescue, when the swap step had started and the run did not reach `succeeded`, restore the previous tree (the same
`_restore` the automatic rollback uses) before the start; or accept `failed / run_crashed` with `to_digest` installed in
`rollback_target`, so the owner's rollback is there.

### WA3-06 (low, CONFIRMED by reading) `swap_failed` after the swap succeeded

`_swap` (`:905-908`): after the candidate was renamed into place and verified, the config marker is moved into the stage
(`_private_dir`, `os.replace`). An `OSError` there leaves `_swap` as an `OSError`; `_run` (`:1102-1105`) records `swap_failed`,
starts Core and finishes `aborted`. The tree IS swapped: the same end state as WA3-05 (new tree running, not verified, not recorded,
no rollback), with a job that says nothing was changed. Fix: catch the marker failure inside `_swap` and undo the swap (previous tree
back) before raising `StepFailed`.

### WA3-07 (low, CONFIRMED by reading) Card capture: nobody follows a session that came back from `applying`

`CaptureRegistry._run` (`intercom_capture.py:263-267`) ends the poller thread when no session is in `POLLED`
(`preparing / waiting / captured`) and nothing is pending; `applying` (the owner's confirm is on its way) is not in `POLLED`. When
the confirm is not sent or is refused at once, `back_to_captured` (`:229-234`) returns the session to `captured` - and does not start
the poller again (`_ensure_poller` is called only from `register`, `:164`). With one capture open, the poller's next look (0.67 s)
during `applying` exits; the returned session then has no 120 s expiry and no 20 s abandon. If the browser is gone, `reserve`
answers `intercom_capture_user_busy` for that user and `intercom_capture_station_busy` for that station until the process restarts
or another user starts a capture at another station (which starts the poller). `applying` itself has no time limit either.

Fix: call `_ensure_poller()` in `back_to_captured` (under the lock), keep the poller alive while any session is in `ACTIVE`, and
expire an `applying` session after `SESSION_S` plus a margin.

### WA3-08 (medium, latent) Lease worker: the round lock is taken by callers that hold the write gate

Not reachable in this build (the capture-lease route cannot be switched on: `GO_LIVE_PERMITTED = False`,
`MIN_BRIDGE_FOR_CAPTURE_LEASE = None`); a go-live blocker.

`lease_events.py:208-218`: `wake()` -> `_ensure_thread()` takes `self._lock`. `step()` (`:264-286`) holds the same lock for the whole
round, including the transport calls (10 s time-out) and every `write_aside`. `wake()` is reached from inside the issuing
transaction (`capture_lease.py:736`), from a permission write (`:459-460` via `db.py`), and from `door_emergency.cancel_capture_leases`
(`door_emergency.py:917-921`, a write connection, right after an emergency OPEN / LOCK). The request waits for the round lock while
the worker inside the round waits for the write gate the request holds - until the busy time-out (10 s, up to three times), and
every other writer of the product queues behind it, in the worst case during an emergency. The feed's event loop reaches `wake()`
too (`intercom_sync.py:1674, 1758, 1875-1877`) and blocks for the length of a transport call.

Fix: start the thread under its own small lock; `wake()` only sets the event; never hold the round lock across a transport call.

### WA3-09 (low, latent) A LOCK does not stop a new capture lease

`capture_lease.emergency_open_in_effect` (`:206-216`) selects `kind = 'open'`; it is the only source of the start refusal and of the
gap sweep. `on_emergency_open` accepts `lock_secure` (`:474-508`) and its docstring says a capture never continues through a
lockdown - but a lease started two seconds after the LOCK is issued and runs. Also `REG.emergency_done.add` runs before the lookup
that can raise, so a failure there marks the incident done with nothing revoked. Fix: the in-effect query covers `EMERGENCY_KINDS`;
mark done only after the revoke ran.

### WA3-10 (low, latent) Lease abandon says `ok` before the station knows

`capture_lease_route.py:146-153`: after 20 s of silence the session becomes `cancelled` and the audit row
`intercom.card_capture.cancel` is written with outcome `ok`; only then is the revoke queued (it may be held, retried, never
acknowledged). `cancelled` places no station hold, so a new capture may start while the reader may still be collecting. The classic
path writes `cancelled` only on WisKey's ok and `cancel_unknown` otherwise. Fix: end as `revoked` / `cancel_unknown` with outcome
`revoke_queued`; leave `ok` to the worker's acknowledged row.

### WA3-11 (medium) WhatsApp account latched "disconnected"

Shared with the COMMS area (the tickets outbox, notifications, grants and calendar notices all gate on it).
`messaging_accounts.SendStateTracker.note` (`:386-396`): for an account whose connection state comes from sends (no status entity),
two `not_sent / ha_unavailable` results set `DISCONNECTED`; `sendable` (`:370-374`) is then false and every caller skips the send
(`tickets/outbox.py:612, 619`, `notify_whatsapp.py:721`, `access_grants.py:1652`, ...), so no success can ever clear it; `refresh()`
(`:404-405`) clears only the "missing" marks. `_fails` is reset only by a success, so the two failures need not be consecutive.
Scenario: Home Assistant restarts while two messages are due -> the account reads "disconnected" until the add-on restarts; visitor
access messages and ticket notices are held and then end not-sent.

Fix: let a `DISCONNECTED` learnt from sends lapse to unknown after a cool-down (one probe send allowed) and clear it in `refresh()`;
reset `_fails` on any outcome that is not a "down" code.

### WA3-12 (medium) Held consent message stuck in `releasing`

`intercom_consent.release_due` (`:412-441`): the row is committed `due -> releasing` (`:419`), then `_release_one` runs with no
`try` (`:421`). An add-on restart during the send wait, or any exception of `_release_one`, leaves the row `releasing`; nothing
moves it back (`release_due` selects `due`, `prune` handles `released / dropped`). The message a resident agreed to receive is never
sent, never dropped with its audit row, and the sender is never told. It cannot be sent twice (`held-<id>` is the client request
id) - which is exactly what makes a sweep safe.

Fix: wrap `_release_one`; at start-up and on each tick return a stale `releasing` row to `due` when no `intercom_messages` row
`held-<id>` exists, else mark it released / uncertain.

### WA3-13 (low) Queue mode: a foreign request id yields a false "sent"

`wiskey_wa_queue.py:316-317`: the operation id is `tplq-<client_request_id>`, not bound to the actor or the person;
`wiskey_installed_features.py:131-133` returns an existing job row without comparing `request_id` / `person_id`; the per-actor
duplicate check (`intercom_messaging.py:730`) does not see another user's id. User B posting queue mode for person Q with user A's
id X gets A's accepted job back, and B's record and audit say `sent` to Q - nothing went to Q. Fix: derive the operation id from
the new message id (or include actor and person); treat a found row with another request / person as a conflict.

### WA3-14 (low) Queue mode: the record waits for a browser

`routers/access_control_wa_queue.py:201-206` answers 202 and leaves the record `pending`; `_settle_message` (`:252-267`) is reached
only from the job GET and the cancel route. Closing the dialog after the 202 leaves the record pending (shown "unknown" after 120 s)
and no outcome audit row, although WisKey sent the message. Fix: a small background sweep over non-terminal template jobs that calls
the same settle step.

### WA3-15 (low) False `busy` for the second reader of a technical read

`intercom_adapter.py:1375-1381`: a follower waits `(timeout or COMMAND_TIMEOUT_S) + 5` = 30 s (the callers at `:1448-1478` pass no
time-out) while a technical read is allowed 50 s (`:84`); it then issues its own read, meets the one-slot technical semaphore
(`:1345-1351`) and answers `error / busy` although the first read is about to succeed. Each follower also holds a worker thread for
30 s (a pile-up under polling is plausible, not proven). Fix: wait the channel's real time-out and answer "in progress / stale"
instead of a second read.

### WA3-16 (low) `event_portrait` 500

`intercom_adapter.py:1846`: `at - timedelta(seconds=1)` with `at = 0001-01-01T00:00:00+00:00` raises `OverflowError`; the router
(`access_control_reads.py:348-357`) only checks that `at` is an aware instant. A signed-in events reader gets a 500 instead of the
uniform not-found. Fix: bound `at`, or catch the overflow.

## 3. The 2.57 rows of the area

| row / finding | verdict | note |
|---|---|---|
| FIX-WISKEY-2570 / WA-02 (schedule execution `reviews_unread`) | fix verified | counts come from a complete read or from the last complete one; the flag reaches the view, the wire model and the row text; nothing new is sent |
| FIX-WISKEY-2570 / WA-03 (visits `status_filter_not_offered`) | fix verified | refused before any frame; `ended` keeps its own code; texts in both languages |
| FIX-WISKEY-2570 / SCR-51 (incoming-call poll line) | fix verified | 403 branch unchanged; any other failure keeps the list and shows the line; cleared by the next good read; nothing re-sent |
| FIX-WISKEY2-2570 / WA2-01 (release by the releaser) | fix verified for the release; INCOMPLETE around it | the release now acts for `released_by` and a missing / inactive / unentitled releaser is refused and audited per door. Not covered: a new OPEN attempt by another person (WA3-01), the dead end after a refused release (WA3-02), release id reuse (WA3-03) |
| FIX-WISKEY2-2570 / WA2-02 (Core never left stopped) | INCOMPLETE | the unexpected-error path is fixed (one start, recorded, recovered once at start-up, no loop). Not covered: the accepted-but-unconfirmed stop (WA3-04), the crash after the swap (WA3-05). Related old gap WA3-06 |
| FIX-WISKEY2-2570 / WA2-03 (recovery vs. an in-flight write) | fix verified | rows at the writer's current fence are skipped; a new process always takes a higher fence (`acquire_writer` bumps when `_fences` is empty), so crash leftovers are still recovered. Residual, not a finding: a write in flight for more than the 30 s writer lease while a new join recovers gets a bumped fence and is treated as a leftover again |
| FIX-WISKEY2-2570 / WA2-04 (stuck intent) | fix verified | anchor failure settles `not_sent` under the same re-entrant lock; an unexpected `begin_send` error settles `not_sent` before any frame; the audit call between them cannot raise |
| FIX-WISKEY2-2570 / WA2-05 (guard test) | fix verified (guard only) | still latent by design |
| FIX-WISKEY2-2570 / WA2-06 (capture lease test) | fix verified | the assertion can fail now |
| FIX-SECURITY2-2570 lines in the area's routers (`audited_refusal` in `door_windows.py`, `door_automations.py`, `wiskey_validation.py`, `access_control_station_people.py`) | fix verified | status, code and text unchanged; the audit row of a read-mode request goes through its own side transaction |
| FIX-CORE / CD2-18 in `access_external.py` (`period_bounds`) | fix verified | both ends are scheduled local instants; a DST week counts 167 / 169 h |
| `services/emergency/*` (FIX-UTIL-A-2570, emergency readiness) | not reviewed here | belongs to COMMS-UTILITIES |

Answers to the lead's three questions:
- Emergency release end to end. Authorized twice: by Arx for the person who presses (the confirmation token is bound to that person,
  single use, 20 s; the permission on the incident's scope is re-checked at the confirm), and by the engine for `released_by` (active
  Arx account; `door/emergency_release` + `door/restore` on the door's station from Arx RBAC, deny wins). Sent: one `features/start`
  per door with command `release` on the event of the door's latest hold, actor = the releaser, a new request per attempt, intent
  committed before the frame; an UNKNOWN release is retried at most three times, 10 s apart, each a new request; a live attempt is
  never retried. Audited: `door.emergency.released` (the releaser, the request id) and one `door.emergency.door_result` per door and
  attempt (state, code, attempt number). Releaser missing: every door `refused / Unauthorized`, nothing sent, never the starter -
  and then the dead end of WA3-02.
- Managed-install restart. One run stops Core at most twice (the install, and the stop of the automatic rollback) and asks for a
  start at most twice on the normal path plus one rescue start; the rescue and the start-up recovery are each one request with no
  wait loop; the start-up recovery of a crashed run is recorded and never repeated; the start-up reconcile never repeats a bundle
  after a stop (`_retry_allowed`). I found no loop. Backup: the run requires a FULL backup that is at most 24 h old but does not ask
  whether a backup is RUNNING now; what the Supervisor does with a Core stop during a backup was not verified (no lab) - see section 6.
- The not-covered list: sections 2 (WA3-07..16), 5 and 6.

## 4. Tests run and real results

Runner, slot B, source `39135709a`, one pytest process, `SW_WIRE_STRICT=1`, job `~/work/p2571r_wa_probe.sh`, file
`tests/test_p2571r_wa_probe.py` (copied in for the run, removed after it, not committed; fakes only: `FakeDirectPort`, the fake
Supervisor / Core of `test_wiskey_managed_install_2382`).

Result: `4 passed, 1 warning in 35.64s`.

| probe | what it shows | result |
|---|---|---|
| P1 (WA3-01) | starter deactivated, another entitled user exists: `apply("open", ...)` on the incident's request id | passed - `DoorOutcome(state='refused', code='Unauthorized')`, 0 `features/start` frames |
| P2 (WA3-03) | two incidents with the same `release_request_id`, releasers A (old) and B (new): `incident_context` | passed - the context is A |
| P3 (WA3-04) | fake Supervisor accepts the stop, the API keeps answering for the window, Core goes down afterwards | passed - job `aborted / core_did_not_stop`, no `start` call, `recover_interrupted` returns None |
| P4 (WA3-05) | the job write fails once right after the swap step | passed - job `failed / run_crashed`, platform calls `gate, backups, stop, start`, Core running on the bundle's tree, ownership `legacy`, plan `up_to_date`, `rollback_available` false |


Each probe asserts the FAULTY behaviour, so "passed" means the finding is reproduced.
NOT_RUN: everything else (no regression suite was run - no product code was changed); WA3-02 and WA3-06..16 are from reading only;
nothing against WisKey, Home Assistant, a station or the lab.

## 5. Checked and fine

- `wiskey_emergency_direct.py` (all, again after the fix): release id parsing from the right with the `:sup` supersede form; the
  apply lookup by the UNIQUE `request_id`; a client request id cannot contain a colon (`[A-Za-z0-9-]{8,64}`), so an apply id can
  never parse as a release id; `actor_kind` other than `person` refused; release wins over hold; no retry of a live attempt.
- `door_emergency.py` `prepare / _consume / start / release / retry_open / dispatch / _claim / _settle / _recount / age_pending /
  retry_tick / submit`: confirmation bound to the person, single use; claim `pending -> sent` right before each send; a call not
  started by the deadline never starts; per-door audit on every outcome - apart from WA3-01..03.
- `wiskey_managed_install.py` (the changed parts and their callers): `core_down` is cleared the moment a start was asked; a failing
  bookkeeping write before or after the platform call reaches the rescue; `_previous_back` never swaps forward and never touches a
  tree that is there; the crash audit is best effort and cannot mask the rescue; `recover_interrupted` writes `crash_recovered` once
  - apart from WA3-04..06.
- `wiskey_write_lineage.py` / `wiskey_native_write.py` / `wiskey_direct_join.py` changed parts: see section 3.
- `wiskey_schedule_execution.py`, `access_wiskey_visits.py`, `sw-incoming-call.ts`, `incoming-call-logic.ts`, `wk-schedule-exec.ts`:
  see section 3.
- Validation door pulse (`routers/wiskey_validation.py:160-213`, `wiskey_live_validation.run_pulse / record_witness`): system
  administrator, local session only, `access.doors.open` on the station, the typed station name, step-up when switched on, the
  attempt audited before the send, one frame, no retry, an acknowledged pulse stays `pending` until the witness verdict, a second
  verdict refused. Observation (owner's call, not a finding): the "one pulse per station per check run" rule holds only when the
  client sends `parent_run_id` (`:193`); without it there is no limit on repeated pulses beyond the confirmation itself.
- `intercom_client.py` (all): no retry anywhere; `_action_result` fails toward unknown; the refused-vs-unknown tables of
  `stations/test_unlock`, `media/signal`, `tts/start` and the card-capture commands match the bundled integration source; strict
  local type checks before a send; no secret in logs or error text.
- `intercom_adapter.py` (all, apart from WA3-15 / 16): closed projections (a malformed remote shape is `invalid_response`, never a
  500 or partial data); cache keys without a principal, bounded, generation-guarded; event cursors bound to the principal; people
  and event listings re-filter locally for restricted callers; photo / portrait level checks and audit rows; only aware instants.
- Messaging (`intercom_messaging.py`, `intercom_messaging_adapter.py`, `wiskey_wa_queue.py`, `messaging_runtime.py`,
  `messaging_accounts.py`): every cap, the duplicate check, the record and the audit in one write transaction before any send;
  only `accepted: true` is "sent", anything unlisted is unknown; no retry; opt-out by record and by number hash; send hours in the
  site zone; settings fail closed to OFF; no text, number or token in a log or audit row - apart from WA3-11..14. The credential
  guard (`intercom_messaging.py:126-131`) only catches a code that follows the credential word ("4821 is your code" passes); the
  module calls the guard best effort - noted, not counted.
- Capture (`intercom_capture.py` other than WA3-07, `capture_lease.py` rest, `capture_lease_route.py` other than WA3-10,
  `lease_events.py` other than WA3-08, `routers/capture_lease.py`, `wiskey_capture_direct / port / map.py`): owner-only access, the
  masked card only in the owner's replies and never in audit or logs, one capture per user and per station including starts in
  flight, conservative not-sent / refused / unknown mapping, bounded revoke retries, system-administrator gate on the lease switch
  (`on` refused in code).
- Listen (`routers/intercom_listen.py`, `services/intercom_listen.py`, `wiskey_listen_adapter.py`): `access.call` on the station at
  start, at socket attach and before every frame; owner check on the socket and on stop; one per user, four per station; start,
  refusal and a single end row; bounded drop-oldest frame queue; nothing stored.
- Side note outside the area (`services/ha_client.py:575-586`): a call that times out leaves its entry in `pending` until the
  session ends (bounded); for the CORE area.

## 6. Still not covered (honest)

- Not read at all in this pass: `wiskey_pairing.py` (service), `wiskey_event_resume.py`, `wiskey_join_live.py`,
  `wiskey_install_generation.py`, `wiskey_core_runtime_gate.py`, `wiskey_live_validation.py` beyond the pulse and the witness,
  `wiskey_schedule_writes.py`, `wiskey_schedule_reads.py`, `wiskey_door_tech.py`, `wiskey_profiles.py`, `wiskey_peer.py`,
  `wiskey_peer_query.py`, `wiskey_peer_registry.py`, `wiskey_intents.py`, `wiskey_access_state.py`, `wiskey_access_diag.py`,
  `wiskey_ops_views.py`, `wiskey_triage.py`, `wiskey_system_status.py`, `wiskey_feature_status.py`,
  `wiskey_installed_features.py` (beyond the lines of WA3-13), `wiskey_relay_map_native / export.py`, `wiskey_direct_discovery.py`,
  `wiskey_direct_catalog.py`, `wiskey_channels.py`, `intercom_media.py` beyond what the earlier passes named, the unattended path
  of `wiskey_auto_install.py` (closed by the build constant). The first two groups (pairing / resume / validation / join, and
  schedule writes / door tech / profiles / peers) are the ones a fourth pass should take first: they hold writes and a pairing
  state machine.
- Read by a sub-reviewer and spot-checked by me, not re-read line by line: the files of WA3-07..16.
- `intercom_sync.py` feed loop and projections; `intercom_doors.py`, `intercom_calls.py` and the call / media routers were covered
  by the earlier passes and not re-read.
- Managed install against a real Supervisor: what a Core stop does while a backup is running, whether a start of a starting Core is
  refused, how long a real stop takes against the 90 s window (WA3-04). No lab in this task.
- Frontend of the area beyond the three changed components; phone / RTL rendering.
- `services/emergency/*` (emergency readiness, FIX-UTIL-A-2570): left to COMMS-UTILITIES.
